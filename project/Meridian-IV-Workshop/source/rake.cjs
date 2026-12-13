// Deep first-ring plunge. Count the actual drawn curls on and above the
// cutting face so moving a frozen pile to a different batch also fails.
const fs=require('node:fs'),assert=require('node:assert/strict');
const T=require('../../Meridian-IV/viewer/vendor/three.min.js');
const {WaxBench,BENCH}=require('./engine.js');
const world=new T.Group(),chips=new Function('T','BENCH',
 fs.readFileSync(__dirname+'/chips.js','utf8')+';return createShavings')(T,BENCH)(world);
const verts=29*6,indices=28*36+24;
let cases=0,restarts=0,events=0;
for(const wax of [0,1,2])for(const rpm of [8,15,30,60,90,120])for(const hz of [20,60]){
 const s=new WaxBench(26,wax);chips.update(s,0);
 s.targetRPM=rpm;s.depth(.1);s.crank();s.depth(2);
 let peak=0,loose=0,seen=0,paused=false;
 const sample=()=>{
  const q=chips.state();
  assert(Math.abs(q.visibleVolume+q.lost+q.recycled-s.volume)<1e-6);
  let rest=0,air=0,n=0;
  for(const m of world.children[0].children){
   if(!m.visible)continue;
   const count=m.geometry.drawRange.count/indices,att=m.geometry.attributes.position;
   n+=count;
   const moving=m.name==='Fresh curls';
   for(let k=moving?q.attached.length:0;k<count;k++){
    // Skip low deposits after a conservative first vertex test.
    const start=k*verts;
    if(att.getZ(start)<88)continue;
    let z=0;
    for(let j=start;j<start+verts;j++)z+=att.getZ(j);
    if(z/verts>=99.9){if(moving)air++;else rest++}
   }
  }
  assert.equal(n,q.falling+q.attached.length+q.slide+q.base);
  peak=Math.max(peak,rest);loose=Math.max(loose,air);
  if(s.d>=1.41&&s.d<=1.46){seen++;assert.equal(rest,0,'deep cut deposit')}
  return q
 };
 for(let i=0;i<70*hz;i++){
  s.tick(1/hz);chips.update(s,1/hz);
  const q=sample();
  if(!paused&&rpm===8&&q.rake&&!q.falling){
   // Hold the material frame still. A curl must remain stationary until
   // renewed removal, then leave that support as the ribbon reaches it.
   for(let k=0;k<hz;k++)chips.update(s,1/hz);
   assert.equal(sample().rake,q.rake);paused=true
  }else if(paused&&!q.rake){restarts++;paused=null}
 }
 if(rpm===60)assert(seen>hz,'clip depth not reached');
 assert(peak<=(rpm<30?1:0),'stacked on '+[s.wax.name,rpm,hz,peak]);
 assert(loose<=2,'persistent moving cluster');
 const q=sample();events+=q.fractures;cases++;
 console.log(s.wax.name,rpm+' rpm',hz+' Hz','peak resting',peak,'loose',loose,'at clip depth',seen,'frames')
}
assert(restarts>0);
console.log('passed',cases,'plunges,',events,'fractures,',restarts,'rest and release cycles, volume and mesh accounting')
