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
 const read=async()=>p.evaluate(()=>{
  const m=pieces.find((m,i)=>bodies[i].part==='40-Saddle'&&bodies[i].color==='G');
  const a=m.geometry.attributes.position;let edge=-1e6;
  for(let i=0;i<a.count;i++)if(a.getZ(i)<17)edge=Math.max(edge,v().fromBufferAttribute(a,i).applyMatrix4(m.matrix).x);
  return {x:sim.x,sx:sim.sx,edge}
 });
 for(const x of [0,-28,28,0]){
  await p.evaluate(x=>act(()=>{sim.gotoX(x);sim.tick(15)}),x);
  await shot(x<0?'Left':x?'Right':'Pointer',[163,-72,17,73,38],0,-.117);
  const q=await read();console.log(q);assert(q.x===x&&Math.abs(q.edge-163-x)<.0001)
 }
 await p.evaluate(()=>act(()=>sim.twist('feed',12)));
 await shot('Angle',[163,-72,20,51,32],.36,.17);
 const q=await read();console.log(q);assert(Math.abs(q.edge-163)<.0001&&q.sx!==q.x);
 assert.deepEqual(errors,[]);console.log('passed gold index at zero, both travel limits and during lash take-up')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
