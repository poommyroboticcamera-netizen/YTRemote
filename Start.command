#!/bin/bash
set -eu
DIR="$HOME/Library/Application Support/BeamRemote"
if [ ! -x "$DIR/node" ]; then
  exec /bin/bash "$(dirname "$0")/Install.command"
fi
cd "$DIR"
exec ./node service.cjs start
