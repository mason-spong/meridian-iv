// Usage: node tools/plate_budget.cjs "/path/to/extracted/Meridian IV.html"
// Check the geometry budget and exact top paths independent of GPU frame rate.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2,reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(process.argv[2]).href);
  await p.waitForSelector('#loading',{state:'hidden'});
  await p.click('#openParts');await p.click('#tabPrint');
  await p.waitForFunction(()=>trays.amount===1&&!flight&&!drawQueued);
  const report=await p.evaluate(()=>{
   let segments=0,visible=0,checks=0;
   for(const j of jobs){
    const t=j.tower;
    if(!t)continue;
    const [full,body,cap]=t.children;
    if(!t.visible||full.visible||!cap.visible)throw Error(j.name+' overview');
    const last=j.deposits.byteLength/12;
    segments+=last;visible+=body.count+cap.count;
    const steps=[...j.towerEnds,last];
    for(const count of [...steps,...steps.reverse()]){
     t.count=count;t.display(false);
     if(t.visible!==(count>0))throw Error(j.name+' empty');
     if(!count)continue;
     const first=count-cap.count;
     if(first<0||!cap.count||body.visible!==(body.count>0))throw Error(j.name+' prefix');
     // No buried geometry may protrude through the exposed layers.
     if(body.count){
      const a=body.instanceMatrix.array,i=(body.count-1)*16;
      const z=a[i+14]+a[i+10]/2;
      const surface=j.deposits.getUint16(first*12+8,true)*.01-j.layer;
      if(Math.abs(z-surface)>.005)throw Error(j.name+' seam '+count);
     }
     for(const key of ['instanceMatrix','instanceColor']){
      const src=full[key].array,dst=cap[key].array,n=cap[key].itemSize;
      for(let i=0;i<cap.count*n;i++)if(dst[i]!==src[first*n+i])throw Error(j.name+' cap '+count);
     }
     t.display(true);
     if(!full.visible||body.visible||cap.visible||full.count!==count)throw Error(j.name+' detail');
     checks++;
    }
    t.count=last;t.display(false)
   }
   return {segments,visible,checks}
  });
  console.log(report);
  assert(report.segments>0&&report.visible>0&&report.visible<report.segments/3);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
