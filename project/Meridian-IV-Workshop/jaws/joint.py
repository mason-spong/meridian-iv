"""Cut a true-scale vertical plane through the printed socket and right jaw."""
import os,sys
if len(sys.argv)>1: os.environ['MERIDIAN_ROOT']=sys.argv[1]
from check_jaws import *
from PIL import ImageDraw, ImageFont, Image
S=2
ink='#112946';gold='#946027';chalk='#F9F6EF';light='#EDE8DF'
bed='#62788D';navy='#173A5D';metal='#A5ADB8';desk='#CEC1AA';brass='#E5B664'
im=Image.new('RGB',(S*1600,S*1150),chalk)
g=ImageDraw.Draw(im)
def r(x,y,X,Y,c):g.rectangle((S*x,S*y,S*X,S*Y),fill=c)
def line(xys,w=1,c=ink):
 g.line([(S*x,S*y) for x,y in xys],fill=c,width=int(S*w))
def text(x,y,txt,size=22,c=ink,style='Arial',anc='ls'):
 f=ImageFont.truetype('/System/Library/Fonts/Supplemental/'+style+'.ttf',int(S*size))
 g.text((x*S,y*S),txt,c,font=f,anchor=anc)
def section_view(parts,x0,y0,scale,limits):
 x,y,X,Y=limits
 panel=Image.new('RGB',((X-x)*S,(Y-y)*S),light)
 p=ImageDraw.Draw(panel)
 for v,c in parts:
  cut=v.translate((-268.015,0,0)).rotate((0,-90,0)).slice(0)
  for ring in cut.to_polygons():
   xy=[(S*(x0+b*scale-x),S*(y0+a*scale-y)) for a,b in ring]
   p.polygon(xy,c,outline=ink,width=S)
 im.paste(panel,(x*S,y*S))
def draw():
 f.load();a=read('assembly')
 table=box(0,320,-78,150,-25,0)
 base=[(table,desk),(a[1],bed),(f.parts[20],bed),(f.parts[41],metal)]
 r(55,38,1545,42,ink)
 text(55,86,'M E R I D I A N     /     I V                                     T H E    B E N C H    J O I N T',19,gold,'Arial Bold')
 text(55,155,'How the jaw seats in the bed',56,style='Georgia')
 text(1545,150,'RIGHT SOCKET     /     SECTION  A–A',18,ink,'Arial Bold','rs')
 text(55,213,'01     Enter with the jaw raised',29,style='Georgia')
 text(825,213,'02     Lower behind the front lip',29,style='Georgia')
 for i in [0,1]:
  off=i*770; x=55+off; X=x+720; x0=1120+off; y0=671; scale=10
  section_view(base+[(a[110].translate((0,(-11 if i==0 else 0),(4.5 if i==0 else 0))),navy)],x0,y0,scale,(x,236,X,730))
  for dx in range(-13,33):
   line([(x0-570,y0-dx*10),(x0-570,y0-dx*10+4)],1.2,c=chalk)
  text(x+400,711,'TABLE',16,ink,'Arial Bold')
  text(x+628,636,'BED',16,style='Arial Bold',c=chalk,anc='rs')
  text(x+473,330,'41',18,style='Arial Bold')
  if not i:
   line([(334,484),(490,484)],4,brass)
   line([(470,472),(490,484),(470,496)],4,brass)
   text(413,453,'SLIDE',16,brass,'Arial Bold','ms')
   text(x,773,'Lift 4.5 mm. Slide the jaw straight under shaft 41.',23)
   text(x,806,'Nominal clearance underneath the shaft is 1.9 mm.',23)
  else:
   line([(off+455,492),(off+455,552)],4,brass)
   line([(off+444,533),(off+455,552),(off+466,533)],4,brass)
   line([(off+455,591),(off+645,591)],5,brass)
   text(off+550,573,'19 mm',18,brass,'Arial Bold','ms')
   text(off+328,592,'LIP',16,style='Arial Bold',c=ink)
   line([(off+367,589),(off+420,570)],2,brass)
   text(x,773,'The 28 × 19 mm foot bears on an 8 mm floor.',23)
   text(x,806,'A 3.4 mm lip and side walls locate the joint.',23)
 r(55,844,1545,846,ink)
 text(55,902,'03     Close the cup',30,style='Georgia')
 text(55,956,'Back off two turns before insertion. After seating, take up',22)
 text(55,988,'the slack evenly, stopping as soon as the bed is stable.',22)
 text(55,1020,'The screw and upper foot share a centerline.',22)
 text(55,1102,'Nominal CAD geometry    /    25 mm table    /    Printed fit and grip still require testing',19,gold)
 section_view(base+[(a[110],navy),(a[111],brass),(a[112],metal),(a[113],ink)],1131,943,1.39,(953,868,1170,1130))
 text(1200,942,'15–45 mm',32,style='Georgia')
 text(1200,982,'Square, clear table edge',21)
 text(1200,1030,'6 mm setback to bed',21)
 text(1200,1062,'21 mm to cup center',21)
 im.resize((1600,1150),Image.Resampling.LANCZOS).save(D/'Joint.png')
if __name__=='__main__':draw()
