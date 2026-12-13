"""Integral gold index for saddle 40. Coordinates are assembled millimetres."""
from pathlib import Path
import sys,json
D=Path(__file__).resolve().parents[1]
base=D.parent/'Meridian-IV'
sys.path.insert(0,str(base))
from core import M,m,np,tm,ex,ey,box,raw
def read(path):
 t=tm.load_mesh(path)
 return M(m.Mesh64(np.asarray(t.vertices,float),np.asarray(t.faces,np.uint64)))
def pointer():
 # The right face is both the measurement datum and the first layer.
 # Subsequent layers narrow the flag, so the free point needs no support.
 # An angled bottom web meets the existing front chamfer below the gold band.
 # The arm passes underneath 63, including its sideways insertion.
 # The throat spans z20.8..22.3 between the deck at 20 and fork at 23.
 rib=ex([(-74.4,21.9),(-74,22.3),(-66.5,22.3),(-66.25,22.55),
         (-66.25,25.6),(-66,25.6),(-66,25),(-63,22),(-61,22),
         (-62.2,20.8),(-73,20.8),(-73,21.1),(-74.4,21.1)],157.4,163)
 blade=ey([(157.4,21.5),(157.4,20.8),(162.4,16.9),(163,16.9),(163,21.5)],-74.4,-72.9)
 return rib+blade
if __name__=='__main__':
 out=D/'pointer'
 out.mkdir(exist_ok=True)
 (out/'layout').mkdir(exist_ok=True)
 import feed
 capture=[]
 def collect(name,*args):
  if name=='40-Saddle':capture.extend(args[-1])
 feed.part=collect
 feed.saddle()
 from core import swatch
 g=M()
 for c,solid in capture:
  g=g+solid if swatch('40-Saddle',c)=='G' else g-solid
 add=pointer()
 for col in 'NBKW':
  assert (add^read(base/f'solids/40-Saddle-{col}.stl')).volume()<0.0001
 gold=g+add
 f='40-Saddle-G.stl'
 raw(gold).export(out/f)
 assert tm.load_mesh(out/f).is_volume
 (out/'assembly.json').write_text(json.dumps([dict(part='40-Saddle',color='G',file=f)],indent=2))
 # Recenter the entire set on the standalone plate, preserving registration.
 jobs=[]
 for row in json.loads((base/'print.json').read_text()):
  if row['plate']!='04-Feed':continue
  row=dict(row)
  if row['part']=='40-Saddle':
   if row['color']=='G':t=raw(gold.rotate((0,90,0)).translate((-20.5,27.5,163)))
   else:t=tm.load_mesh(base/row['file'])
   t.apply_translation((3,4,0));t.export(out/row['file'])
   assert tm.load_mesh(out/row['file']).is_volume
  else:row['file']='../../Meridian-IV/'+row['file']
  jobs.append(row)
 (out/'print.json').write_text(json.dumps(jobs,indent=2))
 print('gold added mm³',gold.volume()-g.volume(), 'blade bounds',add.bounding_box())
