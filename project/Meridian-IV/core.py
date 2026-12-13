# /// script
# requires-python = ">=3.12"
# dependencies = ["manifold3d>=4","trimesh","shapely","numpy","scipy","fonttools"]
# ///
"""MERIDIAN No. 04 – metric, right-handed, X along the spindle, front is -Y.
Builds the assembly and the plate layouts from the same solids. No printer access.
"""
from pathlib import Path
import json, math, sys
from math import sin,cos,tau,pi,sqrt,atan2,radians,degrees,tan,acos
import numpy as np, trimesh as tm, manifold3d as m
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
D=Path(__file__).resolve().parent
M=m.Manifold
CS=m.CrossSection
AX=(0,100)
FE=(-30,44)
A=atan2(-40,-30)
UP=9.6
CLR=.35
J=8.7
R=6.1
R0,R1=6.65,8.55
P=8
MID=144
MIX=dict(W='#FFFFFF',K='#16181C',N='#042F56',B='#5B6579',G='#E4BD68',S='#A6A9AA')
def swatch(name,c):
 i=int(name[:2])
 if c=='W' and i in [12,21,41,44]:return 'S'
 if c=='Y' and 80<=i<=89:return 'S'
 if i==61:return 'W'
 return {'CK40':'B','CK60':'N','MY20':'G','Y':'G'}.get(c,c)
F='01-Frame'; G='02-Drive'; H='03-Fittings'; T='00-Trial'
def box(x,X,y,Y,z,Z):
 assert X>x and Y>y and Z>z,(x,X,y,Y,z,Z)
 return M.cube((X-x,Y-y,Z-z)).translate((x,y,z))
def union(*a):return M.batch_boolean(list(a),m.OpType.Add)
def sub(a,*b):return M.batch_boolean([a,*b],m.OpType.Subtract)
def cyl(x,y,z,r,h,n=96,r2=None):return M.cylinder(h,r,r if r2 is None else r2,n).translate((x,y,z))
def Xrot(s):return s.rotate((90,0,90))
def xc(x,X,r,y=0,z=100,n=112,r2=None):return Xrot(cyl(0,0,x,r,X-x,n,r2)).translate((0,y,z))
def section(p):
 t=np.array(p)
 if np.sum(t[:,0]*np.roll(t[:,1],-1)-np.roll(t[:,0],-1)*t[:,1])<0:t=t[::-1]
 return CS(t.copy())
def ex(p,x,X):return Xrot(M.extrude(section(p),X-x)).translate((x,0,0))
def ey(p,y,Y):return M.extrude(section(p),Y-y).rotate((90,0,0)).translate((0,Y,0))
def lathe(p,axis=AX,n=112):
 # points (station, radius)
 return Xrot(M.revolve(section([(0,p[0][0])]+[(r,x) for x,r in p]+[(0,p[-1][0])]),n)).translate((0,*axis))
def rr(x,X,y,Y,z,Z,r):
 return M.extrude(CS.square((X-x-2*r,Y-y-2*r)).offset(r,m.JoinType.Round,2,48),Z-z).translate((x+r,y+r,z))
def bevel(rows):
 # convex round rectangular station lofts
 a=[]
 for x,X,y,Y,z,r in rows:
  a.append(np.array([[i+r*cos(b),j+r*sin(b),z] for k,(i,j) in enumerate([(X-r,Y-r),(x+r,Y-r),(x+r,y+r),(X-r,y+r)]) for b in np.linspace(k*pi/2,(k+1)*pi/2,10)]))
 return union(*[M.hull_points(np.vstack([i,j])) for i,j in zip(a,a[1:])])
def spin(s,deg,axis=AX):return s.translate((0,-axis[0],-axis[1])).rotate((deg,0,0)).translate((0,*axis))
def gear(n,x,X,theta,axis):
 # involute with controlled top land, circular fillet at the root
 mod=5/3; r=n*mod/2; pa=radians(20); rb=r*cos(pa); rt=r+1.60; rf=r-2.47
 half=pi/(2*n)-.185/r
 def inv(a):return tan(a)-a
 def width(rr):return half+inv(pa)-inv(acos(min(1,rb/rr)))
 data=[]
 for k in range(n):
  phi=theta+tau*k/n
  flank=[(rf,width(rf))]+[(q,width(q)) for q in np.linspace(max(rb,rf+.01),rt,13)]
  for d,h in [(q,-b) for q,b in flank]+flank[::-1]:
   data.append((d*cos(phi+h),d*sin(phi+h)))
  for h in np.linspace(width(rf),tau/n-width(rf),6)[1:-1]:
   data.append((rf*cos(phi+h),rf*sin(phi+h)))
 poly=Polygon(data).buffer(.32,quad_segs=4).buffer(-.32,quad_segs=4).buffer(-.10,quad_segs=3).buffer(.10,quad_segs=3).simplify(.008)
 return ex(np.array(poly.exterior.coords)[:-1]+np.array(axis),x,X)
