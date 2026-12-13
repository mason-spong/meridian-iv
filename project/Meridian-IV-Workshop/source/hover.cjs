const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true});
 try{
  const p=await browser.newPage({viewport:{width:1510,height:786}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-400))});
  await p.goto('file://'+path.resolve(__dirname,'../Workshop.html')+'#study');
  const settled=()=>p.waitForFunction(()=>!drawQueued&&!flight&&!fxPose.busy);
  await p.waitForSelector('#loading',{state:'hidden'});await settled();
  const aim=async(az,el=.32,photo=true,zoom=1)=>{
   await p.mouse.move(10,100);
   await p.evaluate(([az,el,photo,zoom])=>{state.home=false;state.az=az;state.el=el;photoLens=photo;state.zoom=zoom;request()},[az,el,photo,zoom]);await settled()
  };
  const target=async(id,n)=>p.evaluate(([id,n])=>{
   const f=wheelFrame(id),{point,pxRadius,project}=f;
   const pt=n===121?project(v(-42,41,100)):point;
   for(let r=0;r<pxRadius*1.6;r+=5)for(let t=0;t<6.28;t+=r?.36:7){
    const x=Math.round(pt.x+r*Math.cos(t)),y=Math.round(pt.y+r*Math.sin(t));
    if(!$('#canvas').contains(document.elementFromPoint(x,y)))continue;
    const i=pick(x,y);
    if(partNo(i)!==n||wheelForHit(i)!==id)continue;
    return {x,y,tx:f.tangent.x,ty:f.tangent.y,line:f.line,deg:sim.degrees(id)}
   }
   throw Error('no target '+n+' '+state.az+' '+pt.x+','+pt.y)
  },[id,n]);
  async function check(id,n,roll,shot){
   await p.evaluate(()=>{sim=new WaxBench();benchTick(0);request()});await settled();
   const h=await target(id,n);assert.equal(h.line,roll,JSON.stringify(h));
   await p.mouse.move(h.x,h.y);
   const seen=()=>p.waitForFunction(([id,roll])=>{
    const g=$('#dialArc');
    return g.dataset.wheel===id&&g.dataset.gesture===(roll?'roll':'turn')&&+getComputedStyle(g).opacity>.85&&g.children[1].getTotalLength()>8
   },[id,roll],{timeout:3500});
   await seen();
   if(shot)await p.screenshot({path:shot+'.png'});
   if(!roll)return;
   const read=()=>p.evaluate(id=>sim.degrees(id),id);
   await p.mouse.down();await seen();
   const drag=async(step,side=0)=>{
    await p.mouse.move(h.x+h.tx*step-h.ty*side,h.y+h.ty*step+h.tx*side);
    await seen();return await read()-h.deg
   };
   const a=await drag(7),b=await drag(14),c=await drag(14,15),d=await drag(0),e=await drag(-14),f=await drag(0);
   console.log(id,n,'roll',h.tx.toFixed(2),h.ty.toFixed(2),[a,b,c,d,e,f].map(v=>+v.toFixed(3)));
   assert(a>0&&a<11&&Math.abs(b-2*a)<.01&&Math.abs(b-c)<.01&&Math.abs(d)<.01&&Math.abs(e+b)<.01&&Math.abs(f)<.01);
   await p.mouse.up();await seen();
  }
  await aim(-1.33,.36,true,1.1);await check('depth',62,true,'SideDepth');
  await aim(-1,.36);await check('crank',121,false,'Grip');await check('crank',13,false);await check('feed',41,false);
  await aim(0,.24,false);await check('crank',13,true,'SideCrank');await check('feed',41,true,'SideFeed');await check('depth',62,false);
  await aim(Math.PI,.54,false);await check('crank',13,true);await check('feed',41,true);
  await aim(1.56,.39,false);await check('depth',62,true);
  await p.mouse.move(8,130);await p.waitForFunction(()=>!$('#dialArc').dataset.wheel);
  assert(await p.evaluate(()=>{
    const f=grabFrame('depth',v(146+sim.x,-173,34));
    return !wheelForHit(-125)&&!wheelForHit(-55)&&!wheelForHit(-60)&&!wheelForHit(-1)&&
     wheelForHit(-121)==='crank'&&wheelForHit(entries.findIndex(r=>parseInt(r.part)===41))==='feed'
  }));
  await aim(0,.1);
  assert.equal(await p.evaluate(()=>{const f=grabFrame('depth',v(146+sim.x,-173,34));return f.angle(f.px-30,f.py,f.px+30,f.py)}),0);
  await p.evaluate(()=>{setView('follow');state.zoom=2.5;request()});await settled();
  for(const id of ['feed','depth','crank']){
   await p.hover('#tag-'+id);await p.waitForTimeout(220);
   assert(await p.evaluate(id=>{
    const {point}=wheelFrame(id),g=$('#dialArc');
    return (point.x>0&&point.y>0&&point.x<innerWidth&&point.y<innerHeight)||(!g.dataset.wheel&&!g.children[0].getAttribute('d'))
   },id),'orphan scale '+id)
  }
  await p.screenshot({path:'Offscreen.png'});
  await p.evaluate(()=>setView('home'));await settled();
  await p.click('#openParts');await settled();await p.evaluate(()=>setSpread(1,true));await settled();
  for(const photo of [true,false]){
   const fall=await p.evaluate(photo=>{
    photoLens=photo;state.az=-.2;const seq=[];
    for(let i=100;i>=-100;i--){state.el=i/500;orient();seq.push(surfaceDesk.material.opacity)}
    return seq
   },photo);
   assert.equal(fall[0],1);assert.equal(fall.at(-1),0);
   assert(fall.every((v,i)=>!i||v<=fall[i-1]&&fall[i-1]-v<.06))
  }
  for(const [i,el] of [.22,.025,-.12].entries()){
   await aim(-.2,el);await p.screenshot({path:'Under'+i+'.png'})
  }
  assert.deepEqual(errors,[]);
  console.log('PASS · hover, release, rim direction, reversal, off-axis motion, hub crossing and continuous bench fade')
 }finally{await browser.close()}
})()
