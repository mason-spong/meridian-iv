const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true});
try{
 const p=await browser.newPage({viewport:{width:1210,height:780},hasTouch:true});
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
 const matrices=()=>p.evaluate(()=>[...atlas.items.values()].flatMap(r=>r.meshes.filter(m=>m.visible).flatMap(m=>m.matrix.toArray())));
 const start=await matrices();
 await click('openParts');await until(()=>atlas.progress>.12);await click('motionButton');await settled();
 const pause=await p.evaluate(()=>atlas.progress);
 await wait(230);await ok(()=>atlas.progress===atlas.goal&&atlas.goal>0&&atlas.goal<.95);
 assert.equal(await p.evaluate(()=>atlas.progress),pause);
 await click('motionButton');await until(()=>atlas.progress>0.35);await click('assembled');await settled();await ok(()=>!atlas.progress);
 assert.deepEqual(await matrices(),start);
 const seek=async n=>{await p.evaluate(n=>{const input=$('#partSpread');input.value=n;input.dispatchEvent(new Event('input'))},n);await settled()};
 await seek(13);const q=await matrices();await snap('Release');await seek(47);await snap('Lift');
 await seek(92);await seek(13);assert.deepEqual(await matrices(),q);
 await seek(100);await snap('Disassembled');
 await click('tabPrint');await settled();
 await p.evaluate(()=>{state.az=-.87;state.el=.39;state.zoom=.73;request()});await settled();await snap('Sweep');
 await click('trayFit');await settled();await snap('Gallery');
 await p.selectOption('#traySelect','2');await settled();await p.click('#trayList [data-id="41"]');await settled();await snap('Tall');
 await ok(()=>$('#trayRecipe').textContent.includes('wobble'));await click('openParts');await settled();
 assert.deepEqual(await matrices(),start);
 await ok(()=>!document.body.classList.contains('rebuilding')&&!inspecting());
 assert.deepEqual(errors,[]);console.log('PASS · reversible transforms, pause, scrub, interrupted motion, plate fade, direct return, part 41')
}finally{await browser.close()}
})()
