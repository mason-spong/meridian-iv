const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1300,height:820}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('file://'+path.resolve(process.argv[2]||'Lathe.html')+'#study');
 await page.waitForSelector('#loading',{state:'hidden'});
 const click=async sel=>page.click(sel);
 const result=await page.evaluate(()=>{
 const wax=pieces.find(m=>entries[m.userData.i].part==='99-Wax');
 const tool=pieces.find(m=>entries[m.userData.i].part==='61-Scraper');
 const feed=pieces.find(m=>entries[m.userData.i].part==='41-Longitudinal-feed');
 const stop=pieces.find(m=>entries[m.userData.i].part==='62-Depth-dial');
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 let last,frames=0,turns=0;
 for(let i=0;i<15;i++){
  selectCut(i,'one');let prev=0;
  for(const t of (i<3?[0,2,2.55,3,4.2,6,14,21,31,34.2,34.75,36,37]:[0,2.4,2.6,3.4,3.95,4.69,5,6])){
    cut.t=t;pose();transform();frames++;
    check(Math.abs(tool.position.z)<1e-8&&Math.abs(tool.position.x-state.feed)<1e-7&&Math.abs(tool.position.y-cut.push)<1e-7,'tool');
    check(Math.abs(stop.rotation.y+tau*cut.push/2.5)<1e-8 && Math.abs(feed.rotation.x+tau*state.feed/3)<1e-8,'axes');
    if(cut.turns>prev&&cut.t<=(i>=3?4.7:34.75))check(Math.abs(cut.loose)<1e-8&&Math.abs(cut.push-plan[i].depth)<1e-8,'crank before lock');
    check(cut.turns>=prev,'reversed');prev=cut.turns;
    if(i<3&&t>4.2&&t<=34.2)check(Math.abs(6-(cut.turns-2)*.2-state.feed)<1e-7,'feed');
    const attr=wax.geometry.attributes.position,N=wax.geometry.drawRange.count/6+CUT.angles;
    let row=new Float32Array(N),lowest=13;
    for(let j=0;j<N;j++){const r=Math.hypot(attr.getY(j),attr.getZ(j)-100);row[j]=r;
     if(last&&r>last[j]+.00002)throw Error('regrowth '+[i,t,j,r,last[j]]);
     lowest=Math.min(lowest,r);}
    if(i===0&&t===0)check(Math.abs(lowest-13)<.00002,'blank');
    last=row;
  }
  check(Math.abs(state.feed-plan[i].end)<1e-7 && cut.push<0,'withdrawal');
  turns+=cut.turns;
 }
 const attr=wax.geometry.attributes.position;
 for(let j=0;j<last.length;j+=CUT.angles){
   let x=attr.getX(j)-146;
   const d=Math.max(...plan.map(a=>radiusCut(Math.max(a.end-x,x-a.start,0),a.depth)));
   for(let k=0;k<CUT.angles;k++)check(Math.abs(last[j+k]-13+d)<.002,'profile '+[x,d,last[j+k]]);
 }
 check(turns===225,'turns');selectCut(0,'end');return {frames,turns,vertices:last.length}
 });
 console.log(result);
 await click('#view');await click('[data-view=assembly]');
 for(let i=0;i<12;i++){assert.equal(await page.evaluate(()=>lesson),i);await click('#forward')}
 assert.equal(await page.evaluate(()=>lesson),-1);assert.deepEqual(errors,[]);console.log('Guide passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
