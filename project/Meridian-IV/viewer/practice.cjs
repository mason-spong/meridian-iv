const {chromium}=require('playwright'),path=require("path"),fs=require("fs"),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:920}});
 const errors=[];page.on('pageerror',e=>errors.push(e.stack));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))});
 const url='file://'+path.resolve(process.argv[2]||'Lathe.html');
 const click=async sel=>page.click(sel,{timeout:3800});
 const key=async k=>page.keyboard.press(k);
 fs.mkdirSync('build/practice',{recursive:true});
 const shot=async name=>{await page.mouse.move(2,4);await page.waitForTimeout(620);await page.screenshot({path:'build/practice/'+name+'.png'})};
 const check=async f=>assert(await page.evaluate(f),f.toString()+' '+await page.locator('#instruction').textContent());
 const wait=async (f,t=4500)=>page.waitForFunction(f,null,{timeout:t});
 const plot=async x=>{const b=await page.locator('#sectionPlot').boundingBox();await page.mouse.click(b.x+5+(b.width-10)*(x+28)/56,b.y+b.height/2)};
 await page.goto(url);await page.waitForSelector('#loading',{state:'hidden',timeout:7000});await shot('Bench');
 await click('#pin');await click('[data-d="1"]');await click('[data-d="1"]');await click('#spin');await check(()=>!sim.spinning&&sim.message.includes('Lock'));
 await click('#collar');await click('#focusCut');await click('#spin');
 await wait(()=>sim.seated>=30);await page.screenshot({path:'build/practice/Bite.png'});await wait(()=>scoreCard.done);
 await click('#spin');await shot('Ring');await check(()=>!sim.spinning&&sim.key&&sim.volume>10);
 await click('#recover');await click('#progress');await shot('Gauge');
 await check(()=>document.querySelector('#lowDia').textContent==='25.800');await page.locator('#probeX').focus();await key('ArrowRight');await check(()=>document.querySelector('#readStation').textContent==='0.05 mm');await click('#closePanel');await click('#pin');await click('#focusCut');
 console.log('First ring, key, lock and recovery passed');
 await click('#toStudy');await check(()=>!operating);await click('#toBench');await check(()=>operating&&sim.volume>10&&scoreCard.done);
 await click('#blank');await click('[data-size="25"]');await click('#loadBlank');await check(()=>sim.R===12.5&&!sim.volume);
 for(let i=0;i<3;i++)await key('ArrowUp');await key('l');await key('Space');
 await check(()=>sim.jammed&&!sim.spinning&&sim.volume===0);await shot('Bind');await key('w');await check(()=>!sim.jammed&&!sim.lock);
 console.log('Study round trip, blank replacement, keyboard and jam passed');
 await click('#project');await click('[data-goal="1"]');await click('#clockRate');await click('#clockRate');await plot(6);await wait(()=>sim.x===6&&sim.jog===null);
 await key('ArrowUp');await key('ArrowUp');await key('l');await key('Space');await wait(()=>sim.seated>=144);
 await click('#focusCut');await plot(-6);await wait(()=>sim.x<4);
 await shot('Traverse');await wait(()=>sim.x===-6&&scoreCard.done,26000);await click('#spin');await shot('Band');await click('#recover');
 console.log('Continuous turning and full-circumference goal passed');
 await click('#blank');await click('[data-size="24"]');await click('[data-wax="2"]');await click('#loadBlank');await click('#clockRate');
 await page.keyboard.down('ArrowRight');await wait(()=>sim.x>.25);await page.keyboard.up('ArrowRight');await check(()=>!sim.feed&&sim.x>0);
 await click('#blank');await click('[data-wax="0"]');await click('#loadBlank');
 const hit=await page.evaluate(()=>{
  const p=new THREE.Vector3(-3,-44,100).project(camera);
  for(let d=-40;d<40;d+=5)for(let y=innerHeight*.2;y<innerHeight*.64;y+=8){
   const x=(p.x+1)*innerWidth/2+d;
   if(parseInt(entries[pick(x,y)]?.part)===13)return [x,y];
  }
 });
 assert(hit);await page.mouse.click(...hit);await wait(()=>sim.spinning);await key('Space');await check(()=>!sim.spinning);
 console.log('Held feed and real mesh click passed');
 for(const [width,height] of [[1000,650],[740,590],[390,844],[320,650],[844,390],[1366,768]]){
  await page.setViewportSize({width,height});await shot('Bench'+width);
  await check(()=>['#benchTop','#benchMenus','#console','#controls','#pin','#spin'].every(sel=>{const b=document.querySelector(sel).getBoundingClientRect();return b.left>=-1&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1}));
 }
 console.log('Six responsive viewports passed');
 const result=await page.evaluate(()=>{
  const s=new WaxBench();setGoal(2);
  for(const x of [6,14,10,-10,-14])for(let level=1;level<=3;level++){
   s.withdraw();s.gotoX(x);s.tick(6);
   if(x!==6)s.toggleKey();for(let i=0;i<=level;i++)s.depth(.1);s.collar();s.crank();s.tick(3);
   if(x===6){s.gotoX(-6);s.tick(70)}
   if(!s.spinning)throw Error(s.message);
   s.halt();s.withdraw();if(s.key)s.toggleKey();
  }
  const partial=new WaxBench();partial.depth(.1);partial.depth(.1);partial.collar();partial.crank();partial.tick(.45);
  return [s.score(targetProfile),measureWax(partial,0)];
 });
 console.log('Complete reel and partial inspection',result);
 assert(result[0].done&&result[1].max>result[1].min&&result[1].fraction>0&&result[1].fraction<1);

 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
