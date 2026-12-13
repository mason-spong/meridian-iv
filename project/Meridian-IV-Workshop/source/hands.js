// A front view follows the contact plane. In profile, roll the visible rim
// like a thumbwheel. Lock the gesture at contact, even beyond the canvas.
const grips=new Map();
let shavings;
function wheelForHit(i){
 const n=partNo(i),id=partName(i);
 if(sim.parted&&(id==='crank'||id==='feed'&&sim.d>=0))return '';
 return ![55,60,125].includes(n)&&['crank','feed','depth'].includes(id)?id:''
}
function wheelFrame(id){
 const depth=id==='depth',crank=id==='crank';
 const axis=depth?v(0,-1,0):v(crank?1:-1);
 const center=depth?v(146+sim.x,-173,34):crank?v(-10,0,100):v(305,-58,34);
 const sight=camera.isPerspectiveCamera?camera.position.clone().sub(center).normalize():v(0,0,1).applyQuaternion(camera.quaternion);
 const project=q=>{const p=q.clone().project(camera);return new T.Vector2((1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2)};
 const point=project(center),facing=axis.dot(sight);
 // Positive motion is axis × near-side radius. Its direction stays
 // continuous as the eye crosses from one face of a wheel to the other.
 const tangent=v().crossVectors(axis,sight).normalize();
 const unit=project(center.clone().add(tangent)).sub(point);
 const radius=crank?48:depth?19:24;
 const pxRadius=(unit.length()||scale)*radius;
 const line=Math.abs(facing)<.44;
 return {axis,center,point,project,line,tangent:unit.normalize(),pxRadius,facing}
}
function grabFrame(id,hit){
 const view=wheelFrame(id),{axis,center,project,line,tangent}=view;
 const hub=center.clone().addScaledVector(axis,hit.clone().sub(center).dot(axis));
 const plane=new T.Plane().setFromNormalAndCoplanarPoint(axis,hub);
 const {x:px,y:py}=project(hub);
 const rate=180/Math.PI/lim(view.pxRadius,38,210);
 function radial(x,y){
  if(Math.hypot(x-px,y-py)<5)return null;
  ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera);
  const pt=ray.ray.intersectPlane(plane,v());
  return pt?pt.sub(hub).normalize():null
 }
 function angle(x,y,u,w){
  if(line)return ((u-x)*tangent.x+(w-y)*tangent.y)*rate;
  // A chord through the hub has no meaningful winding. Reacquire
  // outside the center instead of applying a half-turn.
  const dx=u-x,dy=w-y,k=lim(((px-x)*dx+(py-y)*dy)/(dx*dx+dy*dy||1),0,1);
  if(Math.hypot(x+k*dx-px,y+k*dy-py)<5)return 0;
  const a=radial(x,y),b=radial(u,w);
  if(!a||!b)return 0;
  const delta=Math.atan2(axis.dot(v().crossVectors(a,b)),a.dot(b))*180/Math.PI;
  return Math.abs(delta)>125?0:delta
 }
 return {px,py,angle,view}
}
function mountHands(){
 const canvas=$('#canvas');
 for(const [id,deg,sense] of [['crank',360,'+ forward'],['depth',14.4,'+ inward'],['feed',-12,'+ right']]){
  const {panel}=shop.nodes[id];
  panel.insertAdjacentHTML('beforeend','<div class="rail degree"><label for="deg-'+id+'">'+sense+'</label><input type="number" step="any" id="deg-'+id+'" aria-label="'+id+' relative degrees" value="'+deg+'"><span>°</span><button id="turn-'+id+'">Turn</button></div>');
  const input=$('#deg-'+id),btn=$('#turn-'+id);
  input.onkeydown=e=>{if(e.key==='Escape'){input.blur();return}e.stopPropagation();if(e.key==='Enter'){e.preventDefault();btn.click();input.blur()}};
  btn.onclick=()=>act(()=>{
   if(grips.size||id==='feed'&&feedFitting())return sim.reject('Let the fitting seat and release the wheels first.');
   if(sim.indexBy(id,input.valueAsNumber))openNode('')
  })
 }
 const eat=e=>{e.stopImmediatePropagation();if(e.cancelable)e.preventDefault()};
 canvas.addEventListener('pointerdown',e=>{
  if(!operating||inspecting()||e.button!==0||pointers.size)return;
  // An uncommitted first touch on a wheel must still allow pinch and pan.
  if(e.pointerType==='touch'&&grips.size===1){
   const [key,first]=grips.entries().next().value;
   if(!first.moved&&first.touch){
    finish(first,key,false);pointers.set(key,{x:first.x,y:first.y});return
   }
  }
  const i=pick(e.clientX,e.clientY);
  const id=wheelForHit(i);
  if(!id||[...grips.values()].some(g=>g.id===id)){
   if(grips.size)eat(e);return
  }
  eat(e);cancelFlight();hideHint();canvas.setPointerCapture(e.pointerId);
  const hit=ray.intersectObjects(pieces.concat(extraPick).filter(m=>m.visible&&m.userData.i===i),false)[0];
  if(!hit)return;
  const frame=grabFrame(id,hit.point),x=e.clientX,y=e.clientY;
  const g={...frame,id,x,y,touch:e.pointerType==='touch',start:sim.degrees(id),moved:false,stopped:false};
  grips.set(e.pointerId,g);
  if((id==='crank'&&sim.spinning)||(id==='feed'&&(sim.feed||sim.jog!==null))){
   g.stopped=true;act(()=>{releaseHands();if(id==='crank'){sim.halt();sim.load=0}else sim.aim=sim.jog=null})
  }
  clearHover();setHot(id);canvas.style.cursor='grabbing';request()
 },true);
 function move(e){
  const g=grips.get(e.pointerId);if(!g)return;eat(e);
  const x=e.clientX,y=e.clientY;
  if(!g.moved){
   if(Math.hypot(x-g.x,y-g.y)<(e.pointerType==='touch'?5:2))return;
   g.moved=true;
   openNode('');
   if(g.id==='feed'&&feedFitting()){act(()=>sim.reject('Wait for the fitting to seat, then turn.'));return}
   g.active=sim.takeWheel(g.id);
   if(!g.active){act(()=>{});return}
   document.body.classList.add('inHand');
   const node=document.createElement('output');node.className='handReadout';
   node.style.left=lim(g.px,102,innerWidth-102)+'px';
   node.style.top=lim(g.py-(g.id==='crank'?128:88),Math.min(innerHeight/2,$('#benchTop').getBoundingClientRect().bottom+26),innerHeight-90)+'px';
   $('#bench').append(node);g.hud=node
  }
  if(!g.active)return;
  const a=g.angle(g.x,g.y,x,y);g.x=x;g.y=y;
  if(a)act(()=>{sim.twist(g.id,a*(e.shiftKey?.1:1))});
  const delta=sim.degrees(g.id)-g.start;
  const value=g.id==='crank'?Math.round(sim.load*100)+'% load':(g.id==='depth'?sim.d:sim.x).toFixed(3)+' mm';
  g.hud.textContent=(delta>0?'+':'')+delta.toFixed(1)+'°  ·  '+value;
  g.hud.classList.toggle('bound',!!sim.message);
  if(g.id==='depth'){fxPose.depth=sim.zero+sim.d;fxPose.dial=sim.zero+sim.sd}
 }
 canvas.addEventListener('pointermove',move,true);
 function finish(g,id,tap){
  grips.delete(id);g.hud?.remove();
  if(g.active)sim.dropWheel(g.id);
  if(tap&&!g.moved&&!g.stopped&&!grips.size)openNode(shop.open===g.id?'':g.id);
  if(!grips.size){document.body.classList.remove('inHand');setHot('');canvas.style.cursor='grab'}
  if(operating)act(()=>{})
 }
 for(const key of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(key,e=>{
  const g=grips.get(e.pointerId);if(!g)return;
  eat(e);if(key==='pointerup'&&g.moved)move(e);finish(g,e.pointerId,key==='pointerup');
  if(key==='pointerup')queueHover(e)
 },true);
 canvas.addEventListener('wheel',e=>{if(grips.size)eat(e)},{capture:true,passive:false});
 const cancel=()=>{for(const [id,g] of grips)finish(g,id,false)};
 window.addEventListener('blur',cancel);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
 window.addEventListener('keydown',e=>{if(e.key==='Escape')cancel();else if(grips.size&&!e.metaKey&&!e.ctrlKey){e.stopImmediatePropagation();e.preventDefault()}},true)
}
