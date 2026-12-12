import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { promisify } from 'node:util';
import type { ExtensionAPI, ExtensionCommandContext } from '@earendil-works/pi-coding-agent';

const run = promisify(execFile);
const rexApp = '/Applications/Rex.app/Contents/Helpers/Rex Server.rex/Contents/MacOS/rex';
const records = join(homedir(), '.pi', 'agents');
const quote = (word: string) => `'${word.replaceAll("'", "'\\''")}'`;
const message = (e: unknown) => e instanceof Error ? e.message : String(e);

async function git(cwd: string, ...args: string[]) {
  const { stdout } = await run('git', ['--no-optional-locks', ...args], {
    cwd, timeout: 30000, maxBuffer: 8 * 1024 * 1024,
  });
  return stdout.replace(/\n$/, '');
}

async function repository(ctx: ExtensionCommandContext) {
  if (existsSync(join(ctx.cwd, '.git'))) return realpathSync(ctx.cwd);
  try { return await git(ctx.cwd, 'rev-parse', '--show-toplevel'); }
  catch {
    // Also support starting Pi in ~/projects. Only inspect immediate children.
    const repos = readdirSync(ctx.cwd, { withFileTypes: true })
      .filter(d => d.isDirectory() && existsSync(join(ctx.cwd, d.name, '.git')))
      .map(d => d.name).sort();
    if (!repos.length) throw new Error('Start Pi in a Git checkout or its parent directory.');
    const selected = await ctx.ui.select('Choose a repository', repos);
    return selected ? realpathSync(join(ctx.cwd, selected)) : undefined;
  }
}

async function worktrees(repo: string) {
  const raw = await git(repo, 'worktree', 'list', '--porcelain', '-z');
  return raw.split('\0\0').filter(Boolean).map(record => {
    const [path, ...fields] = record.split('\0');
    const branch = fields.find(f => f.startsWith('branch refs/heads/'));
    return { path: path.slice('worktree '.length), branch: branch?.slice('branch refs/heads/'.length) };
  });
}

async function changes(path: string) {
  // Without rename detection each NUL-delimited record represents one changed path.
  const raw = await git(path, 'status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all');
  return raw.split('\0').length - 1;
}

// Worktrees survive closed tabs. Only a recent report from a live PID implies a session.
function track(pi: ExtensionAPI) {
  const file = join(records, `${process.pid}.json`);
  let timer: ReturnType<typeof setInterval> | undefined;
  let cwd = '', state = 'idle', active = false;
  function report(next = state) {
    if (!timer) return;
    state = next;
    try {
      writeFileSync(file, JSON.stringify({ cwd, state, time: Date.now() }), { mode: 0o600 });
    } catch { /* Status reporting must not interrupt the agent. */ }
  }
  pi.on('session_start', (_, ctx) => {
    if (ctx.mode !== 'tui') return;
    try {
      mkdirSync(records, { recursive: true, mode: 0o700 });
      cwd = realpathSync(ctx.cwd);
    } catch { return; }
    active = false;
    timer = setInterval(report, 30000);
    timer.unref();
    report('idle');
  });
  pi.on('agent_start', () => { active = true; report('running'); });
  pi.on('agent_settled', () => { active = false; report('idle'); });
  pi.on('ui_prompt_start', () => report('waiting'));
  pi.on('ui_prompt_end', () => report(active ? 'running' : 'idle'));
  pi.on('session_shutdown', () => {
    if (!timer) return;
    clearInterval(timer);
    timer = undefined;
    rmSync(file, { force: true });
  });
}

function sessions() {
  const live = new Map<string, string[]>();
  if (!existsSync(records)) return live;
  for (const name of readdirSync(records)) {
    const match = /^(\d+)\.json$/.exec(name);
    if (!match) continue;
    try {
      const { cwd, state, time } = JSON.parse(readFileSync(join(records, name), 'utf8'));
      if (Date.now() - time > 90000) continue;
      process.kill(Number(match[1]), 0);
      live.set(cwd, [...(live.get(cwd) ?? []), state]);
    } catch { /* Closed or updating. */ }
  }
  return live;
}

