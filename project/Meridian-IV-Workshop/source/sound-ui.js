// Local, user-initiated audio only. The rest of the workshop runs without it.
let soundOn=true,soundFailed=false;
function mountSound(){
 const button=document.createElement('button');
 button.id='soundToggle';button.setAttribute('aria-label','Workshop sounds');
 button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="audible" d="M15.5 9a4.6 4.6 0 0 1 0 6M18 6a8.2 8.2 0 0 1 0 12"/><path class="muted" d="m16 10 5 5m0-5-5 5"/></svg>';
 $('#learn').before(button);
 try{soundOn=localStorage.getItem('meridian.sound')!=='off'}catch{}
 const sync=()=>{button.setAttribute('aria-pressed',soundOn);button.title=soundOn?'Mute workshop':'Enable workshop sound'};
 sync();
 const start=e=>{
  if(!soundOn||soundFailed||button.contains(e.target)||document.hidden||typeof workshopSound==='undefined')return;
  if(workshopSound.context?.state!=='running')workshopSound.unlock()
 };
 const options={capture:true,passive:true};
 for(const key of ['pointerdown','touchend','keydown','click'])document.addEventListener(key,start,options);
 document.addEventListener('visibilitychange',()=>{
  if(typeof workshopSound==='undefined'||!workshopSound.context)return;
  if(document.hidden)workshopSound.suspend();
  else if(soundOn&&!soundFailed){workshopSound.unlock();request()}
 });
 button.onclick=()=>{
  soundOn=!soundOn;sync();
  try{localStorage.setItem('meridian.sound',soundOn?'on':'off')}catch{}
  if(typeof workshopSound!=='undefined')workshopSound.setEnabled(soundOn);
  request()
 }
}
function soundStep(time){
 if(soundFailed||!soundOn||document.hidden||typeof workshopSound==='undefined')return;
 try{workshopSound.frame(time)}catch(e){
  soundFailed=true;console.warn('Workshop audio unavailable',e);workshopSound.suspend()
 }
}
