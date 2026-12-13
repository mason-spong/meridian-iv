const fs=require('fs'),assert=require('assert/strict'),T=require('../../Meridian-IV/viewer/vendor/three.min.js');
const {WaxBench,BENCH}=require('./engine.js');
const atlas={items:new Map([1,41,60,61,65,99].map(n=>[n,{track:new T.Vector3()}]))};
const release=new Function('ease',fs.readFileSync(__dirname+'/release.js','utf8')+';return releasePose')(t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)});
const world=new T.Group();
const chip=new Function('T','BENCH','atlas',fs.readFileSync(__dirname+'/chips.js','utf8')+';return createShavings')(T,BENCH,atlas)(world);
const account=(s)=>{const q=chip.state();assert(Math.abs(q.visibleVolume+q.lost+q.recycled-s.volume)<1e-6);return q};
for(const dir of [1,-1]){
 const s=new WaxBench();
 chip.update(s,0);s.depth(.125);s.takeWheel('crank');
 assert(s.twist('crank',dir*6));chip.update(s,.015);
 const q=account(s);console.log('formed',dir,q.attached);assert(q.attached.length===1&&q.attached[0].direction===dir);
 const pos=world.children[0].children[0].geometry.attributes.position;
 const root=pos.array.slice(0,18);
 console.log('edge',root);
 assert(Math.abs(root[3]-146)<1e-6&&Math.abs(root[4]+12.975)<1e-5);
 assert.equal(root[13],-13);assert.equal(root[5],100);
 assert(Math.abs(root[14]-(dir>0?100.025:100))<1e-5,'outgoing face turns onto rake');
 if(dir<0)for(let i=0;i<29*6;i+=6)assert(pos.getY(i+4)<pos.getY(i+1),'reverse sheet must not invert');
 s.stall('Jam test');chip.update(s,.2);assert.deepEqual(account(s).attached,q.attached);
 s.depth(-.60);chip.update(s,.1);assert(!account(s).attached.length)
}
for(const dir of [-1,1]){
 const s=new WaxBench();
 chip.update(s,0);s.depth(.1);s.crank();s.depth(.1);
 const steps=n=>{for(let i=0;i<n;i++){s.tick(1/60);chip.update(s,1/60);account(s)}};
 steps(400);s.travel(dir,true);steps(220);
 const q=account(s);console.log('side',dir,s.x,q.attached);assert(q.attached.length>0);
 assert(dir*(q.attached[0].x-146-s.x)>0);
 s.halt();steps(60);let peak=0;
 for(let i=1;i<=400;i++){
  for(const [n,a] of atlas.items){
   const [x,y,z]=release(n,i/4,0,0,25,s.x,1.5625,s.d);a.track.set(x,y,z)
  }
  chip.update(s,.016,i/400);const z=account(s);peak=Math.max(peak,z.falling);
 }
 chip.update(s,2,1);const z=account(s);console.log('unseated',z,peak);assert(z.unseated>0&&z.falling===0&&peak>1)
}
const s=new WaxBench();chip.update(s,0);
s.depth(.12);s.takeWheel('crank');for(let i=0;i<100;i++)s.surface[i]=0;
for(let j=594;j<606;j++)s.surface[j*144+72]=.05;
s.twist('crank',2.4);chip.update(s,.001);
console.log('dual roots',account(s));assert(account(s).attached.length===2);
console.log('passed bonded root, release, side feed, reverse, dual roots, kinetic wake and volume conservation')
// Traverse twice at normal feed so that hundreds of real strips collect.
// On disassembly every visible chip must still have a rendered mesh.
{
 const s=new WaxBench();chip.update(s,0);
 const meshes=world.children[0].children;
 const check=()=>{
  const q=account(s);
  const rendered=meshes.reduce((n,m)=>n+(m.visible?m.geometry.drawRange.count:0),0);
  assert.equal(rendered,(q.slide+q.base+q.falling+q.attached.length)*(28*36+24));
  return q
 };
 const advance=seconds=>{
  for(let i=0;i<seconds*10;i++){s.tick(.1);chip.update(s,.1);check()}
 };
 assert(s.gotoX(-27));advance(6);
 assert(s.depth(.1)&&s.crank()&&s.depth(.1));advance(6);
 for(const target of [27,-27]){
  assert(s.gotoX(target));advance(305);assert.equal(s.x,target);assert(!s.jammed);
  assert(s.depth(.05));advance(4)
 }
 s.halt();advance(2);assert(check().recycled>0);
 let peak=0;
 for(let i=1;i<=200;i++){
  for(const [n,a] of atlas.items){
   const [x,y,z]=release(n,i/2,0,0,25,s.x,1.5625,s.d);a.track.set(x,y,z)
  }
  chip.update(s,.016,i/200);
  const q=check();
  if(q.falling>peak){
   peak=q.falling;
   for(const mesh of meshes)if(mesh.visible){
    const {position,normal}=mesh.geometry.attributes;
    assert(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
   }
  }
 }
 assert(peak>256);chip.update(s,2,1);assert.equal(check().falling,0);
 chip.update(new WaxBench(),0);assert.deepEqual(meshes.map(m=>m.name),['Fresh curls','Cutter shavings','Cross slide shavings','Bed and desktop shavings']);assert(!meshes.some(m=>m.visible));
 console.log('passed two 54 mm passes, recycling, pile release and reset, peak in flight',peak)
}
