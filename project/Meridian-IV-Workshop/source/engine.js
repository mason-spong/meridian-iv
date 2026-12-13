// Meridian IV. Millimetres, newtons, seconds. The engine is independent of rendering.
// Axis coordinate = mm commanded at the screw. Slide coordinate = position after lash.
const BENCH={dx:.05,n:1201,angles:144,hz:240,edge:.53,corner:.22,arm:41,
  drag:10.56909,handN:.42,depthLash:.49,feedLash:.20};
const WAXES=[
 {name:'Amber',hex:'#c67549',k:3.5,plow:.045},
 {name:'Ivory',hex:'#edcf98',k:2.8,plow:.035},
 {name:'Jade',hex:'#488878',k:5.9,plow:.06}
];
const lim=(q,a,b)=>Math.max(a,Math.min(q,b));
const cleanMm=q=>Math.round(q*1e8)/1e8;
// Reduced-order parting model. Dimensions from head.py and tooling.py.
// The three embedded drive ribs hold their end. The opposite solid plug
// rocks on the bottom edge of the live center's Ø18 thrust face. The 4 mm
// cone stays in its impression. No simulated removal or tearing of a seat.
function seatCut(s,cut){
 const {angles:A,n,dx}=BENCH;
 let lo=cut.i,hi=lo;
 while(lo&&s.through[lo-1]===A)lo--;
 while(hi+1<n&&s.through[hi+1]===A)hi++;
 const left=116+lo*dx,right=116+hi*dx,arm=186-right,B=9,R=s.R,r=R-s.wall;
 // Uniform-density annuli about a horizontal pivot. Omit the small
 // conical recess from the mass model, retain it in the contact mesh.
 let mass=0,moment=0,inertia=0;
 function band(x,w,outer,inner){
  const dm=w*(outer**2-inner**2);
  mass+=dm;moment+=dm*x;
  inertia+=dm*(x*x+w*w/12+B*B+(outer**2+inner**2)/4)
 }
 band(5,10,R,0);
 for(let i=hi;i<n-1;i++)band(70-(i+.5)*dx,dx,R-(s.mean[i]+s.mean[i+1])/2,r);
 // At angle a the leftmost possible rim is
 // 186 - arm*cos(a) - (B+R)*sin(a). Stop just before it reaches the
 // drive-side cut plane. R bounds every azimuth even on an uneven cut.
 const slot=right-left;
 let a=0,b=Math.asin(Math.min(1,slot/(B+R)*2));
 for(let i=0;i<32;i++){
  const t=(a+b)/2;
  if((B+R)*Math.sin(t)-arm*(1-Math.cos(t))<=slot-.002)a=t;
  else b=t
 }
 // Each 0.05 mm strip includes both edges of its sampled triangles.
 // Use the largest surviving radius rather than an average for contact.
 const lip=[];
 let depth=s.wall;
 for(let i=hi;i<n&&(i-hi)*dx<=5;i++){
  let m=s.wall;
  for(let j=0;j<A;j++)m=Math.min(m,s.surface[i*A+j]);
  if(i>hi)lip.push(Math.min(m,depth));
  depth=m
 }
 return Object.assign(cut,{lip,left,right,lo,hi,arm,B,mass,moment,inertia,limit:a,angle:0,rate:0,travel:s.x,depth:s.d});
}
function settleCut(s,dt){
 const c=s.parted;
 if(c.angle>=c.limit||s.d>=c.depth)return;
 const {arm,B,angle}=c;
 const torque=9810*(c.moment*Math.cos(angle)-B*c.mass*Math.sin(angle));
 c.rate+=dt*torque/c.inertia;
 let next=Math.min(c.limit,angle+dt*c.rate);
 // At cutter height or below, a point on the new face can advance by
 // B*tan(a) + arm*(sec(a)-1) at most. Bound the right-hand shoulder
 // against the circular nose for every reachable depth of the tool.
 if(s.d>=0){
  const {dx,edge,corner}=BENCH;
  let gap=Infinity;
  for(let i=0;i<c.lip.length;i++){
   const w=s.d-c.lip[i];
   if(w<0)continue;
   const reach=edge+Math.sqrt(Math.max(0,corner**2-Math.max(0,corner-w)**2));
   gap=Math.min(gap,c.right+i*dx-(146+c.travel)-reach-.002)
  }
  if(B*Math.tan(next)+arm*(1/Math.cos(next)-1)>gap){
   let a=angle,b=next;
   for(let i=0;i<22;i++){
    const t=(a+b)/2;
    if(B*Math.tan(t)+arm*(1/Math.cos(t)-1)<=gap)a=t;
    else b=t
   }
   next=a;c.rate=0
  }
 }
 c.angle=next;
 if(next===c.limit)c.rate=0
}

