#!/bin/bash
set -eu
umask 077
cd -P "$(dirname "$0")"
RES="$PWD"
SOURCE="$(cd ../.. && pwd -P)"
DIR="$HOME/Library/Application Support/BeamRemote"
APP="$HOME/Applications/Beam Remote.app"
LOG="$HOME/Library/Logs/BeamRemote-start.log"
mkdir -p "$HOME/Library/Logs"
exec >"$LOG" 2>&1
fail() {
  /usr/bin/osascript -e 'display alert "Beam Remote" message "เปิดโปรแกรมไม่สำเร็จ โปรดตรวจว่าใช้ macOS 13.5 ขึ้นไป มีพื้นที่ว่าง และเชื่อมต่ออินเทอร์เน็ต จากนั้นดูรายละเอียดใน ~/Library/Logs/BeamRemote-start.log" as critical'
  exit 1
}
trap fail ERR
# A UI-only update can share the server version with an earlier installation.
same_ui() {
    local file
    for file in index.html app.js style.css; do
        /usr/bin/cmp -s "$RES/public/$file" "$DIR/public/$file" || return 1
    done
}
if [ -f "$DIR/.beam-remote" ] && [ -x "$DIR/node" ] && [ -f "$DIR/.app-1.7.0" ] && [ -f "$DIR/beam.cjs" ] && [ -f "$DIR/service.cjs" ] && same_ui; then
    /bin/bash "$DIR/Start.command"
else
    BEAM_APP_LAUNCH=1 /bin/bash "$RES/Install.command"
    touch "$DIR/.app-1.7.0"
fi
# Leave any existing application untouched. A second copy is optional.
if [ ! -e "$APP" ] && [ "$SOURCE" != "$APP" ]; then
    if /usr/bin/ditto "$SOURCE" "$APP"; then
        touch "$DIR/.launcher-installed"
    else
        /usr/bin/osascript -e 'display alert "Beam Remote" message "เปิดระบบแล้ว แต่คัดลอกแอปไปยัง Applications ไม่สำเร็จ ครั้งหน้าให้เปิดจากไฟล์เดิม"'
    fi
fi

# Optional Finder shortcut. Never overwrite an existing Desktop item or change Dock preferences.
SHORTCUT="$HOME/Desktop/เปิด Beam.app"
if [ ! -f "$DIR/.shortcut-1.2.1" ] && [ -d "$HOME/Desktop" ] && [ -x "$APP/Contents/MacOS/Beam" ] && [ -f "$APP/Contents/Resources/Launch.sh" ] && /usr/bin/cmp -s "$RES/Launch.sh" "$APP/Contents/Resources/Launch.sh"; then
    if [ ! -e "$SHORTCUT" ] && [ ! -L "$SHORTCUT" ]; then
        if /bin/ln -s "$APP" "$SHORTCUT"; then
            touch "$DIR/.shortcut-created" "$DIR/.shortcut-1.2.1" || true
        else
            echo 'สร้างทางลัดบนเดสก์ท็อปไม่ได้ ใช้แอปใน ~/Applications ได้ตามปกติ'
        fi
    fi
fi
