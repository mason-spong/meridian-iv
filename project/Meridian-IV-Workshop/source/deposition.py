"""Compact display-only extrusion polylines. No machine commands are stored."""
from pathlib import Path
import struct,hashlib,json,math,zlib,base64,sys
from concurrent.futures import ProcessPoolExecutor
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root.parent/'Meridian-IV/optics'))
from reader import paths
read=lambda p:json.loads(p.read_text())
def process(args):
 name,source=args
 report=read((root/('sample' if name=='14-Joint' else 'reports')/(name+'.json')))
 sha=hashlib.sha256(Path(source).read_bytes()).hexdigest()
 assert sha==report['gcode_sha256']
 # Delta coordinates in 25 micron units. A marker precedes each new
 # extrusion run with starting coordinates, tool and track width.
 raw=bytearray();index=[0];levels=[];last=None;segments=0
 marker=struct.Struct('<hHHBB');pair=struct.Struct('<hh')
 with open(source) as stream:
  lines=paths(stream,None,1000);next(lines)
  for level,(x,y,u,v,w,z,h,t,_,),feature in lines:
   if not levels or levels[-1]!=level:
    if levels:index.append(len(raw))
    levels.append(level);last=None
   assert 0<=t<6 and 0<w<2.55 and abs(level-z)<.001,(name,level,z,t,w)
   a,b,c,d,width=round(x*40),round(y*40),round(u*40),round(v*40),round(w*100)
   if (a,b)==(c,d):continue
   if last!=(a,b,width,t):raw.extend(marker.pack(-32768,a,b,width,t))
   raw.extend(pair.pack(c-a,d-b))
   last=(c,d,width,t);segments+=1
 index.append(len(raw))
 assert len(index)==len(levels)+1 and all(a<b for a,b in zip(index,index[1:]))
 data=dict(hash=sha,levels=levels,index=index,segments=segments,encoded=base64.b64encode(zlib.compress(raw,6)).decode())
 path=root/'reports/layers'/(name+'.json')
 path.write_text(json.dumps(data,separators=(',',':')))
 print(name,len(levels),segments,len(raw),path.stat().st_size,flush=True)
if __name__=='__main__':
 files=read(Path(sys.argv[1]))
 with ProcessPoolExecutor(max_workers=4) as pool:list(pool.map(process,files.items()))
