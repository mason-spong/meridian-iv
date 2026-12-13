// Outer vertices are the same samples committed by WaxBench. At breakthrough
// retain the two turned profiles and remove the through-cut strip.
let splitWorld=null;
function resetSkin(mesh,g,idx){
 if(g.userData.pristine){idx.set(g.userData.pristine);g.index.needsUpdate=true}
 mesh.userData.shell=null;
}
function hollowSkin(mesh,s,g,idx,a,b){
 if(!s.wall)return;
 const A=BENCH.angles;
 const original=g.userData.pristine??=idx.slice();
 mesh.userData.shell=s;
 for(let i=a;i<b;i++)if(s.through[i]&&s.through[i+1]){
  for(let j=0;j<A;j++){
   const k=((i+1)*A+j)*6;
   for(let h=0;h<6;h+=3){
    if([0,1,2].every(v=>s.surface[original[k+h+v]-A]>=s.wall)){
     idx[k+h+1]=idx[k+h+2]=idx[k+h];g.index.needsUpdate=true
    }
   }
  }
 }
}
function makeBreak(s,stock){
 const chunks=[],rack=new T.Group();world.add(rack);
 const A=BENCH.angles,cut=s.parted,{lo,hi}=cut;
 const inner=s.R-s.wall;
 for(const sign of [-1,1]){
  const split=116+(sign<0?lo:hi)*BENCH.dx;
  const end=146+40*sign,L=Math.abs(split-end),cx=(end+split)/2;
  const piece=new T.Group();rack.add(piece);
  const mat=new T.MeshStandardMaterial({color:s.wax.hex,roughness:.55,side:T.DoubleSide});
  function add(g,m=mat){
   const q=new T.Mesh(g,m);q.castShadow=q.receiveShadow=true;piece.add(q)
  }
  const skin=stock.geometry.clone(),i=(sign<0?lo+1:hi+1)*6*A;
  skin.setDrawRange(sign<0?0:i,sign<0?i:skin.index.count-i);
  skin.translate(-cx,0,-100);add(skin,stock.material.clone());
  const cap=stock.children[0].geometry.clone(),pos=cap.attributes.position,indices=[];
  const at=n=>cap.index?cap.index.getX(n):n;
  for(let n=0;n<(cap.index?.count||pos.count);n+=3)
   if(sign*(pos.getX(at(n))-146)>0)indices.push(at(n),at(n+1),at(n+2));
  cap.setIndex(indices);cap.translate(-cx,0,-100);add(cap);
  const rear=146+sign*30;
  add(new T.CylinderGeometry(inner,inner,Math.abs(split-rear),A,1,true).rotateZ(Math.PI/2).translate((split+rear)/2-cx,0,0));
  add(new T.CircleGeometry(inner,A).rotateY(Math.PI/2).translate(rear-cx,0,0));
  chunks.push({piece,cx,sign})
 }
 return {s,chunks,rack}
}
function updateBreak(s,dt){
 if(splitWorld&&splitWorld.s!==s){
  const {rack}=splitWorld;world.remove(rack);
  rack.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});splitWorld=null
 }
 if(!s.parted)return false;
 const m=atlas.items.get(99).meshes[0];
 m.visible=false;
 if(!splitWorld)splitWorld=makeBreak(s,m);
 const {chunks,rack}=splitWorld;
 rack.visible=!inspecting();if(!rack.visible)return false;
 const c=s.parted;
 for(const {piece,cx,sign} of chunks){
  const a=sign>0?c.angle:0;
  // Rotate the whole profile about the actual shoulder, including the
  // bored wall, cap and socket. Spindle rotation precedes the tilt.
  piece.rotation.set(c.turns*tau,-a,0,'YXZ');
  piece.position.set(186+(cx-186)*Math.cos(a)-c.B*Math.sin(a),0,
    100+(cx-186)*Math.sin(a)+c.B*(Math.cos(a)-1));
 }
 rack.updateMatrixWorld(true);
 return c.rate>0
}
