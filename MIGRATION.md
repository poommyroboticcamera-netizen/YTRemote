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

ปลายทางคือ [poommyroboticcamera-netizen/YTRemote](https://github.com/poommyroboticcamera-netizen/YTRemote) ซึ่งเป็น **Public** ในวันเตรียมย้าย โค้ดและประวัติทั้งหมดที่ push จะเปิดให้บุคคลทั่วไปเห็น ตรวจสิทธิ์เผยแพร่และความลับก่อนส่ง

โฟลเดอร์ Cloud เดิมไม่มี .git จึงเริ่มประวัติ Beam จากซอร์ส 1.7 แยก commit สำหรับร่าง QR และการย้ายเครื่อง แล้วรวมประวัติ main ของ GitHub ที่มี README เริ่มต้น (90be029) ไว้ในเครื่องโดยเก็บชื่อ YTRemote และคู่มือ Beam ทั้งหมด ไม่มีการ push จริง

ZIP ตั้งค่า origin ไว้แล้ว ส่วนการ clone จาก bundle ต้องเพิ่ม origin ครั้งแรก ใช้ชุดคำสั่งนี้ได้ทั้งสองกรณีใน PowerShell ที่รากโครงการ เข้าสู่ระบบผ่าน Git Credential Manager ของ Git for Windows เมื่อระบบถาม ห้ามฝัง token ใน URL

```powershell
$Repo = 'https://github.com/poommyroboticcamera-netizen/YTRemote.git'
if (-not (git remote | Select-String -Pattern '^origin$')) { git remote add origin $Repo }
if ((git remote get-url origin) -ne $Repo -or (git remote get-url --push origin) -ne $Repo) { throw 'Check origin URL' }
git status --short --branch
git fetch origin main
if ($LASTEXITCODE -ne 0) { throw 'Check GitHub access' }
git merge-base --is-ancestor origin/main main
if ($LASTEXITCODE -ne 0) { throw 'Review newer GitHub commits before pushing' }
git log --graph --oneline origin/main..main
git diff --stat origin/main...main
git push --dry-run origin main
```

รอบเตรียมย้าย Cloud อ่าน GitHub ได้ แต่การทดสอบ push แบบ dry run ตอบ HTTP 403 จึงยังไม่ยืนยันสิทธิ์เขียนผ่าน Git หากเจอ 403 บน Windows ให้ตรวจบัญชีที่ Git Credential Manager ใช้ สิทธิ์เขียนรีโป และข้อกำหนดของ branch หากมีประวัติใหม่ให้ตรวจและรวมงานก่อน ห้าม force push

เมื่อ dry run ผ่าน ตรวจการเปิดเผยซอร์สแล้ว และต้องการส่งขึ้น GitHub จริง ให้ใช้ `git push --set-upstream origin main` แล้วตรวจว่า `git ls-remote origin refs/heads/main` ตรงกับ `git rev-parse main`

## ขอบเขตการตรวจ

- ใช้ Beam เป็นรากรีโป ตรวจเทียบ 49 ไฟล์กับ Beam-1.7-Source.zip ตรงทุกไบต์ก่อนเขียนเอกสาร รุ่นนั้นเป็น commit 7387945 ต่อด้วย 9be75ff สำหรับไฟล์ QR และ ZXing อีก 4 ไฟล์
- คงโค้ดผลิตภัณฑ์และคู่มือเดิมไว้ เพิ่มคำสั่ง npm และทำให้ esbuild ใช้ UTF-8 ตรงกับวิธีแพ็กจริง ตรวจบันเดิลที่สร้างใหม่ตรงกับ beam.cjs รุ่นเดิมทุกไบต์ อัปเดต mac/checksums.txt ตาม README ที่ขยายเพิ่ม
- ตรวจไฟล์ใน Git และรูปแบบชื่อไฟล์บน Windows ตรวจแพตเทิร์นความลับที่พบบ่อยและแยกข้อมูล runtime ออกจากประวัติ การตรวจอัตโนมัติไม่รับประกันการตรวจพบข้อมูลลับทุกแบบ
- ทดสอบโมดูล 27 รายการผ่านบน Linux คอมไพล์ Java ทั้งสามไฟล์แยกด้วย JDK 21, Android 35, core-lambda-stubs.jar และ ZXing ผ่าน โดยมีคำเตือนเรื่อง Java 8 และ API กล้องเก่า การคอมไพล์นี้ไม่เปลี่ยนสคริปต์บิลด์ Android
- ไม่มีการติดตั้งหรือเปิดแอปจริงในรอบส่งมอบ ยังไม่ยืนยันการทำงานบน Windows, macOS, กล้อง Android และ YouTube สด
- ไม่ย้าย node_modules, แคช, ไฟล์แนบแชต, SDK, เครื่องมือชั่วคราว, ไฟล์ลับ หรือแพ็กเกจติดตั้งเก่านอกโฟลเดอร์โปรเจกต์มาไว้ใน Git ไฟล์ต้นทางยังอยู่ใน Cloud เก็บคีย์เซ็นรุ่นเดิมแยกในพื้นที่จัดการความลับของเจ้าของก่อนยุติการใช้ Cloud กุญแจเซ็นที่หายอาจทำให้ติดตั้ง APK ทับรุ่นเดิมไม่ได้
