"""Meridian IV • twin portable clamps. Coordinates in mm, default table 25.
Run with the adjacent Meridian-IV source path as argument or set MERIDIAN_ROOT.
All generated files stay beside this script.
"""
import sys, os, json, math
from pathlib import Path
import numpy as np
from shapely.geometry import Polygon
D=Path(__file__).resolve().parent
ROOT=Path(sys.argv[1] if len(sys.argv)>1 and __name__=='__main__' else os.getenv('MERIDIAN_ROOT',D.parent.parent/'outputs'/'Meridian-IV')).resolve()
if not (ROOT/'core.py').is_file():
 ROOT=next((p/'Meridian-IV' for p in D.parents if (p/'Meridian-IV'/'core.py').is_file()),ROOT)
sys.path.insert(0,str(ROOT))
from core import M,m,tm,union,raw,box,cyl,ex,section,bevel,cos,sin,radians,pi,tau,sqrt,sub
from feed import feed_thread,rail,feed_sockets
from core import rr,paint,ZS,letters,ey,swatch
from base import BOLTS
axisY=-57
positions=(24,268)
rotations=[(0,-90,0),(0,0,0),(0,0,0),(180,0,0),(0,-90,0)]
names=['Anchor','Shoe-nut','Clamp-wheel','Pressure-cup','Escutcheon']
def polyarc(y,z,r,a,b,n=10):
 return [(y+r*cos(q),z+r*sin(q)) for q in np.linspace(radians(a),radians(b),n+1)]
def rosette(cy,cz):
 # Cut all eight rays off with a 0.84 mm land. Minimum center web 4.5 mm.
 for n in range(16):
  c=cos(n*pi/8);s=sin(n*pi/8)
  r=7.05 if n%4==0 else 4.8 if n%2==0 else 2.25
  for a in ([0] if n%2 else [-.42,.42]):
   yield cy+c*r-s*a,cz+s*r+c*a

