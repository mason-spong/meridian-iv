const T=require('../../Meridian-IV/viewer/vendor/three.min.js');
const fs=require('node:fs'),assert=require('node:assert/strict');
const {WaxBench,BENCH}=require('./mechanics.js');
const createShavings=new Function('T','BENCH',fs.readFileSync(__dirname+'/chips.js','utf8')+';return createShavings')(T,BENCH);
const world=new T.Group(),chips=createShavings(world);
const sim=new WaxBench();
let animated=false,peak=0;
const tick=(seconds,hz=60)=>{
 for(let i=0;i<Math.ceil(seconds*hz);i++){
  sim.tick(1/hz);
  animated=chips.update(sim,1/hz);
  const {visibleVolume,lost,recycled,falling}=chips.state();
  peak=Math.max(peak,falling);assert(Math.abs(visibleVolume+lost+recycled-sim.volume)<1e-7);
 }
};
function check(){
 console.log({vol:sim.volume,peak,...chips.state()});
 for(const m of world.children[0].children){
  if(!m.geometry.drawRange.count)continue;
  const bounds=new T.Box3(),position=m.geometry.attributes.position;
  for(let i=0;i<m.geometry.drawRange.count;i++){
   const p=m.geometry.index.getX(i);
   bounds.expandByPoint(new T.Vector3().fromBufferAttribute(position,p).add(m.position));
  }
  let blade=0;for(let i=0;i<m.geometry.drawRange.count;i+=28*12){if(position.getZ(m.geometry.index.getX(i))>98)blade++}console.log(m.name,blade,bounds.min.toArray(),bounds.max.toArray());
  assert(bounds.max.z<115);
 }
}
tick(1);assert(!animated);assert.equal(chips.state().slide,0);
assert(sim.depth(.10));sim.crank();assert(sim.depth(.1));tick(6);check();
assert(chips.state().slide>0);assert(peak>0);
sim.crank();sim.collar();sim.crank();tick(1.5);sim.gotoX(-12);tick(70,12);sim.halt();tick(1);
check();assert(!animated);
assert(chips.state().slide>20);assert(chips.state().consumed>70);
chips.update(null,0);assert(!world.children[0].visible);
chips.clear();chips.update(sim,.1);assert.equal(chips.state().consumed,0);
chips.update(new WaxBench(25,1),0);assert.equal(chips.state().slide,0);
// Stress accelerated clock, angular step at dt=0, all waxes, recycling and
// post-stop animation. Simulated removal values here test the particle code.
for(let wax=0;wax<3;wax++){
 const s=new WaxBench(25,wax);s.d=.15;s.rpm=60;
 chips.update(s,0);assert.equal(chips.state().consumed,0);
 s.volume=.005;assert(chips.update(s,0));assert(chips.state().forming);
 // Exceed combined rest capacity even if every chip lands on the
 // larger slide buffer. Keep the test feed within the carriage stops.
 for(let i=0;i<(wax===2?720:15);i++){
  s.volume+=1.2;s.x=s.chipX=10-i/32;chips.record(s,s.x,s.d,.32,.015,1.2);chips.update(s,.15)
 }
 assert(!chips.update(s,2));const q=chips.state();
 console.log(s.wax.name,q);assert(Math.abs(q.visibleVolume+q.recycled+q.lost-s.volume)<1e-6);
 if(wax===2)assert(q.recycled>0);
 const before=q.consumed;assert(!chips.update(s,1));assert.equal(chips.state().consumed,before);
}