class WaxBench {
 constructor(diameter=26,wax=0,lash=.20,wall=0){
  const {n,angles}=BENCH;
  this.drag=BENCH.drag;this.R=diameter/2;this.wax=WAXES[wax];this.lash=lash;
  this.zero=13-this.R;this.wall=wall;this.through=new Uint16Array(n);this.parted=null;
  // Turn angle in equivalent screw mm. Last 0.49 mm takes up opposed
  // thread flanks at constant gap (cross_test near-contact setup).
  this.clip=1;this.thread=1.5625;this.wantLock=false;this.resetting=false;
  this.edgeSpeed=0;
  this.surface=new Float32Array(n*angles); // radial material already gone
  this.mean=new Float64Array(n);this.lo=0;this.hi=n-1;
  this.x=0;this.d=-.1;this.sx=0;this.sd=-.1;
  this.lock=false;this.key=false;this.spinning=false;
  this.targetRPM=60;this.rpm=0;this.byHand=false;this.turnEnd=null;this.theta=0;this.swept=0;this.seated=0;
  this.volume=0;this.peak=0;this.contact=0;this.load=0;this.cutAge=1;
  this.message='';this.jammed=false;this.feed=0;this.jog=null;this.aim=null;
  this.debt=0;this.speed=1;this.chipX=0;this.adjusted=false;
  this.lastDir=0;this.dirty=true;this.runStart=0;this.action='';this.goalD=null;
 }
 get limit(){return 2-this.zero}
 get gap(){return this.R-this.d}
 get sector(){return ((BENCH.angles/2-this.swept)%BENCH.angles+BENCH.angles)%BENCH.angles}
 get engaged(){return !this.parted&&this.d>1e-6}
 get takeup(){return cleanMm(this.d-this.sd)}
 get clearOfStock(){return this.d< -1e-6}
 get outwardPlay(){return cleanMm(Math.max(0,BENCH.depthLash-this.takeup))}
 get playHint(){
  const gap=this.outwardPlay;
  return gap>.00001?'Backlash · '+gap.toFixed(3)+' mm ('+(gap*144).toFixed(1)+'°) clockwise before the tool retracts.':'Turn clockwise to retract the tool.';
 }
 get shifting(){return this.wantLock? !this.lock : this.clip<1}
 seatDial(){
  if(this.lock)return this.reject('Release the depth collar first.');
  this.goalD=null;this.sd=this.d;if(!this.jammed)this.clear();return true
 }
 // The selector must clear both flutes before the collar can turn.
 linkage(dt){
  const shift=(x,end,k)=>cleanMm(x+lim(end-x,-dt*k,dt*k));
  if(this.wantLock){
   this.sd=shift(this.sd,this.d,1.15);
   if(this.sd!==this.d)return;
   if(this.clip>0)this.clip=shift(this.clip,0,3.2);
   else this.thread=shift(this.thread,-BENCH.depthLash,2.15);
   this.lock=this.thread===-BENCH.depthLash
  }else{
   if(this.thread<1.5625)this.thread=shift(this.thread,1.5625,2.15);
   else this.clip=shift(this.clip,1,3.2);
   this.lock=this.thread===-BENCH.depthLash
  }
  if(this.resetting&&this.clip===1){
   if(this.resetTarget===null)this.resetTarget=Math.min(-.1,this.d);
   const back=cleanMm(this.resetTarget-BENCH.depthLash);
   if(this.d>this.resetTarget)this.drive(shift(this.sd,back,2.5));
   else{this.sd=shift(this.sd,this.d,2.5);if(this.sd===this.d)this.resetting=false}
  }
 }
 get keyable(){return Math.abs(this.sx*2-Math.round(this.sx*2))<.0001}
 get turns(){return this.theta/BENCH.angles}
 clear(){this.message='';this.jammed=false}
 reject(msg){this.message=msg;return false}
 halt(){
  this.byHand=false;this.turnEnd=null;
  this.spinning=false;this.rpm=0;this.feed=0;this.aim=null;this.jog=null;this.action='';this.goalD=null;
 }
 stall(msg){this.halt();this.jammed=true;return this.reject(msg)}
 // Local cutter profile and heel clearance. Thickness is measured against the
 // actual angular sector arriving at the edge, never a previous time average.
 probe(x,d,sector,commit=false){
  const {n,dx,angles,edge,corner,drag,arm,handN}=BENCH;
  let area=0,width=0,thick=0,moment=0,side=false;
  if(this.parted)return {area,width,thick,side,force:0,load:this.drag/(arm*handN)};
  const strip=commit&&this.shavings?{sector,omega:this.edgeSpeed,samples:[]}:null;
  const mid=(x+30)/dx;
  // Ramp in a one-interval conservative bound for the exposed bore.
  // The last fifth of a millimeter is resolved on the same axial grid.
  const guard=this.wall?dx*lim(1-(this.wall-d)/.2,0,1):0;
  const a=Math.max(0,Math.floor(mid-24)),b=Math.min(n-1,Math.ceil(mid+24));
  for(let i=a;i<=b;i++){
   // The bore can expose either endpoint of a surface triangle.
   // Bound its swept nose by the near edge of its adjoining strips so
   // interpolation cannot leave wax inside the rounded printed tool.
   const off=Math.max(0,Math.abs(i-mid)*dx-guard),p=i*angles+sector,prior=this.surface[p];
   // Width .57 at 1.42 behind the tip, opening to 1.75 at 4.1.
   if(off>.75+1e-7){
    if(d-prior>1.42+(off-.57)*2.68/1.18)side=true;
    continue;
   }
   const u=Math.max(0,off-edge),rise=u===0?0:corner-Math.sqrt(Math.max(0,corner*corner-u*u));
   const cut=this.wall?Math.min(this.wall,d-rise):d-rise;
   const h=cut-prior;
   if(h<1e-6)continue;
   thick=Math.max(thick,h);area+=dx*h;width+=dx;
   moment+=dx*h*(this.R-prior-.5*h);
   if(commit){
    strip?.samples.push({x:116+i*dx,before:this.R-prior,after:this.R-cut,volume:dx*h*(this.R-prior-.5*h)*2*Math.PI/angles});
    this.surface[p]=cut;
    if(this.wall&&cut===this.wall&&++this.through[i]===angles&&!this.parted){
     this.parted={i,turns:this.swept/angles,omega:this.edgeSpeed};
     this.goalD=null;this.feed=0;this.jog=this.aim=null;
    }this.mean[i]+=h/angles;
    this.lo=Math.min(this.lo,i);this.hi=Math.max(this.hi,i);
   }
  }
  const force=area*this.wax.k+width*this.wax.plow;
  const load=(this.drag+force*(area?moment/area:this.R))/(arm*handN);
  if(commit&&area){
   this.volume+=moment*2*Math.PI/angles;
   this.shavings?.record(this,x,d,width,area,moment*2*Math.PI/angles,strip);
   this.cutAge=0;this.chipX=x;this.peak=Math.max(this.peak,d);this.dirty=true;
  }
  if(this.parted)seatCut(this,this.parted);
  return {area,width,thick,side,force,load};
 }
 reason(q){
  if(q.side)return 'The wide part of the insert meets a shoulder. Withdraw and widen the groove.';
  if(q.load>1)return 'Cutting torque exceeds hand torque. Withdraw and take a smaller bite.';
  return '';
 }
 drive(sd){
  const d=cleanMm(lim(this.d,sd,sd+BENCH.depthLash));
  if(d>this.limit+1e-6||d<-2.2-this.zero-1e-6){
   this.goalD=null;return this.reject('Cross slide at its stop. Turn the other way.')
  }
  if(this.parted&&d>this.d&&d>=0)return this.reject('The cut has closed. Load new wax before advancing.');
  if(d>this.d&&d>0){
   const q=this.probe(this.x,d,this.sector);
   if(q.side||q.force>BENCH.handN*2.5||this.spinning&&this.reason(q))
    return this.stall(q.side?this.reason(q):'The edge is pressing into fresh wax. Ease the dial back.');
  }
  if(d!==this.d){this.clear();this.adjusted=true;this.seated=0}
  this.sd=cleanMm(sd);this.d=d;return true
 }
 directDepth(target){
  while(Math.abs(target-this.sd)>1e-7)
   if(!this.drive(cleanMm(this.sd+lim(target-this.sd,-.005,.005))))return false;
  return true
 }
 depth(step){
  if(this.wantLock||this.clip<1)return this.reject('Release the depth collar before turning the dial.');
  this.resetting=false;
  const end=cleanMm((step>0?this.goalD??this.sd:this.sd)+step);
  if(this.spinning&&!this.byHand&&step>0){this.goalD=end;return true}
  this.goalD=null;return this.directDepth(end)
 }
 withdraw(){
  this.clear();this.wantLock=false;this.goalD=null;this.resetting=true;this.resetTarget=null;
  this.load=0;return true
 }
 collar(){
  this.goalD=null;this.resetting=false;this.wantLock=!this.wantLock;
  if(!this.jammed)this.clear();return true
 }
 toggleKey(){
  if(!this.key&&!this.keyable)return this.reject('Align a long feed mark. The key fits every 0.50 mm.');
  this.release();this.aim=this.jog=null;
  this.clear();this.key=!this.key;return true
 }
 crank(){
  if(this.parted)return this.reject('Wax parted on the centers. Load a fresh blank.');
  if(this.spinning){this.spinning=this.byHand=false;this.goalD=this.turnEnd=null;this.rpm=this.load=0;return true}
  const q=this.probe(this.x,this.d,this.sector),why=this.reason(q);
  this.load=q.load;if(why)return this.stall(why);
  this.clear();this.spinning=true;this.runStart=this.turns;return true
 }
 canMove(dir){
  if(this.parted&&this.d>=0)return this.reject('Withdraw to clear the parted wax.');
  if(this.key)return this.reject('Key 55 holds the feed wheel. Park the key to turn it.');
  if(dir*this.x>=28)return this.reject('Carriage at the travel stop. Turn back toward center.');
  return true
 }
 driveFeed(sx){
  const x=cleanMm(lim(this.x,sx-this.lash,sx));
  if(Math.abs(x)>28.000001){this.release();this.aim=this.jog=null;return this.reject('Carriage at the travel stop.')}
  if(this.parted&&this.d>=0&&this.x!==x)return this.reject('Withdraw to clear the parted wax.');
  if(this.engaged&&this.x!==x){
   const q=this.probe(x,this.d,this.sector);
   if(q.side||this.spinning&&this.reason(q))return this.stall(this.reason(q));
   // The side force comes from the fresh shoulder, including when the
   // spindle is held motionless. No stock is removed by translation.
   if((!this.spinning||this.byHand)&&q.area>0&&q.area>this.probe(this.x,this.d,this.sector).area+1e-8){
    this.aim=this.jog=null;this.release();return this.reject('The edge bears on a shoulder. Turn the wax or back out.')
   }
   this.lastDir=Math.sign(x-this.x)
  }
  this.sx=sx;this.x=x;return true
 }
 travel(dir,hold=false,fast=false){
  if(!this.canMove(dir))return false;
  this.clear();this.speed=fast?1:.18;this.aim=null;
  this.feed=hold?dir:0;this.jog=hold?null:cleanMm(this.sx+dir*.1);
  return true;
 }
 release(){this.feed=0}
 gotoX(mm){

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
  if(!this.driveFeed(sx))return;
  if(this.jog!==null&&Math.abs(this.jog-sx)<.000001){
   // With the tip clear the positioning helper finishes on the left-travel flank.
   if(this.aim!==null&&this.d<0&&dir>0&&this.lash>0)this.jog=this.aim;
   else{this.jog=null;this.aim=null}
  }
 }
 step(){
  const {hz,angles}=BENCH,dt=1/hz;
  this.cutAge+=dt;this.linkage(dt);this.advance(dt);
  if(this.parted){settleCut(this,dt);return}
  if(!this.spinning||this.byHand)return;
  const nominal=this.targetRPM*(1-.34*Math.max(0,this.load-this.drag/(BENCH.handN*BENCH.arm)));
  this.rpm+=(nominal-this.rpm)*(1-Math.exp(-dt/.085));
  const stride=this.rpm/60*angles*dt;
  const target=this.turnEnd===null?this.theta+stride:this.theta+lim(this.turnEnd-this.theta,-stride,stride);
  // Operator follows spindle angle. No mechanical coupling on the physical lathe.
  if(this.goalD!==null){
   const delta=Math.abs(target-this.theta)/angles*.025;
   if(!this.drive(Math.min(this.goalD,this.sd+delta)))return;
   if(Math.abs(this.sd-this.goalD)<1e-7)this.goalD=null
  }
  this.edgeSpeed=Math.sign(target-this.theta)*this.rpm*Math.PI/30;
  if(!this.sweepTo(target))return;
  if(this.turnEnd!==null&&Math.abs(this.turnEnd-this.theta)<1e-9){this.halt();this.load=0}
 }
 sweepTo(target){
  const {angles}=BENCH;
  const dir=Math.sign(target-this.theta);
  if(!dir)return true;
  const end=Math.ceil(target-1e-10);
  while(this.swept!==end){
   const l=this.swept+(dir<0?-1:0),sector=((angles/2-l)%angles+angles)%angles;
   const q=this.probe(this.x,this.d,sector);
   this.load=q.load;
   const why=this.reason(q);
   if(why){this.theta=lim(this.swept,Math.min(target,this.theta),Math.max(target,this.theta));return this.stall(why)}
   if(q.area)this.probe(this.x,this.d,sector,true);
   this.swept+=dir;this.seated++;
   if(this.parted){
    // Stop the hand drive at the sector that broke through, including
    // multi-turn and reverse drags. Keep both sockets in angular register.
    this.theta=this.parted.turns*angles;
    this.halt();this.load=this.edgeSpeed=0;return true
   }
  }
  this.theta=target;return true
 }
 degrees(axis){
  return axis==='crank'?this.turns*360:axis==='depth'?this.sd*144:this.sx*120
 }
 takeWheel(axis){
  if(axis==='crank'){
   if(this.spinning)this.halt();

   if(!this.crank())return false;
   this.byHand=true;return true
  }
  if(axis==='feed'){
   this.aim=null;this.jog=null;this.feed=0;
  }else this.goalD=null;
  return true
 }
 dropWheel(axis){
  if(axis==='crank'&&this.byHand){this.halt();this.load=0}
 }
 // Hand motion has no queued distance. Check every short sweep, including reversals.
 twist(axis,deg){
  if(!Number.isFinite(deg)||!deg)return false;
  if(axis==='crank'){
   if(!this.byHand)return false;
   const now=performance.now();this.edgeSpeed=deg*Math.PI/180*1000/Math.max(8,now-(this.lastMove??now-50));this.lastMove=now;
   return this.sweepTo(this.theta+deg*BENCH.angles/360)
  }
  if(axis==='feed'){
   if(!this.canMove(Math.sign(deg)))return false;
   this.clear();
   const end=this.sx+deg/120;
   while(Math.abs(end-this.sx)>1e-7)
    if(!this.driveFeed(cleanMm(this.sx+lim(end-this.sx,-.01,.01))))return false;
   return true
  }
  if(this.wantLock||this.clip<1)return this.reject('Release the depth collar before turning the dial.');
  this.goalD=null;this.resetting=false;
  return this.directDepth(cleanMm(this.sd+deg/144))
 }
 indexBy(axis,deg){
  if(!Number.isFinite(deg)||!deg)return this.reject('Enter a nonzero signed angle.');
  if(axis==='depth')return this.depth(deg/144);
  if(axis==='feed'){
   if(!this.canMove(Math.sign(deg)))return false;
   this.clear();this.feed=0;this.aim=null;this.speed=.18;this.jog=cleanMm(this.sx+deg/120);return true
  }
  if(!this.spinning&&!this.crank())return false;
  this.turnEnd=this.theta+deg*BENCH.angles/360;return true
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