// Run from a scratch directory with Playwright. CHROME_BIN is optional.
// Two full traverses generate the actual pile before using the viewer controls.
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true});
 try{
  const p=await b.newPage({viewport:{width:1100,height:754}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-250))});
  const click=id=>p.click('#'+id,{timeout:10000});
  await p.goto(pathToFileURL(path.resolve(__dirname,'../Workshop.html')).href);
  await p.waitForSelector('#loading',{state:'hidden'});
  const dense=await p.evaluate(()=>{
   const run=n=>{for(let i=0;i<n*10;i++){sim.tick(.1);shavings.update(sim,.1)}};
   act(()=>{
    sim.gotoX(-27);run(6);sim.depth(.1);sim.crank();sim.depth(.1);run(6);
    for(const tx of [27,-27]){
     sim.gotoX(tx);run(305);
     if(sim.jammed||sim.x!==tx)throw Error(sim.message||'Traversal incomplete');
     sim.depth(.05);run(4)
    }
    sim.halt();run(2)
   });
   setView('follow');
   const grp=world.getObjectByName('Wax shavings');
   const stats=window.flightStats={max:0,mismatch:[],sampling:true};
   const sample=()=>{
    const q=shavings.state(),expected=q.falling+q.attached.length;
    const shown=grp.children.filter(m=>m.visible&&m.name==='Fresh curls')
      .reduce((n,m)=>n+m.geometry.drawRange.count/(28*36+24),0);
    stats.max=Math.max(stats.max,expected);
    if(shown!==expected)stats.mismatch.push({expected,shown});
    if(stats.sampling)requestAnimationFrame(sample)
   };
   sample();return shavings.state()
  });
  console.log(dense);assert(dense.slide+dense.base>256&&dense.recycled>0);
  await p.waitForTimeout(1800);await p.screenshot({path:'dense.jpg',quality:90});
  await click('openParts');await p.waitForFunction(()=>flightStats.max>256);
  await p.screenshot({path:'released.jpg',quality:90});
  await p.waitForFunction(()=>atlas.progress>.60&&shavings.state().falling===0,null,{timeout:45000});
  const result=await p.evaluate(()=>{
   flightStats.sampling=false;
   return {...flightStats,state:shavings.state()}
  });
  console.log(result);assert.deepEqual(result.mismatch,[]);assert(result.max>256);
  const q=result.state;
  assert(Math.abs(q.visibleVolume+q.lost+q.recycled-dense.consumed)<1e-6);
  await click('openParts');await p.waitForFunction(()=>!inspecting(),null,{timeout:45000});
  await click('tag-wax');await click('sweep');
  assert.equal(await p.evaluate(()=>shavings.state().visibleVolume),0);
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
