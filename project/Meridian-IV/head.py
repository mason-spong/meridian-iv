from core import *

def screw(a,b,f=False,k=1,allow=.42):
 return thread(a/k,b/k,f,allow/k).translate((0,-FE[0],-FE[1])).scale((k,k,k)).translate((0,0,100))
def ann(a,b,l,h):return xc(a,b,h)-xc(a-1,b+1,l)
def send(name,s,dx,cuts=[],base='CK40',up=1,fixed=False):
 part(name,'fixed' if fixed else 'spindle','auto',(0,0),(0,-90*up,0),(dx,0,0),paint(s,cuts,base))
def flute(a,b,r,n,w=1.4):
 return union(*[spin(xc(a,b,w,r,100,24),360*i/n) for i in range(n)])
def stock(a,tail=False):
 b=a+70; u=1 if not tail else -1
 side=[(45,20),(45,28),(43,30),(43,32),(22.5,32),(22.5,36),(19,40),(17,48),(17,68),(18,74),(21,80),(21,83),(22.5,86),(22.5,100)]
 p=side+[(22.5*cos(t),100+22.5*sin(t)) for t in np.linspace(0,pi,73)[1:-1]]+[(-y,z) for y,z in side[::-1]]
 s=ex(p,a,b)
 for x in [a+14,b-14]:
  for y in [-34,34]:
   w=5.4/sqrt(2)
   s-=cyl(x,y,19,5.4,15)+M.extrude(section([(x+u*w,y-w),(x+u*w,y+w),(x+u*2*w,y)]),15).translate((0,0,19))
 if tail:
  # The smooth nose rides on a dedicated pilot ahead of the threaded zone.
  s-=lathe([(215,10.49),(217,8.49),(235,8.49),(238,11.49),(257,11.49),(260,8.49)])
  s-=screw(256,287,True,1.25,.39)
 else:
  # Outboard plain journal, relief, backup nose land and loaded 45-degree seat.
  s-=lathe([(5,16.16),(7,14.16),(22,14.16),(23,15.16),(60,15.16),(61,14.35),(72,14.35),(77,19.35)])
 # chased flutes on both cheeks
 for i in range(7):
  cx=a+11+i*8
  for v in [-1,1]:
   s-=cyl(cx,v*19.6,48.5,3.7,19)
 t=a if tail else b-1
 cuts=[('CK40',ZS(20,28)),('MY20',ZS(28,29.4)),('CK40',ZS(29.4,36)),
       ('K',ZS(78,83)),('MY20',ZS(81,82)),('CK40',ZS(83,124)),
       ('MY20',ann(t,t+1,19,20.4)),('K',ann(t,t+1,16,18.4 if tail else 19))]
 # Centered eight-ray brass rose on the front barrel, flush, sealed by perimeter loops.
 med=a+35
 star=ey([(med+r*cos(i*pi/8),100+r*sin(i*pi/8)) for i in range(16)
         for r in [7.2 if i%4==0 else 4.9 if i%2==0 else 2.2]],-24,-19.8)
 # surface tint to a controlled radial depth
 band=ann(a,b,21.25,24)
 border=ey([(med+8.45*cos(i*tau/72),100+8.45*sin(i*tau/72)) for i in range(72)],-24,-19.8)
 border-=ey([(med+7.65*cos(i*tau/72),100+7.65*sin(i*tau/72)) for i in range(72)],-25,-18)
 # below the spindle center the stock has flat cheeks
 band+=box(a,b,-23,-21.25,91,100)
 # Leave the blue-grey barrel continuous through and around the gold rose.
 cuts.append(('MY20',band ^ (star+border)))
 # Flush brass piping follows the raised edges on both faces
 for x in (a+3,b-4.6):
  cuts.append(('MY20',box(x,x+1.6,-22.6,22.6,83,125)))
 send('20-Tailstock' if tail else '10-Headstock',s,36 if tail else -36,cuts,'CK60',u,True)
