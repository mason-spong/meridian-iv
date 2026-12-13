"""Rigid CAD and engineering screens. Run after handles.py using the same source-directory argument."""
from handles import *
from full_verify import check
fv.load()
details=json.loads((HOME/'parts.json').read_text())
d={int(r['part'][:3]):r for r in details}
def stl(path):
 t=tm.load(path)
 assert t.is_volume and t.is_watertight
 u=M(m.Mesh64(np.array(t.vertices,float),np.array(t.faces,np.uint64)))
 assert u.status()==m.Error.NoError
 return u
results={'units':'mm, degrees, MPa and newtons','scope':'Discrete rigid poses of exported assembly STLs. No strength, real-world clearance, creep, fit or wear claims. The original screw is sampled separately against the original machine in its own checks.','source_hash':fv.report['inputs']['sha256_assembly_then_listed_meshes_then_trace'],'poses':{},'exports':{}}
def group(section,root=HOME):
 out={}
 for row in json.loads((root/(section+'.json')).read_text()):
  i=int(row['part'].split('-')[0])
  file=root/row['file'];u=stl(file)
  results['exports'][str(file.relative_to(HOME))]=hashlib.sha256(file.read_bytes()).hexdigest()
  if i in out:
   assert check(u,out[i])<.001
   u+=out[i]
  assert u.status()==m.Error.NoError
  out[i]=u
 return out
p=group('assembly');q=group('print')
wr=HOME/'wheel'
d.update({int(r['part'].split('-')[0]):r for r in json.loads((wr/'parts.json').read_text())})
p.update(group('assembly',wr));q.update(group('print',wr))
assert sorted(p)==[13,120,121,125]
for i,g in p.items():
 assert len(g.decompose())==1 and len(q[i].decompose())==1
 a=g.rotate(d[i]['rotation']).translate(d[i]['offset'])
 diff=(a-q[i]).volume()+(q[i]-a).volume()
 assert diff<.4,(i,diff)
 assert abs(q[i].bounding_box()[2])<1e-6
 print('export',i,'symmetric difference mm3',diff,flush=True)
s=fv.parts.copy()
JAWS=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else HOME.parent/'jaws'
if (JAWS/'assembly.json').exists():
 del s[1]
 for row in json.loads((JAWS/'assembly.json').read_text()):
  file=JAWS/row['file']
  i=int(row['part'].split('-')[0])
  u=stl(file)
  s[i]=s[i]+u if i in s else u
  results['exports']['jaws/'+row['file']]=hashlib.sha256(file.read_bytes()).hexdigest()
 results['clamps_included']=True
else:results['clamps_included']=False
for j in [15,16]:del s[j]
s[13]=p.pop(13)
assert all(check(s[13],u)<=1e-6 for j,u in s.items() if j!=13)
def test(tag,u,objects):
 for j,b in objects.items():
  v=check(u,b)
  assert v<=1e-6,(tag,j,v)
 count=results['poses'].get(tag,0)+1
 results['poses'][tag]=count
for i,u in p.items():
 test('mounted',u,s|{j:b for j,b in p.items() if i<j})
# Check the preassembly of each captive grip over the threaded tip and the axle.
for i,sgn,step in [(121,1,80)]:
 for dx in np.arange(0,step+1,.5):
  test('sleeve slip-on',p[i].translate((sgn*dx,0,0)),{i-1:p[i-1]})
 for deg in range(90):
  axis=L if i==121 else A
  u=spin(p[i],deg,axis)
  for dx in [-.38,.38]:
   test('sleeve free rotation with axial drift',u.translate((dx,0,0)),{i-1:p[i-1],13:s[13],41:s[41]})
print('sleeves pass',flush=True)
# Drive wheel 13 thread in original pose. Leads and origins from head.screw.
for dx in np.arange(0,16.01,.16):
 ax=spin(p[120],-360*dx/5.20,L).translate((-dx,0,0))
 grip=p[121].translate((-dx,0,0))
 test('left installation with sleeve',ax,s|{121:grip})
 test('left installation moving sleeve',grip,s)
 mass=spin(p[125],-360*dx/5.20,(-41.,100.)).translate((-dx,0,0))
 test('counterpoise installation',mass,s|{120:p[120],121:p[121]})
print('left installation pass',flush=True)
# Existing contact between equipment parts excluded. Test each new part against all non-co-moving hardware.
sp=fv.members['spindle']
left_fixed={i:u for i,u in s.items() if i not in sp}
right_fixed={i:u for i,u in s.items() if i!=41}
bed=s[1]
gap=20.; min_desk=20.
for deg in range(360):
 for i in [120,121,125]:
  u=spin(p[i],deg)
  test('spindle 1 degree',u,left_fixed)
# Cross slide end poses and 113 saddle stations. Use all parts of the moving groups at the same wheel angle.
for travel in np.arange(-28,28.01,.5):
 for reach in [-2.2,0.,2.0]:
  v=fv.pose(travel,reach,1.5625)
  obj={j:v[j] for j in fv.members['saddle']+fv.members['cross']+fv.members['dial']}
  for i in p:
   u=p[i]
   test('traverse at three cross reaches',u,obj)
