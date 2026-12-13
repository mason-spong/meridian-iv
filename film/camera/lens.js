let W,H,N,output,ctx,iteration=-1,hold,clock=0;
const C=a=>Math.max(0,Math.min(a,1)),smooth=a=>C(a)**2*(3-2*C(a)),mix=(x,y,u)=>x+(y-x)*u;
window.prepare=async(w,n)=>{
 request=()=>{};draw=()=>{};clearTimeout(settleTimer);cancelAnimationFrame(refineFrame);
 window.requestAnimationFrame=()=>0;
 W=w;H=w*9/16;N=n;renderer.setPixelRatio(1);renderer.setSize(W,H);buffer.setSize(W,H);accumulation.setSize(W,H);fx.uniforms.px.value.set(1/W,1/H);
 output=document.createElement('canvas');output.width=W;output.height=H;ctx=output.getContext('2d',{alpha:false});
 arrange();await Promise.all(jobs.map(j=>{needPaths(j);return j.pending}));
 atlas.planFrame=true;operating=true;shop.at=0;state.home=false;state.zoom=1;
 const display=present.children[0].material;
 Object.assign(display.uniforms,{mapZ:{value:buffer.depthTexture},nearZ:fx.uniforms.nearZ,px:fx.uniforms.px,focal:{value:1},iris:{value:1}});
 display.fragmentShader=`
 uniform sampler2D frame,mapZ; uniform float nearZ,focal,iris;uniform vec2 px;varying vec2 st;
 float coc(vec2 p){return (1.-focal*(1.-texture2D(mapZ,p).x*(1.-nearZ/9200.))/nearZ)*iris;}
 void main(){
  float disk=coc(st);float r=min(abs(disk),.009);
  vec3 rgb=texture2D(frame,st).rgb;
  if(r>px.x*.60){
    float a=fract(dot(floor(gl_FragCoord.xy),vec2(.618034,.414214)))*6.283185;
    vec2 dir=vec2(cos(a),sin(a));vec3 total=rgb;float sum=1.;
    for(int i=0;i<48;++i){
     float d=sqrt((.5+float(i))/48.)*r;
     vec2 p=st+dir*d*vec2(1.,1.777778);float rr=coc(p);
     float weight=disk<0.?1.:smoothstep(-.0015,.0003,rr-d);
     total+=texture2D(frame,p).rgb*weight;sum+=weight;
     dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    }
    rgb=total/sum;
  }
  rgb=rgb*1.044-.023;
  rgb*=1.-.18*dot(st-.5,st-.5);
  gl_FragColor=vec4(rgb,1.);
 }`;
 display.needsUpdate=true;
 fx.fragmentShader=fx.fragmentShader.replace('color=mix(color,bg,fade);','fade*=1.-smoothstep(4.,29.,abs(dot(plane,cross(axisX,axisY))));color=mix(color,bg,fade);');
 fx.needsUpdate=true;
 return [...atlas.items.values()].map(r=>{let box=new T.Box3();for(let m of r.meshes)box.expandByObject(m);return [r.n,r.name,...box.min.toArray().map(Math.round),...box.max.toArray().map(Math.round)].join(" ")})
}
function lensAt([X,Y,Z,w,az,el,ap=.018,rack=0,dist=0]){
 let z=v(Math.sin(az)*Math.cos(el),-Math.cos(az)*Math.cos(el),Math.sin(el)),x=v(Math.cos(az),Math.sin(az),0),y=v().crossVectors(z,x);
 camera=lens;const target=v(X,Y,Z),focus=dist||Math.max(155,w*1.68);
 lens.near=fx.uniforms.nearZ.value=Math.max(4,focus*.14);lens.far=9200;lens.aspect=16/9;lens.fov=Math.atan(w*9/32/focus)*360/Math.PI;
 camera.position.copy(target).addScaledVector(z,focus);camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
 prevLook={focus};updateDesk(el);ground.visible=false;
 const u=fx.uniforms;u.mm.value=w/W;u.floorOpacity.value=0;u.focus.value=focus;u.filmOffset.value.set(0,0);u.floorCenter.value.copy(v(145,-7,0)).applyMatrix4(camera.matrixWorldInverse);
 u.axisX.value.set(x.x,y.x,z.x);u.axisY.value.set(x.y,y.y,z.y);
 let q=present.children[0].material.uniforms;q.focal.value=focus+rack;q.iris.value=ap;
}
function advance(dt){
 sim.tick(dt);state.running=sim.spinning;state.feed=sim.x;wheelPhase=sim.turns*tau;
 cut.push=sim.zero+sim.d;cut.stop=sim.zero+sim.sd;cut.loose=sim.lock?0:1.5625;
 clock+=dt;workshopStep(clock*1000);
 shavings.update(sim,dt,atlas.progress,dt);
}
function physics(i){
 const t=i/24;
 if(i===0||i===120||i===960){
  sim=new WaxBench(26,0,.2,0);advance(0);
  if(i===0){sim.depth(.1);sim.crank();sim.depth(.5);for(let j=0;j<240;j++)advance(1/48)}
 }
 if(i===300)sim.crank();
 atlas.progress=atlas.goal=smooth((t-40)/12.5)*smooth((75-t)/5);atlas.open=atlas.progress>0;atlas.amount=+atlas.open;
 trays.amount=C((t-52.5)/7.5)*C((70-t)/2.5);trays.open=trays.amount>0;
 for(let j=0;j<3;j++)advance((i<120?.39:1)/72)
}
function shot(t){
 const travel=transferCamera(trays.amount);
 function tween(a,b,A,B,blend=.5){let u=C((t-a)/(b-a));u=mix(u,smooth(u),blend);return A.map((x,i)=>mix(x,B[i],u))}
 if(t<5)return tween(0,5,[146,-13.6,100.38,10.6,-.62,.79,.31,-.48],[146,-13.3,100.2,22,.24,1.05,.23,-.58]);
 if(t<7.5)return tween(5,7.5,[39,-22,98,49,-.25,.12,.065],[46,-20,98,106,.14,.23,.036]);
 if(t<12.5)return tween(7.5,12.5,[143,-20,10,738,-.63,.38,.009],[140,-24,14,717,-.12,.25,.009],.82);
 if(t<17.5)return tween(12.5,17.5,[-26,0,100,253,-1.61,.08,.013],[-16,-6,100,158,-.92,.39,.013]);
 if(t<20)return tween(17.5,20,[151,-170,34,153,.43,.18,.031],[156,-170,34,127,.0,.02,.026]);
 if(t<22.5)return tween(20,22.5,[146,-169,57,31,-.12,.17,.14],[146,-169,56,50,.17,.25,.071]);
 if(t<27.5)return tween(22.5,27.5,[146,-8,102,124,.46,.42,.031],[146,-11,101,64,-.21,.89,.042]);
 if(t<28.75)return tween(27.5,28.75,[146,-13,100,25,-.52,1.08,.094],[146,-13,100,18,-.08,1.36,.11]);
 if(t<32.5)return [-35,0,100,256,-1.57,.01,.014];
 if(t<35)return tween(32.5,35,[146,-9,100,160,1.01,.72,.025],[146,-9,100,94,.72,1.07,.031]);
 if(t<37.5)return tween(35,37.5,[146,-12,101,29,.31,1.1,.09],[146,-12,101,15,-.55,1.23,.10]);
 if(t<40)return tween(37.5,38.66,[146,0,97,136,-.14,.39,.017],[146,0,97,166,0,.31,.017],1);
 if(t<42.5)return tween(40,42.5,[24,-62,-99,152,-1.2,.27,.035],[24,-59,-96,172,-1.51,.12,.031]);
 if(t<45)return tween(42.5,45,[41,-40,37,109,.18,.36],[41,-66,98,178,-.21,.58]);
 if(t<47.5)return tween(45,47.5,[76,-8,166,287,-.47,.38],[83,0,220,426,.16,.49]);
 if(t<52.5)return tween(47.5,52.5,[105,-32,131,764,.35,.52],[80,-65,114,1340,-.38,.36,.014],.78);
 if(t<60)return [80+65*travel,-65+1400*travel,114-71*travel+165*Math.sin(travel*Math.PI),1340+500*travel,-.38+travel*.38,.36+travel*.97];
 if(t<62.5)return tween(60,62.5,[145,1335,43,1840,0,1.33],[145,1335,43,1830,0,1.567],1);
 if(t<65)return tween(62.5,65,[-81,1455,16,218,-.47,.58,.023],[-81,1455,48,195,.12,.74,.024]);
 if(t<67.5)return tween(65,67.5,[343,1559,11,244,-.57,.49,.03],[341,1560,7,218,-.13,1.24,.021],1);
 if(t<70){
  let r=jobs[2].objects.find(a=>a.n===13).route;
  let a=trays.amount>=land?v(341,1560,7):r.point;
  let u=smooth((t-67.5)/2.5),b=smooth((t-68.33)/1.67);
  return [mix(a.x,80,smooth((t-68.65)/1.35)),mix(a.y,-65,smooth((t-68.85)/1.15)),mix(a.z,114,smooth((t-68.74)/1.26)),218+1122*b,-.13-1.16*u+.91*b,1.24-.88*u,.021-.003*b];
 }
 if(t<75)return tween(70,75,[80,-65,114,1340,-.38,.36,.014],[138,-18,16,700,.19,.27,.009],1);
 return tween(75,78.3,[138,-18,16,700,.19,.27,.009],[138,-18,16,686,-.17,.32,.009],1)
}
function type(t){
 ctx.save();ctx.scale(W/1920,W/1920);
 const ink='#152c44',gold='#9d5c20',paper='#fcf9f2';
 function pill(x,y,w,h,s,fill=paper,color=ink){
  ctx.save();ctx.fillStyle=fill;ctx.shadowColor='rgba(12,23,39,.15)';ctx.shadowBlur=W/110;ctx.shadowOffsetY=W/500;
  ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,h/2);ctx.fill();ctx.restore();
  ctx.font='500 30px Helvetica Neue, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(s,x,y+1)
 }
 function dot(x,y,a=1){
  ctx.save();ctx.globalAlpha*=a;ctx.beginPath();ctx.arc(x,y,16,0,tau);ctx.fillStyle='rgba(183,130,50,.58)';ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.fill();ctx.stroke();ctx.restore();
 }
 function press(x,y,when,dx,dy){
  const u=smooth((t-when+.72)/.68),v=C((t-when)/.28);
  dot(x+dx*(1-u),y+dy*(1-u),smooth((t-when+.74)/.25)*(1-v));
  if(v>0&&v<1){
   ctx.save();ctx.globalAlpha*=1-v;ctx.strokeStyle=gold;ctx.lineWidth=4;
   ctx.beginPath();ctx.arc(x,y,15+44*v,0,tau);ctx.stroke();ctx.restore()
  }
 }
 function mark(x,y,z){
  ctx.save();ctx.translate(x,y);ctx.scale(z,z);ctx.font='500 148px Georgia';ctx.letterSpacing='-9px';ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.fillStyle=ink;
  let w=ctx.measureText('Meridian').width;ctx.fillText('Meridian',-w/2-52,45);
  ctx.font='italic 52px Georgia';ctx.letterSpacing='-2px';ctx.fillStyle=gold;ctx.fillText('№ 04',w/2-29,-19);
  ctx.restore()
 }
 function project(x,y,z){let m=v(x,y,z).project(camera);return [(1+m.x)*960,(1-m.y)*540]}
 if(t>=10&&t<12.5){
  ctx.globalAlpha=smooth((t-10)/.5);
  mark(185,78,.417);
  let [x,y]=project(-23,0,100);y-=74;pill(x,y-115,180,66,'    Crank');
  ctx.fillStyle=gold;ctx.beginPath();ctx.moveTo(x-59,y-127);ctx.lineTo(x-59,y-103);ctx.lineTo(x-41,y-115);ctx.fill();
  press(x+9,y-115,12.27,302,284);
 }
 if(t>=10&&t<12.5||t>=38.86&&t<40){
  ctx.globalAlpha=t<13?smooth((t-10)/.5):smooth((t-38.86)/.33);
  pill(1660,76,406,70,'');
  ctx.fillStyle=ink;ctx.fillText('Explode',1585,77);ctx.save();ctx.strokeStyle=ink;ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=2.3;
  ctx.stroke(new Path2D('M1485 71l18 -9 18 9 -18 9zM1485 78l18 9 18 -9M1485 85l18 9 18 -9M1653 69l15 -8 15 8 -15 8zM1653 69v16l15 8 15 -8V69M1668 77v16M1723 62v28M1722 67l-11 11M1722 75l-9 9M1772 71l-10 0v10h10l9 7v-24l-9 7M1788 70q5 6 0 12M1794 66q9 10 0 20'));
  ctx.beginPath();ctx.arc(1723,76,14,0,tau);ctx.stroke();ctx.fillStyle=ink;ctx.font='italic 31px Georgia';ctx.fillText('?',1832,77);ctx.restore()
  if(t>38)press(1582,76,39.75,-238,166);
 }
 if(t>=17.5&&t<20){
  let a=smooth((t-17.5)/.23)*smooth((20-t)/.18);
  let u=smooth((t-17.5)/(55/24));
  ctx.globalAlpha=a;
  let [x,y]=project(146+21*Math.sin(1+u*.1*tau/2.5),-170,34+21*Math.cos(1+u*.1*tau/2.5));
  dot(x,y);pill(x+173,y-120,360,64,'+'+(u*14.4).toFixed(1)+'°   ·   '+(Math.abs(sim.d)<.0005?0:sim.d).toFixed(3)+' mm',ink,'#ffe0a1')
 }
 if(t>29.5&&t<32.5){
  ctx.globalAlpha=smooth((t-29.5)/.35)*smooth((32.5-t)/.4);
  pill(1570,542,262,70,sim.jammed?'Bound':sim.spinning?'Stop    '+Math.round(sim.rpm)+' rpm':'Crank',paper,sim.jammed?'#9e381b':ink);press(1570,542,31.19,188,145)
 }
 if(t>=77.26){
  ctx.globalAlpha=smooth((t-77.26)/.7);ctx.fillStyle=paper;ctx.fillRect(0,0,1920,1080);
  ctx.globalAlpha=smooth((t-77.82)/.55);mark(960,540+9*(1-ctx.globalAlpha),1);
 }
 ctx.restore()
}
