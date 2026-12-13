const {chromium}=require('playwright'),path=require("path"),fs=require("fs"),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true});
try{
const errors=[];const page=await browser.newPage({viewport:{width:1400,height:912}});
page.on('pageerror',e=>errors.push(e.stack.slice(0,600)));page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(-700))});
await page.goto('file://'+path.resolve(__dirname,'../Workshop.html'));
const wait=ms=>page.waitForTimeout(ms),shot=async n=>{await page.mouse.move(5,5);await wait(1100);await page.screenshot({path:path.join(process.cwd(),n)+'.png'})};
await page.waitForSelector('#loading',{state:'hidden',timeout:10000});
const click=async sel=>page.click('#'+sel,{timeout:3400});
const status=async a=>console.log(a,await page.evaluate(()=>[sim.spinning,sim.d,sim.key,sim.lock,sim.x,sim.sx,sim.aim,sim.goalD,sim.jammed,sim.volume,shop.open,$('#saytext').textContent]));
const direct=async (q,n)=>{const p=await page.evaluate(([q,n])=>{const t=v(...q).project(camera);const a=(t.x+1)*innerWidth*.5,b=(1-t.y)*innerHeight*.5;for(let r=0;r<70;r+=5)for(let i=0;i<=12;i++){const X=a+r*Math.cos(i*Math.PI/6),Y=b+r*Math.sin(i*Math.PI/6),j=pick(X,Y);if((j<0?-j:parseInt(entries[j]?.part))===n&&document.elementFromPoint(X,Y)?.tagName==='CANVAS')return [X,Y];if(!r)break}return null},[q,n]);console.log('hit',n,p); if(!p){console.log(errors,await page.evaluate(()=>[pick(810,570),document.elementFromPoint(810,570)?.id,shop.open,sim.x,sim.d]));await shot('miss')}assert(p);await page.mouse.click(...p)};
const plot=async x=>{
 const deg=await page.evaluate(x=>120*(x+(x>sim.x?sim.lash:0)-sim.sx),x);
 await page.fill('#deg-feed',String(deg));await click('turn-feed');await click('tag-feed')
};
const waitSim=async f=>page.waitForFunction(f,null,{timeout:35000});
await shot('Overview');
const ok=async test=>{assert(await page.evaluate(test),test+' '+await page.locator('#saytext').textContent())};
const settled=()=>waitSim(()=>!fixtureMoving());
await click('clockRate');await click('clockRate');
await click('tag-feed');await click('pin');await settled();await ok(()=>sim.key);
await direct([146,-171,34],62);await ok(()=>sim.d===-.1&&shop.open==='depth');await click('turn-depth');await ok(()=>sim.d===0);
await direct([-44,0,100],17);await ok(()=>!sim.spinning&&shop.open==='crank');await click('tag-crank');await ok(()=>sim.spinning);await wait(450);
await direct([146,-171,34],62);await click('turn-depth');await waitSim(()=>scoreCard.done&&sim.seated>=144);
await ok(()=>sim.d===.1&&sim.volume>10);await click('tag-crank');await click('tag-depth');await click('recover');
await click('tag-wax');await click('gaugeW');await ok(()=>$('#lowDia').textContent==='25.800');await click('closePanel');
console.log('ring passed')
await click('project');await page.click('[data-goal="1"]');await click('blank');await click('loadBlank');await settled();await wait(600);await click('tag-feed');await ok(()=>!$('#spinner')&&!!$('#pin'));
await wait(450);await plot(6);await waitSim(()=>sim.x===6&&sim.jog===null);await click('tag-feed');
await direct([152,-171,34],62);await click('turn-depth');await click('tag-crank');await direct([152,-171,34],62);await click('turn-depth');await waitSim(()=>sim.d===.1&&sim.seated>=144);
await click('tag-crank');await click('tag-depth');await click('collar');await settled();await ok(()=>sim.lock);await click('tag-crank');await click('tag-feed');
await wait(400);await plot(-6);await waitSim(()=>sim.x<5);await click('feedMode');await ok(()=>sim.aim===null&&!sim.feed&&!sim.jog&&sim.spinning);
await plot(-6);await waitSim(()=>sim.x<=-5.99999||sim.jammed);await waitSim(()=>scoreCard.done);await shot('Cut');await ok(()=>sim.volume>90&&!sim.jammed&&$('#tag-wax small').textContent==='100% cut');await click('tag-crank');
await waitSim(()=>!shavings.state().falling&&!shavings.state().forming);console.log('chips',await page.evaluate(()=>shavings.state()));
await ok(()=>shavings.state().slide>0&&Math.abs(shavings.state().consumed-sim.volume)<1e-6);
await click('tag-feed');await click('focusCut');await wait(900);await page.keyboard.press('h');await shot('Chips');await page.keyboard.press('h');await click('focusCut');await wait(1000);
await click('tag-wax');await click('sweep');await ok(()=>shavings.state().slide===0);
console.log('band passed');
await click('tag-depth');await click('recover');await settled();await click('tag-feed');await wait(550);await plot(-4.1);await waitSim(()=>sim.x===-4.1&&sim.jog===null);
await click('tag-table');await wait(1000);await click('mm45');await waitSim(()=>fxPose.table>=44.99);await shot('Fit');await ok(()=>surfaceDesk.scale.z>44.9);
await page.keyboard.press('Escape');await wait(1200);await ok(()=>!state.detail);await click('tag-depth');await click('focusD');await shot('Selector');
await click('focusCut');await wait(1200);await click('focusCut');await shot('Edge');
await click('focusCut');await wait(1200);
await page.setViewportSize({width:390,height:840});await click('tag-feed');await shot('Phone');
await ok(()=>$('#sectionPlot').getBoundingClientRect().width>120&&$('#deg-feed').getBoundingClientRect().top>$('#sectionPlot').getBoundingClientRect().bottom);assert.deepEqual(errors,[]);console.log('slider, feed rim, phone, focus and shaders passed');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