async function list(ctx: ExtensionCommandContext, repo: string) {
  const trees = (await worktrees(repo)).filter(t => t.branch?.startsWith('pi/'));
  if (!trees.length) return ctx.ui.notify('No pi/ worktrees here. Use /spawn <name> [task].', 'info');
  const live = sessions();
  const rows = [];
  for (const tree of trees) {
    const state = live.get(tree.path)?.join(', ') || 'no session';
    const count = await changes(tree.path).catch(() => undefined);
    const summary = count == null ? 'unavailable' : `${count} changed`;
    rows.push(`${tree.branch}  ·  ${state}  ·  ${summary}\n  ${tree.path}`);
  }
  ctx.ui.notify(rows.join('\n'), 'info');
}

async function spawn(ctx: ExtensionCommandContext, repo: string, args: string) {
  const input = args.trim() || (await ctx.ui.input('Spawn an agent', 'name [task]'))?.trim();
  if (!input) return;
  const [name] = input.split(/\s+/, 1);
  if (!/^[a-z0-9][a-z0-9_-]{0,62}$/.test(name)) {
    throw new Error('Use a short lowercase slug, e.g. /spawn sync-retries [task]');
  }
  const task = input.slice(name.length).trim();
  const branch = `pi/${name}`;
  const trees = await worktrees(repo);
  const main = trees[0].path;
  const path = join(dirname(main), `${basename(main)}-${name}`);
  if (existsSync(path) || trees.some(t => t.path === path) || await git(repo, 'branch', '--list', branch)) {
    throw new Error(`Branch or path already exists: ${branch} · ${path}. Check /agents.`);
  }
  const base = await git(repo, 'rev-parse', '--verify', 'HEAD');
  const dirty = await changes(repo);
  const block = process.env.REX_BLOCK;
  const details = [
    `${repo} @ ${base.slice(0, 10)} → ${branch}`, path,
    dirty ? `${dirty} changed paths stay in the source checkout.` : '',
    block ? 'Open a background Rex tab.' : 'Manual launch: copy the command into a new tab.',
    task ? `Initial task: ${task}` : 'Start idle.',
  ].filter(Boolean).join('\n');
  if (!await ctx.ui.confirm(`Create ${branch}?`, details)) return;
  await git(repo, 'worktree', 'add', '-b', branch, path, base);

  // A plain-text prefix prevents a task beginning with @, / or - becoming CLI syntax.
  const argv = ['pi', '--name', name, ...(task ? ['--', `Task: ${task}`] : [])];
  if (block) {
    try {
      const rex = existsSync(rexApp) ? rexApp : 'rex';
      await run(rex, ['window', 'new', name, '-s', block, '-c', path, '--focus=false', '--json', '--', ...argv], { timeout: 15000 });
      ctx.ui.notify(`${branch} · Rex tab opened in ${path}. Check /agents for session status.`, 'info');
      return;
    } catch {
      ctx.ui.notify('Could not confirm Rex launch. Check for an existing tab before launching manually.', 'warning');
    }
  }
  const command = `cd ${quote(path)} && pi --name ${name}` + (task ? ` -- ${quote(argv.at(-1)!)}` : '');
  ctx.ui.notify(`Created ${branch}. Run in a new tab:\n${command}`, 'info');
}

export default function orchestration(pi: ExtensionAPI) {
  track(pi);
  for (const cmd of ['spawn', 'agents']) {
    pi.registerCommand(cmd, {
      description: cmd === 'spawn' ? 'Create a Pi worktree: /spawn <name> [task]' : 'Show Pi worktrees, live sessions and changed files',
      handler: async (args, ctx) => {
        try {
          const repo = await repository(ctx);
          if (!repo) return;
          if (cmd === 'spawn') await spawn(ctx, repo, args);
          else await list(ctx, repo);
        } catch (e) { ctx.ui.notify(message(e), 'error'); }
      },
    });
  }
}
