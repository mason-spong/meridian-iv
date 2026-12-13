// Render the guide photographs with the live shaders, without overlays.
const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
try{
const page=await browser.newPage({viewport:{width:1600,height:1040},deviceScaleFactor:1.2});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-420))});
await page.goto('file://'+path.resolve(__dirname,'../Workshop.html'));
await page.waitForSelector('#loading',{state:'hidden'});
await page.addStyleTag({content:'header,#nodes,#wires,#benchMenus,#signature,#ruler,#say,#benchTop,#guide,#explorer,#partLabel,#plateTags{visibility:hidden!important} .practice main #canvas{mask-image:none!important}'});
const shot=async name=>{
 await page.waitForFunction(()=>!flight&&!fxPose.busy&&!drawQueued);
 await page.evaluate(()=>{performance.clearMarks('print-refined');request()});
 await page.waitForFunction(()=>performance.getEntriesByName('print-refined').length>0);
 await page.screenshot({path:name+'.jpg',type:'jpeg',quality:95});console.log(name)
};
await page.evaluate(()=>{
 state.home=false;state.az=-.46;state.el=.385;state.zoom=1.10;state.panY=-30;
 act(()=>{sim.depth(.1);sim.crank();sim.depth(.1);sim.tick(6);sim.gotoX(-7);sim.tick(43);sim.halt()})
});
await shot('Meridian');
await page.evaluate(()=>{state.az=.39;state.el=.54;state.zoom=1.06;request()});
await shot('Overhead');
await page.evaluate(()=>{setView('follow');state.az=-.20;state.el=.44;state.zoom=.86;request()});await shot('Tooling');
await page.evaluate(()=>{setView('plate');state.az=-.14;state.el=.19;request()});await shot('Inlay');
await page.evaluate(()=>{setView('home');state.az=-.52;state.el=.395;state.zoom=1.62;state.panY=150;request()});await shot('Spindle');
assert.deepEqual(errors,[]);console.log('passed · presentation')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
