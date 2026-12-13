// 12 subdivisions per 2.5-second bar. Empty immediately before the bass
// lands, first layer on the attack, and ease back into the existing tower shot.
function progressOnScore(t){
 const frame=Math.round((t-60)*24);
 if(frame<0)return 1;
 if(frame<60){
  const u=frame/58;
  return frame>=58?0:Math.max(1/1140,(1-u)*(1-.81*u)*(1-.16*u));
 }
 if(frame>=165)return 1;
 const u=(frame-60)/105;
 return 1/1140+(1-1/1140)*(u+u*(1-u)*(.44+.56*u));
}
// Keep the actual installed shafts and pitch. At 24 fps the old 6-sided
// crown could advance a whole face in one frame. Spread only its engaged
// stroke over a longer interval; retain its free-flight and lift exactly.
const originalPose=inspectionPose;
const riseFrames=t=>300*(.5-Math.sin(Math.asin(1-2*C(t/100))/3));
function crownLift(f,delay){
 const u=C((f-27-delay)/57),r=.1;
 return 16*(u<r?u*u/(2*r):u>1-r?1-r-(1-u)**2/(2*r):u-r/2)/(1-r)
}
inspectionPose=function(n,t){
 const pose=originalPose(n,t);
 if(n>=80&&n<=87&&t<=22){
  const shift=crownLift(riseFrames(t),[0,3].includes(n%4)?0:6);
  pose[2]+=shift-pose[4]*4.56;pose[4]=shift/4.56
 }
 return pose
};
// Leave the actual empty plates on the table before and after transfer.
// Only the sheet is visible. Avoid a second copy of any part.
const initialTrays=poseTrays;
poseTrays=function(){
 initialTrays();
 if(!trays.amount){
  for(const job of jobs){
   job.group.visible=true;job.group.position.copy(job.origin);
   for(const item of job.group.children)item.visible=item===job.sheet
  }
 }
};
const oldShot=shot;
shot=function(t){
 const tween=(a,b,A,B,blend=.5)=>{let u=C((t-a)/(b-a));u=mix(u,smooth(u),blend);return A.map((x,i)=>mix(x,B[i],u))};
 if(t>=42.5&&t<45)return tween(42.5,45,[41,-34,40,95,.18,.55,.028],[41,-51,104,157,-.21,.62,.02]);
 if(t>=62.5&&t<65)return tween(62.5,65,[-81,1455,14,218,-.47,.58,.023],[-81,1455,45,180,.12,.52,.024]);
 if(t>=65&&t<67.5){
  const u=(t-65)/2.5,s=smooth(u),h=jobs[2].cutaway.levels[jobs[2].cursor-1];
  return [376.0331+12*(1-s),1646.884,h-(.016+.161*u)*(197-112*s),197-112*s,.82-1.22*u,.48+.15*s,.024,0,290]
 }
 return oldShot(t)
}
const oldProgress=progressOnScore;
progressOnScore=function(t){
 if(t<62.5)return oldProgress(t);
 const x=C((t-62.5)*24/119);
 return (1+1139*x*(.243+.757*x))/1140
};

// Retain the final cut surface but withdraw the cutter for the exploded view.
iteration=959;
physics=function(i){
 if(i===960){
   sim=new WaxBench(26,0,.2,0);
   const q=window.cutSurface;
   sim.surface.set(q.surface,500*BENCH.angles);sim.mean.set(q.mean,500);sim.volume=q.volume;
   sim.d=-1.7;sim.sd=-2.19;sim.turns=q.turns;sim.lo=0;sim.hi=BENCH.n-1;advance(0)
 }
 const t=i/24;
 atlas.progress=atlas.goal=smooth((t-40)/12.5)*smooth((75-t)/5);atlas.open=atlas.progress>0;atlas.amount=+atlas.open;
 trays.amount=C((t-52.5)/7.5)*C((70-t)/2.5);trays.open=trays.amount>0;
 for(let j=0;j<3;j++)advance(1/72)
}
window.roll=frame=>{
 const i=frame+480;
 while(iteration<i)physics(++iteration);
 let t=i/24;
 let fraction=progressOnScore(t);
 for(let j of jobs)j.cursor=Math.min(j.cutaway.levels.length,Math.round(1140*fraction));
 trays.index=t<65?1:2;trays.all=!(t>=62.5&&t<67.5);transform();updateBreak(sim,0);lensAt(shot(t));
 const base=wheelPhase,prog=atlas.progress,amount=trays.amount;
 const speed=(t>=12.5&&t<17.5||t>=28.75&&t<32.5)?sim.rpm/60*tau/24:0;
 const motion=speed!==0||t>=40&&t<=75&&!(t>=59.4&&t<67.5);
 const samples=motion&&N>1?(speed?13:t>=68.25&&t<69.5||t>=73&&t<75?17:7):N;
 for(let k=0;k<samples;k++){
  if(motion&&k){
    const d=(k%2?-1:1)*Math.ceil(k/2)/(samples-1)*(t>=73&&t<75?.92:.37);
    wheelPhase=base+d*speed;
    let tt=t+([300,690,960,1020,1080,1140,1620].includes(i)?Math.max(d,0):d)/24;
    atlas.progress=smooth((tt-40)/12.5)*smooth((75-tt)/5);
    trays.amount=C((tt-52.5)/7.5)*C((70-tt)/2.5);
    transform();lensAt(shot(tt))
  }
  sampleFrame(k)
 }
 wheelPhase=base;atlas.progress=prog;trays.amount=amount;
 ctx.drawImage(renderer.domElement,0,0);type(t);
 return [output.toDataURL('image/jpeg',.982).split(',')[1],[sim.d,sim.spinning,!!sim.parted]];
}