def drive():
 # Axial work thrust locates the front cone. A straight sliding hex carries
 # torque independently of the two nuts used to set the wheel stop.
 s=lathe([(6.8,14),(71.75,14),(76.25,18.5),(85,18.5),(86.4,17.1),(87,17.1)])
 s+=xc(-8,7,12,n=6)+screw(-45,-7.8)
 s-=screw(63,88,True)+xc(54,63.1,.2,r2=9.1)
 s-=xc(84.1,88,6.87,r2=10.77)
 send('11-Spindle',s,-64,[('MY20',XS(78,79.4)),('CK60',XS(79.4,84)),('MY20',XS(84,85))],'K',-1)
 # center with three driving fins
 s=screw(66,87.2)+lathe([(83.9,6.65),(87,9.75),(89.95,12.7),(96,12.7),(97.5,11.2),(99,11.2),(100.5,12.7),(105,12.7),(106,11.7),(106,3.8),(110,.6)])
 for i in range(3):
  s+=spin(ey([(105,98),(108,99.6),(108,100.4),(105,102)],5.6,10.8),120*i)
 send('12-Spur-Arbor',s,-7,[('MY20',XS(93,95)),('K',XS(96,100.5)),('W',XS(105,111))])
 # six swept spokes with annular brass chapter ring
 s=lathe([(-9,48.6),(-8.4,48.6),(-8,49),(1,49),(2.5,47.5),(2.5,22),(5.9,18.6)])
 s-=xc(-10,7,12.24,n=6)
 p=[(r*cos(a+v),100+r*sin(a+v)) for r,v,k in [(21,0,1),(38,.13,-1)] for a in np.linspace(-.32*k,.32*k,22)]
 hole=ex(np.array(Polygon(p).buffer(-2).buffer(2).exterior.coords)[:-1],-10,5)
 s-=union(*[spin(hole,360*i/6-37.5) for i in range(6)])
 s-=flute(-10,4,49.48,72,1.18)
 s-=screw(-10,3.4,True,.65,.34).translate((0,41,0))
 cuts=[('K',ann(-10,4,38.5,52)),('MY20',ann(-10,-8,46,47.4)),('MY20',ann(-10,-8,18,19.6)),
 ('MY20',ann(1.5,3,45,46.5)),('CK40',XS(3,6))]
 for i in range(60):
  if i not in (0,1,59):cuts.append(('Y' if i%5==0 else 'W',spin(box(-10,-8,40 if i%5==0 else 42,44.7,99.48,100.52),6*i)))
 send('13-Handwheel',s,-112,cuts,'CK60')
 s=lathe([(-27,14.6),(-26.4,14.6),(-25,16),(-12,16),(-10,14),(-9,14)])-screw(-28,-8,True)-flute(-28,-8,16.8,24,1.9)
 send('14-Hub-Nut',s,-144,[('MY20',XS(-26,-24)),('CK60',XS(-24,-15))])
 s=lathe([(-41,14.6),(-40.4,14.6),(-39,16),(-29,16),(-27,14)])-screw(-42,-26,True)-flute(-42,-26,16.8,24,1.9)
 send('17-Jam-Nut',s,-166,[('MY20',XS(-39,-37))],'K')
 s=lathe([(-55,8.6),(-54.4,8.6),(-54,9),(-50,9),(-49,8),(-49,6.4),(-9,6.4)])+screw(-9.1,2.3,False,.65)
 send('15-Crank-Axle',s.translate((0,41,0)),-176,[('MY20',XS(-55,-52))],'K')
 s=lathe([(-48.6,9.6),(-48,9.6),(-47,10.6),(-44,10.6),(-41,9),(-30,10),(-19,11),(-15,11),(-12,9),(-9.4,9)])-xc(-50,-8,6.73)
 send('16-Grip',s.translate((0,41,0)),-140,[('MY20',XS(-46,-44)),('MY20',XS(-16,-14))],'CK60')
def tailwork():
 s=lathe([(182,.6),(186,4),(186,9),(188.5,11.5),(194,11.5),(195.4,10.1),(196,10.1)])
 # 0.02 mm radial relief for faceted mesh rotation at the reference pose.
 s-=lathe([(187,1.82),(193.6,8.42),(193.9,8.72),(197,8.72)])
 send('21-Live-Centre',s,7,[('MY20',XS(190,192))],'W',-1)
 s=lathe([(188.7,3.5),(193.51,8.31),(248.5,8.31)])+screw(248,324,False,1.25)
 s+=lathe([(305.6,12.8),(307,14.2),(322,14.2),(324,16),(329,19),(329,25),(331,27),(340,27),(341.4,25.6),(342,25.6)])
 s-=flute(328,343,28,30,2)
 send('22-Quill',s,92,[('CK60',XS(306,342)),('MY20',XS(307,308.4)),('K',XS(329,332)),('MY20',XS(332,333.5)),('MY20',ann(341,343,20,22)),('K',ann(341,343,8,18))],'K',-1,True)
 s=lathe([(286,15.6),(286.6,15.6),(288,17),(302,17),(304,15)])-screw(285,305,True,1.25,.39)-flute(285,305,18,18,2.3)
 send('23-Lock-Ring',s,59,[('MY20',XS(289,291)),('MY20',XS(299,301))],'K',1,True)
def head():
 stock(6);drive();stock(216,True);tailwork()
if __name__=='__main__':
 head()
 import itertools
 for (k,a),(l,b) in itertools.combinations(objects.items(),2):
  v=(a^b).volume()
  if v>.001:print('HIT',k,l,v)
