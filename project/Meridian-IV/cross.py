from core import *
def guide(fit=0):
 # XZ section, generator runs along Y. Male dovetail above the saddle.
 e=fit
 return ey([(138-e,48),(138-e,50),(134-e,54),(134-e,56+e),(158+e,56+e),(158+e,54),(154+e,50),(154+e,48)],-66 if not e else -120,20 if not e else 50)
def helix(a,b,f=False,k=.56,clear=.34):
 return thread(a/k,b/k,f,clear/k).translate((0,-FE[0],-FE[1])).scale((k,k,k))
def zprism(poly,z,h):return M.extrude(section(poly),h).translate((0,0,z))
def upper(s):return s.rotate((0,0,90)).translate((146,0,44))
def drawkey(a,b,lo,hi,w,slope=0):
 # local t projects diagonally towards +Y,+Z, local v towards +Y,-Z.
 return M.hull_points(np.array([(x,-43+(t+v)/sqrt(2),92+(t-v)/sqrt(2))
      for x in (a,b) for v in (-w,w) for t in (lo-slope*(x-146),hi)]))
def tool_key():
 return drawkey(121,171,-3.45,3.45,3,.06)
def heel():
 # Longitudinal V, relieved at the root. End seats against the back of the socket.
 return ey([(137.5,85.5),(143,80),(149,80),(154.5,85.5),(154.5,100),(137.5,100)],-55,-33)-drawkey(136,156,-3.45,4,3.55,.06)
def bit(nose=.62,depth=0):
 # 18.4 degree initial relief; retain the simulation's plan-view envelope at z100.
 jaw=ex([(-34,84),(-23,89),(-15-depth,94),(-13-depth,100),(-34,100)],136,156)
 h=nose+(4.8-nose)*21/19
 jaw^=zprism([(146-h,-34),(146+h,-34),(146+nose,-13-depth),(146-nose,-13-depth)],80,22)
 return heel()+jaw
def dummy():
 return heel()+box(142,150,-34,-23,94,100)
def support():
 # Full-height V cheeks. Draw-key mortise points along X with 45 degree roof.
 s=ex([(-94,62),(-94,64),(-58,99),(-30,99),(-30,62)],132,160)
 s-=ey([(135,88),(143.5,79.5),(148.5,79.5),(157,88),(157,105),(135,105)],-55,-28)
 s-=drawkey(131,161,-5.15,3.45,3.36)
 return s
def seat_coupon():
 return support() ^ box(130,162,-59,-29,75,102)

# The depth screw is coaxial with +Y, below the front of the way.
D_LEAD=2.5
D_AXIS=(146,34)
def depth_axis(s):
 return s.rotate((0,0,90)).translate((146,0,34))
def depth_thread(a,b,female=False):
 # Reuse the exact trapezoidal helix topology at independent axial and radial scales.
 # 2.50 pitch, .5125 flats and .7375 flanks, .73 thread height. .25 radial fit.
 k=D_LEAD/P
 mesh=thread(a/k,b/k,female,0).to_mesh64()
 v=mesh.vert_properties[:,:3].copy()
 v[:,0]*=k
 p=v[:,1:]-FE
 radius=np.linalg.norm(p,axis=1)
 mask=radius>1
 r=6.5+.73*(radius-R0)/(R1-R0)+(.25 if female else 0)
 p[mask]*=(r[mask]/radius[mask])[:,None]
 v[:,1:]=p
 return M(m.Mesh64(v,mesh.tri_verts.astype(np.uint64)))
def cross_coupon():
 return (depth_axis(depth_thread(-121,-109)),
         depth_axis(xc(-121,-109,11,0,0)-depth_thread(-122,-108,True)))

def thrust_tail(a,b,clear=0):
 # 1:30 each flank. On installation the C-key moves from right to left.
 def loft(profile):
  return M.hull_points(np.array([(x,-78+side*(r+clear+(146-x)/30),z)
                  for x in (a,b) for side in (-1,1) for r,z in profile]))
 return loft([(5,50),(5,47)])+loft([(5,47),(8,44)])+loft([(8,44),(8,42-2*clear)])
def thrust_bracket():
 # Downward facing dovetail under front extension of 44, printed inverted.
 return (guide().translate((0,-24,0))^box(130,162,-90,-65.5,49,57))+thrust_tail(138,154)
def thrust_key():
 s=box(132,160,-89,-67,23,48.7)-thrust_tail(131,161,.10)
 # Sliding fork traps the screw between the spinning rear cone and the thrust nut.
 slot=ex([(-90,30),(-77,30),(-74.6,27.6),(-66,27.6),
          (-66,40.4),(-74.6,40.4),(-77,38),(-90,38)],131,155.8)
 return s-slot
