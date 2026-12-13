// Extract Meridian-IV-Web.zip into ./host, then run this test from scratch.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const file=pathToFileURL(path.resolve(__dirname,'../Workshop.html')).href;
const server=http.createServer((req,res)=>{
 const name=path.basename(req.url);
 const asset=path.join('host',name);
 if(!fs.existsSync(asset)||!fs.statSync(asset).isFile()){res.writeHead(404).end();return}
 const mime={'.html':'text/html','.webp':'image/webp','.js':'text/javascript'}[path.extname(name)];
 res.setHeader('Content-Type',mime||'application/octet-stream');
 res.setHeader('Content-Length',fs.statSync(asset).size);
 fs.createReadStream(asset).pipe(res)
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/folio/index.html';
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true});
 try{
 for(const [width,height,mode] of [[1280,800,'network'],[390,844,'phone'],[844,390,'landscape'],[1024,768,'quiet'],[320,568,'tiny'],[1440,900,'fast']]){
  const slow=mode==='network',quiet=mode==='quiet',touch=width<900;
  const p=await b.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:quiet?'reduce':'no-preference'});
  const errors=[],layers=[];
  p.on('pageerror',e=>{console.log(String(e).slice(-200));errors.push(e.message)});
  p.on('request',r=>{if(/\/layers-/.test(r.url()))layers.push(r.url())});
  await p.addInitScript(()=>{
   window.moved=[];window.cls=0;window.values=[];window.drift=[];
   new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput){window.cls+=e.value;window.moved.push([e.startTime,...e.sources.map(x=>[x.node?.id,x.node?.tagName,x.previousRect.x,x.previousRect.y,x.currentRect.x,x.currentRect.y])])}})).observe({type:'layout-shift',buffered:true});
   const watch=()=>{
    const el=document.querySelector('#loading');
    if(el&&!el.hidden){
     const art=document.getElementById('folio'),r=art.getBoundingClientRect();
     if(art.style.width)drift.push([r.x,r.y,r.width]);
     values.push(parseInt(document.querySelector('#meterValue').textContent))
    }
    if(!el?.hidden)requestAnimationFrame(watch)
   };requestAnimationFrame(watch)
  });
  if(slow){
   const dev=await p.context().newCDPSession(p);
   await dev.send('Network.enable');
   await dev.send('Network.emulateNetworkConditions',{offline:false,latency:70,downloadThroughput:2600000,uploadThroughput:1e6})
  }
  await p.goto(slow?url:file,{waitUntil:'commit'});
  await p.waitForSelector('#folio.inked',{state:'attached',timeout:10000});
  if(slow){
   await p.waitForFunction(()=>values.at(-1)>18);
   await p.screenshot({path:'network-start.png'});
   assert(await p.evaluate(()=>document.getElementById('bench').inert));
  }
  await p.waitForFunction(()=>performance.getEntriesByName('workshop-ready').length>0,null,{timeout:24000});
  if(mode==='fast'){
   await p.locator('#tag-crank').click({force:true});
   await p.waitForFunction(()=>sim.turns>.1,null,{timeout:3000});
   await p.click('#tag-crank');
  }
  await p.waitForSelector('#loading',{state:'hidden',timeout:5000});
  const data=await p.evaluate(()=>{
   const marks=Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,Math.round(e.startTime)]));
   const r=drift[0],expected=[prevLook.ox-240*scale,prevLook.oy-192*scale,480*scale];
   const error=Math.max(...drift.flatMap(a=>a.map((v,i)=>Math.abs(v-expected[i]))));
   return {art:marks['drawing-ready'],first:marks['first-submission'],active:marks['workshop-ready'],transition:marks['drawing-retired']-marks['workshop-ready'],cls,alignment:+error.toFixed(3),samples:drift.length,backwards:values.some((n,i)=>i>0&&n<values[i-1]),cue:document.querySelector('#arrival').innerText}
  });
  console.log(mode,JSON.stringify(data));
  assert(data.samples>0&&data.alignment<.1&&!data.backwards);
  if(data.cls)console.log(await p.evaluate(()=>JSON.stringify(moved)));
  assert(data.cls<.001);if(quiet)assert(data.transition<30);
  if(mode==='phone')assert.match(data.cue,/Pinch/);
  if(slow){
   assert.equal(layers.length,0);
   await p.click('#openParts');await p.click('#tabPrint');
   await p.waitForFunction(()=>trays.amount===1);
   assert.equal(layers.length,0);
   await p.selectOption('#traySelect','0');await p.click('#layerBack');
   await p.waitForFunction(()=>jobs[0].trace&&jobs[0].beads?.mesh.visible);
   assert.equal(layers.length,1);console.log('host · requested one plate on first layer step');
  }
  assert.deepEqual(errors,[]);await p.close()
 }
 const p=await b.newPage();
 await p.route('**/shape-*.bin',r=>r.abort());
 await p.goto(url);await p.waitForSelector('#retryBench button',{timeout:5000});
 await p.unroute('**/shape-*.bin');await p.click('#retryBench button');
 await p.waitForFunction(()=>performance.getEntriesByName('workshop-ready').length>0,null,{timeout:9000});
 console.log('passed · startup, registration, early input, reduced motion, hosted layers and retry')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
