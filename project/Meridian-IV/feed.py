from core import *
from cross import guide
import cross
LEAD=3
RADIAL=.32
FLANK=.95
RI=5.30
RO=6.20
F_AXIS=(-58,34)
ANCHORS=[(x,y) for x in (83,204) for y in (-67,-47)]
def rail():
 return ex([(-11,19),(-11,25),(-16,30),(-16,35),(-6,35),(-6,33),(6,33),(6,35),(16,35),(16,30),(11,25),(11,19)],89,203)
def anchor(x,y,female):
 # Printed upright, bed and screw share the same helix origin.
 k=.30
 a,b=(7,21) if female else (8,20)
 return thread(a/k,b/k,female,.33/k).translate((0,-FE[0],-FE[1])).scale((k,k,k)).rotate((0,-90,0)).translate((x,y,0))
def feed_sockets():
 return union(*[anchor(x,y,True) for x,y in ANCHORS])
def feed_thread(a,b,female=False):
 # Explicit helical flank breakpoints. Axial rise exceeds radial rise.
 seg=96
 triangles=[]; points=[]; rows=[]
 for i in range(seg):
  u=i/seg; theta=u*tau
  xs=[a,b]
  for n in range(int(a/LEAD)-1,int(b/LEAD)+2):
   for d in (-1.225,-.275,.275,1.225):
    x=(n+u)*LEAD+d
    if a+.0001<x<b-.0001:xs.append(x)
  row=[]
  for x in sorted(xs):
   phase=abs((x-u*LEAD+LEAD/2)%LEAD-LEAD/2)
   h=max(0,min(1,(1.225-phase)/FLANK))
   r=RI+(RO-RI)*h+(RADIAL if female else 0)
   row.append((x,len(points)))
   points.append((x,-58+r*cos(theta),34+r*sin(theta)))
  rows.append(row)
 for i in range(seg):
  u,v=rows[i],rows[(i+1)%seg];j=k=0
  while j<len(u)-1 or k<len(v)-1:
   if k==len(v)-1 or (j<len(u)-1 and u[j+1][0]-v[k][0]<v[k+1][0]-u[j][0]):
    triangles.append((u[j][1],v[k][1],u[j+1][1]));j+=1
   else:
    triangles.append((u[j][1],v[k][1],v[k+1][1]));k+=1
 for e,x in [(0,a),(-1,b)]:
  p=len(points);points.append((x,*F_AXIS))
  for i in range(seg):
   t=(p,rows[i][e][1],rows[(i+1)%seg][e][1]);triangles.append(t if e==-1 else t[::-1])
 return M(m.Mesh64(np.array(points,float),np.array(triangles,np.uint64)))
def feed_coupon():
 return feed_thread(141,151),xc(141,151,10,*F_AXIS)-feed_thread(140,152,True)
def index_body(socket=False):
 # Matching 30-tooth straight splines. Open sector on the apron shows phase.
 yz=[]
 for j in range(30):
  a,b=(4.42,3.58) if socket else (3.18,2.49)
  low,high=(9.26,10.60) if socket else (9.,10.34)
  for r,t in [(low,-a),(high,-b),(high,b),(low,a)]:
   q=radians(j*12+t)
   yz.append((F_AXIS[0]+r*cos(q),F_AXIS[1]+r*sin(q)))
 return ex(yz,128 if socket else 121,131.6)
def index_nut():
 n=index_body()-feed_thread(120,133,True)
 n-=lathe([(120,6.8),(121,6.8),(122.25,5.60)],F_AXIS)
 n-=lathe([(130.35,5.60),(131.6,6.8),(132,6.8)],F_AXIS)
 cuts=[('MY20',XS(121,122.2)),('W',box(120,132,-69,-65,33.45,34.55))]
 part('53-Index-nut','saddle','auto',(0,0),(0,-90,0),(-44,0,0),paint(n,cuts,'K'))
