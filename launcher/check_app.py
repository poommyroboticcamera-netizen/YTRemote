"""Check ZIP integrity, bundle resources, both Mach-O slices and their ad hoc code directory digests.
This does not validate an Apple identity or notarization ticket.
"""
import struct,hashlib,plistlib,zipfile,sys
from pathlib import Path
def digest(data):
 return hashlib.sha256(data).digest()
def verify(app):
 contents=app/'Contents'
 binary=(contents/'MacOS/Beam').read_bytes()
 plist=(contents/'Info.plist').read_bytes()
 assert plistlib.loads(plist)['CFBundleExecutable']=='Beam'
 resources=(contents/'_CodeSignature/CodeResources').read_bytes()
 entries=plistlib.loads(resources)['files2']
 for path,entry in entries.items():
  assert digest((contents/path).read_bytes())==entry['hash2'],path
 assert struct.unpack_from('>II',binary)==(0xcafebabe,2)
 arch=set()
 for i in range(2):
  cpu,sub,offset,size,align=struct.unpack_from('>5I',binary,8+i*20)
  arch.add(cpu)
  data=binary[offset:offset+size]
  at=32
  loc=None
  for j in range(struct.unpack_from('<I',data,16)[0]):
   cmd,sz=struct.unpack_from('<II',data,at)
   if cmd==29:loc=struct.unpack_from('<I',data,at+8)[0]
   at+=sz
  assert loc
  blobs={}
  for j in range(struct.unpack_from('>I',data,loc+8)[0]):
   k,p=struct.unpack_from('>II',data,loc+12+j*8)
   blobs[k]=data[loc+p:loc+p+struct.unpack_from('>I',data,loc+p+4)[0]]
  cd=blobs[0]
  magic,total,version,flags,start,ident,special,n,limit,width,kind,platform,shift=struct.unpack_from('>9I4B',cd)
  assert magic==0xfade0c02 and flags&2 and width==32 and kind==2 and limit==loc
  for slot,source in ((1,plist),(2,blobs[2]),(3,resources)):
   assert cd[start-slot*32:start-(slot-1)*32]==digest(source)
  step=1<<shift
  assert n==(limit+step-1)//step
  for j in range(n):
   assert cd[start+j*32:start+(j+1)*32]==digest(data[j*step:min((j+1)*step,limit)])
 assert arch=={0x01000007,0x0100000c}
 print('Checked arm64, x86_64, ad hoc SHA-256 page digests, Info.plist and',len(entries),'resources. No Developer ID certificate.')
if __name__=='__main__':verify(Path(sys.argv[1]))
