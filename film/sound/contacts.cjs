const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
process.chdir(__dirname);
const src=path.resolve('../../project/Meridian-IV-Workshop/source');
const name='shop';
const live=fs.readFileSync(path.join(src,'sound.js'),'utf8');
const schedule=live
 // A film tick can land within half a micron of contact. Detect the
 // actual take-up on the next step even with that little play remaining.
 .replace('Math.abs((s.sx-s.x)-(p.sx-p.x))>.001','Math.abs((s.sx-s.x)-(p.sx-p.x))>1e-7')
 .replace('hits.set(kind,t);', 'hits.set(kind,t);events.push([Math.round(t*48000),kind,power,x,sim.x,sim.sx]);')
 .replace("hit('seat',.31*curve(feed),.33,centre,.44)", "hit('seat',.65*curve(feed),.33,right*.5,.44)")
 .replace("o.volume*unit(power)", "o.volume*unit(power)*ride(kind,t)")
 .replace("const workshopSound=",`function ride(kind,t){
   const frame=t*24+210,zoom=smooth((frame-357)/6)*smooth((392-frame)/6);
   const gain={shaft:.40,cut:.52,contact:.51,slide:.88,feed:1.27}[kind]??1;
   return mix(1,gain,zoom)
 }
 const workshopSound=`)
 .replace('const workshopSound=','const studioSound=')
 .replace('ctx=new Audio({latencyHint:\'interactive\'});','ctx=new OfflineAudioContext(2,48000*12,48000);')
 .replace("ctx.state==='running'&&!document.hidden","true")
 .replaceAll('ctx.currentTime','filmTime')
 .replace('src.start(0,','src.start(filmTime,').replaceAll('src.start()','src.start(filmTime)')
 .replace('if(!reaper)reaper=setTimeout(idle,1450);','')
 .replace('return {unlock,setEnabled','return {init,emit,reset:()=>{last=null;chipHit=tearHit=null},unlock,setEnabled');
const html=fs.readFileSync('../out/Workshop.html','utf8');
if(!html.includes(live.trim()))throw new Error('Workshop sound mismatch');
const cam='(()=>{'+fs.readFileSync('../camera/lens.js','utf8');
const render=cam+`
const events=[];
${fs.readFileSync('../camera/cut.js','utf8')}
let filmTime=0;
${schedule}
window.recordMovie=async()=>{
 await window.prepare(640,1);
 const log=[];
 studioSound.init();
 workshopSound.chip=(...args)=>studioSound.chip(...args);
 workshopSound.tear=(...args)=>studioSound.tear?.(...args);
 resetSound=()=>studioSound.reset();
 soundTick=(i,j)=>{
  filmTime=(i-210+j/5)/24;
  studioSound.frame(filmTime*1000)
 };
 for(let i=210;i<480;i++)log.push(next(i));
 window.take=await studioSound.context.startRendering();
 return {log,events}
}
})()`;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN || undefined,args:process.platform==='darwin'?['--use-angle=metal']:[]});
 try{
  const page=await b.newPage({viewport:{width:960,height:540}});
  page.on('pageerror',e=>console.log(e.message.slice(0,160)));
  await page.goto(pathToFileURL(path.resolve('../out/Workshop.html')).href);await page.waitForSelector('#loading',{state:'hidden'});
  await page.evaluate(render);
  const log=await page.evaluate(()=>window.recordMovie());
  fs.writeFileSync('../out/events.json',JSON.stringify(log));
  const fd=fs.openSync(name+'.f32','w');
  for(let i=0;i<12;i++){
   const raw=await page.evaluate(i=>{
    const a=window.take,l=a.getChannelData(0),r=a.getChannelData(1),x=new Float32Array(96000);
    for(let j=0;j<48000;j++){x[2*j]=l[48000*i+j];x[2*j+1]=r[48000*i+j]}
    const bytes=new Uint8Array(x.buffer);let s='';
    for(let j=0;j<bytes.length;j+=8192)s+=String.fromCharCode(...bytes.subarray(j,j+8192));
    return btoa(s)
   },i);
   fs.writeSync(fd,Buffer.from(raw,'base64'));
  }
  fs.closeSync(fd);
  console.log(log.events.filter(a=>['release','seat','wax'].includes(a[1])));
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,900));process.exitCode=1})
