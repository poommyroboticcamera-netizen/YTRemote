# ย้ายจาก Codex Cloud ไป Codex Local

## ชุดส่งมอบ

- **Beam-Windows-Local.zip** เป็นสำเนาทำงาน มีโฟลเดอร์ Beam พร้อมประวัติ Git เฉพาะโปรเจกต์ แตกในตำแหน่งใหม่และเปิดโฟลเดอร์นั้นได้เลย
- **Beam-Local.bundle** เป็น Git bundle แบบสมบูรณ์สำหรับกรณีที่เครื่องมือแตก ZIP ไม่เก็บ .git หรือเมื่อต้องการใช้ git clone ใช้ทางใดทางหนึ่งก็พอ
- ดูค่า SHA-256 ในไฟล์ Beam-Migration-SHA256.txt ที่แจกคู่กัน ตรวจด้วย PowerShell จากโฟลเดอร์ที่ดาวน์โหลด

```powershell
Get-FileHash -Algorithm SHA256 -Path .\Beam-Windows-Local.zip, .\Beam-Local.bundle
```

ถ้าต้องการใช้ bundle ให้รันจากโฟลเดอร์ที่มีไฟล์และเลือกไดเรกทอรีปลายทางใหม่ที่ยังไม่มีงานอื่น

```powershell
git clone --origin cloud-bundle --branch main .\Beam-Local.bundle .\Beam
Set-Location .\Beam
git status --short --branch
git log -3 --oneline
git fsck --full
```

remote ชื่อ cloud-bundle เป็นไฟล์อ้างอิงในเครื่อง ห้ามใช้เป็นปลายทาง GitHub ตรวจคำสั่งติดตั้งใน [README.md](README.md) หลังเปิด Codex Local

## เตรียม GitHub

โฟลเดอร์ Cloud เดิมไม่มี .git และไม่มี remote ตั้งต้น จึงเริ่มประวัติใหม่ที่ main จากซอร์สที่ตรวจเทียบกับไฟล์รุ่น 1.7 มี commit แยกสำหรับร่าง QR และงานย้ายเครื่อง ไม่ได้สร้างรีโปบนบริการภายนอกและไม่ได้ push

เมื่อต้องการเผยแพร่ ให้เลือกรีโป GitHub ที่มีสิทธิ์เขียนและยืนยันปลายทางก่อน แนะนำรีโปว่างแบบ Private สำหรับงานที่ยังไม่ได้ตรวจสิทธิ์เผยแพร่ ใช้ Git Credential Manager หรือ GitHub CLI บน Windows ห้ามฝัง token ใน URL ตัวอย่างใช้ HTTPS และอ่านชื่อรีโปจากผู้ใช้

```powershell
git remote -v
git status --short --branch
$Repo = Read-Host 'GitHub owner/repository'
if ($Repo -notmatch '^[a-zA-Z0-9-]+/[a-zA-Z0-9_.-]+$') { throw 'Use owner/repository only' }
if (git remote | Select-String -Pattern '^origin$') { throw 'Check the existing origin before continuing' }
git remote add origin "https://github.com/$Repo.git"
git remote get-url origin
git ls-remote origin
```

หาก git ls-remote ไม่สำเร็จ ให้ตรวจการล็อกอินและสิทธิ์ หากมี refs อยู่แล้ว ให้ fetch และตรวจประวัติร่วมกับเจ้าของก่อนเลือก branch ห้าม force push หรือเขียนทับประวัติเดิม หากปลายทางว่างและยืนยันแล้ว ให้ตรวจแบบไม่เขียนก่อน

```powershell
git push --dry-run origin main
```

เมื่อพร้อมส่งขึ้น GitHub จริงและได้รับอนุญาตแล้วเท่านั้น ให้ใช้ `git push --set-upstream origin main` แล้วตรวจ commit ด้วย `git ls-remote origin refs/heads/main` เปรียบเทียบกับ `git rev-parse HEAD`

## ขอบเขตการตรวจ

- ใช้ Beam เป็นรากรีโป ตรวจเทียบ 49 ไฟล์กับ Beam-1.7-Source.zip ตรงทุกไบต์ก่อนเขียนเอกสาร รุ่นนั้นเป็น commit 7387945 ต่อด้วย 9be75ff สำหรับไฟล์ QR และ ZXing อีก 4 ไฟล์
- คงโค้ดผลิตภัณฑ์และคู่มือเดิมไว้ เพิ่มคำสั่ง npm และทำให้ esbuild ใช้ UTF-8 ตรงกับวิธีแพ็กจริง ตรวจบันเดิลที่สร้างใหม่ตรงกับ beam.cjs รุ่นเดิมทุกไบต์ อัปเดต mac/checksums.txt ตาม README ที่ขยายเพิ่ม
- ตรวจไฟล์ใน Git และรูปแบบชื่อไฟล์บน Windows ตรวจแพตเทิร์นความลับที่พบบ่อยและแยกข้อมูล runtime ออกจากประวัติ การตรวจอัตโนมัติไม่รับประกันการตรวจพบข้อมูลลับทุกแบบ
- ทดสอบโมดูล 27 รายการผ่านบน Linux คอมไพล์ Java ทั้งสามไฟล์แยกด้วย JDK 21, Android 35, core-lambda-stubs.jar และ ZXing ผ่าน โดยมีคำเตือนเรื่อง Java 8 และ API กล้องเก่า การคอมไพล์นี้ไม่เปลี่ยนสคริปต์บิลด์ Android
- ไม่มีการติดตั้งหรือเปิดแอปจริงในรอบส่งมอบ ยังไม่ยืนยันการทำงานบน Windows, macOS, กล้อง Android และ YouTube สด
- ไม่ย้าย node_modules, แคช, ไฟล์แนบแชต, SDK, เครื่องมือชั่วคราว, ไฟล์ลับ หรือแพ็กเกจติดตั้งเก่านอกโฟลเดอร์โปรเจกต์มาไว้ใน Git ไฟล์ต้นทางยังอยู่ใน Cloud เก็บคีย์เซ็นรุ่นเดิมแยกในพื้นที่จัดการความลับของเจ้าของก่อนยุติการใช้ Cloud กุญแจเซ็นที่หายอาจทำให้ติดตั้ง APK ทับรุ่นเดิมไม่ได้
