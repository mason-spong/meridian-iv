const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true});
 try{
  const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'||m.text().includes('audio unavailable'))errors.push(m.text().slice(-270))});
  await p.goto('file://'+path.resolve(__dirname,'../Workshop.html'));
  const settled=()=>p.waitForFunction(()=>!drawQueued&&!flight&&!fxPose.busy);
  const tap=id=>p.tap('#'+id),snap=async n=>{await p.waitForTimeout(380);await p.screenshot({path:n+'.png',scale:'css'})};
  await p.waitForSelector('#loading',{state:'hidden'});await settled();
  for(const [width,height] of [[320,568],[844,390],[390,844]]){
   await p.setViewportSize({width,height});await p.waitForTimeout(370);await settled();await snap('Pocket'+width);
   const bad=await p.evaluate(()=>[...document.querySelectorAll('#benchMenus button,#signature button,#nodes .tag')].filter(b=>b.offsetWidth&&b.checkVisibility({visibilityProperty:true})).filter(b=>{
    const r=b.getBoundingClientRect();return !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
   }).map(b=>b.id));assert.deepEqual(bad,[])
  }
  await tap('soundToggle');assert.equal(await p.getAttribute('#soundToggle','aria-pressed'),'false');
  await tap('soundToggle');await p.waitForFunction(()=>workshopSound.context?.state==='running');
  await tap('tag-depth');await settled();await snap('PocketDepth');await tap('tag-depth');await settled();
  const touch=await p.context().newCDPSession(p);
  const send=(type,pts)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>({id:id+1,x,y}))});
  const spot=()=>p.evaluate(()=>{
   const {point,tangent}=wheelFrame('crank');
   for(let r=3;r<55;r+=2)for(let a=0;a<6.28;a+=.26){
    const x=Math.round(point.x+r*Math.cos(a)),y=Math.round(point.y+r*Math.sin(a));
    if(document.elementFromPoint(x,y)===renderer.domElement&&wheelForHit(pick(x,y))==='crank')return [x,y,tangent.x,tangent.y]
   }throw Error('missing wheel')
  });
  await p.evaluate(()=>{state.az=0;state.home=false;state.el=.25;request()});await settled();
  const [x,y,tx,ty]=await spot();
  await send('touchStart',[[x,y]]);await send('touchMove',[[x+tx*22,y+ty*22]]);
  await p.waitForFunction(()=>sim.turns>.02);await snap('PocketRoll');await send('touchEnd',[]);await settled();
  const turns=await p.evaluate(()=>sim.turns);assert(turns>0);
  const [a,b1]=await spot();await send('touchStart',[[a,b1],[230,450]]);
  await send('touchMove',[[a-10,b1-20],[299,500]]);await send('touchEnd',[]);await settled();
  const result=await p.evaluate(()=>[state.zoom,sim.turns,grips.size,pointers.size]);console.log('wheel → pinch',result);
  assert(result[0]>1.1&&turns===result[1]&&!result[2]&&!result[3]);
  await tap('openParts');await p.waitForFunction(()=>atlas.progress>.05);await tap('motionButton');await settled();await snap('PocketParts');
  await tap('tabPrint');await settled();await snap('PocketSheets');
  await p.tap('#plateTags button:nth-child(3)');await settled();await tap('layerFirst');await tap('layerNext');
  await p.waitForFunction(()=>layerIndex()===1&&jobs[trays.index].beads?.mesh.visible);
  await tap('layerLast');await p.tap('#trayList [data-id="41"]');await settled();await snap('PocketRecipe');
  await p.setViewportSize({width:844,height:390});await p.waitForTimeout(380);await settled();await snap('PocketWide');
  await tap('openParts');await settled();await tap('soundToggle');await p.reload();await p.waitForSelector('#loading',{state:'hidden'});
  assert.equal(await p.getAttribute('#soundToggle','aria-pressed'),'false');assert.deepEqual(errors,[]);
  console.log('PASS · touch hit targets, angle drag, pinch, part detail, orientation change, layers, sound unlock and saved mute')
 }finally{await b.close()}
})()
