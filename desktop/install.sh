#!/bin/sh
# Install for the current Linux desktop user, preserving pairing and .env.
set -eu
umask 077
cd "$(dirname "$0")"
case "$(uname -m):$(cat arch)" in
  x86_64:x64|aarch64:arm64|arm64:arm64) ;;
  *) echo "Download the package matching your Linux CPU."; exit 1 ;;
esac
if [ "$(id -u)" = 0 ]; then echo "Run as a regular user, without sudo."; exit 1; fi
command -v xdg-open >/dev/null || { echo "Install xdg-utils first."; exit 1; }
./node --version >/dev/null
dir="$HOME/.local/opt/beam-remote"
menu="$HOME/.local/share/applications"
if [ -e "$dir" ] && [ ! -e "$dir/.beam-linux" ]; then echo "$dir already exists."; exit 1; fi
mkdir -p "$dir/public" "$menu"
touch "$dir/.beam-linux"
if [ -f "$dir/service.cjs" ]; then "$dir/node" "$dir/service.cjs" stop; fi
install -m 700 node "$dir/node"
install -m 600 beam.cjs service.cjs INSTALL.md THIRD-PARTY.txt NODE-LICENSE "$dir/"
install -m 600 public/* "$dir/public/"
# Escape the home path for the desktop entry Exec key.
path=$(printf '%s' "$dir" | sed 's/[\\"$'"\`"']/\\\\\\\\&/g;s/%/%%/g')
for action in start stop; do
  name='Beam Remote'
  if [ "$action" = stop ]; then name='Stop Beam'; fi
  cat > "$menu/beam-remote-$action.desktop" <<ENTRY
[Desktop Entry]
Type=Application
Name=$name
Exec="$path/node" "$path/service.cjs" $action
Icon=$dir/public/beam.png
Terminal=false
Categories=AudioVideo;
ENTRY
done
echo "Installed. Choose Beam Remote in Applications."
