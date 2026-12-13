// Stage the straight withdrawal, then roll smoothly into a lift.
// The carry continues outside the shot, over the stand, and descends
// onto the same two pins with zero endpoint velocity.
const normalKeyRoute=keyRoute;
let keyTime=null;
keyRoute=function(t){
 if(keyTime===null)return normalKeyRoute(t);
 const f=keyTime-300;
 const u=(a,b)=>smooth((f-a)/(b-a));
 const x=305.4+80.6*u(0,23)-198*u(32,45);
 const y=-58+155*u(26,36)-70*u(45,51);
 const z=105*u(8,32)-40*u(38,45)-32*u(51,57);
 return [x,y,z,u(27,42)]
};
// This take stays on one fitted Ø26 solid blank from touch-off into the unfinished center groove.
// 240 Hz workshop clock. The elapsed steps across an edit are simulated too.
let at=209,peak=0,resetSound=()=>{},soundTick=()=>{},plungeClock=0;
function check(ok,why){if(!ok)throw Error(why+' '+sim.message)}
function ticks(count){
 for(let k=0;k<count;k++){
  advance(1/240);
  peak=Math.max(peak,sim.load);
  if(sim.jammed||sim.parted||sim.message)throw Error('Stall '+sim.message);
 }
}
function traverse(x){check(sim.gotoX(x)&&sim.speed===.18,'feed')}
function setup(){
 sim=new WaxBench(26,0,.2,0);setGoal(4);
 check(sim.toggleKey(),'fit key');ticks(480);
 sim.crank();ticks(650)
}
function indexTool(){
 check(sim.sx===0&&sim.x===0,'centering');
 sim.crank();check(!sim.spinning,'stop');
 check(sim.toggleKey(),'center index');ticks(432);
 sim.collar();ticks(370);
 check(!sim.shifting&&!sim.lock,'unlock');
 check(sim.crank(),'restart');ticks(150);sim.depth(.2)
}
let shutter=false;
function drive(i){
 if(i===210)setup();
 if(i<240)sim.directDepth(-.1+.1*smooth((i-210)/28));
 if(i===240)sim.depth(.1);
 if(i===270){sim.crank();check(!sim.spinning,'hold');sim.collar()}
 if(i===300){check(sim.lock,'depth not seated');sim.toggleKey()}
 if(i===315){check(!fxPose.key,'key still in flight');sim.crank();ticks(150);traverse(-3);resetSound()}
 if(i===330){ticks(1830);resetSound()}
 if(i===370){check(sim.x===-3,'left end');traverse(3)}
 if(i===390){ticks(3696);resetSound()}
 if(i===406)check(sim.x===3,'right end');
 if(i===408)traverse(0);
 if(i===420){indexTool();resetSound()}
 // The visible rim reverses on the same musical subdivision. Its first
 // 0.20 mm takes up the unloaded flank. Only then may the carriage move.
 const cross=u=>Math.round(4001*(.4*u+.6*smooth(u)));
 const travel=f=>Math.round(4300*smooth(C((f-408)/12)));
 const n=i<240?12:i<270?43:i<300?11:i<315?28:
   i<330?80:i<360?19:i<365?[129,107,83,55,26][i-360]:
   i<370?55:i<375?[40,55,61,60,50][i-370]:
   i<390?cross((i-374)/15)-cross((i-375)/15):
   i<406?19:i<408?142+(i-406):i<420?travel(i+1)-travel(i):
   BENCH.hz/24;
 // The center cut is real time at 24 fps. Nothing is skipped to reach the goal.
 if(i>=420)plungeClock+=n;
 // Photograph moving geometry on the workshop clock. Every subexposure
 // advances the same stock. Keep sound events independent of sample count.
 const steps=Math.min(5,n);
 const expose=shutter&&N>1&&i>=390&&i<480;
 const count=expose?(i<408?31:15):0;
 const open=i<408?.41:.50;
 let j=0,k=0;
 for(let z=1;z<=n;z++){
  ticks(1);
  if(j<steps && z===Math.floor(n*(j+1)/steps))soundTick(i,j++*5/steps);
  while(k<count&&z>=Math.round(.5+n*(.5+open*((k+.5)/count-.5)))){
   transform();
   lensFor(Math.max(390,i+open*((k+.5)/count-.5)));
   sampleFrame(k++)
  }
 }
 check(k===count,'incomplete shutter')
}

