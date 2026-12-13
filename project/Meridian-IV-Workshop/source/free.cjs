const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
 try{
 const p=await b.newPage({viewport:{width:1240,height:806}}),errors=[];
 p.on('pageerror',e=>{console.log(e.message,e.stack.slice(0,300));errors.push(e.message)});
 p.on('console',m=>{if(m.type()==='error')console.log('console',m.text().slice(-250))});
 const until=f=>p.waitForFunction(f,null,{timeout:18000}),wait=n=>p.waitForTimeout(n),click=id=>p.click('#'+id,{timeout:4500});
 const shot=async n=>{await wait(600);await p.screenshot({path:n+'.png'})};
 await p.goto('file://'+path.resolve(__dirname,'../Workshop.html'));await p.waitForSelector('#loading',{state:'hidden'});
 await p.evaluate(()=>{setGoal(2);state.az=.4;state.el=.96;act(()=>sim.twist('feed',-12))});
 await click('tag-feed');await shot('KeyGuide');
 assert(await p.isDisabled('#pin'));await click('alignKey');await until(()=>!document.getElementById('pin').disabled);
 await click('pin');await until(()=>fxPose.key===1);await click('tag-feed');await shot('Fitted');
 assert(await p.isDisabled('[data-x="1"]'));await click('pin');await until(()=>fxPose.key===0);
 await p.evaluate(()=>{setView('home');act(()=>sim.collar())});await until(()=>sim.lock);
 assert(await p.evaluate(()=>sim.clip===0&&sim.thread===-.49&&fxPose.collar===0));
 await p.evaluate(()=>act(()=>sim.collar()));await until(()=>sim.clip===1);
 await click('project');await p.click('[data-goal="4"]');await click('blank');
 assert.equal(await p.locator('[data-wall]').count(),0);
 await click('loadBlank');await until(()=>fxPose.blank===0);
 const result=await p.evaluate(()=>{
   const s=sim;
   function run(cmd,t){if(!cmd||s.jammed)throw Error(s.message);s.tick(t)}
   run(s.toggleKey(),2);run(s.depth(.1),0);run(s.crank(),0);run(s.depth(.1),6);
   run(s.crank(),0);run(s.collar(),2);run(s.toggleKey(),2);run(s.crank(),.5);
   run(s.gotoX(-3),18);run(s.gotoX(3),36);run(s.gotoX(0),19);
   run(s.crank(),0);run(s.toggleKey(),2);run(s.collar(),2);run(s.crank(),0);
   run(s.depth(.2),10);run(s.withdraw(),1);run(s.crank(),0);act(()=>{});
   return [s.score(targetProfile),s.x,s.d,s.wall,!!s.parted,s.jammed]
 });
 assert(result[0].done&&!result[0].over);assert.deepEqual(result.slice(1),[0,-.1,0,false,false]);
 await shot('FinishedBand');await click('openParts');await until(()=>atlas.progress>=.55);
 await click('openParts');await until(()=>!inspecting());await click('blank');await click('loadBlank');await until(()=>sim.volume===0);
 assert.deepEqual(errors,[]);console.log('passed · key, lock, film profile, inspection and fresh solid blank')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
