# เครื่องมือและการตั้งค่า

## ชุดที่ต้องใช้บน Windows

| รายการ | ใช้ทำอะไร |
| --- | --- |
| Git for Windows และ Codex Local | เปิดโฟลเดอร์โปรเจกต์ ทำงานกับประวัติ Git และเตรียมส่ง GitHub |
| Node.js 24 LTS พร้อม npm | ใช้ PowerShell กับ npm.cmd รองรับ Node ตั้งแต่ 22 ตาม package.json รอบย้ายตรวจบน Linux ด้วย Node 24.22.3 และ npm 11.19.1 |
| Chrome หรือ Edge รุ่นปัจจุบัน | เปิด Player ที่ 127.0.0.1 และอนุญาตให้เล่นเสียงเมื่อจำเป็น |
| Wi-Fi ที่ไว้ใจได้ | สำหรับทดสอบโทรศัพท์จริง มือถือและ Player ต้องสื่อสารกันได้ผ่าน IPv4 ภายใน |
| อินเทอร์เน็ต | ติดตั้งแพ็กเกจ โหลดภาพและบริการ YouTube การเล่นจริง และฟีดบัญชี |

ใช้ `npm.cmd ci` ในสำเนาใหม่เพื่อยึดเวอร์ชันทั้งหมดตาม [package-lock.json](package-lock.json) ซึ่งมีแพ็กเกจ esbuild ของ Windows x64 และ ARM64 ไม่มีความจำเป็นต้องคัดลอก node_modules จาก Linux

| แพ็กเกจ | เวอร์ชันใน lockfile | หน้าที่ |
| --- | --- | --- |
| qrcode | 1.5.4 | แสดง QR สำหรับจับคู่ |
| ws | 8.23.4 | เชื่อมต่อ WebSocket |
| esbuild | 0.28.2 | รวมเซิร์ฟเวอร์เป็น beam.cjs สำหรับส่งมอบ |

## ตัวแปรสภาพแวดล้อม

ไม่มีค่าลับที่ต้องตั้งก่อนทดสอบโมดูลหรือเริ่มใช้คลังตัวอย่าง สร้าง .env ข้าง server.js จาก [.env.example](.env.example) เฉพาะเมื่อต้องการ ค่าที่ตั้งไว้ในโปรเซสมีผลก่อน .env ให้เริ่มโปรเซสใหม่เมื่อแก้ไฟล์เอง หน้า /search-settings เปลี่ยนคีย์ขณะทำงานได้ เก็บคีย์ไว้ฝั่ง Player เท่านั้น

| ชื่อ | ค่าเริ่มต้นและขอบเขต |
| --- | --- |
| BEAM_PORT | 43880 จำนวนเต็ม 1024 ถึง 65515 ถ้าพอร์ตไม่ว่างลองถัดไปอีกไม่เกิน 20 พอร์ต |
| YOUTUBE_API_KEY | ว่างได้ ใช้ YouTube Data API v3 เพื่อแสดงผลออนไลน์ในหน้ารีโมต จำกัดคีย์ให้ใช้เฉพาะ API นี้ ดูโควตาที่ Google Cloud ไม่ใส่ค่าจริงใน Git |
| BEAM_NO_OPEN | ตั้งเป็น 1 ในโปรเซสเมื่อเรียก mac/service.cjs เพื่อไม่เปิดเบราว์เซอร์อัตโนมัติ ไม่ใช้กับ node server.js |
| BEAM_APP_LAUNCH | ตัวเปิด Mac ตั้งเป็น 1 ระหว่างเรียก Install.command ปกติไม่ต้องตั้งเอง |
| ZIG, RCODESIGN | พาธโปรแกรมสำหรับ launcher/build.py ค่าเริ่มต้น zig และ rcodesign ตาม PATH |
| ZIG_GLOBAL_CACHE_DIR | ตัวเลือกของ Zig สำหรับแคชเฉพาะเครื่อง ใช้พาธนอกรีโป |
| KEYSTORE, SIGN_PASS | ใช้เซ็น APK เท่านั้น KEYSTORE ชี้ไฟล์กุญแจนอกรีโป alias beam ส่วน SIGN_PASS มาจากตัวจัดการความลับของเครื่องบิลด์ สคริปต์ใช้ค่าเดียวสำหรับคลังและกุญแจ ห้ามเก็บใน .env ของแอป |
| SHOTS | โฟลเดอร์ผลภาพที่เตรียมไว้สำหรับ tests/phone.py ใช้นอกรีโป |

