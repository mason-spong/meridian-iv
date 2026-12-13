// Assembly and print coordinates are both right handed Z-up millimetres.
// A common pivot for all bodies keeps lettering and color bands registered.
const catalog=/*TRAYS*/;
const jobs=catalog;
const trays={open:false,amount:0,index:2,selected:null,hover:null,towers:true,change:1,last:null};
const sheetZero=v(-20,769,.72);
const tableView={value:0};
Object.assign(trays,{all:true,mode:'pan',offset:v(),play:false,rate:1,hover:null,goal:0});
const printMinutes=Math.round(jobs.filter(j=>!j.partial).reduce((total,j)=>total+j.seconds,0)/60);
const totalLayers=Math.max(...jobs.map(j=>j.cutaway.levels.length));
const layerLimit=()=>trays.all?totalLayers:jobs[trays.index].cutaway.levels.length;
const layerIndex=()=>trays.all?trays.globalLayer:jobs[trays.index].cursor;
const ticket=j=>j.partial?['00','Key & insert']:j.name==='Pair-02-05'?['02+05','Stocks & slide']:j.name==='Pair-03-04'?['03+04','Spindle & feed']:j.name.split('-');
const plateIndex=id=>Math.floor(id/1000)-1;
const pickId=(index,n=999)=>(index+1)*1000+n;
const labels=[];
let sheetGeo,sheetInk,tableLights;

