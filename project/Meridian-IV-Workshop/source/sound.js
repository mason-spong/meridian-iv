// Meridian IV · dry contacts, compliant bodies and short reflections.
// Source/filter design informed by Agarwal et al. (DAFx 2021). Contacts and
// speeds come from the model. Body modes and radiation gains are ear-tuned
// estimates, not measured spectra of a particular print.
const workshopSound=(()=>{
 let ctx,output,bus,dust,wax,enabled=true,last=null,active=false,chipHit=null,tearHit=null;
 let seed=497341;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const unit=x=>Math.max(0,Math.min(1,x)),tau=2*Math.PI;
 const voices=new Map(),hits=new Map();
 const gain=(value=1)=>{const g=ctx.createGain();g.gain.value=value;return g};
 function panNode(x){
  if(!ctx.createStereoPanner)return gain();
  const p=ctx.createStereoPanner();p.pan.value=lim(x,-.82,.82);return p
 }
 function filter(type,hz,q){
  const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=hz;f.Q.value=q;return f
 }
 function material(){
  // A shared 3.463 s contact map of irregular, locally clustered
  // asperities. Scan at different rates, offsets and pressures. Remove DC.
  const b=ctx.createBuffer(1,Math.ceil(48000*3.463),48000);
  const x=b.getChannelData(0);
  let fine=0,coarse=0,grain=0,pulse=0,slip=0;
  for(let i=0;i<x.length;i++){
   const n=random()*2-1;
   fine+=.36*(n-fine);coarse+=.028*(fine-coarse);
   grain=grain*.997+(random()-.5)*.053;
   // Sparse, finite adhesion and slip events produce both roughness
   // and low-frequency excitation of the supports.
   if(random()<123/48000)slip=(random()-.5)*1.86;
   slip*=.946;pulse=.68*pulse+.32*slip;

   x[i]=Math.tanh(((fine-coarse)*.86+n*.059+pulse*1.9)*(.91+grain))
  }
  return b
 }
 // A wax ribbon bends continuously between breaks. Use a compliant
 // excitation independent of the hard, gritty print-on-print surface.
 function ribbon(){
  const b=ctx.createBuffer(1,Math.ceil(48000*4.783),48000);
  const a=b.getChannelData(0);
  let x=0,y=0,bias=0,pressure=0;
  for(let i=0;i<a.length;i++){
   x+=.18*(random()*2-1-x);y+=.19*(x-y);bias+=.026*(y-bias);
   pressure=.999*pressure+.017*(random()-.5);
   a[i]=Math.tanh(1.75*(y-bias)*(.89+pressure))
  }
  return b
 }
 function init(){
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return false;
  ctx=new Audio({latencyHint:'interactive'});
  output=gain(.72);output.connect(ctx.destination);
  bus=filter('highpass',84,.64);
  const limit=ctx.createDynamicsCompressor();
  limit.threshold.value=-15;limit.knee.value=8;limit.ratio.value=6;limit.attack.value=.003;limit.release.value=.12;
  const trim=gain(1.42);bus.connect(trim);trim.connect(limit);limit.connect(output);
  // Quiet, dark early reflections keep moving sources near the bench.
  const room=filter('lowpass',2900,.45);bus.connect(room);
  for(const [delay,level,pan] of [[.0078,.091,-.72],[.0137,.074,.66],[.0241,.042,-.24],[.038,.024,.38]]){
   const d=ctx.createDelay(.05);d.delayTime.value=delay;
   room.connect(d);d.connect(gain(level)).connect(panNode(pan)).connect(limit)
  }
  dust=material();wax=ribbon();return true
 }
 function unlock(){
  if(!enabled||document.hidden)return false;
  try{
   if(!ctx&&!init())return false;
   if(ctx.state!=='running')ctx.resume().catch(()=>{});
   return true
  }catch{return false}
 }
 // Reclaim looping sources and their filters after the acoustic tail.
 // Keep the shared material and unlocked context ready for the very
 // first stroke. Use one timer independently of the render loop.
 let reaper=0,lastUse=0;
 function dropVoices(){
  clearTimeout(reaper);reaper=0;
  for(const o of voices.values()){
   for(const src of o.sources){src.stop();src.disconnect()}
   o.pan.disconnect()
  }
  voices.clear()
 }
 function idle(){
  const remain=1450-(performance.now()-lastUse);
  if(remain>0)reaper=setTimeout(idle,remain+1);
  else dropVoices()
 }
 function quiet(){
  last=null;active=false;chipHit=tearHit=null;
  if(!ctx)return;
  for(const o of voices.values()){
   o.level.gain.cancelScheduledValues(ctx.currentTime);
   o.level.gain.setTargetAtTime(0,ctx.currentTime,.006)
  }
 }
 function setEnabled(on){
  enabled=!!on;
  if(!enabled)quiet();else unlock();
  if(output)output.gain.setTargetAtTime(enabled?.72:0,ctx.currentTime,.009)
 }
 function suspend(){
  quiet();
  dropVoices();
  if(ctx&&ctx.state==='running')ctx.suspend().catch(()=>{})
 }
 // A fixed formant for the body, a broader moving band for surface texture.
 // No powered gearbox: the handwheel directly drives the work.
 const profiles={
  shaft: [310,6.5,956,.28,.227],
  feed: [472,7.6,1360,.27,.157],
  dial: [595,8.4,1450,.23,.207],
  thread: [585,10.6,1510,.265,.191],
  slide: [285,4.7,910,.25,.17],
  contact: [469,3.7,1070,.25,.116],
  cut: [676,3.1,1325,.29,.182]
 };
 function voice(kind){
  const [base,q,air,blend,volume]=profiles[kind];
  const body=filter('bandpass',base,q),fibre=filter('bandpass',air,1.96);
  const level=gain(0),pan=panNode(0);
  const shell=filter('bandpass',kind==='shaft'?158:base*1.74,8.3);
  // The two shaft supports touch different patches of the print. Mix
  // their excitations at equal power before the shared resonances.
  const compliant=kind==='cut'||kind==='contact';
  const count=kind==='shaft'?2:1;
  const sources=Array.from({length:count},()=>{
   const src=ctx.createBufferSource();src.buffer=compliant?wax:dust;src.loop=true;
   const patch=count===1?src:src.connect(gain(Math.SQRT1_2));
   patch.connect(shell);patch.connect(body);patch.connect(fibre);
   src.start(0,random()*src.buffer.duration);
   return src
  });
  shell.connect(gain(kind==='cut'?.23:.62)).connect(level);
  body.connect(level);
  fibre.connect(gain(blend)).connect(level);
  // Preserve the upper partials of hard contacts. Suppress the broadband
  // tail of the bearing and the continuous wax, keeping chip hits separate.
  if(compliant||kind==='shaft'||kind==='dial')level.connect(filter('lowpass',compliant?1800:1950,.48)).connect(pan);
  else level.connect(pan);
  pan.connect(bus);
  const o={sources,level,pan,body,fibre,volume,base,air,used:false};
  voices.set(kind,o);return o
 }
 function rub(kind,power,speed,x,size=.5){
  if(!(power>.001))return;
  lastUse=performance.now();
  if(!reaper)reaper=setTimeout(idle,1450);
  const o=voices.get(kind)||voice(kind),t=ctx.currentTime;
  const g=o.level.gain;
  // A safety release on the audio clock also handles the last rendered
  // frame of a manual drag, an idle tab, and an interrupted transition.
  g.cancelScheduledValues(t);
  g.setTargetAtTime(o.volume*unit(power),t,.013);
  g.setTargetAtTime(0,t+.083,.032);
  o.used=true;
  // Vary the grain spacing gently so a steady crank does not replay
  // the same scratch every four seconds. Shaft ripple stays angle driven.
  const rate=.43+.86*unit(speed);
  for(let i=0;i<o.sources.length;i++){
   const spacing=o.sources.length===1?1:i?1.131:.869;
   const drift=.037*Math.sin(t*3.71+i)+.029*Math.sin(t*5.23-2*i);
   o.sources[i].playbackRate.setTargetAtTime(rate*(spacing+drift),t,.033)
  }
  o.fibre.frequency.setTargetAtTime(o.air*(.66+.74*unit(speed)),t,.028);
  o.body.frequency.setTargetAtTime(o.base*(1.27-.54*unit(size)),t,.03);
  if(o.pan.pan)o.pan.pan.setTargetAtTime(lim(x,-.82,.82),t,.04)
 }
 // A tapered impulse excites inharmonic modes. A larger body has a lower
 // fundamental and a slightly longer decay. The last partial dies first.
 function hit(kind,power,speed,x,size){
  if(!(power>.012))return;
  const t=ctx.currentTime,tiny=kind==='chip',release=kind==='release';
  if(t-(hits.get(kind)??-1)<(tiny?.021:.013))return;
  hits.set(kind,t);
  const mass=unit(size),hard=unit(speed);
  const freq=(tiny?1410:1050*Math.pow(.236,mass))*(.96+.08*random());
  // Modal envelope time 1/(2πfζ). Effective seated damping includes
  // the joint and desk, above bare PLA coupon damping.
  const decay=tiny?.0021:(.45+.54*mass)/(tau*freq*(release?.037:.027+.013*mass));
  const sr=ctx.sampleRate,buf=ctx.createBuffer(1,Math.ceil(sr*decay*6),sr),a=buf.getChannelData(0);
  const strength=(tiny?.014:release?.09:.105)*unit(power);
  let noise=0;
  for(let i=0;i<a.length;i++){
   const u=i/sr,d=u/decay,w=tau*u*freq;
   noise+=.53*(random()*2-1-noise);
   const body=Math.sin(w)*Math.exp(-d)+.61*Math.sin(w*1.73)*Math.exp(-1.42*d)+.39*Math.sin(w*3.16)*Math.exp(-2.24*d);
   const attack=noise*(.64+.82*hard)*Math.exp(-2.7*d);
   // Short, dry contact transient. Small keys have little low-mode sustain.
   const tick=(Math.sin(w*3.84)+.58*Math.sin(w*5.31))*Math.exp(-u/.00086);
   a[i]=strength*Math.min(1,u*6800)*(attack+body*(.27+.46*mass)+tick*(.42-.3*mass))
  }
  const src=ctx.createBufferSource();src.buffer=buf;
  // Soft wax and the journal seam build pressure over a wider patch
  // than a hard stop. Round the leading edge of these impulses.
  const soft=kind==='tear'||kind==='seam'||kind==='wax'||kind==='bind';
  const tap=soft?src.connect(filter('lowpass',kind==='tear'?1740:1390,.62)):src;
  tap.connect(panNode(x)).connect(bus);src.start()
 }
 function emit(kind,power,speed,x,size){
  if(!active)return;
  if(kind==='slide'||kind==='thread')rub(kind,power,speed,x,size);
  else hit(kind,power,speed,x,size)
 }
 function pan(x,y,z){return lim(v(x,y,z).project(camera).x*.66,-.78,.78)}
 function chip(x,y,z,speed,volume,stock=false){
  if(!active)return;
  const energy=volume*speed*speed;
  if(!chipHit||chipHit.energy<energy)chipHit={x,y,z,energy,stock}
 }
 // Several cuts can be committed between two rendered frames. Keep
 // the strongest ribbon release separate from impacts on the bed.
 function tear(x,y,z,volume,speed){
  if(!active||!speed)return;
  const work=volume*Math.min(2,Math.abs(speed)/60);
  if(!tearHit||tearHit.work<work)tearHit={x,y,z,work}
 }
 function state(time){
  const {dial,depth,clip,key,collar,exchange,blank,table}=fxPose;
  return {time,model:sim,turn:sim.turns,volume:sim.volume,sx:sim.sx,x:sim.x,
   dial,depth,clip,key,collar:sim.thread,exchange,blank,table,jam:sim.jammed,study:inspecting()||trays.open}
 }
 function bench(s,p){
  const dt=lim((s.time-p.time)/1000,.008,.1);
  const speed=k=>Math.abs(s[k]-p[k])/dt;
  const crank=speed('turn'),feed=speed('sx')/3,dial=speed('dial')/2.5;
  const centre=pan(146+s.x,-13,100),right=pan(297,-58,34),front=pan(146+s.x,-160,34);
  const wheel=pan(12,0,100);
  const curve=r=>Math.sqrt(r/(.52+r));
  const drag=sim.drag/(BENCH.arm*BENCH.handN);
  const load=unit((sim.load-drag)/Math.max(.05,1-drag));
  if(crank){
   // The print seam and slight eccentricity repeat with shaft angle.
   const a=tau*s.turn;
   const ripple=.76+.19*Math.cos(a-.4)+.5*Math.pow(.5+.5*Math.sin(a),12);
   // The printed seam passes each journal once per turn. A light,
   // speed-dependent impulse, no ratchet or fictitious gear mesh.
   if(Math.floor(s.turn-.25)!==Math.floor(p.turn-.25))
    hit('seam',curve(crank)*(.158+.061*load),.17,wheel,.57);
   rub('shaft',curve(crank)*ripple*(.57+.42*drag+.21*load),crank/(crank+1),wheel,.62);
   // Sliding at the tool can continue over a finished surface. Fresh
   // cutting consumes work k × removed volume, including partial sectors.
   const power=(s.volume-p.volume)*sim.wax.k/dt;
   const speedMM=tau*Math.max(1,sim.gap)*crank;
   if(power>0){
    const k=unit(sim.wax.k/6);
    // Eccentricity and an uneven curl modulate the shaving at the
    // workpiece angle. Taper the detail above the display Nyquist limit.
    const motion=1-ease((Math.abs(s.turn-p.turn)-.04)/.18);
    const curl=.88+motion*(.18*Math.cos(a+.8)+.085*Math.sin(2.6*a)+.05*Math.sin(4.2*a));
    rub('cut',curl*Math.sqrt(power/(power+11)),speedMM/(speedMM+68)*.78+k*.22,centre,.71-.34*k)
   }else if(!sim.parted&&sim.d>=0&&sim.d>=sim.peak-.0001){
    rub('contact',.47*curve(crank),speedMM/(speedMM+108),centre)
   }
  }
  // Screw motion starts immediately. The ways start rubbing only when
  // motion has crossed the backlash gap. A flank pickup gets one tap.
  const dx=speed('x'),dy=speed('depth');
  if(feed)rub('feed',curve(feed)*(.8+.13*Math.cos(s.sx*tau/3)),curve(feed),right,.58);
  // A small finger adjustment loads the screw flanks even at low
  // surface velocity. Cap fast turns without muting the slow approach.
  if(dial)rub('dial',Math.sqrt(dial/(.17+dial))*(.79+.09*Math.sin(s.dial*tau/2.5)),curve(dial),front,.41);
  if(dx+dy>0)rub('slide',.74*curve((dx+dy)/3),curve((dx+dy)/5),dx>dy?centre:front,dx>dy?.78:.48);
  if(dx&&Math.abs((s.sx-s.x)-(p.sx-p.x))>.001)hit('seat',.31*curve(feed),.33,centre,.44);
  if(dy&&Math.abs((s.dial-s.depth)-(p.dial-p.depth))>.001)hit('seat',.29*curve(dial),.43,front,.35);
  if(s.jam&&!p.jam)hit('bind',.63,.52,centre,.84);
  if(tearHit){
   const {work,x,y,z}=tearHit;
   hit('tear',.192*Math.sqrt(work/(work+.35)),.14,pan(x,y,z),.28+.19*work/(work+.55))
  }
  if(chipHit){
   const {energy,x,y,z,volume}=chipHit;
   if(stock)hit('wax',.70*Math.sqrt(energy/(energy+4e8)),.26,pan(x,y,z),.76);
   else hit('chip',Math.sqrt(energy/(energy+19000)),.62,pan(x,y,z),.1)
  }
  const collar=speed('collar'),table=speed('table');
  if(collar+table)rub('thread',.72*curve(collar+table*.22),curve(collar+table*.11),collar?front:0,collar?.38:.8);
  for(const [k,end,x,mass] of [['key',1,right,.18],['clip',0,front,.25],['exchange',0,0,.76],['blank',0,centre,.49]]){
   if(s[k]===p[k])continue;
   if(k==='blank'&&s[k]>p[k])continue;
   const travel=speed(k);
   rub('slide',.53*curve(travel),curve(travel),x,mass);
   if(Math.abs(p[k]-end)>.024&&Math.abs(s[k]-end)<=.024)hit('seat',.63,.62,x,mass);
   if(Math.abs(p[k]-end)<.024&&Math.abs(s[k]-end)>=.024)hit('release',.55,.44,x,mass)
  }
 }
 function frame(time){
  active=!!(enabled&&ctx&&ctx.state==='running'&&!document.hidden);
  const s=state(time);
  if(active&&last&&s.model===last.model&&!s.study&&!last.study)bench(s,last);
  chipHit=tearHit=null;last=s;
  if(typeof soundAssembly==='function')soundAssembly(time,emit);
  if(!active)return;
  for(const o of voices.values()){
   if(!o.used&&o.sounding){
    const t=ctx.currentTime;o.level.gain.cancelScheduledValues(t);
    o.level.gain.setTargetAtTime(0,t,.025)
   }
   o.sounding=o.used;o.used=false
  }
 }
 return {unlock,setEnabled,suspend,frame,chip,tear,get context(){return ctx},get output(){return output}}
})();
