## Ramzi's Dotfiles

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
mkdir -p ~/.config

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

### direnv (per-project environments)

**Why:** direnv loads environment variables when you `cd` into a project and unloads them when you leave. That means:
- **Secrets stay out of your shell config.** API keys and tokens live in each project's `.envrc`, not in `.zshrc` (which is public in this repo).
- **No more "did I activate the venv?"** `layout uv` creates and activates the project's Python `.venv` automatically.
- **Projects don't leak into each other.** `DATABASE_URL`, `AWS_PROFILE`, `GOOGLE_CLOUD_PROJECT` and so on only exist while you're inside that project.
- **Safe by default.** direnv won't run an `.envrc` until you approve it with `direnv allow`, and it asks again whenever the file changes.

**Setup:** `direnv` comes from the Brewfile, the hook is already in `.zshrc` (`eval "$(direnv hook zsh)"`), and `stow` links the config in `.config/direnv/`:
- `direnv.toml` hides the noisy variable list on every `cd`
- `direnvrc` adds a `layout uv` helper available in every `.envrc`

**Use it in a project:**
```bash
cd ~/projects/my-app
cat > .envrc <<'ENVRC'
layout uv                        # Python: create + activate .venv with uv
export OPENAI_API_KEY="..."      # project-only secrets
dotenv_if_exists .env            # also load a .env file if there is one
ENVRC
direnv allow
```

> **Never commit `.envrc` or `.env` if they hold secrets.** Add them to the project's `.gitignore`.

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
| Neovim | `.config/nvim/` | Editor config (Kickstart-based) |
| Tmux | `.config/tmux/` | Terminal multiplexer |
| Ghostty | `.config/ghostty/` | Terminal emulator |
| nb | `.config/nb/` | Daily note templates |
| Starship | `.config/starship.toml` | Prompt config |
| Zsh | `.zshrc` | Shell config, plugins, and `nb-daily` function |
| direnv | `.config/direnv/` | Per-project env config + `layout uv` helper |
| asdf | `.tool-versions` | Global runtime versions (python, go, node, ...) |
