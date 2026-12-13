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
 await click('openParts');await settled();await click('tabPrint');await settled();await snap('Gallery');
 const pos=await p.evaluate(()=>{
  const j=jobs[5],obj=j.objects.find(r=>r.n===101),pt=obj.mid.clone().add(j.origin);pt.x+=8;pt.z=obj.hi[2]+j.origin.z;pt.project(camera);return [(1+pt.x)*innerWidth/2,(1-pt.y)*innerHeight/2]
 });
 await p.mouse.click(...pos);await settled();
 await ok(()=>trays.index===5&&trays.selected===101&&!$('#trayRecipe').hidden);
 await click('trayDrag');await p.mouse.move(400,300);await p.mouse.down();await p.mouse.move(446,287,{steps:7});await p.mouse.up();await settled();
 await ok(()=>Math.abs(state.az)>.1);await click('trayDrag');
 await click('trayFit');await settled();await ok(()=>jobs.length===8&&!$('#planSwap')&&$('#traySelect').options.length===9);
 for(const i of [1,2]){
  await p.selectOption('#traySelect',''+i);await settled();
  await ok(()=>jobs[trays.index].objects.every(r=>{
   const b=new T.Box3();
   for(const m of r.meshes){
    const a=m.geometry.attributes.position;
    for(let n=0;n<a.count;n++)b.expandByPoint(v().fromBufferAttribute(a,n).applyMatrix4(m.matrix))
   }
   return b.min.distanceTo(r.box.min)<.002&&b.max.distanceTo(r.box.max)<.002
  }));
  await click('layerFirst');await p.locator('#layerBar').focus();await p.keyboard.press('ArrowUp');await until(()=>jobs[trays.index].beads?.mesh.visible);
  await ok(()=>layerIndex()===1);await p.keyboard.press('End');await settled();
  await ok(()=>layerIndex()===layerLimit())
 }
 await click('openParts');await settled();
 await ok(()=>!trays.open&&catalog.every(j=>!j.group.visible)&&!trays.amount);
 await p.setViewportSize({width:320,height:650});await click('openParts');await settled();await p.click('[data-number="125"]');await snap('NarrowPart');await fit();
 await click('detailBack');await p.click('[data-number="100"]');await click('partRecipe button');await settled();await ok(()=>jobs[trays.index].name==='12-Bench');
 await click('openParts');await settled();
 assert.deepEqual(errors,[]);console.log('PASS · 3D part pick, orbit, paired 3MF bounds, slider keyboard, plate exit, phone details and links')
}finally{await browser.close()}
})()
