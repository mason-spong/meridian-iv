"""Representative, unpowered dry fit plate in production orientations."""
from feed import feed_coupon
from cross import *
from base import letters
from tooling import shoe
def print_trial():
 from key import accessory
 accessory()
 f=D/prints[-1]['file']
 mesh=tm.load(f,process=False);mesh.apply_translation((-45,-56,0));mesh.export(f)
 a,b=feed_coupon()
 def add(n,solid,x,y,rot=(0,0,0),c='K'):
  part(n,'trial',T,(x,y),rot,(0,0,0),[(c,solid)])
 add('92-Nut-sample',b,-44,24,(0,-90,0),'N')
 add('93-Thread-sample',a,-8,24,(0,90,0),'S')
 add('94-Wax-plane',shoe(),36,15,(90,0,0),'B')
 add('90-Blunt-insert',dummy(),-53,-20,(180,0,0),'W')
 add('95-Trial-key',tool_key(),-7,-19,(-135,0,0),'G')
 a1,b1=cross_coupon()
 add('97-Cross-sample',a1,-44,54,(90,0,0),'K')
 add('98-Cross-nut',b1,-9,54,(90,0,0),'N')
 add('00-Witness-block',box(0,20,0,10,0,5),33,57)
 # Upright nameplate section. Same orientation and color boundaries as bed.
 s=box(0,75,-72,-61,0,11)
 cuts=[('W',letters('NO. 04',22,-72,2.2,5.9,1)),('N',ZS(0,1.6)),('G',ZS(9.6,11)),('B',box(41,75,-71,-59,0,9.6))]
 for i in range(21):
  x=46+i;u=.30 if i%5==0 else .235
  cuts.append(('G' if i%5==0 else 'W',box(x-u,x+u,-73,-70.8,3 if i%5==0 else 6,9.2)))
 part('96-Legend','trial',T,(78,-8),(0,0,90),(0,0,0),paint(s,cuts,'K'))
 for r in prints:r['plate']='00-Check'
 (D/'trial.json').write_text(json.dumps(prints,indent=2))
if __name__=='__main__':print_trial()
