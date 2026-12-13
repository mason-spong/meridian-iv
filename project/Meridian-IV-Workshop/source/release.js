// Reversible bench sequence. All distances are mm in the installed frame.
// A rotation is about the current *installed* line, before the offset.
// Each helical part backs out at its own lead until it clears its mate.
function releasePose(n,t,phase=0,reserved=0,desk=25,travel=0,collar=1.5625,depth=0,parked=false){
 const e=(a,b)=>ease((t-a)/(b-a));
 const rise=56*e(21,34),finish=e(84,100);
 let x=0,y=0,z=rise,axis=0,turn=0,pivot=[0,0,0];
 const spinX=(d,lead,cy=0,cz=100)=>{axis=1;turn=d/lead;pivot=[0,cy,cz]};
 const spinY=d=>{axis=2;turn=d/2.5;pivot=[146+travel,0,34]};
 const spinZ=(d,lead,cx,cy)=>{axis=3;turn=d/lead;pivot=[cx,cy,0]};
 const slideUp=53*e(46,56);
 const feedUp=54*e(68,78);
 const openHead=64*e(36,49),rack=113*e(68,83);
 const rear=102*e(65,80);
 const home=-(travel)*e(19,24);
 // The saddle is centered by turning the feed screw before withdrawing the
 // transverse fork. A released drive no longer follows the spindle angle.
 const center=[40,44,45,46,52,53,60,61,62,63,64,65,66,67,68,69,140].includes(n)?home:0;
 if(n>=100&&n<120){
  const side=n<110?-1:1,k=n%10;
  const drop=6*e(0,8),out=e(12,22),pull=(92-desk)*e(29,57);
  x=side*(20*e(22,34)+(k===1?48*e(57,67):0)+(k===3?38*e(30,40):0));
  y=-78*out;
  z=4.5*e(8,12)+(k===2||k===3?-drop:0);
  if(k===2){z-=pull;spinZ(-drop-Math.min(pull,79-desk),3,side<0?24:268,-57)}
  if(k===3)z+=11*e(23,30);
  if(k===4)z+=10*finish;
 }else if(n>=70&&n<88){
  const j=n%10,s=j%2?1:-1,l=j<4?-1:1;
  const a=[20,62,230,272][j>>1];
  if(n<80){
   z-=51*e(27,38);y=s*58*e(40,53);x=l*25*finish
  }else{
   const delay=(j%4===0||j%4===3)?0:2;
   const d=16*e(7+delay,20+delay);
   spinZ(d,4.56,a,34*s);
   z+=d+44*e(22,34);y=s*(60*e(22,37)+72*e(38,48));x=l*27*finish
  }
 }else if(n===99){
  x=5*e(5,10)-5*finish;z+=174*e(10,27)+53*e(63,74)-50*e(94,100);
 }else if(n===10||n===20){
  z+=openHead-34*finish;
  x=(n===10?-1:1)*((n===10?114:48)*e(48,60)+(n===10?-57:14)*finish);
  y=rear
 }else if(n===11||n===12){
  // The shaft exits towards the work, then passes above the casting.
  const arbor=24*e(24,37);
  z+=openHead+rack;
  x=(n===12?arbor:0)+14*e(49,64)-(n===12?78:106)*finish;
  if(n===12)spinX(arbor,8);
 }else if(n===21){
  x=10*e(1,10)-13*e(24,34)+32*finish;
  z+=openHead+rack
 }else if(n===22||n===23){
  const back=10*e(1,10)+32*e(35,49);
  const liftRing=1.2*e(0,1.5);
  x=back+(n===23?liftRing+26*e(48,64)-98*finish:113*e(49,65)-44*finish);
  spinX(n===22?back:back+liftRing-Math.min(58,113*e(49,65)-26*e(48,64)),10);
  z+=openHead+rack;
 }else if([13,14,17,120,121,125].includes(n)){
  const wheel=-57*e(34,48)-113*e(48,60)+113*finish;
  x=wheel-104*finish;z+=openHead+rack;
  if(n===14||n===17){
   const d=n===17?-20*e(8,20):-36*e(18,34);
   spinX(d,8);x=d-113*e(48,60)+113*finish+(n===17?-65*e(20,37):-28*e(34,48))-(n===17?138:122)*finish
  }
  if(n>=120){
   const s=n===125?-41:41,d=-13*e(0,11);
   x+=d-(n===120?98:n===125?28:15)*e(12,29);
   if(n!==121)spinX(d,5.2,s*Math.cos(phase),100+s*Math.sin(phase));
   // Once free, fan the grip and weight apart in the display, even when
   // the crank stopped with both projecting onto the hub in the camera.
   const a=phase+Math.atan2(Math.cos(phase),Math.sin(phase))*e(69,90);
   y+=s*(Math.cos(a)-Math.cos(phase));
   z+=s*(Math.sin(a)-Math.sin(phase))
  }
 }else if(n===55&&parked){z+=29*e(0,7)+112*e(17,33);y=112*e(7,17);x=111*finish}
 else if(n===55){x=70*e(0,9);y=-110*e(10,25);z+=72*e(10,25)}
 else if(n===41){
  const d=91*e(69,87);
  spinX(-home+Math.min(d,76),3,-58,34);
  x=102*e(53,68)+d-162*e(88,100);
  y=-32*e(85,91);z+=feedUp+16*finish
 }else if(n===42){
  x=-34*e(45,52);y=-39*e(51,63);z+=20*finish
 }else if(n===43||n===51){
  const cap=n===51;
  x=cap?-37*e(67,82):102*e(53,68)-52*finish;
  z+=(cap?158*e(39,61):0);
  y=cap?-9*e(52,67):-35*finish
 }else if(n>=47&&n<=50){
  const d=13*e(10,23);
  spinZ(d,2.4,n<49?83:204,n%2?-67:-47);
  z+=d+56*e(23,35);
  y=-154*e(35,48);x=(n<49?-1:1)*(40*e(47,60)+11*finish)
 }else if(n===54){
  y=-47*e(7,17)-47*e(28,42);x=63*e(43,56);z+=16*finish
 }else if(n===52){
  // Draw the gib past the rear key stand before turning out.
  x=72*e(40,53)-16*finish;y=66*e(53,64);z+=42*finish
 }else if(n===40||n===53||n===44||n===45||n===46){
  x=102*e(53,68)-102*e(89,100);
  z+=feedUp;
  if(n===53){x-=47*e(87,97);y=-27*e(95,100)}
  if(n===44)z+=42*e(62,75);
  if(n===45||n===46){x+=54*e(43,52)-105*e(53,68);z+=32*e(51,59);y+=(n===45?3:37)*finish}
 }else if(n===63){
  x=34*e(24,31);y=-74*e(31,44);z+=48*e(46,58)
 }else if(n===65){
  x=47*e(3,14);z+=89*e(15,31);y=-107*e(31,49)
 }else if(n===61){
  z+=50*e(16,27)+65*e(34,52);y=-182*e(28,43)
 }else if(n===140){
  x=-4*e(1,5)-11*e(6,10)-57*e(11,17);y=-125*e(17,32);z+=74*e(35,50)
 }else if(n===67){
  y=-37*e(2,13)-132*e(16,34);z+=124*e(14,30)
 }else if(n===66){
  y=-124*e(32,46)-146*e(88,97);x=71*e(97,100);z+=slideUp+40*e(97,100)
 }else if([60,62,64,68,69].includes(n)){
  y=-124*e(32,46);z+=slideUp;
  if(n===62){
   const back=-74*e(70,88);z-=40*e(88,92);
   y+=back;spinY(Math.max(-52,back))
  }
  if(n===68||n===69||n===64){
   const d=n===68?43*e(47,58):n===69?41*e(56,68):(55-depth-collar)*e(65,79);
   const drift=n===68?72*e(58,67):n===69?40*e(68,77):0;
   y+=d+drift;
   spinY(Math.min(d,n===68?7:n===69?14:32-depth-collar))
  }
 }
 return [x+center,y,z,axis,turn,...pivot]
}
// Rigid transfer of key 55. Its local datum is the inner face at the foot.
// A positive first rotation puts the handle above the pins, clear of the bed.
function keyRoute(t){
 const f=(a,b)=>ease((t-a)/(b-a));
 return [188+198*f(.32,.54)-80.6*f(.84,1),-58+85*(1-f(.55,.72))+70*(f(.16,.32)-f(.55,.72)),
         33+32*f(0,.16)-65*f(.72,.84),1-f(.39,.74)]
}

// Clear a cut before moving the work sideways. The preview turns the captured
// screw through its dead band, then carries 60, 61 and their fittings together.
// Scrubbing backward restores the exact operating pose without cutting again.
function clearForRelease(n,t,phase,reserved,desk,travel,thread,depth,parked,play,lash,tip){
 const backed=Math.max(0,tip+.10),locked=thread<0;
 const unlock=locked?ease(t/2):1;
 const collarPhase=thread+(1.5625-thread)*unlock;
 const gap=Math.max(0,collarPhase);
 const back=backed?(backed+lash-play)*ease((t-(locked?2:0))/(locked?3:5)):0;
 const slide=Math.max(0,back-(lash-play));
 const pose=releasePose(n,t,phase,reserved,desk,travel,gap,depth-slide,parked);
 if([60,61,64,65,66,67,140].includes(n))pose[1]-=slide;
 if(n===64)pose[1]+=gap-Math.max(0,thread);
 const spin=n===64?collarPhase-thread:[62,68,69].includes(n)?back:0;
 if(spin){
  pose[3]=2;pose[4]+=spin/2.5;pose[5]=146+travel;pose[6]=0;pose[7]=34
 }
 return pose
}
