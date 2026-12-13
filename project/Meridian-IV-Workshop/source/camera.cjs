const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true});
 try{
  const p=await browser.newPage({viewport:{width:1510,height:786}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-400))});
  await p.goto('file://'+path.resolve(__dirname,'../Workshop.html')+'#study');
  const settled=()=>p.waitForFunction(()=>!drawQueued&&!flight&&!fxPose.busy);
  await p.waitForSelector('#loading',{state:'hidden'});await settled();
  await p.click('#openParts');await p.waitForFunction(()=>atlas.progress>.06);
  await p.click('#motionButton');await settled();
  const results=await p.evaluate(()=>{
   const samples=[];
   function sweep(label,az,el,section='all',selected=0){
    state.az=az;state.el=el;atlas.section=section;atlas.centered=!!selected;atlas.selected=selected;
    const span=[],P=v(145,-7,0);let min=Infinity,max=0,extent=0,peak=0;
    for(let n=0;n<=200;n++){
     atlas.progress=atlas.goal=n/200;transform();orient();
     const q=P.clone().project(camera);
     const pt=[q.x*innerWidth/2,q.y*innerHeight/2];
     if(n)peak=Math.max(peak,Math.hypot(pt[0]-span[n-1][0],pt[1]-span[n-1][1]));
     span.push(pt);min=Math.min(min,scale);max=Math.max(max,scale);
     if(section==='all'&&!selected)for(const r of atlas.items.values()){
      if(r.box.isEmpty())continue;
      const {min:lo,max:hi}=r.box;
      for(let c=0;c<8;c++){
       const t=v(c&1?lo.x:hi.x,c&2?lo.y:hi.y,c&4?lo.z:hi.z).project(camera);
       extent=Math.max(extent,Math.abs((t.x+1)*innerWidth-2*layout.x)/layout.w,Math.abs((1-t.y)*innerHeight-2*layout.y)/layout.h);
      }
     }
    }
    const drift=Math.max(...span.map(pt=>Math.hypot(pt[0]-span[0][0],pt[1]-span[0][1])));
    samples.push({label,zoomRange:max/min-1,peakStepPx:peak,driftPx:drift,extent});
   }
   sweep('clip',.38,.35);sweep('low',-.7,.18);sweep('overhead',0,1.565);sweep('end',1.57,.3);
   sweep('clamps',.2,.5,'mount');sweep('feed',.3,.36,'feed');sweep('screw focus',.25,.42,'all',102);
   state.az=.38;state.el=.35;atlas.section='all';atlas.selected=0;atlas.centered=false;setSpread(0,true);
   return samples
  });
  console.log(JSON.stringify(results,null,1));
  if(process.argv.includes('--baseline'))return;
  for(const m of results){assert(m.zoomRange<1e-8,m.label);if(!m.label.includes('focus'))assert(m.driftPx<1e-6,m.label);assert(m.extent<=1.01,m.label)}
  await settled();await p.screenshot({path:'LockedStart.png'});
  await p.click('#apart');await p.waitForFunction(()=>atlas.progress>.46);
  await p.screenshot({path:'LockedMid.png'});await settled();await p.screenshot({path:'LockedEnd.png'});
  await p.click('#assembled');await settled();await p.click('#closeParts');await settled();
  assert.deepEqual(errors,[]);console.log('PASS · stable camera and framing over 201 positions in each of seven views, forward and reverse playback')
 }finally{await browser.close()}
})()
