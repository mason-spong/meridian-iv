"""Re-read shipped STLs, then sample installed and insertion geometry."""
import sys,os
if len(sys.argv)>1: os.environ['MERIDIAN_ROOT']=sys.argv[1]
from jaws import *
import full_verify as f
from collections import defaultdict
import hashlib,itertools
digest=hashlib.sha256()
def stl(file):
 data=file.read_bytes()
 digest.update(data)
 t=tm.load(file)
 assert t.is_volume,file
 v=M(m.Mesh64(np.array(t.vertices,float),np.array(t.faces,np.uint64)))
 assert v.status()==m.Error.NoError,file
 return v
def read(label,d=D):
 rows=defaultdict(list)
 for row in json.loads((d/(label+'.json')).read_text()):
  k=int(row['part'].split('-')[0])
  rows[k].append(stl(d/row['file']))
 loaded={k:union(*w) for k,w in rows.items()}
 for k,v in loaded.items():
  assert v.volume()>0 and len([b for b in v.decompose() if abs(b.volume())>.001])==1
  for a,b in itertools.combinations(rows[k],2):assert f.check(a,b)<.001
 return loaded
def motion(x,part,dz):
 return part.translate((-x,-axisY,0)).rotate((0,0,dz*120)).translate((x,axisY,dz))