def fork(groove=False):
 # Slides toward +Y. Both sides of the pocket remain open at the bearing split.
 a,b=(-74,-42.8) if groove else (-85,-50)
 def x(y):return 209.1+.065*(y+58)
 # Clear the fork cheeks past the loaded position. The cone stops the collar.
 end=213.25 if groove else 212.4
 s=M.extrude(section([(x(a),a),(end,a),(end,b),(x(b),b)]),21.8 if groove else 21.2).translate((0,0,23.1 if groove else 23.4))
 if groove:return s
 return s-box(205,214,-70,-49,28.55,39.45)
def supports():
 # Top caps and feet share two long through screws at each station.
 for i,(x,y) in enumerate(ANCHORS):
  bolt=anchor(x,y,False)+cyl(x,y,19.85,2,26.15)+cyl(x,y,46,4.95,2.6,6)
  part(str(47+i)+'-Bearing-bolt','fixed','auto',(0,0),(180,0,0),(0,0,78),[('MY20',bolt)])
 def holes(x):
  return union(*[cyl(x,y,19,2.90,30) for _,y in ANCHORS[:2]])
 left=rr(77,89,-73,-41,20,46,3)-bore(3.77,76,90,F_AXIS)-holes(83)
 # Matching cone at the right of the bead prints without a free ledge.
 pocket=lathe([(198,5.25),(212.5,5.25),(212.5,9.4),(213.8,9.4),(217.95,5.25),(221,5.25)],F_AXIS)+fork(True)
 # Side face graduations on top, read at front of bearing housing.
 cuts=[('K',box(206,213,-73-j-.24,-73-j+.24,43.4,45)) for j in range(7)]
 cuts += [('MY20',box(206,213,-86,-82,22,46))]
 part('54-Thrust-fork','fixed','auto',(0,0),(90,0,0),(0,-38,0),paint(fork(),cuts,'W'))
 right=rr(199,219.6,-73,-41,20,46,3)-pocket-holes(204)
 right-=box(215.4,221,-45.65,-39,19,47)  # relieve heel beside the tailstock
 for name,s,rot,dz in [('42-Left-brass',left,0,28),('43-Right-brass',right^ZS(19,34),0,22),('51-Thrust-cap',right^ZS(34,47),180,47)]:
  cuts=[('CK60',ZS(22,43)),('MY20',ZS(43,44)),('K',ZS(44,47)),('MY20',ZS(33,35))]
  part(name,'fixed','auto',(0,0),(rot,0,0),(0,0,dz),paint(s,cuts,'CK40'))