ห้ามส่ง .env, .paired.json, .running.json, ไฟล์ชั่วคราว, log, keystore หรือรหัสผ่านขึ้น GitHub แม้ .paired.json จะเก็บแฮช ข้อมูลยังเกี่ยวข้องกับการจับคู่ การย้ายซอร์สไม่ได้ย้ายสิทธิ์มือถือ บัญชี YouTube หรือคีย์เซ็น APK ตามไปด้วย

## ทางเลือกสำหรับทดสอบและแพ็กเกจ

- เว็บจำลองใช้ Python 3.12, Playwright, Pillow, zxing-cpp และ Chromium สภาพแวดล้อมเดิมมีเวอร์ชัน 1.62.0, 13.0.0 และ 3.2.2 ตามลำดับ แพ็กเกจ Python ชื่อ zxing-cpp ใช้ชื่อ import ว่า zxingcpp
- Android ใช้ Java, JDK 21 กับ target Java 8, Android SDK Platform 35, Build Tools 35, Bash และ zip โครงการนี้ใช้สคริปต์ตรง ไม่มี Gradle wrapper รันบน Linux หรือ WSL ที่มี SDK รุ่น Linux ในโครงสร้างที่สคริปต์ต้องการ ตัวแอปรองรับ API 26 ขึ้นไป
- จากโฟลเดอร์ android รูปแบบคำสั่งคือ `bash build.sh /absolute/sdk-layout /absolute/fresh-work /absolute/out/Beam.apk` ต้องมี android-35/android.jar และ android-15/ ที่มี aapt2, d8, zipalign, apksigner และ core-lambda-stubs.jar ใต้ sdk-layout ชื่อโฟลเดอร์นี้เป็นรูปแบบของสคริปต์เดิม ให้จัดพาธหรือ symlink จาก SDK จริง เครื่องมือเซ็นใช้ alias beam ต้องจัดเตรียมกุญแจเดิมอย่างปลอดภัยหากจะอัปเดตทับ APK ที่ติดตั้งไว้ ห้ามสร้างกุญแจใหม่แล้วอ้างว่าติดตั้งทับได้
- งานสแกนที่ยังค้างใช้ [ZXing Core 3.5.3](https://repo.maven.apache.org/maven2/com/google/zxing/core/3.5.3/) ภายใต้ Apache 2.0 ไฟล์ android/libs/zxing-core-3.5.3.jar มี SHA-256 `8d8064c1636fdaef7189dd9055c7d59950a8940a12f2293956446ec3c109fd82` ดู [ใบอนุญาต](android/assets/ZXing-LICENSE.txt) ไลบรารีนี้ยังไม่ได้บรรจุใน APK 1.7
- Mac ใช้ Python 3, Zig ที่รองรับเป้าหมาย macOS, rcodesign, Inkscape และ Bash ตาม launcher/build.py สร้างจากรากด้วย `python3 launcher/build.py /absolute/fresh-stage /absolute/out/Beam-Mac.zip` หลังบิลด์ Node และตรวจ manifest แล้ว ต้องมีไดเรกทอรีปลายทาง ตรวจบน macOS 13.5 ขึ้นไปทั้ง Apple Silicon และ Intel การเซ็นปัจจุบันเป็น ad hoc ยังไม่มี Developer ID หรือ notarization
- Install.command จัดหา Node.js 24.24.0 ฝั่ง Mac แล้วตรวจ SHA-256 ตามสถาปัตยกรรม แยกจาก Node สำหรับเครื่องพัฒนา Windows ดูประกาศสิทธิ์เดิมใน [THIRD-PARTY.txt](THIRD-PARTY.txt)
