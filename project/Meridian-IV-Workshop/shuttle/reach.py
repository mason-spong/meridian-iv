"""Thumb-pad proxies at rest. These checks do not represent the full hand or measured manipulation forces."""
from shuttle import *
fv.load()
fv.parts[60]=fv.parts[60]+track()
pads=[]
for x in (-28,0,28):
 for d in (-2.2,0,2):
  st=pose(x,d,PARK)
  for r in (9,11):
   for direction in (-1,1):
    for s in np.linspace(-4,0,9):
     f=.90*min(1,abs(s),abs(s+4))
     # Track the release end and the opposite rib, with finger touching from the side.
     end=177.9+s
     z=65.7+f*(1+1.5*((end-145.6)/18.9-1)) if direction<0 else 61.6
     xx=end+r if direction<0 else 122.15+s-r
     pad=M.sphere(r,32).translate((x+xx,A+4+d,z))
     hits=[i for i,v in st.items() if check(v,pad)>1.e-6]
     pads.append(dict(x=x,d=d,diameter=2*r,station='left raised grip' if direction>0 else 'right release tab',offset_X=s,hits=hits))
   st[140]=shift(shuttle(),x-4,d)
   for theta in range(-45,46,5):
    ang=math.radians(theta)
    xx=146+(14.25+r)*math.cos(ang)
    z=34+(14.25+r)*math.sin(ang)
    pad=M.sphere(r,32).translate((x+xx,-110.8+d,z))
    hits=[i for i,v in st.items() if i!=64 and check(v,pad)>1.e-6]
    pads.append(dict(x=x,d=d,diameter=2*r,station='collar right side',angle=theta,hits=hits))
   del st[140]
report={'scope':'Spherical fingertips only. At rest. Radii 9 and 11 mm. Eight samples per selector stroke plus the starting position. Finger on right side of loose 64, 1.8 mm from rear edge at axial lock datum, ±45° from horizontal. Contact surface itself omitted. Access to the final position alone does not establish a safe or comfortable grip.','tests':len(pads),'failures':[p for p in pads if p['hits']]}
print(report['tests'],len(report['failures']))
print(report['failures'][:8])
(HERE/'reach.json').write_text(json.dumps(report,indent=2,default=float))
