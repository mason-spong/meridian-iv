// Run in a scratch directory containing the extracted Web ZIP under host/.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve('host');
const server=http.createServer((req,res)=>{
 const key=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const f=path.resolve(root,'.'+key);
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return}
 const type={'.js':'text/javascript','.html':'text/html; charset=utf-8','.webp':'image/webp','.jpg':'image/jpeg','.zip':'application/zip'}[path.extname(f)];
 res.setHeader('Content-Type',type||'application/octet-stream');fs.createReadStream(f).pipe(res)
});
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const local='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined});
 try{
 for(const [width,height] of [[1280,800],[390,844],[320,568],[844,390],[710,550]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',req=>{if(req.url().startsWith('http')&&!req.url().startsWith(local+'/'))errors.push('external')});
  await p.goto(local+'/index.html');await p.waitForSelector('#loading',{state:'hidden'});
  const bounds=await p.evaluate(()=>{
   const note=document.querySelector('#prototype').getBoundingClientRect();
   return ['#project','#signature .wordmark','#benchMenus'].map(s=>{
    const r=document.querySelector(s).getBoundingClientRect();
    return Math.max(0,Math.min(r.right,note.right)-Math.max(r.left,note.left))*Math.max(0,Math.min(r.bottom,note.bottom)-Math.max(r.top,note.top))
   })
  });
  console.log(width,'overlap',bounds);
  await p.screenshot({path:'first-'+width+'.jpg'});
  await p.click('#prototype');await p.waitForSelector('#prototypePage');
  assert.match(await p.innerText('#prototypePage'),/never been 3D printed/);
  const links=await p.locator('#workLinks a').evaluateAll(a=>a.map(x=>x.getAttribute('href')));
  assert.equal(links.length,4);
  for(const name of links)assert(fs.existsSync(path.join(root,name)));
  await p.waitForTimeout(360);await p.screenshot({path:'status-'+width+'.jpg'});
  await p.click('#closePanel');await p.click('#tag-crank');await p.waitForFunction(()=>sim.turns>.1);
  await p.click('#tag-crank');
  if(width===1280){
   await p.click('#openParts');await p.click('#tabPrint');await p.waitForFunction(()=>trays.amount===1);
   await p.selectOption('#traySelect','0');await p.click('#layerBack');
   await p.waitForFunction(()=>jobs[0].trace&&jobs[0].beads?.mesh.visible);
   console.log('passed plate step')
  }
  assert.deepEqual(errors,[]);await p.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
