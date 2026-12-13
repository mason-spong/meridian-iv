// Inspect the actual mesh at a stationary hand cut, including both caps.
const fs=require('node:fs'),assert=require('node:assert/strict');
const T=require('../../Meridian-IV/viewer/vendor/three.min.js');
const {WaxBench,BENCH}=require('./engine.js');
const world=new T.Group();
const chips=new Function('T','BENCH',fs.readFileSync(__dirname+'/chips.js','utf8')+
 ';return createShavings')(T,BENCH)(world);
const mesh=world.children[0].children[0].geometry;
const {position,normal,margin,uv}=mesh.attributes;
for(const wax of [0,1,2])for(const dir of [1,-1]){
 const s=new WaxBench(26,wax);
 chips.update(s,0);s.depth(.125);s.takeWheel('crank');
 // Keep even the more brittle reverse cut short of its first release.
 assert(s.twist('crank',dir*12));chips.update(s,.015);
 assert.equal(chips.state().attached.length,1);assert.equal(chips.state().fractures,0);
 const edges=new Set(),vertices=new Set();
 for(let i=0;i<mesh.drawRange.count;i++){
  const a=mesh.index.getX(i),b=mesh.index.getX(i%3===2?i-2:i+1);
  assert(!edges.has(a+','+b),'repeated directed edge');
  edges.add(a+','+b);vertices.add(a)
 }
 for(const e of edges)assert(edges.has(e.split(',').reverse().join(',')),'open boundary');
 assert.equal(vertices.size-edges.size/2+mesh.drawRange.count/3,2);
 const lip=[];
 for(const k of vertices){
  const n=new T.Vector3().fromBufferAttribute(normal,k);
  assert(Math.abs(n.length()-1)<1e-5);
  assert(Number.isFinite(uv.getX(k)+uv.getY(k)));
  if(margin.getY(k)===1)lip.push(k)
 }
 // Opposite faces share material coordinates. The two corners recede
 // and the interior of the break has two distinct nicks.
 const line=[...new Map(lip.map(k=>[uv.getX(k),uv.getY(k)])).entries()].sort((a,b)=>a[0]-b[0]);
 assert.equal(lip.length,2*line.length);
 const depth=line.map(p=>p[1]);
 assert(depth[0]>depth[1]&&depth.at(-1)>depth.at(-2));
 assert(depth.filter((d,i)=>d>depth[i-1]&&d>depth[i+1]).length>=2);
 const width=(line.at(-1)[0]-line[0][0])/(uv.getX(2)-uv.getX(0));
 assert(width>.72&&width<1,'blunt end with recessed corners');
 const frozen=uv.array.slice(0,vertices.size*2);
 s.stall('Bound');chips.update(s,.2);
 assert.deepEqual(uv.array.slice(0,frozen.length),frozen)
}
console.log('passed closed mesh, blunt fracture, unit normals and stable grain across all waxes and directions');
// A second cut in the same groove puts both faces of the ribbon on
// curved profiles. A chord across either shoulder exposes the white rake.
{
 const s=new WaxBench();
 s.probe(s.x,.29,s.sector,true);
 chips.update(s,0);
 let profile;
 const record=chips.record;
 chips.record=(...args)=>{profile=args.at(-1).samples;record(...args)};
 s.d=.31;s.probe(s.x,s.d,s.sector,true);chips.update(s,0);
 chips.record=record;
 assert.equal(chips.state().attached.length,1);
 const root=new Map(),used=new Set(mesh.index.array.subarray(0,mesh.drawRange.count));
 for(const k of used){
  if(uv.getY(k)!==uv.getY(0))continue;

  const x=position.getX(k);
  if(!root.has(x))root.set(x,[]);
  root.get(x).push({r:-position.getY(k),z:position.getZ(k)})
 }
 const center=146+s.x;
 assert(root.has(center));
 for(const dir of [-1,1]){
  const shoulder=[...root.keys()].filter(x=>(x-center)*dir>BENCH.edge);
  assert(shoulder.length>=3,'each shoulder needs intermediate samples');
  assert(Math.abs(Math.max(...shoulder.map(x=>Math.abs(x-center)))-profile.length*BENCH.dx/2)<1e-5)
 }
 for(const [x,radii] of root){
  // Interpolate the recorded samples in machine coordinates, extending
  // each outermost sample by the half-cell at the edge of the cut.
  const left=profile.findLast(q=>q.x<=x)??profile[0];
  const right=profile.find(q=>q.x>=x)??profile.at(-1);
  const t=left===right?0:(x-left.x)/(right.x-left.x);
  assert.equal(radii.length,2);radii.sort((a,b)=>a.r-b.r);
  assert.equal(radii[0].z,100);
  assert(Math.abs(radii[1].z-100-(radii[1].r-radii[0].r))<1e-5);
  for(const [i,key] of ['after','before'].entries()){
   const expected=left[key]*(1-t)+right[key]*t;
   // Float32 axial rounding is amplified by the steep outer shoulder.
   assert(Math.abs(radii[i].r-expected)<.00003,`root ${key} differs at x=${x}`)
  }
 }
 console.log('passed recorded root profile on both faces at the center and both shoulders')
}
// Reverse over the shoulder of a keyed plunge, cross the groove and
// start another plunge on that same blank. Run at 240 Hz in both hands.
for(const hand of [-1,1]){
 const s=new WaxBench(26,0,.2,.5);
 const ticks=n=>{
  for(let i=0;i<n;i++){s.tick(1/240);chips.update(s,1/240)}
  assert(!s.jammed)
 };
 chips.update(s,0);
 assert.equal(chips.state().fines,0);
 assert(s.toggleKey());ticks(480);s.crank();ticks(650);
 for(let i=0;i<30;i++){
  const t=Math.min(1,i/28);
  s.directDepth(-.1+.1*t*t*(3-2*t));ticks(12)
 }
 s.depth(.1);ticks(1290);s.collar();ticks(330);
 assert(s.lock);assert(s.toggleKey());ticks(420);
 const feed=x=>{assert(s.gotoX(x));s.speed=1};
 feed(hand*3);ticks(770);assert.equal(s.x,hand*3);
 feed(-hand*3);ticks(768);
 const inspect=()=>{
  const q=chips.state();
  assert(q.fines>0&&q.fines<=q.lost);
  assert(Math.abs(q.visibleVolume+q.lost+q.recycled-s.volume)<1e-7);
  assert.equal(q.rake,0,'unresolved wax accumulated at the cutter');
  assert(q.attached.some(r=>r.width>2*BENCH.dx),'missing resolved ribbon')
 };
 assert(Math.abs(s.x)<1e-5);ticks(24);inspect();
 ticks(29*24+265);feed(0);ticks(768);
 // Approach from the positive side to take up play at the key mark.
 if(!s.keyable){feed(.5);ticks(240);feed(0);ticks(240)}
 assert(s.toggleKey());ticks(432);s.collar();ticks(320);
 s.depth(.4);ticks(40);inspect()
}
console.log('passed groove retrace, volume balance and fresh plunge in both feed directions')
