const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true});
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message,e.stack.slice(0,230))});
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-450))});p.setDefaultTimeout(33000);
 await p.goto('file://'+path.resolve(__dirname,'../Workshop.html')+'#study');
 const wait=ms=>p.waitForTimeout(ms),until=fn=>p.waitForFunction(fn);
 const snap=async name=>{await p.mouse.move(1,1);await wait(1000);await p.screenshot({path:name+'.png'});console.log(name)};
 const click=s=>p.click('#'+s),ok=async fn=>assert(await p.evaluate(fn),fn.toString());
 const aim=async (id,d)=>{await click('tag-'+id);await p.fill('#deg-'+id,''+d);await click('turn-'+id);await wait(350)};
 const fit=async()=>{const failed=await p.evaluate(()=>{
  const els=document.querySelectorAll('#benchTop button,#explorer input,#explorer select,#itemDetail button,#nodes .tag,#say');
  return [...els].filter(e=>e.offsetWidth&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&e.getBoundingClientRect().width).filter(e=>{let q=e.getBoundingClientRect();return q.left< -1||q.right>innerWidth+1||q.top< -1||q.bottom>innerHeight+1}).map(e=>e.id)
 });assert.deepEqual(failed,[])};
 const settled=()=>until(()=>!drawQueued&&!flight&&!fxPose.busy);
 await p.waitForSelector('#loading',{state:'hidden'});await settled();
 await ok(()=>operating&&surfaceDesk.visible&&kit.filter(m=>[100,110].includes(m.userData.num)&&m.visible).length===4);
 await snap('Desk');await fit();
 await aim('depth',28.8);await click('tag-crank');await ok(()=>sim.jammed&&!sim.spinning);
 await snap('Blocked');
 await aim('depth',-43.2);await ok(()=>sim.jammed&&Math.abs(sim.d-.1)<1e-6);
 await snap('Play');
 await aim('depth',-72);await ok(()=>sim.d===-.21&&!sim.jammed&&sim.takeup===.49);
 await click('tag-crank');await until(()=>sim.turns>.15);await ok(()=>!sim.volume&&sim.spinning);
 await click('fixIssue');await ok(()=>!sim.spinning&&!sim.takeup&&sim.d===-.21);
 await aim('depth',33.84);await click('tag-crank');await until(()=>sim.volume>1);
 await click('openParts');await settled();await snap('Explode');await fit();
 const preserved=()=>[sim.volume,sim.turns,sim.x,sim.d,sim.key,sim.lock,shop.target];
 const record=await p.evaluate(preserved);
 await ok(()=>!sim.spinning&&atlas.open&&atlas.items.get(1).meshes.some(m=>m.visible)&&atlas.items.get(100).meshes.some(m=>m.visible)&&surfaceDesk.visible);
 await click('apart');await until(()=>atlas.items.get(125).sep===1);await settled();await ok(()=>atlas.items.get(125).sep===1);await snap('All');
 await p.selectOption('#assemblyGroup','drive');await settled();await ok(()=>atlas.section==="drive"&&atlas.items.get(13).sep===1);
 await p.fill('#findItem','counter');await p.click('[data-number="125"]');await snap('Crank');await fit();
 await click('framePiece');await settled();await snap('Weight');await click('soloPiece');await settled();
 await ok(()=>atlas.solo&&atlas.items.get(125).meshes.every(m=>m.visible)&&!kit.some(m=>m.visible&&m.userData.num!==125));
 await p.keyboard.press('Escape');await settled();await ok(()=>atlas.open&&!atlas.solo);
 await click('assembled');await settled();await ok(()=>[...atlas.items.values()].every(r=>!r.sep));
 await p.locator('#partSpread').focus();await p.keyboard.press('ArrowRight');await ok(()=>atlas.goal===.01);
 await p.keyboard.press('End');await settled();
 const xy=await p.evaluate(()=>{
  const pt=atlas.items.get(121).box.getCenter(v()).project(camera);
  return [(1+pt.x)*innerWidth/2,(1-pt.y)*innerHeight/2]
 });
 await p.mouse.click(...xy);await ok(()=>atlas.selected===121);
 await p.keyboard.press('Space');await ok(()=>!sim.spinning);
 await click('closeParts');await settled();
 assert.deepEqual(await p.evaluate(preserved),record);await ok(()=>!inspecting()&&surfaceDesk.visible&&!sim.spinning);
 await click('view');await p.click('#views [data-view=front]');await settled();await click('finish');await p.click('[data-mode="0"]');await ok(()=>printMode.value===0);
 await p.click('[data-mode="1"]');await p.click('[data-finish="1"]');await ok(()=>plateFinish.value===1);
 await p.locator('#lamp').focus();await p.keyboard.press('ArrowRight');await ok(()=>lightAngle.value!==0);await click('relight');await click('finish');
 await p.keyboard.press('r');await settled();
 for(const [width,height] of [[390,844],[740,390],[320,655]]){
  await p.setViewportSize({width,height});await wait(600);await snap('Bench'+width);await fit();
  await click('openParts');await settled();await p.click('[data-number="125"]');await snap('Inspect'+width);await fit();
  await click('openParts');await settled()
 }
 assert.deepEqual(errors,[]);console.log('PASS · desktop and mobile fit, inspection, isolation, 3D pick, retained cut, appearance, clear spin and recovery')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
