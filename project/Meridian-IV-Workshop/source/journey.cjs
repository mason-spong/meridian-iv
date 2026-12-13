const {chromium}=require('playwright'),path=require("path"),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
const p=await b.newPage({viewport:{width:1280,height:800}});
try{
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-200))});
 const click=id=>p.click(id.startsWith('[')?id:'#'+id,{timeout:4400}), wait=n=>p.waitForTimeout(n);
 const check=f=>p.waitForFunction(f,null,{timeout:11000});
 const shot=async n=>{await wait(440);await p.screenshot({path:'Tour'+n+'.png'})};
 const read=async n=>console.log(n,await p.evaluate(()=>[sim.x,sim.sx,sim.d,sim.spinning,sim.message,sim.jammed,sim.lock,shop.open,$('#saytext').textContent].join(' ')));
 await p.goto('file://'+path.resolve(__dirname,'../Workshop.html'));await check(()=>!$('#loading').offsetHeight&&!!shop.nodes.feed);
 await shot('Home');for(const id of ['learn','project','blank']){await click(id);await shot(id);await click('closePanel')}
 await click('finish');await shot('finish');await click('desk');await click('desk');await click('finish');
 await click('clockRate');await click('clockRate');
 await click('tag-feed');await shot('Feed');await click('pin');await check(()=>fxPose.key===1);
 await click('tag-depth');await click('[data-d="1"]');await click('tag-crank');await click('[data-d="1"]');
 await check(()=>scoreCard.done);await shot('Complete');await click('tag-crank');await shot('Ring');
 await click('tag-wax');await shot('Wax');
 await p.keyboard.press('w');await check(()=>!sim.resetting);await click('gaugeW');await shot('Gauge');
 assert.equal(await p.textContent('#lowDia'),'25.800');await click('closePanel');
 await click('project');await click('[data-goal="2"]');await click('blank');await click('[data-wax="2"]');await click('[data-lash="1.074"]');await click('[data-size="24"]');await click('loadBlank');
 await check(()=>!fixtureMoving());await click('tag-feed');await click('[data-x="1"]');await shot('Offmark');await read('loose');
 assert.equal(await p.locator('#spinner').count(),0);await click('alignKey');await check(()=>sim.sx===0&&sim.x===0);await read('align');await shot('Align');
 await click('tag-depth');await click('[data-d="1"]');await shot('Fine');await click('[data-d="1"]');await read('zero');
 await p.fill('#deg-depth','110');await click('turn-depth');await shot('Bind');await read('bind');
 await click('fixIssue');await check(()=>!sim.resetting);await read('freed');
 await click('tag-crank');await click('tag-depth');await click('collar');await check(()=>sim.lock);await shot('Lock');await click('tag-crank');
 await click('tag-table');await wait(750);await shot('Bench');await click('covers');await check(()=>!fixtureMoving());await shot('Covers');
 await p.keyboard.press('Escape');await wait(870);await click('openParts');await check(()=>atlas.progress>.4);await click('motionButton');await shot('Pause');await click('tabPrint');await wait(1650);await shot('Trays');
 await click('layerFirst');await click('playLayers');await wait(320);await click('tabParts');await wait(1450);await shot('Back');
 assert.deepEqual(errors,[]);console.log('passed · desktop walkthrough')
}catch(e){await p.screenshot({path:'TourError.png'});throw e}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
