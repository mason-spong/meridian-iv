// Deterministic regression tests, no WebGL or printer required.
const assert=require('node:assert/strict');
const {WaxBench,BENCH}=require('./mechanics.js');
const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
const {n,dx,angles}=BENCH;
function start(s,depth=.1){
 while(s.d<depth-1e-6)assert(s.depth(Math.min(.1,depth-s.d)));
 assert(s.collar());assert(s.crank(),s.message);
}
for(const diameter of [24,25,26]){
 const s=new WaxBench(diameter);assert(s.toggleKey());assert(!s.travel(-1));assert(s.key);start(s);
 s.tick(.49);assert(s.volume>0);
 const row=s.surface.slice(600*angles,601*angles);assert(row.includes(0)&&Math.max(...row)>.099);
 assert(!s.collar());assert(!s.depth(-.1));assert(!s.withdraw());assert(!s.toggleKey());
 s.tick(1.8);s.crank();
 assert(!s.toggleKey());near(s.mean[600],.1);
 const volume=s.volume;
 // Compare with the analytic central rectangle plus quadrature of the two quarter-rounds.
 let ideal=0;
 for(let j=0;j<15000;j++){
  let u=Math.max(0,(j+.5)*.0001-.75-.53, .75-(j+.5)*.0001-.53);
  let d=Math.max(0,.1-.22+Math.sqrt(Math.max(0,.22**2-u**2)));
  ideal+=.0001*Math.PI*(s.R**2-(s.R-d)**2);
 }
 near(volume/ideal,1,.01);
 assert(s.crank());s.tick(1.8);near(s.volume,volume);s.halt();s.withdraw();assert(s.toggleKey());assert(!s.key);
 console.log('Ring',diameter,'mm · volume',volume,'analytic',ideal);
}
{
 const s=new WaxBench();
 assert(s.depth(.1));assert(!s.crank());assert(s.depth(.1));assert(s.depth(.1));assert(!s.depth(.1));
 assert(s.collar());assert(!s.crank());assert(s.jammed);s.tick(5);near(s.volume,0);near(s.turns,0);
 s.withdraw();start(s);s.tick(2);assert(!s.jammed&&s.volume>0);
 const firm=new WaxBench(26,2);firm.depth(.1);firm.depth(.1);firm.collar();assert(!firm.crank()&&firm.jammed);near(firm.volume,0);
 firm.withdraw();start(firm,.05);firm.tick(2);near(firm.mean[600],.05);
 console.log('Lock, overload, failed starts and recovery passed');
}
{
 const s=new WaxBench();s.depth(-.5);near(s.d,-.1);s.depth(-.1);near(s.d,-.19);assert(!s.collar());s.depth(.51);near(s.d,-.19);
 s.travel(1);s.tick(.1);near(s.x,0);near(s.sx,.1);assert(!s.toggleKey());
 s.travel(1);s.tick(.1);near(s.x,0);s.travel(1);s.tick(.1);near(s.x,.1);
 s.gotoX(-28);s.tick(6);near(s.x,-28);assert(!s.travel(-1));s.gotoX(28);s.tick(10);near(s.x,28);assert(!s.travel(1));
 console.log('Two-axis backlash, clocking and bed ends passed');
}
{
 const a=new WaxBench(),b=new WaxBench();start(a);start(b);a.tick(1.75);
 for(let i=0;i<105;i++)b.tick(1/60);
 near(a.turns,b.turns);assert.deepEqual(a.surface,b.surface);
 console.log('Fixed timestep chunking passed');
}
for(const lash of [.2,1.074]){
 const s=new WaxBench(26,0,lash);
 for(const x of [6,14,10,-10,-14])for(const d of [.1,.2,.3]){
  s.withdraw();assert(s.gotoX(x));s.tick(6);near(s.x,x);assert(s.keyable);
  if(x!==6)assert(s.toggleKey());start(s,d);s.tick(3);
  if(x===6){assert(s.gotoX(-6));s.tick(70);near(s.x,-6);assert(!s.travel(1));}
  assert(s.spinning,s.message);s.halt();s.withdraw();if(s.key)assert(s.toggleKey());
 }
 let error=0;
 for(let i=0;i<n;i++){
  const x=Math.abs(i*dx-30),q=Math.min(Math.max(x-6,0),Math.abs(x-10),Math.abs(x-14))-.53;
  const target=q<=0?.30:q>.22+1e-7?0:.08+Math.sqrt(Math.max(0,.22*.22-q*q));
  for(let j=i*angles;j<(i+1)*angles;j++)error=Math.max(error,Math.abs(s.surface[j]-target));
 }
 near(error,0,.00002);console.log('Full 15-cut reel',lash,'mm lash · maximum sampled radial error',error,'mm, volume',s.volume);
}
