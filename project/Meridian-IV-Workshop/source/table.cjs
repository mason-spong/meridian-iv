const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
try{
const p=await b.newPage({viewport:{width:1501,height:749}}),errors=[];
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,250))});
await p.goto('file://'+path.resolve(__dirname,'../Workshop.html'));await p.waitForSelector('#loading',{state:'hidden'});
const results=await p.evaluate(()=>{
 const modes=[];
 for(const photo of [true,false]){
  let min=1e6,bad=0;photoLens=photo;state.home=false;state.zoom=.3;
  for(const el of [.04,.15,.35,.81,1.18])for(const pan of [-1,0,1])for(let i=0;i<32;i++){
   state.az=i*Math.PI/16;state.el=el;state.panX=pan*100;state.panY=pan*240;orient();
   if(!surfaceDesk.visible)continue;
   for(const a of [-1,1])for(const b of [-1,1]){
    // Perspective sensor corners must stay above the desk. In parallel
    // projection, test the finite slab's eight corners against both
    // clipping planes. A sensor can extend past the slab at low pitches.
    let z;
    if(photo)z=v(a,b,-1).unproject(camera).z;
    else{
     z=Infinity;
     for(const h of [0,-45]){
      const d=-v(142+3000*a,2172+b*2250,h).applyMatrix4(camera.matrixWorldInverse).z;
      z=Math.min(z,d-camera.near,camera.far-d)
     }
    }
    min=Math.min(z,min);if(z<=0)bad++;
   }
  }
  modes.push({photo,min,bad})
 }
 return modes
});
console.log(results);
for(const [name,az,el,photo,panY] of [['Side',1.5,.35,true,0],['Back',-2.8,.24,true,40],['Low',1.3,.13,true,150],['Parallel',1.5,.35,false,0]]){
 await p.evaluate(([az,el,photo,y])=>{state.az=az;state.el=el;photoLens=photo;state.panX=0;state.panY=y;request()},[az,el,photo,panY]);
 await p.waitForTimeout(680);await p.screenshot({path:'Table'+name+'.png'})
}
assert(results.every(m=>m.bad===0));assert.deepEqual(errors,[]);console.log('passed · clear tabletop frustum at 960 camera poses')
}finally{await b.close()}
})()
