// Plate-space coordinates are attached to the unanimated assembly mesh.
// One texture per printed object, shared across all of its CAD color bodies.
const maps = /*ATLAS*/;
const hasPaths=Object.keys(maps).length>0;
const printMode={value:hasPaths?1:0}, plateFinish={value:0}, lightAngle={value:0};
async function inflate(encoded){
  if(Uint8Array.fromBase64){
    const bytes=Uint8Array.fromBase64(encoded);
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  const raw=atob(encoded),chunks=[];
  for(let i=0;i<raw.length;i+=65536){
    const a=new Uint8Array(Math.min(raw.length-i,65536));
    for(let j=0;j<a.length;j++)a[j]=raw.charCodeAt(i+j);
    chunks.push(a);
  }
  return new Response(new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
async function loadSurfaces(){
  if(!hasPaths)return;
  const bytes=new Uint8Array(await inflate('/*PRINT_DATA*/'));
  let at=0;
  const texture=(data,w,h)=>{
    const tex=new T.DataTexture(data,w,h);
    tex.needsUpdate=true;
    return tex;
  };
  for(const a of Object.values(maps)){
    const {w,h,layers,columns}=a,n=w*h;
    const pixels=new Uint8Array(n*8);
    for(let face=0;face<2;face++){
      for(let j=0;j<h;j++){
        let b=4*(2*j+face)*w;
        for(let i=j*w;i<(j+1)*w;i++){
          pixels[b++]=bytes[at+2*i];
          pixels[b++]=bytes[at+2*i+1];
          pixels[b++]=bytes[at+2*n+i];
          pixels[b++]=bytes[at+3*n+i];
        }
      }
      at+=4*n;
    }
    a.caps=texture(pixels,2*w,h);
    const end=at+4*layers*columns;
    a.profile=texture(bytes.slice(at,end),columns,layers);
    at=end;
  }
  if(at!==bytes.length)throw Error('Surface map length mismatch');
}

const surfaceGLSL=`
varying vec3 bedPosition;
varying mat3 bedToView;
uniform float uPrint, finishKind, recipe, lampTurn, pitch;
uniform vec3 sheet;
uniform vec2 profileSize;
uniform sampler2D faces,profiles;

vec3 filament(float id){
  if(id<.5)return vec3(.945,.949,.946);
  if(id<1.5)return vec3(.012,.013,.016);
  if(id<2.5)return vec3(.002,.0284,.0931);
  if(id<3.5)return vec3(.1046,.1301,.1912);
  if(id<4.5)return vec3(.7758,.5089,.1384);
  return vec3(.3813,.3968,.4020);
}
vec2 randPair(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.xx+a.yz)*a.zy)*2.-1.;
}
vec2 grainAt(vec2 p){
  vec2 q=floor(p),a=fract(p);
  a=a*a*(3.-2.*a);
  return mix(mix(randPair(q),randPair(q+vec2(1,0)),a.x),
             mix(randPair(q+vec2(0,1)),randPair(q+vec2(1)),a.x),a.y);
}
vec4 stackAt(float row,float column){
  return floor(texture2D(profiles,(vec2(column,row)+.5)/profileSize)*255.+.5);
}
// Decode before interpolating to avoid blending numeric tool IDs or wrapping angles.
void bead(vec2 texel,float weight,float depth,inout vec4 color,inout vec3 bump){
  vec4 b=floor(texture2D(faces,(texel+.5)/vec2(2.*sheet.x,sheet.y))*255.+.5);
  float z=b.x+256.*b.y;
  if(z<.5 || abs((z-1.)*.01-depth)>.31)return;
  float tool=floor(b.z/32.);
  float theta=(b.z-tool*32.)*.19634954;
  float r=b.w/127.,g=r*r;
  color+=vec4(filament(tool),1.)*weight;
  bump+=vec3(vec2(cos(theta),sin(theta))*r*(.23+.77*g),g*g)*weight;
}
// Finite white cards in the room. Their broad reflections cross ridges
// continuously as the part, lamp and camera move.
vec3 studio(vec3 N,vec3 V, float rough){
  vec3 ray=reflect(-V,N)*mat3(viewMatrix);
  float cs=cos(lampTurn),sn=sin(lampTurn);
  ray.xy=mat2(cs,-sn,sn,cs)*ray.xy;
  float edge=pow(1.-clamp(dot(V,N),0.,1.),3.);
  vec3 soft=normalize(vec3(-.56,-.78,.67));
  vec3 right=normalize(cross(soft,vec3(0.,0.,1.)));
  vec3 up=cross(right,soft);
  float blur=rough*rough;
  vec2 xy=abs(vec2(dot(ray,right),dot(ray,up)));
  float panel=smoothstep(.31,.74,dot(ray,soft))*
    (1.-smoothstep(.40-blur,.46+blur,xy.x))*(1.-smoothstep(.17-blur,.19+blur,xy.y));
  float rim=smoothstep(.5,.94,dot(ray,normalize(vec3(.42,.82,.47))))*
     (1.-smoothstep(.035,.14+blur,abs(ray.z-.41)));
  float strip=smoothstep(.47,.89,dot(ray,normalize(vec3(.66,-.43,.68))))*
     (1.-smoothstep(.02,.17+blur,abs(ray.x-.64)));
  return (.035+.20*edge)*(vec3(1.,.968,.89)*(panel*2.8+rim*2.)+
     vec3(.81,.9,1.)*strip*2.45+vec3(.24,.25,.26)*(.65+.5*ray.z));
}
float hasCap(vec2 t,float depth){
  vec2 d=floor(texture2D(faces,(t+.5)/vec2(2.*sheet.x,sheet.y)).rg*255.+.5);
  float z=d.x+256.*d.y;
  return z>.5&&abs((z-1.)*.01-depth)<.16?1.:0.;
}
void asPrinted(inout vec3 base,inout vec3 N,inout float rough){
  vec3 p=bedPosition;
  vec3 n=normalize(N*bedToView);
  float cap=smoothstep(.82,.998,abs(n.z));
  float materialBias=rough-.47;
  float contact=(n.z<-.995 && p.z<.018&&uPrint<1.5)?1.:0.;
  float wobble=grainAt(p.xy*.42).y*(uPrint>1.5?0.:.023);
  float z=clamp(p.z/pitch+wobble,0.,profileSize.y-.0001);
  float row=floor(z),f=fract(z);
  vec4 stack=stackAt(row,0.);
  float split=recipe<4.5?0.:(recipe<5.5?stack.x:recipe<6.5?stack.y:stack.z)*.2;
  float dz=max(fwidth(p.z)/pitch,.0001);
  float footprint=max(length(dFdx(p.xy)),length(dFdy(p.xy)));
  float wallAA=1.-smoothstep(.24,1.15,dz);
  float faceAA=1.-smoothstep(.075,.35,footprint);
  bool lower=f<split;
  float fraction=lower?split:1.-split;
  float h=2.*(lower?f:f-split)/max(.19,fraction)-1.;
  float subAA=1.-smoothstep(.25,1.1,dz/max(fraction,.19));
  vec2 filamentNoise=randPair(vec2(row,recipe+3.));
  vec2 fine=grainAt(p.xy*1.27+vec2(row,27.));
  float u=mix(2.*f-1.,h,subAA);
  u=clamp(u+.046*fine.x+.075*filamentNoise.x,-1.,1.);
  float u2=u*u;
  vec3 tilt=vec3(0.,0.,(.17+.39*u2)*u*wallAA);
  float groove=(.12*u2*u2+.023*fine.y)*wallAA;
  float seam=0.;
  if(wallAA>.02 && cap<.99){
    // Perimeter start locations are stored as unsigned 16-bit XY at 1/160 mm.
    for(int k=1;k<=255;k++){
      if(float(k)>stack.w)break;
      vec4 s=stackAt(row,float(k));
      vec2 d=p.xy-(s.xz+s.yw*256.)/160.;
      seam=max(seam,max(0.,1.-dot(d,d)*5.6));
    }
    tilt.z+=seam*(.27-.3*u)*wallAA;
    groove+=seam*.16*wallAA;
  }
  vec3 wall=base;
  float edgeLift=1.-smoothstep(.0,.16,min(p.z,profileSize.y*pitch-p.z));
  tilt.z+=sign(p.z-.5*pitch*profileSize.y)*edgeLift*.59*wallAA;
  float upperId=recipe>6.5?4.:2.;
  if(split>.01){
    vec3 a=filament(recipe>6.5?3.:1.),b=filament(upperId);
    // Preserve the preset's linear mean at distance. At macro magnification
    // resolve the two physical passes in their recorded height ratio.
    vec3 contrast=(lower?a:b)/mix(b,a,split)-1.;
    wall*=1.+.31*contrast*(1.-smoothstep(.12,.68,dz));
    if(uPrint>1.5)wall=mix(wall,lower?a:b,1.-smoothstep(.22,.8,dz));
  }
  if(row<.5 && recipe>4.5)wall=mix(wall,filament(upperId),wallAA);
  // Unresolved stacks keep their average, with small correlated flow changes.
  float bandAA=1.-smoothstep(1.25,5.,dz);
  vec2 band=grainAt(vec2(p.z*2.7,dot(p.xy,vec2(.015,.008))))*bandAA;
  float sliceVariation=(1.-smoothstep(.8,3.,dz))*filamentNoise.y;
  tilt.z+=.048*band.y+.058*sliceVariation;
  wall*=1.+.049*sliceVariation+.038*band.x+.009*wallAA*fine.x;
  rough=.47+(.034*filamentNoise.x+.015*fine.y-.056)*wallAA;
  if(cap>.001){
    vec2 drift=(grainAt(p.xy*.82)*.029+grainAt(p.xy*4.3)*.012);
    vec2 coord=(p.xy+(uPrint>1.5?vec2(0.):drift))*sheet.z-.5+vec2(n.z>0.?sheet.x:0.,0.);
    vec2 cell=floor(coord),b=fract(coord);
    vec4 color=vec4(0.);
    vec3 bump=vec3(0.);
    bead(cell,(1.-b.x)*(1.-b.y),p.z,color,bump);
    bead(cell+vec2(1,0),b.x*(1.-b.y),p.z,color,bump);
    bead(cell+vec2(0,1),(1.-b.x)*b.y,p.z,color,bump);
    bead(cell+vec2(1),b.x*b.y,p.z,color,bump);
    vec3 fallback=recipe>4.5?filament(upperId):base;
    vec3 surface=mix(fallback,color.rgb/max(color.a,.001),smoothstep(.0,.67,color.a));
    // A gap over a buried pass picks up some of the surrounding polymer.
    if(contact>.5&&recipe>4.5){
      // Only attenuate a dark underlayer visible through a same-body
      // first-layer gap. Flush black inlays keep their original tool color.
      float under=1.-hasCap(coord,p.z);
      surface=mix(surface,fallback,under*.61*max(0.,1.-length(surface)/.48));
    }
    bump/=max(color.a,.25);
    float pei=contact*(1.-step(.5,finishKind));
    vec2 slope=bump.xy*faceAA*mix(.54,.14,contact);
    groove=mix(groove,faceAA*bump.z*mix(.29,mix(.20,.108,pei),contact),cap);
    if(pei>.5){
      vec2 g=grainAt(p.xy*8.)*.33+grainAt(p.xy*19.+47.)*.25+randPair(floor(p.xy*39.))*.09;
      float visibility=1.-smoothstep(.065,.63,footprint);
      slope+=g*.58*visibility;
      surface*=1.+g.x*.045*visibility;
    }
    // Roll the outer lip over a fraction of one deposited track.
    // Tests depth, so a filament change on a flush face never becomes a bevel.
    if(faceAA>.04){
      vec2 dx=vec2(1.,0.),dy=dx.yx;
      float roll=max(1.,sheet.z*.133);
      vec2 edge=vec2(hasCap(coord-dx*roll,p.z)-hasCap(coord+dx*roll,p.z),
                     hasCap(coord-dy*roll,p.z)-hasCap(coord+dy*roll,p.z));
      slope+=edge*.40*faceAA;
    }
    tilt=mix(tilt,vec3(slope,0.),cap);
    rough=mix(rough,mix(.43,mix(.30,.50-.177*faceAA,pei),contact),cap);
    if(contact>.5 && finishKind>1.5){
      vec3 eye=(isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition))*bedToView;
      vec2 q=p.xy-vec2(14.,7.);
      float r=length(q);
      float phase=.38*r+.4*sin(.41*q.x)+.32*sin(.5*q.y)+dot(eye.xy,vec2(8.,-7.))+lampTurn;
      vec3 rainbow=.5+.5*cos(phase-vec3(0.,2.0943951,4.1887902));
      surface+=pow(rainbow,vec3(4.))*(.049+.24*pow(abs(sin(.101*r+1.4+eye.x)),2.));
    }
    wall=mix(wall,surface,cap);
  }
  vec2 micro=grainAt((p.xy+p.z*vec2(.71,.61))*14.);
  tilt+=vec3(micro,micro.x)*.033*max(faceAA,wallAA);
  rough=clamp(rough+materialBias,.22,.82);
  base=wall*(1.-groove);
  if(abs(n.z)<.95){
    float glint=wallAA*(fine.x*.029+.05*filamentNoise.x);
    tilt.z+=glint;
  }
  N=normalize(N+bedToView*(tilt-n*dot(tilt,n)));
}
`;
function attachPrint(mat,body){
  const a=maps[body.part];
  if(!a)return;
  const matrix=new T.Matrix3().set(...a.matrix);
  const slot=0;
  mat.roughness=({N:.66,B:.45,G:.36,S:.40})[body.color]||.47;
  mat.metalness=['G','S'].includes(body.color)?.125:0;
  mat.customProgramCacheKey=()=>'meridian-pla-v1';
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{
      uPrint:printMode,pitch:{value:a.pitch},finishKind:plateFinish,lampTurn:lightAngle,
      bedRotation:{value:matrix},invBed:{value:matrix.clone().transpose()},
      bedOffset:{value:v(...a.offset)},sheet:{value:v(a.w,a.h,a.ppm)},
      recipe:{value:slot},profileSize:{value:new T.Vector2(a.columns,a.layers)},
      faces:{value:a.caps},profiles:{value:a.profile}
    });
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
      uniform mat3 bedRotation,invBed;
      uniform vec3 bedOffset;
      varying vec3 bedPosition;
      varying mat3 bedToView;`).replace('#include <begin_vertex>',`#include <begin_vertex>
      bedPosition=bedRotation*position+bedOffset;
      bedToView=normalMatrix*invBed;`);
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`if(uPrint>.5){
        vec3 wo=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
        outgoingLight+=studio(normal,wo,roughnessFactor);
      }
      #include <opaque_fragment>`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+surfaceGLSL)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      if(uPrint>.5)asPrinted(diffuseColor.rgb,normal,roughnessFactor);`);
  };
}
