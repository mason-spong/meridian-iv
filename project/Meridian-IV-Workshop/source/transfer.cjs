const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});try{
 const p=await b.newPage({viewport:{width:1130,height:760},hasTouch:true}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await p.goto('file://'+path.resolve(__dirname,'../Workshop.html'));await p.waitForSelector('#loading',{state:'hidden'});
 const settled=()=>p.waitForFunction(()=>!flight&&!fxPose.busy&&!drawQueued);
 const click=id=>p.click('#'+id);
 await settled();await click('openParts');await p.waitForFunction(()=>atlas.progress===1&&!fxPose.busy);
 await p.screenshot({path:'Explode.png'});
 const report=await p.evaluate(()=>{
  arrange();
  const checks=[],early=[],all=jobs.flatMap(j=>j.objects.filter(r=>r.route));
  for(const mode of [0,1,2]){
   if(mode){
    Object.assign(sim,{key:mode===1,theta:mode*27,x:mode===1?28:-28,sx:mode===1?28:-27.9,d:-1.5,sd:-1.5});
    Object.assign(fxPose,{table:mode===1?45:15,depth:-1.5,dial:-1.5,key:mode===1?1:0,exchange:mode===2?1:0});
    shop.covers=mode===2;state.feed=sim.x;wheelPhase=sim.turns*tau;transform()
   }
   const rows=all.filter(o=>installed(o.n));
   const missing=[...atlas.items.keys()].filter(n=>n!==99&&installed(n)&&rows.filter(r=>r.n===n).length!==1);
   if(missing.length)throw Error('Missing or duplicate routes: '+missing);
   const info=rows.map(r=>({r,m:r.meshes[0].userData.src,box:new T.Box3()}));
   const staticBoxes=[99].map(n=>atlas.items.get(n).box.clone());
   const boxes=info.map(a=>a.box).concat(staticBoxes),numbers=rows.map(r=>r.n).concat([99]);
   const mat=new T.Matrix4(),proj=new T.Matrix4(),v1=v(),q=new T.Quaternion(),tmp=v(),one=v(1,1,1);
   let min=1e4,minFloor=1e4,maxEnd=0,maxStart=0,closest;
   for(let i=-80;i<=1600;i++){
    const t=i<0?launch*(80+i)/80:launch+(land-launch)*i/1600,frame={};
    for(const {r,m,box} of info){
     const f=r.route;routePose(r,m,t);
     const off=v1.copy(r.local).applyQuaternion(f.orient).negate().add(f.point);
     mat.compose(off,f.orient,one);
     if(i<=0&&!mode)frame[r.n]=mat.toArray();
     if(i===-80)maxStart=Math.max(maxStart,...mat.elements.map((x,k)=>Math.abs(x-m.matrix.elements[k])));
     q.copy(r.q).invert();
     proj.makeRotationFromQuaternion(q).setPosition(tmp.copy(r.offset).negate().applyQuaternion(q));
     box.copy(r.box).applyMatrix4(proj.premultiply(mat));
     if(i===1600)maxEnd=Math.max(maxEnd,box.getCenter(tmp).distanceTo(f.end),box.getSize(tmp).distanceTo(r.box.getSize(v1)));
     const floor=Math.max(-78-box.max.y,box.min.z);
     minFloor=Math.min(minFloor,floor);
     if(i>=0&&box.min.z<.719&&box.max.y>=955)throw Error('Crossed build sheet '+r.n)
    }
    if(i<=0&&!mode)early.push(frame);
    if(i<0)continue;
    for(let a=0;a<boxes.length;a++)for(let b=0;b<a;b++){
     const u=boxes[a],w=boxes[b];
     const gap=Math.max(u.min.x-w.max.x,w.min.x-u.max.x,u.min.y-w.max.y,w.min.y-u.max.y,u.min.z-w.max.z,w.min.z-u.max.z);
     if(gap<min){min=gap;closest=[numbers[a],numbers[b],i]}
    }
   }
   checks.push({mode,parts:info.length,samples:1601,min,closest,minFloor,maxStart,maxEnd})
  }
  return {early,checks}
 });
 fs.writeFileSync('launch.json',JSON.stringify(report.early));
 fs.writeFileSync('routes.json',JSON.stringify(report.checks,null,2));
 for(const q of report.checks)console.log(q.mode,q.parts,q.samples,q.min,q.minFloor,q.maxStart,q.maxEnd);
 for(const r of report.checks)assert(r.min>0&&r.minFloor>0&&r.maxStart<.001&&r.maxEnd<.001);
 await p.reload();await p.waitForSelector('#loading',{state:'hidden'});await settled();
 await click('openParts');await p.waitForFunction(()=>atlas.progress>.1);await click('tabPrint');
 await p.waitForFunction(()=>trays.amount>.36);await click('tabParts');
 await p.waitForFunction(()=>trays.amount<.28);await click('tabPrint');await settled();
 assert(await p.evaluate(()=>atlas.progress===1&&trays.amount===1&&jobs.every(j=>j.objects.every(r=>!r.route||!installed(r.n)||r.meshes.every(m=>m.visible&&!m.userData.src.visible)))));
 await click('layerFirst');await settled();await click('tabParts');await settled();
 assert(await p.evaluate(()=>atlas.progress===1&&!trays.amount&&jobs.every(j=>!j.group.visible)&&atlas.items.get(1).meshes.every(m=>m.visible)));
 await click('openParts');await settled();assert(await p.evaluate(()=>!inspecting()));
 await p.setViewportSize({width:390,height:844});await click('openParts');await click('tabPrint');
 await p.waitForFunction(()=>trays.amount>.46);
 await p.screenshot({path:'MobileFlight.png'});
 await click('openParts');await settled();
 assert(await p.evaluate(()=>!inspecting()&&!trays.amount&&jobs.every(j=>!j.group.visible)));
 assert.deepEqual(errors,[]);console.log('PASS · endpoints, air routes, interrupted changes, empty plates, reverse and assembly')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
