# Homebrew — works on Apple Silicon (/opt/homebrew) and Intel (/usr/local)
if [[ -x /opt/homebrew/bin/brew ]]; then
  eval "$(/opt/homebrew/bin/brew shellenv)"
elif [[ -x /usr/local/bin/brew ]]; then
  eval "$(/usr/local/bin/brew shellenv)"
fi

# Poetry — Python dependency manager
export PATH="$HOME/.poetry/bin:$PATH"

# Local bin scripts
export PATH=$PATH:$HOME/bin/

# Disable default macOS LSCOLORS (let starship/other tools handle it)
export CLICOLOR=0

# Starship — cross-shell prompt
eval "$(starship init zsh)"

# Direnv — auto-load .envrc per directory
eval "$(direnv hook zsh)"

# asdf — runtime version manager (node, python, go, etc.)
# asdf >= 0.16 is a single binary; it only needs its shims dir on PATH
export PATH="${ASDF_DATA_DIR:-$HOME/.asdf}/shims:$PATH"

# Use neovim as default editor
alias vim=nvim
export EDITOR=nvim

# Rust/Cargo toolchain (only if rustup is installed)
[[ -f "$HOME/.cargo/env" ]] && . "$HOME/.cargo/env"

# pnpm — fast Node.js package manager
export PNPM_HOME="$HOME/Library/pnpm"
case ":$PATH:" in
  *":$PNPM_HOME:"*) ;;
  *) export PATH="$PNPM_HOME:$PATH" ;;
esac

# Google Cloud SDK — use asdf-managed Python (if one is set)
if command -v asdf &>/dev/null && asdf which python3 &>/dev/null; then
  export CLOUDSDK_PYTHON=$(asdf which python3)
fi
export PATH="$HOME/.local/bin:$PATH"

# --- Zsh Plugins ---

# Autosuggestions — grey text inline suggestions from history
source "$HOMEBREW_PREFIX/share/zsh-autosuggestions/zsh-autosuggestions.zsh"
ZSH_AUTOSUGGEST_HIGHLIGHT_STYLE="fg=#808080"

# Syntax highlighting — colorizes commands as you type (must be sourced last-ish)
source "$HOMEBREW_PREFIX/share/zsh-syntax-highlighting/zsh-syntax-highlighting.zsh"

# --- nb daily note ---

# Create or open today's daily note in nb, organized by month folder
nb-daily() {
  local month=$(date +"%Y-%m")
  local today=$(date +"%Y-%m-%d")
  local title=$(date +"%A, %B %d, %Y")
  local template="$HOME/.config/nb/templates/daily.md"

  if nb ls "${month}/${today}.md" &>/dev/null; then
    nb edit "${month}/${today}.md"
  else
    nb add "${month}/${today}.md" \
      --content "$(sed -e "s/__TITLE__/${title}/" -e "s/__DATE__/${today}/" "$template")"
    nb edit "${month}/${today}.md"
  fi
}
