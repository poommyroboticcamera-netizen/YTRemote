'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { randomBytes } = require('node:crypto')

// Local, script-free tab so third-party player code never sees a key input.
module.exports = function settings(root, isEnabled, update) {
  const csrf = randomBytes(32).toString('hex')
  const env = path.join(root, '.env')
  let saving = false
  function persist(value) {
    const lines = (fs.existsSync(env) ? fs.readFileSync(env, 'utf8') : '')
      .split(/\r?\n/)
      .filter((line) => !/^\s*(?:export\s+)?YOUTUBE_API_KEY\s*=/.test(line))
    const temp = env + '.' + randomBytes(8).toString('hex')
    fs.writeFileSync(temp, lines.join('\n').trimEnd() + '\nYOUTUBE_API_KEY=' + value + '\n', {
      mode: 0o600,
      flag: 'wx',
    })
    fs.renameSync(temp, env)
  }
  return async function route(req, res) {
    const html = (msg = '') => {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'same-origin',
        'Content-Security-Policy':
          "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      })
      res.end(`<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Beam · YouTube Search</title>
     <style>body{background:#101014;color:#eee;font:17px/1.6 system-ui,sans-serif;max-width:580px;margin:7vh auto;padding:20px}a{color:#ff9088}form{display:grid;gap:12px;margin:20px 0}input,button{padding:14px;font:inherit;color:white;border-radius:14px;border:1px solid #50505c;background:#22222a}button{background:#d9363c;cursor:pointer;font-weight:600}button.remove{background:transparent}strong{color:#77eac1}small{color:#c0c0cb}p{overflow-wrap:anywhere}</style>
     <small>BEAM REMOTE · 1.7</small><h1>ค้นหาบน YouTube</h1>
     <p>สถานะ / Status · <strong>${isEnabled() ? 'ตั้งค่าคีย์แล้ว · Key saved' : 'ยังไม่ได้ตั้งคีย์ · No API key'}</strong></p>
     ${msg ? '<p role="status"><strong>' + msg + '</strong></p>' : ''}
     <p>แอป Beam 1.7 บน Android ค้นผ่านหน้าเว็บ YouTube ในแอปได้โดยไม่ใช้คีย์ หากใส่คีย์ ผลจะปรากฏในรายการของ Beam อัตโนมัติหลังหยุดพิมพ์ และแตะคลิปเพื่อเล่นบน Mac ได้โดยตรง คำค้นจะใช้โควตาของโปรเจกต์</p>
     <ol><li><a target="_blank" rel="noopener noreferrer" href="https://console.cloud.google.com/apis/library/youtube.googleapis.com">เปิดใช้ YouTube Data API v3 · Enable API</a></li>
     <li><a target="_blank" rel="noopener noreferrer" href="https://console.cloud.google.com/apis/credentials">สร้าง API Key · Create key</a> ในโปรเจกต์เดียวกัน จำกัดสิทธิ์ให้ใช้เฉพาะ YouTube Data API v3</li>
     <li>กรอกคีย์ที่นี่ครั้งเดียว คีย์เก็บบน Mac เท่านั้น ไม่ต้องส่งให้มือถือหรือส่งในแชต</li></ol>
     <form method="post" action="/search-settings" autocomplete="off">
     <input type="hidden" name="csrf" value="${csrf}"><label for="key">YouTube Data API Key</label>
     <input id="key" type="password" name="key" required minlength="15" maxlength="200" autocomplete="off">
     <button name="action" value="save">ตรวจสอบและบันทึก · Verify &amp; save</button></form>
     ${isEnabled() ? '<form method="post" action="/search-settings"><input type="hidden" name="csrf" value="' + csrf + '"><button class="remove" name="action" value="remove">ลบคีย์ · Remove key</button></form>' : ''}
     <small>หลังบันทึกสำเร็จ ปิดแท็บนี้แล้วค้นหาบนมือถือได้ทันที ไม่ต้องจับคู่ใหม่<br>Close this tab after saving. Your remote updates automatically.</small></html>`)
    }
    const deny = () => {
      res.writeHead(403)
      res.end()
    }
    if (req.method === 'GET') return html()
    if (
      req.method !== 'POST' ||
      req.headers.origin !== 'http://' + req.headers.host ||
      req.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded'
    )
      return deny()
    let acquired = false
    try {
      let body = ''
      for await (const buf of req) {
        body += buf.toString()
        if (body.length > 1024) return deny()
      }
      const form = new URLSearchParams(body)
      if (form.get('csrf') !== csrf || !['save', 'remove'].includes(form.get('action'))) return deny()
      const value = form.get('action') === 'save' ? form.get('key') : ''
      if (form.get('action') === 'save' && (!value || !/^[a-zA-Z0-9_-]{15,200}$/.test(value.trim())))
        return html('ตรวจรูปแบบคีย์อีกครั้ง · Invalid key format')
      if (saving) return html('กำลังบันทึก · Please wait')
      saving = acquired = true
      await update(value.trim(), persist)
      return html(value ? 'บันทึกแล้ว ค้นหาจากมือถือได้เลย · Saved' : 'ลบคีย์แล้ว · Key removed')
    } catch (e) {
      return html(
        e.message === 'quota'
          ? 'โควตาหมด · Quota exceeded'
          : 'บันทึกไม่ได้ ตรวจคีย์ สิทธิ์ API อินเทอร์เน็ต และสิทธิ์เขียนไฟล์ · Could not save key',
      )
    } finally {
      if (acquired) saving = false
    }
  }
}
