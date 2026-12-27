#!/bin/bash
set -eu
DIR="$HOME/Library/Application Support/BeamRemote"
APP="$HOME/Applications/Beam Remote.app"
if [ ! -f "$DIR/.beam-remote" ]; then echo 'ไม่พบ Beam Remote'; exit 0; fi
echo 'ย้าย Beam พร้อมค่าตั้งและ API Key ไปถังขยะของบัญชีนี้หรือไม่? พิมพ์ YES เพื่อยืนยัน'
read -r answer
if [ "$answer" != YES ]; then exit 0; fi
cd "$HOME"
if [ -x "$DIR/node" ]; then "$DIR/node" "$DIR/service.cjs" stop;fi
DEST="$HOME/.Trash/BeamRemote-$(date +%Y%m%d-%H%M%S)"
mkdir -m 700 "$DEST"
SHORTCUT="$HOME/Desktop/เปิด Beam.app"
if [ -f "$DIR/.shortcut-created" ] && [ -L "$SHORTCUT" ] && [ "$(/usr/bin/readlink "$SHORTCUT")" = "$APP" ]; then
    mv "$SHORTCUT" "$DEST/" || echo 'กรุณาย้ายทางลัดที่ไม่ได้ใช้ไปถังขยะ'
fi

if [ -f "$DIR/.launcher-installed" ] && [ -d "$APP" ]; then mv "$APP" "$DEST/";fi
mv "$DIR" "$DEST/"
echo 'ย้ายไปถังขยะแล้ว หากเคยตั้งให้เปิดเมื่อเข้าสู่ระบบ ให้เอา Beam ออกจาก Login Items ด้วย'
