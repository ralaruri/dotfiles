## Dotfiles

> 🪦 RIP Intel Mac GG

## New Machine Setup

Run these steps in order on a fresh Mac.

### 1. Xcode command line tools + Homebrew
```bash
xcode-select --install
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Put brew on PATH for this shell (Apple Silicon)
eval "$(/opt/homebrew/bin/brew shellenv)"
```

### 2. Clone the repo
HTTPS works before you have SSH keys set up:
```bash
cd ~
git clone https://github.com/ralaruri/dotfiles.git
```
(Once your SSH key is added to GitHub you can switch with
`git -C ~/dotfiles remote set-url origin git@github.com:ralaruri/dotfiles.git`.)

### 3. Install packages
```bash
brew bundle --file=~/dotfiles/Brewfile

# Tools not in Homebrew
curl -sSL https://install.python-poetry.org | python3 -
git clone https://github.com/tmux-plugins/tpm ~/.tmux/plugins/tpm
```

### 4. Symlink the dotfiles
```bash
# Back up files macOS / installers may have already created
mv ~/.zshrc ~/.zshrc.bak 2>/dev/null

# IMPORTANT: create ~/.config first. If it doesn't exist, stow symlinks the
# whole directory, and every app would then write its config into this repo.
# Keep Pi sessions, credentials and plans outside the dotfiles repo too.
mkdir -p ~/.config ~/.pi/agent ~/.pi/plans

cd ~/dotfiles
stow .
```

### 5. Language runtimes (asdf)
`.tool-versions` lists the global versions. Add the plugins, then install:
```bash
cut -d' ' -f1 ~/.tool-versions | xargs -n1 asdf plugin add
asdf install
```

### 6. Finish up
```bash
exec zsh            # reload the shell with the new .zshrc
tmux                # then press prefix + I (Ctrl-b, Shift-i) to install tmux plugins
nvim                # lazy.nvim + Mason install plugins/LSPs on first launch
```
- Nerd Font: Hack Nerd Font (from the Brewfile) provides the icons nvim expects (`have_nerd_font = true`).
- Rectangle: open it once and grant Accessibility permissions.
- Set up SSH/GPG keys and `~/.gitconfig` (not stored in this repo).

### Pi terminal

**[Pi guide: commands, shortcuts and parallel agents](README-PI.md)**

After stowing, set `theme` to `dracula` and `externalEditor` to `nvim` in `~/.pi/agent/settings.json` and run `/reload`. Ctrl+G opens Neovim. Esc with text enters normal mode; use `hjkl`, `w`, `b`, `0`, `$`, `x`, `u`, and `i/a/I/A`. Esc with empty input or in normal mode keeps Pi's interrupt behavior.

Tab titles use the directory and `/name` or Git branch (π idle, ● running, ? awaiting a dialog). macOS notifications use the same label; run `PI_QUIET=1 pi` to mute. `pi --no-extensions` skips the custom UI.

### Optional: Herdr
[Herdr](https://herdr.dev/) is an app for running coding agents (Apple Silicon only). Maybe install it:
```bash
curl -fsSL https://releases.herdr.dev/app/install.sh | sh
```
Or download the [.dmg](https://releases.herdr.dev/app/Herdr.dmg). Its config lives in `~/.config/herdr-app`. If you keep it, consider adding that folder to this repo.

## Using GNU Stow

[GNU Stow](https://www.gnu.org/software/stow/) creates symlinks from this repo into your home directory, so configs stay version-controlled.

### Syncing changes
```bash
# Pull latest and re-stow
cd ~/dotfiles
git pull
stow .
```

### If you add new config files
```bash
# Add the file to the dotfiles repo, then re-stow
cd ~/dotfiles
stow .
git add <file>
git commit -m "Add <description>"
git push
```

### Removing symlinks
```bash
cd ~/dotfiles
stow -D .
```

> **Note:** `README.md`, `Brewfile`, and other repo-only files are excluded via `.stow-local-ignore`.
>
> If stow reports conflicts, it means a real file (not a symlink) already exists at the target. Back it up and remove it, then re-run `stow .`.

## Prereqs

All Homebrew packages and apps live in [`Brewfile`](Brewfile). If you install something new, add it there (`brew bundle dump --force --file=~/dotfiles/Brewfile` dumps everything installed, but review it before committing).

## Configurations

| Tool | Path | Description |
|------|------|-------------|
| Pi | `.pi/agent/` | Global instructions and prompt templates. Run `/reload` after changes. Plans live in `~/.pi/plans/<project>/`. |
| Neovim | `.config/nvim/` | Editor config (Kickstart-based) |
| Tmux | `.config/tmux/` | Terminal multiplexer |
| Ghostty | `.config/ghostty/` | Terminal emulator |
| nb | `.config/nb/` | Daily note templates |
| Starship | `.config/starship.toml` | Prompt config |
| Zsh | `.zshrc` | Shell config, plugins, and `nb-daily` function |
| asdf | `.tool-versions` | Global runtime versions (python, go, node, ...) |
