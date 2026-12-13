"""Meridian IV turning controls, using the original thread, hub and feed wheel.
Run with the original CAD dependencies. All lengths mm, angles degrees.
"""
from pathlib import Path
import sys, math, json, hashlib, itertools
HOME=Path(__file__).resolve().parent
SOURCE=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else next(p/'Meridian-IV' for p in (*HOME.parents,HOME.parents[1]/'outputs') if (p/'Meridian-IV'/'core.py').is_file())
sys.path.insert(0,str(SOURCE))
import core as c, full_verify as fv, head
from core import M,m,tm,np,xc,box,spin,lathe,union,XS
L=(41.,100.);W=(-58.,34.);A=(-40.5,34.)
def scallop(axis,x,X,r,depth,n=18):
 return union(*[spin(xc(x,X,.97,axis[0]+r+.97-depth,axis[1],32),i*360/n,axis) for i in range(n)])
def left():
 # Free quill. Keep the complete female wheel geometry from 13, tapped on the model.
 shaft=lathe([(-81.8,9.2),(-81.2,9.2),(-80.2,10.2),(-76.8,10.2),(-75.8,9.2),(-75.8,6.8),(-9,6.8)],L)
 shaft-=scallop(L,-80.9,-76.1,10.2,.62,22)
 shaft+=head.screw(-9.1,2.3,False,.65).translate((0,41,0))
 # Barrel and slim neck on a single running sleeve. Clear the bore between the bearing lands.
 grip=lathe([(-75.4,10.1),(-74.8,10.1),(-73.5,11.4),(-70.4,11.4),(-67,10.2),(-62,9.95),(-57,10.2),
             (-51,11.7),(-48.6,11.7),(-45.2,9.0),(-16,9.0),(-13.6,10.1),(-11,10.1),(-9.4,8.6)],L)
 grip-=lathe([(-76,8.15),(-74.98,7.13),(-65,7.13),(-64.5,7.57),(-21,7.57),(-20.5,7.13),(-9.90,7.13),(-9,8.03)],L)
 return [
 ('120-Spindle-pin',-1,'K',shaft,[('G',-82,-80.4)]),
 ('121-Barrel-grip',-1,'N',grip,[('G',-72.6,-71.0),('G',-50.8,-49.2),('B',-45.2,-13.6),('G',-13.6,-12.2)])]
def generate():
 parts={};assembled=[];layout=[];records=[]
 for folder in ['solids','layout']:(HOME/folder).mkdir(exist_ok=True)
 for name,up,base,s,bands in left():
  i=int(name[:3])
  assert s.status()==m.Error.NoError and len(s.decompose())==1 and s.volume()>0,name
  parts[i]=s
  grouped={}
  root=s
  for clr,lo,hi in bands:
   p=s^XS(lo,hi)
   grouped[clr]=grouped[clr]+p if clr in grouped else p
   root-=XS(lo,hi)
  grouped[base]=root
  rot=(0,up*90,0)
  b=s.rotate(rot).bounding_box()
  shift=(-(b[0]+b[3])/2,-(b[1]+b[4])/2,-b[2])
  rec=dict(part=name,rotation=rot,offset=shift,volume_mm3=s.volume(),bounds=s.bounding_box(),dimensions=np.subtract(b[3:],b[:3]).tolist())
  records.append(rec)
  for clr,p in grouped.items():
   assert p.status()==m.Error.NoError and p.volume()>0
   for folder,rows,solid in [('solids',assembled,p),('layout',layout,p.rotate(rot).translate(shift))]:
    fn=f'{folder}/{name}-{clr}.stl'
    c.raw(solid).export(HOME/fn)
    t=tm.load(HOME/fn)
    assert t.is_volume and t.is_watertight,(fn,t.is_volume,t.is_watertight)
    rows.append(dict(part=name,file=fn,color=clr))
  print(name,'volume',round(s.volume(),2),'dimensions',np.round(rec['dimensions'],2),flush=True)
 for fn,obj in [('assembly',assembled),('print',layout),('parts',records)]:
  (HOME/(fn+'.json')).write_text(json.dumps(obj,indent=2)+'\n')
 return parts
if __name__=='__main__':generate()
