// Repeated taps should never become Inspect clicks when the key comes off a mark.
const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
try{
const p=await b.newPage({viewport:{width:1024,height:540},hasTouch:true}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-140))});
await p.goto('file://'+path.resolve(__dirname,'../Workshop.html'));
const ready=()=>p.waitForFunction(()=>!drawQueued&&!flight&&!fxPose.busy&&sim.jog===null);
await p.waitForSelector('#loading',{state:'hidden'});await ready();
await p.click('#focusCut');await ready();
for(const [width,height,id] of [[1024,540,0],[1024,600,1],[390,844,2],[740,390,0],[568,320,2]]){
 await p.setViewportSize({width,height});
 await p.evaluate(id=>{openNode('');setGoal(id);act(()=>{sim.sx=sim.x=0;sim.d=sim.sd=-.1})},id);
 await ready();
 for(const axis of ['feed','depth']){
  await p.click('#tag-'+axis);await ready();
  const locator=p.locator(axis==='feed'?'[data-x="1"]':'[data-d="1"]'),rect=await locator.boundingBox();
  const point=[rect.x+rect.width/2,rect.y+rect.height/2];
  for(let i=0;i<(axis==='feed'?2:1);i++){
   if(width<800)await p.touchscreen.tap(...point);else await p.mouse.click(...point);
   await ready();
   const r=await locator.boundingBox();
   assert(Math.hypot(r.x-rect.x,r.y-rect.y)<1.1,JSON.stringify({width,height,axis,r,rect}));
   assert(await p.evaluate(()=>state.follow));
   assert.equal(await p.evaluate(()=>shop.open),axis);
  }
  const tray=await p.locator('#orbit-'+axis+' .tray').boundingBox();
  assert(tray.x>0&&tray.y>0&&tray.x+tray.width<=width&&tray.y+tray.height<=height,JSON.stringify({width,height,axis,tray}));
  if(width===1024||width===568)await p.screenshot({path:'Anchor'+axis+width+'x'+height+'.png'});
  await p.click('#tag-'+axis);await ready()
 }
 assert(await p.evaluate(()=>sim.sx===.2&&sim.d===0));console.log(width,height,'steady')
}
assert.deepEqual(errors,[]);console.log('passed · anchored feed and depth')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
