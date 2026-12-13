"""Companion to the intact Meridian IV viewer. Python 3.10+."""
from pathlib import Path
dest=Path(__file__).resolve().parent
base=dest.parents[1]/'Meridian-IV'
page=(base/'Lathe.html').read_text()
def get(name):return (base/'viewer'/name).read_text()
def inject(name,new):
 global page
 old=get(name)
 assert page.count(old)==1,name
 page=page.replace(old,new)
m=get('mechanics.js')
m=m.replace("this.action='';","this.action='';this.goalD=null;")
m=m.replace("  if(this.spinning)return this.reject('Stop the crank before changing depth.');","")
m=m.replace("  const sd=cleanMm", """  if(this.spinning){
   if(step<=0)return this.reject('Stop to reverse the dial and take up play.');
   if(this.takeup>.00001)return this.reject('Stop and take up depth play first.');
   if(this.goalD!==null)return this.reject('One mark at a time. Wait for the dial to settle.');
   const goal=cleanMm(this.d+step);
   if(goal>Math.min(.30,this.limit)+1e-6)return this.reject('Live trial ends at 0.30 mm. Stop and withdraw.');
   this.clear();this.goalD=goal;return true;
  }
  const sd=cleanMm""")
m=m.replace("if(!this.lock&&this.d>=0)return this.reject('Lock the depth collar before cranking at the surface.');","""if(this.jammed)return this.reject('Withdraw to clear the bind first.');
  if(!this.lock&&this.takeup>.00001)return this.reject('Take up the depth play first or withdraw.');
  if(!this.lock&&this.d>.300001)return this.reject('Lock at rest beyond the live trial range.');""")
m=m.replace(" canMove(dir){",""" canMove(dir){
  if(this.goalD!==null)return this.reject('Your right hand is turning the front dial.');
  if(this.spinning&&!this.lock)return this.reject('Stop, lock depth, then restart to feed along the bed.');""")
m=m.replace('  while(this.swept<Math.ceil(target)){',"""  // Operator follows spindle angle. No mechanical coupling on the physical lathe.
  if(this.goalD!==null){
   this.seated=0;this.adjusted=true;
   const step=(target-this.theta)/angles*.025;
   this.sd=this.d=Math.min(this.goalD,this.d+step);
   if(this.d===this.goalD){
    this.goalD=null;
    if(this.message.startsWith('One mark')||this.message.startsWith('Your right hand'))this.message='';
   }
  }
  while(this.swept<Math.ceil(target)){""")
assert 'if(this.goalD!==null)' in m
(dest/'mechanics.js').write_text(m)
inject('mechanics.js',m)
b=get('bench.js').replace('sim.lock?0:1.25','sim.lock?0:1.5625')
b=b.replace(" if(scoreCard?.done)return", """ if(s.goalD!==null)return 'Feeding to '+fmt(s.goalD)+' mm  ·  '+((s.goalD-s.d)/.025).toFixed(1)+' turns left. Stop to pause.';
 if(s.spinning&&!s.lock&&s.engaged&&s.seated<BENCH.angles)return 'Hold depth for one complete turn.';
 if(scoreCard?.done)return""")
b=b.replace("  if(s.d<0)return 'Turning clear. Stop to set depth.';", """  if(!s.lock){
   if(s.d<-.00001)return 'Turning clear. Tap + to ease toward the wax.';
   if(s.d<.00001)return 'At the surface. Tap + for one mark over four turns.';
   if(s.key||projectID===0)return 'Tap + to deepen, or stop and withdraw to inspect.';
   return 'Stop and lock for a straight pass, or tap + to deepen.';
  }
  if(s.d<0)return 'Turning clear. Stop to set depth.';""")
