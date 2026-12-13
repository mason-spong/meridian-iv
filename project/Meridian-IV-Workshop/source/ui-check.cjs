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
 const settled=()=>until(()=>!drawQueued&&!flight&&!fxPose.busy);
 await p.waitForSelector('#loading',{state:'hidden'});await settled();
 const bad=[];
 const check=async (mode)=>{
  const tests=await p.evaluate(mode=>{
   const issues=[];
   const ctx=document.createElement('canvas').getContext('2d');
   const rect=e=>e.getBoundingClientRect();
   const visible=e=>e.offsetWidth&&e.checkVisibility({opacityProperty:true,visibilityProperty:true});
   const onScreen=e=>{const b=rect(e);return b.left>=-1&&b.top>=-1&&b.bottom<=innerHeight+1&&b.right<=innerWidth+1};
   const issue=(...info)=>issues.push([innerWidth,innerHeight,mode,...info]);
   for(const el of document.querySelectorAll('#benchMenus,#signature,#explorer,#benchPanel,#benchMenus #views,#benchMenus #finishPanel,#bench .expanded .tray,#say')){
    if(!visible(el))continue;
    if(!onScreen(el))issue(el.id||el.className,'outside',JSON.stringify(rect(el)));
    if(el.scrollWidth>el.clientWidth+2&&el.id!=='benchMenus')issue(el.id,'overflow',el.scrollWidth-el.clientWidth)
   }
   if(visible($('#signature'))&&rect($('#signature')).right>rect($('#benchMenus')).left&&rect($('#signature')).bottom>rect($('#benchMenus')).top)issue('toolbar overlap');
   if(visible($('#explorer'))&&!visible($('#tabPrint')))issue('hidden tabs');
   for(const e of document.querySelectorAll('#explorer select')){
    if(!visible(e))continue;
    const c=getComputedStyle(e);ctx.font=c.fontWeight+' '+c.fontSize+' '+c.fontFamily;
    const room=e.clientWidth-parseFloat(c.paddingRight)-parseFloat(c.paddingLeft);
    for(const opt of e.options)if(ctx.measureText(opt.label).width>room)issue(e.id,opt.label,Math.round(ctx.measureText(opt.label).width-room));
    if(c.appearance!=='none'||!c.backgroundImage.includes('svg')||parseFloat(c.paddingRight)<28)issue('arrow',e.id)
   }
   for(const e of document.querySelectorAll('#explorer button,#explorer input,#benchMenus>button,#benchPanel button,#trayRecipe,#itemList,#trayList,#partRecipe,#bench .expanded .tray button')){
    if(!visible(e))continue;
    if(e.scrollWidth>e.clientWidth+2)issue(e.id||e.innerText,'text overflow',e.scrollWidth-e.clientWidth);
    if(!e.closest('#itemList,#trayList,#partRecipe,#trayRecipe,#benchPanel')&&!onScreen(e))issue(e.id||e.innerText,'clipped');
    if(e.matches('#trayList,#itemList,#partRecipe,#trayRecipe')&&e.offsetHeight<24&&e.children.length)issue('too short',e.id,e.offsetHeight)
   }
   return issues
  },mode);
  if(tests.length){console.log(JSON.stringify(tests));bad.push(...tests)}
 };
 const sizes=[[1510,786],[1024,768],[991,620],[820,500],[740,390],[667,375],[568,320],[390,844],[320,568],[320,500]];
 const sweep=async mode=>{
  for(const [width,height] of sizes){await p.setViewportSize({width,height});await wait(95);await check(mode)}
  await p.setViewportSize({width:1510,height:786});await wait(180);
 };
 await sweep('bench');
 for(const id of ['view','finish','blank','project','learn']){
  await click(id);await wait(350);await sweep(id);await p.keyboard.press('Escape');await wait(250)
 }
 for(const id of ['feed','depth','wax','table']){
  await click('tag-'+id);await wait(1050);
  for(const [width,height] of [[1510,786],[740,390],[390,844],[320,568]]){
   await p.setViewportSize({width,height});await wait(510);await check(id)
  }
  await p.setViewportSize({width:1510,height:786});await wait(350);await p.keyboard.press('Escape');await wait(400)
 }
 await click('openParts');await until(()=>atlas.progress>.05);await click('motionButton');await settled();
 await p.selectOption('#assemblyGroup','drive');await settled();await snap('Arrow');
 await sweep('parts');
 await p.click('[data-number="125"]');await sweep('detail');
 await click('tabPrint');await settled();await p.selectOption('#traySelect','2');await settled();await snap('PlateArrow');
 await sweep('plates');await p.click('#trayList [data-id="41"]');await settled();await sweep('recipe');
 await click('tabParts');await settled();
 await p.evaluate(()=>setSpread(.42,true));await settled();
 await p.evaluate(()=>{
  window.barChecks=[];
  const track=()=>{
   const b=$('#benchMenus'),r=b.getBoundingClientRect();
   const items=[...b.children].filter(c=>c.offsetWidth>0);
   const empty=items.filter(el=>el.matches('button')&&!el.checkVisibility({opacityProperty:true,visibilityProperty:true}));
   barChecks.push([r.width,empty.length,!!$('#blank').offsetWidth,atlas.progress,atlas.amount]);
   if(inspecting())requestAnimationFrame(track)
  };requestAnimationFrame(track)
 });
 await click('openParts');await wait(430);await p.screenshot({path:'Returning.png'});await settled();
 const d=await p.evaluate(()=>barChecks);
 console.log('Toolbar',d[0],d[Math.floor(d.length/2)],d.at(-1));
 assert(d.length>10&&d.every(([w,empty,blank,progress])=>!empty&&(!progress||!blank&&w<280)));
 assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
 console.log('PASS · toolbar during return, menus, dropdowns, controls, lists and details across desktop and phone sizes')
}finally{await browser.close()}
})()