function lensFor(i){
 const beat=(first,A,B,len=30)=>{
  const u=C((i-first)/len),k=.45*u+.55*smooth(u);
  lensAt(A.map((a,j)=>mix(a,B[j],k)))
 };
 if(i<240)lensAt(shot(17.5+(i-210)*55/(28*24)));
 else if(i<270)beat(240,[146,-11.4,101,36,.18,.94,.067],[146,-13.3,100,17,-.16,1.25,.08]);
 else if(i<300)beat(270,[146,-115,34,95,1.18,.17,.029],[146,-115,34,74,1.66,.34,.031]);
 else if(i<330)beat(300,[306,-58,32,146,1.98,.47,.025],[312,-58,33,109,1.36,.11,.03]);
 else if(i<360)beat(330,[143.7,-13,100,15,.08,1.24,.073],[143.2,-13,100,13,-.05,1.17,.07]);
 else if(i<390)beat(360,[314,-58,16,49,1.42,-.09,.028],[314,-58,21,77,1.57,.14,.023]);
 else {
  // Hold both shoulders inside the frame. No race back to the wide shot.
  const u=C((i-390)/90),ease=1-(1-u)**2;
  lensAt([146,-13,100.65-.43*ease,19-5.65*ease,.23-.12*ease,1.15+.07*ease,.06,0,155])
 }
}
let prevD;
function verifySurface(i){
 const D=sim.surface;
 if(i>=240){
  for(let j=0;j<D.length;j++){
   if(prevD&&prevD[j]>D[j])throw Error('regrowth at '+i+' '+j);
   if(window.filmPos && Math.abs(Math.hypot(filmPos.getY(j+144),filmPos.getZ(j+144)-100)+D[j]-13)>.00001)throw Error('mesh disagrees '+i+' '+j)
  }
  if(!prevD)prevD=D.slice();else prevD.set(D)
 }
}
function next(i){
 lensFor(i);
 drive(i);
 transform();verifySurface(i);
 updateBreak(sim,i>=450?.16/24:0);
 lensFor(i);
 return {i,x:sim.x,sx:sim.sx,d:sim.d,lock:sim.lock,key:sim.key,handle:fxPose.key,turns:sim.turns,mm3:sim.volume,peak,parted:!!sim.parted,spinning:sim.spinning,sd:sim.sd,plungeClock,strip:shavings.state().attached.map(q=>q.length),falls:shavings.state().falling}
}
window.roll=i=>{
 let info;
 while(at<i){shutter=at+1===i;info=next(++at)}
 const macro=i>=240&&i<270||i>=330&&i<360||i>=390&&i<480;
 const rim=i>=360&&i<390||i>=315&&i<330;
 const removing=i>=300&&i<330;
 if(i>=330&&i<=357){keyTime=i;transform();lensFor(i)}
 const count=shutter&&N>1&&i>=390&&i<480?0:N===1?1:removing?17:macro?11:rim?11:5;
 const feed=sim.sx;
 for(let j=0;j<count;j++){
  if(macro&&j){
   lensFor(i<420?i:Math.max(420,i+(j%2?-1:1)*Math.ceil(j/2)*.42/(count-1)));
   const z=present.children[0].material.uniforms.focal.value,m=camera.projectionMatrix.elements;
   const a=Math.ceil(j/2)*2.39996323,r=Math.sqrt(Math.ceil(j/2)*2/count)*(j%2?1:-1)*1.16*(i<420?1:1-.88*smooth((i-435)/36));
   const ax=r*Math.cos(a),ay=r*Math.sin(a);
   camera.translateX(ax);camera.translateY(ay);
   m[8]-=m[0]*ax/z;m[9]-=m[5]*ay/z;
   camera.updateMatrixWorld()
  }
  if(removing){
   const sub=(j%2?-1:1)*Math.ceil(j/2)*.52/Math.max(1,count-1);
   keyTime=i+sub;
   sim.sx=feed+Math.min(0,feed-lastFeed)*sub;
   if(i===315&&sub<0)sim.sx=feed;
   transform(); lensFor(Math.max(300,keyTime))
  }else if(rim&&j){
   const sub=(j%2?-1:1)*Math.ceil(j/2)*.42/(count-1);
   const delta=feed-lastFeed;
   sim.sx=feed+sub*delta;
   transform()
  }
  sampleFrame(j)
 }
 keyTime=null;
 if(rim||removing){sim.sx=feed;transform()}
 lastFeed=feed;
 ctx.drawImage(renderer.domElement,0,0);
 if(i<240)type(17.5+(i-210)*55/(28*24));
 if(i>=435)type((915+i-435)/24);
 return [output.toDataURL('image/jpeg',.982).split(',')[1],info]
}
let lastFeed=0;
