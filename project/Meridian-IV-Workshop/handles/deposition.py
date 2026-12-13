"""Read-only integration of Bambu model extrusion for a static gravity screen. No printer commands emitted."""
import hashlib,sys,re,math,json
from pathlib import Path
from collections import defaultdict,Counter
ROOT=Path(__file__).resolve().parent
def deposition(file):
 x=y=t=z=0
 idx=None;feature=None
 data={};tools={};moment=Counter()
 num=re.compile(r'([XYZEF])(-?[.0-9]+)')
 with open(file) as inp:
  for line in inp:
   if line.startswith('; Z_HEIGHT:'):z=float(line.split(':')[-1])-.1
   if line.startswith('; filament_density:'):rho=list(map(float,line.split(':')[-1].split(',')))
   if line.startswith('; filament_diameter:'):diam=list(map(float,line.split(':')[-1].split(',')))
   if line.startswith('; start printing object, unique label id:'):
    idx=int(line.split(':')[-1])
    if idx not in data:data[idx]=[0,0,0,1e6,1e6,-1e6,-1e6];tools[idx]=Counter()
   if line.startswith('; stop printing object'):idx=None
   if line.startswith('; FEATURE:'):feature=line[10:].strip()
   if line.startswith('T') and line.strip()[1:].isdigit():t=int(line.strip()[1:])
   if line.startswith(('G0 ','G1 ','G2 ','G3 ')):
    p={k:float(v) for k,v in num.findall(line.split(';')[0])}
    a,b=p.get('X',x),p.get('Y',y)
    if idx!=None and feature not in ['Prime tower','Custom'] and p.get('E',0)>0 and ('X' in p or 'Y' in p):
     assert line.startswith('G1 ')
     dm=p['E']*math.pi*diam[t]**2/4*rho[t]*1e-3
     tools[idx][t]+=dm
     moment[idx]+=dm*z
     m,mx,my,x0,y0,x1,y1=data[idx]
     data[idx]=[m+dm,mx+dm*(x+a)/2,my+dm*(y+b)/2,min(x,x0),min(y,y0),max(x,x1),max(y,y1)]
    x,y=a,b
 out={}
 for k,(m,mx,my,x0,y0,x1,y1) in data.items():
  out[k]=dict(g=m,centroid=[mx/m,my/m,moment[k]/m],xy_bounds=[x0,y0,x1,y1],tools_g=dict(tools[k]))
  print(k,round(m,3),[round(z,3) for z in out[k]['centroid']], [round(z,3) for z in out[k]['xy_bounds']],flush=True)
 return dict(objects=out,sha256=hashlib.sha256(file.read_bytes()).hexdigest())
if __name__=='__main__':
 ctl=deposition(Path(sys.argv[1]))
 drive=deposition(Path(sys.argv[2])) if len(sys.argv)>2 else json.loads((ROOT/'deposition.json').read_text())['spindle']
 drive['objects']={int(k):v for k,v in drive['objects'].items()}
 cls=ctl['objects']
 mass=lambda i:cls[i]['g']
 # Current source plate order 125 120 121. Verify setup coordinates for selected bodies.
 for i,cx,cy in [(100,245,108),(101,170,65),(102,170,125)]:
  assert math.dist(cls[i]['centroid'][:2],(cx,cy))<.1
 wheel=drive['objects'][100]
 assert math.dist(wheel['centroid'][:2],(147,105))<.3
 mGrip=mass(101)+mass(102);mCounter=mass(100)
 axisGrip=(mass(101)*(cls[101]['centroid'][2]-81.8)+mass(102)*(cls[102]['centroid'][2]-75.4))/mGrip
 axisCounter=cls[100]['centroid'][2]-43.0
 wtY=wheel['g']*(wheel['centroid'][1]-105)*.00981
 wtZ=wheel['g']*(147-wheel['centroid'][0])*.00981
 torque=lambda d:math.hypot(wtY+.00981*41*d,wtZ)
 couple=abs(mGrip*axisGrip-mCounter*axisCounter)*1e-3*.041*(2*math.pi)**2
 res=dict(scope='Relative E on moving positive model extrusions using profile diameters and densities. No purge tower, retractions or commissioning moves. Grip and mass centered on nominal orbits. Includes 13 first moment, excludes spindle, nuts and stock. Wheel axes based on original plate placement. No measured masses.',controls=ctl,spindle=drive,results=dict(grip_g=mGrip,counterpoise_g=mCounter,delta_g=mGrip-mCounter,handwheel_g=wheel['g'],unopposed_Nmm=torque(mGrip),opposed_Nmm=torque(mGrip-mCounter),opposed_rim_force_N=torque(mGrip-mCounter)/41,gravity_ripple_fraction=torque(mGrip-mCounter)/torque(mGrip),grip_axis_mm=axisGrip,weight_axis_mm=axisCounter,couple_at_one_hz_Nmm=couple))
 print(json.dumps(res['results'],indent=2))
 (ROOT/'deposition.json').write_text(json.dumps(res,indent=2)+'\n')
