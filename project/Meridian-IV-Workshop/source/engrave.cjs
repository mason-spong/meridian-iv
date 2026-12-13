// Print the opening folio from the live workshop, using its home lens and
// parts. Re-run after a change of camera or geometry, then rebuild the HTML.
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined});
 try{
  const p=await b.newPage({viewport:{width:1280,height:820}});
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-420))});
  await p.goto(pathToFileURL(path.resolve(__dirname,'../Workshop.html')).href);
  await p.waitForFunction(()=>performance.getEntriesByName('print-refined').length);
  const pic=await p.evaluate(()=>{
    // Fixed drawing field in millimetres. The same fit is used at any aspect ratio.
    const W=480,H=384,w=W*8,h=H*8;
    const view=camera.clone();
    view.aspect=W/H;view.fov=2*Math.atan(.5*H/prevLook.focus)*180/Math.PI;
    view.updateProjectionMatrix();
    const art=new T.Scene();
    const getInk=m=>{
     const c=m.material.color;
     if(!c)return .1;
     return c.r>c.b*1.8&&c.r>.28?.92:c.r>.34?.38:.1
    };
    world.traverseVisible(m=>{
     if(!m.isMesh||m===surfaceDesk||!m.geometry.drawRange.count||!m.material.visible||m.material.opacity<.1)return;
     const mat=new T.ShaderMaterial({
      uniforms:{t:{value:getInk(m)}},side:T.DoubleSide,
      vertexShader:`varying vec3 n;void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 n;uniform float t;void main(){gl_FragColor=vec4(normalize(n)*.5+.5,t);}`
     });
     const q=new T.Mesh(m.geometry,mat);q.matrixAutoUpdate=false;q.matrix.copy(m.matrixWorld);art.add(q);
    });
    const dst=new T.WebGLRenderTarget(w,h,{depthTexture:new T.DepthTexture(w,h)});
    renderer.setClearColor(0,0);renderer.setRenderTarget(dst);renderer.render(art,view);
    const paper=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1);
    paper.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
     uniforms:{faces:{value:dst.texture},zMap:{value:dst.depthTexture},px:{value:new T.Vector2(1/w,1/h)}},
     vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
     fragmentShader:`
      varying vec2 p;uniform sampler2D faces,zMap;uniform vec2 px;
      float depth(vec2 q){return 1./(1./540.+texture2D(zMap,q).r*(1./9200.-1./540.));}
      void main(){
       vec4 f=texture2D(faces,p);vec3 n=f.rgb*2.-1.;
       float z=depth(p),ink=0.;
       for(int i=0;i<4;i++){
        vec2 dir=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1);
        vec2 q=p+dir*px*2.;
        vec4 g=texture2D(faces,q);
        float seam=smoothstep(.08,.42,distance(g.rgb,f.rgb)+abs(g.a-f.a));
        float stepZ=smoothstep(1.8,6.,abs(depth(q)-z));
        ink=max(ink,max(stepZ,seam*.8));
       }
       if(f.a==0.&&ink==0.){gl_FragColor=vec4(1.);return;}
       vec2 s=gl_FragCoord.xy;
       float shade=1.-smoothstep(-.6,.95,dot(n,normalize(vec3(-.56,1.,.45))));
       float hatch=smoothstep(.45,.95,sin(.37*s.x-.29*s.y));
       float hatch2=smoothstep(.66,.96,sin(.26*s.x+.36*s.y));
       float tone=.045+.36*shade+.5*hatch*smoothstep(.16,.95,shade)+.25*hatch2*smoothstep(.62,1.,shade);
       if(f.a>.8)tone+=.32;
       vec3 dye=f.a>.8?vec3(.68,.36,.1):vec3(.058,.174,.27);
       float alpha=clamp(max(tone*.87,ink),0.,1.);
       gl_FragColor=vec4(mix(vec3(1.),dye,alpha),1.);
      }`
    })));
    renderer.setPixelRatio(1);renderer.setSize(w,h);renderer.setRenderTarget(null);renderer.render(paper,eye);
    const out=document.createElement('canvas');out.width=1680;out.height=1344;
    const ctx=out.getContext('2d');ctx.imageSmoothingQuality='high';
    ctx.drawImage(renderer.domElement,0,0,out.width,out.height);
    return out.toDataURL('image/webp',.82).split(',')[1]
  });
  fs.writeFileSync(path.resolve(__dirname,'folio.webp'),Buffer.from(pic,'base64'));console.log('Print',pic.length)
 }finally{await b.close()}
})()
