const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
process.chdir(__dirname);
const src=path.resolve('../../project/Meridian-IV-Workshop/source');
const name='mount';
const live=fs.readFileSync(path.join(src,'sound.js'),'utf8');
const schedule=live
 .replace('const workshopSound=','const studioSound=')
 .replace('ctx=new Audio({latencyHint:\'interactive\'});','ctx=new OfflineAudioContext(2,48000*6,48000);')
 .replace("ctx.state==='running'&&!document.hidden","true")
 .replaceAll('ctx.currentTime','filmTime')
 .replace('src.start(0,','src.start(filmTime,').replaceAll('src.start()','src.start(filmTime)')
 .replace('if(!reaper)reaper=setTimeout(idle,1450);','')
 .replace('return {unlock,setEnabled','return {init,emit,unlock,setEnabled');
const html=fs.readFileSync('../out/Workshop.html','utf8');
if(!html.includes(live.trim()))throw new Error('Workshop sound mismatch');
const cam='(()=>{'+fs.readFileSync('../camera/lens.js','utf8');
const render=cam+`
let filmTime=0;
${schedule}
window.recordMovie=async()=>{
 await window.prepare(640,1);
 physics(120);transform();lensAt(shot(6));studioSound.init();
 const log=[],hz=120;
 for(let i=0;i<6*hz;i++){
  filmTime=i/hz;
  const f=i/5,at=(a,b,t=f)=>smooth((t-a)/(b-a));
  function travel(kind,a,b,dist,radius,power,pan,size){
   const velocity=hz*dist*(at(a,b)-at(a,b,f-.2))*Math.hypot(1,2*Math.PI*radius/10);
   if(velocity<=0)return;
   const rate=velocity/(velocity+240);
   studioSound.emit(kind,power*Math.sqrt(rate),rate,pan,size);
  }
  travel('slide',89,99,5,0,.08,-.25,.37);
  if(f===99)studioSound.emit('seat',.38,.32,-.33,.53);
  travel('thread',99,114,10,9.5,.39,.4,.68);
  if(f===114)studioSound.emit('wax',.32,.25,.34,.41);
  travel('thread',114,119,1.2,12,.33,.5,.43);
  if(f===119)studioSound.emit('seat',.24,.2,.5,.32);
  studioSound.frame(filmTime*1000);
 }
 window.take=await studioSound.context.startRendering();
 return log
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
  fs.writeFileSync('../out/mount.json',JSON.stringify(log));
  const fd=fs.openSync(name+'.f32','w');
  for(let i=0;i<6;i++){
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
  console.log(log.filter(a=>[6,310,460,620,719,720,750,930].includes(a[0])));
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,900));process.exitCode=1})