print('external sweeps pass',flush=True)
# Verify storage, the key's actual bearing face and the full carriage travel.
key=stl(SOURCE/'layout/55-Dial-key-G.stl').rotate((0,-90,0)).translate((311.4,-2,57.6))
park=key.translate((-305.4,58,0)).rotate((0,-90,-90)).translate((188,27,33))
test('parked key',park,s)
area=check(park.translate((0,0,-.01)),bed)/.01
assert area>80,area
results['key_support_mm2']=area
results['pin_gap_above_deck_mm']=park.bounding_box()[2]-20
for travel in np.arange(-28,28.01,.5):
 for reach in [-2.2,0.,2.0]:
  v=fv.pose(travel,reach,1.5625)
  for j in fv.members['saddle']+fv.members['cross']+fv.members['dial']:
   test('parked key versus carriage',park,{j:v[j]})
for deg in range(0,360,60):
 for x in range(46):test('key insertion at six phases',key.translate((x,0,0)),{41:spin(s[41],deg,W)})
# A fingertip tangent to the 50 mm rim in its upper sector.
# Keep the pad on the wheel near its right face, clear of wheel hardware.
minz=999.
for r in (9,11):
 for deg in range(30,151):
  a=math.radians(deg)
  ctr=(300,-58+(25+r+.1)*math.cos(a),34+(25+r+.1)*math.sin(a))
  pad=M.sphere(r,36).translate(ctr)
  minz=min(minz,ctr[2]-r)
  test('feed rim upper arc',pad,s)
results['upper_rim_min_pad_table_mm']=minz
# Opposing horizontal pads as the crank turns. Grip stations were checked with actual sleeve profiles.
# Counter-transform the moving fingertips into each wheel's own frame to test contact at each angle.
for r in (9,11):
 for i,axis,x0,orbit,radius,things in [(121,c.AX,-62.,41.,9.95,[11,13,14,17])]:
  minz=1e5
  fixed=left_fixed if i==121 else right_fixed
  rotated={j:s[j] for j in things}|({120:p[120],121:p[121],125:p[125]})
  for sign in [-1,1]:
   for deg in range(360):
    a=math.radians(deg)
    ctr=x0,axis[0]+orbit*math.cos(a)+sign*(radius+r+.02),axis[1]+orbit*math.sin(a)
    u=M.sphere(r,32).translate(ctr)
    minz=min(minz,ctr[2]-r)
    test('horizontal pinch against fixed hardware',u,fixed)
    test('horizontal pinch against rotating parts',spin(u,-deg,axis),rotated)
  assert minz>0
  results[f'grip_{i}_pad_diameter_{r*2}_desk_gap']=minz
print('hands pass',flush=True)
# Probe the old grip at midspan and the new grip for an inward wrap, relative to hub nuts 14/17.
bad={}
for r in [9,11]:
 for x,rg in [(-29,10),(-62,9.95)]:
  hits=[]
  for deg in range(360):
   a=math.radians(deg)
   finger=M.sphere(r,32).translate((x,41+(r+rg)*math.cos(a),100+(r+rg)*math.sin(a)))
   if any(check(finger,s[i])>1e-6 for i in [11,14,17]):hits.append(deg)
  bad[f'{x} at diameter {2*r}']=len(hits)
  if x==-62:assert not hits
results['hub_interference_sample_count_of_360_old_and_new']=bad
# Small-load screening. Cantilever round section, weakest diameter, no thread stress concentration.
# E=1500 MPa is illustrative. F includes the tangential hand load only. The diameter at threaded roots
# is used only for the stress bound. Deflection uses the journal overhang as a uniform beam.
loads=[]
for station,lever,minor,bearing,land,forces in [('left',53.,2*6.65*.65,13.6,19.5,[.42,1.,3.])]:
 for force in forces:
  M0=force*lever
  loads.append(dict(station=station,hand_N=force,arm_mm=lever,moment_Nmm=M0,minor_mm=minor,nominal_bending_MPa=32*M0/(math.pi*minor**3),journal_only_bend_mm=force*lever**3/(3*1500*math.pi*bearing**4/64),projected_pressure_MPa=force/(bearing*land)))
results['static_screen']=loads
results['counterpoise_hub_gap_mm']=min(p[125].min_gap(s[i],20.) for i in [11,14,17])
results['counterpoise_seat_mm2']=check(p[125].translate((.01,0,0)),s[13])/.01
results['left_pin_seat_mm2']=check(p[120].translate((.01,0,0)),s[13])/.01
# About the spindle, assuming uniformly dense solids only. Distinct from the sliced-filament estimate.
def balance(components):
 b=sum((u.volume()*1.24e-6*9.81*(c.raw(u).center_mass[1:]-c.AX) for u in components),start=np.zeros(2))
 return dict(gravity_torque_Nmm=float(np.linalg.norm(b)),hand_force_N=float(np.linalg.norm(b)/41.))
results['uniform_PLA_gravity_screen']={
 'old':balance([fv.parts[i] for i in [11,12,13,14,15,16,17]]),
 'outboard_on_old_wheel':balance([fv.parts[i] for i in [11,12,13,14,17]]+[p[i] for i in [120,121]]),
 'outboard_balanced':balance([s[i] for i in [11,12,13,14,17]]+[p[i] for i in [120,121,125]])}
(HOME/'verify.json').write_text(json.dumps(results,indent=2)+'\n')
print('complete')
