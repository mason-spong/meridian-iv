"""Draw true clamp and machine sections at three table positions, using installed files."""
import sys,os
if len(sys.argv)>1: os.environ['MERIDIAN_ROOT']=sys.argv[1]
from jaws import *
from check_jaws import read,motion,stl
import full_verify as f
S=[]
def text(x,y,label,size=16,color='#143250',family='Arial',anchor='start',weight=400):
 S.append(f'<text x="{x}" y="{y}" font-family="{family}" font-size="{size}" text-anchor="{anchor}" font-weight="{weight}" fill="{color}">{label}</text>')
def draw_part(mesh,color):
 # Side view from the right, front at the left. Section at the spindle screw axis.
 XY=mesh.translate((-268.015,0,0)).rotate((0,-90,0)).slice(0)
 contours=[]
 for line in XY.to_polygons():
  coords=' '.join(f'{y:.3f},{x:.3f}' for x,y in line)
  contours.append('M'+coords+'Z')
 if contours:
  S.append(f'<path d="{" ".join(contours)}" fill="{color}" stroke="#0f2537" stroke-width=".16" fill-rule="evenodd"/>')
def draw():
 f.load(); a=read('assembly'); f.parts[1]=a[1]
 S.append('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1170 945" width="1170" height="945"><rect width="1170" height="945" fill="#faf7f0"/>')
 S.append('<path stroke="#12304c" stroke-width="5" d="M45 28 H1125"/>')
 text(45,65,'MERIDIAN   /   NO. 04     •     WORKHOLDING',16,'#875027',weight=700)
 text(45,118,'A clamp for three benches',44,family='Georgia')
 text(45,152,'Sections through the right clamp. The top jaw stays in the bed while the pressure cup follows the underside.',18)
 for i,t in enumerate((15,25,45)):
  left=45+367*i
  S.append(f'<rect x="{left}" y="180" width="346" height="662" rx="8" fill="#efeae0"/>')
  text(left+22,223,f'{t} mm',29,family='Georgia')
  text(left+322,222,f'{t+101} mm drop',16,anchor='end')
  k=2.66
  S.append(f'<g transform="translate({left+320} 372) scale({k})">')
  S.append(f'<rect x="-78" y="0" width="78" height="{t}" fill="#cfac7e" stroke="#865b2a" stroke-width=".25"/>')
  for part,color in [(1,'#5e738b'),(20,'#5e738b'),(41,'#a3adb4')]:
   # Crop to the mounting envelope.
   shown=f.parts[part]^box(267,269,-92,-.001,0,43)
   draw_part(shown,color)
  draw_part(a[110],'#153550')
  draw_part(a[111],'#dcb467')
  draw_part(a[113].translate((0,0,25-t)),'#26272a')
  for row in json.loads((D/'assembly.json').read_text()):
   if row['part'].startswith('112-'):
    draw_part(motion(268,stl(D/row['file']),25-t),dict(N='#143550',G='#dcb467',S='#a2aaaf')[row['color']])
  S.append(f'<path d="M-57 {t+8} v94" stroke="#634924" stroke-width=".3" stroke-dasharray="2 1"/>')
  S.append('</g>')
  text(left+262,372+t*k/2+5,'TABLE',14,'#513421',anchor='middle',weight=600)
  text(left+177,803,'Cup to nut',15,anchor='end')
  text(left+199,803,f'{56-t} mm',17,weight=700)
  text(left+177,825,'Grip to frame',15,anchor='end')
  text(left+199,825,f'{t-4.2:.1f} mm',17,weight=700)
 text(45,884,'Place the bed 6 mm behind a flat square edge. Leave clear space underneath for the wheel and your hand.',18)
 text(45,918,'Geometry study   •   All dimensions in mm   •   Drop measured from the top face of the table   •   Printed fit remains untested',15,'#4c6173')
 S.append('</svg>')
 (D/'Benches.svg').write_text('\n'.join(S))
if __name__=='__main__':draw()
