// Deliberately out of focus. Rays use the same shifted sensor as the model.
// Positions relative to the center of the bench, in millimetres.
vec3 roomSpace(vec3 local){
  return vec3(dot(local,axisX),dot(local,axisY),dot(local,cross(axisX,axisY)));
}
float softPanel(vec2 p,vec2 halfSize,float blur){
  vec2 uv=smoothstep(-blur,blur,halfSize-abs(p));
  return uv.x*uv.y;
}
vec3 interior(vec3 paper){
  vec3 ray=roomSpace(vec3((st-.5)/px*mm+filmOffset,-focus));
  vec3 origin=roomSpace(-floorCenter);
  // Start close to the focal plane so a telephoto orbit always stays indoors.
  origin+=ray*.92;
  vec3 d=normalize(ray);
  vec2 t=(sign(d.xy)*vec2(1950.,1410.)-origin.xy)/(sign(d.xy+1e-7)*max(abs(d.xy),vec2(.0001)));
  float distanceToWall=min(t.x,t.y);
  vec3 hit=origin+max(distanceToWall,0.)*d;
  float blur=clamp(75.+.072*distanceToWall,80.,245.);
  float w=hit.x-.31*hit.z;
  float fill=smoothstep(-1350.,1140.,w);
  vec3 wall=mix(vec3(.69,.66,.61),vec3(.96,.935,.89),fill);
  float window=softPanel(hit.xz-vec2(890.,650.),vec2(740.,998.),blur);
  float stile=softPanel(hit.xz-vec2(890.,650.),vec2(64.,1010.),blur);
  window*=smoothstep(950.,1370.,hit.y);
  wall=mix(wall,vec3(.994,.996,1.),window*(1.-.33*stile));
  wall+=vec3(.062,.052,.037)*exp(-abs(hit.z+411.)*.008);
  wall-=.14*(1.-smoothstep(-870.,-480.,hit.z));
  float join=smoothstep(-845.-blur,-785.+blur,hit.z);
  vec3 under=origin+d*max(0.,(origin.z+775.)/max(.0001,-d.z));
  vec2 pl=under.xy*.001;
  vec3 floorColor=mix(vec3(.41,.36,.31),vec3(.765,.69,.60),smoothstep(-1.2,1.35,pl.y+.48*pl.x));
  float shaft=pl.x+.58*pl.y;
  floorColor+=vec3(.24,.227,.202)*(softPanel(vec2(shaft-.99,0.),vec2(.67,1.),.21)-.47*softPanel(vec2(shaft-1.04,0.),vec2(.057,1.),.135));
  vec3 room=mix(floorColor,wall,join);
  float amount=(1.-tableView)*smoothstep(.0,320.,distanceToWall)*(1.-smoothstep(210.,850.,length(origin.xy)));
  return mix(paper,room*(.94+.055*paper),.86*amount);
}
