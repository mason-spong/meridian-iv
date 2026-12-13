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
 await page.goto(url+"#study");await page.waitForSelector('#loading',{state:'hidden'});await shot('Home');await still('Meridian');
 await still('Compass',()=>{setView('home');state.home=false;state.detail=[42,-20,99,90,52];state.az=-.085;state.el=.07;request()});
 await still('Tail-compass',()=>{setView('home');state.home=false;state.detail=[251,-20,99,90,52];state.az=.085;state.el=.07;request()});
 await still('Dial',()=>setView('dial'));
 await still('Wheel',()=>setView('wheel'));
 await still('Legend',()=>setView('plate'));
 await still('Tool',()=>{setView('home');state.home=false;state.detail=[146,-57,79,103,89];state.az=.57;state.el=.53;request()});
 await still('Screw',()=>{setView('home');state.home=false;state.detail=[205,-58,35,84,64];state.az=.45;state.el=.46;request()});
 await still('Core',()=>{setView('home');state.home=false;state.detail=[151,-59,42,223,120];state.az=-.42;state.el=.56;for(let i=0;i<pieces.length;i++)if(![1,40,41,42,43,44,45,46,47,48,49,50,51,52].includes(parseInt(bodies[i].part)))pieces[i].scale.setScalar(.000001);request()});
 await page.reload();await page.waitForSelector('#loading',{state:'hidden'});
 await page.selectOption('#passChoice','2');await page.evaluate(()=>setView('follow'));
 await still('Cut',()=>{cut.t=25.6;pose();syncOffset();request()});
 await page.selectOption('#passChoice','5');await still('Rings',()=>{cut.t=4.51;pose();syncOffset();request()});
 await page.selectOption('#passChoice','end');await still('Lock',()=>setView('slip'));
 await click('#reset');await still('Rear',()=>{state.home=false;state.detail=[138,-93,41,170,86];state.az=-1.41;state.el=.31;request()});
 for(const [width,height] of [[390,844],[320,680],[820,390]]){await page.setViewportSize({width,height});await shot('mobile'+width)}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
