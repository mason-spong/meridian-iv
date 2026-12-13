from cross import *
BOLTS=[(x,y) for x in [20,62,230,272] for y in [-34,34]]
def fasteners():
 for n,(x,y) in enumerate(BOLTS):
  shift=lambda s:s.rotate((0,-90,0)).translate((x,y,0))
  screw=helix(21,47,False,.57)+xc(5,21.3,4,0,0)+xc(1,5.5,9,0,0,6)+xc(5.5,10,7.7,0,0,64,3.9)
  nut=xc(32,43.6,9.85,0,0,6)-helix(31,44,True,.57,.35)
  if n>=8:
   screw=helix(21,47,False,.57).translate((35,0,0))+xc(5,56.3,4.8,0,0)+xc(1,5.5,9,0,0,6)+xc(5.5,10,7.7,0,0,64,3.9)
   nut=nut.translate((35,0,0))
  part(f'{70+n:02}-Stud','fixed','auto',(0,0),(0,0,0),(0,0,-72),[('K',shift(screw))])
  part(f'{80+n:02}-Crown','fixed','auto',(0,0),(0,0,0),(0,0,142),[('Y',shift(nut))])
def bed(rail,sockets):
 s=bevel([(0,292,-72,58,0,8),(0,292,-72,58,3,8),(1.4,290.6,-70.6,56.6,4.4,7),
 (1.4,290.6,-70.6,56.6,5.4,7),(0,292,-72,58,7,8),(0,292,-72,58,17.2,8),(.8,291.2,-71.2,57.2,18,7),(.8,291.2,-71.2,57.2,20,7)])
 s+=rail()
 s-=sockets()
 for x,y in BOLTS:
   s-=cyl(0,0,-1,9.38,6.5,6).rotate((0,0,30)).translate((x,y,0))+cyl(0,0,5.5,9.38,10,6,.25).rotate((0,0,30)).translate((x,y,0))+cyl(x,y,7,5.12,15)
 cuts=[('CK40',ZS(2.4,6.8)),('MY20',ZS(4,5.6)),('CK60',ZS(6.8,17.2)),('Y',ZS(17.2,18.2)),('W',ZS(20,60)),
 ('K',box(31,261,-73,-70.8,7,17.2)),('W',letters('MERIDIAN',78,-72,8.1,7.8,2.45)),('W',letters('NO. 04',230,-72,9.1,5.9,1))]
 # Bed scale. Read the right-hand end of the 34 mm saddle. Full height center.
 for i in range(-28,29):
  x=163+i
  a=.30 if i%5==0 else .235
  cuts.append(('G' if i%5==0 else 'W',box(x-a,x+a,-73,-70.8,8 if not i else 9.6 if i%10==0 else 11 if i%5==0 else 13.6,16.4)))
 for x in [39,117,207,253]:
  cuts+=[('Y',ey([(x+cos(t*pi/8)*r,12.1+sin(t*pi/8)*r) for t in range(16) for r in [4.6 if t%4==0 else 2.8 if t%2==0 else 1.5]],-73,-70.8))]
 # Fixed six-o'clock index. Wheel OD 50 at z34, bottom z9. At least 1.8 mm vertical gap.
 finger=rr(288,305,-66,-50,0,4,2.5)+ex([(-64,3),(-52,3),(-55.2,6.8),(-60.8,6.8)],290,305)
 s+=finger
 cuts += [('K',box(292,306,-68,-49,-1,8)),('G',ex([(-61,1),(-55,1),(-57.45,6.8),(-58.55,6.8)],303.4,306))]
 part('01-Bed','fixed','auto',(0,0),(0,0,90),(0,0,-20),paint(s,cuts))