def shell():
 # x normal to frame cheek. Outer curve, mouth, three-wall neck, root fillets.
 # Top crest concentric with the cast cheek. The dog seats 3.4 below the bed rim.
 crown=[(-110,25.5),*polyarc(-94.5,25.5,15.5,180,0,36)[1:]]
 toe=[*polyarc(-73.5,25.5,5.5,180,270)[1:],(-48.4,20),(-47.2,18.8),(-47.2,8.3),
      (-47.5,8),(-66.5,8),(-66.8,8.3),(-66.8,11.6),(-67.2,12),(-76,12),
      *polyarc(-76,6,6,90,180)[1:]]
 lower=[(-82,-58),*polyarc(-76,-58,6,180,270)[1:],(-69.35,-64),(-69.35,-76),(-44.65,-76),(-44.65,-68),(-41,-68),
    *polyarc(-41,-72,4,90,0)[1:],(-37,-82),*polyarc(-45,-82,8,0,-90)[1:],
    (-98,-90),*polyarc(-98,-78,12,270,180)[1:]]
 p=crown+toe+lower
 assert Polygon(p).is_valid
 # Pinstripe confined to the body and does not cross the engagement.
 P=Polygon([(-110,25.5),(-82,25.5)]+lower)
 assert P.is_valid
 base=ex(p,-14,14)
 for i in (-1,1):
  wedge=np.array([(i*13,-111),(i*16,-111),(i*16,-107),(i*13,-110)])
  base-=M.extrude(section(wedge),155).translate((0,0,-95))
  # Negative-space chase on the operator face, cut at 45 degrees to the build axis.
 for x in [-6,0,6]:
  c=section([(x-2.5,-111),(x-2.5,-110),(x-.65,-108.15),(x+.65,-108.15),(x+2.5,-110),(x+2.5,-111)])
  # curved ends in X-Z, no roof wider than groove depth
  recess=M.extrude(c,80).translate((0,0,-64))
  ends=union(*[cyl(0,0,0,2.5,6,36).rotate((-90,0,0)).translate((x,-112,z)) for z in (-60,12)])
  recess^=(box(x-3,x+3,-112,-106,-60,12)+ends)
  base-=recess
 # D-shaped relief for the screw shank, gabled roof on +X, minimum 1.75 mm wall, 0.67 mm roof bridge.
 r=8.9
 hole=cyl(0,axisY,-95,r,28,112)
 h=r/sqrt(2)
 roof=M.extrude(section([(h,axisY-h),(12.25,axisY-(2*h-12.25)),(12.25,axisY+(2*h-12.25)),(h,axisY+h)]),28).translate((0,0,-95))
 base-=(hole+roof)
 # A pinstripe follows the margins of each cast cheek. Preserve monolithic tongue.
 def inset(a):
  q=P.buffer(-a,quad_segs=12,join_style=1).buffer(-1.6,quad_segs=12).buffer(1.6,quad_segs=12)
  assert q.geom_type=='Polygon'
  return np.array(q.exterior.coords[:-1])
 gold=[]
 for side in [-1,1]:
  x0,x1=sorted([13*side,14.5*side])
  # The shank and circular head have different centerlines. Terminate
  # both rails at the same height instead of jogging one around the seal.
  # The 1.4 mm stripe ends in two complete 0.7 mm radius caps.
  ring=ex(inset(3.15),x0,x1)-ex(inset(4.55),x0-.1,x1+.1)
  ring^=box(x0-1,x1+1,-112,-30,-96,11)
  for station in (-106.15,-85.85):
   ring+=ex(polyarc(station,11,.7,0,360,48)[:-1],x0,x1)
  cy,cz=-94.5,25.5
  compass=ex([(cy+y*1.06,cz+z*1.06) for y,z in rosette(0,0)],x0,x1)
  ring2=ex(polyarc(cy,cz,10.15,0,360,144)[:-1],x0,x1)-ex(polyarc(cy,cz,8.95,0,360,144)[:-1],x0-.1,x1+.1)
  gold.extend([compass,ring2,ring])
  # thin front gilding, 6 x 0.2 mm in X, on uninterrupted flat flanks
  a,b=sorted([side*10.15,side*11.35])
  gold.append(box(a,b,-111,-108.7,-78,25.5))
 ornament=base ^ union(*gold)
 return {'N':base-ornament,'G':ornament}
def helix(a,b,internal):
 # Reuse the 3 mm pitch, 0.55 mm flat and 0.95 mm ramp. Expand radii without scaling fit.
 t=feed_thread(a,b,internal).to_mesh64()
 vs=t.vert_properties[:,:3].copy()
 yz=vs[:,1:]-(-58,34)
 r=np.linalg.norm(yz,axis=1)
 mask=r>1.
 yz[mask]*=(1+1.65/r[mask])[:,None]
 vs[:,:2]=yz
 vs[:,2]=t.vert_properties[:,0]
 return M(m.Mesh64(vs,t.tri_verts)).translate((0,axisY,0))
def nut():
 # Shoulder seated on the frame. 0.35 per face in a 24.7 mm wide pocket.
 n=bevel([(-11.4,11.4,-68.4,-45.6,-76,1.4),(-12,12,-69,-45,-75.4,2),(-12,12,-69,-45,-65,2),(-11,11,-68,-46,-64,1)])
 n-=helix(-77,-63,True)
 n-=cyl(0,axisY,-76.2,8.65,1.50,96,7.15)
 n-=cyl(0,axisY,-65.30,7.15,1.50,96,8.65)
 return {'G':n}
def turned(p):
 return M.revolve(section([(0,p[0][0])]+[(r,z) for z,r in p]+[(0,p[-1][0])]),128).translate((0,axisY,0))
