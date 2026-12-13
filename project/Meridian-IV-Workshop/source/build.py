"""Make the standalone table using archived Meridian IV geometry and the lab engine."""
from pathlib import Path
import struct,json,zlib,base64
here=Path(__file__).resolve().parent
D=here.parent
page=(D.parent/'Meridian-IV-Lab/Live.html').read_text()
def rep(a,b):
 global page
 assert a in page,a[:65]
 page=page.replace(a,b,1)
def span(a,b,text):
 global page
 i=page.index(a); j=page.index(b,i)
 page=page[:i]+text+page[j:]
data=[]
points=bytearray()
for folder in ('handles','jaws','shuttle','handles/wheel','crowns','pointer'):
 src=D/folder/'assembly.json'
 if not src.exists():continue
 for r in json.loads(src.read_text())+(json.loads((src.parent/'covers.json').read_text()) if folder=='jaws' else []):
  raw=(src.parent/r['file']).read_bytes()
  assert len(raw)==84+50*struct.unpack_from('<I',raw,80)[0]
  # Keep STL coordinates bit-for-bit. Drop triangle normals (recomputed by
  # Three) and attribute words, then compress all components as one stream.
  count=(len(raw)-84)//50
  data.append([int(r['part'].split('-')[0]),r['color'],len(points)//4,count*9])
  for pos in range(96,len(raw),50):points.extend(raw[pos:pos+36])
s=(here/'shop.js').read_text().replace('/*KIT*/',json.dumps(data))
trays=json.loads((D/'reports/trays.json').read_text())
trays += [json.loads(f.read_text()) for f in sorted((D/'reports').glob('Pair-*.layout.json'))]
# The four superseded layouts stay out of the standalone payload.
byId={r['name'][:2]:r for r in trays if not r['name'].startswith('Pair')}
trays=[byId['01'],*trays[-2:],*(byId[k] for k in ('06','07','12','13'))]
assert [j['name'] for j in trays[1:3]]==['Pair-02-05','Pair-03-04']
import jobmeta
import keep
keyJob=byId['00']
jobmeta.apply(D,keyJob)
keep.select(keyJob)
trays.append(keyJob)
keep.check(D,trays)
s+='\nconst keyLayer='+json.dumps(keyJob['layer'])+';\n'
plan=json.loads((D/'reports/build-plan.json').read_text())
times={r['plate']:r['seconds'] for r in plan}
for tray in trays:
 tray['seconds']=times[tray['name']]
 if tray is not keyJob:jobmeta.apply(D,tray)
 tower=json.loads((D/'reports/towers'/(tray['name']+'.json')).read_text())
 layers=json.loads((D/'reports/layers'/(tray['name']+'.json')).read_text())
 assert tower['hash']==layers['hash']
 if tray is keyJob:
  keep.filter_layers(tray,layers)
  tray.update(paths='',cutaway=layers)
 else:tray.update(paths=tower['segments'],cutaway=layers)
roads=[j['cutaway'].pop('encoded') for j in trays]
s+='\n'+(here/'transfer.js').read_text().replace('/*ROUTES*/',(here/'paths.json').read_text())+'\n'+(here/'trays.js').read_text().replace('/*TRAYS*/',json.dumps(trays,separators=(',',':')))+'\n'+(here/'hands.js').read_text()+'\n'+(here/'chips.js').read_text()+'\n'+(here/'release.js').read_text()+'\n'+(here/'inspect.js').read_text()
s+='\n'+'\n'.join((here/f).read_text() for f in ('foley.js','sound.js','sound-ui.js'))
rep('viewport-fit=cover','viewport-fit=auto')
rep('  curl.visible=!!s&&s.cutAge<.065&&s.spinning&&s.engaged;','  curl.visible=false;')
rep('<title>Meridian № 04 · Live infeed lab</title>','<title>Meridian IV · The workshop</title>')
rep('</style>',(here/'shop.css').read_text()+'</style>')
rep('<div id="bench">','<div id="bench">'+(here/'shop.html').read_text())
rep('Meridian<span>IV · Lab','Meridian<span>№ 04')
span('  <p><strong>Live infeed trial','  <dl>',(here/'help.html').read_text())
s+='\n'+(here/'fracture.js').read_text()+'\n'
rep('let operating=false',s+'\nlet operating=false')
rep('Promise.all([loadGeometry(),loadSurfaces()])','Promise.all([loadGeometry(),loadSurfaces(),loadKit(),loadTrays()])')
rep('  setupPost();','  mountKit();shavings=createShavings(world);setupPost();')
rep(' setupGauge();info();',' setupGauge();mountUI();mountHands();info();')
rep('  update(s);key.visible=!!s?.key;', '  update(s);key.visible=!!s;poseKey(key);')
rep('U=top.bottom+2;B=base.top-5;L=innerWidth*.025;R=innerWidth-L;', '''U=top.bottom+10;B=innerHeight-42;L=innerWidth*(innerWidth<690?.06:.105);R=innerWidth-L;''')
rep('  keeperLab.visible=operating&&!sim.lock;', '  keeperLab.visible=false;')
rep('  world.updateMatrixWorld(true);','  poseKit();world.updateMatrixWorld(true);')
rep('  const depth=cut.push;', '  const depth=operating?fxPose.depth:cut.push;')
rep('mesh.rotation.y=-tau*cut.stop/CUT.pitch;', 'mesh.rotation.y=-tau*(operating?fxPose.dial+BENCH.depthLash/2:cut.stop)/CUT.pitch;')
rep('mesh.rotation.y=tau*cut.loose/CUT.pitch;mesh.position.y+=cut.loose;', 'const loose=operating?fxPose.collar:cut.loose;mesh.rotation.y=tau*(operating?sim.thread:loose)/CUT.pitch;mesh.position.y+=loose;')
rep("if(mode==='home') corners(v(-55,-100,0),v(342,58,152));", """if(mode==='home'&&operating)corners(v(-65,-135,-106),v(351,58,155));
    else if(mode==='home') corners(v(-55,-100,0),v(342,58,152));""")
rep("  const [az,el]=viewAngles();","  const [az,el]=operating?glideAngles():viewAngles();")
rep("  const cx=(innerWidth", "  if(operating)glideFrame(target);\n  const cx=(innerWidth")
rep("  const focus=photo?Math.max", "  let focus=photo?Math.max")
rep("  if(photo){\n    lens.near", "  if(operating&&photo)focus=glideLens(focus);\n  if(photo){\n    lens.near")
rep("ground.visible=floor>.001;", "ground.visible=floor>.001&&!operating;")
rep("u.floorOpacity.value=floor;","u.floorOpacity.value=operating?0:floor;")
rep("  transform();orient();","  workshopStep(time);transform();orient();if(operating)placeUI();")
rep("if(state.running||animated||operating&&benchActive())", "if(state.running||animated||operating&&(benchActive()||fxPose.busy))")
rep("  if(name==='assembly'){teach();return}", "  if(operating)startFlight(name);\n  if(name==='assembly'){teach();return}")
rep("  state.home=name==='home';", """  if(name==='vise'){state.detail=[145,-70,-10,430,215];angles.vise=[.22,.07]}
  state.home=name==='home';""")
rep("if(name==='slip'){state.detail=[146,-122,47,103,98];angles.slip=[.43,.50];", "if(name==='slip'){state.detail=[146,-122,47,170,135];angles.slip=[-.65,.49];")
rep("    const [X,Y,Z,W,H]=state.detail;\n    target.set(X,Y,Z);","    const [X,Y,Z,W,H]=state.detail;\n    target.set(X+(operating&&Y===-122?state.feed:0),Y,Z);")
rep("if(state.follow&&!solo){\n    target.set(146+state.feed,-9,97);\n    width=49;height=35;", "if(state.follow&&!solo){\n    target.set(146+state.feed,-9,97);\n    width=operating?76:49;height=operating?53:35;")
rep("  const hit=ray.intersectObjects(pieces.filter(m=>m.visible),false)[0];","  const hit=ray.intersectObjects((operating?pieces.concat(extraPick):pieces).filter(m=>m.visible),false)[0];")
rep("    if(!inspection&&(!state.detail", "    if(operating){queueHover(e);return}\n    if(!inspection&&(!state.detail")
rep("  dragged=true;","  dragged=true;if(operating)cancelFlight();")
rep("    e.preventDefault();hideHint();\n    const speed", "    e.preventDefault();hideHint();if(operating)cancelFlight();\n    const speed")
rep("  canvas.onpointerleave=hideHint;", "  canvas.onpointerleave=()=>{hideHint();clearHover()};")
span('function benchPick(i,e){','function advice()',"""function benchPick(i,e){visitPart(i,e)}
""")
rep('function advice(){','function advice(){\n const tip=shopAdvice();if(tip)return tip;')
rep("  if(!operating||dialog.open||e.metaKey", "  if(!operating||dialog.open||e.target.type==='range'||e.metaKey")
rep("  info();setView('home');act(()=>{});","  info();swapBlank();setView('home');act(()=>{});")
span('function toggleFeed(dir){','function benchTick(dt)',"""function toggleFeed(dir){
 act(()=>{const off=sim.aim!==null||sim.jog!==null||!!sim.feed;releaseHands();
 if(off){sim.jog=null;sim.aim=null;sim.clear();return}
 if(sim.travel(dir,true))latched=dir});
}
""")
rep("if(operating)startFlight(name);","if(operating){if(shop.open==='table'&&name!=='vise')openNode('');startFlight(name);}")
rep("  if(!operating||dialog.open||e.target.type==='range'||e.metaKey","  if(!operating||dialog.open||e.target.type==='range'&&e.key.startsWith('Arrow')||e.metaKey")
rep("    const stop=(inspection?1.50:state.detail?2.25:2.65)", "    const stop=(operating&&state.detail?.[1]===-70?.85:inspection?1.50:state.detail?2.25:2.65)")
rep("if(operating){if(shop.open==='table'&&name!=='vise')openNode('');startFlight(name);}", "if(operating){if(shop.open==='table'&&name!=='vise'){shop.open='';openNode('')}startFlight(name);}")
rep("const angles = {home:[-.51,.33]", "const angles = {home:[-.305,.355]")
rep("v(-65,-135,-106),v(351,58,155)", "v(-79,-128,-123),v(351,58,160)")

# Include a rear-journal drag scenario based on deposited volume. Keep bench calibration explicit.
rep("drag:4.6475+1.7625", "drag:10.56909")
rep("this.R=diameter/2;", "this.drag=BENCH.drag;this.R=diameter/2;")
rep("const load=(drag+force*", "const load=(this.drag+force*")
rep('const nominal=this.targetRPM*(1-.34*Math.max(0,this.load-.37));','const nominal=this.targetRPM*(1-.34*Math.max(0,this.load-this.drag/(BENCH.handN*BENCH.arm)));')
rep('  <button id="loadBlank"',"""  <div class="settingName">Bearing drag <small>Trial torque in N·mm</small></div>
  <div class="options"><button data-drag="8.48955">Light<small>8.49</small></button><button data-drag="10.56909">Nominal<small>10.57</small></button><button data-drag="12.64864">Heavy<small>12.65</small></button></div>
  <button id="loadBlank" """)
page=page.replace("['size','wax','lash']","['size','wax','lash','drag']").replace("lash:sim.lash};swatches()", "lash:sim.lash,drag:sim.drag};swatches()").replace("new WaxBench(size,wax,lash);halfStep", "new WaxBench(size,wax,lash);sim.drag=setupChoice.drag;halfStep")
rep('function toggleSpin(){act(()=>{if(sim.spinning)releaseHands();sim.crank()})}',"""function toggleSpin(){
 act(()=>{
  if(shop.open==='crank')openNode('');
  if(sim.spinning)releaseHands();
  if(!sim.spinning&&sim.aim===null&&fixtureMoving())return sim.reject('Let the fitting seat, then start the crank.');
  sim.crank()
 })
}""")
rep("if(c.a>.23)occ=occlusion(st,d,n,seed);","""if(c.a>.23){
          occ=occlusion(st,d,n,seed);
          if(focus>0. && floorOpacity==0.){
            vec3 plane=vec3(((st-.5)/px*mm+filmOffset)*(d/focus),-d)-floorCenter;
            float height=abs(dot(plane,cross(axisX,axisY)));
            occ*=.27+.73*smoothstep(.15,1.15,height);
          }
        }""")
span('   <button id="toStudy"', '   <button id="clockRate"', '   <button id="openParts" aria-controls="explorer" aria-expanded="false" aria-label="Explode parts" title="Explode parts (E)"><svg viewBox="0 0 24 24"><path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/></svg><span>Explode</span></button>')
span(" $('#toStudy').onclick", " $('#blank').onclick", "")
rep("setupGauge();mountUI();mountHands();info();changeMode(location.hash!=='#study');","setupGauge();mountUI();mountHands();mountInspector();info();changeMode(true);")
rep("  poseKit();world.updateMatrixWorld(true);","  poseKit();poseAssembly();world.updateMatrixWorld(true);")
rep("  layout={x:(L+R)/2,y:(U+B)/2,w:Math.max(R-L,64),h:Math.max(B-U,64)};", """  layout={x:(L+R)/2,y:(U+B)/2,w:Math.max(R-L,64),h:Math.max(B-U,64)};
  if(atlas.amount)assemblyLayout();""")
rep("  $('#stage').hidden=(cut.over", "  if(operating&&atlas.open)[width,height]=frameAssembly(x,y,target,width,height);\n  $('#stage').hidden=(cut.over")
rep("  $('#desk').hidden=!photo||!!inspection;", "  $('#desk').hidden=operating||!photo||!!inspection;")
rep("function benchPick(i,e){visitPart(i,e)}","function benchPick(i,e){if(atlas.open)return choosePart(partNo(i),true);if(!inspecting())visitPart(i,e)}")
rep("    if(operating){queueHover(e);return}", "    if(operating){if(!inspecting())queueHover(e);return}")
rep("function act(fn){\n if(!operating)return;", "function act(fn){\n if(!operating||inspecting())return;")
rep("stopHands();hideHint();sim.clear();act(()=>{});","stopHands();hideHint();if(!sim.jammed)sim.clear();act(()=>{});")
rep("escape:()=>{stopHands();sim.clear();act(()=>{})}","escape:()=>{stopHands();if(!sim.jammed)sim.clear();act(()=>{})}")
rep("  if(!operating||dialog.open||e.target.type==='range'", "  if(!operating||inspecting()||dialog.open||e.target.type==='range'")
rep("if(operating&&atlas.open)[width,height]=frameAssembly", "if(operating&&atlas.open&&!state.detail&&!state.follow)[width,height]=frameAssembly")
rep("  if(operating){if(shop.open==='table'&&name!=='vise')","  if(operating&&atlas.open&&['follow','slip','plate','dial'].includes(name))inspectAssembly(false);\n  if(operating){if(shop.open==='table'&&name!=='vise')")

span('function changeMode(on){','function inspectCut(name=',"""function startWorkshop(){
 running(false);leaveGuide();parts(false);state.explode=0;state.expanded=false;
 $('#views').hidden=$('#finishPanel').hidden=true;
 operating=true;document.body.classList.add('practice');
 setView('home');benchTick(0);refreshLayout();request();
}
""")
rep('mountInspector();info();changeMode(true);','mountInspector();info();startWorkshop();')
span('// Meridian IV. Millimetres','module.exports={WaxBench,BENCH,WAXES};',(here/'engine.js').read_text().split('module.exports={WaxBench,BENCH,WAXES};')[0])
rep('Click the feed wheel to stop','Grab the feed wheel to stop')
rep('workshopStep(time);transform();', 'workshopStep(time);stepAssembly(dt);transform();if(shavings.update(operating?sim:null,dt*clockRate,atlas.progress,Math.min(dt,1/28)))fxPose.busy=true;if(updateBreak(sim,dt*clockRate))fxPose.busy=true;')
rep('<h2>Two hands, one cut</h2>', '<h2>Controls</h2>')
rep("const cx=(innerWidth*.5-layout.x-panX)/scale,cy=(layout.y-innerHeight*.5+panY)/scale;", "const cx=(innerWidth*.5-prevLook.ox)/scale,cy=(prevLook.oy-innerHeight*.5)/scale;")
rep("poseKit();poseAssembly();world.updateMatrixWorld(true);","poseKit();poseAssembly();poseTrays();world.updateMatrixWorld(true);")
rep("  if(operating&&atlas.open&&!state.detail&&!state.follow)[width,height]=frameAssembly", "  if(trays.open&&trays.amount>0)[width,height]=frameTray(x,y,target);else if(operating&&(atlas.open||atlas.returning)&&!state.detail&&!state.follow)[width,height]=frameAssembly")
rep("function pick(x,y){","function pick(x,y){\n  if(trays.open)return pickTray(x,y);")
rep("function benchPick(i,e){if(atlas.open)", "function benchPick(i,e){if(trays.open)return selectPrint(i);if(atlas.open)")
rep("function setView(name){", "function setView(name){\n  if(trays.open&&!['follow','slip','plate','dial'].includes(name)){setTrayCamera(name);return}")
# Increase depth precision in long-lens macro views. The postpass must use
# the very same projection and must reject sub-resolution occluders.
rep('uniform float focus,jitter,desk;', 'uniform float focus,jitter,desk,nearZ;')
rep('uniforms:{desk:{value:1}', 'uniforms:{nearZ:{value:4},desk:{value:1}')
rep('lens.near=4;lens.far=3000;', 'lens.near=fx.uniforms.nearZ.value=clamp(focus-540,54,650);lens.far=3000;')
rep('12000./(3000.-s*2996.)','nearZ/(1.-s*(1.-nearZ/3000.))')
# Compare positions on the same pixel lattice, in view-space mm.
span('      float occlusion(vec2 uv', '      void main(){', """      vec3 unprojectAt(vec2 uv,float distance){
        vec2 xy=(uv-.5)/px*mm+filmOffset;
        return vec3(focus>0.?xy*(distance/focus):xy,-distance);
      }
      vec3 localTangent(vec2 uv,vec2 delta,vec3 p){
        vec3 left=p-unprojectAt(uv-delta,depth(uv-delta));
        vec3 right=unprojectAt(uv+delta,depth(uv+delta))-p;
        return abs(left.z)<abs(right.z)?left:right;
      }
      float occlusion(vec2 uv,float d,vec3 n,float seed){
        float ao=0.;
        vec3 p=unprojectAt(uv,d);
        vec2 stepDir=vec2(cos(seed),sin(seed));
        mat2 twist=mat2(-.73737,.67549,-.67549,-.73737);
        for(int i=0;i<20;i++){
          float a=(float(i)+.5)*.05;
          float r=min(29./mm,165.)*a*a+1.25;
          vec2 tap=uv+px*floor(stepDir*r+.5);
          stepDir=twist*stepDir;
          if(min(tap.x,tap.y)<=0.||max(tap.x,tap.y)>=1.)continue;
          vec3 dir=unprojectAt(tap,depth(tap))-p;
          float len=max(.0001,length(dir));
          float incidence=max(0.,dot(dir,n)/len-.065);
          ao+=incidence*smoothstep(.022,.125,len)/(1.+len*len*.006);
        }
        return clamp(ao*.186,0.,.75);
      }
""")
span('        float z1=depth(st-', '        float seed=6.283185', """        vec3 origin=unprojectAt(st,d);
        float baseline=mm<.025?3.:mm<.09?2.:1.;
        vec3 n=normalize(cross(localTangent(st,vec2(px.x*baseline,0.),origin),
                               localTangent(st,vec2(0.,px.y*baseline),origin)));
""")
rep('occ=occlusion(st,d,n,seed);','occ=occlusion(st,d,n,seed)*mix(.54,1.,smoothstep(.012,.115,mm));')
rep('color+=(seed-3.14)*(focus>0.?.004:.00024);','color+=(seed-3.14)*(focus>0.?.00165:.00024);')
rep('float groove=(.12*u2*u2+.023*fine.y)*wallAA;', 'float groove=(.10*u2*u2+.018*fine.y)*wallAA;')
rep('(.17+.39*u2)*u*wallAA','(.125+.275*u2)*u*wallAA')
rep('const stop=(operating&&state.detail','const aperture=(inspecting()?1.1:operating&&state.detail')
rep('const ax=Math.cos(phi)*radius*stop','const stop=Math.min(aperture,4.5*u.mm.value);\n    const ax=Math.cos(phi)*radius*stop')
rep('vec3 color=bg*(1.-c.a)+lit;', '''vec3 color=bg*(1.-c.a)+lit;
        // Ease the distant edge of the maple bench into the studio background.
        if((c.a>.98||tableView>.0)&&floorOpacity==0.){
          vec3 plane=vec3(((st-.5)/px*mm+filmOffset)*(focus>0.?d/focus:1.),-d)-floorCenter;
          float farSide=max(dot(plane,axisY),abs(dot(plane,axisX))*.62);
          float fade=smoothstep(520.,1170.,farSide);
          color=mix(color,bg,fade);occ*=1.-fade;
        }''')
rep('uniform sampler2D image,depthMap;', 'uniform highp sampler2D image,depthMap;')
# The tray table occupies a larger frustum than the operating machine.
rep('lens.far=3000;', 'lens.far=9200;')
rep('s*1698.+2.', 's*12998.+2.')
rep('nearZ/3000.', 'nearZ/9200.')
rep('camera=new T.OrthographicCamera(-1,1,1,-1,2,1700);','camera=new T.OrthographicCamera(-1,1,1,-1,2,13000);')
rep('Math.max(width,height)*2.38):850;', 'Math.max(width,height)*2.38):6000;')
rep('uniforms:{nearZ:{value:4}', 'uniforms:{tableView:tableView,nearZ:{value:4}')
rep('uniform float focus,jitter,desk,nearZ;', 'uniform float focus,jitter,desk,nearZ,tableView;')
rep('smoothstep(520.,1170.,farSide)', '''mix(smoothstep(520.,1170.,farSide),
            smoothstep(0.,610.,length(max(abs(vec2(dot(plane,axisX),dot(plane,axisY)-1345.))-vec2(790.,620.),vec2(0.)))),tableView)''')
rep('function zoom(factor,x=layout.x,y=layout.y){','function zoom(factor,x=layout.x,y=layout.y){\n  if(trays.open)return zoomBoard(factor,x,y);')
rep('  if(pointers.size>=2){', '  if(trays.open){dragBoard(e,point,dx,dy);return}\n  if(pointers.size>=2){')
rep("pointers.delete(e.pointerId);if(!pointers.size)canvas.style.cursor='grab';","pointers.delete(e.pointerId);if(!pointers.size){canvas.style.cursor='grab';if(operating&&!inspecting())queueHover(e)}")
rep("canvas.onpointerdown=e=>{","canvas.onpointerdown=e=>{clearHover();")
rep("zoom(Math.exp(-e.deltaY*speed),e.clientX,e.clientY);","zoom(Math.exp(-e.deltaY*speed),e.clientX,e.clientY);if(operating&&!inspecting())queueHover({pointerType:'mouse',clientX:e.clientX,clientY:e.clientY});")
rep("  ground.visible=floor>.001&&!operating;","  if(operating)updateDesk(el);\n  ground.visible=floor>.001&&!operating;")
rep("if((c.a>.98||tableView>.0)&&floorOpacity==0.)","if(c.a>.0&&floorOpacity==0.)")
rep('  sampleFrame(0);','  if(trays.open)placeTags();soundStep(time);sampleFrame(0);')
rep('  renderer.shadowMap.enabled=true;', '  renderer.localClippingEnabled=true;renderer.shadowMap.enabled=true;')
rep('mesh.rotation.y=0;', 'mesh.rotation.set(0,0,0);')
rep(',.practice .close #signature','')

rep("   releaseHands();activeKey=k;", "   if(b.disabled)return;releaseHands();activeKey=k;")
rep("  if(axis){\n    if(!sim.canMove(dir))", "  if(axis){\n    if(button.disabled)return;\n    if(!sim.canMove(dir))")

span("function advice(){","function plot(){","""function advice(){
 const s=sim;
 if(s.message)return s.message;
 if(s.parted)return 'Load a fresh blank.';
 if(s.goalD!==null)return 'Depth '+fmt(s.d)+' mm · '+fmt(s.goalD)+' mm target';
 if(s.feed||s.jog!==null)return 'Carriage '+fmt(s.x)+' mm · screw '+fmt(s.sx)+' mm';
 return shopAdvice()||'';
}
""")
rep('sim.spinning||heldButton!==button||sim.message||sim.d>=.1&&dir>0','heldButton!==button||sim.message||button.disabled')
rep('step(false);heldTimer=setTimeout(repeat,105)', 'if(!sim.spinning||sim.goalD===null)step(false);heldTimer=setTimeout(repeat,105)')
rep("function benchActive(){return sim.spinning", "function benchActive(){return sim.shifting||sim.resetting||sim.spinning")
# Solid stock only. Preserve the original exercise IDs, including free turning.
rep(" ['Free turning','Try your own shapes. Read the actual carriage position and cut profile.']", """ ['Free turning','Try your own shapes. Read the actual carriage position and cut profile.'],
 ['Recessed band','The film cut. Turn from center to −3 mm, then to +3 mm at 0.10 mm depth. Return to center and deepen the ring to 0.30 mm.']""")
rep('  const dist=id===0?', """  if(id===4)return Math.max(radiusCut(Math.max(x-3,0),.10),radiusCut(Math.abs(x-.75)<1e-7?.75-1e-12:x,.30));
  const dist=id===0?""")
rep('  s.lo=N;s.hi=-1;', '  hollowSkin(mesh,s,g,idx,a,b);s.lo=N;s.hi=-1;')
rep('  if(!s){end.material=originalEndMaterial;', '  resetSkin(mesh,g,idx);if(!s){end.material=originalEndMaterial;')
span('function toggleFeed(dir){','function benchTick(dt){','')
span(" $('#sectionPlot').onclick=e=>{"," for(const button of document.querySelectorAll('[data-d],[data-x]'))", " $('#sectionPlot').style.cursor='default';\n")
span("function plot(){","function refreshBench(){",(here/'profile.js').read_text())
rep('Tap to position the carriage when clear.', 'Read the carriage position below the cut.')
rep("if(!sim.spinning&&sim.aim===null&&fixtureMoving())return sim.reject('Let the fitting seat, then start the crank.');","")
# At wide angles the bottom corners of the near plane may slice the tabletop.
# In camera space a ray at unit forward depth spans the shifted sensor bounds.
rep("lens.near=fx.uniforms.nearZ.value=clamp(focus-540,54,650);", """
    const eyeZ=target.z+z.z*focus;
    const down=z.z+(Math.abs(x.z)*halfW+Math.abs(y.z)*halfH-x.z*cx-y.z*cy)/focus;
    const deskDepth=eyeZ>0&&down>0?eyeZ/down:Infinity;
    lens.near=fx.uniforms.nearZ.value=Math.min(clamp(focus-540,54,650),Math.max(.25,.72*deskDepth));""")
rep('key.castShadow=key.receiveShadow=true;world.add(key);',"finishPolymer(key.material,'x',-1,-311.4,keyLayer);key.userData.i=-55;extraPick.push(key);key.castShadow=key.receiveShadow=true;world.add(key);")
rep('function sampleFrame(i){',(here/'optics.js').read_text()+'\nfunction sampleFrame(i){')
rep('const originalEndMaterial=end.material;', 'waxSkin(m);waxSkin(em);const originalEndMaterial=end.material;')
rep('add(skin,stock.material.clone());','add(skin,waxSkin(stock.material.clone(),cx,0));')
span('    const angle=tau*l/A;\n    const glint=', '    position.setXYZ(k,x+146', '')
rep('color.setXYZ(k,1+shine*.55,1+shine,1+shine*1.15);','color.setXYZ(k,depth,0,0);')
import filament,room
import readability;page=readability.apply(page)
page=room.apply(filament.apply(page))
rep('      vec3 unprojectAt(', (here/'backdrop.glsl').read_text()+'\n      vec3 unprojectAt(')
rep('        float occ=0.;','        if(focus>0.&&desk>.5&&tableView<1.)bg=interior(bg);\n        float occ=0.;')
rep('>Maple desk</button>', '>Room backdrop</button>')
rep("$('#desk').hidden=operating||!photo||!!inspection;", "$('#desk').hidden=!photo||!!inspection||trays.open;")
import opening
page=opening.package(page,points,roads)
(D/'Workshop.html').write_text(page)
i=page.index('// Meridian IV. Millimetres')
j=page.index("module.exports={WaxBench,BENCH,WAXES};",i)+len("module.exports={WaxBench,BENCH,WAXES};")
(here/'mechanics.js').write_text(page[i:j])
print(len(page),len(data))