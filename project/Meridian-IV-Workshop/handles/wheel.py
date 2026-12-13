"""Counterpoise wheel and mass. Printed and assembled wheel use the original 13 pose."""
from handles import *
from head import Polygon,ex,sin,cos,flute,screw,ann
BAL=( -41.,100.)
ROOT=HOME/'wheel'
def wheel():
 s=lathe([(-9,48.6),(-8.4,48.6),(-8,49),(1,49),(2.5,47.5),(2.5,22),(5.9,18.6)])
 s-=xc(-10,7,12.24,n=6)
 p=[(r*cos(a+v),100+r*sin(a+v)) for r,v,k in [(21,0,1),(38,.13,-1)] for a in np.linspace(-.32*k,.32*k,22)]
 hole=ex(np.array(Polygon(p).buffer(-2).buffer(2).exterior.coords)[:-1],-10,5)
 s-=union(*[spin(hole,360*i/6-37.5) for i in range(6)])
 s-=flute(-10,4,49.48,72,1.18)
 h=screw(-10,3.4,True,.65,.34).translate((0,41,0))
 s-=h+spin(h,180)
 cuts=[('K',ann(-10,4,38.5,52)),('G',ann(-10,-8,46,47.4)-box(-11,-7,-55,55,92.6,107.4)),('G',ann(-10,-8,18,19.6)),
 ('G',ann(1.5,3,45,46.5)),('B',XS(3,6))]
 for i in range(60):
  if i not in (0,1,29,30,31,59):cuts.append(('G' if i%5==0 else 'W',spin(box(-10,-8,40 if i%5==0 else 42,44.7,99.48,100.52),6*i)))
 pieces={}
 for clr,body in c.paint(s,cuts,'N'):
  for k in pieces:
   if k!=clr:pieces[k]-=body
  pieces[clr]=pieces[clr]+body if clr in pieces else body
 return pieces
def weight(x=-41.2):
 # Flat compass front. Gold stripes bookend the midnight barrel. Clocking varies with the thread.
 s=lathe([(x,13.7),(x+.6,13.7),(x+2.0,15.1),(x+4.4,15.1),(x+5.2,14.3),(-18.8,14.3),(-18,15.1),(-15.8,15.1),(-12.5,11.8),(-11.1,8.5),(-10.2,7.2),(-9,7.2)],BAL)
 # Run each flute out gently 2 mm before the next bead.
 tip=lathe([(x+4.8,.97),(-21.6,.97),(-19.6,.24)],(BAL[0]+14.71,BAL[1]),32)
 s-=union(*[spin(tip,12*i,BAL) for i in range(30)])
 s+=spin(screw(-9.1,2.3,False,.65).translate((0,41,0)),180)
 ring=xc(x-1,x+1.2,11.6,*BAL)-xc(x-2,x+2,10.4,*BAL)
 star=ex([(BAL[0]+v*cos(t*c.pi/8),100+v*sin(t*c.pi/8)) for t in range(16) for v in [9.3 if t%4==0 else 6.2 if t%2==0 else 3.1]],x-1,x+1.2)
 gold=s^(ring+star+XS(x+3,x+4.4)+XS(-17.6,-16.2))
 black=(s^(XS(x-1,x+3)+XS(-16.2,4)))-gold
 return {'N':s-(gold+black),'K':black,'G':gold}
def build():
 arm=sum(v.volume() for *_,v,bands in left())
 target=arm
 x=-43.0  # Adjusted using initial 95% sliced control plate.
 print('target',target,'X',x,flush=True)
 all_parts={13:('13-Handwheel',wheel()),125:('125-Counterpoise',weight(x))}
 records=[]
 assembly=[];layout=[]
 for num,(name,colors) in all_parts.items():
  g=union(*colors.values())
  assert g.status()==m.Error.NoError and len(g.decompose())==1
  print(name,g.volume(),g.bounding_box(),flush=True)
  rot=(0,-90,0)
  bb=g.rotate(rot).bounding_box()
  shift=(-(bb[0]+bb[3])/2,-(bb[1]+bb[4])/2,-bb[2])
  meta=dict(part=name,rotation=rot,offset=shift,volume_mm3=g.volume(),bounds=g.bounding_box(),dimensions=np.subtract(bb[3:],bb[:3]).tolist())
  records.append(meta)
  for clr,p in colors.items():
   assert p.status()==m.Error.NoError and p.volume()>0
   for folder,rows,solid in [('solids',assembly,p),('layout',layout,p.rotate(rot).translate(shift))]:
    (ROOT/folder).mkdir(exist_ok=True,parents=True)
    fn=f'{folder}/{name}-{clr}.stl'
    c.raw(solid).export(ROOT/fn)
    t=tm.load(ROOT/fn)
    assert t.is_volume and t.is_watertight,(fn,t.is_volume,t.is_watertight)
    rows.append(dict(part=name,file=fn,color=clr))
 for fn,obj in [('assembly',assembly),('print',layout),('parts',records)]:
  (ROOT/(fn+'.json')).write_text(json.dumps(obj,indent=2)+'\n')
if __name__=='__main__':build()