def index_finger():
 # Top is the print face. Slide the narrow end into the channel in 60.
 return zprism([(145.4,-174),(146.6,-174),(150,-167),(150,-137),
    (149.2,-121),(142.8,-121),(142,-137),(142,-167)],55.6,6.4)
def gib(oversize=0):
 return M.hull_points(np.array([(x,y,z) for y in (-141,-11) for z,relief in [(50.5,.32),(50.9,0),(53.5,0)]
                       for x in (104+z-oversize+relief,160.6-.02*y-relief)]))
def slide():
 s=box(129.1,166,-137,15,49.2,64)
 s+=box(129.1,163,-137,-121,23,56)
 s-=ey([(137.5,48),(137.5,50.5),(134.5,53.5),(133.55,53.5),(133.55,56),
         (158.45,56),(158.45,53.7),(158.45,50.3),(154.5,50.3),(154.5,48)],-121,21)
 s-=M.hull_points(np.array([(x,y,z) for y in (-138,16) for z in (50.5,53.8)
                       for x in (153.95,160.6-.02*y)]))
 s-=depth_axis(depth_thread(-138,-120,True))
 s-=zprism([(141.85,-138),(150.15,-138),(149.15,-118),(142.85,-118)],55.45,6.70)
 # Hip roof over index mortise, grows inward from both long sides.
 s-=zprism([(142.85,-118.05),(149.15,-118.05),(146,-114.9)],55.45,6.70)
 return s+support()
def depth_dial():
 screw=depth_thread(-151,-89.6)
 screw+=lathe([(-170,19),(-169,20),(-156,20),(-154,18),(-154,9),
              (-151.5,6.5),(-150.8,6.5)],(0,0))
 screw+=lathe([(-89.8,6.5),(-89.6,6.5),(-89.6,3.7),(-77,3.7),(-74.7,6),(-70,6)],(0,0))
 screw-=union(*[spin(xc(-171,-153,1.24,20.38,0,24),i*360/25+7.2,(0,0)) for i in range(25)])
 return screw
def jamnut(a,b,r,flutes):
 s=xc(a,b,r,0,0)-depth_thread(a-1,b+1,True)
 s-=union(*[spin(xc(a-1,b+1,1.6,r+.6,0,24),360*i/flutes,(0,0)) for i in range(flutes)])
 return depth_axis(s)
def cross():
 s=slide()
 cuts=[('K',box(120,170,-138,-131,20,108)),('MY20',box(120,170,-131,-129,20,108)),
 ('CK40',box(120,170,-58,-31,65,108)),('Y',box(120,170,-58,-56.6,65,108)),
 ('K',box(120,170,10,16,30,108)),('Y',box(120,170,10,11.4,30,108))]
 for i in [-8,0,8]:
  X=146+i
  cuts.append(('MY20',ex([(-86,70),(-61,94.3),(-61,98),(-86,74)],X-1,X+1)))
 part('60-Cross-slide','cross','auto',(0,0),(90,0,0),(0,-144,40),paint(s,cuts,'CK60'))
 part('61-Scraper','cross','auto',(0,0),(180,0,0),(0,-144,84),[('W',bit())])
 ring=xc(-171,-168.8,7.8,0,0)-xc(-172,-168,6.5,0,0)
 marks=union(*[spin(box(-171,-168.8,-.5,.5,9 if i%5==0 else 12.8,17.9),i*360/25,(0,0)) for i in range(25)])
 cuts=[('Y',ring),('CK60',XS(-165,-158)),('MY20',XS(-158,-156.6)),('W',marks),
       ('Y',box(-171,-168.8,-.9,.9,9,17.9)),('Y',xc(-171,-168.8,4.6,0,0,6))]
 part('62-Depth-dial','dial','auto',(0,0),(90,0,0),(0,-188,40),[(k,depth_axis(v)) for k,v in paint(depth_dial(),cuts)])
 part('63-Thrust-key','saddle','auto',(0,0),(0,90,0),(58,-65,8),[('G',thrust_key())])
 part('64-Depth-lock','cross','auto',(0,0),(90,0,0),(0,-167,40),[('MY20',jamnut(-121,-109,14.25,16))])
 part('65-Draw-key','cross','auto',(0,0),(-135,0,0),(65,-144,88),[('MY20',tool_key())])
 part('66-Taper-gib','cross','auto',(0,0),(0,0,90),(25,-186,40),[('W',gib())])
 part('67-Index','cross','auto',(0,0),(180,0,0),(0,-170,65),
      paint(index_finger(),[('W',box(145.4,146.6,-175,-137,55,63))],'G'))
 part('68-Thrust-nut','dial','auto',(0,0),(90,0,0),(0,-117,25),[('W',jamnut(-96.2,-89.2,11,12))])
 part('69-Thrust-lock','dial','auto',(0,0),(90,0,0),(0,-137,25),[('G',jamnut(-103.2,-96.2,11,12))])
