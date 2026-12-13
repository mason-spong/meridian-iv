const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
 try{
 const p=await b.newPage({viewport:{width:1250,height:748},deviceScaleFactor:1.25}),errors=[];
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
 await p.goto('file://'+path.resolve(__dirname,'../Workshop.html'));await p.waitForSelector('#loading',{state:'hidden'});
 const shot=async (file,detail,az,el)=>{
  await p.evaluate(([detail,az,el])=>{
   document.body.classList.add('clean');state.home=false;state.detail=detail;state.follow=false;state.zoom=1;state.az=az;state.el=el;request()
  },[detail,az,el]);
  await p.waitForFunction(()=>!drawQueued&&!flight&&!fxPose.busy);
  await p.waitForTimeout(850);await p.screenshot({path:file+'.png'})
 };
 await p.addStyleTag({content:'#benchTop,#say,#nodes,#wires,#ruler{display:none!important}',id:'capture'}).then(e=>e.evaluate(el=>el.id='capture'));
 await shot('Parked',[188,39,29,70,43],2.56,.66);
 await p.evaluate(()=>act(()=>sim.toggleKey()));await p.waitForFunction(()=>fxPose.key===1);
 await shot('Stand',[188,39,29,70,43],2.56,.66);
 await shot('Crown',[62,-34,37,42,24],-.23,.64);
 await p.evaluate(()=>{document.getElementById('capture').remove();setView('home');setGoal(2);document.body.classList.remove('clean')});
 await p.waitForFunction(()=>!drawQueued&&!flight&&!fxPose.busy);
 await p.click('#tag-feed');await p.click('#pin');await p.waitForFunction(()=>fxPose.key===0);await p.click('#tag-feed');
 for(const side of [-1,1]){
  const xy=await p.locator('[data-x="'+side+'"]').boundingBox();
  await p.waitForTimeout(550);
  const but=p.locator('[data-x="'+side+'"]');await but.hover();await p.mouse.down();await p.waitForTimeout(490);await p.mouse.up();await p.waitForTimeout(250);
  const [x,feed]=await p.evaluate(()=>[sim.x,sim.feed]);assert(!feed);
  await p.waitForTimeout(120);assert.equal(await p.evaluate(()=>sim.x),x);console.log('feed released',side,x)
 }
 assert.deepEqual(errors,[]);console.log('passed · key stand, crowns, feed press and release')
 }finally{await b.close()}
})()
