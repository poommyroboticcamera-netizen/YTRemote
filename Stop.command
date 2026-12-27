#!/bin/bash
set -eu
DIR="$HOME/Library/Application Support/BeamRemote"
if [ -x "$DIR/node" ]; then
  cd "$DIR"
  exec ./node service.cjs stop
fi
echo 'ยังไม่ได้ติดตั้ง Beam'
