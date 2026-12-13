// The bench is laid out under the drawing. Never render a transient header,
// a second wordmark, or a splash with a different camera.
const debut=(()=>{
 const by=id=>document.getElementById(id),paper=by('loading'),folio=by('folio'),art=by('etching');
 const quiet=matchMedia('(prefers-reduced-motion: reduce)');
 let busy=true,started=false,fatal=false,shown=0,target=0,draw=0;
 function frame(){
  if(!busy)return;
  const y0=by('benchTop').getBoundingClientRect().bottom+10,y1=innerHeight-42;
  // Project the fixed corners of the assembled envelope onto the home lens.
  const az=.305,el=.355;
  const w=430*Math.cos(az)+186*Math.sin(az);
  const h=(430*Math.sin(az)+186*Math.cos(az))*Math.sin(el)+283*Math.cos(el);
  const fit=Math.min(innerWidth*(innerWidth<690?.88:.79)/w,Math.max(y1-y0,64)/h);
  folio.style.cssText='width:'+480*fit+'px;left:50%;top:'+(y0+y1)/2+'px';
 }
 function indicate(){
  draw=0;
  if(!busy||fatal)return;
  const d=target-shown;
  shown=quiet.matches||target===100?target:Math.min(target,shown+Math.ceil(d*.26));
  paper.style.setProperty('--progress',shown/100);
  by('meterValue').textContent=shown+'%';
  if(shown<target)draw=requestAnimationFrame(indicate)
 }
 function progress(n){
  if(fatal||n<=target)return;
  target=n;if(!draw)draw=requestAnimationFrame(indicate)
 }
 function fail(error){
  if(!busy||fatal)return;
  fatal=true;console.error(error);
  paper.classList.add('failed');
  by('retryBench').hidden=false;
  by('retryBench').firstElementChild.textContent=/webgl|context/i.test(String(error))?
   'The 3D view needs WebGL. Enable hardware acceleration or open Meridian in another browser.':
   'The workshop couldn’t finish loading. Try again in a current browser with the full file.';
  by('retryBench').lastElementChild.onclick=()=>location.reload();
  paper.setAttribute('role','alert');paper.removeAttribute('aria-label')
 }
 function block(e){if(busy&&!fatal&&!e.metaKey&&!e.ctrlKey&&(e.key.length===1||e.key.startsWith('Arrow')||e.key==='Enter'))e.stopImmediatePropagation()}
 function caught(e){if(e.error)fail(e.error)}
 window.addEventListener('error',caught);
 window.addEventListener('keydown',block,true);
 by('bench').inert=by('canvas').inert=true;
 frame();window.addEventListener('resize',frame);
 art.onload=()=>{folio.classList.add('inked');performance.mark('drawing-ready')};
 art.onerror=()=>{art.hidden=true};
 art.src=/*FOLIO*/;
 function coach(){
  const cue=by('arrival');
  try{if(localStorage.getItem('meridian.handled'))return}catch{}
  if(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0){
   by('zoomCue').textContent='Pinch to zoom';
   by('turnCue').firstChild.textContent='Tap '
  }
  let timer;
  const events=['pointerdown','wheel','keydown'];
  function dismiss(e){
   clearTimeout(timer);cue.classList.remove('shown');
   events.forEach(k=>window.removeEventListener(k,dismiss,true));
   if(e)try{localStorage.setItem('meridian.handled','1')}catch{}
  }
  events.forEach(k=>window.addEventListener(k,dismiss,{capture:true,passive:true}));
  cue.classList.add('shown');timer=setTimeout(dismiss,5600)
 }
 function reveal(renderer){
  if(started||fatal)return;
  started=true;performance.mark('first-submission');progress(96);
  // A submitted frame may still be compiling on the GPU. Poll without
  // blocking the compositor. A double paint covers non-WebGL2 contexts.
  const gl=renderer.getContext(),fence=gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(fence)gl.flush();
  const wait=()=>{
   if(fatal)return;
   if(gl.isContextLost())return fail(new Error('WebGL context lost'));
   if(fence&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)return requestAnimationFrame(wait);
   if(fence)gl.deleteSync(fence);
   requestAnimationFrame(unveil)
  };
  requestAnimationFrame(wait)
 }
 function unveil(){
  if(fatal)return;
  progress(100);performance.mark('bench-painted');
  const animate=!quiet.matches&&!!paper.animate;
  if(draw)cancelAnimationFrame(draw);indicate();
  document.body.classList.remove('opening');
  paper.style.pointerEvents='none';
  busy=false;
  by('bench').inert=by('canvas').inert=false;
  window.removeEventListener('error',caught);
  window.removeEventListener('keydown',block,true);
  window.removeEventListener('resize',frame);
  performance.mark('workshop-ready');
  const end=()=>{paper.hidden=true;performance.mark('drawing-retired')};
  if(!animate){end();coach();return}
  const opts={duration:410,easing:'cubic-bezier(.36,0,.23,1)',fill:'backwards'};
  const animations=[];
  for(const id of ['benchMenus','project','prototype','wires','nodes']){
   animations.push(by(id).animate([{opacity:0},{opacity:1}],{...opts,delay:id==='nodes'||id==='wires'?135:65,duration:265}))
  }
  const a=paper.animate([{opacity:1},{opacity:0}],{...opts,fill:'forwards'});
  // A first drag or tap should take effect immediately, even mid-dissolve.
  const events=['pointerdown','keydown','wheel','resize'];
  function finish(e){
   for(const k of events)window.removeEventListener(k,finish,true);
   if(paper.hidden)return;
   if(e){for(const anim of animations)anim.finish();a.finish()}
   end();if(!e)coach()
  }
  for(const k of events)window.addEventListener(k,finish,{capture:true,passive:true});
  a.onfinish=a.oncancel=()=>finish()
 }
 return {frame,fail,reveal,progress}
})();
