"""Read-only review of a trusted checkout or a locally generated release."""
import argparse, gzip, hashlib, io, json, re, struct, zipfile, zlib
from pathlib import Path, PurePosixPath
from collections import Counter
from PIL import Image
from pypdf import PdfReader

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('folder',type=Path)
parser.add_argument('--deny',type=Path,help='One private literal per line. Keep outside the checkout.')
args=parser.parse_args()
terms=[s.strip().lower().encode() for s in args.deny.read_text().splitlines() if s.strip()] if args.deny else []
seen=set();stats=Counter();bad=set()
patterns={
 'local user path':rb'(?:/(?:Users|home)/[a-zA-Z0-9_-]+|[A-Z]:[\\]+Users[\\]+|/var/folders/[a-z0-9]{2}/)',
 'email':rb'(?<![.\w])[-a-z0-9._+]{1,64}@[a-z0-9.-]{1,100}\.[a-z]{2,12}\b',
 'credential':rb'(?:gh[pousr]_[0-9a-zA-Z]{32,}|github_pat_[a-zA-Z0-9_]{40,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]{0,12}PRIVATE KEY-----|sk-(?:proj-)?[a-z0-9_-]{36,})',
 'personal link':rb'(?:https?://[^ /\n]{1,64}:[^ /\n]{1,80}@|[a-z0-9-]+\.ts\.net\b|[?&](?:access_token|api_key|auth_token)=\w+)',
 'telephone':rb'\+1[- .](?:\(\d{3}\)|\d{3})[- .]\d{3}[- .]\d{4}\b'
}
patterns={k:re.compile(v,re.I) for k,v in patterns.items()}
def check(label,data,*,pixels=False):
 low=data.lower()
 if any(t in low for t in terms):bad.add((label,'private literal'))
 # Exclude huge lines of packed base64 before expensive structured text checks.
 if len(data)>32000:data=re.sub(rb'[a-zA-Z0-9+/]{400,}={0,2}',b' ',data)
 for kind,rule in patterns.items():
  # Raw texture channels occasionally spell short email-like byte sequences.
  # Keep all literal checks. Skip email syntax only for the verified pixel stream.
  if pixels and kind=='email':continue
  if rule.search(data):bad.add((label,kind))

def examine(label,data):
 check(label,label.encode())
 ext=Path(label).suffix.lower()
 if ext in ('.gcode','.key','.pem','.mov','.m4a','.log','.env'):bad.add((label,'unexpected file'))
 key=hashlib.sha256(data).digest()
 if key in seen:return
 seen.add(key)
 stats[ext]+=1
 if ext in ('.zip','.3mf'):
  with zipfile.ZipFile(io.BytesIO(data)) as z:
   check(label,z.comment)
   for info in z.infolist():
    n=info.filename
    if n.startswith('/') or '..' in PurePosixPath(n).parts:bad.add((label,'unsafe archive member'))
    check(label,info.comment+info.extra)
    if not info.is_dir():examine(label+'!'+n,z.read(n))
 elif ext=='.pdf':
  pdf=PdfReader(io.BytesIO(data))
  check(label,(str(pdf.metadata)+'\n'+'\n'.join(p.extract_text() for p in pdf.pages)).encode())
  if pdf.attachments:bad.add((label,'embedded attachments'))
 elif ext in ('.png','.jpg','.jpeg','.webp'):
  im=Image.open(io.BytesIO(data))
  check(label,repr({k:v for k,v in im.info.items() if k not in ('icc_profile','exif')}).encode())
  e=im.getexif()
  if set(e)-{34665,274} or 34665 in e and set(e.get_ifd(34665))-{40961,40962,40963}:bad.add((label,'image metadata'))
 elif ext=='.stl':check(label,data[:80])
 elif ext=='.glb':
  length=struct.unpack_from('<I',data,12)[0]
  check(label,data[20:20+length])
 elif ext in ('.mp4','.wav','.gz','.bin'):
  if data.startswith(b'\x1f\x8b'):data=gzip.decompress(data)
  elif ext=='.bin' and 'layers-' in label:data=zlib.decompress(data)
  pixels=key.hex()=='69e4451774a96aaab799c96c76f5d7f22aa75a54ca7b02bab4237c7a5465c1b2'
  check(label,b'\n'.join(re.findall(rb'[ -~]{5,}',data)),pixels=pixels)
 else:
  check(label,data)
  if ext=='.json' and '/layers/' in label:
   d=json.loads(data)
   if 'encoded' in d:
    import base64
    examine(label+'!layers-data.bin',base64.b64decode(d['encoded']))
for f in sorted(args.folder.rglob('*')):
 rel=f.relative_to(args.folder)
 if {'.git','.venv','__pycache__','node_modules'} & set(rel.parts):continue
 if f.is_symlink():bad.add((str(rel),'symlink'))
 elif f.is_file():examine(str(rel),f.read_bytes())
for name,kind in sorted(bad):print(kind,name)
print(len(seen),'unique members;',stats['.3mf'],'3MFs;',stats['.zip'],'ZIPs;',len(bad),'review flags')
if bad:raise SystemExit(1)