def spindle():
 # Grip printed face-down, 24 chased scallops. Dual brass rings. No internal void.
 grip=turned([(-126,17.1),(-125.4,17.1),(-123.5,19),(-112.5,19),(-110.8,17.3),(-110.8,12.5),(-107.4,9.1),(-106.5,9.1),(-105,7.6),(-104,6.95)])
 cuts=union(*[cyl(19.8*cos(tau*i/24),axisY+19.8*sin(tau*i/24),-125,1.9,14.5,32) for i in range(24)])
 grip-=cuts
 # Both thread ends progressively lost in beveled transitions to avoid an unsupported crest.
 s=helix(-106,-34,False)
 s^=turned([(-106.1,7.0),(-104.3,7.0),(-103.1,8.1),(-36,8.1),(-34,6.9),(-33.9,6.8)])
 grip+=s+turned([(-34.2,6.95),(-34,6.95),(-33,4.4),(-29.5,4.4),(-28.8,3.7)])
 gold=grip ^ union(*[box(-25,25,-90,-30,z,z+1.4) for z in (-123.4,-114)])
 shank=grip ^ box(-25,25,-90,-30,-110.8,-25)
 return {'N':sub(grip,gold,shank),'G':gold,'S':shank}
def cup():
 # Dress face against desk underside, opening toward the wheel. Flat thrust at z=−28.8.
 p=turned([(-33,9.2),(-32.2,10),(-25.6,10),(-25,9.4)])
 p-=turned([(-34,5.8),(-33,5.8),(-32,4.8),(-28.8,4.8)])
 return {'K':p}
def bed():
 s=bevel([(0,292,-72,58,0,8),(0,292,-72,58,3,8),(1.4,290.6,-70.6,56.6,4.4,7),
 (1.4,290.6,-70.6,56.6,5.4,7),(0,292,-72,58,7,8),(0,292,-72,58,17.2,8),(.8,291.2,-71.2,57.2,18,7),(.8,291.2,-71.2,57.2,20,7)])
 s+=rail()
 s-=feed_sockets()
 # A through-window locator rises from a solid spine. Pins and toes
 # hang beside it, leaving the original top uninterrupted for brushing.
 # All shoulders slope inward as Z increases. Same white as the ways.
 s+=bevel([(188-w,188+w,39-d,39+d,z,r) for z,w,d,r in [
     (19,4.1,12.6,2.6),(21,4.1,12.6,2.6),(23,3.7,11.8,2.3),
     (32.4,3.7,11.8,2.3),(33,3.4,11.5,2.0)]])
 # Inset the five-sided window by 0.55 on its flats. 1 mm lead-in
 # and a recessed top keep the locator inside the gold key silhouette.
 def boss(z,d):
  a=3.2-d
  return [(188+x,27+y,z) for x,y in [
      (0,7.6+sqrt(2)*d),(a,10.8+(sqrt(2)-1)*d),(a,16-d),
      (-a,16-d),(-a,10.8+(sqrt(2)-1)*d)]]
 s+=M.hull_points(boss(32.6,.55)+boss(37.4,.55)+boss(38.4,1.55))
 for x in positions:
  # Blind vertical mortise with three lateral fences and a front shear lip.
  s-=box(x-14.4,x+14.4,-76,-46.8,11.4,24)+box(x-14.4,x+14.4,-67.2,-46.8,8,24)
 for x,y in BOLTS:
   s-=cyl(0,0,-1,9.38,6.5,6).rotate((0,0,30)).translate((x,y,0))+cyl(0,0,5.5,9.38,10,6,.25).rotate((0,0,30)).translate((x,y,0))+cyl(x,y,7,5.12,15)
 cuts=[('CK40',ZS(2.4,6.8)),('MY20',ZS(4,5.6)),('CK60',ZS(6.8,17.2)),('Y',ZS(17.2,18.2)),('W',ZS(20,60)),
 ('K',box(41,251,-73,-70.8,7,17.2)),('W',letters('MERIDIAN',77.2,-72,8.24,7.8,2.45)),('W',letters('NO. 04',231.45,-72,9.24,5.9,1))]
 # Bed scale. Read the right-hand end of the 34 mm saddle. Full height center.
 for i in range(-28,29):
  x=163+i
  a=.30 if i%5==0 else .235
  cuts.append(('G' if i%5==0 else 'W',box(x-a,x+a,-73,-70.8,8 if not i else 9.6 if i%10==0 else 11 if i%5==0 else 13.6,16.4)))
 for x in [117,207]:
  cuts+=[('Y',ey([(x+cos(t*pi/8)*r,12.1+sin(t*pi/8)*r) for t in range(16) for r in [4.6 if t%4==0 else 2.8 if t%2==0 else 1.5]],-73,-70.8))]
 # Fixed six-o'clock index. Wheel OD 50 at z34, bottom z9. At least 1.8 mm vertical gap.
 finger=rr(288,305,-66,-50,0,4,2.5)+ex([(-64,3),(-52,3),(-55.2,6.8),(-60.8,6.8)],290,305)
 s+=finger
 cuts += [('K',box(292,306,-68,-49,-1,8)),('G',ex([(-61,1),(-55,1),(-57.45,6.8),(-58.55,6.8)],303.4,306))]
 pieces={}
 for c,v in paint(s,cuts):
  c=swatch("01-Bed",c)
  for k in pieces:
   if k!=c:pieces[k]-=v
  pieces[c]=pieces[c]+v if c in pieces else v
 return pieces
