const {chromium}=require('playwright');
const path=require("path");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1650,height:1040}});
 page.on('pageerror',e=>console.log('ERROR',e.stack));
 page.on('console',m=>{if(m.type()==='error')console.log('ERROR',m.text().slice(0,300))});
 const url='file://'+path.resolve('../../Lathe.html');
 const click=async sel=>page.click(sel);
 const done=async()=>{await page.mouse.move(10,8);await page.waitForTimeout(280);await page.waitForFunction(()=>fx.uniforms.weight.value<.059);await page.waitForTimeout(100)};
 const shot=async name=>{await done();await page.screenshot({path:name+'.png'})};
 const still=async (name,setup)=>{if(setup)await page.evaluate(setup);await done();const pending=page.waitForEvent('download');await click('#save');const file=await pending;await file.saveAs('../../renders/'+name+'.png')};
 await page.goto(url+"#study");await page.waitForSelector('#loading',{state:'hidden'});
 await click('#view');await click('[data-view=assembly]');await shot('assembly');
 for(const [i,name] of ['Guide','Train','Bearing','Bed','Head','Tail','Frame','Slide','Master','Seat','Dialindex','Dry'].entries()){
   if(i)await click('#forward');
   console.log(name,await page.evaluate(()=>[lesson,pieces.filter(m=>m.visible).length,document.querySelector('#lessonTitle').textContent]));
   await still(name);
 }
 await click('#forward');await shot('returned');await page.setViewportSize({width:390,height:844});
 await click('#view');await click('[data-view=assembly]');await shot('guide390');
 await click('#forward');await shot('guide390b');
 await page.setViewportSize({width:820,height:390});await shot('guide820');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
