'use strict';
const bodies = /*PARTS*/;
// Offsets apply only in the exploded illustration. Increase the vertical
// separation to clear the adjacent shafts and the two spindle caps.
const separation={'17-Jam-Nut':[-209,0,74],'45-Guide-key':[-80,-48,48],'46-Guide-key':[84,-35,62],'51-Thrust-cap':[48,-22,88],'52-Way-gib':[82,105,33],'10-Headstock':[-48,0,2],'11-Spindle':[-83,0,74],'12-Spur-Arbor':[-45,0,74],'20-Tailstock':[48,0,2],'21-Live-Centre':[34,0,74],'22-Quill':[126,0,74],'23-Lock-Ring':[102,0,18],'13-Handwheel':[-146,0,74],'14-Hub-Nut':[-181,0,74],'15-Crank-Axle':[-236,0,74],'16-Grip':[-190,0,74],'41-Longitudinal-feed':[70,-110,0],'60-Cross-slide':[0,-100,110],'61-Scraper':[0,-100,162],'62-Depth-dial':[0,-152,110],'99-Wax':[0,0,102]};
const trace=/*TRACE*/;
let wheelPhase=0;
// A multicolor body is an inseparable part of its parent. Pick and isolate
// the entire printed object even when the pointer hits a fine inlay.
const entries = [...new Set(bodies.map(b=>b.part))].sort((a,b)=>a.localeCompare(b, 'en', {numeric:true})).map(part=>{
  const matching=bodies.filter(b=>b.part===part);
  return {...matching[0],colors:matching.map(({hex,color})=>({hex,color}))};
});
const indexByName = new Map(entries.map((e,i)=>[e.part,i]));
const raw = '/*MESHES*/';
const $ = s => document.querySelector(s);
const T = THREE;
const v = (x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp = T.MathUtils.clamp;
const tau = Math.PI*2;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const angles = {home:[-.51,.33],follow:[-.48,1.02],front:[0,0],top:[0,Math.PI/2-1e-6],end:[-Math.PI/2,0],back:[Math.PI,0]};
const state = {home:true,follow:false,feed:0,dir:1,running:false,explode:0,expanded:false,selected:-1,solo:false,zoom:1,az:angles.home[0],el:angles.home[1],panX:0,panY:0};
let renderer,scene,camera,world,ground,post,screen,buffer,fx,shadows,drawQueued=false,previous=0;
let pieces=[],scale=1,animated=false,layout,hover,dragged=false;
const pointers=new Map(),ray=new T.Raycaster();

/*SURFACES*/
/*CUTTING*/
/*GUIDE*/
/*BENCH*/
let photoLens=true, studyPhase=0, lens, flatCam, lamp, inspection='', showWax=true;
const studies={
  wheel:[-1.04,.44,-2,0,100,107,106],
  reverse:[1.12,.55,-2,0,100,107,106],
  rim:[-1.04,.56,-8,-22,134,32,22],
  edge:[-1.28,.78,-3,1,120.8,18,12],
  infill:[1.12,.64,4,-14,109,31,20]
};
async function loadGeometry(){
  const data = await inflate(raw);
  const meshes=[];
  for(let offset=0;offset<data.byteLength;){
    const [num,idx]=new Uint32Array(data,offset,2);
    offset+=8;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(data,offset,num*3),3));
    offset+=num*12;
    geo.setIndex(new T.BufferAttribute(new Uint32Array(data,offset,idx),1));
    offset+=idx*4;
    geo.setAttribute('normal',new T.BufferAttribute(new Int16Array(data,offset,num*3),3,true));
    offset+=num*6+num%2*2;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    meshes.push(geo);
  }
  return meshes;
}

function setup(geometries){
  renderer=new T.WebGLRenderer({alpha:true,powerPreference:'high-performance',antialias:false});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  $('#canvas').append(renderer.domElement);
  renderer.domElement.setAttribute('aria-label','Interactive model of the Meridian hand-cranked lathe');
  scene=new T.Scene();
  world=new T.Group();
  scene.add(world);
  camera=new T.OrthographicCamera(-1,1,1,-1,2,1700);
  camera.up.set(0,0,1);
  flatCam=camera;lens=new T.PerspectiveCamera();
  lens.up.set(0,0,1);
  const sky=new T.HemisphereLight(0xe1eafa,0xfbe8d8,.61);
  sky.position.set(0,0,1);scene.add(sky);
  const light=(position,color,intensity)=>{
    const l=new T.DirectionalLight(color,intensity);
    l.target.position.set(118,0,60);l.position.copy(l.target.position).add(position);
    scene.add(l,l.target);return l;
  };
  const key=light(v(-180,-235,430),0xfff9f0,2.17);
  lamp=key;key.castShadow=true;
  const shadow=key.shadow;
  shadow.mapSize.set(2048,2048);
  Object.assign(shadow.camera,{left:-270,right:270,top:250,bottom:-250,near:10,far:1000});
  shadow.camera.updateProjectionMatrix();
  shadow.normalBias=.25;shadow.bias=-.00014;
  const bounce=light(v(170,170,240),0xfff2de,1.19);
  bounce.castShadow=true;
  bounce.shadow.mapSize.set(1024,1024);
  Object.assign(bounce.shadow.camera,{left:-238,right:238,top:220,bottom:-220,near:5,far:790});
  bounce.shadow.camera.updateProjectionMatrix();
  bounce.shadow.normalBias=.33;bounce.shadow.bias=-.0002;
  light(v(-120,80,25),0xd9e7ff,.53);
  light(v(340,-200,40),0xebf3ff,.52);
  ground=new T.Mesh(new T.PlaneGeometry(2500,2500),new T.ShadowMaterial({opacity:.115,depthWrite:true}));
  ground.position.set(118,0,-.12);
  ground.receiveShadow=true;
  scene.add(ground);
  pieces=bodies.map(e=>{
    const i=indexByName.get(e.part);
    const c = new T.Color(e.hex);
    // Even black plastic reflects a little light.
    c.r = Math.max(e.color==='N'?.002:.012,c.r); c.g = Math.max(.012,c.g); c.b = Math.max(.012,c.b);
    const mat=new T.MeshStandardMaterial({color:c,roughness:.47,metalness:0});
    attachPrint(mat,e);
    const mesh=new T.Mesh(geometries[e.mesh],mat);
    mesh.castShadow=mesh.receiveShadow=true;
    const pivot=e.group==='spindle'?v(0,0,100):e.group==='feed'?v(0,-58,34):v();
    mesh.userData={i,pivot,explode:v(...(separation[e.part]||e.explode||[0,0,0])),group:e.group};
    if(e.part==='99-Wax')stock=makeStock(mesh);
    world.add(mesh);
    return mesh;
  });
  setupPost();
  setupControls();setupCut();setupBench();
  resize();
}

