import { execFile } from 'node:child_process';
import { basename } from 'node:path';
import { CustomEditor, type ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { matchesKey, truncateToWidth, visibleWidth } from '@earendil-works/pi-tui';

const left = '\x1b[D', right = '\x1b[C';
const motions: Record<string, string> = {
  h: left, l: right, j: '\x1b[B', k: '\x1b[A', b: '\x1bb',
  '0': '\x01', '$': '\x05', x: '\x1b[3~', u: '\x1f',
};

// Pass labels as data, never as AppleScript source. Don't include prompts or answers.
function notify(label: string, body: string) {
  if (process.platform !== 'darwin' || process.env.PI_QUIET === '1') return;
  const script = 'on run argv\n display notification (item 2 of argv) with title (item 1 of argv)\nend run';
  execFile('/usr/bin/osascript', ['-e', script, '--', `Pi · ${label}`, body], { timeout: 4000 });
}

export default function workbench(pi: ExtensionAPI) {
  let normal = false, running = false, waiting = false;
  let label = '', project = '', branch = '';
  function updateTitle(ui: { setTitle(title: string): void }) {
    const task = pi.getSessionName() || branch;
    label = [project, task].filter(Boolean).join(' · ').replace(/[\x00-\x1f\x7f-\x9f]/g, '').slice(0, 80);
    ui.setTitle(`${waiting ? '?' : running ? '●' : 'π'} ${label}`);
  }

  pi.on('session_start', (_, ctx) => {
    if (ctx.mode !== 'tui') return;
    normal = running = waiting = false;
    project = basename(ctx.cwd) || ctx.cwd;
    ctx.ui.setEditorComponent((tui, theme, kb) => {
      class ModalEditor extends CustomEditor {
        handleInput(key: string) {
          if (this.isShowingAutocomplete()) return super.handleInput(key);
          if (matchesKey(key, 'escape') && !normal && this.getText()) {
            normal = true;
            if (this.getCursor().col) super.handleInput(left);
            tui.requestRender();
            return;
          }
          if (!normal) return super.handleInput(key);
          if (matchesKey(key, 'enter') || matchesKey(key, 'ctrl+c')) {
            normal = false;
            return super.handleInput(key);
          }
          const { line, col } = this.getCursor();
          const text = this.getLines()[line] ?? '';
          if (['i', 'a', 'I', 'A'].includes(key)) {
            normal = false;
            if (key === 'a' && col < text.length) super.handleInput(right);
            if (key === 'I') super.handleInput('\x01');
            if (key === 'A') super.handleInput('\x05');
            tui.requestRender();
            return;
          }
          if (key === 'w') {
            if (!/\s/.test(text[col] ?? '')) super.handleInput('\x1bf');
            while (/\s/.test(text[this.getCursor().col] ?? '') && this.getCursor().line === line) {
              const before = this.getCursor().col;
              super.handleInput(right);
              if (this.getCursor().col === before) break;
            }
            return;
          }
          if (Object.hasOwn(motions, key)) {
            if (key === 'x' && col === text.length) return;
            super.handleInput(motions[key]);
            if (key === '$' && text.length) super.handleInput(left);
            return;
          }
          if (key.length === 1 && key >= ' ' && key !== '\x7f') return;
          super.handleInput(key);
        }
      }
      return new ModalEditor(tui, theme, kb);
    });

    ctx.ui.setFooter((tui, theme, data) => {
      // Match Pi's session-wide total, including compacted turns and tool usage.
      let costLeaf: string | null | undefined;
      let total = 0;
      function sessionCost() {
        const leaf = ctx.sessionManager.getLeafId();
        if (leaf !== costLeaf) {
          total = 0;
          for (const entry of ctx.sessionManager.getEntries()) {
            const source = entry.type === 'message' ? entry.message : entry;
            if ('usage' in source) total += source.usage?.cost?.total ?? 0;
          }
          costLeaf = leaf;
        }
        return theme.fg('success', `$${total.toFixed(3)}`);
      }
      function refresh() {
        branch = data.getGitBranch() ?? '';
        updateTitle(ctx.ui);
        tui.requestRender();
      }
      // Pi writes its default title after session_start finishes.
      const initial = setImmediate(refresh);
      const unsubscribe = data.onBranchChange(refresh);
      return {
        dispose() {
          clearImmediate(initial);
          unsubscribe();
        },
        invalidate() {},
        render(width) {
          const pct = ctx.getContextUsage()?.percent;
          const mode = theme.fg(normal ? 'accent' : 'success', normal ? 'NORMAL' : 'INSERT');
          const usage = theme.fg((pct ?? 0) >= 80 ? 'warning' : 'muted', `ctx ${pct == null ? '—' : Math.round(pct) + '%'}`);
          const model = [ctx.model?.id, ctx.thinkingLevel].filter(Boolean).join(' · ');
          const cost = sessionCost();
          const stats = `${usage}  ${cost}`;
          const rightSide = visibleWidth(model) + visibleWidth(stats) + 26 < width
            ? `${theme.fg('dim', model)}  ${stats}`
            : visibleWidth(stats) + 8 <= width ? stats : cost;
          const room = width - visibleWidth(rightSide) - 2;
          const location = [project, branch].filter(Boolean).join(' / ');
          const lhs = truncateToWidth(`${mode}  ${theme.fg('muted', location)}`, Math.max(6, room));
          const gap = ' '.repeat(Math.max(1, width - visibleWidth(lhs) - visibleWidth(rightSide)));
          const lines = [truncateToWidth(lhs + gap + rightSide, width)];
          const statuses = [...data.getExtensionStatuses().values()].join('  ');
          if (statuses) lines.push(truncateToWidth(statuses, width));
          return lines;
        },
      };
    });
  });

  pi.on('session_info_changed', (_, ctx) => { if (ctx.mode === 'tui') updateTitle(ctx.ui); });
  pi.on('agent_start', (_, ctx) => {
    if (ctx.mode !== 'tui') return;
    running = true;
    updateTitle(ctx.ui);
  });
  pi.on('ui_prompt_start', (_, ctx) => {
    if (ctx.mode !== 'tui' || !running) return;
    waiting = true;
    updateTitle(ctx.ui);
    notify(label, 'Input requested');
  });
  pi.on('ui_prompt_end', (_, ctx) => {
    if (ctx.mode !== 'tui' || !waiting) return;
    waiting = false;
    updateTitle(ctx.ui);
  });
  pi.on('agent_settled', (event, ctx) => {
    if (ctx.mode !== 'tui') return;
    running = waiting = false;
    updateTitle(ctx.ui);
    if (!event.aborted) notify(label, 'Ready for input');
  });
}
