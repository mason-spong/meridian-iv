from base import *
from feed import feed_sockets,rail
from head import head
from tooling import accessories,blade
import cross as slides
slides.bit=blade
from itertools import combinations
import sys
def build(section='all'):
 for sub in ('solids','layout','build','plates','renders'):(D/sub).mkdir(exist_ok=True)
 if section in ['all','bed']:bed(rail,feed_sockets)
 if section in ['all','cross']:cross()
 if section in ['all','bolts']:fasteners()
 if section in ["all","feed"]:
  from feed import feed
  feed()
 if section in ['all','head']:head()
 if section=='all':
  # Show both friction tapers 0.20 mm back from hard contact, preserving the
  # print orientation and material STLs. Flat-to-flat loaded checks are separate.
  from scipy.spatial.transform import Rotation
  for item in parts:
   if int(item['name'][:2]) in (54,66):
    v=np.array([.002 if item['name'].startswith('66-') else 0.,-.2,0.])  # center the .004 gap
    item['offset']=(np.array(item['offset'])-Rotation.from_euler('xyz',item['rotation'],degrees=True).apply(v)).tolist()
    item['box']=(np.array(item['box'])+np.tile(v,2)).tolist()
    for r in assembl:
     if r['part']==item['name']:
      f=D/r['file']
      t=tm.load(f,process=False);t.apply_translation(v);t.export(f)
  (D/'assembly.json').write_text(json.dumps(assembl,indent=2))
  for a,b in combinations(objects,2):
   u,v=objects[a],objects[b]
   if any(x<y for x,y in zip(u.bounding_box()[3:],v.bounding_box()[:3])) or any(x<y for x,y in zip(v.bounding_box()[3:],u.bounding_box()[:3])):continue
   inter=u^v
   if inter.volume()>.00001:print('CLASH',a,b,inter.volume(),inter.bounding_box())
 for a in parts:
  if len(a['bodies'])!=1:print('SPLIT',a['name'])
def pack(section='all'):
 xy={1:(174,160),60:(123,178),61:(141,160),64:(174,131),65:(126,119),66:(168,83),62:(174,182),63:(243,166),67:(215,168),68:(252,116),69:(284,116)}
 xy.update({10:(137,159),20:(252,159),11:(121,201),12:(173,201),13:(147,105),14:(221,202),15:(266,201),16:(121,251),21:(174,251),22:(259,105),23:(222,251),17:(269,251),
  40:(180,165),53:(243,79),54:(280,81),41:(123,163),42:(276,142),43:(276,185),44:(225,165),45:(139,91),46:(139,106),47:(180,100),48:(197,100),49:(214,100),50:(231,100),51:(277,233),52:(224,233)})
 p={1:'01-Bed',61:'07-Fine'}
 for i in xy:
  if 10<=i<=39:p[i]='02-Stocks' if i in (10,20) else '03-Spindle'
  if 40<=i<=59:p[i]='04-Feed'
 for i in range(8):
  xy[70+i]=(96+22.6*i,130);xy[80+i]=(96+22.6*i,174)
  p[70+i]=p[80+i]='06-Fasteners'
 rows=[]
 for row in prints:
  n=int(row['part'][:2])
  if n not in xy:print('MISSING',row['part']);continue
  x,y=xy[n];f=D/row['file']
  t=tm.load(f,process=False);t.apply_translation((x-165,y-160,0));t.export(f)
  if not tm.load(f).is_volume:print('MESH WARNING',row)
  row['plate']=p.get(n,'05-Slide')
  rows.append(row)
 for row in parts:
  n=int(row['name'][:2])
  if n in xy:
   x,y=xy[n];row['plate']=p.get(n,'05-Slide');row['offset']=(np.array(row['offset'])+[x-165,y-160,0]).tolist()
 if section in ['all','cross']:
  prints.clear();accessories()
  for r in prints:r['plate']='07-Fine'
  rows+=prints
 if section=='all':
  (D/'manifest.json').write_text(json.dumps([a for a in parts if int(a['name'][:2]) in xy],indent=2))
 (D/(('print' if section=='all' else section)+'.json')).write_text(json.dumps(rows,indent=2))
if __name__=='__main__':
 sec=sys.argv[1] if len(sys.argv)>1 else 'all'
 build(sec);pack(sec)
