// One playhead in both directions. Coordinates are world millimetres.
// Pivots are the centers of the actual 3MF bounds. Every color uses the
// same pivot, route and quaternion. No per-frame collision solver.
const platePaths=/*ROUTES*/;
const launch=.17,land=.895,passage=4.1;
function bindRoute(row,job){
 // The same key starts either parked on the stand or fitted to the
 // wheel. Use two checked paths with one shared print destination.
 const normal=makeRoute(row,job,row.n);
 if(row.n!==55){row.route=normal;return}
 const fitted=makeRoute(row,job,-55);
 Object.defineProperty(row,'route',{get:()=>sim.key?fitted:normal})
}
function makeRoute(row,job,n){
 const track=platePaths[n];
 if(!track)return;
 const p=track.path,axis=v(...track.turn),angle=axis.length();
 const end=row.mid.clone().add(job.origin);
 if(end.distanceTo(v().fromArray(p,p.length-3))>.002)throw Error('Plate layout changed for '+row.name);
 return {p,spinPoint:v().fromArray(p),angle,axis:axis.normalize(),spin:new T.Quaternion(),q:new T.Quaternion(...track.q),point:v(),orient:new T.Quaternion(),end};
}
// Cubic Hermite interpolation through the checked centerline. Neighboring
// segments share their tangent. Endpoint slopes vanish at release and seat.
function pathPoint(r,u){
 const p=r.p,last=p.length/3-1,w=last*u,k=Math.min(last-1,Math.floor(w)),s=w-k;
 const h=s*s*(3-2*s),a=.5*s*(1-s)*(1-s),b=.5*s*s*(s-1);
 for(let i=0;i<3;i++){
  const j=3*k+i,x=p[j],y=p[j+3];
  r.point.setComponent(i,x+(y-x)*h+(k?a*(y-p[j-3]):0)+(k<last-1?b*(p[j+6]-x):0))
 }
}
function routePose(row,src,u){
 const r=row.route,q=r.orient,pt=r.point;
 if(u<launch){
  // Back the long feed screw out of the cluster before dropping its
  // neighbors. Resolve arbitrary crank phase and desk thickness here.
  const s=u/launch;
  const blend=ease([64,68,69].includes(row.n)?(s-.45)/.55:row.n===41?s/.76:s);
  pt.copy(row.local).applyQuaternion(src.quaternion).add(src.position);
  pt.lerp(r.spinPoint,blend);
  q.copy(src.quaternion).slerp(r.q,ease(s));
 }else{
  const t=lim((u-launch)/(land-launch),0,1);
  pathPoint(r,t);
  q.copy(r.q).premultiply(r.spin.setFromAxisAngle(r.axis,r.angle*ease((t-.24)/.43)));
  // Stay on or above the plate through the vertical seating stroke.
  if(t>.74){
   const seat=ease((t-.825)/.02);
   pt.x+=(r.end.x-pt.x)*seat;pt.y+=(r.end.y-pt.y)*seat;
   pt.z=Math.max(pt.z,r.end.z)
  }
 }
}
function transferCamera(u){
 return ease((u-.115)/.735);
}
function transferStep(dt){
 const t=trays;
 if(t.open&&atlas.progress<1)return;
 const goal=t.open?1:0;
 if(t.amount===goal)return;
 const prev=t.amount;
 const d=reduceMotion?1:Math.min(dt,.05)/passage;
 t.amount=lim(prev+(goal?d:-d),0,1);
 if(Math.abs(t.amount-goal)<1e-7)t.amount=goal;
 if(flight?.crossing){
  const f=flight;
  const end=transferCamera(goal),from=transferCamera(f.depart);
  f.amount=from===end?ease((t.amount-f.depart)/(goal-f.depart)):(transferCamera(t.amount)-from)/(end-from);
  if(t.amount===goal)flight=null
 }
 fxPose.busy=true;
 if(t.amount===1&&t.focusOnArrival){t.focusOnArrival=false;startFlight()}
}
