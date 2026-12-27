"""Build from the Beam directory with zig, rcodesign, Inkscape and a fresh staging directory."""
from pathlib import Path
from subprocess import run
import hashlib,os,plistlib,struct,shutil,zipfile,sys
base=Path.cwd()
stage=Path(sys.argv[1]).resolve()
output=Path(sys.argv[2]).resolve()
sign=os.getenv('RCODESIGN','rcodesign')
zig=os.getenv('ZIG','zig')
def call(*cmd): run(list(map(str,cmd)),check=True)
app=stage/'Beam Remote.app'
contents=app/'Contents'
bin=contents/'MacOS'/'Beam'
res=contents/'Resources'
for d in [bin.parent,res/'runtime',res/'mac',res/'public']:d.mkdir(exist_ok=True,parents=True)
for arch in ['x86_64','aarch64']:
 call(zig,'cc','-target',arch+'-macos.13.5','-Os','-Wl,-headerpad,1000','-o',stage/arch,'launcher/Beam.c')
call(sign,'macho-universal-create','-o',bin,stage/'x86_64',stage/'aarch64')
bin.chmod(0o755)
plist={'CFBundleDisplayName':'Beam Remote','CFBundleName':'Beam Remote','CFBundleExecutable':'Beam',
 'CFBundleIdentifier':'local.beamremote.mac','CFBundleIconFile':'Beam.icns','CFBundlePackageType':'APPL',
 'CFBundleInfoDictionaryVersion':'6.0','CFBundleShortVersionString':'1.7.0','CFBundleVersion':'170',
 'CFBundleDevelopmentRegion':'th','LSMinimumSystemVersion':'13.5','LSUIElement':True,
 'NSHighResolutionCapable':True,'NSBonjourServices':['_beamremote._tcp'],'NSLocalNetworkUsageDescription':'ให้มือถือบน Wi-Fi เดียวกันเชื่อมต่อเพื่อควบคุม YouTube บน Mac'}
(contents/'Info.plist').write_bytes(plistlib.dumps(plist))
icons=b''
for k,size in [('icp4',16),('icp5',32),('icp6',64),('ic07',128),('ic08',256),('ic09',512),('ic10',1024)]:
 png=stage/(k+'.png')
 if not png.exists(): call('inkscape','public/icon.svg','-w',size,'-h',size,'-o',png)
 data=png.read_bytes()
 icons+=k.encode()+struct.pack('>I',len(data)+8)+data
(res/'Beam.icns').write_bytes(b'icns'+struct.pack('>I',len(icons)+8)+icons)
for line in Path('mac/checksums.txt').read_text().splitlines():
 digest,name=line.split('  ')
 assert hashlib.sha256(Path(name).read_bytes()).hexdigest()==digest
 shutil.copy2(name,res/name)
for name in ['mac/checksums.txt','TEST-REPORT.md']:shutil.copy2(name,res/name)
shutil.copy2('launcher/Launch.sh',res)
for f in app.rglob('*'):
 f.chmod(0o755 if f.is_dir() or f==bin or f.suffix in ['.sh','.command'] else 0o644)
call(sign,'sign',app)
from check_app import verify
verify(app)
with zipfile.ZipFile(output,'w',compression=zipfile.ZIP_DEFLATED) as z:
 for f in sorted(app.rglob('*')):
  if f.is_file():z.write(f,f.relative_to(stage),compress_type=zipfile.ZIP_STORED if f.suffix=='.gz' else zipfile.ZIP_DEFLATED)
with zipfile.ZipFile(output) as z:
 assert not z.testzip()
 assert (z.getinfo(str(bin.relative_to(stage))).external_attr>>16)&0o111
print('ZIP OK',output,output.stat().st_size)