b=b.replace("  if(halfStep)return 'Half steps · Each tap of + moves inward 0.05 mm.';","")
b=b.replace("Tap + twice for a 0.10 mm bite. Set depth with the crank stopped.","Tap + to touch zero, then start the crank.").replace("At the surface. Tap + once more for a 0.10 mm bite.","Start the crank with the collar open.").replace("Lock the front dial with the collar beside +.","Lock for travel, or crank with the collar open to go deeper.").replace("if(s.seated>=BENCH.angles)return","if(s.seated>=BENCH.angles&&s.key)return")
b=b.replace("s.d<=0?'in':!s.lock?'collar':'spin'","s.d<0?'in':'spin'").replace("$('#fineStep').hidden=!(s.wax===WAXES[2]||s.jammed||halfStep);","$('#fineStep').hidden=false;").replace("if(heldButton!==button||sim.message","if(sim.spinning||heldButton!==button||sim.message")
b=b.replace("if(s.message)return", "if(s.message)return").replace("if(s.d===0)return 'Touching the surface. Stop before taking a bite.';","if(s.d===0)return 'At zero. Stop and release the collar to feed inward.';")
b=b.replace("Tap the gold key at far right to hold the carriage.","Fit key 55 at far right for a ring, or crank to practice freehand.")
b=b.replace("if(projectID===0&&!s.message&&!s.spinning&&s.volume===0)", "if(projectID===0&&s.spinning&&!s.lock&&s.goalD===null&&s.d<=0)next='in';else if(projectID===0&&!s.message&&!s.spinning&&s.volume===0)")
inject('bench.js',b)
h=get('bench.html').replace('№ 04','IV · Lab')
h=h[:h.index('  <p><strong>At rest')] + """  <p><strong>Live infeed trial</strong> · The virtual operator keeps collar 64 parked clear. The experimental clip is assumed, omitted from the rendering. The production machine still uses its stopped adjustment procedure until bench tests pass.</p>
  <p><strong>Ring</strong> · Fit key 55 while clear. Tap + once to touch the surface. Start the left crank and tap + again. Your virtual right hand eases one front dial mark counterclockwise over four turns. Half step moves 0.05 mm in two turns. Hold the final depth for one turn. Stop and withdraw.</p>
  <p><strong>Band</strong> · Leave the key out. Aim at +6 while clear. Feed inward as above. Stop, lock 64, then crank again. Hold ← or aim at −6. Your right hand now turns the feed wheel counterclockwise as seen from the right. Stop and withdraw before returning.</p>
  <p><strong>Limits</strong> · One command at a time. Stopping cancels the remaining depth. Live range ends at 0.30 mm. A reversal crosses 0.51 mm of modeled play. Withdraw resets to −0.10 on the inward flank. Loads are illustrative. Actual wax, drift, hand speed and grip vary.</p>
""" + h[h.index('  <p><strong>Read the profile'):]
inject('bench.html',h)
page=page.replace('Hand-fed bench lathe</title>','Live infeed lab</title>')
import struct,json
stl=(dest.parent/'keeper'/'Cap-assembled.stl').read_bytes()
positions=[round(coord,5) for tri in struct.iter_unpack('<12fH',stl[84:]) for coord in tri[3:12]]
assert page.count('  setupPost();')==page.count('  world.updateMatrixWorld(true);')==1
page=page.replace('let accumulation,present','let keeperLab;\nlet accumulation,present')
page=page.replace('  setupPost();',"""  const capShape=new T.BufferGeometry();
  capShape.setAttribute('position',new T.Float32BufferAttribute("""+json.dumps(positions)+""",3));
  capShape.computeVertexNormals();
  keeperLab=new T.Mesh(capShape,new T.MeshStandardMaterial({color:0xd2d1ca,roughness:.55}));
  keeperLab.castShadow=keeperLab.receiveShadow=true;
  world.add(keeperLab);
  setupPost();""")
page=page.replace('  world.updateMatrixWorld(true);',"""  keeperLab.visible=operating&&!sim.lock;
  keeperLab.position.set(feed,depth,0);
  world.updateMatrixWorld(true);""")
page=page.replace('The experimental clip is assumed, omitted from the rendering.', 'The white clip travels with slide 60. Locking at rest assumes you remove it and snug the collar without shifting the tool.')
page=page.replace('Stop to pause.','Stop to cancel.')
(dest.parent/'Live.html').write_text(page)