const stockColors=[0xf9f6ed,0x232528,0x082e54,0x5b6579,0xe4bd68,0xa6a9aa];
const trayTitle=row=>atlas.items.get(row.n)?.name||row.name.substring(row.name.indexOf('-')+1).replaceAll('-',' ');
async function unpackJob(str){
 const bytes=typeof str==='string'?openingBytes(str):str;
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()
}
async function loadTrays(){
 await prepareSheet();
 await Promise.all(catalog.map(async j=>{
  j.cursor=j.cutaway.levels.length;
  if(j.paths)j.deposits=new DataView(await unpackJob(j.paths));
  await Promise.all(j.objects.map(async row=>{
   if(!row.extra)return;
   row.samples=[];
   for(const [key,b] of Object.entries(row.extra)){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(await unpackJob(b)),3));
    g.computeVertexNormals();g.computeBoundingBox();
    const mat=new T.MeshStandardMaterial({color:stockColors['WKNBGS'.indexOf(key)],roughness:.54});
    finishPolymer(mat,'z',1,0,j.layer);
    const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;
    row.samples.push(m)
   }
  }))
 }))
}
function printedTower(j){
 const d=j.deposits;
 if(!d)return;
 const tower=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.6}),d.byteLength/12);
 const temp=new T.Object3D(),c=new T.Color();
 for(let k=0;k<tower.count;k++){
  const i=12*k,mm=o=>d.getUint16(i+o,true)*.01;
  const x=mm(0),y=mm(2),u=mm(4),w=mm(6),z=mm(8),line=d.getUint8(i+10)*.01;
  temp.position.set((x+u)/2,(y+w)/2,z-j.layer*.5);
  temp.scale.set(Math.hypot(u-x,w-y)+line*.71,line,j.layer*.98);
  temp.rotation.z=Math.atan2(w-y,u-x);temp.updateMatrix();
  tower.setMatrixAt(k,temp.matrix);tower.setColorAt(k,c.set(stockColors[d.getUint8(i+11)]))
 }
 tower.computeBoundingSphere();
 // At plate scale each 0.2 mm layer is subpixel. Find repeating four-layer
 // cycles in the slicer output. Keep transitions, base, and exposed paths
 // exact. Only a buried repeat can use a single thicker representative.
 const ends=[0],height=i=>d.getUint16(i*12+8,true);
 for(let i=1;i<tower.count;i++)if(height(i)!==height(i-1))ends.push(i);
 ends.push(tower.count);
 const repeats=l=>{
  if(l<4||ends[l+1]-ends[l]!==ends[l-3]-ends[l-4])return false;
  for(let i=ends[l],r=ends[l-4];i<ends[l+1];i++,r++){
   const a=i*12,b=r*12;
   if(d.getUint32(a)!==d.getUint32(b)||d.getUint32(a+4)!==d.getUint32(b+4)||
      d.getUint16(a+10)!==d.getUint16(b+10)||height(i)-height(r)!==Math.round(400*j.layer))return false
  }
  return true
 };
 const spans=[],prefix=[0],cut=new Map();
 let maxCap=0;
 for(let l=0;l<ends.length-1;){
  const start=l;
  let stop=l;
  while(stop<ends.length-1&&stop<l+8&&repeats(stop))stop++;
  // Never compact a partial cycle or a change of deposition pattern.
  l+=stop-start>=8?8:stop-start>=4?4:1;
  const n=prefix[start];
  spans.push([ends[start],ends[start+1],l-start]);
  for(let r=start;r<l;r++)prefix[r]=n;
  prefix[l]=n+ends[start+1]-ends[start]
 }
 for(let l=1;l<ends.length;l++){
  let base=Math.max(0,l-4);
  while(base&&prefix[base]===prefix[base-1])base--;
  cut.set(ends[l],[prefix[base],ends[base]]);
  maxCap=Math.max(maxCap,ends[l]-ends[base])
 }
 const make=n=>{
  const m=new T.InstancedMesh(tower.geometry,tower.material,n);
  m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*n),3);
  m.boundingSphere=tower.boundingSphere.clone();return m
 };
 const body=make(prefix.at(-1)),cap=make(maxCap);
 function copy(m,to,a,b){
  m.instanceMatrix.array.set(tower.instanceMatrix.array.subarray(16*a,16*b),16*to);
  m.instanceColor.array.set(tower.instanceColor.array.subarray(3*a,3*b),3*to)
 }
 let offset=0;
 for(const [a,b,layers] of spans){
  copy(body,offset,a,b);
  const extra=j.layer*(layers-1),buf=body.instanceMatrix.array;
  for(let i=a;i<b;i++,offset++){buf[offset*16+10]+=extra;buf[offset*16+14]+=extra*.5}
 }
 const group=new T.Group();group.name='Prime tower';group.count=tower.count;
 for(const m of [tower,body,cap]){m.castShadow=m.receiveShadow=true;group.add(m)}
 let previous=-1;
 group.display=detail=>{
  group.visible=trays.towers&&group.count>0;
  if(!group.visible)return;
  tower.visible=detail;body.visible=!detail&&body.count>0;cap.visible=!detail;
  if(detail){tower.count=group.count;return}
  if(previous===group.count)return;
  const [count,first]=cut.get(group.count);
  body.count=count;body.visible=count>0;
  cap.count=group.count-first;copy(cap,0,first,group.count);
  cap.instanceMatrix.needsUpdate=cap.instanceColor.needsUpdate=true;
  previous=group.count
 };
 return group
}
// An illustrative textured sheet in the same millimetre coordinate system
// as the sliced paths. No external plate model or manufacturer artwork.
function prepareSheet(){
 const outline=new T.Shape();
 outline.moveTo(4,-14);
 outline.lineTo(326,-14);outline.quadraticCurveTo(332,-14,332,-8);
 outline.lineTo(332,322);outline.quadraticCurveTo(332,328,326,328);
 outline.lineTo(4,328);outline.quadraticCurveTo(-2,328,-2,322);
 outline.lineTo(-2,-8);outline.quadraticCurveTo(-2,-14,4,-14);
 sheetGeo=new T.ExtrudeGeometry(outline,{depth:.72,bevelEnabled:false,curveSegments:8});
 sheetGeo.translate(0,0,-.72);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=3072;
 const ctx=canvas.getContext('2d');ctx.scale(canvas.width/335,canvas.height/342.5);
 ctx.translate(2.5,328);ctx.strokeStyle=ctx.fillStyle='#fff';
 ctx.lineWidth=.36;ctx.textBaseline='middle';
 ctx.font='bold 4px system-ui';ctx.fillText('M E R I D I A N    /    0 4',5,7);
 ctx.textAlign='right';ctx.font='bold 3.5px system-ui';ctx.fillText('TEXTURED   ·   PEI',325,7);
 ctx.beginPath();
 for(let i=-20;i<=20;i++){
  const x=165+5*i;ctx.moveTo(x,5);ctx.lineTo(x,i%5?7:10);
 }
 ctx.stroke();
 // Light compass mark remains visible through the empty center.
 ctx.translate(165,-160);ctx.lineWidth=.9;ctx.beginPath();
 ctx.arc(0,0,34,0,Math.PI*2);ctx.stroke();
 ctx.beginPath();
 for(let i=0;i<16;i++){
  const a=Math.PI*i/8,r=i%2?8:i%4?17:30;
  ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r)
 }
 ctx.closePath();ctx.fill();
 sheetInk=new T.CanvasTexture(canvas);sheetInk.anisotropy=4
}
function newSheet(){
 const mat=new T.MeshStandardMaterial({color:0xab9061,roughness:.57,metalness:.33});
 mat.onBeforeCompile=s=>{
  s.uniforms.sheetKind=plateFinish;s.uniforms.inkMap={value:sheetInk};
  s.vertexShader='varying vec3 sheetCoord;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n sheetCoord=position;');
  s.fragmentShader='varying vec3 sheetCoord;uniform float sheetKind;uniform sampler2D inkMap;\n'+surfaceGLSL.slice(surfaceGLSL.indexOf('vec2 randPair'),surfaceGLSL.indexOf('vec4 stackAt'))+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 uv=sheetCoord.xy;
   float pitchMM=max(length(dFdx(uv)),length(dFdy(uv)));
   vec2 fine=grainAt(uv*9.)*.7+grainAt(uv*21.+11.)*.38;
   vec2 coarse=grainAt(uv*1.42)*.53+grainAt(uv*.44+5.3)*.24;
   float micro=1.-smoothstep(.04,.34,pitchMM);
   float macro=1.-smoothstep(.44,2.4,pitchMM);
   vec2 grit=fine*micro+coarse*macro;
   float marking=texture2D(inkMap,(uv+vec2(2.5,14.5))/vec2(335.,342.5)).a;
   if(sheetKind<.5){
    diffuseColor.rgb*=.87+.16*grit.x+.03*coarse.x;
   }else{
    diffuseColor.rgb=vec3(.056,.062,.076);
    if(sheetKind>1.5)diffuseColor.rgb+=.034*(1.+cos(vec3(0.,2.09,4.18)+uv.x*.21+uv.y*.19+cameraPosition.x*.01));
   }
   if(sheetCoord.z<-.01)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.20,.14),.53);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.89,.78),marking*(uv.y<0.?.92:uv.x<5.?.68:.18));
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   if(sheetKind<.5){
    normal=normalize(normal+mat3(viewMatrix)*vec3(grit*.34,0.));
    roughnessFactor=clamp(.56+.105*grit.y,.32,.73);
   }`);
 };
 const m=new T.Mesh(sheetGeo,mat);m.receiveShadow=true;return m
}
// Keep the sliced bead data compressed until the first layer preview.
function needPaths(j){
 if(j.trace||j.pending)return;
 j.pathError=false;
 j.pending=layerSource(jobs.indexOf(j)).then(unpackJob).then(buf=>{
  j.trace=new DataView(buf)
 }).catch(e=>{
  j.pathError=true;trays.play=false;console.error(e)
 }).finally(()=>{j.pending=null;updateTime();request()});
}
function makeRoads(j,capacity){
 // Instanced extrusion sections. No scene node or matrix per segment.
 const g=new T.InstancedBufferGeometry().copy(new T.BoxGeometry());
 const add=(name,n)=>{
  const attr=new T.InstancedBufferAttribute(new Float32Array(capacity*n),n).setUsage(T.DynamicDrawUsage);
  g.setAttribute(name,attr);return attr
 };
 const xy=add('endpoints',4),zw=add('layerTool',4);
 const mat=new T.MeshStandardMaterial({roughness:.49});
 mat.onBeforeCompile=s=>{
  s.uniforms.filaments={value:stockColors.map(c=>new T.Color(c))};
  s.vertexShader='attribute vec4 endpoints,layerTool;uniform vec3 filaments[6]; varying vec3 trackColor;varying float beadU;\n'+s.vertexShader
   .replace('#include <beginnormal_vertex>',`vec2 delta=endpoints.zw-endpoints.xy;
   float len=max(length(delta),.0001);
   vec2 along=delta/len,crossTrack=vec2(-along.y,along.x);
   vec3 objectNormal=vec3(along*normal.x+crossTrack*normal.y,normal.z);`)
   .replace('#include <begin_vertex>',`trackColor=filaments[int(layerTool.w)];beadU=position.y*2.;
    vec3 transformed=vec3(.5*(endpoints.xy+endpoints.zw)+along*position.x*(len+layerTool.z*.66)+crossTrack*position.y*layerTool.z,layerTool.x+(position.z-.5)*layerTool.y);`);
  s.fragmentShader='varying vec3 trackColor;varying float beadU;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    diffuseColor.rgb=trackColor*(1.-.15*pow(abs(beadU),6.)*(1.-smoothstep(.35,1.6,fwidth(beadU))));`)
 };
 // Vertex shader places beads anywhere on the sheet, outside the unit box.
 const half=j.cutaway.levels.at(-1)*.5;
 g.boundingSphere=new T.Sphere(v(165,160,half),Math.hypot(170,165,half));
 const m=new T.Mesh(g,mat);m.name='Sliced layers';m.receiveShadow=true;
 if(j.beads){const old=j.beads.mesh;old.removeFromParent();old.geometry.dispose();old.material.dispose()}
 j.group.add(m);
 return j.beads={mesh:m,xy,zw,capacity}
}
function drawLayers(j,k,close){
 const {levels,index}=j.cutaway;
 const last=k===levels.length;
 if(j.tower){
  j.tower.count=last?j.deposits.byteLength/12:j.towerEnds[k]
 }
 if(k===0||last||!j.trace){
  if(j.beads)j.beads.mesh.visible=false;
  j.lastK=-1;
  j.plane.constant=last?1e4:j.origin.z+(levels[k-1]||0);
  if(k&&!last&&!j.trace&&!j.pathError)needPaths(j);
  return
 }
 if(j.lastK===k&&j.detail===close)return;
 const data=j.trace;
 // Bound work per frame. Expose recent toolpaths above the clipped shell.
 let lo=k-1;
 while(lo>0&&lo>k-(close?12:3)&&index[k]-index[lo-1]<(close?116000:19000))lo--;
 j.plane.constant=j.origin.z+(levels[lo-1]||-.01);
 const max=(index[k]-index[lo])/4;
 let b=j.beads;
 if(!b||b.capacity<max)b=makeRoads(j,2**Math.ceil(Math.log2(Math.max(64,max))));
 let n=0,x=0,y=0,w=0,tool=0;
 for(let l=lo;l<k;l++){
  const z=levels[l],h=z-(levels[l-1]||0);
  for(let p=index[l];p<index[l+1];){
   const dx=data.getInt16(p,true);
   if(dx===-32768){
    x=data.getUint16(p+2,true);y=data.getUint16(p+4,true);
    w=data.getUint8(p+6)*.01;tool=data.getUint8(p+7);p+=8;continue
   }
   const u=x+dx,vv=y+data.getInt16(p+2,true);
   b.xy.setXYZW(n,x*.025,y*.025,u*.025,vv*.025);
   b.zw.setXYZW(n++,z,h,w,tool);x=u;y=vv;p+=4;
  }
 }
 for(const a of [b.xy,b.zw]){
  a.clearUpdateRanges();if(n)a.addUpdateRange(0,4*n);a.needsUpdate=true
 }
 b.mesh.visible=n>0;b.mesh.geometry.instanceCount=n;
 j.lastK=k;j.detail=close
}
function prepareJob(job,i){
 if(job.group)return;
 const group=job.group=new T.Group();scene.add(group);group.visible=false;
 job.origin=sheetZero.clone();
 job.plane=new T.Plane(v(0,0,-1),1e4);
 job.sheet=newSheet();group.add(job.sheet);job.picks=[];
 job.tower=printedTower(job);
 if(job.tower){
  group.add(job.tower);job.towerEnds=[0];let k=0;
  for(const z of job.cutaway.levels){
   while(k<job.tower.count&&job.deposits.getUint16(k*12+8,true)<=z*100+.01)k++;
   job.towerEnds.push(k)
  }
 }
 for(const row of job.objects){
  row.box=new T.Box3(v(...row.lo),v(...row.hi));
  row.pickBox=row.box.clone().expandByScalar(.05);
  row.mid=row.box.getCenter(v());row.q=new T.Quaternion();
  row.offset=v();row.meshes=[];
  if(row.rot){
   row.q.setFromEuler(new T.Euler(...row.rot.map(x=>x*Math.PI/180),'ZYX'));
   row.offset.set(...row.offsetData)
  }
  row.local=row.mid.clone().sub(row.offset).applyQuaternion(row.q.clone().invert());
  for(const src of row.samples||atlas.items.get(row.n).meshes){
   const mat=src.material.clone();mat.onBeforeCompile=src.material.onBeforeCompile;
   mat.customProgramCacheKey=src.material.customProgramCacheKey.bind(src.material);
   mat.clippingPlanes=[job.plane];mat.clipShadows=true;mat.side=T.DoubleSide;mat.transparent=false;mat.opacity=1;
   const m=new T.Mesh(src.geometry,mat);
   m.userData.row=row;m.userData.src=src;
   m.castShadow=m.receiveShadow=true;row.meshes.push(m);job.picks.push(m);group.add(m)
  }
 }
}
const stockName={'#FFFFFF':'White','#000000':'Black','#042F56':'Dark Blue','#5B6579':'Blue Grey','#E4BD68':'Gold','#A6A9AA':'Silver'};
function recipe(row,j){
 const c=row.settings;
 const field=(name,value)=>'<div class="recipeRow"><span>'+name+'</span><b>'+value+'</b></div>';
 const range=c.ranges.map(([a,b,d,w])=>field(a+'–'+b+' mm',[d&&d+' infill',w&&w+' walls'].filter(Boolean).join(', '))).join('');
 const note=row.n===41?'Print wheel down. Watch the narrow upper shaft for wobble or nozzle contact above 160 mm. Check straightness before assembly.':'';
 return (note?'<span class="printNote">'+note+'</span>':'')+c.colors.map(([color,name])=>'<div class="spool"><i style="background:'+color+'"></i>PLA '+name+' · '+(stockName[color.toUpperCase()]||color)+'</div>').join('')+
 '<div class="recipeData">'+field('Nozzle',j.nozzle.toFixed(1)+' mm')+field('Layer height',j.layer.toFixed(2)+' mm')+
 field('Outer line',c.width+' mm')+field('Walls',c.loops)+field('Infill',c.density+' '+c.pattern)+
 field('Outer wall',c.speed+' mm/s')+field('Top / bottom',c.top+' / '+c.bottom+' layers')+
 field('Foot correction',c.foot+' mm')+field('Printed height',row.hi[2].toFixed(2)+' mm')+
 (range?'<details><summary>Reinforced layers · '+c.ranges.length+'</summary>'+range+'</details>':'')+'</div>'
}
function partSettings(n){
 const el=$('#partRecipe');el.replaceChildren();
 const j=jobs.find(j=>j.objects.some(o=>o.n===n));

 if(!j)return;
 el.innerHTML='<button>Plate '+ticket(j).join(' · ')+' ↗</button>'+recipe(j.objects.find(o=>o.n===n),j);
 el.querySelector('button').onclick=()=>toggleTrays(true);el.scrollTop=0;
 $('#itemDetail').scrollTop=0
}
function updateTime(){
 const k=layerIndex(),max=layerLimit(),j=jobs[trays.index],bar=$('#layerBar');
 bar.max=max;bar.value=k;bar.style.setProperty('--position',100*k/max+'%');
 textAt('#layerRead','Layer '+k+' / '+max);
 const active=trays.all?jobs:[j];
 const msg=active.some(o=>o.pathError)?'Retry layer':active.some(o=>o.pending)?'Loading…':'';
 textAt('#layerHeight',msg?msg:trays.all?Math.round(k*100/max)+'%':(j.cutaway.levels[k-1]||0).toFixed(2)+' mm');
 $('#layerBack').disabled=k===0;$('#layerNext').disabled=k===max;
 const btn=$('#playLayers'),label=trays.play?'Pause build':'Play build';
 if(btn.title!==label){
  btn.innerHTML='<svg viewBox="0 0 20 20"><path d="'+(trays.play?'M4 3h4v14H4zM12 3h4v14h-4z':'M5 2l13 8-13 8z')+'"/></svg>';
  btn.setAttribute('aria-label',label);btn.title=label
 }
 textAt('#playRate',trays.rate+'×')
}
function seekLayer(k,auto=false){
 const t=trays;k=lim(Math.round(k),0,layerLimit());
 if(!auto||k===layerLimit())t.play=false;
 if(t.all)t.globalLayer=k;
 jobs.forEach((j,i)=>{if(t.all||i===t.index){
  j.cursor=Math.min(k,j.cutaway.levels.length);
  if(j.cursor>0&&j.cursor<j.cutaway.levels.length)needPaths(j)
 }});
 updateTime();request()
}
function togglePlayback(){
 const t=trays;
 if(t.play)t.play=false;
 else{
  if(layerIndex()===layerLimit())seekLayer(0);
  jobs.forEach((j,i)=>{if(t.all||t.index===i)needPaths(j)});
  t.play=true;t.clock=performance.now();t.frame=layerIndex()
 }
 updateTime();request()
}
function mountTrays(){
 const sel=$('#traySelect');
 trays.globalLayer=totalLayers;
 tableLights=scene.children.filter(l=>l.isDirectionalLight&&l.castShadow).map(l=>{
  const c=l.shadow.camera;
  return {l,target:l.target.position.clone(),offset:l.position.clone().sub(l.target.position),x:c.right,y:c.top,far:c.far}
 });
 for(const j of catalog)for(const row of j.objects)row.offsetData=row.offset;
 installMenu();
 $('#tabPrint').onclick=()=>toggleTrays(true);$('#tabParts').onclick=()=>toggleTrays(false);
 sel.onchange=e=>{
  const key=e.target.value;
  if(key==='all')return showTable();
  switchPlate(+key)
 };
 $('#prevTray').onclick=()=>switchPlate(trays.all?jobs.length-1:trays.index-1);
 $('#nextTray').onclick=()=>switchPlate(trays.all?0:trays.index+1);
 $('#trayTop').onclick=()=>setTrayCamera('top');
 $('#trayFit').onclick=showTable;
 $('#trayDrag').onclick=()=>{trays.mode=trays.mode==='pan'?'orbit':'pan';trayUI()};
 $('#trayTower').onclick=()=>{trays.towers=!trays.towers;updateTrayControls();request()};
 $('#layerBar').oninput=e=>seekLayer(+e.target.value);
 $('#layerBack').onclick=()=>seekLayer(layerIndex()-1);
 $('#layerNext').onclick=()=>seekLayer(layerIndex()+1);
 $('#layerFirst').onclick=()=>seekLayer(0);
 $('#layerLast').onclick=()=>seekLayer(layerLimit());
 $('#playLayers').onclick=togglePlayback;
 $('#playRate').onclick=()=>{const t=trays;t.rate=t.rate===4?.25:t.rate===.25?1:t.rate*2;updateTime()};
}
function installMenu(){
 const sel=$('#traySelect'),box=$('#plateTags');
 labels.length=0;box.replaceChildren();sel.replaceChildren();
 sel.add(new Option('All plates','all'));
 for(const [i,j] of jobs.entries()){
  sel.add(new Option(ticket(j).join(' · '),i));
  const b=document.createElement('button');b.innerHTML='<b>'+ticket(j)[0]+'</b><span>'+ticket(j)[1]+'</span>';
  b.title='Go to '+j.name;b.onclick=()=>switchPlate(i);labels.push(b);box.append(b)
 }
}
function arrange(){
 jobs.forEach((j,i)=>{
  prepareJob(j,i);
  const row=Math.floor(i/4),count=Math.min(jobs.length-row*4,4);
  j.origin.copy(sheetZero).add(v((i%4-(count-1)/2)*392,(1.5-row)*411,0));
  for(const row of j.objects)if(!row.route)bindRoute(row,j)
 })
}
function resetBoard(){
 clearPan();trays.offset.setScalar(0);state.home=false;trays.selected=trays.hover=null;
}
function toggleTrays(on){
 const t=trays;if(on===t.open)return;
 t.open=on;t.play=false;t.hover=null;t.focusOnArrival=false;
 startFlight((on&&atlas.progress===1)||t.amount?'tray':'explode');
 document.body.classList.toggle('printingView',on);
 $('#tabParts').setAttribute('aria-pressed',!on);$('#tabPrint').setAttribute('aria-pressed',on);
 if(on){
  t.from={az:state.az,el:state.el,home:state.home,zoom:state.zoom,panX:state.panX,panY:state.panY};
  arrange();
  // Finish releasing any engaged joints before free flight.
  if(atlas.progress<1)setSpread(1);
  atlas.solo=false;atlas.centered=false;updateInspector();
  const index=atlas.selected?jobs.findIndex(j=>j.objects.some(r=>r.n===atlas.selected)):-1;
  atlas.hover=0;resetBoard();t.all=index<0;
  if(index>=0)t.index=index;
  t.focusOnArrival=index>=0&&t.amount<1;
  if(atlas.progress===1){state.az=t.all?0:-.16;state.el=t.all?1.22:1.055}
  trayUI()
 }else{Object.assign(state,t.from)}
 refreshLayout();request()
}
function showTable(){
 if(trays.amount===1)startFlight();
 trays.focusOnArrival=false;resetBoard();trays.all=true;trays.play=false;
 state.az=0;state.el=1.22;
 const changed=jobs.some(j=>j.cursor!==Math.min(trays.globalLayer,j.cutaway.levels.length));
 if(changed)trays.globalLayer=jobs[trays.index].cursor===jobs[trays.index].cutaway.levels.length?totalLayers:jobs[trays.index].cursor;
 seekLayer(trays.globalLayer);trayUI()
}
function switchPlate(i){
 const t=trays;
 if(t.amount===1)startFlight();else t.focusOnArrival=true;
 resetBoard();
 t.index=(i+jobs.length)%jobs.length;t.all=false;t.play=false;
 state.el=Math.max(.5,state.el);trayUI();request()
}
function setTrayCamera(name){
 if(trays.amount===1)startFlight();
 resetBoard();
 [state.az,state.el]=name==='home'?(trays.all?[0,1.22]:[-.16,1.055]):angles[name]||[-.16,1.055];
 state.el=Math.max(.09,state.el);trayUI();request()
}
function updateTrayControls(){
 const t=trays,j=jobs[t.index];
 $('#trayTower').disabled=false;
 $('#trayTower').setAttribute('aria-pressed',t.towers);
 textAt('#trayDrag',t.mode==='pan'?'Pan':'Orbit');
 $('#trayDrag').setAttribute('aria-pressed',t.mode==='orbit');
 textAt('#trayFit',t.all?'Fit all':'All plates');
 for(const [i,b] of labels.entries())b.setAttribute('aria-current',!t.all&&i===t.index?'true':'false')
}
function trayUI(){
 const t=trays,j=jobs[t.index],r=t.all?null:j.objects.find(o=>o.n===t.selected);
 $('#traySelect').value=t.all?'all':t.index;
 $('#trayInfo').textContent=t.all?'Production only · '+Math.floor(printMinutes/60)+' h '+printMinutes%60+' min':j.partial?'00 · Key and insert only. Time includes samples.':j.nozzle+' mm nozzle · '+j.layer.toFixed(2)+' mm layers · '+j.grams.toFixed(1)+' g · '+j.hours.replace(/ \d+s$/,'')+' · Supports off'+(j.tower?' · '+j.towerMass.toFixed(1)+' g tower':'');
 const list=$('#trayList'),detail=$('#trayRecipe');list.replaceChildren();detail.replaceChildren();detail.hidden=!r;list.hidden=!!r;
 if(r){
  detail.innerHTML='<button>‹ Plate '+ticket(j)[0]+'</button><h4>'+idLabel(r.n)+' · '+trayTitle(r)+'</h4>'+recipe(r,j);
  detail.querySelector('button').onclick=()=>switchPlate(t.index);detail.scrollTop=0
 }else for(const [i,row] of (t.all?jobs:j.objects).entries()){
  const b=document.createElement('button');
  if(t.all){
   const [id,name]=ticket(row);
   b.innerHTML='<span>'+id+'</span>'+name+'<i>'+(row.partial?'Full job · ':'')+row.hours.replace(/ \d+s$/,'')+'</i>';
   b.onclick=()=>switchPlate(i)
  }else{
   b.dataset.id=row.n;b.innerHTML='<span>'+idLabel(row.n)+'</span>'+trayTitle(row);
   b.onclick=()=>selectPrint(pickId(t.index,row.n))
  }
  b.onmouseenter=()=>{t.hover=t.all?pickId(i):pickId(t.index,row.n);request()};
  b.onmouseleave=()=>{t.hover=null;request()};
  list.append(b)
 }
 list.scrollTop=0;updateTrayControls();updateTime()
}
function pickTray(x,y){
 if(trays.amount<1)return null;
 const t=trays;
 ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera);
 let near=Infinity,id=null;
 for(const [i,j] of jobs.entries()){
  const hit=ray.intersectObject(j.sheet,false)[0];
  if(hit&&hit.distance<near){near=hit.distance;id=pickId(i)}
  // At rest the job transform is translation only. Reject whole parts
  // before triangle tests, preserving the exact hit and cut-plane rules.
  const localRay=ray.ray.clone(),candidates=[];
  localRay.origin.sub(j.origin);
  for(const row of j.objects)if(row.meshes[0]?.visible&&localRay.intersectsBox(row.pickBox))candidates.push(...row.meshes);
  for(const h of ray.intersectObjects(candidates,false)){
   if(!h.object.visible||h.distance>=near)continue;
   if(h.point.z>j.plane.constant+.001){
    if(j.cursor===0||h.object.userData.row.lo[2]>=j.plane.constant-j.origin.z+2.5)continue;
    const pt=ray.ray.intersectPlane(j.plane,v());
    if(!pt)continue;
    const b=h.object.userData.row.box,q=pt.sub(j.origin);
    if(q.x<b.min.x||q.x>b.max.x||q.y<b.min.y||q.y>b.max.y)continue
   }
   near=h.distance;id=pickId(i,h.object.userData.row.n);break
  }
 }
 return id
}
function selectPrint(id){
 const t=trays;
 if(id===null)return;
 const i=plateIndex(id),n=id%1000;
 if(n===999)return switchPlate(i);
 const previous=!t.all&&i===t.index?t.selected:null;
 if(t.all||i!==t.index){t.index=i;t.all=false;t.play=false}
 startFlight();resetBoard();t.selected=previous===n?null:n;trayUI();request()
}
function boardKey(e,k){
 if(k==='escape'){
  if(trays.selected!==null)switchPlate(trays.index);
  else if(!trays.all)showTable();else toggleTrays(false)
 }
 if(e.target.matches('input,select')||k===' '&&e.target.matches('button'))return;
 const key={r:()=>setTrayCamera('home'),a:showTable,' ':togglePlayback,arrowright:()=>$('#nextTray').click(),arrowleft:()=>$('#prevTray').click(),arrowup:()=>seekLayer(layerIndex()+1),arrowdown:()=>seekLayer(layerIndex()-1)};
 if(key[k]){e.preventDefault();key[k]()}
}
function advanceTrays(dt){
 const t=trays;
 if(t.open&&atlas.progress===1&&t.amount===0&&!flight?.crossing){
  startFlight('tray');state.az=t.all?0:-.16;state.el=t.all?1.22:1.055
 }
 transferStep(dt);
 if(t.open&&t.amount===1&&t.play){
  const now=performance.now();
  if(jobs.every((j,i)=>!t.all&&i!==t.index||j.trace)){
   t.frame+=Math.min(.1,(now-t.clock)/1000)*t.rate*Math.max(12,layerLimit()/20);
   if(Math.floor(t.frame)!==layerIndex())seekLayer(Math.floor(t.frame),true)
  }
  t.clock=now;fxPose.busy=true
 }
}
function setLights(u){
 tableView.value=u;
 for(const s of tableLights){
  const c=s.l.shadow.camera,center=s.target.clone().lerp(v(145,1335,55),u);
  s.l.target.position.copy(center);
  const off=s.offset.clone();if(s.l===lamp)off.applyAxisAngle(axisZ,lightAngle.value);
  s.l.position.copy(center).addScaledVector(off,1+3.8*u);
  c.right=s.x+(1200-s.x)*u;c.left=-c.right;c.top=s.y+(1200-s.y)*u;c.bottom=-c.top;
  c.far=s.far+3800*u;c.updateProjectionMatrix()
 }
}
function poseTrays(){
 const t=trays,u=t.amount,travel=transferCamera(u);
 // The desk and the travelling print meshes live outside the bench group.
 // Remove the entire bench from color, depth and shadow passes once the
 // camera reaches the plates. Only the non-printable wax stays behind.
 world.visible=travel<1;
 if(!u){
  if(tableView.value)setLights(0);
  if(jobs[0].group?.visible)for(const j of jobs)j.group.visible=false
  return
 }
 setLights(travel);
 for(const [i,j] of jobs.entries()){
  const group=j.group;group.visible=true;group.position.copy(j.origin);
  // Reveal non-installed spares and towers at the destination. Refill
  // any layer cutaway before lifting actual parts on the return trip.
  const build=ease((u-land)/.04);
  const k=Math.round(j.cutaway.levels.length+(j.cursor-j.cutaway.levels.length)*ease((u-.935)/.065));
  drawLayers(j,k,!t.all&&i===t.index);
  if(j.tower){
   if(u<.935)j.tower.count=j.towerEnds[Math.round(build*j.cutaway.levels.length)];
   j.tower.display(scale*renderer.getPixelRatio()*j.layer>=1)
  }
  j.sheet.material.emissive.setHex(t.hover===pickId(i)?0x261805:0);
  for(const row of j.objects){
   const carried=!!row.route&&installed(row.n),moving=carried&&u<land;
   if(moving)routePose(row,row.meshes[0].userData.src,u);
   for(const m of row.meshes){
    if(carried)m.userData.src.visible=false;
    m.visible=k>0&&(carried||build>0);
    if(moving){
     const r=row.route;
     m.quaternion.copy(r.orient);
     m.position.copy(row.local).applyQuaternion(m.quaternion).negate().add(r.point).sub(j.origin)
    }else{
     m.quaternion.copy(row.q);m.position.copy(row.offset)
    }
    if(!carried){
     if(!row.sparePlane)row.sparePlane=new T.Plane(v(0,0,-1),1e4);
     row.sparePlane.constant=Math.min(j.plane.constant,j.origin.z+row.hi[2]*build+.001);
     m.material.clippingPlanes[0]=row.sparePlane
    }else m.material.clippingPlanes[0]=j.plane;
    m.material.emissive.setHex(t.hover===pickId(i,row.n)?0x9b5913:0);m.material.emissiveIntensity=.32
   }
  }
 }
}
function boardFrame(x,y){
 const t=trays,j=jobs[t.index],r=!t.all&&j.objects.find(o=>o.n===t.selected);
 const wide=t.all||t.focusOnArrival;
 const box=wide?new T.Box3(v(-608,166,-1),v(938,956,228)):r?r.box:new T.Box3(v(-16,-38,-1),v(346,337,Math.max(...j.objects.map(o=>o.hi[2]))));
 const dim=box.getSize(v()),center=box.getCenter(v()).add(wide?sheetZero:j.origin);
 const extent=a=>Math.max(34,Math.abs(a.x)*dim.x+Math.abs(a.y)*dim.y+Math.abs(a.z)*dim.z)*(wide?1.045:r?1.5:1.095);
 return {center,w:extent(x),h:extent(y)}
}
function frameTray(x,y,target){
 const b=boardFrame(x,y);target.copy(b.center).add(trays.offset);return [b.w,b.h]
}
function holdBoard(){
 if(!flight||!prevLook||!trays.amount)return;
 state.az=prevLook.az;state.el=prevLook.el;flight=null;trays.focusOnArrival=false;
 const x=v(1).applyQuaternion(camera.quaternion),y=v(0,1).applyQuaternion(camera.quaternion);
 const b=boardFrame(x,y);
 trays.offset.copy(prevLook.target).sub(b.center);
 state.zoom=prevLook.scale/Math.min(layout.w/b.w,layout.h/b.h)
}
function moveBoard(dx,dy){
 const x=v(1).applyQuaternion(camera.quaternion),y=v(0,1).applyQuaternion(camera.quaternion);
 trays.offset.addScaledVector(x,-dx/scale).addScaledVector(y,dy/scale);
 request()
}
function zoomBoard(f,x,y){
 const z=lim(state.zoom*f,.2,180),q=1-state.zoom/z;
 moveBoard((layout.x-x)*q,(layout.y-y)*q);state.zoom=z
}
function dragBoard(e,point,dx,dy){
 const t=trays;
 if(pointers.size>=2){
  const o=[...pointers.values()].find(a=>a!==point);
  const prev=Math.max(3,Math.hypot(point.x-o.x,point.y-o.y)),next=Math.max(3,Math.hypot(e.clientX-o.x,e.clientY-o.y));
  zoomBoard(next/prev,(point.x+o.x)/2,(point.y+o.y)/2);moveBoard(dx/2,dy/2)
 }else if((t.mode==='pan')!==!!(e.shiftKey||e.buttons&6))moveBoard(dx,dy);
 else{
  state.az-=dx*.006;state.el=lim(state.el+dy*.006,.09,Math.PI/2-.00001)
 }
 t.hover=null;point.x=e.clientX;point.y=e.clientY;request()
}
function placeTags(){
 const t=trays;
 $('#plateTags').classList.toggle('small',scale*390<120);
 const frame=$('#explorer').getBoundingClientRect();
 const top=Math.max(8,$('#benchTop').getBoundingClientRect().bottom+4);
 const placed=[];
 for(const [i,j] of jobs.entries()){
  const pt=v(165,-25,1).add(j.origin).project(camera);
  const x=(pt.x+1)*innerWidth/2,y=(1-pt.y)*innerHeight/2,b=labels[i];
  b.hidden=t.amount<.96||Math.abs(pt.z)>1||y<top||y>innerHeight||x<0||x>innerWidth||scale*390<48||state.el<.32||(!t.all&&i===t.index&&scale>2);
  if(!b.hidden)placed.push({b,x,y})
 }
 // Read after showing all candidates to keep layout work to a single pass.
 const used=[frame];
 for(const a of placed){
  const {b,x,y}=a,w=b.offsetWidth/2+3,h=b.offsetHeight/2+3;
  a.hide=x-w<1||x+w>innerWidth||y-h<top||y+h>innerHeight||
   used.some(r=>x+w>r.left&&x-w<r.right&&y+h>r.top&&y-h<r.bottom);
  if(!a.hide)used.push({left:x-w,right:x+w,top:y-h,bottom:y+h})
 }
 for(const {b,x,y,hide} of placed){
  b.hidden=hide;
  if(!hide){b.style.left=x+'px';b.style.top=y+'px'}
 }
}

