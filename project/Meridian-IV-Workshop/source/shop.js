// Workshop geometry and movement use the machine's own X/Y/Z datums.
const kitRows=/*KIT*/,extraPick=[],kit=[],fxPose={busy:false,exchange:0,depth:-.1,dial:-.1,collar:1.5625,key:0,clip:1,table:25,blank:0};
const shop={target:25,open:'',hot:'',at:0,nodes:{},cleared:false};
let surfaceDesk,flight,prevLook;
const ease=t=>{t=lim(t,0,1);return t*t*(3-2*t)};
async function loadKit(payload){
 const positions=await inflate(payload);
 const colors={W:0xf9f6ed,K:0x232528,N:0x132f52,B:0x5b6579,S:0xa6a9aa,G:0xe4bd68};
 for(const [num,col,start,count] of kitRows){
  const verts=new Float32Array(positions,start*4,count);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(verts,3));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  const mat=new T.MeshStandardMaterial({color:colors[col],roughness:.5});
  // The new kit uses print-axis layer relief. The legacy components keep their sliced maps.
  const axis=num===60||num===140?'y':num===1||num>=80&&num<=87||num>=100&&num<120&&num%10!==0&&num%10!==4?'z':'x';
  // All colors of one part share the same build plane, including inlays.
  const sign=[40,103,113].includes(num)?-1:1,uv={x:'yz',y:'xz',z:'xy'}[axis];
  mat.roughness=({N:.66,B:.45,G:.36,S:.40})[col]||.47;
  mat.metalness=['G','S'].includes(col)?.125:0;
  finishPolymer(mat,axis,sign,()=>Math.min(...kit.filter(m=>m.userData.num===num).map(m=>sign*m.geometry.boundingBox[sign>0?'min':'max'][axis])));
  const m=new T.Mesh(g,mat);
  if(num===140)m.userData.rest=g.attributes.position.array.slice();
  Object.assign(m.userData,{num,i:num===1?-1001:-num});m.castShadow=m.receiveShadow=true;kit.push(m);extraPick.push(m);
 }
}
function mountKit(){
 // Reuse the original scene node so inspection, picking and animation all
 // reference one mesh. The replacement shares the stock mounting datums.
 for(const m of [...kit]){
  const n=m.userData.num;
  if(n===40||n>=80&&n<=87){
   const dest=pieces.find((q,i)=>parseInt(entries[q.userData.i].part)===n&&(n!==40||bodies[i].color==="G"));
   dest.geometry=m.geometry;
   if(n===40)dest.material=m.material;
   kit.splice(kit.indexOf(m),1);extraPick.splice(extraPick.indexOf(m),1)
  }else world.add(m)
 }
 // The leading edge is 6 mm in front of bed 01. The desktop extends away from the operator.
 const board=new T.BoxGeometry(6000,4500,1);
 // One deterministic, mipmapped noise tile. Channels are independent so the
 // different growth scales can share texture fetches, even on the phone.
 const grainBytes=new Uint8Array(256*256*4);
 let seed=0x846b13ab;
 for(let i=0;i<grainBytes.length;i++){
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;grainBytes[i]=seed>>>24;
 }
 const timber=new T.DataTexture(grainBytes,256,256);
 timber.wrapS=timber.wrapT=T.RepeatWrapping;
 timber.generateMipmaps=true;timber.minFilter=T.LinearMipmapLinearFilter;
 timber.magFilter=T.LinearFilter;timber.needsUpdate=true;
 const mat=new T.MeshStandardMaterial({color:0xdec09a,roughness:.58,transparent:true});
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace(/directLight.color \*= ([^;]+);/g,'directLight.color *= .42 + .58 * ($1);'));
  shader.uniforms.trayBlend=tableView;
  shader.vertexShader='varying vec3 deskP;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n deskP=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.uniforms.timber={value:timber};
  shader.fragmentShader=`
   uniform float trayBlend;
   uniform sampler2D timber;
   varying vec3 deskP;
   vec4 mapleNoise(vec2 p){return texture2D(timber,(p+.5)/256.)-.5;}
   vec4 mapleSmooth(vec2 p){
    vec2 f=fract(p);
    return mapleNoise(floor(p)+f*f*(3.-2.*f));
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   // A flat cut through tapered, slightly wandering growth rings. All the
   // faces sample the same volume, including the adjustable front edge.
   float along=deskP.x;
   vec2 face=vec2(along,deskP.y+.83*deskP.z);
   vec4 figure=mapleSmooth(face/vec2(146.,65.)+vec2(.71,.38));
   vec4 ripple=mapleSmooth(face/vec2(39.,13.)+vec2(31.5,16.));
   vec2 radial=deskP.yz+vec2(26.,68.)+vec2(.022,.012)*along
               +vec2(12.,7.)*figure.rg+vec2(1.2,.83)*ripple.gb;
   float radius=length(radial);
   vec4 bands=mapleSmooth(vec2(along*.005,radius*.17));
   float ring=radius*.29+bands.r*.71+ripple.a*.085;
   // Filter the narrower latewood stripe before it drops below a pixel.
   float span=fwidth(ring);
   float cycle=cos(6.2831853*ring);
   float stripe=(smoothstep(.48,1.,cycle)-.22)*(1.-smoothstep(.075,.31,span));
   float tone=cycle*(1.-smoothstep(.16,.48,span));
   vec2 fibre=vec2(along,face.y+figure.g*4.+ripple.r*.78);
   vec4 rays=mapleNoise(fibre/vec2(12.,1.02));
   fibre.y+=rays.a*.095;
   vec4 threads=mapleNoise(fibre/vec2(2.35,.108));
   vec4 speck=mapleNoise(fibre/vec2(.32,.047));
   float pores=smoothstep(.18,.46,speck.r+threads.g*.19);
   float density=.16*figure.b+.13*bands.b+.08*ripple.r+.14*rays.g
                 -.073*stripe-.025*tone+.19*threads.r+.11*speck.a-.235*pores;
   float bevel=(1.-trayBlend)*(1.-smoothstep(.0,.42,length(deskP.yz+vec2(78.,.01))));
   vec2 excess=max(abs(face-vec2(148.,-7.))-vec2(144.,57.),vec2(0.));
   float foot=exp(-dot(excess,excess)/215.);
   float light=mix(smoothstep(32.,410.,face.y),.22+.38*smoothstep(0.,1450.,face.y),trayBlend);foot*=1.-trayBlend;
   diffuseColor.rgb*=(1.+density*vec3(.79,1.05,1.32))*(1.-foot*.24);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.91,.85),.11+.78*light);
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor+=.074*figure.a+.09*rays.g+.105*pores-.03*threads.r;
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec3 mapleBump=vec3(speck.g*.025,threads.b*.056+rays.b*.012,speck.b*.031);
   normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,-.707107,.707107),bevel)
                   +mat3(viewMatrix)*mapleBump*(1.-light));
  `);
 };
 surfaceDesk=new T.Mesh(board,mat);surfaceDesk.receiveShadow=true;scene.add(surfaceDesk);

 shop.replace=new Set(kit.map(m=>m.userData.num));shop.orig=pieces.map(m=>[m,parseInt(entries[m.userData.i].part)]);
}
function about(m,o,axis,angle){
 m.position.sub(o).applyAxisAngle(axis,angle).add(o);m.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,angle))
}
const axisX=v(1),axisZ=v(0,0,1);
// Fade out before the eye reaches the solid slab. The parallel camera
// sees the underside as soon as its direction crosses horizontal.
function updateDesk(el){
 const pitch=camera.isPerspectiveCamera?Math.min(el+.046,camera.position.z/prevLook.focus):el;
 const opacity=trays.amount+(1-trays.amount)*ease(pitch/.093);
 surfaceDesk.material.opacity=opacity;
 surfaceDesk.visible=operating&&opacity>.0001
}
function poseKit(){
 const f=fxPose;
 surfaceDesk.visible=operating;surfaceDesk.scale.set(1,1,f.table);surfaceDesk.position.set(142,2172,-f.table/2-.01);
 for(const m of kit)m.visible=operating;
 if(!operating)return;
 for(const [m,n] of shop.orig){
  if(n===1||n===13&&shop.replace.has(13)||(n===15||n===16)&&shop.replace.has(120)||n===60&&shop.replace.has(60))m.visible=false;
  if(n===99)m.position.z+=f.blank*68;
 }
 for(const m of kit){
  const n=m.userData.num;m.rotation.set(0,0,0);m.position.set(0,0,0);
  if(n===1)continue;
  if(n>=100&&n<120){
   // Lower the cup by two turns, lift clear of the lip, then withdraw.
   // Covers and jaw feet follow the same 4.5 mm lift under the feed screw.
   const cover=n%10===4,t=cover?(1-f.exchange)*1.15:f.exchange*1.15;
   const lift=4.5*ease((t-(cover?0:.25))/(cover ? .22 : .16));
   const out=ease((t-(cover ? .22 : .41))/(cover ? .23 : .24));
   m.visible=out<1;
   if(!m.visible)continue;
   const dz=25-f.table-6*ease(t/.25);
   if(n%10===2||n%10===3)m.position.z=dz;
   if(n%10===2)about(m,v(n<110?24:268,-57,0),axisZ,dz*tau/3);
   m.position.z+=lift;m.position.y-=36*out;
   m.material.opacity=1-ease((out-.72)/.28);m.material.transparent=out>.72;
  }else if(n===120||n===121||n===13||n===125){
   if(n===121)about(m,v(0,41,100),axisX,-wheelPhase);
   about(m,v(0,0,100),axisX,wheelPhase)
  }else{
   m.position.set(sim.x,f.depth,0);
   if(n===140){
     const dx=-4*(1-f.clip),bend=.9*lim(Math.min(-dx,dx+4),0,1);m.position.x+=dx;
     if(m.userData.dx!==dx){
      m.userData.dx=dx;
      const xyz=m.geometry.attributes.position,rest=m.userData.rest;
      for(let i=0;i<xyz.count;i++){
       const r=Math.max(0,(rest[i*3]+dx-145.6)/18.9);
       xyz.setZ(i,rest[i*3+2]+bend*(r>1?1+1.5*(r-1):r*r*(3-r)/2))
      }
      xyz.needsUpdate=true;
     }
   }
  }
 }
}
function poseKey(key){
 const [x,y,z,r]=keyRoute(fxPose.key);
 key.rotation.set(0,-r*Math.PI/2,-r*Math.PI/2,'ZYX');
 key.position.set(-305.4,58,0).applyQuaternion(key.quaternion).add(v(x,y,z));
 key.updateMatrix()
}
function startFlight(name){
 if(!prevLook||reduceMotion||!operating)return;
 flight={...prevLook,arc:Math.abs(transferCamera(trays.amount)-Number(trays.open)),depart:trays.amount,crossing:name==='tray'&&trays.amount!==Number(trays.open),time:null,elapsed:0,duration:name==='explode'?1080:760,amount:0};fxPose.busy=true;
}
function cancelFlight(){
 if(!flight)return;
 // During a mechanical transition let the user steer without teleporting
 // the viewpoint to the remaining destination.
 if(trays.open){holdBoard();return}
 if(inspecting()||trays.amount){
  state.az=flight.az=prevLook.az;state.el=flight.el=prevLook.el;return
 }
 state.az=prevLook.az;state.el=prevLook.el;flight=null
}
function glideAngles(){
 const [az,el]=viewAngles();
 if(!flight)return [az,el];
 const p=flight.amount;
 return [flight.az+Math.atan2(Math.sin(az-flight.az),Math.cos(az-flight.az))*p,flight.el+(el-flight.el)*p+(flight.crossing?flight.arc*(.97-(flight.el+(el-flight.el)*p))*Math.sin(p*Math.PI)**2:0)]
}
function glideFrame(target){
 let ox=layout.x+state.panX,oy=layout.y+state.panY;
 const endScale=scale;
 if(flight){
  const a=flight.amount;
  target.lerp(flight.target,1-a);
  // Interpolate pan in object units. A large cursor zoom can put the
  // projection's principal point thousands of pixels off the canvas.
  ox=innerWidth/2+scaleOffset(flight.ox-innerWidth/2,ox-innerWidth/2);
  oy=innerHeight/2+scaleOffset(flight.oy-innerHeight/2,oy-innerHeight/2);
  function scaleOffset(old,next){
   const ratio=endScale/flight.scale;
   return old*Math.pow(ratio,a)*(1-a)+next*Math.pow(ratio,a-1)*a
  }
  scale=Math.exp((1-a)*Math.log(flight.scale)+a*Math.log(scale));
  if(flight.crossing){
   const wave=flight.arc*Math.sin(Math.PI*a)**2;
   target.z+=230*wave;
   const lifted=1/(1/scale+wave*360/Math.min(layout.w,layout.h));
   ox=innerWidth/2+(ox-innerWidth/2)*lifted/scale;oy=innerHeight/2+(oy-innerHeight/2)*lifted/scale;
   scale=lifted
  }
 }
 const [az,el]=glideAngles();
 prevLook={az,el,ox,oy,target:target.clone(),scale,focus:prevLook?.focus||900}
}
function glideLens(focus){
 if(flight)focus=flight.focus+(focus-flight.focus)*flight.amount+(flight.crossing?850*flight.arc*Math.sin(flight.amount*Math.PI)**2:0);
 prevLook.focus=focus;return focus
}
function swapBlank(){fxPose.blank=1;fxPose.key=0;fxPose.depth=fxPose.dial=sim.zero+sim.d;openNode('')}
function workshopStep(time){
 const f=fxPose,dt=lim((time-shop.at)/1000,0,.1);shop.at=time;
 f.busy=false;
 if(shop.pendingOpen&&!fixtureMoving()&&!sim.shifting&&!sim.resetting){shop.pendingOpen=false;inspectAssembly(true)}
 if(!operating){prevLook=null;flight=null;return}
 if(flight&&!flight.crossing){
  // Never charge idle or shader compilation time to the first frame.
  flight.elapsed+=flight.time===null?0:lim(time-flight.time,0,45);flight.time=time;
  flight.amount=ease(flight.elapsed/flight.duration);
  if(flight.amount>=1)flight=null;else f.busy=true
 }
 function approach(key,target,speed,rate=Infinity){
  const dx=target-f[key];
  if(reduceMotion||Math.abs(dx)<.0003){f[key]=target;return}
  f[key]+=lim(dx*(1-Math.exp(-speed*dt)),-rate*dt,rate*dt);f.busy=true
 }
 approach('table',shop.target,11,18);
 approach('exchange',shop.covers?1:0,22,.55);
 f.clip=sim.clip;f.collar=Math.max(0,sim.thread);
 if(sim.shifting||sim.resetting)f.busy=true;
 tweenTo(f,'key',Number(sim.key),dt,1.58);
 approach('blank',0,10,2.3);
 // Interpolate the drive input only. The slide cannot move inside the gap.
 if(sim.parted||sim.spinning||sim.shifting||sim.resetting)f.dial=sim.zero+sim.sd;
 else approach('dial',sim.zero+sim.sd,22,3);
 f.depth=lim(f.depth,f.dial,f.dial+BENCH.depthLash);
 if(Math.abs(f.dial-sim.zero-sim.sd)<.00001)f.depth=sim.zero+sim.d;

}
function setHot(n,wheel=['depth','feed','crank'].includes(n)?n:'',onPart=false){
 if(shop.overPart!==onPart){shop.overPart=onPart;request()}
 if(shop.hot===n&&shop.hoverWheel===wheel)return;
 shop.hot=n;shop.hoverWheel=wheel;
 $('#canvas').style.cursor=n?'pointer':'grab';
 litParts=({depth:[62],feed:[41],wax:[99],crank:[13],lock:[64]})[n]||null;request()
}
function clearHover(){
 cancelAnimationFrame(shop.hoverFrame);shop.hoverFrame=0;
 if(!grips.size)setHot('')
}
function queueHover(e){
 if(grips.size||e.pointerType!=='mouse')return;
 shop.hoverPoint=[e.clientX,e.clientY];
 if(shop.hoverFrame)return;
 shop.hoverFrame=requestAnimationFrame(()=>{
  shop.hoverFrame=0;
  if(!operating||inspecting()||pointers.size||grips.size)return;
  const [x,y]=shop.hoverPoint;
  if(!$('#canvas').contains(document.elementFromPoint(x,y)))return clearHover();
  const i=pick(x,y);
  setHot(i===-125?'weight':i===-121?'grip':partName(i),wheelForHit(i),true)
 })
}
function partName(i){
 const n=partNo(i);
 if(i===-1)return '';
 if(n>=13&&n<=17||n===120||n===121||n===125)return 'crank';
 if(n===41||n===55)return 'feed';
 if(n===62||n===60)return 'depth';
 if(n===64||n>=140)return 'lock';
 if(n===99||n===61)return 'wax';
 if(n===22||n===23)return 'stock';
 if(n>=100&&n<120)return 'table';
 return ''
}
function visitPart(i,e){
 const n=partName(i);
 if(i===-125){inspectAssembly(true);choosePart(125,true);return}
 if(n==='crank')return openNode(n);
 if(n==='lock'){openNode('depth');if(!sim.shifting)$('#collar').click();return}
 if(n==='stock')return panel('setupPage');
 if(n==='wax'){openNode('');return inspectCut()}
 if(n==='table')return inspectDesk();
 if(n==='feed'&&i===-55){openNode('feed');if(!$('#pin').disabled)$('#pin').click();return}
 if(n==='depth'||n==='feed')return openNode(n);
 openNode('')
}
// HTML labels are registered to projected machine datums on every rendered frame.
const drawings={
 crank:'<path d="M9 6l9 6-9 6z" fill="currentColor"/>',
 depth:'<circle cx="12" cy="12" r="8"/><path d="M12 4v3M4 12h3m10 0h3m-8 5v3m0-8 4-4"/>',
 feed:'<path d="M3 12h18m-5-5 5 5-5 5M8 7l-5 5 5 5"/>',
 wax:'<path d="M4 8h13M4 16h13M5 8c-3 1-3 7 0 8m4-11v14"/><ellipse cx="17" cy="12" rx="3.7" ry="4"/>',
 table:'<path d="M17 6H6v12h11M15 14v7m-3 0h6M3 10h18M3 12h18"/>',
 stop:'<rect x="7" y="7" width="10" height="10" rx="1" fill="currentColor"/>'
}
const glyph=id=>'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.55" fill="none">'+drawings[id]+'</svg>';
function mountUI(){
 const svgNS='http://www.w3.org/2000/svg';
 const ring=document.createElementNS(svgNS,'g');
 ring.id='dialArc';ring.innerHTML='<path/><path/><path/>';$('#wires').append(ring);
 const dom=$('#nodes');
 for(const [id,label] of Object.entries({crank:'Crank',wax:'Wax',feed:'Feed',depth:'Depth',table:'Bench'})){
  const node=document.createElement('div');node.className='orbit';node.id='orbit-'+id;
  const line=document.createElementNS(svgNS,'g');line.innerHTML='<path class="glow"/><path/><circle r="4.2"/>';
  $('#wires').append(line);
  node.innerHTML='<button class="tag" id="tag-'+id+'"><i>'+glyph(id)+'</i><span><b>'+label+'</b><small></small></span></button>';
  const main=node.firstChild;
  if(id==='crank')main.onclick=toggleSpin;
  else main.onclick=()=>{if(id==='table')inspectDesk();else openNode(shop.open===id?'':id)};
  main.onpointerenter=()=>setHot(id);main.onpointerleave=()=>setHot('');
  const panel=document.createElement('div');panel.className='tray';
  node.append(panel);dom.append(node);shop.nodes[id]={node,line,main,panel};
 }
 const {depth,feed,table,wax}=shop.nodes;
 function row(p,...items){
  const div=document.createElement('div');div.className='rail';p.panel.append(div);
  for(const item of items)if(typeof item==='string')div.insertAdjacentHTML('beforeend',item);else div.append(item)
 }
 function btn(id,label){return '<button id="'+id+'">'+label+'</button>'}
 row(depth,$('[data-d="-1"]'),$('#fineStep'),$('[data-d="1"]'));
 row(depth,btn('focusD','Inspect'),$('#collar'),$('#recover'));
 row(feed,$('[data-x="-1"]'),'<button id="feedMode">Hold to turn</button>',$('[data-x="1"]'));
 row(feed,$('#pin'),btn('focusF','Inspect'));
 feed.panel.insertAdjacentHTML('beforeend','<div class="rail" id="keyGuide" hidden><small id="keyHint"></small><button id="alignKey">Align</button></div>');
 $('#alignKey').onclick=()=>act(()=>sim.indexBy('feed',keyStep(sim)*120));
 feed.panel.append($('#profile'));
 $('#profileEnds').before($('#sectionPlot'));$('#pin').textContent='Fit key';
 $('#collar').append(' Lock');$('#recover').textContent='Withdraw';
 row(wax,btn('focusW','Cut view'),btn('gaugeW','Measure'));
 row(wax,btn('freshW','New blank'),btn('sweep','Sweep chips'));
 wax.panel.insertAdjacentHTML('beforeend','<small id="gaugeHint" hidden></small>');
 $('#sweep').onclick=()=>{shavings.clear();openNode('');request()};
 row(table,'<input id="thick" type="range" min="15" max="45" step="1" value="25" aria-label="Desktop thickness in millimetres">');
 row(table,...[15,19,25,38,45].map(n=>btn('mm'+n,n)));
 row(table,btn('covers','Show flush covers'));
 $('#covers').onclick=()=>{stopHands();shop.covers=!shop.covers;request()};
 table.panel.insertAdjacentHTML('beforeend','<small>Square edge · 6 mm setback</small>');
 $('#thick').oninput=e=>{shop.target=+e.target.value;request()};
 for(const n of [15,19,25,38,45])$('#mm'+n).onclick=()=>{$('#thick').value=n;shop.target=n;request()};
 $('#focusD').onclick=()=>inspectCut('slip');$('#focusF').onclick=()=>inspectCut('dial');
 $('#gaugeW').onclick=showGauge;$('#freshW').onclick=()=>panel('setupPage');
 for(const dir of [-1,1]){
  const x=$('[data-x="'+dir+'"]');x.textContent=dir<0?'← Left':'Right →';
  x.title='Hold to turn or tap for 0.10 mm at the screw'
 }
 $('#feedMode').onclick=()=>{sim.aim=sim.jog=null;sim.release();act(()=>{})};
 $('#pin').onclick=()=>act(()=>(sim.toggleKey()&&openNode('')));
 $('#focusCut').onclick=()=>{openNode('');if(state.follow||state.detail||state.zoom>1.04||!state.home)setView('home');else inspectCut()};
 $('#focusW').onclick=()=>{openNode('');inspectCut()};
 $('#project').addEventListener('click',()=>openNode(''));
 $('#blank').addEventListener('click',()=>openNode(''));
 mountSound();
 $('#benchMenus').insertAdjacentHTML('beforeend','<button id="hideNodes" aria-label="Toggle floating controls" title="Hide or show controls · H" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/></svg></button>');
 $('#hideNodes').onclick=()=>{$('#hideNodes').setAttribute('aria-pressed',document.body.classList.toggle('clean'));request()};
 $('#focusCut').title='Cut view or return to bench';
 window.addEventListener('keydown',e=>{if(!operating||$('#benchPanel').open||inspecting())return;if(e.key==='Escape'||e.key.toLowerCase()==='r')openNode('');if(e.key.toLowerCase()==='h')$('#hideNodes').click()});
}
function openNode(n){
 if(!n&&!grips.size&&shop.open==="table"&&state.detail?.[1]===-70){shop.open="";setView("home")}
 shop.open=n;
 for(const [id,o] of Object.entries(shop.nodes)){
  const show=id===n;
  o.node.classList.toggle('expanded',show);o.panel.inert=!show;
  if(id!=='crank')o.main.setAttribute('aria-expanded',show);
 }
 if(n==='feed'){lastPlot='';plot()}
 request()
}
function inspectDesk(){
 const was=shop.open==='table';stopHands();openNode(was?'':'table');if(!was)setView('vise')
}
function shopAdvice(){
 const s=sim;
 if((s.message.startsWith('Let the fitting')||s.message.startsWith('Wait for the fitting'))&&!fixtureMoving())s.clear();if(s.message||s.goalD!==null)return '';
 if(grips.size)return 'Follow the rim · Shift slows the wheel to one tenth.';
 if(shop.open==='crank')return 'Signed degrees · Space toggles steady turning.';
 if(shop.open==='table')return 'Choose the thickness of a flat tabletop.';
 if(s.spinning&&s.lock&&s.seated>=BENCH.angles&&s.engaged&&!s.feed&&!s.key&&s.aim===null&&!scoreCard?.done)return 'Drag the right wheel or hold Left or Right.';
 if(s.spinning&&!s.lock&&s.d<.00001&&s.goalD===null)return 'Drag the front rim gently or choose Depth → + for a paced cut.';
 if(scoreCard?.over&&!s.spinning)return 'Past the target. Keep turning freely or load a new blank.';
 if(scoreCard?.done&&s.spinning)return 'Target reached. Stop the crank to inspect the cut.';
 if(scoreCard?.done&&!s.spinning&&s.engaged)return 'Cut complete. Choose Depth → Withdraw to inspect the wax.';
 if(!s.spinning&&s.lock&&!scoreCard?.done&&s.engaged)return 'Depth locked. Start the crank and turn the right wheel.';
 if(s.spinning||s.takeup>.0001||s.jog!==null||scoreCard?.done)return '';
 if(s.engaged&&!s.lock)return 'Lock depth for a pass, or crank again to deepen the groove.';
 if(s.d<0&&!s.lock&&projectID===0&&!s.key)return 'Drag a wheel to turn it. Tap for degrees. Shift for fine control.';
 if(s.d<0&&!s.lock&&projectID===1&&Math.abs(s.x-6)>.02)return 'Turn the feed wheel to +6 mm.';
 if(s.d<0&&!s.lock&&projectID===0&&s.key)return 'Turn Depth by +'+(-s.sd*144).toFixed(1)+'° to touch the wax.';
 if(s.d===0&&!s.lock)return 'Drag the crank or use Space for steady turning.';
 return ''
}
function keyStep(s){
 const nearest=lim(Math.round(s.sx*2)/2,-28,Math.floor((28+s.lash)*2)/2);
 return nearest-s.sx
}
function controlState(s){
 const moving=!!s.feed||s.jog!==null;
 const busy=feedFitting();
 const reason=busy?'Seating…':moving?'Stop feed to fit key':!s.key&&!s.keyable?'Off mark · '+(keyStep(s)>0?'+':'')+(keyStep(s)*120).toFixed(1)+'°':s.key?'Park key to move feed':'';
 const canAlign=!moving&&!busy&&!s.key&&!s.keyable;
 $('#keyGuide').hidden=false;textAt('#keyHint',reason||'Aligned · one mark every 0.50 mm');
 $('#alignKey').hidden=!canAlign;
 $('#pin').disabled=busy||moving||!s.key&&!s.keyable;
 $('#pin').title=$('#pin').disabled?reason:s.key?'Return to the raised stand':'Fit to feed wheel';
 const unavailable=s.spinning||s.jog!==null||s.feed||s.d>=0||s.resetting;
 $('#gaugeW').disabled=!!unavailable;
 $('#gaugeW').title=unavailable?'Stop and withdraw the cutter to measure':'';
 $('#gaugeHint').hidden=!unavailable;
 textAt('#gaugeHint',s.resetting?'Retracting…':s.d>=0?'Withdraw to measure':'Stop to measure');
 $('#sweep').disabled=!s.volume;
 $('#tag-crank').disabled=!!s.parted;
 $('#turn-crank').disabled=$('#deg-crank').disabled=!!s.parted;
 $('#tag-crank').title=s.parted?'Load new wax to turn again':s.jammed?'Try turning again after backing out':'Start or stop steady turning';
 const held=s.key||busy||!!s.parted&&s.d>=0;

 $('#collar').disabled=s.shifting||s.resetting;
 $('#collar').setAttribute('aria-pressed',String(s.lock));
 for(const dir of [-1,1]){
  $('[data-x="'+dir+'"]').disabled=held||dir*s.x>=28;
  $('[data-d="'+dir+'"]').disabled=s.lock||s.shifting||s.resetting||(dir>0?s.d>=s.limit||!!s.parted&&s.d>=0:s.d<=-2.2-s.zero)
 }
 for(const axis of ['feed','depth']){
  const stop=axis==='feed'?held:s.lock||s.shifting||s.resetting;
  $('#turn-'+axis).disabled=$('#deg-'+axis).disabled=stop
 }
}
function placeUI(){
 if(atlas.open){partLabel();$('#dialArc').style.opacity=0;return}
 $('#partLabel').hidden=true;
 drawInstrument();
 const f=fxPose,w=innerWidth,h=innerHeight,s=sim,compact=w<700||h<565,small=w<510;
 const zoomed=!!(state.detail||state.follow||state.zoom>1.3);
 const table=state.detail?.[1]===-70;document.body.classList.toggle('tableView',table);
 const touch=shop.hot==='lock'?'depth':['weight','grip'].includes(shop.hot)?'crank':shop.hot;
 const crank=shop.nodes.crank.main;
 const stop=s.spinning;
 const icon=stop?'stop':'crank';if(crank.dataset.icon!==icon){crank.dataset.icon=icon;crank.firstChild.innerHTML=glyph(icon)}
 textAt('#tag-crank b',stop?'Stop':s.jammed?'Bound':'Crank');
 textAt('#tag-crank small',s.byHand?'Hand':s.spinning?Math.round(s.rpm)+' rpm':'');
 textAt('#tag-wax small',s.parted?'Parted':scoreCard?.over?'Past target':scoreCard&&s.volume>0?(scoreCard.done?100:Math.min(99,Math.floor(scoreCard.percent)))+'% cut':'Ø'+(2*s.R)+' mm');
 textAt('#tag-depth small',fmt(s.d)+' mm');textAt('#tag-feed small',fmt(s.x)+' mm');
 textAt('#tag-table small',shop.covers?'Covers':shop.target+' mm');
 textAt('#covers',shop.covers?'Fit clamps':'Show flush covers');
 textAt('#pin',s.key?'Park key':'Fit key');textAt('#feedMode',s.jog!==null?'Stop':s.key?'Keyed':'Hold to turn');$('#feedMode').disabled=s.jog===null;
 textAt('#fineStep',halfStep?'0.05 mm':'0.10 mm');
 $('#fineStep').title=halfStep?'Switch to 0.10 mm steps':'Switch to 0.05 mm steps';
 textAt('#focusW',state.follow?'Bench view':'Cut view');
 textAt('#focusD',state.detail?.[1]===-122?'Back':'Inspect');
 textAt('#focusF',state.detail?.[0]===305?'Back':'Inspect');
 textAt('#focusCut span',state.follow||state.detail||state.zoom>1.04||!state.home?'Bench view':'Cut view');
 $('#collar').lastChild.textContent=s.shifting?(s.wantLock?' Locking':' Opening'):s.lock?' Unlock':' Lock';
 controlState(s);

 showStatus();
 crank.style.setProperty('--load',Math.min(100,s.load*100)+'%');
 const A={crank:[-44,0,100],depth:[146+s.x,-174,34],feed:[305,-58,34],wax:[146,0,113],table:shop.covers?[24,-62,18]:[24,-110,-40]};
 const mx=compact?20:54,my=compact?28:52;
 const offset={crank:[-mx-44,-my-23],depth:[mx+18,my+18],feed:[mx+36,-my-30],wax:[3,-my-42],table:[-mx-28,my+5]};
 const upper=Math.ceil($('#benchTop').getBoundingClientRect().bottom)+8,lower=h-(compact?60:61);
 const used=[],order=['depth','feed','wax','crank','table'];
 if(shop.open){order.splice(order.indexOf(shop.open),1);order.unshift(shop.open)}
 for(const id of order){
  const o=shop.nodes[id],expanded=id===shop.open;
  const pt=v(...A[id]).project(camera),x=(pt.x+1)*w*.5,y=(1-pt.y)*h*.5;
  const outside=x<0||x>w||y<upper||y>lower||pt.z>1;
  const hide=(table&&id!=='table'&&!expanded)||(!table&&id==='table'&&zoomed);
  o.node.hidden=hide;o.line.style.display=hide?'none':'';
  if(hide)continue;
  const tw=o.main.offsetWidth,th=o.main.offsetHeight;
  const rw=expanded?Math.max(tw,o.panel.offsetWidth):tw,rh=th+(expanded?o.panel.offsetHeight+8:0);
  let X=x+offset[id][0],Y=y+offset[id][1];
  if(expanded&&id==='table'){X=w*.48;Y=lower-rh-15}
  if(compact&&!small&&!zoomed&&!expanded){
   if(id==='feed'){X=x+86;Y=y-45}
   if(id==='depth'){X=x+66;Y=y+54}
   if(id==='table'){X=x-94;Y=y+26}
  }
  if(!compact&&!zoomed){
   if(id==='table'){X=x-135;Y=y+12}
   if(id==='depth'){X=x-94;Y=y+111}
   if(id==='feed'){X=x+116;Y=y-98}
   if(expanded&&id==='feed'){X=x+164;Y=y-137}
   if(expanded&&id==='depth'){X=x-177;Y=y+31}
  }
  if(expanded&&state.detail?.[1]===-122&&id==='depth'&&!compact){X=x+(x<w*.66?225:-225);Y=y-52}
  if(expanded&&state.detail?.[0]===305&&id==='feed'&&!compact){X=x+(x<w*.66?240:-240);Y=y-90}
  if(!expanded&&zoomed&&outside){X=id==='feed'?w-60:id==='depth'?w-68:64;Y=id==='wax'||id==='feed'?upper+18:lower-50}
  if(small&&!zoomed){
   X=({depth:w*.65,feed:w*.81,crank:w*.17,table:w*.19,wax:w*.54})[id];
   Y=({depth:y+67,feed:y-76,crank:y-63,table:y+70,wax:y-100})[id];
  }
  if(compact&&expanded&&h>565){
   X=id==='feed'?w*.68:id==='depth'?w*.59:w*.45;
   Y=(id==='wax'||id==='feed'?upper+th/2+4:lower-rh+th/2-8);
  }
  X=clamp(X,rw/2+9,w-rw/2-9);Y=clamp(Y-th/2,upper,Math.max(upper,lower-rh));
  const score=(u,t)=>used.reduce((n,b)=>n+Math.max(0,Math.min(u+rw/2+7,b.r)-Math.max(u-rw/2-7,b.l))*Math.max(0,Math.min(t+rh+7,b.b)-Math.max(t-7,b.t)),0);
  if(score(X,Y)>0){
   let best=Infinity,xx=X,yy=Y;
   for(let dx=0;dx<=w;dx+=Math.max(55,tw/2))for(const sign of [1,-1])for(let dy=-6;dy<=6;dy++){
    const a=clamp(X+sign*dx,rw/2+9,w-rw/2-9),b=clamp(Y+dy*(th+9),upper,Math.max(upper,lower-rh));
    const loss=score(a,b)*1e4+Math.hypot(a-X,b-Y);
    if(loss<best){xx=a;yy=b;best=loss}
   }X=xx;Y=yy
  }
  used.push({l:X-rw/2,r:X+rw/2,t:Y,b:Y+rh});
  if(o.X!==undefined&&!pointers.size&&!reduceMotion){
    const dx=X-o.X,dy=Y-o.Y;
    if(Math.abs(dx)+Math.abs(dy)>.28){X=o.X+dx*.34;Y=o.Y+dy*.34;f.busy=true}
  }
  o.X=X;o.Y=Y;
  o.node.style.transform='translate3d('+X+'px,'+Y+'px,0)';
  o.node.classList.toggle('active',id===touch||id==='crank'&&s.spinning||id==='feed'&&(!!s.feed||s.key)||id==='depth'&&(s.lock||s.goalD!==null));
  o.node.classList.toggle('alert',id==='crank'&&s.jammed);
  const path='M'+x.toFixed(1)+' '+y.toFixed(1)+' L'+X.toFixed(1)+' '+(Y+th/2).toFixed(1);
  for(const p of o.line.querySelectorAll('path'))p.setAttribute('d',path);
  const c=o.line.lastChild;c.setAttribute('cx',x);c.setAttribute('cy',y);
  o.line.style.opacity=outside||pointers.size?'0':touch===id||expanded?'1':'.76'
 }
}
// In profile the graduated scale unrolls parallel to a finger stroke.
// Its ticks follow actual shaft rotation, including play and travel limits.
function drawRail(g,view,phase,marks){
 const {point,tangent:t,pxRadius}=view;
 const size=lim(pxRadius,38,210),half=lim(size*.92,42,96);
 const n=new T.Vector2(-t.y,t.x);
 const outside=view.project(view.center.clone().addScaledVector(view.axis,view.axis.y?1:-1)).sub(point);
 if(n.dot(outside)<0)n.negate();
 const offset=lim(pxRadius*.28+12,18,54);
 
 const cx=point.x+n.x*offset;
 const cy=point.y+n.y*offset;
 const xy=(a,b=0)=>(cx+t.x*a+n.x*b).toFixed(1)+' '+(cy+t.y*a+n.y*b).toFixed(1);
 let rail='M'+xy(-half)+'L'+xy(half),ticks='';
 for(const d of [-1,1])rail+='M'+xy(d*(half-5),-4)+'L'+xy(d*half)+'L'+xy(d*(half-5),4);
 const step=tau*size/marks,shift=(phase*size)%(step*5);
 for(let i=-marks;i<=marks;i++){
  const x=i*step+shift;
  if(Math.abs(x)<half-8)ticks+='M'+xy(x)+'L'+xy(x,i%5?4:8)
 }
 g.children[0].setAttribute('d',rail);g.children[1].setAttribute('d',ticks);
 g.children[2].setAttribute('d','M'+xy(0,-5)+'L'+xy(0,6))
}
function drawInstrument(){
 const hand=grips.values().next().value;
 const id=hand?.id||(shop.hot?shop.hoverWheel:shop.open||((sim.goalD!==null)?'depth':sim.feed||sim.aim!==null?'feed':''));
 const g=$('#dialArc'),depth=id==='depth',feed=id==='feed',crank=id==='crank';
 function hide(){g.style.opacity=0;g.dataset.wheel='';g.dataset.gesture='';for(const p of g.children)p.removeAttribute('d')}
 if(!(depth||feed||crank)||pointers.size||state.follow&&!hand&&!shop.hoverWheel)return hide();
 const view=hand?.view||wheelFrame(id),{center,point,pxRadius}=view;
 const clip=center.clone().project(camera);
 const off=clip.z< -1||clip.z>1||point.x<0||point.y<0||point.x>innerWidth||point.y>innerHeight;
 // A screen-edge badge is still a control, but it is not the hub.
 // Leave the scale in model space. A visible partial rim can still be
 // grabbed directly. A wholly offscreen wheel has no drawable instrument.
 if(off&&(!hand&&!shop.overPart||view.line||Math.abs(point.x-innerWidth/2)>innerWidth/2+pxRadius*1.3||Math.abs(point.y-innerHeight/2)>innerHeight/2+pxRadius*1.3))return hide();
 const radius=depth?23:feed?29:54,marks=depth?25:feed?30:60;
 const delta=depth?(fxPose.dial+BENCH.depthLash/2)*tau/2.5:feed?-sim.sx*tau/3:wheelPhase;
 g.dataset.wheel=id;g.dataset.gesture=view.line?'roll':'turn';g.style.opacity=.95;
 if(view.line)return drawRail(g,view,feed?-delta:delta,marks);
 const project=(a,r)=>{
  const q=center.clone().add(depth?v(Math.cos(a)*r,0,Math.sin(a)*r):v(0,Math.cos(a)*r,Math.sin(a)*r)).project(camera);
  return ((q.x+1)*innerWidth*.5).toFixed(1)+' '+((1-q.y)*innerHeight*.5).toFixed(1)
 };
 let ticks='',arc='';
 for(let i=0;i<marks;i++){
  let a=delta+tau*i/marks;
  ticks+='M'+project(a,radius+1)+'L'+project(a,radius+(i%5?2.5:4));
 }
 for(let i=0;i<=96;i++)arc+=(i?'L':'M')+project(i*tau/96,radius);
 const a=delta+(depth?Math.PI/2:feed?-Math.PI/2:0);
 g.children[0].setAttribute('d',arc);g.children[1].setAttribute('d',ticks);
 g.children[2].setAttribute('d','M'+project(a,radius-1)+'L'+project(a,radius+6))
}
function feedFitting(){
 return fxPose.key!==Number(sim.key)
}
function fixtureMoving(){
 if(sim.shifting||sim.resetting)return true;
 const f=fxPose;
 return Math.abs(f.exchange-Number(!!shop.covers))>.001||feedFitting()||f.blank>.02
}
// Build-space continuous flow noise, filtered below a pixel. Derivatives are
// evaluated before the sheet branch, even on bevels crossing the first layer.
function finishPolymer(mat,axis,sign,datum,height=.2){
 const swizzle={x:'yzx',y:'xzy',z:'xyz'}[axis];
 mat.onBeforeCompile=s=>{
  s.uniforms.kitFinish=printMode;s.uniforms.kitSheet=plateFinish;
  s.uniforms.kitZero={value:typeof datum==='function'?datum():datum};
  s.uniforms.kitPitch={value:height};
  s.vertexShader='uniform float kitZero; varying vec3 buildP; varying mat3 fromBed;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   buildP=position.${swizzle};buildP.z=buildP.z*${sign}.0-kitZero;
   fromBed=normalMatrix*mat3(vec3(1,0,0).${axis==='x'?'zxy':swizzle},vec3(0,1,0).${axis==='x'?'zxy':swizzle},vec3(0,0,${sign}).${axis==='x'?'zxy':swizzle});`);
  const shared=surfaceGLSL.slice(surfaceGLSL.indexOf('vec2 randPair'),surfaceGLSL.indexOf('vec4 stackAt'));
  s.fragmentShader='uniform float kitFinish,kitSheet,kitPitch;varying vec3 buildP; varying mat3 fromBed;\n'+shared+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   if(kitFinish>.5){
    vec3 n=normalize(normal*fromBed);
    vec2 p=buildP.xy;
    float z=buildP.z/kitPitch;
    float span=fwidth(z);
    float fa=1.-smoothstep(.13,.75,span);
    float cap=smoothstep(.83,.998,abs(n.z));
    float contact=(n.z<-.99&&buildP.z<.018&&kitFinish<1.5)?1.:0.;
    float pixel=max(length(dFdx(p)),length(dFdy(p)));
    float aa=1.-smoothstep(.045,.28,pixel);
    vec2 flow=grainAt(p*.63+vec2(z*.026,z*.023));
    float phase=z+flow.x*.013;
    float u=fract(phase)*2.-1.;
    vec2 band=grainAt(vec2(floor(phase),dot(p,vec2(.022,.014))));
    float ring=u*u;
    vec3 slope=vec3(0.,0.,fa*((.125+.275*ring)*u+.021*band.y));
    float valley=fa*(.094*ring*ring-.024*band.x);
    float track=(p.x+p.y)*.7071/(kitPitch>.15?.42:.22)+flow.y*.009;
    float road=fract(track)*2.-1.;
    vec2 grit=grainAt(p*8.)*.18+grainAt(p*19.+47.)*.12;
    vec2 skin=vec2(1.,1.)*road*(.04+.18*road*road);
    if(contact>.5){
      skin*=.25;
      if(kitSheet<.5)skin+=grit;
      if(kitSheet>1.5)diffuseColor.rgb+=.024*aa*(1.+cos(vec3(0.,2.094,4.189)+p.x*.86-p.y*1.51+cameraPosition.x*.015));
    }
    slope=mix(slope,vec3(skin*aa,0.),cap);
    valley=mix(valley,.078*aa*pow(abs(road),5.)*mix(1.,.32,contact),cap);
    diffuseColor.rgb*=1.-valley+flow.x*.01*fa;
    roughnessFactor=clamp(roughnessFactor-.032*fa+.04*flow.x*aa,.28,.80);
    normal=normalize(normal+fromBed*(slope-n*dot(n,slope)));
   }`);
 };
 mat.customProgramCacheKey=()=>'plaV2_'+axis+sign;
}
