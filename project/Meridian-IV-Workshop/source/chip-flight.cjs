// Sample centers and orientation at presentation boundaries. Instrument
// only this copy of the integrator so production needs no trace buffers.
const fs=require('node:fs'),assert=require('node:assert/strict');
const T=require('../../Meridian-IV/viewer/vendor/three.min.js');
const {WaxBench,BENCH}=require('./engine.js');
const code=fs.readFileSync(__dirname+'/chips.js','utf8')
 .replace('shape(p,true);fractures++;','shape(p,true);fractures++;p.tag=fractures;')
 .replace('p.unseated=false;p.roll=0;', 'p.tag=0;p.unseated=false;p.roll=0;')
 .replace('if(move(p,step)){','const stop=move(p,step);observe(p,stop);if(stop){');
const create=new Function('T','BENCH','observe',code+';return createShavings');
const median=a=>a.sort((a,b)=>a-b)[a.length>>1];
for(const hz of [60,30,20])for(const rate of [1,3,6]){
 const tracks=new Map();
 let frame=0;
 function observe(p,stop){
  if(!p.tag)return; // secondary wake, no new fracture
  if(!tracks.has(p.tag))tracks.set(p.tag,{start:p.pos.z,frames:new Map()});
  const r=tracks.get(p.tag);
  r.frames.set(frame,{pos:p.pos.clone(),q:p.q.clone()});
  if(stop)r.end=p.pos.z;
 }
 const chips=create(T,BENCH,observe)(new T.Group());
 const s=new WaxBench(),reference=new WaxBench();
 chips.update(s,0);
 for(const m of [s,reference]){m.depth(.1);m.crank();m.depth(.1)}
 for(;frame<15*hz/rate;frame++){
  for(const m of [s,reference]){
   if(frame===6*hz/rate)m.travel(-1,true);
   m.tick(rate/hz);
  }
  chips.update(s,rate/hz,0,Math.min(1/hz,1/28));
 }
 assert.deepEqual(s.surface,reference.surface);
 assert.equal(s.turns,reference.turns);
 const st=chips.state();
 assert(Math.abs(st.visibleVolume+st.lost+st.recycled-s.volume)<1e-7);
 const drops=[...tracks.values()].filter(t=>t.start-t.end>=20);
 assert(drops.length>=20);
 for(const d of drops){
  const path=[...d.frames.values()];
  d.peak=d.arc=d.air=0;
  for(let i=1;i<path.length;i++){
   const {pos,q}=path[i],prev=path[i-1];
   d.peak=Math.max(d.peak,pos.distanceTo(prev.pos));
   if(pos.z<98&&pos.z>d.end+2){d.air++;d.arc+=q.angleTo(prev.q)}
  }
 }
 const peak=Math.max(...drops.map(t=>t.peak)),arc=median(drops.map(t=>t.arc));
 console.log(hz+' fps',rate+'x',drops.length+' falls',drops[0].air+' first air frames',
  peak.toFixed(2)+' mm largest step',arc.toFixed(2)+' rad median tumble');
 assert(drops[0].air>=Math.floor(Math.max(hz,28)*.14));
 assert(peak<260/Math.max(hz,28));
 assert(arc>.35);
}
console.log('passed flight continuity, tumble, volume balance, stock and crank parity');
