// Run from a scratch directory, passing the extracted Workshop.html or private test URL.
const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=process.env.WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME_BIN||undefined});
 try{
  const url=process.argv[2];
  const p=await browser.newPage({viewport:{width:394,height:697},isMobile:true,hasTouch:true,deviceScaleFactor:1.5,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(/^https?:/.test(url)?url:pathToFileURL(url).href);
  await p.waitForSelector('#loading',{state:'hidden'});
  const shot=name=>p.screenshot({path:name+'.png'});
  const tap=id=>p.tap('#'+id);
  for(const [width,height] of [[394,697],[320,568],[375,620],[430,810],[568,320],[844,390]]){
   await p.setViewportSize({width,height});
   for(const [control,id] of [['learn','helpPage'],['prototype','prototypePage'],['blank','setupPage'],['project','projectsPage'],['gaugeW','gaugePage']]){
    await p.evaluate(c=>document.getElementById(c).click(),control);
    await p.waitForSelector('#'+id,{timeout:4000});
    if(width===394||width===320)await shot('modal-'+control+'-'+width);
    const issues=await p.evaluate(id=>{
     const body=document.getElementById(id),dialog=document.getElementById('benchPanel');
     const close=document.getElementById('closePanel'),title=document.getElementById('panelTitle');
     const bad=[],box=el=>el.getBoundingClientRect();
     if(document.activeElement!==title||!title.textContent)bad.push('title focus');
     if(id==='helpPage')body.querySelectorAll('details').forEach(el=>el.open=true);
     for(const y of [0,body.scrollHeight]){
      body.scrollTop=y;
      const a=box(title),b=box(close),c=box(body),r=box(dialog);
      if(a.right>b.left||Math.max(a.bottom,b.bottom)>c.top+.5)bad.push('intersecting header');
      if(r.top<0||r.bottom>innerHeight+1||r.left<0||r.right>innerWidth+1)bad.push('outside');
      if(b.width<44||b.height<44||!close.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))bad.push('close inaccessible');
      for(const el of [dialog,body,...body.querySelectorAll('button,a,.options,.settingName')]){
       if(el.scrollWidth>el.clientWidth+2)bad.push((el.id||el.textContent.slice(0,18))+' overflow '+(el.scrollWidth-el.clientWidth))
      }
     }
     if(id==='helpPage')body.querySelectorAll('details').forEach(el=>el.open=false);
     return [...new Set(bad)]
    },id);
    if(issues.length)errors.push([width,height,id,issues]);
    await tap('closePanel');
   }
   console.log('Dialogs',width,height,errors.length);
  }
  await p.setViewportSize({width:394,height:697});
  await tap('openParts');await tap('tabPrint');
  await p.waitForFunction(()=>trays.amount===1&&!flight);
  for(const el of [.205,.09,1.22]){
   await p.evaluate(el=>{state.el=el;state.az=0;state.zoom=1.45;trays.offset.x=220;request()},el);
   await p.waitForFunction(()=>!drawQueued&&!flight);
   assert(await p.evaluate(()=>!world.visible&&surfaceDesk.visible&&surfaceDesk.parent===scene&&jobs.every(j=>j.group.visible)));
   if(el===.205)await shot('plates-low');
  }
  await tap('layerFirst');
  await p.waitForFunction(()=>jobs.every(j=>j.picks.every(m=>!m.visible))&&!world.visible);
  await tap('tabParts');await p.waitForFunction(()=>!trays.amount&&world.visible&&jobs.every(j=>!j.group.visible));
  await tap('closeParts');await p.waitForFunction(()=>!inspecting()&&world.visible);
  assert.deepEqual(errors,[]);
  console.log('PASS · 30 phone dialog checks, grazing angles, empty plates and restored assembly')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
