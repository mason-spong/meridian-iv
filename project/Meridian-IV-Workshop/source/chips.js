// The cutter owns removal. The renderer only consumes committed volume (mm³).
// Positions, speed and gravity below use mm, mm/s and mm/s² in machine space.
function createShavings(world){
 const group=new T.Group();group.name='Wax shavings';world.add(group);
 // Fine tool tracks and crushed wax in the strip's material coordinates.
 // A shared mipmapped tile keeps the grain stable on the moving curls.
 function waxGrain(){
  const n=256,data=new Uint8Array(n*n*4);
  let state=963;
  const noise=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296-.5);
  const lines=Array.from({length:n},noise);
  for(let y=0,k=0;y<n;y++){
   const cross=noise()*5;
   for(let x=0;x<n;x++,k+=4){
    const track=lines[x]*12+(lines[(x+1)%n]+lines[(x+n-1)%n])*6;
    const v=235+track+cross+noise()*15;
    data[k]=data[k+1]=data[k+2]=v;data[k+3]=128+254*noise()
   }
  }
  const tile=new T.DataTexture(data,n,n);
  tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.generateMipmaps=true;
  tile.magFilter=T.LinearFilter;tile.minFilter=T.LinearMipmapLinearFilter;tile.needsUpdate=true;
  return tile
 }
 const grain=waxGrain();
 // Each shaving is a closed solid with separate inner and outer faces.
 // Cull the far wall so it cannot win a depth tie in a micron-thin curl.
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.46,side:T.FrontSide,
  map:grain,bumpMap:grain,bumpScale:.55});
 material.customProgramCacheKey=()=>'wax-shaving-v1';
 material.onBeforeCompile=s=>{
  s.vertexShader='attribute vec2 margin; varying vec2 waxEdge;\n'+s.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n waxEdge=margin;');
  s.fragmentShader='varying vec2 waxEdge;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   float cell=texture2D(map,vMapUv*.051).a-.5;
   float stria=texture2D(map,vMapUv*vec2(.44,.014)).a-.5;
   float rim=max(smoothstep(.88,1.,waxEdge.x),smoothstep(.58,1.,waxEdge.y));
   roughnessFactor=clamp(roughnessFactor+.19*cell+.12*stria+.075*rim,.29,.66);
   diffuseColor.rgb*=1.+.103*cell+.074*stria;
  `).replace('#include <opaque_fragment>',`
   // Approximate diffuse light returned through the thin, broken edges.
   // Keep depth writes and shadows stable even inside overlapping curls.
   float graze=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
   vec3 scatter=mix(diffuseColor.rgb,sqrt(diffuseColor.rgb),.49);
   outgoingLight+=scatter*(.063+.17*graze*graze+rim*(.36+.14*cell));
   #include <opaque_fragment>`)
 };
 // Spend the final three rings of the original mesh budget on a single
 // nine-point break line. Every point has a mate on the opposite face.
 const segments=24,tip=segments*6,verts=tip+30,indices=3*(2*verts-4);
 const endVertex=(j,face=0)=>tip+6*Math.floor(j/3)+face*3+j%3;
 // Resolve both shoulders of the cutting edge, concentrating vertices
 // where the flat blends into the two corner radii. Store intermediate
 // root vertices at the end so panel and flight sampling stay uniform.
 const foot=[-1,-.93,-.855,-.72,0,.72,.855,.93,1];
 const rootIndex=[0,tip+18,tip+19,tip+20,1,tip+24,tip+25,tip+26,2];
 const rootVertex=(j,h=0)=>rootIndex[j]+3*h;
 const lip=[-1,-.70,-.55,-.43,0,.31,.44,.61,1];
 const vec=()=>new T.Vector3(),a=vec(),b=vec(),normal=vec(),point=vec();
 // Mutable ribbon batches for flight, two ring buffers for rest.
 // Slide-local deposits travel with both screws without a vertex re-upload.
 function batch(capacity,name){
  const geo=new T.BufferGeometry(),index=new Uint32Array(capacity*indices);
  const rim=[0,1,2,5,4,3],margin=new Uint8Array(capacity*verts*2);
  // Relative distances across the two faces and up the last span.
  for(let i=0;i<tip;i++)margin[2*i]=255*Math.abs(i%3-1);
  for(let j=0;j<9;j++)for(let h=0;h<2;h++){
   const v=endVertex(j,h);
   margin[2*rootVertex(j,h)]=255*Math.abs(foot[j]);
   margin[2*v]=255*Math.abs(lip[j]);margin[2*v+1]=255
  }
  for(let i=1;i<capacity;i++)margin.copyWithin(i*2*verts,0,2*verts);
  geo.setAttribute('margin',new T.BufferAttribute(margin,2,true));
  for(let j=0,k=0;j<capacity;j++){
   const start=j*verts,last=start+tip-6;
   for(let i=0;i<segments-1;i++)for(let col=0;col<6;col++){
    if(!i&&col!==2&&col!==5)continue;
    const o=start+i*6,u=o+rim[col],v=o+rim[(col+1)%6];
    index.set([u,v,u+6,v,v+6,u+6],k);k+=6;
   }
   for(let h=0;h<2;h++){
    const v=last+2*h,w=start+endVertex(8*h);
    index.set(h?[v,v+3,w,v+3,w+3,w]:[v+3,v,w+3,v,w,w+3],k);k+=6;
   }
   // Join two broad spans to eight short ones, then close the fracture.
   for(let h=0;h<2;h++)for(let m=0;m<2;m++){
    const u=last+3*h+m;
    for(let t=0;t<5;t++){
     const a=u+(t>2?1:0),b=start+endVertex(m*4+t-(t>2?1:0),h);
     const c=t===2?a+1:start+endVertex(m*4+t+(t>2?0:1),h);
     index.set(h?[a,b,c]:[a,c,b],k);k+=3;
     // Opposite winding where the nine contact samples fan into
     // the first three-wide cross section on the tool.
     const split=m?1:3,next=start+6+3*h+m+(t>split?1:0);
     const r0=start+rootVertex(m*4+t-(t>split?1:0),h);
     const r1=t===split?next+1:start+rootVertex(m*4+t+(t>split?0:1),h);
     index.set(h?[next,r1,r0]:[next,r0,r1],k);k+=3
    }
   }
   for(let t=0;t<8;t++){
    const a=start+endVertex(t),b=start+endVertex(t+1);
    index.set([a,b,a+3,b,b+3,a+3],k);k+=6;
    const c=start+rootVertex(t),d=start+rootVertex(t+1);
    index.set([c,c+3,d,d,c+3,d+3],k);k+=6
   }
  }
  geo.setIndex(new T.BufferAttribute(index,1));geo.setDrawRange(0,0);
  const attrs=['position','normal','color','uv'].map(label=>{
   const size=label==='uv'?2:3;
   const att=new T.BufferAttribute(new Float32Array(capacity*verts*size),size).setUsage(T.DynamicDrawUsage);
   geo.setAttribute(label,att);return att
  });
  const mesh=new T.Mesh(geo,material);mesh.castShadow=mesh.receiveShadow=true;
  mesh.name=name;mesh.frustumCulled=false;mesh.raycast=()=>{};group.add(mesh);
  let first=capacity,end=0,count=0;
  function reset(){count=0;geo.setDrawRange(0,0);mesh.visible=false}
  function write(p,slot=count){
   if(slot>=capacity)return;
   const [positions,normals,colors,uv]=attrs;
   for(let i=0,j=slot*verts;i<verts;i++,j++){
    point.copy(p.vertices[i]).applyQuaternion(p.q).add(p.pos).sub(mesh.position);
    positions.setXYZ(j,point.x,point.y,point.z);
    normal.copy(p.normals[i]).applyQuaternion(p.q);
    normals.setXYZ(j,normal.x,normal.y,normal.z);
    uv.setXY(j,p.uv[i*2],p.uv[i*2+1]);
    const tint=p.glint[i];
    colors.setXYZ(j,tint*p.color.r,tint*p.color.g,tint*p.color.b);
   }
   first=Math.min(first,slot);end=Math.max(end,slot+1);count=Math.max(count,end);
  }
  function finish(){
   if(first<end)for(const att of attrs){
    att.addUpdateRange(first*verts*att.itemSize,(end-first)*verts*att.itemSize);att.needsUpdate=true;
   }
   first=capacity;end=0;mesh.visible=count>0;geo.setDrawRange(0,count*indices);
  }
  reset();return {mesh,write,reset,finish,capacity}
 }
 // The normal stream fits in one batch, but moving a support can wake the
 // entire pile at once. Allocate extra batches only when that happens.
 const flightSize=256,flights=[batch(flightSize,'Fresh curls')];
 function drawFlight(){
  const count=roots.length+moving.length;
  while(flights.length*flightSize<count)flights.push(batch(flightSize,'Fresh curls'));
  for(let i=0;i<flights.length;i++){
   const buf=flights[i];
   buf.reset();
   for(let k=i*flightSize;k<Math.min(count,(i+1)*flightSize);k++){
    if(k<roots.length){shape(roots[k]);buf.write(roots[k])}
    else buf.write(moving[k-roots.length])
   }
   buf.finish()
  }
 }
 // A sparse map stores individual height contributions so recycling a piece
 // does not leave an invisible support behind. The cutting edge needs
 // the same axial resolution as the stock. A coarse pile cell there
 // could lift a sliver onto an unrelated chip across the whole lip.
 function pile(capacity,name,cell=.8){
  const buf=batch(capacity,name),cells=new Map(),pieces=[];
  let index=0;
  const key=(x,y)=>Math.floor((x-buf.mesh.position.x)/cell)+16384*Math.floor((y-buf.mesh.position.y)/cell);
  function top(x,y){
   const stack=cells.get(key(x,y));
   let z=-Infinity;
   if(stack)for(const height of stack.values())z=Math.max(z,height);
   return z
  }
  function add(p,id){
   const slot=index++%capacity,old=pieces[slot];
   if(old){
    recycled+=old.volume;
    for(const k of old.keys){
     const stack=cells.get(k);stack.delete(slot);if(!stack.size)cells.delete(k)
    }
   }
   const keys=new Set(),bounds=id===61?new T.Box3():null;
   for(let i=0;i<verts;i++){
    point.copy(p.vertices[i]).applyQuaternion(p.q).add(p.pos);
    if(bounds)bounds.expandByPoint(point);
    const k=key(point.x,point.y);
    let stack=cells.get(k);
    if(!stack){stack=new Map();cells.set(k,stack)}
    keys.add(k);stack.set(slot,Math.max(stack.get(slot)??-Infinity,point.z+cell/32));
   }
   if(bounds)bounds.translate(a.copy(buf.mesh.position).negate());
   pieces[slot]={keys,bounds,radius:p.radius,skew:p.skew,volume:p.volume,surface:id,pos:p.pos.clone().sub(buf.mesh.position),color:p.color.clone(),direction:p.direction};buf.write(p,slot);
  }
  function clear(){cells.clear();pieces.length=index=0;buf.reset()}
  return {buf,clear,top,add,pieces}
 }
 // Keep the narrow cutting face separate so a passing ribbon can wake
 // a resting curl without rebuilding the entire slide or desktop.
 const rake=pile(64,'Cutter shavings',BENCH.dx);
 const slide=pile(1536,'Cross slide shavings'),base=pile(512,'Bed and desktop shavings');
 let sim=null,seed=1,previous=0,consumed=0,lost=0,recycled=0,idle=0;
 const moving=[],pool=[];
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 // A material strip is a series of successive *connected* samples on
 // the lip. Two separate shoulders can each feed a ribbon in one sector.
 const pending=[],roots=[];
 let rootCuts=0,fractures=0,unseated=0,fines=0;
 // A retrace across a turned shoulder can leave one or two sample
 // columns of residual removal. Below the combined chord errors of
 // the cutter corner and stock those islands have no resolved ribbon
 // cross section. Account for the removed wax as unmeshed fines, a
 // subset of lost volume. Never threshold the underlying cut, force
 // or the thin margins of a connected, resolved chip.
 const cornerSag=BENCH.corner-Math.sqrt(BENCH.corner**2-(BENCH.dx/2)**2);
 const stockSag=1-Math.cos(Math.PI/BENCH.angles);
 function record(s,x,d,width,area,volume,strip){
  if(s!==sim||volume<=0)return;
  const packet=[],samples=strip?.samples;
  if(samples?.length){
   for(let i=0,j;i<samples.length;i=j){
    let v=0,w=0,r=0,inner=Infinity,outer=0;
    for(j=i;j<samples.length&&(j===i||samples[j].x-samples[j-1].x<BENCH.dx*1.5);j++){
     const q=samples[j];v+=q.volume;w+=q.before-q.after;r+=q.after;
     inner=Math.min(inner,q.after);outer=Math.max(outer,q.before);
    }
    if(j-i<=2&&w<=(j-i)*cornerSag+r*stockSag){
     fines+=v;lost+=v;continue
    }
    const mid=(i+j-1)>>1;
    packet.push({x:(samples[i].x+samples[j-1].x)/2,width:(j-i)*BENCH.dx,
     h:w/(j-i),radius:r/(j-i),v,reach:outer-inner,profile:samples.slice(i,j),edge:[samples[i],samples[mid],samples[j-1]],
     side:(samples[i].x+samples[j-1].x)/2-146-x,omega:strip.omega,sector:strip.sector,sweep:s.swept});
   }
  }else packet.push({x:146+x,width,h:area/width,radius:sim.R-d,v:volume,side:0,omega:sim.rpm*Math.PI/30});
  pending.push(packet)
 }
 function allocate(){
  return pool.pop()||{q:new T.Quaternion(),pos:vec(),vel:vec(),spin:vec(),
   vertices:Array.from({length:verts},vec),normals:Array.from({length:verts},vec),
   uv:new Float32Array(verts*2),glint:new Float32Array(verts),color:new T.Color()}
 }
 function begin(q){
  const p=allocate();
  p.unseated=false;p.volume=p.length=p.age=p.bounces=0;p.q.identity();p.rows=[];p.root=q;
  p.direction=q.omega<0?-1:1;
  // Wax compression and bend strain are estimates. The work consumed
  // at fracture scales with removed volume, hardness and local gauge.
  const k=sim.wax.k;
  p.squeeze=1.52+.11*k;
  p.bend=.021+.009*rand()+.0022*k;
  // The wide lip bends the sheet over a finite rake contact, even on
  // a hairline first touch. Narrow flank chips curl tighter than full ones.
  p.radius=Math.max(.38+.45*q.width,Math.min(2.4,q.h*p.squeeze/(2*p.bend)+.28));
  p.lead=p.radius*(1.4+.35*rand()+.42*Math.min(1,q.width));
  // Leave room for the returning arc above the shoulders of a groove.
  if(p.direction>0)p.lead=Math.max(p.lead,sim.R-q.radius+p.radius);
  p.skew=Math.tanh(1.08*q.side+.76*(rand()-.5));
  p.twist=(rand()-.5)*.12;
  p.failure=(.85+.35*rand())*(4.9/k)**.5;
  p.damage=0;
  p.phase=(seed%4093)*.013;
  p.color.set(sim.wax.hex).lerp(new T.Color(0xffe8c6),.115+.07*rand());
  return p
 }
 function grow(packet){
  const old=roots.splice(0);
  for(const q of packet){
   const dir=q.omega<0?-1:1;
   const i=old.findIndex(p=>p.direction===dir&&
     (q.sector===undefined||(p.root.sector-dir+BENCH.angles)%BENCH.angles===q.sector)&&
     Math.abs(p.root.x-q.x)<(p.root.width+q.width)*.5+1e-6);
   let p=i<0?null:old.splice(i,1)[0];
   let left=q.v;
   while(left>1e-12){
    if(!p)p=begin(q);
    // Plastic flow thickens the ribbon. Integrate arc length from
    // volume / deformed area instead of growing a random sized flake.
    const gauge=Math.max(.002,q.h*p.squeeze),area=q.width*gauge;
    const strain=gauge/(2*p.radius);
    const cost=((.45+.55*strain/p.bend)/(p.lead+5.8*p.radius))*(dir<0?3.8:1);
    const vol=Math.min(left,area*(p.failure-p.damage)/cost);
    const len=vol/area;
    p.damage+=len*cost;p.length+=len;p.volume+=vol;left-=vol;
    p.root=q;p.lastSweep=q.sweep;p.gauge=gauge;p.width=q.width;
    p.flux=Math.abs(q.omega)*q.radius*q.h/gauge;
    p.rows.push({q,gauge,end:p.length});rootCuts++;
    if(dir>0&&rake.pieces.length&&p.flux&&!spread)sweepRake(p);
    if(p.damage>=p.failure-1e-8){snap(p);p=null}
   }
   if(p)roots.push(p)
  }
  for(const p of old)snap(p)
 }
 function shape(p,detached=false){
  const head=p.root,dir=p.direction;
  p.pos.set(head.x,-head.radius,100);
  let row=p.rows.length-1;
  // New material enters at the actual radial before/after points. Each
  // older strip retains its own width and thickness as it advances.
  // The first coarse section must clear the curved contact footprint.
  // Otherwise a newly fractured ribbon folds back through its own root.
  const reach=dir>0&&!detached?(head.reach||0):0;
  const start=Math.min(.72*p.length,Math.max(p.length/segments,reach*1.3));
  const step=(p.length-start)/(segments-1);
  for(let i=0;i<=segments;i++){
   const s=i?start+(i-1)*step:0,at=p.length-s;
   while(row>0&&at<p.rows[row-1].end)row--;
   const {q,gauge}=p.rows[row],r=p.radius,end=i===segments;
   const buried=Math.max(0,sim.R-head.radius);
   const phase=p.phase,free=1-Math.exp(-s/.65);
   const n=end||!i?8:2;
   for(let j=0;j<=n;j++){
    const t=end?lip[j]:!i?foot[j]:j-1,edge=Math.abs(t);
    // The two corners break back further than the middle of the lip.
    // Limit the setback by the last span so short flakes cannot invert.
    const nick=end&&(j===2||j===6)?.34+.19*Math.sin(phase+j):0;
    const bite=end?Math.min(.195*q.width,.88*step)*
     (.16+.58*edge**6+.105*t*Math.sin(phase)+.065*Math.cos(phase+4.1*j)+nick):0;
    const heel=detached&&dir>0&&i===0?Math.min(.12*q.width,.62*p.length/segments):0;
    const along=s-bite+heel*(.75*edge+.15*t*Math.cos(phase)),d=at+bite;
    const u=Math.max(0,along-p.lead)/r;
    const theta=u*(1+.018*u),sn=Math.sin(theta),c=Math.cos(theta);
    const rr=r/(1+.056*u),out=Math.min(along,p.lead)+rr*sn;
    // Keep the coil center fixed beyond the rake so that a second
    // turn cannot climb through the first at the top of the curl.
    const z=r-rr*c+.035*Math.min(along,p.lead);
    // Only the attached end is pinned to the two cylindrical radii.
    // The torn tail relaxes to the rake tangent when unrestrained.
    const root=detached&&dir>0?0:Math.exp(-along/.34);
    const e=q.edge?.[t<0?0:2],mid=q.edge?.[1];
    let after=e?mid.after+(e.after-mid.after)*edge:head.radius;
    let before=e?mid.before+(e.before-mid.before)*edge:after+q.h;
    if(!i&&q.profile){
     // Interpolate local before/after radii at the same axial coordinates
     // used by the strip. A chord from the center to the outside sample
     // cut across the flat and exposed two triangular slivers of the rake.
     const samples=q.profile,last=samples.length-1;
     const pos=Math.max(0,Math.min(last,(last+t*(last+1))*.5));
     const lo=Math.floor(pos),l=samples[lo],r=samples[Math.min(last,lo+1)];
     after=l.after+(r.after-l.after)*(pos-lo);
     before=l.before+(r.before-l.before)*(pos-lo);
    }
    const h=gauge*(before-after)/q.h;
    const ripple=Math.sin(phase+5.3*d+1.8*t)+.5*Math.sin(13*d+phase*3+t);
    const side=t*q.width*.5*(1+free*(.021*ripple-(end?.105*edge**4:0)));
    const tilt=free*(side*(p.twist+.053*Math.sin(phase+2*d))+
      q.width*(.026*edge*edge+.006*ripple));
    const x=q.x-head.x+side+p.skew*Math.max(0,along-buried)*.56;
    for(let face=0;face<2;face++){
     const k=end?endVertex(j,face):!i?rootVertex(j,face):i*6+3*face+j;
     const up=h*face+tilt;
     // Keep the radial cut anchored at both measured radii. Reverse
     // rubs shed on the clearance side into the widening gap below.
     const gaugeOffset=up*(1-root);
     const y=dir>0?-out+gaugeOffset*sn:-.12*along-gaugeOffset;
     // The shear plane turns incoming stock up onto the rake. At
     // the lip, keep the inner face at cutting height and let the
     // outer face rise one incoming thickness. The exposed sheet
     // then blends into the compressed gauge along the contact.
     const rise=face*root*(before-after);
     const height=dir>0?Math.max(0,z+gaugeOffset*c+rise):-along;
     p.vertices[k].set(x,y-(after-head.radius+face*(before-after))*root,height);
     p.glint[k]=(1+.023*ripple+.065*edge+(end?.11:0))*(face?1.05:.93);
     p.uv[k*2]=phase+side*.68;p.uv[k*2+1]=d*.68
    }
   }
  }
  for(let i=0;i<=segments;i++){
   const end=i===segments,n=end||!i?8:2,V=p.vertices;
   for(let face=0;face<2;face++)for(let j=0;j<=n;j++){
    const k=end?endVertex(j,face):!i?rootVertex(j,face):6*i+3*face+j;
    if(!i){
     const m=j<4?0:1,next=6+3*face+m;
     a.copy(V[next]).lerp(V[next+1],foot[j]+1-m).sub(V[k]);
     // Shade the shoulder against its full span, without resolving
     // individual stock cells as hard ridges in the fresh wax.
     b.subVectors(V[rootVertex(Math.min(n,j+3),face)],V[rootVertex(Math.max(0,j-3),face)]);
    }else if(end){
     const m=Math.min(1,j>>2),prev=tip-6+face*3+m;
     a.copy(V[prev]).lerp(V[prev+1],lip[j]+1-m);
     a.subVectors(V[k],a);
     b.subVectors(V[endVertex(Math.min(n,j+1),face)],V[endVertex(Math.max(0,j-1),face)]);
    }else{
     const next=i===segments-1?endVertex(j*4,face):k+6;
     a.subVectors(V[next],V[i?k-6:k]);
     b.subVectors(V[j<n?k+1:k],V[j?k-1:k]);
    }
    const N=p.normals[k].crossVectors(a,b).normalize().multiplyScalar(face?1:-1);
    if(j===0||j===n)N.addScaledVector(b.normalize(),j?.13:-.13);
    if(end)N.addScaledVector(a.normalize(),.18);
    N.normalize()
   }
  }
 }
 function snap(p,still=false){
  if(!p.volume){pool.push(p);return}
  shape(p,true);fractures++;
  // The three-times denser break line still represents only one section.
  a.set(0,0,0);
  for(let k=0;k<verts;k++)a.addScaledVector(p.vertices[k],k>=6&&k<tip?1:1/3);
  a.multiplyScalar(1/(tip+6));
  for(const q of p.vertices)q.sub(a);
  p.pos.add(a);
  // Center-of-mass velocity of an advected strand is the material
  // speed times its end-to-end vector divided by total arc length.
  const speed=still?0:p.flux;
  if(typeof workshopSound!=='undefined')workshopSound.tear?.(p.pos.x,p.pos.y,p.pos.z,p.volume,speed);
  p.vel.subVectors(p.vertices[endVertex(4)],p.vertices[1]).multiplyScalar(speed/Math.max(.001,p.length));
  p.spin.set(-1,-p.skew,0).normalize();p.omega=speed/Math.max(.25,p.radius)*.46;
  p.roll=releaseRimSpeed(p,speed);
  p.rows=null;p.root=null;airframe(p);
  moving.push(p)
 }
 // Read the current poses of the surfaces that can carry swarf. A change
 // to the exploded motion changes the actual contact planes.
 let spread=0;
 const contacts=[1,41,60,61,65,99],offsets={},speeds={};
 for(const n of contacts){offsets[n]=vec();speeds[n]=vec()}
 let surface=0;
 function support(z,id){surface=id;return z}
 // Half-width of the printed insert at the rake face (tooling.py).
 function rakeWidth(back){
  if(back<0||back>21)return -1;
  if(back<.22)return .53+Math.sqrt(Math.max(0,back*(.44-back)));
  if(back<1.12)return .75-.20*(back-.22);
  if(back<1.42)return .57;
  if(back<4.1)return .57+1.18*(back-1.42)/2.68;
  if(back<16)return 1.75+3.15*(back-4.1)/11.9;
  return 4.9+.14*(back-16)
 }
 function floor(x,y,ceiling=Infinity){
  const sx=146+sim.x,sy=sim.zero+sim.d;
  let t=offsets[61],dx=x-sx-t.x,ax=Math.abs(dx),dy=y-sy-t.y,back=-13-dy;
  if(100+t.z<=ceiling){
   if(ax<=rakeWidth(back))return support(100+t.z,61);
   if(dy<=-33&&dy>=-55&&ax<=8.5)return support(100+t.z,61);
  }
  t=offsets[65];ax=Math.abs(x-sx-t.x);dy=y-sy-t.y;
  if(ax<=25&&Math.abs(dy+43)<4.55&&96.55+t.z<=ceiling)return support(96.55+t.z-Math.abs(dy+43),65);
  t=offsets[60];dx=x-sx-t.x;ax=Math.abs(dx);dy=y-sy-t.y;
  if(ax<=14&&dy<=-30&&dy>=-94){
   const h=t.z+Math.min(99,64+35*(dy+94)/36);if(h<=ceiling)return support(h,60)
  }
  if(dx>=-16.9&&dx<=20&&dy>=-137&&dy<=15&&64+t.z<=ceiling)return support(64+t.z,60);
  t=offsets[41];
  if(x>24+t.x&&x<263+t.x&&Math.abs(y+58-t.y)<5&&39+t.z<=ceiling)return support(34+t.z+Math.sqrt(25-(y+58-t.y)**2),41);
  t=offsets[1];
  if(x>89&&x<203&&Math.abs(y)<16&&35+t.z<=ceiling)return support((Math.abs(y)<6?33:35)+t.z,1);
  if(x>0&&x<292&&y>=-72&&y<=58&&20+t.z<=ceiling)return support(20+t.z,1);
  return support(y>=-78?0:-Infinity,0)
 }
 function resolveSupports(dt,progress){
  const old=spread;spread=progress;
  if(!spread&&!old)return;
  const displaced=new Set();
  for(const n of contacts){
   const off=offsets[n],v=speeds[n];
   const pose=typeof atlas!=='undefined'&&atlas.items.get(n)?.track;
   v.copy(off).negate();
   if(!progress)off.setScalar(0);
   else if(pose)off.copy(pose);
   v.add(off);
   if(v.lengthSq()>1e-9)displaced.add(n);
   v.multiplyScalar(1/Math.max(1/240,dt))
  }
  if(!displaced.size)return;
  wake([slide,base,rake],displaced,dt)
 }
 function wake(trays,displaced,dt,strip){
  for(const tray of trays){
   const moved=strip||tray.pieces.some(e=>displaced.has(e.surface));
   if(!moved)continue;
   // Wake contacts only as their real support moves. Positions at rest
   // were compacted into the geometry buffer, not a second particle pool.
   const buf=tray.buf,att=buf.mesh.geometry.attributes;
   const retained=[];
   for(let slot=0;slot<tray.pieces.length;slot++){
    const item=tray.pieces[slot],p=allocate();
    p.q.identity();p.age=p.bounces=p.omega=0;p.spin.set(1,0,0);p.volume=item.volume;
    p.pos.copy(item.pos).add(buf.mesh.position);p.color.copy(item.color);p.direction=item.direction;
    for(let j=0;j<verts;j++){
     p.vertices[j].fromBufferAttribute(att.position,slot*verts+j).sub(item.pos);
     p.normals[j].fromBufferAttribute(att.normal,slot*verts+j);
     p.uv[j*2]=att.uv.getX(slot*verts+j);p.uv[j*2+1]=att.uv.getY(slot*verts+j);
     p.glint[j]=att.color.getX(slot*verts+j)/p.color.r
    }
    p.unseated=false;p.roll=0;p.width=0;p.radius=item.radius;p.skew=item.skew;
    p.vel.setScalar(0);
    if(displaced.has(strip?item:item.surface))airframe(p);
    if(strip&&displaced.has(item)){
     // A glancing collision with the incoming ribbon. Resolve the
     // transverse component away from the contact, in slide coordinates.
     const side=p.pos.x-strip.root.x;
     const sign=Math.sign(side||strip.skew||p.skew);
     p.roll=sign*strip.flux*.65;
     p.vel.set(sign*.32*strip.flux,-.18*strip.flux,0);
     moving.push(p)
    }else if(!strip&&displaced.has(item.surface)){
     const v=speeds[item.surface];
     // Normal impulse carries the flake upward. Tangential pickup is
     // Coulomb-limited, so fast horizontal withdrawal lets it fall.
     const friction=Math.min(1,.29*(9810*dt+Math.max(0,v.z))/(Math.hypot(v.x,v.y)||1));
     p.vel.set(v.x*friction,v.y*friction,Math.max(0,v.z));
     p.vel.clampLength(0,270);p.unseated=true;unseated++;moving.push(p);
    }else retained.push([p,item.surface])
   }
   tray.clear();
   for(const [p,id] of retained){tray.add(p,id);pool.push(p)}
   tray.buf.finish()
  }
 }
 function sweepRake(strip){
  // Test the growing ribbon against local bounds, only on new removal.
  // A stopped spindle must never keep shoving previously settled chips.
  shape(strip);
  const hit=new Set();
  for(const item of rake.pieces){
   for(let j=0;j<verts;j++){
    point.copy(strip.vertices[j]).add(strip.pos).sub(rake.buf.mesh.position);
    if(item.bounds.containsPoint(point)){hit.add(item);break}
   }
  }
  if(hit.size)wake([rake],hit,0,strip)
 }
 const turn=new T.Quaternion();
 function radius(x,dy,dz){
  // Keep the last curls on the wax after breakthrough. Transform queries
  // back to the rocking live-center section and leave the kerf open.
  const c=sim.parted;
  if(c&&x>c.left){
   const a=c.angle,xx=x-186,zz=dz+c.B;
   x=186+xx*Math.cos(a)+zz*Math.sin(a);
   if(x<c.right)return 0;
   const z=zz*Math.cos(a)-xx*Math.sin(a)-c.B;
   return stockRadius(x,dy,z)+Math.hypot(dy,dz)-Math.hypot(dy,z)
  }
  return stockRadius(x,dy,dz)
 }
 function stockRadius(x,dy,dz){
  const i=Math.max(0,Math.min(BENCH.n-1,Math.round((x-116-offsets[99].x)/BENCH.dx)));
  const phi=Math.round(Math.atan2(dz,dy)*BENCH.angles/(2*Math.PI)-sim.theta);
  const j=(phi%BENCH.angles+BENCH.angles)%BENCH.angles;
  return sim.R-sim.surface[i*BENCH.angles+j]
 }
 // A detached curl still carries the rotation of the strip. Its skew
 // and eccentricity set which side of the narrow rake receives the load.
 function releaseRimSpeed(p,speed){
  if(p.direction<0||!speed)return 0;
  const side=p.pos.x-(146+sim.x);
  // Effective oblique release is estimated. Bound the rotational
  // budget by the strip energy left after its bulk translation.
  const rim=Math.sqrt(Math.max(0,speed*speed-p.vel.lengthSq()));
  // An oblique ribbon already travels sideways. Project the residual
  // spin across the face to avoid counting that motion twice.
  return Math.sign(side||p.skew)*.76*rim*Math.sqrt(1-p.skew*p.skew)
 }
 // Aerodynamic response of a detached ribbon. Seven patches sample both
 // the straight tail and the changing surface normal around the curl.
 // Positions are body-local, so a chip can be woken in a different pose.
 const panels=7,wind=vec(),torque=vec(),omega=vec(),arm=vec(),face=vec(),cross=vec();
 function airframe(p){
  let area=0,inertia=0,reach=0;
  if(!p.patches)p.patches=Array.from({length:panels},()=>({r:vec(),n:vec()}));
  for(let i=0;i<panels;i++){
   const patch=p.patches[i],j=Math.round((i+.5)*segments/panels)*6;
   const first=Math.round(i*segments/panels)*6+1;
   const last=i===panels-1?endVertex(4):Math.round((i+1)*segments/panels)*6+1;
   const V=p.vertices;
   // Chord through the section and local width including any taper.
   a.subVectors(V[last],V[first]);b.subVectors(V[j+2],V[j]);
   patch.n.crossVectors(a,b);
   patch.area=patch.n.length();patch.n.normalize();
   patch.r.addVectors(V[j+1],V[j+4]).multiplyScalar(.5);
   area+=patch.area;
   inertia+=patch.area*(patch.r.lengthSq()+(a.lengthSq()+b.lengthSq())/12)
  }
  // Air/wax density ratio, estimated broadside Cd, area / volume in
  // inverse mm. Bound unresolved feather edges below the mesh resolution.
  for(const v of p.vertices)reach=Math.max(reach,v.lengthSq());
  p.extent=Math.sqrt(reach);
  // Broad, fine shavings get slightly more screen time than a thick chip.
  const thickness=p.volume/Math.max(area,1e-9);
  p.flightScale=106+114*Math.sqrt(thickness/(.037+thickness));
  p.invI=1/Math.max(.08,.72*inertia/Math.max(1e-9,area));
  p.drag=.5*(1.2/910)*1.22/Math.max(1e-9,p.volume,area*.004);
 }
 function aerodynamics(p,dt){
  wind.setScalar(0);torque.setScalar(0);
  omega.copy(p.spin).multiplyScalar(p.omega);
  for(const patch of p.patches){
   arm.copy(patch.r).applyQuaternion(p.q);
   face.copy(patch.n).applyQuaternion(p.q);
   // Relative normal speed at the patch includes the rotational velocity.
   // The same pressure impulse translates the curl and turns it about
   // its center. Each patch resists motion in either direction.
   cross.crossVectors(arm,face);
   const vn=p.vel.dot(face)+omega.dot(cross);
   const c=p.drag*patch.area*Math.abs(vn)*dt;
   const impulse=-vn*c/(1+c*(1+p.invI*cross.lengthSq()));
   wind.addScaledVector(face,impulse);
   torque.addScaledVector(cross,impulse)
  }
  p.vel.add(wind);
  omega.addScaledVector(torque,p.invI);
  p.omega=Math.min(56,omega.length())/(1+dt*1.6);
  if(p.omega>1e-7)p.spin.copy(omega).normalize()
 }
 // The distance from tool to slide is only 36 mm. Give free flight more
 // screen time as speed builds. Reparameterize the entire rigid-body step,
 // including rotation, instead of changing gravity or clipping positions.
 // This changes no cutting time, chip volume or RPM.
 function flightTime(p,seconds){
  const speed=p.vel.length();
  return seconds/Math.sqrt(1+(speed/p.flightScale)**2)
 }
 // At fracture the next strip can push directly against the torn tail.
 // Earlier we only woke *settled* curls, so the new strip could run
 // through one still rolling off the lip. Transfer the closing velocity
 // at this contact while the new material is sliding along the rake.
 function pushTail(p,dt){
  if(!p.roll||!p.width||p.unseated||p.age>.18||idle>dt||!sim.spinning||spread||!roots.length)return;
  point.copy(p.vertices[1]).applyQuaternion(p.q).add(p.pos);
  for(const r of roots){
   if(r.direction<0||!r.flux||r.length>r.lead+r.radius)continue;
   const reach=Math.min(r.length,r.lead);
   const back=-r.root.radius-point.y;
   if(back<-.15||back>reach+r.flux*dt||point.z>100.18+back*.055||point.z<99.92)continue;
   const dx=point.x-r.root.x,span=(r.width+p.width)*.5;
   if(Math.abs(dx)>=span)continue;
   const along=Math.max(0,1-(Math.abs(dx)/span)**2);
   const closing=Math.max(0,r.flux+p.vel.y);
   // At low flow the cut can fold under the loose tail instead of
   // overcoming rolling resistance. Use the same loss as rake contact.
   const impulse=Math.max(0,closing-.0015*9810)*along*(1-Math.exp(-dt*470));
   p.vel.y-=.57*impulse;
   // The unsupported edge tips outward under an eccentric push.
   p.roll+=Math.sign(p.roll)*impulse*(.40+.22*Math.abs(dx)/span);
  }
 }
 function move(p,seconds){
  const dt=flightTime(p,seconds);
  p.age+=dt;
  pushTail(p,dt);
  aerodynamics(p,dt);
  p.q.premultiply(turn.setFromAxisAngle(p.spin,p.omega*dt));
  const px=p.pos.x,py=p.pos.y,pz=p.pos.z;
  p.vel.z-=9810*dt;p.pos.addScaledVector(p.vel,dt);p.pos.z+=4905*dt*dt;
  const wax=offsets[99],near=(!sim.parted||!inspecting())&&Math.abs(p.pos.x-146-wax.x)<40&&Math.abs(p.pos.z-100-wax.z)<=sim.R+3;
  // Tangential friction with the spinning outer surface. Query the cut
  // map in the material frame rather than colliding with the virgin OD.
  if(near){
   const dy=p.pos.y-wax.y,dz=p.pos.z-100-wax.z,r=Math.hypot(dy,dz);
   let depth=radius(p.pos.x,dy,dz)-r,ny=dy/(r||1),nz=dz/(r||1);
   // The outer turn is often the first point to catch. A centroid-only
   // collision permits half a fresh curl to sink into the cylinder.
   for(let k=0;k<verts;k+=12){
    point.copy(p.vertices[k]).applyQuaternion(p.q).add(p.pos);
    const y=point.y-wax.y,z=point.z-100-wax.z,rr=Math.hypot(y,z);
    const d=radius(point.x,y,z)-rr;
    if(d>depth&&rr>.01){depth=d;ny=y/rr;nz=z/rr}
   }
   if(depth>0){
    p.pos.y+=depth*ny;p.pos.z+=depth*nz;
    const rad=r+depth;
    const hit=Math.max(0,-p.vel.y*ny-p.vel.z*nz);
    const slip=(sim.spinning?sim.edgeSpeed:0)*rad+p.vel.y*nz-p.vel.z*ny;
    const shear=Math.max(-.32*hit,Math.min(.32*hit,slip));
    p.vel.y+=1.12*ny*hit-shear*nz;p.vel.z+=1.12*nz*hit+shear*ny
   }
  }
  if(p.pos.z< -155){lost+=p.volume;return true}
  if(p.vel.z>0)return false;
  // A fast crossing must still see the surface it passed this step.
  const top=Math.max(pz+.05,p.pos.z+4);
  if(!spread&&floor(p.pos.x,p.pos.y)>top&&floor(px,py)<top){
   if(floor(p.pos.x,py)>top){p.pos.x=px;p.vel.x*=-.28}
   if(floor(p.pos.x,p.pos.y)>top){p.pos.y=py;p.vel.y*=-.28}
  }
  const z=floor(p.pos.x,p.pos.y,top),id=surface;
  if(!Number.isFinite(z))return false;
  // No point can be close enough for contact yet. This avoids a full
  // ribbon sweep for every piece of a newly released pile.
  if(p.pos.z-p.extent>z+(p.unseated?1:10))return false;
  const tray=id===61?rake:[60,65].includes(id)?slide:base;
  let correction=-Infinity,cx=0,cy=0;
  for(let i=0;i<verts;i+=p.unseated?6:2){
   point.copy(p.vertices[i]).applyQuaternion(p.q).add(p.pos);
   const plane=floor(point.x,point.y,z+1);
   let height=plane;
   if(i%6===4&&i>8&&i<verts-8){
    const other=tray.top(point.x,point.y);
    if(other<z+10&&other<=point.z+(pz-p.pos.z)+.6)height=Math.max(plane,other)
   }
   if(height-point.z>correction){correction=height-point.z;cx=point.x;cy=point.y}
  }
  if(correction<0)return false;
  p.pos.z+=correction+.01;
  const speed=-p.vel.z;
  if(speed>55&&typeof workshopSound!=='undefined')workshopSound.chip(p.pos.x,p.pos.y,p.pos.z,speed,p.volume);
  const dx=p.pos.x-cx,dy=p.pos.y-cy,lever=Math.hypot(dx,dy);
  if(id===61&&!spread&&!p.unseated&&p.roll&&p.pos.y>sim.zero+sim.d-34){
   // At contact, convert remaining angular momentum to translation.
   // Rolling loss is estimated independently of sliding friction.
   // Tangential contact impulse for a thin hoop (I = m r²).
   // Equal and opposite changes to COM speed and rim speed.
   const impulse=Math.max(-.32*speed,Math.min(.32*speed,(p.roll-p.vel.x)*.5));
   p.vel.x+=impulse;p.roll-=impulse;
   const travel=Math.hypot(p.vel.x,p.vel.y);
   const scale=travel?Math.max(0,1-.0015*speed/travel):0;
   p.vel.x*=scale;p.vel.y*=scale;p.vel.z=0;p.roll*=scale;
   // Blend the remnant curl rotation into rolling contact. The
   // unsupported side tips under its weight as it reaches the edge.
   const response=1-Math.exp(-dt*74);
   omega.copy(p.spin).multiplyScalar(p.omega);
   a.set(-p.vel.y,p.vel.x,0).multiplyScalar(1/p.radius);
   omega.lerp(a,response);
   if(lever>.15)omega.addScaledVector(b.set(-dy,dx,0),Math.min(6/lever,dt*9810*p.invI*.36));
   p.omega=Math.min(44,omega.length());
   if(p.omega>1e-6)p.spin.copy(omega).normalize();
   if(scale){p.bounces++;return false}
   p.roll=0
  }
  const perched=p.pos.z-z>3.2;
  const slip=Math.hypot(p.vel.x,p.vel.y);
  if(p.age<.43&&(speed>50||slip>9||perched||p.unseated&&speeds[id]?.lengthSq()>1)){
   // Inelastic normal contact plus kinetic friction. A contact off the
   // center of mass converts part of the impact to roll about that edge.
   const scale=slip>0?Math.max(0,1-.26*speed/slip):0;
   p.vel.x*=scale;p.vel.y*=scale;p.vel.z=speed*.13;
   if(p.unseated&&speeds[id]){
    const v=speeds[id];
    const pickup=.26*speed;
    p.vel.x+=Math.max(-pickup,Math.min(pickup,v.x-p.vel.x));
    p.vel.y+=Math.max(-pickup,Math.min(pickup,v.y-p.vel.y));
    p.vel.z+=Math.max(0,v.z);
    p.vel.clampLength(0,270)
   }
   if(lever>.05){
    const kick=(perched?.26:.085)*speed/lever;
    p.vel.x+=dx*kick;p.vel.y+=dy*kick;
    p.spin.set(-dy,dx,0).normalize();p.omega=Math.min(48,.4*speed/lever)
   }
   p.bounces++;return false
  }
  if(spread&&p.unseated){lost+=p.volume;return true}
  tray.add(p,id);return true
 }
 function clear(){
  pool.push(...moving,...roots);moving.length=roots.length=pending.length=0;
  seed=1;previous=sim?.volume||0;idle=consumed=lost=recycled=rootCuts=fractures=unseated=fines=0;
  slide.clear();base.clear();rake.clear();flights[0].reset();
  while(flights.length>1){
   const {mesh}=flights.pop();group.remove(mesh);mesh.geometry.dispose()
  }
 }
 function update(s,dt,progress=0,elapsed=dt){
  group.visible=!!s;
  if(!s)return false;
  if(sim!==s||s.volume<previous){
   if(sim&&sim.shavings===api)delete sim.shavings;
   sim=s;clear();sim.shavings=api
  }
  slide.buf.mesh.position.set(s.x,s.zero+s.d,0);
  rake.buf.mesh.position.copy(slide.buf.mesh.position);
  resolveSupports(elapsed,progress);
  const delta=Math.max(0,s.volume-previous);
  previous=s.volume;consumed+=delta;
  // Legacy volume-only callers supply no cross sections. Bench cuts
  // always use the individual committed strips above.
  if(delta&&!pending.length)record(s,s.chipX,s.d,1.08,.0324,delta);
  if(!delta&&!roots.length&&!moving.length)return false;
  // Material is committed on the spindle clock. Already detached
  // shavings follow the display clock even during 3x and 6x feed.
  const steps=Math.max(1,Math.ceil(elapsed*240)),step=elapsed/steps;
  let at=0;
  for(let j=0;j<steps;j++){
   const end=Math.round((j+1)*pending.length/steps);
   idle=end>at?0:idle+dt/steps;
   while(at<end)grow(pending[at++]);
   for(let i=roots.length-1;i>=0;i--){
    const p=roots[i],q=p.root;
    // A bound cutter holds the unfinished strip at its exact last
    // cross section. Motion away breaks the root, not a timer.
    const separated=Math.abs(q.x-146-s.x-q.side)>.075||s.gap>q.radius+.025;
    const passed=q.sector!==undefined&&Math.abs(s.swept-p.lastSweep)>1;
    if((at===pending.length&&(progress||s.parted||separated||passed))||
       q.sector===undefined&&idle>.065){
     snap(p,!s.spinning||s.jammed);roots.splice(i,1)
    }
   }
   if(step>0)for(let i=moving.length-1;i>=0;i--){
    const p=moving[i];if(move(p,step)){pool.push(p);moving.splice(i,1)}
   }
  }
  pending.length=0;drawFlight();rake.buf.finish();slide.buf.finish();base.buf.finish();
  return !!(moving.length||roots.some(p=>p.root.sector===undefined)||roots.length&&s.spinning&&!s.byHand)
 }
 function state(){
  const parts=[...moving,...roots,...slide.pieces,...rake.pieces,...base.pieces];
  return {forming:!!roots.length,falling:moving.length,slide:slide.pieces.length+rake.pieces.length,rake:rake.pieces.length,base:base.pieces.length,
   consumed,visibleVolume:parts.reduce((n,p)=>n+p.volume,0),lost,fines,recycled,rootCuts,fractures,unseated,
   attached:roots.map(p=>({x:p.root.x,radius:p.root.radius,width:p.root.width,length:p.length,volume:p.volume,direction:p.direction}))}
 }
 const api={update,clear,record,state};return api
}
