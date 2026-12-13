// Assembly contact model. Distances in mm, time in ms. Pose deltas are
// measured relative to each mate, so carrying a subassembly, moving the
// camera or fanning loose pieces out into the gallery does not make noise.
const soundAssembly=(()=>{
 // [part, mate, useful overlap/stroke, effective thread radius, body scale].
 // Stroke and radius are nominal estimates from the mating features in
 // head, feed, cross, jaws and handles. Body scale voices the resonator,
 // not a measured mass. A zero radius is a plain guide or push fit.
 const joints=[
  [10,1,2,0,.94],[20,1,2,0,.86],[11,10,74,0,.79],[12,11,21,7.6,.39],
  [13,11,14,0,.82],[14,11,36,7.6,.38],[17,11,18,7.6,.31],
  [21,22,7,0,.27],[22,20,38,9.5,.68],[23,22,56,9.5,.39],
  [120,13,11.3,4.94,.29],[125,13,11.3,4.94,.4],[121,120,66,0,.43],
  [40,1,92,0,.83],[41,40,66,5.75,.72],[42,41,14,0,.44],[43,1,11,0,.51],
  [44,40,5,0,.62],[45,40,36,0,.19],[46,40,36,0,.19],[51,43,6,0,.4],
  [52,40,48,0,.27],[53,40,14,0,.26],[54,43,23,0,.27],[55,53,15,0,.21],
  [60,44,102,0,.67],[61,60,15,0,.15],[62,60,48,6.86,.53],
  [63,44,23,0,.2],[64,62,31,6.86,.31],[65,60,30,0,.15],[66,60,122,0,.2],
  [67,60,14,0,.14],[68,62,7,6.86,.17],[69,62,14,6.86,.19],[140,60,16,0,.23]
 ];
 for(let i=47;i<=50;i++)joints.push([i,1,12,2.28,.14]);
 for(let i=70;i<=77;i++)joints.push([i,1,29,0,.21],[i+10,i,16,4.33,.18]);
 for(const i of [100,110])joints.push([i,1,37,0,.86],[i+1,i,24,0,.34],
   [i+2,i+1,60,7.4,.66],[i+3,i+2,4,0,.24],[i+4,1,34,0,.33]);
 let previous=null,clock=0,lastHit=-Infinity;
 const state=joints.map(([part,mate,stroke,radius,size])=>({part,mate,stroke,radius,size,valid:false,hit:-Infinity}));
 const sum=()=>({power:0,peak:0,pan:0,size:0,speed:0});
 function add(s,amplitude,speed,pan,size){
  const energy=amplitude*amplitude;
  s.peak=Math.max(s.peak,energy);s.power+=energy;s.speed+=energy*speed;s.pan+=energy*pan;s.size+=energy*size
 }
 function send(emit,type,s,limit,trim=1){
  const p=s.power;
  if(p>.00005)emit(type,trim*limit*Math.tanh(Math.sqrt(p)/limit),s.speed/p,s.pan/p,s.size/p)
 }
 return function soundAssembly(time,emit){
  const t=atlas.progress,dt=(time-clock)*.001,step=t-previous;
  const inactive=(!atlas.open&&!t&&!atlas.amount)||trays.amount>0;
  // Never convert a seek, tab resume or an instant change of view to an impact.
  const reset=inactive||previous===null||dt<=0||dt>.18||Math.abs(step)>.027;
  clock=time;previous=inactive?null:t;
  if(inactive||(!reset&&!step))return;
  const slide=sum(),thread=sum(),seat=sum(),release=sum();
  for(const j of state){
   const {part,mate,stroke,radius,size}=j;
   const a=atlas.items.get(part),b=atlas.items.get(mate);
   if(!a?.track||!b?.track||!installed(part)||!installed(mate)||atlas.solo&&atlas.selected!==part&&atlas.selected!==mate){
    j.valid=false;continue
   }
   const x=a.track.x-b.track.x,y=a.track.y-b.track.y,z=a.track.z-b.track.z;
   // Read unwrapped helix turns rather than differing quaternions. The lead
   // screw can run through an entire revolution between phone frames.
   const turn=radius?inspectionPose(part,100*t)[4]-inspectionPose(mate,100*t)[4]:0;
   const dist=Math.hypot(x,y,z),old=j.dist,angle=turn-j.turn;
   const run=Math.hypot(x-j.x,y-j.y,z-j.z,angle*tau*radius);
   const skip=reset||!j.valid;
   j.valid=true;j.x=x;j.y=y;j.z=z;j.turn=turn;j.dist=dist;
   const reach=part===102||part===112?85-fxPose.table:stroke;
   if(skip||run<.0001||Math.min(old,dist)>=reach)continue;
   const body=a.box.isEmpty()?b:a;
   const pan=lim(body.box.getCenter(v()).project(camera).x*.7,-.78,.78);
   const overlap=ease((reach-Math.min(dist,old))/Math.min(12,reach*.47));
   const speed=run/Math.max(.006,dt);
   // For sliding friction, dissipated power scales with speed at a fixed
   // normal load. Compress speed and sum incoherent contacts by energy.
   const rate=speed/(speed+(radius?240:112));
   // Light runout repeats at the physical screw angle in both directions.
   // Suppress phase ripple before it aliases on slow display frames.
   const ripple=radius?.10*(1-ease((Math.abs(angle)-.12)/.29))*Math.sin(tau*(turn-angle*.5)+part):0;
   const force=(.17+.36*size)*overlap*(1+ripple);
   if(!radius||Math.abs(angle)>1e-7)
    add(radius?thread:slide,force*Math.sqrt(rate),rate,pan,size);
   // Only a shoulder coming on/off its seat gets a transient. There is
   // no stop at the opposite end of a withdrawal or at a camera keyframe.
   // 23 passes through the original thread phase on removal. 40 and
   // 41 traverse their zero while centering. None has a stop there.
   if(part===23||part===40||part===41||time-j.hit<160)continue;
   const seating=old>.32&&dist<=.32,breaking=old<.68&&dist>=.68;
   if(!seating&&!breaking)continue;
   j.hit=time;
   if(time-lastHit>72)
    add(seating?seat:release,(seating?.79:.44)*(.42+.58*size)*Math.sqrt(rate),rate,pan,size)
  }
  // Keep the dominant rub clear. Count equal-energy contributors so a
  // barely touching second surface cannot duck a full solo stroke.
  const layers=(slide.power+thread.power)/Math.max(1e-7,slide.peak,thread.peak);
  const dense=ease((layers-1)/3);
  send(emit,'thread',thread,.56,1-.34*dense);
  send(emit,'slide',slide,.52,1-.46*dense);
  if(seat.power+release.power>.00005){
   lastHit=time;
   if(seat.power>release.power)send(emit,'seat',seat,.66);
   else send(emit,'release',release,.39)
  }
 }
})();
