// Replay realistic projects with the exported mechanism, then stress control handoffs.
const {WaxBench,BENCH}=require('./mechanics.js'),assert=require('node:assert/strict');
const near=(x,y,tol=1e-5)=>assert(Math.abs(x-y)<=tol, x+' vs '+y);
const target=(distance,depth)=>{
 const corner=Math.max(0,distance-.53);
 return distance>.75000001?0:Math.max(0,depth-.22+Math.sqrt(Math.max(0,.0484-corner**2)))
};
function model(id){
 return Float32Array.from({length:BENCH.n},(_,i)=>{
 const x=Math.abs(i*.05-30),dist=id===0?x:id===1?Math.max(x-6,0):Math.min(Math.max(x-6,0),Math.abs(x-10),Math.abs(x-14));
 return target(dist,id===2?.3:.1)
 })
}
function exercise(s,id){
 const check=()=>{if(s.jammed)throw Error(s.message+' at '+s.x+' depth '+s.d)};
 const move=x=>{s.gotoX(x);s.tick(12);near(s.x,x)};
 const begin=d=>{const previous=s.d;assert(s.crank());s.depth(d);s.tick(d*49+2);check();near(s.d,previous+d)};
 const withdraw=()=>{s.halt();s.withdraw();s.tick(3);near(s.d,-.1);near(s.takeup,0)};
 const ring=(x,d)=>{move(x);s.depth(.1);begin(d);withdraw()};
 if(id===0)ring(0,.1);
 else{
  move(6);s.depth(.1);
  for(let i=0;i<(id===1?1:3);i++){
   begin(.1);s.halt();s.collar();s.tick(2);assert(s.lock);assert(s.crank());
   const x=i%2?6:-6;s.gotoX(x);s.tick(80);check();near(s.x,x);
   s.halt();s.collar();s.tick(2);assert(!s.lock)
  }
  withdraw();
  if(id===2)for(const x of [-14,-10,10,14])ring(x,.3);
 }
 return s.score(model(id))
}
let projects=0;
for(const id of [0,1,2])for(const diameter of [24,25,26])for(const lash of [.2,1.074]){
 const s=new WaxBench(diameter,0,lash),score=exercise(s,id);
 if(!score.done)console.log('goal miss',id,diameter,lash,score);
 assert(score.done);projects++
}
console.log('passed',projects,'complete projects with 3 diameters and 2 feed fits');
let seed=102301;
const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
let events=0,jams=0;
for(const diameter of [24,25,26])for(const wax of [0,1,2])for(const lash of [.2,1.074])for(const wall of [0,.5]){
 const s=new WaxBench(diameter,wax,lash,wall);
 for(let i=0;i<1600;i++){
  const old=s.volume;
  switch(Math.floor(18*r())){
   case 0:s.crank();break;
   case 1:if(!s.shifting&&!s.resetting)s.collar();break;
   case 2:s.withdraw();break;
   case 3:if(s.key||s.keyable)s.toggleKey();break;
   case 4:s.indexBy('crank',360*(r()-.5)*8);break;
   case 5:s.travel(r()<.5?-1:1,true);break;
   case 6:s.release();break;
   case 7:s.halt();break;
   case 8:if(!s.shifting&&!s.resetting)s.seatDial();break;
   case 9:if(s.takeWheel('crank')){s.twist('crank',r()*370-185);s.dropWheel('crank')}break;
   case 10:case 11:s.indexBy('feed',900*(r()-.5));break;
   case 12:case 13:s.twist('feed',r()*360-180);break;
   default:if(!s.resetting&&!s.shifting)s.depth(r()<.65?.1:-.1)
  }
  s.tick(.01+r()*.2);events++;if(s.jammed)jams++;
  assert(s.volume>=old&&s.x>=-28.000001&&s.x<=28.000001);
  assert(s.takeup>=-1e-6&&s.takeup<=BENCH.depthLash+1e-6);
  assert(s.sx>=s.x-1e-6&&s.sx-s.x<=lash+1e-6);
  assert(!s.lock||s.clip===0);
  assert(!s.key||s.keyable);assert(Number.isFinite(s.theta+s.volume+s.d+s.load))
 }
 s.halt();s.withdraw();s.tick(4);assert(s.clearOfStock&&!s.lock&&!s.resetting&&!s.shifting);
 for(let n=0;n<s.mean.length;n++){
  let sum=0;
  for(let j=0;j<BENCH.angles;j++)sum+=s.surface[n*BENCH.angles+j];
  near(s.mean[n],sum/BENCH.angles)
 }
}
console.log('passed',events,'control changes ·',jams,'jammed samples · 36 combinations of diameter, wax, play and core')
