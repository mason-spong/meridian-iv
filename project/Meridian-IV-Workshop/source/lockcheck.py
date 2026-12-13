"""Sample slide, detent, collar and screw flank poses from the live drive."""
from pathlib import Path
import sys,json,subprocess
import numpy as np
D=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(D/'shuttle'))
from shuttle import shuttle,tm,M,m,shift,turn,check,fv
fv.load()
def load(n):
 rows=[r for r in json.load(open(D/'shuttle/assembly.json')) if int(r['part'].split('-')[0])==n]
 obj=M()
 for row in rows:
  t=tm.load(D/'shuttle'/row['file'])
  obj+=M(m.Mesh64(np.array(t.vertices,float),np.array(t.faces,np.uint64)))
 return obj
slide=load(60)
screw,nut,race=[fv.parts[i] for i in (62,64,69)]
samples=json.loads(subprocess.check_output(['node','-e',"""
const {WaxBench,BENCH}=require('./source/engine.js'),rows=[];
const q=new WaxBench();q.d=0;q.sd=-BENCH.depthLash;
for(const k of [0,1]){
 q.collar();
 for(let i=0;i<440;i++){if(!(i%5))rows.push([q.sd,q.clip,q.thread,q.lock]);q.step()}
}
console.log(JSON.stringify(rows))
"""],cwd=D))
worst=0;seen=set();bad=[]
for i,(sd,c,t,locked) in enumerate(samples):
 if (sd,c,t) in seen:continue
 seen.add((sd,c,t))
 assert not c or t==1.5625
 assert locked==(t==-.49)
 off=-4*(1-c)
 clip=shuttle(.9*min(1,-off,off+4),off)
 shaft=turn(screw,0,-(sd+.245)*144)
 ring=shift(turn(nut,0,t*144),0,max(0,t))
 for a,b,pair in [(slide,shaft,'60/62'),(shaft,ring,'62/64'),(ring,slide,'64/60'),(ring,clip,'64/140'),(clip,slide,'140/60'),(shift(ring,0,2),race,'64/69')]:
  v=check(a,b)
  worst=max(worst,v)
  if v>.001:bad.append([i,pair,v,sd,c,t])
print('linkage samples',len(seen),'peak overlap',worst,'bad',len(bad),bad[:3])
assert not bad
(D/'reports/lock.json').write_text(json.dumps(dict(scope='Discrete rigid poses plus imposed selector bend. No friction or force qualification.',unique_poses=len(seen),pitch_mm=2.5,released_gap_mm=1.5625,selector_mm=4,opposed_flanks_mm=.49,rotation_deg=295.56,max_overlap_mm3=worst),indent=2))
