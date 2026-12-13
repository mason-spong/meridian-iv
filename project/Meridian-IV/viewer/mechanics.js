// Meridian IV. Millimetres, newtons, seconds. The engine is independent of rendering.
// Axis coordinate = mm commanded at the screw. Slide coordinate = position after lash.
const BENCH={dx:.05,n:1201,angles:144,hz:240,edge:.53,corner:.22,arm:41,
  drag:4.6475+1.7625,handN:.42,depthLash:.51,feedLash:.20};
const WAXES=[
 {name:'Amber',hex:'#c67549',k:3.5,plow:.045},
 {name:'Ivory',hex:'#edcf98',k:2.8,plow:.035},
 {name:'Jade',hex:'#488878',k:5.9,plow:.06}
];
const lim=(q,a,b)=>Math.max(a,Math.min(q,b));
const cleanMm=q=>Math.round(q*1e8)/1e8;
class WaxBench {
 constructor(diameter=26,wax=0,lash=.20){
  const {n,angles}=BENCH;
  this.R=diameter/2;this.wax=WAXES[wax];this.lash=lash;
  this.zero=13-this.R;
  this.surface=new Float32Array(n*angles); // radial material already gone
  this.mean=new Float64Array(n);this.lo=0;this.hi=n-1;
  this.x=0;this.d=-.1;this.sx=0;this.sd=-.1;
  this.lock=false;this.key=false;this.spinning=false;
  this.targetRPM=60;this.rpm=0;this.theta=0;this.swept=0;this.seated=0;
  this.volume=0;this.peak=0;this.contact=0;this.load=0;this.cutAge=1;
  this.message='';this.jammed=false;this.feed=0;this.jog=null;this.aim=null;
  this.debt=0;this.speed=1;this.chipX=0;this.adjusted=false;
  this.lastDir=0;this.dirty=true;this.runStart=0;this.action='';
 }
 get limit(){return 2-this.zero}
 get gap(){return this.R-this.d}
 get sector(){return ((BENCH.angles/2-this.swept)%BENCH.angles+BENCH.angles)%BENCH.angles}
 get engaged(){return this.d>1e-6}
 get takeup(){return cleanMm(this.d-this.sd)}
 get keyable(){return Math.abs(this.sx*2-Math.round(this.sx*2))<.0001}
 get turns(){return this.theta/BENCH.angles}
 clear(){this.message='';this.jammed=false}
 reject(msg){this.message=msg;return false}
 halt(){
  this.spinning=false;this.rpm=0;this.feed=0;this.aim=null;this.jog=null;this.action='';
 }
 stall(msg){this.halt();this.jammed=true;return this.reject(msg)}
 // Local cutter profile and heel clearance. Thickness is measured against the
 // actual angular sector arriving at the edge, never a previous time average.
 probe(x,d,sector,commit=false){
  const {n,dx,angles,edge,corner,drag,arm,handN}=BENCH;
  let area=0,width=0,thick=0,moment=0,side=false;
  const mid=(x+30)/dx;
  const a=Math.max(0,Math.floor(mid-24)),b=Math.min(n-1,Math.ceil(mid+24));
  for(let i=a;i<=b;i++){
   const off=Math.abs(i-mid)*dx,p=i*angles+sector,prior=this.surface[p];
   // Width .57 at 1.42 behind the tip, opening to 1.75 at 4.1.
   if(off>.75+1e-7){
    if(d-prior>1.42+(off-.57)*2.68/1.18)side=true;
    continue;
   }
   const u=Math.max(0,off-edge),rise=u===0?0:corner-Math.sqrt(Math.max(0,corner*corner-u*u));
   const h=d-rise-prior;
   if(h<1e-6)continue;
   thick=Math.max(thick,h);area+=dx*h;width+=dx;
   moment+=dx*h*(this.R-prior-.5*h);
   if(commit){
    this.surface[p]=d-rise;this.mean[i]+=h/angles;
    this.lo=Math.min(this.lo,i);this.hi=Math.max(this.hi,i);
   }
  }
  const force=area*this.wax.k+width*this.wax.plow;
  const load=(drag+force*(area?moment/area:this.R))/(arm*handN);
  if(commit&&area){
   this.volume+=moment*2*Math.PI/angles;
   this.cutAge=0;this.chipX=x;this.peak=Math.max(this.peak,d);this.dirty=true;
  }
  return {area,width,thick,side,force,load};
 }
 reason(q){
  if(q.side)return 'The wide part of the insert meets a shoulder. Withdraw and widen the groove.';
  if(q.thick>.155)return 'The edge meets '+q.thick.toFixed(2)+' mm of fresh wax. Withdraw and try a thinner pass.';
  if(q.load>1)return 'Cutting torque exceeds hand torque. Withdraw and take a smaller bite.';
  return '';
 }
 depth(step){
  if(this.spinning)return this.reject('Stop the crank before changing depth.');
  if(this.lock)return this.reject('Release the gold collar before turning the depth dial.');
  if(this.jog!==null||this.feed)return this.reject('Finish moving the carriage first.');
  const sd=cleanMm(this.sd+step);
  const d=cleanMm(lim(this.d,sd,sd+BENCH.depthLash));
  if(d>this.limit+1e-6||d<-2.2-this.zero-1e-6)return this.reject('End of cross travel. Turn the depth dial the other way.');
  if(d>this.d){
   const q=this.probe(this.x,d,this.sector);
   if(q.side||q.thick>.20001)return this.reject('The stationary edge is buried. Back out before taking a lighter cut.');
  }
  if(this.jammed&&d>=this.d&&step>0)return this.reject('Still bound. Withdraw the tool first.');
  if(step>0||d<this.d)this.clear();
  this.sd=sd;this.d=d;this.adjusted=true;this.seated=0;this.load=0;
  return true;
 }
 // Stopped two-handed reset. Back out across the dead band, clear, then take
 // up the inward flank. Used by both manual recovery and the teaching shortcut.
 withdraw(){
  if(this.spinning)return this.reject('Stop cranking before releasing the depth collar.');
  this.halt();this.clear();this.lock=false;this.d=this.sd=-.10;
  this.load=0;this.seated=0;this.lastDir=0;this.adjusted=false;return true;
 }
 collar(){
  if(this.spinning)return this.reject('Stop the crank to adjust the depth lock.');
  if(this.jog!==null||this.feed)return this.reject('Stop the carriage before adjusting the collar.');
  if(!this.lock&&this.takeup>.0001)return this.reject('Take up the depth play with + before locking, or withdraw to reset.');
  if(!this.jammed)this.clear();
  this.lock=!this.lock;return true;
 }
 toggleKey(){
  if(this.spinning||this.feed||this.jog!==null)return this.reject('Stop the crank and feed first.');
  if(this.d>=-.0001)return this.reject('Withdraw clear of the blank before handling key 55.');
  if(!this.key&&!this.keyable)return this.reject('Align a long feed mark first. The key fits every 0.50 mm of wheel travel.');
  this.clear();this.key=!this.key;return true;
 }
 crank(){
  if(this.spinning||this.aim!==null){this.halt();this.clear();this.load=0;return true}
  if(this.jog!==null||this.feed)return this.reject('Finish positioning the carriage first.');
  if(!this.lock&&this.d>=0)return this.reject('Lock the depth collar before cranking at the surface.');
  const q=this.probe(this.x,this.d,this.sector),why=this.reason(q);
  this.load=q.load;
  if(why)return this.stall(why);
  this.clear();this.spinning=true;this.runStart=this.turns;return true;
 }
 canMove(dir){
  if(this.key)return this.reject('Key 55 holds the feed wheel. Stop, withdraw and remove the key.');
  if(this.d>=0&&!this.spinning)return this.reject('The edge is against stationary wax. Crank for a cut or withdraw to reposition.');
  if(this.engaged&&this.seated<BENCH.angles)return this.reject('Complete one full turn at this depth before feeding.');
  if(this.engaged&&this.lastDir&&dir!==this.lastDir)return this.reject('Stop and withdraw before reversing through a cut.');
  if((dir>0&&this.x>=28)||(dir<0&&this.x<=-28))return this.reject('End of the 56 mm bed travel. Stop and withdraw.');
  return true;
 }
 travel(dir,hold=false,fast=false){
  if(!this.canMove(dir))return false;
  this.clear();this.speed=fast?1:.18;this.aim=null;
  this.feed=hold?dir:0;this.jog=hold?null:cleanMm(this.sx+dir*.1);
  return true;
 }
 release(){this.feed=0}
 gotoX(mm){
  if(this.d>=0&&!this.spinning)return this.reject('Stop and withdraw before moving through stationary wax.');
  const dest=lim(Math.round(mm*10)/10,-28,28);
  const dir=Math.sign(dest-this.x);
  if(!dir){this.jog=null;this.aim=null;this.release();return true}
  if(!this.canMove(dir))return false;
  this.clear();this.release();this.speed=.18;this.aim=dest;
  this.jog=cleanMm(dest+(dir>0?this.lash:0));return true;
 }
 advance(dt){
  if(!this.feed&&this.jog===null)return;
  const dir=this.feed||Math.sign(this.jog-this.sx);
  if(!dir){this.jog=null;return}
  const rate=this.d<0?6:this.speed;
  let step=rate*dt;
  if(this.jog!==null)step=Math.min(step,Math.abs(this.jog-this.sx));
  const sx=cleanMm(this.sx+dir*step);
  const x=cleanMm(lim(this.x,sx-this.lash,sx));
  if(Math.abs(x)>28.000001){this.release();this.jog=null;this.reject('End of travel. Stop and withdraw.');return}
  if(this.engaged&&Math.abs(x-this.x)>1e-8){
   // Check side sweep before translating across an uncut shoulder.
   const q=this.probe(x,this.d,this.sector);
   if(q.side||q.thick>.155){this.stall('The edge hit a step in the wax. Withdraw and reduce depth.');return}
   this.lastDir=dir;
  }
  this.sx=sx;this.x=x;
  if(this.jog!==null&&Math.abs(this.jog-sx)<.000001){
   // With the tip clear the positioning helper finishes on the left-travel flank.
   if(this.aim!==null&&this.d<0&&dir>0&&this.lash>0)this.jog=this.aim;
   else{this.jog=null;this.aim=null}
  }
 }
 step(){
  const {hz,angles}=BENCH,dt=1/hz;
  this.cutAge+=dt;this.advance(dt);
  if(!this.spinning)return;
  const nominal=this.targetRPM*(1-.34*Math.max(0,this.load-.37));
  this.rpm+=(nominal-this.rpm)*(1-Math.exp(-dt/.085));
  const target=this.theta+this.rpm/60*angles*dt;
  while(this.swept<Math.ceil(target)){
   const q=this.probe(this.x,this.d,this.sector);
   const why=this.reason(q);
   this.load=q.load;
   if(why){
    this.theta=this.swept;
    this.stall(why);return;
   }
   if(q.area)this.probe(this.x,this.d,this.sector,true);
   this.swept++;this.seated++;
   if(this.seated===angles&&this.message.startsWith('Complete one'))this.message='';
  }
  this.theta=target;
 }
 tick(dt){
  this.debt+=dt*BENCH.hz;
  while(this.debt>=1-1e-9){this.debt--;this.step()}
 }
 // Full circumference target. Overcuts cannot be undone by another turn.
 score(target){
  if(!target)return null;
  let total=0,ok=0,over=0;
  for(let i=0;i<BENCH.n;i++){
   const goal=target[i],avg=this.mean[i];
   if(goal>.001)total++;
   if(avg<.00001)continue;
   let min=Infinity,max=-Infinity;
   for(let l=i*BENCH.angles;l<(i+1)*BENCH.angles;l++){
    min=Math.min(min,this.surface[l]);max=Math.max(max,this.surface[l]);
   }
   if(goal>.001)ok+=Math.min(1,min/goal);
   if(max>goal+.025)over++;
  }
  return {percent:100*ok/total,over,done:!over&&ok/total>.999};
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={WaxBench,BENCH,WAXES};
