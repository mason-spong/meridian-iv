"""Run after shuttle.py, with optional path to Meridian-IV."""
import sys
from pathlib import Path
if len(sys.argv)>1:sys.path.insert(0,str(Path(sys.argv[1]).resolve()))
from shuttle import *
from scipy.spatial import cKDTree
def stl(path):
 s=tm.load(path)
 assert s.is_volume and s.is_watertight,path
 return s, M(m.Mesh64(np.array(s.vertices,float),np.array(s.faces,np.uint64)))
fv.load()
rows=json.loads((HERE/'assembly.json').read_text())
manifest={r['name']:r for r in json.loads((HERE/'manifest.json').read_text())}
report={'scope':'Exported geometry, rigid sampled configurations and prescribed flex only. No measured material behavior or wear. Distances mm.', 'assembly_mesh_hash':fv.report['inputs']['sha256_assembly_then_listed_meshes_then_trace'],'files':{}}
byid={60:[],140:[]}
for row in rows:
 p=HERE/row['file']
 q=HERE/'layout'/p.name
 a,v=stl(p)
 b,_=stl(q)
 man=manifest[row['part']]
 b.apply_translation(-np.array(man['offset']));b.apply_transform(tm.transformations.rotation_matrix(-pi/2,(1,0,0)))
 err=cKDTree(a.vertices).query(b.vertices)[0].max()
 assert err<.00005
 report['files'][p.name]={'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'print_sha256':hashlib.sha256(q.read_bytes()).hexdigest(),'print_roundtrip_max':float(err)}
 byid[int(row['part'].split('-')[0])].append(v)
selector=byid[140][0]; slide=core.union(*byid[60])
assert len(selector.decompose())==1 and len(slide.decompose())==1
# Validate zero material loss from original 60. Only added bosses above prior deck.
report['removal_mm3']=(fv.parts[60]-slide).volume();assert report['removal_mm3']<.001
delta=slide-fv.parts[60]
report['added_mm3']=delta.volume()
bare=fv.parts[60]
fv.parts[60]=slide
counts={}
def clear(v,p,key):
 for i,t in p.items():
  h=check(v,t)
  assert h<1.e-6,(key,i,h)
 counts[key]=counts.get(key,0)+1
for x in (-28,0,28):
 for d in np.arange(-22,21)/10:
  for y,r in ((0,-4),(1.25,0),(PARK,0),(1.875,0)):
   p=pose(x,d,y)
   clear(shift(selector,x+r,d),p,'selector_installed')
  clear(shift(track(),x,d),{i:v for i,v in p.items() if i!=60},'slide_additions')
print('Full stroke installed checks complete',flush=True)
# Prescribed elastic shape, disengaged with x=-4, engaged with x=0.
p=pose(0,0,PARK)
for x in np.arange(-50,-4,.25):
 f=0 if x<-15 else 1.32
 clear(shuttle(f,x),p,'mount')
for d in np.arange(0,1.33,.04):
 clear(shuttle(d,-15),p,'mount_raise')
 clear(shuttle(d,-4),p,'mount_drop')
for x in np.linspace(-4,0,161):
 f=.90*min(1,abs(x),abs(x+4))
 clear(shuttle(f,x),p,'cam_path')
for x in (-28,0,28):
 for d in (-2.2,0,2):
  p=pose(x,d,PARK)
  for h in np.linspace(-4,0,17):
   f=.90*min(1,abs(h),abs(h+4))
   clear(shift(shuttle(f,h),x,d),p,'cam_extremes')
print('Selector motion checked',flush=True)
# Back off collar on full-seated inward flank without rotating the dial.
s,n,k=-.28,.19,.245
for d in (-2.2,-.1,0,.3,2):
 screw=shift(turn(fv.parts[62],0,(s-d-k)*144),y=s)
 jam=shift(turn(fv.parts[69],0,(n-d)*144),y=n)
 leg=shift(slide,y=d)
 assert check(leg,screw)<1e-6
 for t in np.linspace(-2*k,PARK,45):
  for gap in (max(0,t),min(PARK,t+2*k)):
   nut=shift(turn(fv.parts[64],0,t*144),y=d+gap)
   clear(nut,{60:leg,62:screw,69:jam,140:shift(selector,-4,d)},'collar_rotation')
 for gap in np.linspace(PARK,PARK+2*k,11):
  nut=shift(turn(fv.parts[64],0,PARK*144),y=d+gap)
  clear(nut,{60:leg,62:screw,69:jam,140:shift(selector,0,d)},'float')
print('Handoff checked',flush=True)
p=pose(0,0,PARK)
report['gaps_live']={i:selector.min_gap(p[i],100) for i in [60,62,64,66,67,68,69]}
report['teeth_clear_gap']=shift(selector,-4).min_gap(p[64],10)
report['control_interference_mm3']={
 'misaligned_half_flute':check(selector,turn(p[64],0,11.25)),
 'push_past_stop':check(shift(selector,.5),slide),
 'pull_past_stop':check(shift(selector,-4.5),slide),
 'no_deflection_between_pockets':check(shift(selector,-2),slide)}
assert min(report['control_interference_mm3'].values())>.01
for dx in (-.10,.10):
 for dz in (-.10,.10):
  clear(selector.translate((dx,0,dz)),p,'placement_corners')
report['counts']=counts
report['flexibility']=[]
for dh in [.8,1.15]:
 for slop in (0,.20,.50):
  h=2.6;w=8.;L=18.9;e=2000;displacement=dh-slop
  report['flexibility'].append(dict(lift=dh,slop=slop,strain=1.5*h*displacement/L**2,force_N=3*e*(w*h**3/12)*displacement/L**3))
report['tilt_upper_bound_at_index_mm']=.2+.4*(164.5-145.6)/(145.6-129.1)
report['print_section_mm']=np.unique(np.round(tm.load(HERE/'layout'/'140-Selector-G.stl').vertices[:,2],4)).tolist()
assert np.allclose(report['print_section_mm'],[0,8])
(HERE/'verification.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2))