def run():
 f.load()
 addon=next(p/'Meridian-IV-Workshop' for p in (ROOT.parent,*D.parents) if (p/'Meridian-IV-Workshop'/'handles').is_dir())
 for subdir in ('handles','handles/wheel','shuttle'):
  f.parts.update(read('assembly',addon/subdir))
 for j in [15,16]:
  f.parts.pop(j)
  f.members['spindle'].remove(j)
 f.members['spindle'].extend([120,121,125])
 f.members['cross'].append(140)
 f.parts.update(read('assembly',addon/'crowns'))
 sys.path.insert(0,str(addon/'source'))
 from pointer import pointer
 f.parts[40]+=pointer()
 p=f.parts.copy()
 p[55]=stl(ROOT/'layout'/'55-Dial-key-G.stl').rotate((0,-90,0)).translate((311.4,-2,57.6))
 asm={**read('assembly'),**read('covers')};lay=read('print')
 p[1]=asm[1]
 for k,v in asm.items():
  assert abs(v.volume()-lay[k].volume())<max(.01,v.volume()*5e-6),(k,v.volume(),lay[k].volume())
  assert lay[k].bounding_box()[2]==0.
 report={'units':'mm, mm², mm³, degrees','inputs':f.report['inputs'],'sha256_extra_key_and_mount_meshes':digest.hexdigest()}
 counts=defaultdict(int)
 gaps=defaultdict(lambda:1000)
 def no_overlap(a,b,key,limit=.00001):
  h=f.check(a,b)
  assert h<limit,(key,h)
  counts[key]+=1
 def minimum(a,b,key,limit=25):
  A=a.bounding_box();B=b.bounding_box()
  if any(A[i+3]<B[i]-limit or B[i+3]<A[i]-limit for i in range(3)):return
  g=a.min_gap(b,limit)
  gaps[key]=min(gaps[key],g)
 for x,offset in zip(positions,[100,110]):
  u,n,s,c=[asm[offset+j] for j in range(4)]
  no_overlap(u,n,'frame_nut')
  # Stationary clamp, key, crank, full rotations, table-edge approach.
  for j,a in p.items():
   no_overlap(u,a,'static')
   if j!=1: minimum(u,a,'static_'+str(j),25)
  for deg in range(0,360,5):
   for k in f.members['spindle']+[41]:
    a=f.spin(p[k],(-58,34) if k==41 else (0,100),deg)
    no_overlap(u,a,'rotation')
    minimum(u,a,'moving_'+str(k))
  for travel in [-28,0,28]:
   for depth in [-2.2,0,2.0]:
    for collar in [0,1.5625]:
     q=f.pose(travel,depth,collar)
     for k in f.members['saddle']+f.members['cross']+f.members['dial']:
      no_overlap(u,q[k],'working')
      minimum(u,q[k],'slides_'+str(k))
  area=(u.translate((0,0,-.005))^p[1]).volume()/.005
  assert 531.8<area<532.3
  report['seat_area_'+str(x)]=area
  for item,label in ((u,'frame'),(asm[offset+4],'cover')):
   for travel,lift in [(i,4.5) for i in np.arange(-70.,.01,1.)]+[(0,j) for j in np.arange(0,4.5,.25)]:
    shifted=item.translate((0,travel,lift))
    for k,v in p.items():
     no_overlap(shifted,v,label+'_entry_'+str(k))
     if k!=1:minimum(shifted,v,label+'_entry_'+str(k),15)
     elif lift>=4.5: minimum(shifted,v,label+'_lip',15)
   for dx,dy,dz in [(.6,0,0),(-.6,0,0),(0,.6,0),(0,-.6,0),(0,0,-.1)]:
    assert f.check(item.translate((dx,dy,dz)),p[1])>1.,(label,dx,dy,dz)
    counts[label+'_interference_if_misaligned']+=1
  for offset_x in [-20,-10,10,20]:
   no_overlap(u,n.translate((offset_x,0,0)),'insert_nut')
  # Upper shoulder load carried by frame, nut can slide in from either side.
  for t in np.arange(15,45.01,.25):
   d=25.-t
   for back in (0.,6.):
    # For front insertion, slacken by 6 mm then raise the frame by 4.5 mm.
    lift=4.5 if back else 0
    rotor=motion(x,s,d-back)
    pad=c.translate((0,0,d-back))
    for k,v in [('frame_screw',u),('nut_screw',n),('cup_screw',pad)]:
     no_overlap(v,rotor,k)
     if k!='cup_screw': minimum(v,rotor,k,3)
    for k,v in [('frame_pad',u),('nut_pad',n)]:
     no_overlap(v,pad,k)
     minimum(v,pad,k+'_entry' if back else k,10)
    assert rotor.bounding_box()[5]<0 and pad.bounding_box()[5]<0 and n.bounding_box()[5]<0
    desk=box(-70,420,-78,220,-t,0)
    for k,v in [('frame',u),('nut',n),('screw',rotor),('pad',pad)]:
     no_overlap(v.translate((0,0,lift)),desk,k+'_desk')
    if back and t in (15,25,45):
     for slide in range(-70,0,2):
      for v in (u,n,pad,rotor):
       no_overlap(v.translate((0,slide,lift)),desk,'edge_entry')
   if t in [15,18,20,22,25,28,30,32,35,38,40,42,45]:
    report.setdefault('desk',{})[str(int(t))]=dict(turns_from_25=d/3,overall_drop=126-d,
     knob_gap=20.8-d,cup_nut_gap=56-t,entry_pad_to_desk=1.5)
  for dz in np.arange(-90,-19.76,.25):
   rotor=motion(x,s,dz)
   for v in [u,n]: no_overlap(v,rotor,'thread_in')
  # Thread flank and angular stop are geometric, with no elasticity.
  for dz in [-20,0,10]:
   for eps in [.32,-.32]:
    no_overlap(n,motion(x,s,dz).translate((0,0,eps)),'flank_bias')
   for eps in [.38,-.38]:
    assert f.check(n,motion(x,s,dz).translate((0,0,eps)))>.2
  for sign in [-1,1]:
   n2=n.translate((-x,-axisY,0)).rotate((0,0,sign*3)).translate((x,axisY,0))
   assert f.check(n2,u)>.1
  print('Swept',x,{k:v for k,v in gaps.items() if v<10},flush=True)
 report['checks']=counts;report['sampled_minima']={k:v for k,v in gaps.items() if v<24.99}
 report['scope']='Rigid discrete sweeps. The table is flat and square, with edge Y −78. No user hands, print error, creep, flex or assembly preload.'
 (D/'clearance.json').write_text(json.dumps(report,indent=2)+'\n')
if __name__=='__main__':run()
