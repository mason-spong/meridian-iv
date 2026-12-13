"""Check installed geometry, ruler registration and the first three gold layers.
Supply paths to the paired and archived standalone verification directories.
"""
from pointer import D,base,read,pointer,box,np,tm,sys,Path,json
from optics.reader import paths
import shapely as sh
from hashlib import sha256
p=pointer()
ticks={}
for col in 'GW':
 faces=tm.load(D/f'jaws/installed/01-Bed-{col}.stl').triangles
 a=faces[np.all(abs(faces[:,:,1]+72)<.0001,axis=1)][:,:,[0,2]]
 for t in sh.get_parts(sh.union_all(sh.polygons(a)) & sh.box(134,7,192,17)):
  u,b,v,h=t.bounds
  x=(u+v)/2
  assert abs(x-round(x))<1e-4 and col==('W' if (round(x)-163)%5 else 'G')
  assert round(x) not in ticks
  ticks[round(x)]=(b,h)
assert sorted(ticks)==list(range(135,192)) and min(ticks,key=ticks.get)==163
tip=tm.load_mesh(D/'pointer/40-Saddle-G.stl').vertices
tip=tip[tip[:,2]<17]
assert len(tip)>0 and abs(tip[:,0].max()-163)<1e-5
assert min(tip[:,2])-max(h for b,h in ticks.values())>.499
# A continuous deck envelope covers the entire 56 mm sweep. Fork 63 rides with 40.
deck=box(0,292,-72,58,0,20)
gap=min(p.translate((dx,0,0)).min_gap(deck,3) for dx in np.linspace(-28,28,113))
fork=p.min_gap(read(base/'solids/63-Thrust-key-G.stl'),3)
assert gap>.799 and fork>.699,(gap,fork)
data=dict(scope='Nominal geometry plus estimated extruded bead footprints. No physical print or fit test.',
 ruler_marks=len(ticks),travel_mm=[-28,28],zero_x_mm=163,deck_gap_mm=round(gap,4),fork_gap_mm=round(fork,4),slices={})
for path in map(Path,sys.argv[1:]):
 r=json.loads((path/'verified.json').read_text())
 g=path/'slice/plate_1.gcode'
 assert sha256(g.read_bytes()).hexdigest()==r['gcode_sha256']
 name=Path(r['project']).stem
 assert json.loads((D/f'reports/{name}.json').read_text())['project_sha256']==r['project_sha256']
 box40=r['boxes']['40-Saddle']
 x,y=box40['x'],box40['y']
 with g.open() as f:
  it=paths(f,None,.61)
  gold=next(it)['filament_colour'].split(';').index('#E4BD68')
  a=np.asarray([row for l,row,feat in it])
 a=a[(a[:,0]>x-.5)&(a[:,0]<x+10)&(a[:,1]>y-.5)&(a[:,1]<y+12)&(a[:,7]==gold)]
 widths=[]
 for z in [.2,.4,.6]:
  b=a[np.isclose(a[:,5],z)]
  model=sh.union_all(sh.buffer(sh.linestrings(b[:,:4].reshape(-1,2,2)),b[:,4]/2,quad_segs=10))
  section=sh.LineString([(x+.45,y-.1),(x+.45,y+1.6)])
  assert any(c.intersection(section).length>=1.25 and c.bounds[2]>x+5 and c.bounds[0]<x+.12 for c in sh.get_parts(model))
  widths.append(round(model.intersection(section).length,3))
 data['slices'][name]=dict(tip_width_at_0_45_mm_by_layer_mm=widths,gcode_sha256=r['gcode_sha256'])
assert set(data['slices'])=={'Pair-03-04','04-Feed'}
(D/'reports/pointer.json').write_text(json.dumps(data,indent=2)+'\n')
print(data)