def saddle():
 s=ex([(-66,25),(-63,22),(-49,22),(-38,33),(-27,33),(-21,27),(-21,22),(18,22),(21,25),(21,46),(18,49),(-66,49)],129,163)
 def taper(x): return 18.4+(x-146)*.041
 def loft(section,a,b):
  return M.hull_points(np.array([(x,y,z) for x in [a,b] for y,z in section(x)]))
 s-=ex([(-11.15,20),(-11.15,24.90),(-16.15,29.90),(-16.15,35),(16.15,35),(16.15,29.90),(11.15,24.90),(11.15,20)],128,164)
 s-=loft(lambda x:[(10,24),(taper(x),24),(taper(x),35),(10,35)],128,164)
 # Take-up strip beds on the Y+ wall. Advance narrow end toward -X.
 gib=loft(lambda x:[(10,24),(taper(x),24),(taper(x),34.8),(10,34.8)],125,167)
 gib-=ex([(9,22),(11.11,22),(11.11,24.94),(16.11,29.94),(16.11,37),(9,37)],124,168)
 part('52-Way-gib','saddle','auto',(0,0),(0,-90,0),(0,30,12),[('MY20',gib)])
 index_nut()
 s-=index_body(True)
 s-=union(feed_thread(136,156,True),xc(128,137,6.82,*F_AXIS),xc(155,164,6.82,*F_AXIS),xc(137,139,6.82,*F_AXIS,96,5.60),xc(153,155,5.60,*F_AXIS,96,6.82))
 g=guide()^ZS(49,57)
 for i,y in enumerate((-32,6)):
  def diamond(r,z):
   return np.array([(146-r,y,z),(146,y-r,z),(146+r,y,z),(146,y+r,z)])
  g+=M.hull_points(np.vstack([diamond(6.3,39),diamond(6.77,40),diamond(6.99,49.1)]))
  s-=M.hull_points(np.vstack([diamond(7.05,38.5),diamond(7.05,50)]))
  def pin(a,b,gap):
   def section(x):
    r=2.85+(x-146)*.025+gap
    return [(y-r,44),(y,44-r),(y+r,44),(y,44+r)]
   return loft(section,a,b)
  g-=pin(128,164,.14)
  s-=pin(128,164,.14)
  part(str(45+i)+'-Guide-key','saddle','auto',(0,0),(45,-1.01275,0),(44,0,32),[('MY20',pin(121,171,0))])
 g+=cross.thrust_bracket()
 part('44-Cross-way','saddle','auto',(0,0),(180,0,0),(0,-26,42),paint(g,[('CK40',ZS(48,51)),('W',ZS(55,56))]))
 cuts=[('CK40',ZS(20,24.4)),('MY20',ZS(24.4,25.6)),('CK40',ZS(46,48)),('K',ZS(48,57))]
 cuts.append(('W',box(131.6,135,-67,-64.5,33.45,34.55)))
 for j in (161.8,):
  cuts+=[('Y',xc(j,j+1.2,7.75,*F_AXIS)),('K',xc(j,j+1.2,7.15,*F_AXIS))]
 part('40-Saddle','saddle','auto',(0,0),(0,90,0),(0,-26,23),paint(s,cuts,'CK60'))
def leadscrew():
 ax=F_AXIS
 shaft=lathe([(198.8,5),(212.6,5),(212.6,9),(214,9),(218,5),(219.95,5),(222.55,7.6),
              (285,7.6),(288,10.6),(291,10.6),(294,13.6),(294,23.5),(295.5,25),(303,25),(304,24)],ax)
 threadbody=feed_thread(90.4,198.8)
 threadbody ^= lathe([(90.4,4.73),(94,6.3),(195,6.3),(198.8,5)],ax)
 shaft+=threadbody+lathe([(76,2.5),(77,3.5),(90.4,3.5),(90.4,4.73)],ax)
 def repeat(one,n):return union(*[spin(one,j*360/n,ax) for j in range(n)])
 shaft-=repeat(xc(293,305,1.1,-32.85,34,28),48)
 shaft-=repeat(xc(293,305,4.2,-40.5,34,48),6)
 def ring(ri,ro):
  return xc(302.8,304,ro,*ax)-xc(302,305,ri,*ax)
 marks=union(*[spin(box(302.8,304,-58+(8 if j%5==0 else 10),-45.8,33.55,34.45),j*12-90,ax) for j in range(30)])
 rim=union(*[spin(box(302.8,304,-58+21.98,-58+23.62,34-(.88 if j%5==0 else .49),34+(.88 if j%5==0 else .49)),j*12-90,ax) for j in range(30)])
 cuts=[('MY20',XS(212.6,218)),('K',XS(218,285)),('MY20',XS(285,288)),('CK60',XS(288,304)),
       ('Y',XS(295.5,297)),('K',xc(302.8,304,13,*ax)),('Y',marks),('Y',rim),('W',ring(6.5,7.4)),
       ('MY20',xc(302.8,304,5,*ax,6)),('K',box(302.8,304,-61,-55,33.35,34.65))]
 part('41-Longitudinal-feed','feed','auto',(0,0),(0,90,0),(65,0,0),paint(shaft,cuts,'W'))
def feed():
 saddle()
 supports()
 leadscrew()
