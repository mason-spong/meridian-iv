// A single paused inspection of the installed workshop. The physical pose is
// rebuilt from the simulation first. Only illustration offsets change here.
const atlas={open:false,amount:0,progress:0,goal:0,section:'all',solo:false,selected:0,hover:0,items:new Map(),start:null};
const sections={drive:'Crank & spindle',tail:'Tailstock',depth:'Cutting slide',feed:'Carriage & feed',mount:'Bench clamps',bed:'Bed & fasteners',stock:'Wax'};
const partSection=n=>n===99?'stock':n>=100&&n<120?'mount':n===140||n>=60&&n<70?'depth':n>=40&&n<60?'feed':n>=20&&n<=23?'tail':n>=10&&n<18||n>=120?'drive':'bed';
const notes={
 1:['Bed','Both clamps seat in the bed pockets. The central dovetail guides the saddle.'],
 10:['Headstock','Supports the spindle in two journals and sets the axis of the work.'],
 11:['Spindle','Carries rotation from the handwheel to the drive center.'],
 13:['Handwheel','Turn clockwise from the left using the long grip. The short weight balances it.'],
 14:['Hub nut','Seats the handwheel on the spindle.'],
 20:['Tailstock','Aligns the free end of the wax with the spindle.'],
 21:['Live center','Supports the free end of the wax as it rotates.'],
 23:['Quill lock','Holds the quill setting.'],
 40:['Saddle','Read the straight right edge of the gold pointer against the bed. Each tick is 1 mm of carriage travel. The longest tick is zero.'],
 41:['Feed screw & wheel','The 228 mm shaft and handwheel print together, wheel down. One turn advances the carriage 3 mm after taking up play.'],
 42:['Left feed bearing','Supports the left end of the carriage screw.'],
 43:['Right feed bearing','Locates the feed wheel beside the thrust fork.'],
 44:['Cross way','Guides the cutting slide toward and away from the work.'],
 55:['Index key','Lift off the rear stand and fit to the aligned feed wheel for a ring cut. Lower the window over the raised tab to park.'],
 67:['Depth pointer','Read the dial here. A division is 0.10 mm of radial infeed.'],
 99:['Wax blank','The current workpiece retains its cut profile.'],
 120:['Crank pin','Fastens the free-turning barrel to the wheel.'],
 121:['Crank grip','Hold the long navy barrel between its gold bands. It turns freely around the pin.'],
 125:['Counterweight','The short compass knob balances the long grip. It stays fixed to the wheel. Hold part 121 to crank.'],
 140:['Lock selector','Slides between detents to restrain the released collar.']
};
function partInfo(n){
 if(notes[n])return notes[n];
 if(n>=100&&n<120)return [(n<110?'Left ':'Right ')+['clamp','shoe nut','clamp screw','pressure cup','socket cover'][n%10],
 ['The shoulder seats behind the lip. Lift before sliding the frame out.','Captures the screw under the desk.','Turns into the nut to bring the cup up against the desk.','Bears on the underside of the tabletop.','Fits the socket in place of a clamp.'][n%10]];
 if(n>=70&&n<88)return n<80?['Bed stud','Printed stud securing the stock to the bed.']:['Crown nut','Threads onto a bed stud to seat the stock.'];
 const e=entries.find(a=>parseInt(a.part)===n);
 return terms[e.part]||[displayName(e),descriptions[e.group]||''];
}
const partNo=i=>i===-1?0:i===-1001?1:i<0?-i:parseInt(entries[i]?.part)||0;
const inspecting=()=>atlas.open||atlas.returning||atlas.progress>0||atlas.amount>.0001;
const idLabel=n=>String(n).padStart(2,'0');
function assemblyCatalog(){
 for(const m of [...pieces,...extraPick]){
  const n=partNo(m.userData.i);
  if(!n||pieces.includes(m)&&[1,13,15,16,60].includes(n))continue;
  if(!atlas.items.has(n)){
   const [name,description]=partInfo(n);
   atlas.items.set(n,{n,name,description,section:partSection(n),meshes:[],box:new T.Box3(),sep:0})
  }
  if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
  atlas.items.get(n).meshes.push(m)
 }
}
function installed(n){
 if(n>=100&&n<120)return (n%10===4)===!!shop.covers;
 return n!==99||!sim.parted
}
function listAssembly(){
 const list=$('#itemList'),filter=$('#findItem').value.trim().toLowerCase();
 list.replaceChildren();
 for(const [section,label] of Object.entries(sections)){
  if(atlas.section!=='all'&&atlas.section!==section)continue;
  const items=[...atlas.items.values()].filter(r=>r.section===section&&installed(r.n)&&
    (idLabel(r.n)+' '+r.name+' '+label).toLowerCase().includes(filter)).sort((a,b)=>a.n-b.n);
  if(!items.length)continue;
  const hd=document.createElement('h4');hd.textContent=label;list.append(hd);
  for(const r of items){
   const b=document.createElement('button');b.dataset.number=r.n;
   b.innerHTML='<span>'+idLabel(r.n)+'</span>'+r.name;
   b.setAttribute('aria-pressed',String(atlas.selected===r.n));
   b.onmouseenter=()=>markPart(r.n);b.onmouseleave=()=>markPart(0);
   b.onclick=()=>choosePart(r.n);list.append(b)
  }
 }
 if(!list.children.length)list.textContent='No matching parts';
}
function markPart(n){
 if(atlas.hover===n)return;
 atlas.hover=n;request()
}
function choosePart(n,scroll=false){
 if(!installed(n)||!atlas.items.has(n))n=0;
 if(n&&atlas.section!=='all'&&atlas.items.get(n).section!==atlas.section){
  atlas.section='all';$('#assemblyGroup').value='all'
 }
 if(scroll)$('#findItem').value='';
 atlas.selected=n;atlas.hover=0;
 if(!n&&atlas.solo){atlas.solo=false;resetAssemblyCamera()}
 
 if(scroll)listAssembly();
 for(const b of $('#itemList').querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.dataset.number===n));
 $('#itemDetail').hidden=!n;
 if(n){
  const item=atlas.items.get(n);
  textAt('#itemTitle',idLabel(n)+'   '+item.name);
  textAt('#itemText',item.description);partSettings(n);
  if(scroll||innerWidth<710)$('#itemList [data-number="'+n+'"]')?.scrollIntoView({block:'nearest'});
 }
 updateInspector();
 if(atlas.centered)resetAssemblyCamera();
 request()
}
function updateInspector(){
 textAt('#soloPiece',atlas.solo?'Show all':'Isolate');
 textAt('#framePiece',atlas.centered?'Fit all':'Focus');
 $('#soloPiece').setAttribute('aria-pressed',atlas.solo);
 $('#framePiece').setAttribute('aria-pressed',!!atlas.centered);
}
function resetAssemblyCamera(){
 startFlight();clearPan();atlas.centered=false;updateInspector();request()
}
function setSpread(q,seek=false){
 const a=atlas;
 a.goal=lim(q,0,1);
 if((seek&&!trays.amount)||reduceMotion)a.progress=a.goal;
 paintSpread();request()
}
function paintSpread(){
 const a=atlas,t=a.progress,percent=Math.round(t*100);
 $('#partSpread').value=percent;
 textAt('#spreadValue',percent+'%');
 $('#partSpread').style.setProperty('--position',percent+'%');
 const label=a.goal!==t?'Pause':t===1?'Assemble':'Disassemble';
 const button=$('#motionButton');
 button.title=label;button.setAttribute('aria-label',label);
 textAt('#motionIcon',label==='Pause'?'Ⅱ':label==='Assemble'?'◀':'▶')
}
function inspectAssembly(on){
 if(grips.size||atlas.open===on)return;
 if(on&&(fixtureMoving()||sim.shifting||sim.resetting)){shop.pendingOpen=true;request();return}
 if(!on&&trays.open)toggleTrays(false);
 const a=atlas;
 if(on){
  stopHands();benchTick(0);setHot('');shop.open='';openNode('');
  if(!a.amount&&!a.progress&&!a.returning)a.start={az:state.az,el:state.el,home:state.home,detail:state.detail,follow:state.follow,zoom:state.zoom,panX:state.panX,panY:state.panY};
  a.open=true;a.section='all';a.solo=false;a.centered=false;a.hover=0;
  $('#assemblyGroup').value='all';$('#findItem').value='';
  startFlight('explode');clearPan();state.home=false;
  state.el=lim(state.el,.32,1.26);
  a.returning=false;a.planFrame=true;
  listAssembly();choosePart(0);setSpread(1);
 }else{
  a.open=false;a.solo=false;a.centered=false;a.hover=0;a.selected=0;
  a.returning=true;a.section='all';setSpread(0);
  startFlight(trays.amount?'tray':'explode');clearPan();
  if(a.progress<=.19&&!trays.amount)restoreBench()
 }
 $('#explorer').inert=!on;
 document.body.classList.toggle('exploring',on);
 document.body.classList.toggle('rebuilding',!on&&!reduceMotion);
 $('#openParts').setAttribute('aria-expanded',String(on));
 textAt('#openParts span',on?'Done':'Explode');
 $('#openParts').title=on?'Close parts · E':'Explode parts · E';
 $('#openParts').setAttribute('aria-label',on?'Close parts':'Explode parts');
 $('#views').hidden=$('#finishPanel').hidden=true;
 $('#view').setAttribute('aria-expanded','false');$('#finish').setAttribute('aria-expanded','false');
 refreshLayout();request()
}
// Time-based Hermite transitions. A changed goal begins at the exact
// displayed position, even when the previous move was interrupted.
function tweenTo(o,key,goal,dt,seconds,delay=0){
 const mem=key+'Motion';
 if(reduceMotion||o[key]===goal){o[mem]=null;return o[key]=goal}
 let a=o[mem];
 if(!a||a.goal!==goal)a=o[mem]={from:o[key],goal,elapsed:-delay,span:seconds};
 else a.elapsed+=Math.min(dt,.045);
 fxPose.busy=true;
 const t=ease(a.elapsed/a.span);
 return o[key]=t===1?goal:a.from+(goal-a.from)*t
}
function restoreBench(){
 startFlight('explode');Object.assign(state,atlas.start);atlas.returning=false
}
const shaftAxis=[null,axisX,v(0,1,0),axisZ];
function stepAssembly(dt){
 const a=atlas;
 advanceTrays(dt);
 if(!a.open&&!a.amount&&!a.returning&&!a.progress){document.body.classList.remove('rebuilding');return}
 const before=a.amount;
 // The slider is a playhead. Constant timeline speed preserves the easing
 // of each joint and permits mid-step reversals without changing paths.
 if(!trays.amount&&a.goal!==a.progress){
  const inc=reduceMotion?1:Math.min(dt,.05)/(trays.open?3.35:6.4);
  a.progress+=lim(a.goal-a.progress,-inc,inc);
  if(Math.abs(a.progress-a.goal)<1e-7)a.progress=a.goal;
  fxPose.busy=true;paintSpread()
 }
 if(a.returning&&!trays.amount&&a.progress<=.16)restoreBench();
 tweenTo(a,'amount',Number(a.open||a.returning),dt,a.open?.82:1.03);
 if(a.returning||(!a.open&&a.progress))fxPose.busy=true;
 if(!a.open&&!a.progress&&!a.amount)document.body.classList.remove('rebuilding');
 if(before!==a.amount)refreshLayout()
}
// The operator can orbit or zoom at any point. Fit the entire choreography
// in advance instead of chasing whichever moving part defines the silhouette.
// Keep short spans separate so the corners of a long diagonal trip don't
// leave a large empty border. Reuse the same bounds for either direction.
function inspectionPose(n,t){
 return clearForRelease(n,t,wheelPhase,0,fxPose.table,sim.x,sim.thread,fxPose.depth,!sim.key,sim.takeup,BENCH.depthLash,sim.d)
}
function planAssemblyFrame(){
 const tmp=new T.Box3(),start=new T.Box3(),rot=new T.Matrix4(),pivot=v(),delta=v();
 for(const item of atlas.items.values()){
  start.makeEmpty();
  for(const m of item.meshes){
   m.updateMatrix();
   start.union(tmp.copy(m.geometry.boundingBox).applyMatrix4(m.matrix))
  }
  item.track=v();
  item.shape=new T.Box3();
  item.sweep=Array.from({length:10},()=>new T.Box3());
  for(let i=0;i<=100;i++){
   const [dx,dy,dz,k,turn,px,py,pz]=inspectionPose(item.n,i);
   tmp.copy(start);
   if(turn){
    pivot.set(-px,-py,-pz);
    rot.makeRotationAxis(shaftAxis[k],turn*tau);
    tmp.translate(pivot).applyMatrix4(rot).translate(pivot.negate())
   }
   // Focus follows only the part's travel. A spinning hex head must not
   // drive the lens or send the focal point around an eccentric circle.
   item.shape.union(tmp);
   tmp.translate(delta.set(dx,dy,dz));
   item.sweep[Math.min(9,Math.floor(i/10))].union(tmp)
  }
 }
 atlas.planFrame=false
}
function poseAssembly(){
 const a=atlas,n=a.hover||a.selected;
 if(!a.amount&&!a.open&&!a.wasActive&&!a.progress)return;
 a.wasActive=!!a.amount;
 if(a.planFrame)planAssemblyFrame();
 for(const r of a.items.values()){
  const t=a.progress*100;
  r.sep=a.progress;
  const [dx,dy,dz,k,turn,px,py,pz]=inspectionPose(r.n,t);
  const delta=v(dx,dy,dz);
  if(r.n===140){
   // Deflect the free spring past its stop while leaving the guides.
   const g=ease((t-1)/4),h=ease((t-5)/1)*ease((11-t)/1);
   delta.x+=4*(1-fxPose.clip)*g;
   for(const m of r.meshes){
    const attr=m.geometry.attributes.position,base=m.userData.rest,off=delta.x+sim.x*ease((t-19)/5)-4*(1-fxPose.clip);
    if(!t||off< -16)continue;
    const lift=1.32*h+.9*Math.sin(g*Math.PI)*fxPose.clip;
    for(let i=0;i<attr.count;i++){
     const f=Math.max(0,(base[i*3]+off-145.6)/18.9);
     attr.setZ(i,base[i*3+2]+lift*(f>1?1+1.5*(f-1):f*f*(3-f)/2))
    }
    attr.needsUpdate=true;m.userData.dx=NaN
   }
  }
  r.track.copy(delta);
  r.box.makeEmpty();
  for(const m of r.meshes){
   if(a.solo&&a.selected!==r.n&&!trays.amount)m.visible=false;
   if(!m.visible)continue;
   if(turn)about(m,v(px,py,pz),shaftAxis[k],turn*tau);
   m.position.add(delta);m.updateMatrix();
   r.box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrix));
   m.material.emissive.setHex(n===r.n&&!a.solo&&!a.centered?0xb76717:0);m.material.emissiveIntensity=.44;
   for(const child of m.children)if(child.material?.emissive)child.material.emissive.copy(m.material.emissive)
  }
 }
}
function frameAssembly(x,y,target,w,h){
 const a=atlas;
 if(!a.amount)return [w,h];
 const focus=(a.centered||a.solo)&&a.items.get(a.selected);
 let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
 function include({min,max}){
  // Project each interval box onto both screen axes without allocations.
  const cx=(min.x+max.x)*.5,cy=(min.y+max.y)*.5,cz=(min.z+max.z)*.5;
  const ex=max.x-cx,ey=max.y-cy,ez=max.z-cz;
  const u=x.x*cx+x.y*cy+x.z*cz,vv=y.x*cx+y.y*cy+y.z*cz;
  const dx=Math.abs(x.x)*ex+Math.abs(x.y)*ey+Math.abs(x.z)*ez;
  const dy=Math.abs(y.x)*ex+Math.abs(y.y)*ey+Math.abs(y.z)*ez;
  l=Math.min(l,u-dx);r=Math.max(r,u+dx);b=Math.min(b,vv-dy);t=Math.max(t,vv+dy)
 }
 if(focus){
  include(focus.shape);
  focus.shape.getCenter(target).add(focus.track)
 }else{
  for(const item of a.items.values()){
   if(!installed(item.n)||a.section!=='all'&&item.section!==a.section)continue;
   for(const box of item.sweep)include(box)
  }
  if(!Number.isFinite(l))return [w,h];
  target.addScaledVector(x,(r+l)/2-target.dot(x)).addScaledVector(y,(t+b)/2-target.dot(y))
 }
 // glideFrame and glideLens already ease entry from the actual bench pose.
 const pad=focus?1.42:1.17;
 return [Math.max(42,(r-l)*pad),Math.max(42,(t-b)*pad)]
}
const stackedInspector=matchMedia("(max-width:489px), (max-width:709px) and (min-height:491px)");
function assemblyLayout(){
 const p=$('#explorer').getBoundingClientRect(),m=atlas.amount;
 if(stackedInspector.matches){
  layout.h-=m*(p.height-19);layout.y-=m*(p.height-19)/2;
 }else{
  const dx=m*(p.width+22-innerWidth*.04);
  layout.x-=dx*.5;layout.w+=(innerWidth*.93-layout.w)*m-dx
 }
}
function partLabel(){
 if(trays.open||trays.amount){$('#partLabel').hidden=true;return}
 const a=atlas,n=a.hover||a.selected,el=$('#partLabel'),r=a.items.get(n);
 el.hidden=!a.open||!r||r.box.isEmpty()||a.solo||a.centered;
 if(el.hidden)return;
 const pt=r.box.getCenter(v()).project(camera);
 const x=(pt.x+1)*innerWidth/2,y=(1-pt.y)*innerHeight/2;
 if(x<0||x>innerWidth||y<0||y>innerHeight){el.hidden=true;return}
 el.textContent=idLabel(n)+'  ·  '+r.name;
 const maxX=innerWidth-(stackedInspector.matches?0:$('#explorer').offsetWidth+32);
 el.style.left=lim(x,el.offsetWidth/2+8,maxX-el.offsetWidth/2-8)+'px';
 el.style.top=lim(y-43,85,innerHeight-48)+'px'
}
function mountInspector(){
 assemblyCatalog();mountTrays();$('#detailBack').onclick=()=>choosePart(0);
 const menus=$('#benchMenus'),op=$('#openParts');
 const views=$('#views'),finish=$('#finishPanel');
 for(const b of views.querySelectorAll('button'))if(!['home','follow','plate','dial','front','end','top','back','slip'].includes(b.dataset.view))b.remove();
 views.querySelector('[data-view=home]').textContent='Home';
 for(const id of ['view','finish']){
  const el=$('#'+id);menus.insertBefore(el.parentNode,$('#clockRate'));
  el.title=id==='view'?'Camera views':'Surface & lighting'
 }
 $('#view').innerHTML='<svg><use href="#iso"/></svg>';
 $('#finish').insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M12 5v14M9 6l-3 3m6-1-6 6m6-2-4 4m4 0-2 2"/></svg>');
 $('#finishNote').textContent='Plate grain is simulated on the first layer.';
 $('#pathNote').textContent='Sliced paths on original surfaces. Revised parts use modeled layers.';
 $('#inspect').hidden=true;$('#wax').hidden=true;
 $('#photo').textContent='Perspective';
 views.append($('#save'));$('#save').append(' Save image');
 const group=$('#assemblyGroup');
 for(const [i,label] of Object.entries(sections))group.add(new Option(label,i));
 group.onchange=()=>{
  atlas.section=group.value;atlas.solo=false;$('#findItem').value='';resetAssemblyCamera();choosePart(0);listAssembly()
 };
 $('#findItem').oninput=listAssembly;
 $('#partSpread').onpointerdown=()=>{atlas.sliding=true;setSpread(atlas.progress)};
 window.addEventListener('pointerup',()=>atlas.sliding=false);
 $('#partSpread').oninput=e=>setSpread(+e.target.value/100,true);
 $('#motionButton').onclick=()=>{
  const a=atlas;
  if(a.goal!==a.progress){a.resume=a.goal;setSpread(a.progress)}
  else {setSpread(a.progress===1?0:a.progress===0?1:a.resume??1);a.resume=undefined}
 };
 $('#assembled').onclick=()=>setSpread(0);$('#apart').onclick=()=>setSpread(1);
 $('#closeParts').onclick=()=>inspectAssembly(false);op.onclick=()=>inspectAssembly(!atlas.open);
 $('#framePiece').onclick=()=>{
  if(atlas.solo)atlas.solo=false;
  startFlight();clearPan();atlas.centered=!atlas.centered;updateInspector();request()
 };
 $('#soloPiece').onclick=()=>{
  startFlight();clearPan();atlas.centered=false;atlas.solo=!atlas.solo;atlas.hover=0;updateInspector();request()
 };
 $('#canvas').addEventListener('pointermove',e=>{
  if(!atlas.open||pointers.size||e.pointerType!=='mouse'||trays.amount!==Number(trays.open))return;
  if(trays.open){
   const id=pickTray(e.clientX,e.clientY);
   if(id!==trays.hover){trays.hover=id;request()}
   $('#canvas').style.cursor=id!==null?'pointer':'grab';return
  }
  const n=partNo(pick(e.clientX,e.clientY));markPart(n);
  $('#canvas').style.cursor=n?'pointer':'grab'
 });
 $('#canvas').addEventListener('pointerleave',()=>{trays.hover=null;markPart(0);request()});
 $('#canvas').addEventListener('dblclick',e=>{
  if(!atlas.open||trays.open)return;
  const n=partNo(pick(e.clientX,e.clientY));if(n){choosePart(n,true);$('#framePiece').click()}
 });
 window.addEventListener('keydown',e=>{
  if(!operating||$('#benchPanel').open||e.metaKey||e.ctrlKey||e.altKey)return;
  const k=e.key.toLowerCase();
  if(e.target.matches('input:not([type=range])')&&k!=='escape'){if(atlas.open)e.stopImmediatePropagation();return}
  if(k==='e'&&!grips.size){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)inspectAssembly(!atlas.open);return}
  if(!inspecting())return;
  if(k==='escape'&&(!$('#views').hidden||!$('#finishPanel').hidden)){
   for(const id of ['view','finish'])if($('#'+id).getAttribute('aria-expanded')==='true')$('#'+id).click();
   e.stopImmediatePropagation();return
  }
  e.stopImmediatePropagation();
  if(trays.open){
   boardKey(e,k);return
  }
  if(k==='escape'){if(atlas.solo||atlas.centered){atlas.solo=false;resetAssemblyCamera()}else inspectAssembly(false)}
  if(k==='r'){atlas.solo=false;resetAssemblyCamera();setView('home')}
 },true);
 for(const b of views.querySelectorAll('[data-view]')){
  b.addEventListener('click',()=>{
   if(atlas.open&&!trays.open){atlas.centered=false;atlas.solo=false;updateInspector()}
  },true)
 }
 $('#fixIssue').onclick=()=>{
  act(()=>{if(sim.spinning)stopHands();if($('#fixIssue').dataset.action==='seat')sim.seatDial();else sim.withdraw()});
  openNode('')
 };
}
function showStatus(){
 const s=sim,say=$('#say'),btn=$('#fixIssue');
 const play=s.takeup>.00001,clear=s.clearOfStock;
 const stuck=s.jammed||s.message.includes('buried')||s.message.includes('Withdraw to clear');
 const canSeat=play&&!s.shifting&&!s.resetting&&!s.jammed&&!s.lock&&!s.spinning&&!s.feed&&s.jog===null;
 const blocked=stuck||s.message.includes('edge is against')||s.message.includes('Lock at rest')||s.message.includes('End of cross');
 let msg=s.message|| (s.parted?'Wax parted · '+(s.d>=0?'Tool in groove':'Load new wax'):s.shifting?(s.wantLock?(s.takeup?'Seating dial':s.clip?'Releasing selector':'Tightening collar'):(s.clip?'Seating selector':'Backing off collar')):'');
 if(s.resetting)msg='Withdrawing…';
 else if(stuck&&s.jammed&&play)msg='Bound. '+s.playHint;
 else if(s.jammed&&!msg)msg='Crank bound. Withdraw the tool to release it.';
 else if(!msg&&(s.feed||s.jog!==null)&&!play){
  const dir=s.feed||Math.sign(s.jog-s.sx);
  const left=dir>0?s.x+s.lash-s.sx:s.sx-s.x;
  if(left>.0001)msg='Feed backlash · '+left.toFixed(3)+' mm before the carriage moves';
  else msg=$('#instruction').textContent
 }
 else if(s.goalD!==null&&!msg){
  msg=play?'Taking up '+s.takeup.toFixed(3)+' mm of play':'Depth '+fmt(s.d)+' → '+fmt(s.goalD)+' mm';
 }else if(play&&!msg){
  if(!clear)msg=s.playHint;
  else msg='Clear by '+(-s.d).toFixed(3)+' mm. '+(s.spinning?'Take up play to move inward.':'Ready to crank. Inward play '+s.takeup.toFixed(3)+' mm.');
 }else if(!msg&&(s.goalD!==null||s.feed||s.jog!==null||scoreCard?.done||scoreCard?.over))msg=$('#instruction').textContent;
 else if(!msg&&shop.hot==='weight')msg='Fixed counterweight · Turn with the longer grip.';
 else if(!msg&&shop.hot==='grip')msg=wheelFrame('crank').line?'Crank grip · Drag along the scale.':'Crank grip · Drag in a circle to turn.';
 const action=s.parted?(s.d>=0&&!s.resetting?'withdraw':''):blocked?'withdraw':canSeat?'seat':play&&s.spinning&&!s.shifting&&!s.resetting&&s.goalD===null?'seat':'';
 say.className=s.message||s.jammed?'warning':scoreCard?.done?'complete':'';
 textAt('#saytext',msg);
 btn.hidden=!action;btn.dataset.action=action;
 textAt('#fixIssue',action==='seat'?(s.spinning?'Stop & seat':'Seat dial'):'Withdraw');
 $('#recover').hidden=false;$('#recover').disabled=s.resetting||clear&&!play&&!s.lock&&!stuck&&!s.shifting;
 say.hidden=!msg||!!grips.size&&!s.message&&!s.jammed&&!play;
}