def thread(a,b,female=False,allow=.52):
 # Each ring runs down X at a fixed azimuth. Explicit flank edges, no stair approximation.
 verts=[]; idx=[]; faces=[]; segments=112
 for i in range(segments):
  angle=tau*i/segments
  xs=[a,b]
  for k in range(math.floor(a/P)-2,math.ceil(b/P)+2):
   xs.extend(v for u in (-3.18,-.82,.82,3.18) if a+1e-5<(v:=k*P+P*i/segments+u)<b-1e-5)
  if not female:xs.extend([a+6,b-7])
  line=[]
  for x in sorted(set(xs)):
   phase=abs((x-P*i/segments+P/2)%P-P/2)
   height=min(1,max(0,(3.18-phase)/2.36))
   if female:
    rad=R0+allow+height*(R1-R0)
   else:
    rad=R0+min(height,max(0,(b-x)/7),max(0,(x-a)/6))*(R1-R0)
   line.append((x,len(verts)))
   verts.append([x,FE[0]+rad*cos(angle),FE[1]+rad*sin(angle)])
  idx.append(line)
 # triangulate strips, pairing closest circumferential feature across the wrap
 for i in range(segments):
  u=idx[i];v=idx[(i+1)%segments];j=k=0
  while j<len(u)-1 or k<len(v)-1:
   if k==len(v)-1 or (j<len(u)-1 and u[j+1][0]-v[k][0]<v[k+1][0]-u[j][0]):
    faces.append((u[j][1],v[k][1],u[j+1][1]));j+=1
   else:faces.append((u[j][1],v[k][1],v[k+1][1]));k+=1
 for e,x in [(0,a),(-1,b)]:
  p=len(verts);verts.append((x,*FE))
  for i in range(segments):
   t=(p,idx[i][e][1],idx[(i+1)%segments][e][1]);faces.append(t if e==-1 else t[::-1])
 return M(m.Mesh64(np.array(verts,float),np.array(faces,np.uint64)))
def rotate_print(s):return s.rotate((0,-90,0))
def raw(t):
 z=t.to_mesh64()
 return tm.Trimesh(np.asarray(z.vert_properties)[:,:3],z.tri_verts,process=False)
parts=[];assembl=[];prints=[];objects={}
export_geometry=True
def part(name,group,plate,position,rotation,explode,solids):
 # Last paint wins. Each solid is an independent material region.
 print(name,flush=True)
 pieces={}
 for c,s in solids:
  c=swatch(name,c)
  for k in pieces:
   if k!=c:pieces[k]=pieces[k]-s
  pieces[c]=pieces[c]+s if c in pieces else s
 pieces={c:s for c,s in pieces.items() if not s.is_empty()}
 sm=union(*pieces.values())
 assert sm.status()==m.Error.NoError and sm.volume()>0,name
 objects[name]=sm
 if not export_geometry:return
 B=sm.rotate(rotation).bounding_box()
 offset=[position[0]-(B[3]+B[0])/2,position[1]-(B[4]+B[1])/2,-B[2]]
 for c,s in pieces.items():
  assert s.status()==m.Error.NoError and s.volume()>0
  for pr in (True,False):
   if not pr and plate==T:continue
   f=('layout' if pr else 'solids')+'/'+name+'-'+c+'.stl'
   v=s.rotate(rotation).translate(offset) if pr else s
   mesh=raw(v)
   mesh.export(D/f)
   rec=dict(part=name,color=c,file=f)
   if pr:prints.append(dict(rec,plate=plate))
   else:assembl.append(dict(rec,hex=MIX[c],group=group,explode=explode))
 pieces_n=[u.volume() for u in sm.decompose() if u.volume()>.001]
 print('    volume',round(sm.volume()),'bodies',len(pieces_n),'bbox',np.round(sm.bounding_box(),2),flush=True)
 parts.append(dict(name=name,plate=plate,volume=sm.volume(),bodies=pieces_n,offset=offset,rotation=rotation,box=sm.bounding_box()))
def paint(s,cuts,default='K'):
 return [(default,s)]+[(c,s^t) for c,t in cuts]
def XS(a,b):return box(a,b,-180,180,-100,240)
def ZS(a,b):return box(-180,450,-180,180,a,b)

class Outline(BasePen):
 def __init__(self,gs):super().__init__(gs);self.paths=[]
 def _moveTo(self,p):self.paths.append([p])
 def _lineTo(self,p):self.paths[-1].append(p)
 def _qCurveToOne(self,p,q):
  a,b,c=map(np.array,(self.paths[-1][-1],p,q))
  for t in np.linspace(0,1,6)[1:]:self._lineTo(a*(1-t)**2+b*2*t*(1-t)+c*t*t)
 def _closePath(self):pass
def letters(text,x,y,z,h,tracking=1):
 f=TTFont('/System/Library/Fonts/Supplemental/DIN Alternate Bold.ttf')
 gs=f.getGlyphSet(); scale=h/f['OS/2'].sCapHeight;w=0;allp=[]
 for ch in text:
  g=gs[f.getBestCmap()[ord(ch)]];pen=Outline(gs);g.draw(pen)
  for a in pen.paths:allp.append(np.array(a)*scale+[w,0])
  w+=g.width*scale+tracking
 shape=CS(allp)
 return M.extrude(shape,1.2).rotate((90,0,0)).translate((x-(w-tracking)/2,y+1.2,z))

def bore(r,a,b,axis=FE):
 y,z=axis
 # tangent facets leave no horizontal ceiling
 w=r/sqrt(2)
 return xc(a,b,r,y,z)+ex([(y-w,z+w),(y+w,z+w),(y,z+2*w)],a,b)
