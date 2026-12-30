#!/bin/bash
# Installer for claude-artifact-sync. Works two ways:
#   - from a clone:   ./install.sh
#   - via curl:       curl -fsSL https://raw.githubusercontent.com/SteveVitali/claude-artifact-sync/main/install.sh | bash
# Installs one self-contained Python script; nothing else.
set -eu

# The latest release's script (a release asset), so curl installs match Homebrew.
SCRIPT_URL="${CLAUDE_ARTIFACT_SYNC_URL:-https://github.com/SteveVitali/claude-artifact-sync/releases/latest/download/claude-artifact-sync}"
PREFIX="${CLAUDE_ARTIFACT_SYNC_PREFIX:-$HOME/.local/bin}"
TARGET="$PREFIX/claude-artifact-sync"

mkdir -p "$PREFIX"

# Run as ./install.sh from a clone: install that checkout. Piped into bash,
# $0 is "bash", so never pick up a bin/claude-artifact-sync from the current directory.
script_dir=""
case "$0" in
  */install.sh|install.sh) script_dir=$(cd "$(dirname "$0")" 2>/dev/null && pwd) || script_dir="" ;;
esac
if [ -n "$script_dir" ] && [ -f "$script_dir/bin/claude-artifact-sync" ]; then
  cp "$script_dir/bin/claude-artifact-sync" "$TARGET.tmp.$$"
else
  echo "Downloading claude-artifact-sync..."
  curl -fsSL "$SCRIPT_URL" -o "$TARGET.tmp.$$"
fi
chmod +x "$TARGET.tmp.$$"
mv "$TARGET.tmp.$$" "$TARGET"

echo "Installed: $TARGET ($("$TARGET" --version))"

case ":$PATH:" in
  *":$PREFIX:"*) ;;
  *)
    echo ""
    echo "NOTE: $PREFIX is not on your PATH. Add this to your shell profile:"
    echo "  export PATH=\"$PREFIX:\$PATH\""
    ;;
esac

if ! python3 -c "import sys; sys.exit(sys.version_info < (3, 9))" 2>/dev/null; then
  echo ""
  echo "NOTE: claude-artifact-sync needs Python 3.9 or newer, as python3 on your PATH."
fi

echo ""
echo "Next steps:"
echo "  claude-artifact-sync accounts                    # the accounts on this computer"
echo "  claude-artifact-sync setup <account> <account>   # the ones that should share artifacts"
