const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true});
 try{
 const page=await b.newPage({viewport:{width:1280,height:860},hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.stack.slice(0,350)));
 await page.goto('file://'+path.resolve(__dirname,'../Workshop.html'));
 await page.waitForSelector('#loading',{state:'hidden'});const wait=ms=>page.waitForTimeout(ms);
 await wait(600);
 const turn=async (axis,deg,shift=false,touch=false)=>{
  await page.evaluate(axis=>{state.home=false;state.az=axis==='crank'?-1.06:axis==='feed'?1.06:0;state.el=.29;request()},axis);
  await page.waitForFunction(()=>!drawQueued);
  const path=await page.evaluate(([axis,deg])=>{
   let q=axis==='crank'?v(-9,0,100):axis==='feed'?v(305,-58,34):v(146+sim.x,-170,34);
   const project=p=>{const u=p.clone().project(camera);return [(1+u.x)*innerWidth/2,(1-u.y)*innerHeight/2]};
   const [u,w]=project(q);
   for(let r=axis==='crank'?84:axis==='depth'?34:36;r>9;r-=4)for(let a=0;a<6.28;a+=.24){
    const x=u+r*Math.cos(a),y=w+r*Math.sin(a);
    const i=pick(x,y),n=i<0?-i:parseInt(entries[i]?.part);
    if(wheelForHit(i)!==axis||document.elementFromPoint(x,y)?.tagName!=='CANVAS')continue;
    const p=ray.intersectObjects([...pieces,...extraPick].filter(m=>m.visible&&m.userData.i===i),false)[0].point;
    const f=grabFrame(axis,p),d=axis==='depth'?v(0,-1,0):v(axis==='crank'?1:-1);
    const C=axis==='depth'?v(146+sim.x,p.y,34):axis==='feed'?v(p.x,-58,34):v(p.x,0,100);
    const steps=Math.ceil(Math.abs(deg)/12);
    let pts=Array.from({length:steps+1},(_,j)=>{
     const A=deg*Math.PI/180*j/steps;
     if(f.view.line)throw Error('expected visible face');
     return project(p.clone().sub(C).applyAxisAngle(d,A).add(C))
    });
    if(pts.every(([x,y])=>x>0&&y>0&&x<innerWidth&&y<innerHeight&&Math.hypot(x-f.px,y-f.py)>6))return pts
   }
   throw Error('no rim '+axis)
  },[axis,deg]);
  const start=await page.evaluate(id=>sim.degrees(id),axis);
  if(shift)await page.keyboard.down('Shift');
  if(touch){
   const s=await page.context().newCDPSession(page);
   for(let i=0;i<path.length;i++)await s.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:path[i][0],y:path[i][1]}]});
   await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }else{
   await page.mouse.move(...path[0]);await page.mouse.down();
   for(const pt of path.slice(1))await page.mouse.move(...pt);
   if(deg===360)await page.screenshot({path:'Hand.png'});
   await page.mouse.up()
  }
  if(shift)await page.keyboard.up('Shift');await wait(150);
  const [end,msg,held,spin,vol]=await page.evaluate(id=>[sim.degrees(id),sim.message,grips.size,sim.spinning,sim.volume],axis);
  console.log(axis,deg,shift,touch,end-start,msg,vol);
  assert(!held&&!spin);assert(Math.abs(end-start-deg*(shift?.1:1))<(touch?3:.04))
 };
 await turn('crank',360);await turn('crank',-125);await turn('feed',-72);await turn('depth',72,true);
 await turn('depth',-120,false,true);
 const backedOut=await page.evaluate(()=>sim.d);assert(backedOut<-.1);
 await page.click('#tag-depth');await page.click('#recover');await wait(600);
 assert.equal(await page.evaluate(()=>sim.d),backedOut);
 assert.equal(await page.evaluate(()=>sim.takeup),0);
 await page.fill('#deg-depth',String((.0125-backedOut)*144));await page.press('#deg-depth','Enter');await wait(500);
 await turn('crank',360);assert(await page.evaluate(()=>sim.volume>0));
 await page.click('#tag-table');await wait(950);await page.click('#covers');await page.waitForFunction(()=>!fixtureMoving());await wait(300);
 assert(await page.evaluate(()=>kit.every(m=>m.userData.num!==100||!m.visible)&&kit.some(m=>m.userData.num===104&&m.visible)));
 await page.screenshot({path:'Covers.png'});assert.deepEqual(errors,[]);console.log('Drag, reversal, fine, touch, angle entry, wax and flush covers passed.')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
