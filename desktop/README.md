# สร้างแพ็กเกจคอมพิวเตอร์

ใช้ Linux, Python 3.12, Node.js 24, ImageMagick (convert), NSIS 3.11 พร้อมตัวแปลงไอคอน สำหรับ Windows ใช้ NSIS สร้างตัวติดตั้งระดับบัญชีผู้ใช้ สำหรับ Linux สร้าง tar.xz พร้อม install.sh ที่สร้างทางลัดในเมนู Applications ไม่ต้องติดตั้ง Node แยก

ดาวน์โหลดจาก https://nodejs.org/dist/v24.24.0/ ลงในโฟลเดอร์ runtimes นอก Git แล้วตรวจ SHA256 ตาม SHASUMS256.txt สคริปต์ตรวจซ้ำก่อนนำไฟล์ node และ LICENSE มาบรรจุ

- node-v24.24.0-win-x64.zip
- node-v24.24.0-win-arm64.zip
- node-v24.24.0-linux-x64.tar.xz
- node-v24.24.0-linux-arm64.tar.xz

จากรากโปรเจกต์ที่มี beam.cjs และ checksums.txt ตรงกัน

```sh
npm run verify:mac
node desktop/check-service.cjs
python3 desktop/build.py ../runtimes ../output
```

เลือกบิลด์เฉพาะระบบโดยต่อท้ายคำสั่งด้วย win-x64, win-arm64, linux-x64 หรือ linux-arm64 คั่นด้วยช่องว่าง ลิงก์การใช้งานอยู่ใน [INSTALL.md](../INSTALL.md) เครื่องมือสร้างชุด macOS ดู [DEPENDENCIES.md](../DEPENDENCIES.md) ก่อนเผยแพร่ ตรวจสมาชิกในแพ็กเกจและ checksum แยกทุกรุ่น ทดสอบติดตั้งและถอนบนเครื่องจริงด้วย
