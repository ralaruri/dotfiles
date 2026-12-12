# Pi workflow guide

**One task per session. One worktree per parallel writer.** Stay in one session for planning, building and testing a single change. Open another tab when a task can proceed independently.

[Daily workflow](#daily-workflow) · [Commands](#commands) · [Parallel agents](#parallel-agents) · [Keys](#keys-and-footer)

## Daily workflow

Start `pi` in the repository, not its parent. Give the session a short name so you can spot its tab.

```text
/name sync-retries
/plan Make sync retries safe after a timeout. Preserve the public API. No new services.
```

Discuss the tradeoff. When satisfied, say **“Save the agreed plan.”** Plans live in `~/.pi/plans/<project>/<task>.md`. Then:

```text
/build
/review Focus on duplicate writes and partial failures.
```

`/build` is the go-ahead to implement and verify, not to commit, push or deploy. If you change tabs, pass the exact plan path to `/build`. Small, obvious fixes can skip planning.

If the decision depends on measurements, run an experiment **before** picking an implementation:

```text
/experiment Compare reading a CSV line by line with loading it all at once. Generate local sample files, measure peak memory and elapsed time, and verify both approaches produce identical results.
```

## Commands

These seven [personal prompts](.pi/agent/prompts/) expand into instructions for the model. They aren't enforced permissions or persistent modes. `/plan` and `/experiment` can write a plan or temporary files respectively.

| Command | When to use it |
| --- | --- |
| `/plan <goal>` | Discuss the smallest solution; save a short plan after agreement. |
| `/build [plan path]` | Implement the agreed change and run checks. |
| `/experiment <question>` | Test an assumption with disposable local resources and report evidence. |
| `/review [focus]` | Inspect local changes without editing. Ask explicitly for a branch comparison after committing. |
| `/simplify [scope]` | Challenge complexity before changing code. Try: “Does this one-time migration need automation?” |
| `/handoff [task]` | Produce a short note in chat to paste into another session. Nothing is sent automatically. |
| `/catchup [plan path]` | Reconstruct progress from Git and the plan. Doesn't read another agent's conversation. |

**Built-ins**

| Command | Purpose |
| --- | --- |
| `/name <task>` · `/session` | Label the tab; inspect session details, tokens and cost. |
| `/resume` · `/new` | Pick a saved session or start fresh. From the shell, `pi --continue` resumes the latest session in this directory. |
| `/tree` · `/fork` | Explore another conversation path. Neither isolates files or undoes edits. |
| `/compact [focus]` | Shorten context while preserving a specific decision or constraint. |
| `/settings` · `/hotkeys` · `/reload` | Adjust preferences, check bindings, reload local resources. |

## Parallel agents

```text
/spawn sync-retries Investigate retry behavior. Plan first.
/spawn search-ui
/agents
```

- `/spawn [name] [task]` asks for a name if omitted. Start in a repo or pick a child repo from `~/projects`. Confirm the source commit, new `pi/<name>` branch and sibling checkout. Only committed files from the current HEAD carry over. Use a unique lowercase slug.
- Inside Rex, Pi requests a background tab. Outside Rex (including Ghostty), copy the printed launch command into a new tab. If Rex fails, check for a tab before running the fallback. A task starts a fresh conversation on launch and can incur model usage. The task is passed as plain text on the command line; don't include secrets. Without a task the session starts idle.
- `/agents` shows a snapshot of checked-out `pi/` branches in that repo, changed paths and status (`running`, `waiting` for a dialog, `idle`, or `no session`). Run it again to refresh. Status comes from local interactive Pi sessions started at the worktree root, not from Git. `no session` means no recent live report; check the tab before relaunching.
- To resume, `cd` to the listed path and run `pi --continue` (or `pi --name <name>` if no session was saved). Closing a tab never merges or deletes work. No daemon is required.

### Manual equivalent

Example: one agent works on retry behavior, another on the interface. Agree on shared contracts first. Keep changes to shared types or lockfiles with one owner.

From an example repo at `~/projects/demo`, check the starting point and create a worktree for each writer. These commands create **local branches** from the same commit. Uncommitted edits, ignored `.env` files and installed dependencies don't come along.

```sh
git status -sb
git worktree list
base=$(git rev-parse HEAD)
git worktree add -b pi/sync-retries ../demo-sync-retries "$base"
git worktree add -b pi/search-ui ../demo-search-ui "$base"
```

Open two Ghostty or Rex tabs. In **tab A**:

```sh
cd ~/projects/demo-sync-retries && pi --name sync-retries
```

In **tab B**:

```sh
cd ~/projects/demo-search-ui && pi --name search-ui
```

1. Give each agent a scope, files to avoid and acceptance check. Use `/plan` in each tab, or pass an existing approved plan to `/build`.
2. Use separate ports, container names and test databases. Worktrees isolate files, not services or credentials.
3. Run `/review` and `/handoff` in each tab. For an independent review of uncommitted changes, open a **read-only review task in the same worktree** after the writer pauses. A different worktree won't see those edits.
4. Review and integrate one branch at a time. Run combined tests. Only remove a worktree after its work is preserved and the agent has stopped. Check `git worktree list`; don't force removal.

## Keys and footer

| Key | Action |
| --- | --- |
| `Esc` | With text, enter normal mode. With empty input or already in normal mode, pass through to Pi (interrupt). Autocomplete gets first priority. |
| `h j k l` · `w b` · `0 $` | Move by character, word or line boundary. |
| `i a I A` · `x u` | Insert/append, delete, undo. This is a Vim subset. |
| `Ctrl+G` | Open the prompt in Neovim. |
| `Ctrl+O` · `Ctrl+T` | Toggle tool output or thinking visibility. |
| `Ctrl+L` · `Shift+Tab` | Select model or cycle thinking level. |

```text
INSERT  demo / pi/sync-retries    model · medium  ctx 23%  $1.482
```

`INSERT` / `NORMAL` is the editor state, not approval status. `ctx` is context used; `$` is estimated cumulative session cost from recorded usage, not your provider invoice. Narrow tabs hide the model first.

Tab titles: `π` idle, `●` working, `?` waiting on a dialog. macOS notifications use the directory and session name or branch. Start with `PI_QUIET=1 pi` to mute them.

## Configuration

See [setup](README.md#pi-terminal). Edit [personal instructions](.pi/agent/AGENTS.md), [prompts](.pi/agent/prompts/), [workbench](.pi/agent/extensions/workbench.ts), [orchestration](.pi/agent/extensions/orchestration.ts) or [Dracula](.pi/agent/themes/dracula.json) here, then `/reload`. Use `pi --no-extensions` to troubleshoot the UI. Keep plans, credentials, sessions and machine settings outside Git.
