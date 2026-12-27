#!/bin/bash
set -euo pipefail
umask 077
trap 'echo "ติดตั้งไม่สำเร็จ ตรวจพื้นที่ว่าง สิทธิ์ไฟล์ และดู README.md (บรรทัด $LINENO)" >&2' ERR
cd "$(dirname "$0")"
SRC="$PWD"
DIR="$HOME/Library/Application Support/BeamRemote"
APP="$HOME/Applications/Beam Remote.app"
if [ "$(uname -s)" != Darwin ]; then echo 'ตัวติดตั้งนี้ใช้กับ macOS เท่านั้น'; exit 1; fi
if [ "$EUID" -eq 0 ]; then echo 'โปรดเปิดโดยใช้บัญชีปกติ ไม่ต้องใช้ sudo'; exit 1; fi
CPU="$(uname -m)"
if [ "$(/usr/sbin/sysctl -in hw.optional.arm64 2>/dev/null || true)" = 1 ]; then CPU=arm64; fi
case "$CPU" in
  arm64) ARCH=arm64; NODE_SHA=83f766c7d54f39f0f8f99bf6ae4364c1db505399c2fb270155d3d975d2789c37; SHA=a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14 ;;
  x86_64) ARCH=x64; NODE_SHA=2e7ddcf69ddc3c213d7bf1e9d01cfa979e8b2d55473968f74c3f2f8d7de987b1; SHA=584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272 ;;
  *) echo 'ไม่รองรับ CPU นี้'; exit 1 ;;
esac
OS="$(/usr/bin/sw_vers -productVersion)"
echo "Beam Remote • macOS $OS • $ARCH"
MAJOR="${OS%%.*}"
MINOR="$(echo "$OS" | /usr/bin/cut -d. -f2)"
if [ "$MAJOR" -lt 13 ] || { [ "$MAJOR" -eq 13 ] && [ "$MINOR" -lt 5 ]; }; then echo 'ต้องใช้ macOS Ventura 13.5 ขึ้นไป'; exit 1; fi
if [ -e "$DIR" ] && [ ! -f "$DIR/.beam-remote" ]; then echo "พบโฟลเดอร์อื่นที่ $DIR กรุณาตรวจสอบก่อนติดตั้ง";exit 1;fi
mkdir -p "$DIR" "$HOME/Applications"
touch "$DIR/.beam-remote"
chmod 700 "$DIR"
TEMP="$(/usr/bin/mktemp -d "$DIR/setup.XXXXXXXX")"
BUNDLE="node-v24.24.0-darwin-$ARCH"
/usr/bin/shasum -a 256 -c mac/checksums.txt
hash_file() {
  /usr/bin/shasum -a 256 "$1" | /usr/bin/awk '{print $1}'
}
NODE="$DIR/node"
if [ -x "$NODE" ] && [ -f "$DIR/NODE-LICENSE" ] && [ "$(hash_file "$NODE")" = "$NODE_SHA" ]; then
  echo 'ใช้ Node.js ของ Beam เดิมที่ตรวจสอบแล้ว'
else
  ARCHIVE="$TEMP/runtime.tar.gz"
  echo 'กำลังดาวน์โหลด Node.js เฉพาะชิปที่ใช้จาก nodejs.org'
  /usr/bin/curl -fsSL --proto '=https' --proto-redir '=https' --connect-timeout 20 --max-time 300 --retry 2 "https://nodejs.org/dist/v24.24.0/$BUNDLE.tar.gz" -o "$ARCHIVE"
  if [ "$(hash_file "$ARCHIVE")" != "$SHA" ]; then echo 'ไฟล์ Node.js ไม่สมบูรณ์'; exit 1; fi
  /usr/bin/tar -xzf "$ARCHIVE" -C "$TEMP" "$BUNDLE/bin/node" "$BUNDLE/LICENSE"
  NODE="$TEMP/$BUNDLE/bin/node"
  if [ "$(hash_file "$NODE")" != "$NODE_SHA" ];then echo 'Node.js ไม่ตรงกับรุ่นที่กำหนด'; exit 1; fi
fi
"$NODE" -e 'if(process.versions.node!=="24.24.0" || process.arch!==process.argv[1])process.exit(1)' "$ARCH"
"$NODE" --check beam.cjs
"$NODE" --check public/app.js
if [ -x "$DIR/node" ] && [ -f "$DIR/service.cjs" ];then
  "$NODE" "$DIR/service.cjs" stop
fi
if [ "$NODE" != "$DIR/node" ];then
  mv -f "$NODE" "$DIR/node"
  mv -f "$TEMP/$BUNDLE/LICENSE" "$DIR/NODE-LICENSE"
  /bin/rm "$TEMP/runtime.tar.gz"
  rmdir "$TEMP/$BUNDLE/bin" "$TEMP/$BUNDLE"
fi
rmdir "$TEMP"
cp beam.cjs mac/service.cjs Start.command Stop.command Search-Key.command Uninstall.command README.md .env.example THIRD-PARTY.txt "$DIR/"
mkdir -p "$DIR/public"
cp public/* "$DIR/public/"
if [ ! -e "$DIR/.env" ]; then cp .env.example "$DIR/.env";fi
chmod 600 "$DIR/.env"
chmod 700 "$DIR/"*.command
if [ ! -e "$APP" ] && [ "${BEAM_APP_LAUNCH:-0}" != 1 ]; then
  if /usr/bin/osacompile -o "$APP" mac/launcher.applescript; then
    touch "$DIR/.launcher-installed"
    echo "เปิดครั้งต่อไปได้ที่ $APP"
  else
    echo 'สร้างไอคอนไม่สำเร็จ เปิดด้วย Start.command ได้ตามปกติ'
  fi
fi
echo 'เริ่มระบบและเปิดเบราว์เซอร์ เมื่อเห็น QR ให้สแกนด้วยมือถือที่อยู่บน Wi-Fi เดียวกัน'
/bin/bash "$DIR/Start.command"