let accumulation,present,settleTimer,refineFrame;
const offsets=[[0,0],[.37,.22],[-.37,-.22],[-.19,.40],[.19,-.40],[.43,-.29],[-.43,.29],[.12,.12],[-.12,-.12]];
function setupPost(){
  // Reconstruct camera-space depth from either lens to estimate
  // local occlusion at two physical scales. The studio background stays clear.
  buffer=new T.WebGLRenderTarget(1,1,{samples:renderer.capabilities.isWebGL2?4:0});
  buffer.texture.colorSpace=T.SRGBColorSpace;
  buffer.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  post=new T.Scene();screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
  fx=new T.ShaderMaterial({
    uniforms:{desk:{value:1},focus:{value:0},jitter:{value:0},filmOffset:{value:new T.Vector2()},weight:{value:1},image:{value:buffer.texture},depthMap:{value:buffer.depthTexture},
      px:{value:new T.Vector2(1,1)},mm:{value:1},floorOpacity:{value:1},
      floorCenter:{value:v()},axisX:{value:v()},axisY:{value:v()}},
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 st;
      uniform sampler2D image,depthMap;
      uniform vec2 px;
      uniform vec3 floorCenter,axisX,axisY;
      uniform float mm,floorOpacity,weight;
      uniform float focus,jitter,desk;
      float speck(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float tex(vec2 p){
        vec2 q=floor(p),a=fract(p);a=a*a*(3.-2.*a);
        return mix(mix(speck(q),speck(q+vec2(1,0)),a.x),
                   mix(speck(q+vec2(0,1)),speck(q+vec2(1)),a.x),a.y)-.5;
      }
      // Satin desk in physical millimetres. Curl, fine longitudinal grain,
      // pores and reflected window light roll off toward the horizon.
      vec3 timber(vec2 xy){
        vec2 q=mat2(.99875,-.04998,.04998,.99875)*xy+vec2(171.,32.);
        q.y+=5.2*tex(q*vec2(.006,.018))+.41*tex(q*vec2(.024,.096));
        float curl=tex(q*vec2(.009,.085));
        float broad=tex(q*vec2(.007,.038));
        q.y+=curl*1.35;
        float fiber=tex(q*vec2(.068,2.4));
        float line=tex(q*vec2(.018,.65));
        float rings=abs(sin(q.y*1.32+line*.82+fiber*.28));
        float pore=tex(q*vec2(.38,5.));
        float pigment=.09*broad+.04*curl+.027*line+.053*fiber+.038*pore-.031*pow(rings,12.);
        vec3 tone=vec3(.87,.776,.65)+pigment*vec3(.77,1.,1.18);
        float sun=smoothstep(-210.,90.,xy.y-.25*xy.x);
        return mix(tone,vec3(.98,.965,.935),.13+.44*sun);
      }
      uniform vec2 filmOffset;
      float depth(vec2 uv){
        float s=texture2D(depthMap,uv).x;
        return focus>0.?12000./(3000.-s*2996.):s*1698.+2.;
      }
      float occlusion(vec2 uv,float d,vec3 n,float seed){
        float ao=0.;
        vec2 stepDir=vec2(cos(seed),sin(seed));
        mat2 twist=mat2(-.73737,.67549,-.67549,-.73737);
        for(int i=0;i<20;i++){
          float a=(float(i)+.5)*.05;
          float r=min(29.,mm*165.)*a*a+mm*.88;
          vec2 off=stepDir*r;
          vec3 dir=vec3(off,d-depth(uv+px*off/mm));
          float lengthD=length(dir);
          float incidence=max(0.,dot(dir,n)/lengthD-.07);
          ao+=incidence/(1.+lengthD*lengthD*.006);
          stepDir=twist*stepDir;
        }
        return clamp(ao*.186,0.,.75);
      }
      void main(){
        vec4 c=texture2D(image,st);
        float d=depth(st);
        float z1=depth(st-vec2(px.x,0.))-d;
        float z2=d-depth(st+vec2(px.x,0.));
        float z3=depth(st-vec2(0.,px.y))-d;
        float z4=d-depth(st+vec2(0.,px.y));
        vec3 n=normalize(vec3(abs(z1)<abs(z2)?-z1:-z2,abs(z3)<abs(z4)?-z3:-z4,mm));
        float seed=6.283185*speck(gl_FragCoord.xy+jitter*17.32);
        vec3 bg=mix(vec3(.982,.976,.953),vec3(.911,.899,.866),clamp(length(st-vec2(.47,.63))*1.23,0.,1.));
        if(focus>0.){
          float vignette=length((st-vec2(.43,.62))*vec2(.78,.87));
          bg=mix(vec3(.973,.968,.956),vec3(.71,.699,.672),smoothstep(.07,.91,vignette+.16*st.y));
          bg+=vec3(.016,.006,-.009)*(1.-smoothstep(.1,.8,st.y));
        }
        float occ=0.;
        if(c.a>.23)occ=occlusion(st,d,n,seed);
        if(c.a<.98 && floorOpacity>0.){
          float k=focus>0.?d/focus:1.;
          vec3 p=vec3(((st-.5)/px*mm+filmOffset)*k,-d)-floorCenter;
          vec2 xy=vec2(dot(p,axisX),dot(p,axisY));
          if(desk>.5&&focus>0.&&c.a<=.23){
            vec3 satin=timber(xy);
            float rolloff=1.-smoothstep(440.,1200.,length(xy));
            bg=mix(bg,satin*(.34+.66*bg),rolloff*floorOpacity);
          }
          vec2 delta=max(abs(xy)-vec2(130.,48.),0.);
          float footprint=exp(-dot(delta,delta)/437.);
          float pool=exp(-dot(xy/vec2(150.,64.),xy/vec2(150.,64.)));
          if(c.a<=.23&&pool>.02){
            occ=occlusion(st,d,n,seed)*smoothstep(.02,.29,pool)*floorOpacity;
            // Spread the light's cast shadow gently over the studio sweep.
            float shadow=0.;
            vec2 dir=vec2(cos(seed),sin(seed));
            mat2 spin=mat2(-.73737,.67549,-.67549,-.73737);
            for(int i=0;i<10;i++){
              float a=texture2D(image,st+dir*px*(1.17*float(i)+.64)/mm).a;
              shadow+=a<.23?a:c.a;
              dir=spin*dir;
            }
            c.a=mix(c.a,shadow*.1,.95)*(.26+.74*smoothstep(.08,.58,pool));
          }
          if(c.a<=.23) c.a*=smoothstep(.02,.24,pool);
          float contact=exp(-dot(delta,delta)/96.);
          bg*=1.-floorOpacity*(.177*footprint+.138*pool+.25*contact);
        }
        vec3 value=c.rgb/max(c.a,.001);
        if(focus>0.){
          // A restrained shoulder and tiny fill for the darkest cavities.
          value*=1.09-.20*dot(st-.5,st-.5);
          value=min(value,vec3(.74))+.26*(1.-exp(-max(value-.74,vec3(0.))/.26));
          value+=.002;
        }
        vec3 lit=sRGBTransferOETF(vec4(value,1.)).rgb*c.a;
        vec3 color=bg*(1.-c.a)+lit;
        color*=1.-occ*mix(.75,.89,c.a);
        color+=(seed-3.14)*(focus>0.?.004:.00024);
        gl_FragColor=vec4(color,weight);
      }`
  });
  // Accumulate subpixel views only after the mechanism and camera settle.
  // The post shader has already converted to display RGB.
  const quad=new T.PlaneGeometry(2,2);
  fx.transparent=true;fx.depthTest=fx.depthWrite=false;
  post.add(new T.Mesh(quad,fx));
  accumulation=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  present=new T.Scene();
  present.add(new T.Mesh(quad,new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{frame:{value:accumulation.texture}},
    vertexShader:fx.vertexShader,
    fragmentShader:'uniform sampler2D frame; varying vec2 st; void main(){gl_FragColor=vec4(texture2D(frame,st).rgb,1.);}'
  })));
}

function resize(){
  const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(3200000/(w*h)));
  renderer.setPixelRatio(dpr);
  renderer.setSize(w,h);
  const sz=renderer.getDrawingBufferSize(new T.Vector2());
  buffer.setSize(sz.x,sz.y);accumulation.setSize(sz.x,sz.y);
  fx.uniforms.px.value.set(1/sz.x,1/sz.y);
  refreshLayout();
}
function refreshLayout(){
  const hi=$('header').getBoundingClientRect(),lo=$(lesson>=0?'#lesson':'.cutbar').getBoundingClientRect();
  let L=innerWidth*.04,R=innerWidth-L,U=hi.bottom+8,B=lo.top-6;
  if(!$('#index').hidden){
    const side=$('#index').getBoundingClientRect();
    if(side.width>innerWidth*.6) B=side.top-4; else R=side.left-8;
  }
  if(operating){
    const top=$('#benchTop').getBoundingClientRect(),base=$('#controls').getBoundingClientRect();
    U=top.bottom+2;B=base.top-5;L=innerWidth*.025;R=innerWidth-L;
  }
  layout={x:(L+R)/2,y:(U+B)/2,w:Math.max(R-L,64),h:Math.max(B-U,64)};
  request();
}
function transform(){
  if(machineSkin)machineSkin(operating?sim:null);
  if(!operating&&stock)stock.update();
  const {feed,explode,solo,selected}=state;
  const radians=wheelPhase-(inspection?studyPhase:0);
  const depth=cut.push;
  for(const mesh of pieces){
    const {i,pivot,group,explode:delta}=mesh.userData;
    mesh.visible=inspection?i===indexByName.get('13-Handwheel'):solo?i===selected:showWax||entries[i].part!=='99-Wax';
    if(lesson>=0)mesh.visible=lessons[lesson][3].includes(parseInt(entries[i].part));
    mesh.rotation.y=0;
    mesh.rotation.x=group==='spindle'?radians:group==='feed'?-(operating?sim.sx:feed)*tau/3:0;
    mesh.position.copy(pivot).applyQuaternion(mesh.quaternion).negate().add(pivot).addScaledVector(delta,explode);
    if(['saddle','cross','dial'].includes(group))mesh.position.x+=feed;
    if(group==='cross') mesh.position.y+=depth;
    if(entries[i].part.startsWith('64-')){
      mesh.rotation.y=tau*cut.loose/CUT.pitch;mesh.position.y+=cut.loose;
      const a=v(146,0,34);mesh.position.add(a).sub(a.clone().applyQuaternion(mesh.quaternion));
    }
    if(group==='dial'){
      mesh.rotation.y=-tau*cut.stop/CUT.pitch;
      const anchor=v(146,0,34);
      mesh.position.add(anchor).sub(anchor.clone().applyQuaternion(mesh.quaternion));
      if(!operating)mesh.position.y+=depth-cut.stop;
    }
    mesh.material.emissive.setHex(i===selected&&!solo?0x803409:0x000000);
    mesh.material.emissiveIntensity=.54;
    if(operating&&litParts?.includes(parseInt(entries[i].part))){
      mesh.material.emissive.setHex(0xc87519);mesh.material.emissiveIntensity=.22;
    }
    if(mesh.children.length)mesh.children[0].material.emissive.copy(mesh.material.emissive);
    mesh.updateMatrix();
  }
  world.updateMatrixWorld(true);
}

function viewAngles(){
  return state.home&&!state.solo?[state.az+.065*state.explode,state.el-.13*state.explode]:[state.az,state.el];
}
function orient(){
  const {zoom,panX,panY,explode,solo}=state;
  const [az,el]=viewAngles();
  const z=v(Math.sin(az)*Math.cos(el),-Math.cos(az)*Math.cos(el),Math.sin(el));
  const x=v(Math.cos(az),Math.sin(az),0),y=v().crossVectors(z,x);
  const target=v(118,-7,56);
  let width=0,height=0;
  // Fixed assembled bounds prevent the framing from breathing as the crank turns.
  function frame(mode){
    let xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity;
    const include=p=>{
      let X=p.dot(x),Y=p.dot(y);
      xmin=Math.min(xmin,X);ymin=Math.min(ymin,Y);
      xmax=Math.max(xmax,X);ymax=Math.max(ymax,Y);
    };
    const corners=(a,b,mat)=>{
      for(let n=0;n<8;n++){
        const point=v(n&1?a.x:b.x,n&2?a.y:b.y,n&4?a.z:b.z);
        if(mat)point.applyMatrix4(mat);include(point);
      }
    };
    if(mode==='solo'){
      const selected=pieces.filter(m=>m.visible);
      const box=new T.Box3();
      for(const m of selected)box.union(m.geometry.boundingBox);
      target.copy(box.getCenter(v()).applyMatrix4(selected[0].matrixWorld));
      corners(box.min,box.max,selected[0].matrixWorld);
      width=Math.max(1,xmax-xmin);height=Math.max(1,ymax-ymin);
      return;
    }
    if(mode==='home') corners(v(-55,-100,0),v(342,58,152));
    else for(const m of pieces){
      const {min,max}=m.geometry.boundingBox;
      const offset=m.userData.explode.clone().multiplyScalar(explode);
      corners(min.clone().add(offset),max.clone().add(offset));
    }
    width=xmax-xmin;height=ymax-ymin;
    target.addScaledVector(x,(xmin+xmax)/2-target.dot(x)).addScaledVector(y,(ymin+ymax)/2-target.dot(y));
  }
  frame(solo?'solo':'home');
  if(!solo&&explode>0){
    const w=width,h=height,focus=target.clone();
    frame('exploded');
    const t=Math.min(explode*3,1);
    target.lerp(focus,1-t);width=w+(width-w)*t;height=h+(height-h)*t;
  }
  if(state.follow&&!solo){
    target.set(146+state.feed,-9,97);
    width=49;height=35;
  }
  if(inspection){
    const [,,X,Y,Z,W,H]=studies[inspection];
    target.set(X,Y,Z);width=W;height=H;
  }
  if(state.detail&&!solo&&!inspection){
    const [X,Y,Z,W,H]=state.detail;
    target.set(X,Y,Z);width=W;height=H;
  }
  $('#stage').hidden=(cut.over&&cut.mode!=='slip')||!!inspection||state.expanded||!$('#index').hidden;
  const room=Math.min(layout.w/width,layout.h/height);
  scale=Math.max(.001,room*(solo?.81:1-.08*explode)*zoom);
  const ruler=$('#ruler');
  ruler.hidden=!state.detail&&!inspection&&zoom<2&&!solo&&!state.follow;
  $('#gestures').hidden=!ruler.hidden;
  if(!ruler.hidden){
    const mm=[50,20,10,5,2,1,.5,.2,.1,.05].find(i=>scale*i<(innerWidth<450?62:100))||.01;
    ruler.style.width=scale*mm+'px';
    const label=mm+' mm';
    if(ruler.textContent!==label)ruler.textContent=label;
  }
  $('main').classList.toggle('close',!!state.detail||inspection&&width<50||state.follow||zoom>1.1||Math.abs(panY)>layout.h*.1);
  const cx=(innerWidth*.5-layout.x-panX)/scale,cy=(layout.y-innerHeight*.5+panY)/scale;
  const halfW=innerWidth*.5/scale,halfH=innerHeight*.5/scale;
  const photo=photoLens&&!state.solo&&!state.expanded&&explode===0;
  camera=photo?lens:flatCam;
  $('#desk').hidden=!photo||!!inspection;
  const focus=photo?Math.max(inspection?132:state.detail?385:670,Math.max(width,height)*2.38):850;
  if(photo){
    lens.near=4;lens.far=3000;
    lens.aspect=halfW/halfH;lens.fov=Math.atan(halfH/focus)*360/Math.PI;
  }else Object.assign(camera,{left:cx-halfW,right:cx+halfW,top:cy+halfH,bottom:cy-halfH});
  camera.position.copy(target).addScaledVector(z,focus);
  camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  if(photo){
    camera.projectionMatrix.elements[8]=cx/halfW;
    camera.projectionMatrix.elements[9]=cy/halfH;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  const floor=clamp((el-.01)*7,0,1)*(1-explode)*(solo||inspection?0:1);
  ground.visible=floor>.001;
  ground.material.opacity=.188*floor;
  const u=fx.uniforms;
  u.mm.value=1/(scale*renderer.getPixelRatio());
  u.floorOpacity.value=floor;
  u.focus.value=photo?focus:0;
  u.filmOffset.value.set(cx,cy);
  u.floorCenter.value.copy(v(145,-7,0)).applyMatrix4(camera.matrixWorldInverse);
  u.axisX.value.set(x.x,y.x,z.x);u.axisY.value.set(x.y,y.y,z.y);
}

function sampleFrame(i){
  // Shadows are a function of the mechanism and lamp, independent of the
  // viewer's aperture. All 17 camera samples share the first frame's maps.
  const m=camera.projectionMatrix.elements;
  const x=m[12],y=m[13],sx=m[8],sy=m[9];
  const pos=camera.position.clone(),u=fx.uniforms,focus=u.focus.value;
  const pair=Math.ceil(i/2),sign=i%2?1:-1;
  const step=offsets[i===0?0:1+(i-1)%8];
  const dx=2*step[0]/buffer.width,dy=2*step[1]/buffer.height;
  const film=u.filmOffset.value,center=u.floorCenter.value;
  const oldFilm=film.clone(),oldCenter=center.clone();
  u.jitter.value=i;
  if(focus>0.){
    // Concentric, opposite aperture samples keep each displayed pair centered.
    const radius=i?Math.sqrt((pair-.5)/8)*sign:0;
    const phi=pair*2.399963;
    const stop=(inspection?1.50:state.detail?2.25:2.65)/Math.max(1,state.zoom);
    const ax=Math.cos(phi)*radius*stop,ay=Math.sin(phi)*radius*stop;
    camera.translateX(ax);camera.translateY(ay);
    m[8]-=m[0]*ax/focus+dx;
    m[9]-=m[5]*ay/focus+dy;
    center.x-=ax;center.y-=ay;
    film.set(m[8]*focus/m[0],m[9]*focus/m[5]);
  }else{
    m[12]+=dx;m[13]+=dy;
    film.set(-m[12]/m[0],-m[13]/m[5]);
  }
  renderer.shadowMap.autoUpdate=i===0;
  renderer.setRenderTarget(buffer);renderer.render(scene,camera);
  m[12]=x;m[13]=y;m[8]=sx;m[9]=sy;
  camera.position.copy(pos);camera.updateMatrixWorld();
  u.weight.value=1/(i+1);
  renderer.autoClear=false;
  renderer.setRenderTarget(accumulation);renderer.render(post,screen);
  film.copy(oldFilm);center.copy(oldCenter);
  renderer.setRenderTarget(null);
  if(i%2===0)renderer.render(present,screen);
  renderer.autoClear=true;
}
function refine(i){
  if(state.running||animated||document.hidden)return;
  sampleFrame(i);
  if(i<16)refineFrame=requestAnimationFrame(()=>refine(i+1));
  else if(!performance.getEntriesByName('print-refined').length)performance.mark('print-refined');
}
function request(){
  clearTimeout(settleTimer);cancelAnimationFrame(refineFrame);
  if(!drawQueued){drawQueued=true;requestAnimationFrame(draw)}
}
function draw(time){
  drawQueued=false;
  const dt=clamp((time-previous)/1000,0,.20);
  previous=time;
  if(operating)benchTick(dt*clockRate);else if(state.running)tickCut(dt);
  const goal=state.expanded?1:0;
  animated=state.explode!==goal;
  if(animated) state.explode+=clamp(goal-state.explode,-dt*1.45,dt*1.45);
  transform();orient();
  sampleFrame(0);
  if(!$('#loading').hidden){
    $('#loading').hidden=true;
    performance.mark('first-submission');
  }
  if(state.running||animated||operating&&benchActive()) request();
  else if(printMode.value||photoLens)settleTimer=setTimeout(()=>{refineFrame=requestAnimationFrame(()=>refine(1))},125);
}
function syncOffset(){
  syncCut();$('#feed').value=state.feed;
  $('#feed').style.setProperty('--position',((state.feed+28)/.56)+'%');
  $('#readout').textContent=state.feed.toFixed(1)+' mm';
}
function running(on){
  if(on)playFromHere();
  state.running=on;
  $('#run use').setAttribute('href',on?'#pause':'#play');
  $('#run').title=(on?'Pause':'Play')+' mechanism (Space)';
  $('#run').setAttribute('aria-label',(on?'Pause':'Play')+' mechanism');
  previous=performance.now();request();
}
function clearPan(){state.follow=false;state.detail=null;state.zoom=1;state.panX=state.panY=0}
function setView(name){
  if(name==='assembly'){teach();return}
  leaveGuide();
  clearPan();
  inspection=studies[name]?name:'';
  $('#backToLathe').hidden=!inspection;
  if(inspection){
    studyPhase=wheelPhase;parts(false);
    state.expanded=false;state.explode=0;
    $('#explode').setAttribute('aria-pressed','false');$('#explode span').textContent='Explode';
    state.home=false;
    [state.az,state.el]=studies[name];request();return;
  }
  if(name==='follow'||name==='plate'||name==='dial'||name==='slip'){
    if(name==='slip'){state.detail=[146,-122,47,103,98];angles.slip=[.43,.50];    }else if(name==='plate'){
      state.detail=[78,-72,14,98,43];angles.plate=[-.33,.23];
    }else if(name==='dial'){
      state.detail=[305,-58,34,74,65];angles.dial=[1.1,.41];
    }else state.follow=true;
    state.expanded=false;state.explode=0;
    $('#explode').setAttribute('aria-pressed','false');$('#explode span').textContent='Explode';
    if(state.solo){state.solo=false;select(-1)}
    parts(false);
  }
  state.home=name==='home';
  [state.az,state.el]=angles[name];request();
}
function explode(){
  if(state.solo) select(-1);
  if(state.follow||state.detail||inspection)setView('home');
  clearPan();
  state.expanded=!state.expanded;
  $('#explode').setAttribute('aria-pressed',String(state.expanded));
  $('#explode span').textContent=state.expanded?'Assemble':'Explode';
  if(reduceMotion)state.explode=Number(state.expanded);
  previous=performance.now();request();
}
function zoom(factor,x=layout.x,y=layout.y){
  let next=clamp(state.zoom*factor,.3,48);
  const delta=1-next/state.zoom;
  state.panX+=(x-layout.x-state.panX)*delta;
  state.panY+=(y-layout.y-state.panY)*delta;
  state.zoom=next;request();
}
const terms={
 '17-Jam-Nut':['Spindle lock','Locks the inner nut after setting running clearance.'],
 '51-Thrust-cap':['Thrust cap','Traps the feed collar between an adjustable fork and a cone. Check seating before trusting the dial.'],
 '52-Way-gib':['Saddle gib','A tapered strip takes up sideways play at the bed.'],
 '64-Depth-lock':['Depth lock','Hold the dial still and seat this collar against the back of the front lug.'],
 '65-Draw-key':['Scraper key','Retains the scraper against the V and back wall. Check for drift before and after loading.'],
 '66-Taper-gib':['Slide gib','A shallow taper takes up lateral play. Check the full stroke for drag.'],
 '01-Bed':['Bed','The silver dovetail guides the saddle. Eight printed studs hold both stocks.'],
 '12-Spur-Arbor':['Drive center','Three ribs drive a pre-indented soft wax cylinder.'],
 '13-Handwheel':['Handwheel','Left hand turns the crank clockwise as seen from the left. It spins only the work.'],
 '16-Grip':['Crank grip','Turn the left crank clockwise as seen from the left. The right hand controls the feed.'],
 '22-Quill':['Quill','Upper right knob. Set the work with a 19.6 mm gap to the first shaft shoulder. Keep the lock ring in place.'],
 '41-Longitudinal-feed':['Feed wheel','One turn advances 3 mm. Turn counterclockwise viewed from the right for a leftward pass.'],
 '60-Cross-slide':['Cross slide','The screw sets the position. The rear collar locks it for a straight pass.'],
 '40-Saddle':['Saddle','Read the right edge against the bed. Center is at the longest mark.'],
 '61-Scraper':['Turning insert','Flat center, relieved sides, radiused corners. This edge needs a physical wax test.'],
 '62-Depth-dial':['Depth screw','Viewed from the front, counterclockwise feeds inward. One division is 0.10 mm radially.'],
 '63-Thrust-key':['Cross screw retainer','A fork traps the neck of the depth screw on the saddle.'],
 '53-Index-nut':['Take-up nut','Re-index only with the longitudinal screw out. Test the whole stroke.'],
 '54-Thrust-fork':['Thrust fork','A tapered seat adjusts the axial play at the right journal.'],
 '99-Wax':['Wax study','Reconstructed from completed cuts and the rotating surface currently under the edge. The end lands remain.']
};
const clean=name=>name.replace(/[_-]+/g,' ').replace(/^[0-9]+[. ]*/,'').trim();
const displayName=(e)=>{if(terms[e.part])return terms[e.part][0];const s=clean(e.part);return s.slice(0,1).toUpperCase()+s.slice(1)};
const number=i=>String(i+1).padStart(2,'0');
const descriptions={fixed:'Stationary fitting',saddle:'Carriage · 3 mm per turn',cross:'Screw-fed cross slide',spindle:'Spindle · hand crank',feed:'Independent carriage feed',dial:'Depth stop'};
function parts(open){
  if(open)leaveGuide();
  if(open&&inspection)setView('home');
  $('#index').hidden=!open;
  $('#parts').setAttribute('aria-expanded',String(open));
  if(!open)select(-1);
  refreshLayout();
}
function select(i,scroll=false){
  if(i===-1&&state.solo){state.solo=false;clearPan()}
  state.selected=i;
  $('#selection').hidden=i<0;
  $('#rows button[aria-current]')?.removeAttribute('aria-current');
  if(i>=0){
    const e=entries[i];
    if(e.part==='99-Wax'&&!showWax){showWax=true;$('#wax').setAttribute('aria-pressed','true')}
    $('#selname').textContent=displayName(e);
    $('#detail').textContent=terms[e.part]?.[1]||descriptions[e.group]||'';
    const swatches=document.createElement('div');swatches.className='palette';
    for(const c of e.colors){
      const chip=document.createElement('span');chip.className='chip';chip.style.background=c.hex;
      chip.title=c.color+' · '+c.hex;swatches.append(chip);
    }
    $('#detail').append(swatches);
    const row=$('#rows').children[i];
    row.setAttribute('aria-current','true');
    if(scroll)row.scrollIntoView({block:'nearest'});
    $('#solo').setAttribute('aria-pressed',String(state.solo));
    $('#solo').textContent=state.solo?'Show all':'Isolate';
  }
  request();
}
function pick(x,y){
  ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera);
  const hit=ray.intersectObjects(pieces.filter(m=>m.visible),false)[0];
  return hit?hit.object.userData.i:-1;
}
function hideHint(){
  clearTimeout(hover);
  $('#hint').hidden=true;
}
function pointerMove(e){
  hideHint();
  const point=pointers.get(e.pointerId);
  if(!point){
    if(!inspection&&(!state.detail&&!state.follow||operating)&&e.clientY>layout.y-layout.h/2&&e.clientY<layout.y+layout.h/2&&e.pointerType==='mouse'&&!pointers.size&&(!state.running||operating)&&!animated){
      hover=setTimeout(()=>{
        const i=pick(e.clientX,e.clientY);
        if(i===-1)return;
        const hint=$('#hint');if(operating&&!benchHint(i))return;
        hint.textContent=operating?benchHint(i):($('#rows').children[i].firstElementChild.textContent)+'  ·  '+displayName(entries[i]);hint.hidden=false;
        hint.style.left=Math.min(innerWidth-hint.offsetWidth-9,e.clientX+16)+'px';
        hint.style.top=Math.min(innerHeight-hint.offsetHeight-9,e.clientY+14)+'px';
      },130);
    }
    return;
  }
  const dx=e.clientX-point.x,dy=e.clientY-point.y;
  if(!dragged&&Math.hypot(dx,dy)<4)return;
  dragged=true;
  if(pointers.size>=2){
    let other=[...pointers.values()].find(p=>p!==point);
    const prev=Math.max(2,Math.hypot(point.x-other.x,point.y-other.y));
    const now=Math.max(2,Math.hypot(e.clientX-other.x,e.clientY-other.y));
    zoom(now/prev,(point.x+other.x)/2,(point.y+other.y)/2);
    state.panX+=dx/2;state.panY+=dy/2;
  }else if(e.shiftKey||e.buttons&6){
    state.panX+=dx;state.panY+=dy;
  }else{
    [state.az,state.el]=viewAngles();state.home=false;
    state.az-=dx*.0075;state.el=clamp(state.el+dy*.0075,-1.57079,1.57079);
  }
  point.x=e.clientX;point.y=e.clientY;
  request();
}
function setupControls(){
  const canvas=$('#canvas');
  canvas.onpointerdown=e=>{
    hideHint();canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});dragged=pointers.size>1;
  };
  canvas.onpointermove=pointerMove;
  canvas.onpointerleave=hideHint;
  canvas.onpointerup=e=>{
    if(!dragged&&e.button===0&&(operating||!e.shiftKey)){
      const i=pick(e.clientX,e.clientY);
      if(operating)benchPick(i,e);
      else if(i>=0&&!inspection&&lesson<0){parts(true);select(i,true)}
      else parts(false);
    }
    pointers.delete(e.pointerId);if(!pointers.size)canvas.style.cursor='grab';
  };
  canvas.onpointercancel=e=>{pointers.delete(e.pointerId);canvas.style.cursor='grab'};
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();hideHint();
    const speed=e.deltaMode===1?.1:e.ctrlKey?.009:.0014;
    zoom(Math.exp(-e.deltaY*speed),e.clientX,e.clientY);
  },{passive:false});
  $('#count').textContent=entries.length;
  for(const [i,e] of entries.entries()){
    const row=document.createElement('button');
    const nr=document.createElement('span');nr.textContent=e.part.match(/^\d+/)?.[0]||number(i);nr.className='nr';
    row.append(nr,document.createTextNode(displayName(e)));
    row.onclick=()=>select(i,true);$('#rows').append(row);
  }
  $('#solo').onclick=()=>{
    state.solo=!state.solo;
    if(state.solo){running(false);if(state.follow||state.detail)setView('home')}
    clearPan();select(state.selected);
  };
  $('#deselect').onclick=()=>select(-1);
  $('#parts').onclick=()=>parts($('#index').hidden);
  $('#closeIndex').onclick=()=>parts(false);
  $('#explode').onclick=()=>{leaveGuide();explode()};
  $('#prior').onclick=()=>teach(lesson-1);
  $('#forward').onclick=()=>teach(lesson+1);
  $('#finishLesson').onclick=()=>leaveGuide();
  $('#run').onclick=()=>running(!state.running);
  $('#feed').onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      $('#feed').value=state.feed+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.1:3);
      $('#feed').dispatchEvent(new Event('input'));
    }
  };
  $('#feed').oninput=e=>seekBand(Number(e.target.value));
  $('#reset').onclick=()=>lesson>=0?teach(lesson):setView('home');
  $('#save').onclick=()=>{
    // Redraw only the accumulated image, with no overlays or extra readback
    // on the interactive path. Preserve the current animation frame.
    renderer.setRenderTarget(null);renderer.render(present,screen);
    renderer.domElement.toBlob(blob=>{
      if(!blob)return;
      const link=document.createElement('a');link.href=URL.createObjectURL(blob);
      link.download='Meridian-IV-'+(inspection||'view')+'.png';
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    },'image/png');
  };
  $('#zoomout').onclick=()=>zoom(.8);
  $('#zoomin').onclick=()=>zoom(1.25);
  const panel=open=>{$('#finishPanel').hidden=!open;$('#finish').setAttribute('aria-expanded',String(open))};
  const menu=open=>{$('#views').hidden=!open;$('#view').setAttribute('aria-expanded',String(open))};
  $('#view').onclick=()=>{panel(false);menu($('#views').hidden)};
  $('#finish').onclick=()=>{menu(false);panel($('#finishPanel').hidden)};
  $('#backToLathe').onclick=()=>setView('home');
  const choose=(selector,value)=>{for(const btn of document.querySelectorAll('[data-'+selector+']'))btn.setAttribute('aria-pressed',String(Number(btn.dataset[selector])===value))};
  function mode(value){
    if(!hasPaths)value=0;
    printMode.value=value;choose('mode',value);
    $('#finish span').textContent=['CAD','Print','Paths'][value];
    $('#plateControls').hidden=value!==1;
    $('#pathNote').hidden=value!==2;
    $('#finish i').className='sample '+(value===1?['','smooth','prism'][plateFinish.value]:'draft');
    request();
  }
  if(!hasPaths){
    mode(0);$('.switch').hidden=true;
    $('#finish span').textContent='CAD';
    $('#finish').setAttribute('aria-label','CAD appearance');
    $('#about p:nth-of-type(4)').textContent='Geometry draft. Sliced appearance is unavailable in this build.';
    $('#about p:nth-of-type(5)').hidden=true;
  }
  for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>mode(+b.dataset.mode);
  for(const b of document.querySelectorAll('[data-finish]'))b.onclick=()=>{
    const value=+b.dataset.finish;plateFinish.value=value;choose('finish',value);
    $('#finishNote').textContent=value?'Simulated alternative on first layers only. The toolpaths stay the same.':'Plate texture appears on first layers only. Colors and gloss are estimates.';
    mode(1);
  };
  $('#desk').onclick=()=>{
    const u=fx.uniforms.desk;u.value=1-u.value;
    $('#desk').setAttribute('aria-pressed',String(!!u.value));request();
  };
  $('#photo').onclick=()=>{photoLens=!photoLens;$('#photo').setAttribute('aria-pressed',String(photoLens));request()};
  $('#wax').onclick=()=>{showWax=!showWax;$('#wax').setAttribute('aria-pressed',String(showWax));if(!showWax&&entries[state.selected]?.part==='99-Wax')select(-1);request()};
  const dial=$('#lamp');
  dial.oninput=()=>{
    const a=lightAngle.value=Number(dial.value)*Math.PI/180;
    lamp.position.copy(lamp.target.position).add(v(-180,-235,430).applyAxisAngle(v(0,0,1),a));
    dial.style.setProperty('--position',(+dial.value+180)/3.6+'%');request();
  };
  $('#relight').onclick=()=>{dial.value=0;dial.oninput()};

  for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{setView(b.dataset.view);menu(false);panel(false)};
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.menu')){menu(false);panel(false)}});
  $('#infoButton').onclick=()=>{running(false);$('#about').showModal()};
  $('#closeAbout').onclick=()=>$('#about').close();
  $('#about').onclick=e=>{const bounds=$('#about').getBoundingClientRect();if(e.clientX<bounds.left||e.clientX>bounds.right||e.clientY<bounds.top||e.clientY>bounds.bottom)$('#about').close()};
  window.addEventListener('keydown',e=>{
    if(operating)return;
    if(e.altKey||e.ctrlKey||e.metaKey||$('#about').open||e.target.tagName==='SELECT')return;
    if(lesson>=0){
      if(e.key==='ArrowRight')teach(lesson+1);
      if(e.key==='ArrowLeft'&&lesson>0)teach(lesson-1);
      if(e.key==='Escape')leaveGuide();
      if(e.key.toLowerCase()==='r')teach(lesson);
      if(e.key.toLowerCase()==='e'){leaveGuide();explode()}
      return;
    }
    if(e.key==='Escape'){
      if(!$('#finishPanel').hidden)panel(false);else if(!$('#views').hidden)menu(false);else if(inspection)setView('home');else parts(false);
    }
    if(e.code==='Space'&&e.target.tagName!=='BUTTON'){
      e.preventDefault();if(!e.repeat)running(!state.running);
    }
    if(e.key.toLowerCase()==='p'&&!e.repeat)mode(printMode.value?0:1);
    if(e.key.toLowerCase()==='r')setView('home');
    if(e.key.toLowerCase()==='e'&&!e.repeat)explode();
  });
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{previous=performance.now();if(!document.hidden)request()});
}
Promise.all([loadGeometry(),loadSurfaces()]).then(([geos])=>setup(geos)).catch(err=>{
  console.error(err);
  $('#loading').hidden=false;
  $('#loading').textContent='Unable to display the 3D model. Open this file in a current browser with WebGL enabled.';
});