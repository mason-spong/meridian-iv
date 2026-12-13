const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
try{
const p=await b.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1}),errors=[];
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(-800));errors.push(m.text().slice(-200))}});
const tag=process.argv[2]||'Light';
await p.goto('file://'+path.resolve(__dirname,process.argv[3]||'../Workshop.html'));await p.waitForSelector('#loading',{state:'hidden'});
await p.waitForFunction(()=>!drawQueued&&!flight&&!fxPose.busy);
await p.evaluate(()=>document.querySelectorAll('header,#nodes,#wires,#benchMenus,#signature,#ruler').forEach(el=>el.style.visibility='hidden'));
const capture=async name=>{await p.waitForTimeout(1150);await p.screenshot({path:tag+name+'.png'})};
await capture('Front');
for(const zoom of [1,9]){
const result=await p.evaluate(async zoom=>{
 state.home=false;state.zoom=zoom;state.panX=state.panY=0;
 if(zoom>1){state.follow=true;state.zoom=1}
 const frames=[],start=performance.now();
 const gl=renderer.getContext(),pixel=new Uint8Array(4);
 for(let i=0;i<80;i++){
   state.az=.73*Math.sin(i*.035);state.el=.36+.10*Math.sin(.075*i);
   request();frames.push(await new Promise(requestAnimationFrame));
 }
 gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
 const dt=frames.slice(12).map((t,i)=>t-frames[i+11]).sort((a,b)=>a-b);
 return {view:zoom===1?'Orbit':'Cut',size:[buffer.width,buffer.height],median:dt[34],p95:dt[64],fps:Math.round(68000/(frames[79]-frames[11])),elapsed:Math.round(performance.now()-start)}
},zoom);console.log(JSON.stringify(result));if(zoom>1)await capture('Tool')
}
for(const [x,y,z,zoom,part] of [[146,0,107,44,'Wax'],[66,0,100,36,'Plastic'],[180,-124,44,16,'Slide'],[38,-14,100,4,'Detail']]){
 await p.evaluate(()=>{state.detail=null;state.follow=false;state.az=-.14;state.el=.21;state.home=false;state.zoom=1;state.panX=state.panY=0;request()});await p.waitForFunction(()=>!drawQueued);
 await p.evaluate(([x,y,z,zoom])=>{const pt=v(x,y,z).project(camera);state.panX=-pt.x*innerWidth*.5*zoom;state.panY=pt.y*innerHeight*.5*zoom;state.zoom=zoom;request()},[x,y,z,zoom]);
 await capture(part);
}
assert.deepEqual(errors,[]);console.log('passed · render orbit, tool, wax, layer and detail views')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
