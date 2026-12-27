#!/bin/bash
set -eu
umask 077
DIR="$HOME/Library/Application Support/BeamRemote"
if [ ! -x "$DIR/node" ];then echo 'โปรดเปิด Install.command ก่อน'; exit 1;fi
cd "$DIR"
echo 'ตั้งค่า YouTube Data API v3 สำหรับค้นหาในรีโมต'
echo 'ระบบจะเริ่มใหม่ คิวเดิมจะหาย แต่ยังจำอุปกรณ์ที่จับคู่ไว้'
echo 'วาง API Key แล้วกด Return (ซ่อนข้อความ) หรือพิมพ์ OFF เพื่อลบคีย์ กด Return เปล่าเพื่อยกเลิก'
IFS= read -rs api
echo
if [ -z "$api" ];then exit 0;fi
if [ "$api" = OFF ];then api='';elif ! [[ "$api" =~ ^[a-zA-Z0-9_-]{15,200}$ ]];then echo 'รูปแบบคีย์ไม่ถูกต้อง';exit 1;fi
printf '%s' "$api" | ./node -e '
const fs=require("node:fs")
const key=fs.readFileSync(0,"utf8")
const lines=fs.readFileSync(".env","utf8").split(/\r?\n/).filter(x=>x.trim()&&!/^\s*YOUTUBE_API_KEY\s*=/.test(x))
fs.writeFileSync(".env",lines.join("\n")+"\nYOUTUBE_API_KEY="+key+"\n",{mode:0o600})'
unset api
./node service.cjs stop
./node service.cjs start
