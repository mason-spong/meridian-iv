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
 await p.evaluate(()=>{state.zoom=2.1;state.panX=-202;state.panY=87;request()});await settled();await wait(450);
 const observe=()=>p.evaluate(()=>{window.traces=[];window.track=true;
 function watch(){
  const m=atlas.items.get(13).meshes[0],pt=m.geometry.boundingBox.getCenter(v()).applyMatrix4(m.matrixWorld).project(camera);
  traces.push([pt.x,pt.y,scale,atlas.items.get(13).sep,trays.amount]);
  if(track)requestAnimationFrame(watch)
 }watch()});
 async function measure(name){
  const rows=await p.evaluate(()=>{track=false;return traces});
  const jumps=rows.slice(1).map((r,i)=>Math.hypot(r[0]-rows[i][0],r[1]-rows[i][1]));
  console.log(name,'frames',rows.length,'peak NDC',Math.max(...jumps),'first moving',rows.find(r=>r[3]!==rows[0][3]));
  assert(rows.length>=14);assert(Math.max(...jumps)<.35)
 }
 await observe();await click('openParts');await settled();await measure('open');
 await click('tabPrint');await settled();await snap('Gallery');
 await p.evaluate(()=>{state.az=-.87;state.el=.39;state.zoom=.73;request()});await settled();await snap('Sweep');
 await click('trayFit');await settled();
 await ok(()=>jobs[7].partial&&jobs[7].objects.map(o=>o.n).join(',')==='55,90'&&!jobs.some(j=>/^(11|14)-/.test(j.name))&&$('#trayInfo').textContent.includes('55 h 55 min'));
 await ok(()=>trays.all&&jobs.length===8&&jobs.every(j=>j.group.visible));
 const old=await p.evaluate(()=>trays.offset.toArray());
 await p.mouse.move(350,380);await p.mouse.down();await p.mouse.move(480,430,{steps:6});await p.mouse.up();await settled();
 assert.notDeepEqual(await p.evaluate(()=>trays.offset.toArray()),old);
 await p.mouse.wheel(0,-240);await settled();await ok(()=>state.zoom>1);
 await click('trayFit');await settled();
 await p.click('#plateTags button:nth-child(3)');await settled();await ok(()=>trays.index===2&&!trays.all);await snap('Plates');
 await ok(()=>trays.open&&jobs[trays.index].tower.visible);
 await click('trayTop');await settled();await snap('Top');
 await click('trayTower');await ok(()=>!trays.towers);await click('trayTower');
 await p.click('#trayList [data-id="13"]');await settled();await snap('Rim');await ok(()=>$('#trayRecipe').textContent.includes('PLA Matte')&&$('#trayRecipe').textContent.includes('0.4 mm'));
 await click('layerFirst');await settled();await ok(()=>layerIndex()===0&&!jobs[2].tower.visible);
 await click('playLayers');await until(()=>layerIndex()>4);await click('playLayers');await settled();
 await ok(()=>!trays.play&&jobs[2].beads.mesh.visible);
 await click('layerLast');await settled();
 await click('trayFit');await settled();
 for(const i of [7,5,6,0,1,3,4,2]){
  await p.selectOption('#traySelect',''+i);await settled();
  const info=await p.evaluate(()=>{
   const j=jobs[trays.index],errors=[];
   for(const row of j.objects){
    const b=new T.Box3();
    for(const m of row.meshes){
     const pos=m.geometry.attributes.position;
     for(let i=0;i<pos.count;i++)b.expandByPoint(v().fromBufferAttribute(pos,i).applyMatrix4(m.matrix))
    }
    const d=Math.max(b.min.distanceTo(row.box.min),b.max.distanceTo(row.box.max));
    if(d>.002)errors.push([row.n,d,b.min.toArray(),row.lo])
   }
   return [j.name,j.objects.length,j.tower?.count,errors]
  });
  console.log(JSON.stringify(info));assert.deepEqual(info[3],[]);
  if([6,5,4].includes(i))await snap('Plate'+i);
 }
 await p.selectOption('#traySelect','5');await settled();
 await p.evaluate(()=>seekLayer(47));await until(()=>jobs[5].beads?.mesh.visible);await settled();
 await p.click('#trayList [data-id="100"]');await snap('Details');await ok(()=>$('#trayRecipe').textContent.includes('45% gyroid')&&layerIndex()===47);
 await click('layerBack');await settled();await ok(()=>layerIndex()===46);
 await click('layerNext');await settled();await ok(()=>layerIndex()===47);
 await click('trayFit');await settled();await p.evaluate(()=>seekLayer(20));
 await until(()=>jobs.every(j=>j.trace&&j.beads?.mesh.visible));await snap('Building');
 await ok(()=>jobs.every(j=>j.cursor===20&&j.beads.mesh.geometry.instanceCount>0));
 await click('layerLast');await settled();
 await ok(()=>jobs.length===8&&catalog.filter(j=>j.group?.visible).length===8);
 await p.selectOption('#traySelect','1');await settled();await snap('Batch');
 await ok(()=>jobs[1].objects.length===12);
 await click('layerFirst');await click('playLayers');await until(()=>layerIndex()>5);await click('playLayers');await settled();
 await p.selectOption('#traySelect','2');await settled();await p.evaluate(()=>seekLayer(220));await until(()=>jobs[2].beads?.mesh.visible);await settled();
 await click('trayFit');await settled();await click('layerLast');await settled();
 await click('tabParts');await settled();await wait(450);await observe();await click('openParts');await settled();await measure('close');
 await ok(()=>state.zoom===2.1&&state.panX===-202&&state.panY===87&&!inspecting());
 await p.evaluate(()=>{setView('follow');document.body.classList.add('clean')});await settled();
 await p.evaluate(()=>{state.zoom=5;request()});await settled();await snap('MacroWax');
 await p.evaluate(()=>{state.detail=[66,0,100,20,14];state.follow=false;state.zoom=2;state.az=-.2;state.el=.35;request()});await settled();await snap('MacroPLA');
 await p.evaluate(()=>{setView('home')});await settled();
 await p.setViewportSize({width:390,height:844});await click('openParts');await settled();await click('tabPrint');await settled();await snap('PhonePlates');await fit();
 await p.selectOption('#traySelect','4');await settled();
 await p.click('#trayList [data-id="61"]');await snap('Fine');await ok(()=>$('#trayRecipe').textContent.includes('0.2 mm')&&$('#trayRecipe').textContent.includes('0.10 mm'));
 await p.setViewportSize({width:320,height:650});await snap('Small');await fit();
 await p.setViewportSize({width:740,height:390});await snap('Short');await fit();
 await click('openParts');await settled();await ok(()=>!trays.open&&!trays.amount&&!atlas.open);
 console.log(errors);assert.deepEqual(errors,[]);console.log('PASS · 8 print layouts, tower display, macro, entry and exit, zoom restoration, phone')
}finally{await browser.close()}
})()