def cover():
 # Lift by the knurled prow, then withdraw towards operator below screw.
 v=ex([(-74,20),(-48.4,20),(-47.2,18.8),(-47.2,8.3),(-47.5,8),(-66.5,8),
       (-66.8,8.3),(-66.8,11.6),(-67.2,12),(-74,12),(-75,13),(-75,19)],-14,14)
 for x in (-6,-3,0,3,6):
  v-=M.extrude(section([(x-1,-75.1),(x,-74.1),(x+1,-75.1)]),4.5).translate((0,0,12))
 g=(box(-15,15,-76,-70,17.2,18.2)^v)
 seal=cyl(0,-58,19,8.9,1,96)-cyl(0,-58,18.8,7.95,1.4,96)
 seal+=M.extrude(section(list(rosette(0,-58))),1).translate((0,0,19))
 g+=seal
 return {'N':v-g,'G':g}
def parts():
 return [shell(),nut(),spindle(),cup(),cover()]
def export():
 (D/'installed').mkdir(exist_ok=True)
 (D/'print').mkdir(exist_ok=True)
 a=[];p=[];q=[]
 for i,colors in enumerate(parts()):
  s=union(*colors.values())
  assert s.status()==m.Error.NoError and len([b for b in s.decompose() if abs(b.volume())>.001])==1
  print(i,s.volume(),s.bounding_box(),flush=True)
  assert abs(s.volume()-sum(c.volume() for c in colors.values()))<1e-4
  r=s.rotate(rotations[i])
  x,y,z,X,Y,Z=r.bounding_box()
  for j,x0 in enumerate(positions):
   name=f"{100+10*j+i}-{names[i]}"
   for color,part in colors.items():
    for data,folder,v in [(q if i==4 else a,'installed',part.translate((x0,0,0))),
      (p,'print',part.rotate(rotations[i]).translate((-(x+X)/2,-(y+Y)/2,-z)))]:
     fn=folder+'/'+name+'-'+color+'.stl'
     mesh=raw(v)
     mesh.export(D/fn)
     m2=tm.load(D/fn)
     assert m2.is_volume,(fn,m2.is_watertight,m2.is_winding_consistent)
     data.append(dict(part=name,file=fn,color=color))
 for color,part in bed().items():
  for data,folder,v in [(a,'installed',part),(p,'print',part.rotate((0,0,90)).translate((2,-152.5,0)))]:
   fn=folder+'/01-Bed-'+color+'.stl'
   mesh=raw(v)
   mesh.export(D/fn)
   m2=tm.load(D/fn)
   assert m2.is_volume,(fn,m2.is_watertight,m2.is_winding_consistent)
   data.append(dict(part='01-Bed',file=fn,color=color))
 for name,content in [('assembly',a),('print',p),('covers',q)]:
  (D/(name+'.json')).write_text(json.dumps(content,indent=2)+'\n')
if __name__=='__main__': export()
