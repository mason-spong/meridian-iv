let operating=false,sim=new WaxBench(),machineSkin,projectID=0,targetProfile,scoreCard;
let latched=0,heldTimer,heldButton,clockRate=1,litParts=null,halfStep=false,setupChoice={},activeKey='',lastPlot='',lastScore=-1;
const projects=[
 ['First ring','Make a 0.10 mm ring at the center. Practice with key 55.'],
 ['Straight pass','Turn a 12 mm band from +6 to −6, 0.10 mm deep.'],
 ['Wax reel','Three passes to 0.30 mm, then four rings at ±10 and ±14 mm.'],
 ['Free turning','Try your own shapes. Read the actual carriage position and cut profile.']
];
const fmt=q=>(Math.abs(q)<.005?0:q).toFixed(2).replace('-','−');
const textAt=(selector,value)=>{const el=$(selector);if(el.textContent!==value)el.textContent=value};
function setGoal(id){
 projectID=id;scoreCard=null;lastPlot='';lastScore=-1;
 targetProfile=id===3?null:Float32Array.from({length:BENCH.n},(_,i)=>{
  const x=Math.abs(i*BENCH.dx-30);
  const dist=id===0?x:id===1?Math.max(x-6,0):Math.min(Math.max(x-6,0),Math.abs(x-10),Math.abs(x-14));
  return radiusCut(Math.abs(dist-.75)<1e-7?.75-1e-12:dist,id===2?.3:.1);
 });
 textAt('#taskName',projects[id][0]);
 for(const b of document.querySelectorAll('[data-goal]'))b.setAttribute('aria-pressed',String(+b.dataset.goal===id));
}
function benchActive(){return sim.spinning||!!sim.feed||sim.jog!==null}
function releaseHands(){
 clearTimeout(heldTimer);activeKey='';latched=0;
 if(heldButton)heldButton.classList.remove('active');
 heldButton=null;sim.release();
}
function stopHands(){releaseHands();sim.halt();sim.load=0;state.running=false}
function act(fn){
 if(!operating)return;
 const moving=benchActive();
 hideHint();fn();
 if(!moving||!benchActive())previous=performance.now();
 benchTick(0);request();
}
function toggleSpin(){act(()=>{if(sim.spinning)releaseHands();sim.crank()})}
function toggleFeed(dir){
 act(()=>{const on=latched===dir;releaseHands();if(!on&&sim.travel(dir,true))latched=dir});
}
function benchTick(dt){
 sim.tick(dt);
 if(!sim.feed&&latched)latched=0;
 state.running=sim.spinning;state.feed=sim.x;wheelPhase=sim.turns*tau;
 cut.push=sim.zero+sim.d;cut.stop=sim.zero+sim.sd;cut.loose=sim.lock?0:1.25;
 if(sim.volume!==lastScore){
  scoreCard=sim.score(targetProfile);lastScore=sim.volume;
 }
 refreshBench();
}
function changeMode(on){
 stopHands();hideHint();
 if(!on){operating=false;document.body.classList.remove('practice');running(false);selectCut(0,'end');setView('home')}
 else{
  running(false);leaveGuide();parts(false);state.explode=0;state.expanded=false;
  $('#explode').setAttribute('aria-pressed','false');$('#explode span').textContent='Explode';
  $('#views').hidden=$('#finishPanel').hidden=true;
  $('#finish').setAttribute('aria-expanded','false');$('#view').setAttribute('aria-expanded','false');
  showWax=true;$('#wax').setAttribute('aria-pressed','true');
  operating=true;document.body.classList.add('practice');
  setView('home');benchTick(0);
 }
 refreshLayout();request();
}
function inspectCut(name='follow'){
 const same=name==='follow'?state.follow:state.detail&&(name==='dial'?state.detail[0]===305:state.detail[1]===-122);
 setView(same?'home':name);refreshBench();
}
function benchHint(i){
 const n=parseInt(entries[i]?.part);
 if(n>=13&&n<=17)return sim.spinning?'Stop the crank':'Start the crank';
 if(n===41)return latched?'Stop feed':'Turn feed wheel left · Shift for right';
 if(n===62)return 'Advance depth · Shift to back out';
 if(n===64)return sim.lock?'Release the collar':'Lock the collar';
 if(n===22||n===23)return 'Load a new blank';
 if(n===99||n===61)return state.follow?'Return to bench':'Look along the edge';
 return '';
}
function benchPick(i,e){
 if(i<0)return;
 const n=parseInt(entries[i].part);
 if(n>=13&&n<=17)toggleSpin();
 if(n===41)toggleFeed(e.shiftKey?1:-1);
 if(n===62)act(()=>sim.depth((e.shiftKey?-1:1)*(halfStep?.05:.1)));
 if(n===64)act(()=>sim.collar());
 if(n===22||n===23)panel('setupPage');
 if(n===99||n===61)inspectCut();
}
function advice(){
 const s=sim;
 if(s.message)return (s.jammed?'Bound · ':'')+s.message;
 if(s.jog!==null||s.feed){
  const dir=s.feed||Math.sign(s.jog-s.sx);
  const remaining=dir>0?s.x+s.lash-s.sx:s.sx-s.x;
  if(remaining>.001)return 'Taking up feed play · '+fmt(remaining)+' mm left before the saddle moves.';
 }
 if(!s.spinning&&s.takeup>.0001)return 'Depth play · '+fmt(s.takeup)+' mm back to the inward flank. Use + or Withdraw.';
 if(s.aim!==null)return 'Aiming for '+fmt(s.aim)+' mm · Tap the scale to stop.';
 if(s.jog!==null&&s.d<0)return 'Moving clear · '+fmt(s.x)+' mm';
 if(scoreCard?.done)return s.spinning?'Cut complete. Stop the crank.':s.engaged?'Cut complete. Withdraw to inspect the wax.':'Cut complete · Choose your next practice cut.';
 if(s.spinning){
  if(s.d<0)return 'Turning clear. Stop to set depth.';
  if(s.d===0)return 'Touching the surface. Stop before taking a bite.';
  if(s.seated<BENCH.angles)return 'Making the first turn · Hold the carriage still.';
  if(s.feed)return (latched?'Click the feed wheel to stop':'Release to stop feeding')+' · '+(s.speed*60/Math.max(1,s.rpm)).toFixed(2)+' mm/rev';
  if(s.key||projectID===0)return 'Stop the crank to inspect this ring.';
  if(s.x<=-5.999&&s.x>=-6.001&&s.lastDir===-1)return 'Finish a turn here. Stop and withdraw before returning.';
  if((projectID===1||projectID===2)&&Math.abs(s.x-6)<.001)return 'Hold ← or tap −6 on the scale to aim your feed hand.';
  return 'Hold ← to feed left. Stop and withdraw before returning.';
 }
 if(s.d<0){
  if(!s.keyable&&Math.abs(s.sx-s.x)>.0001)return 'Wheel '+fmt(s.sx)+' mm · Saddle '+fmt(s.x)+' mm. Play changes the reading.';
  if(s.key&&projectID===1)return 'Key 55 holds the wheel. Remove it for a straight pass.';
  if(s.lock)return 'Release the collar to set depth.';
  if(projectID===0&&Math.abs(s.x)>.025)return 'Tap the center of the scale to return to zero.';
  if(projectID===0&&!s.key&&s.volume===0)return 'Tap the gold key at far right to hold the carriage.';
  if(halfStep)return 'Half steps · Each tap of + moves inward 0.05 mm.';
  if(projectID===1&&Math.abs(s.x-6)>.02)return 'Tap +6 on the scale to set the start of the pass.';
  if(projectID===2)return 'Band from +6 to −6, then rings at ±10 and ±14 mm. Work in light passes.';
  if(s.d<-.1001||s.d>-.0999)return 'Turn + toward the wax. Zero is the original surface.';
  return 'Tap + twice for a 0.10 mm bite. Set depth with the crank stopped.';
 }
 if(!s.lock&&s.d===0)return 'At the surface. Tap + once more for a 0.10 mm bite.';
 if(!s.lock)return 'Lock the front dial with the collar beside +.';
 if(s.seated>=BENCH.angles)return 'Withdraw to clear the tool, or release the lock for the next pass.';
 return 'Start the crank. The work turns toward you at the top.';
}
function plot(){
 const s=sim,c=$('#sectionPlot'),w=c.clientWidth,h=c.clientHeight;
 if(!w||!h)return;
 const key=[w,h,s.x,s.volume,projectID,s.aim].join('/');
 if(lastPlot===key)return;lastPlot=key;
 const dpr=Math.min(3,devicePixelRatio||1);
 c.width=w*dpr;c.height=h*dpr;
 const g=c.getContext('2d');g.scale(dpr,dpr);
 const X=x=>(x+28)/56*(w-10)+5,mag=14/Math.max(.35,s.peak);
 g.lineWidth=1;
 for(let i=-28;i<=28;i++){
  if((projectID===1||projectID===2)&&[6,10,14].some(n=>(n===6||projectID===2)&&Math.abs(Math.abs(i)-n)<1.3))continue;
  g.strokeStyle=i%5?'#303b453d':'#30466288';
  g.beginPath();g.moveTo(X(i),h);g.lineTo(X(i),h-(i%5?3:6));g.stroke();
 }
 function curve(d,color,width){
  g.beginPath();g.strokeStyle=color;g.lineWidth=width;
  for(let i=40;i<=1160;i++)g.lineTo(X(i*.05-30),7+d[i]*mag);
  g.stroke();
 }
 if(targetProfile)curve(targetProfile,'#bb8538',2.8);
 curve(s.mean,'#233c53',1.35);
 g.fillStyle='#9a4625';g.beginPath();g.moveTo(X(s.x)-4,0);g.lineTo(X(s.x)+4,0);g.lineTo(X(s.x),6);g.fill();
 g.fillRect(X(s.x)-.65,6,1.3,h-6);
 if(s.aim!==null){g.strokeStyle='#94572c';g.setLineDash([2,2]);g.beginPath();g.moveTo(X(s.aim),0);g.lineTo(X(s.aim),h);g.stroke();g.setLineDash([])}
 g.font='10px -apple-system,sans-serif';g.textAlign='center';
 if(projectID===1||projectID===2){
  for(const num of (projectID===1?[-6,6]:[-14,-10,-6,6,10,14])){
   g.fillStyle='#663d1e';g.fillText((num>0?'+':'')+num,X(num),h-1);
  }
 }
}
function refreshBench(){
 const s=sim;
 const label=s.spinning||s.aim!==null?'Stop':s.jammed?'Bound':'Crank';
 textAt('#spin b',label);
 $('#spin').className=s.jammed?'bound':s.spinning?'turn':'';
 $('#spin use').setAttribute('href',s.spinning||s.aim!==null?'#pause':'#play');
 $('#spin').setAttribute('aria-label',s.spinning?'Stop crank':s.aim!==null?'Stop travel':'Start crank');
 $('#spin').style.setProperty('--effort',Math.round(100*Math.min(s.load,1))+'%');
 textAt('#speed',s.spinning?Math.round(s.rpm)+' rpm':s.jammed?'Withdraw':'Stopped');
 textAt('#depth',fmt(s.d));textAt('#station',fmt(s.x));
 $('#collar').setAttribute('aria-pressed',String(s.lock));
 $('#pin').setAttribute('aria-pressed',String(s.key));
 $('#shackle').setAttribute('d','M8 10V7a4 4 0 0 1 8 0'+(s.lock?'v3':''));
 $('#focusCut').setAttribute('aria-pressed',String(state.follow||!!state.detail||state.zoom>1.04));
 textAt('#focusCut span',state.follow||state.detail||state.zoom>1.04?'Bench view':'Cut view');
 textAt('#instruction',advice());
 let next='';
 if(projectID===0&&!s.message&&!s.spinning&&s.volume===0)next=s.d<0&&!s.key?'pin':s.d<=0?'in':!s.lock?'collar':'spin';
 if($('#console').dataset.cue!==next)$('#console').dataset.cue=next;
 $('#coach').className=s.message?'warn':scoreCard?.done?'success':'';
 $('#fineStep').hidden=!(s.wax===WAXES[2]||s.jammed||halfStep);
 $('#fineStep').setAttribute('aria-pressed',String(halfStep));
 $('#recover').hidden=s.d<0&&!s.takeup&&!s.lock;
 const toolX=Math.round((s.x+30)/BENCH.dx);
 const cutØ=(2*(s.R-s.mean[toolX])).toFixed(2);
 const status=scoreCard?(scoreCard.over?'Past target':scoreCard.done?'Complete':Math.min(99,Math.floor(scoreCard.percent))+'%')+'  ·  ':'';
 const movement=s.feed? (s.feed<0?'Left':'Right')+' feed  ·  ':'';
 textAt('#progress',status+movement+'Ø'+cutØ+' avg  ·  '+s.volume.toFixed(1)+' mm³  ·  Measure ↗');
 $('#sectionPlot').title='Mean profile · vertical scale enlarged · '+s.turns.toFixed(1)+' turns · wheel '+fmt(s.sx)+' mm';
 plot();
}
function panel(id){
 stopHands();hideHint();sim.clear();act(()=>{});
 const d=$('#benchPanel');
 for(const el of d.querySelectorAll(':scope > div'))el.hidden=el.id!==id;
 if(id==='setupPage'){setupChoice={size:2*sim.R,wax:WAXES.indexOf(sim.wax),lash:sim.lash};swatches()}
 if(!d.open)d.showModal();d.scrollTop=0;
}
function swatches(){
 for(const k of ['size','wax','lash'])for(const b of document.querySelectorAll('[data-'+k+']'))b.setAttribute('aria-pressed',String(+b.dataset[k]===setupChoice[k]));
 $('#blankDemo').style.setProperty('--w',WAXES[setupChoice.wax].hex);
 $('#blankDemo').style.height=setupChoice.size*2.55+'px';
}
function setupBench(){
 machineSkin=turningMesh(pieces.find(m=>entries[m.userData.i].part==='99-Wax'));
 const dialog=$('#benchPanel');
 $('#toStudy').onclick=()=>changeMode(false);
 $('#toBench').onclick=()=>changeMode(true);
 $('#blank').onclick=$('#projectBlank').onclick=()=>panel('setupPage');
 $('#learn').onclick=()=>panel('helpPage');
 $('#project').onclick=()=>panel('projectsPage');
 $('#advice').onclick=()=>panel(scoreCard?.done?'projectsPage':'helpPage');
 $('#closePanel').onclick=()=>dialog.close();
 dialog.onclick=e=>{const r=dialog.getBoundingClientRect();if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()};
 for(const k of ['size','wax','lash'])for(const b of document.querySelectorAll('[data-'+k+']'))b.onclick=()=>{setupChoice[k]=+b.dataset[k];swatches()};
 function info(){
  textAt('#diameter','Ø'+2*sim.R);
  $('#sampleWax').style.setProperty('--w',sim.wax.hex);
  setGoal(projectID);
 }
 $('#loadBlank').onclick=()=>{
  const {size,wax,lash}=setupChoice;sim=new WaxBench(size,wax,lash);halfStep=wax===2;dialog.close();
  info();setView('home');act(()=>{});
 };
 projects.forEach(([title,copy],i)=>{
  const b=document.createElement('button');b.dataset.goal=i;
  b.innerHTML='<strong>'+title+'</strong><small>'+copy+'</small>';
  b.onclick=()=>{dialog.close();setGoal(i);act(()=>{})};$('#targets').append(b)
 });
 $('#clockRate').onclick=()=>{clockRate=clockRate===1?3:clockRate===3?6:1;textAt('#clockRate',clockRate+'×')};
 $('#fineStep').onclick=()=>act(()=>{halfStep=!halfStep});
 for(const [selector,ids] of Object.entries({'#spin':[13,15,16],'#infeed':[62],'#travel':[41],'#collar':[64],'#pin':[41]})){
  const el=$(selector);
  el.onpointerenter=()=>{litParts=ids;request()};
  el.onpointerleave=()=>{litParts=null;request()};
 }
 $('#focusCut').onclick=()=>{if(state.follow||state.detail||state.zoom>1.04){setView('home');refreshBench()}else inspectCut()};
 $('#depthRead').onclick=()=>inspectCut('slip');
 $('#xRead').onclick=()=>inspectCut('dial');
 $('#spin').onclick=toggleSpin;
 $('#recover').onclick=()=>act(()=>sim.withdraw());
 $('#pin').onclick=()=>act(()=>sim.toggleKey());
 $('#collar').onclick=()=>act(()=>sim.collar());
 $('#sectionPlot').onclick=e=>{
  const el=e.currentTarget,x=56*(e.clientX-el.getBoundingClientRect().left-5)/(el.clientWidth-10)-28;
  const targets=projectID===2?[0,6,-6,10,-10,14,-14]:[0,6,-6];
  act(()=>{if(sim.aim!==null){sim.jog=null;sim.aim=null;return}
    releaseHands();sim.gotoX(targets.find(m=>Math.abs(m-x)<(el.clientWidth<460?1.15:.65))??x)});
 };
 for(const button of document.querySelectorAll('[data-d],[data-x]')){
  const axis=button.hasAttribute('data-x'),dir=Number(button.dataset[axis?'x':'d']);
  const step=fast=>act(()=>axis?sim.travel(dir,false,fast):sim.depth((halfStep||fast?.05:.1)*dir));
  button.onpointerdown=e=>{
   if(e.button!==0)return;
   releaseHands();heldButton=button;button.classList.add('active');
   button.setPointerCapture(e.pointerId);
   if(axis){
    if(!sim.canMove(dir)){act(()=>{});return}
    sim.clear();
    heldTimer=setTimeout(()=>{if(heldButton===button)act(()=>sim.travel(dir,true,e.shiftKey))},180);
   }else{
    step(false);
    const repeat=()=>{if(heldButton!==button||sim.message||sim.d>=.1&&dir>0)return;step(false);heldTimer=setTimeout(repeat,105)};
    heldTimer=setTimeout(repeat,400);
   }
  };
  button.onpointerup=e=>{
   if(heldButton!==button)return;
   const tap=axis&&!sim.feed&&!sim.message;
   releaseHands();if(tap)step(e.shiftKey);else act(()=>{});
  };
  button.onlostpointercapture=button.onpointercancel=()=>{if(heldButton===button){releaseHands();act(()=>{})}};
  button.onclick=e=>{if(!e.detail)step(e.shiftKey)};
  button.oncontextmenu=e=>e.preventDefault();
 }
 window.addEventListener('keydown',e=>{
  if(!operating||dialog.open||e.metaKey||e.ctrlKey||e.altKey)return;
  const k=e.key.toLowerCase(),f={m:showGauge,l:()=>$('#collar').click(),k:()=>$('#pin').click(),w:()=>$('#recover').click(),
   ' ':toggleSpin,'?':()=>panel('helpPage'),c:()=>$('#focusCut').click(),r:()=>setView('home'),
   escape:()=>{stopHands();sim.clear();act(()=>{})},arrowup:()=>act(()=>sim.depth(halfStep||e.shiftKey?.05:.1)),arrowdown:()=>act(()=>sim.depth(halfStep||e.shiftKey?-.05:-.1))};
  if(k==='arrowleft'||k==='arrowright'){
   e.preventDefault();if(e.repeat)return;
   const b=$('[data-x="'+(k==='arrowleft'?'-1':'1')+'"]');
   releaseHands();activeKey=k;heldButton=b;b.classList.add('active');
   heldTimer=setTimeout(()=>act(()=>sim.travel(+b.dataset.x,true,e.shiftKey)),180);
  }else if(f[k]){e.preventDefault();if(!e.repeat)f[k]()}
 });
 window.addEventListener('keyup',e=>{
  if(!operating||activeKey!==e.key.toLowerCase())return;
  const dir=+heldButton.dataset.x,tap=!sim.feed&&!sim.jammed;
  releaseHands();act(()=>{if(tap)sim.travel(dir,false,e.shiftKey)});
 });
 const freeze=()=>{if(operating){stopHands();act(()=>{})}};
 window.addEventListener('blur',freeze);document.addEventListener('visibilitychange',()=>{if(document.hidden)freeze()});
 setupGauge();info();changeMode(location.hash!=='#study');
}
