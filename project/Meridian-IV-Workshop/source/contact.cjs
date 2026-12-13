const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
try{
 const p=await b.newPage({viewport:{width:1160,height:784}}),errors=[];
 p.on('pageerror',e=>{console.log(e.message,e.stack.slice(0,250));errors.push(e.message)});
 await p.goto('file://'+path.resolve(__dirname,'../Workshop.html'));await p.waitForSelector('#loading',{state:'hidden'});
 await p.evaluate(()=>{setView('follow');state.zoom=3.6;document.body.classList.add('clean');act(()=>{sim.depth(.1);sim.takeWheel('crank')})});
 await p.waitForTimeout(1300);
 for(const k of [2,8,22,46]){
  const result=await p.evaluate(k=>{act(()=>{for(let i=0;i<k;i++){sim.twist('depth',.025);sim.twist('crank',2.5)}});return sim.message},k);assert(!result,result);
  await p.waitForTimeout(250);
  console.log(k,await p.evaluate(()=>shavings.state().attached));
  await p.screenshot({path:'CutEdge'+k+'.png'})
 }
 assert(await p.evaluate(()=>shavings.state().rootCuts>0));
 await p.evaluate(()=>{act(()=>{sim.dropWheel('crank');sim.crank();sim.depth(.2);sim.tick(10);sim.halt()});setView('home')});await p.waitForTimeout(2500);
 console.log('pile',await p.evaluate(()=>shavings.state()));
 await p.evaluate(()=>{inspectAssembly(true);setSpread(.58,true)});await p.waitForTimeout(1400);
 console.log('release',await p.evaluate(()=>shavings.state()));
 assert(await p.evaluate(()=>shavings.state().unseated>0));
 assert.deepEqual(errors,[]);console.log('passed · chip contact, gravity and support release')
}finally{await b.close()}
})()
