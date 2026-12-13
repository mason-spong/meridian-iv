// Keep the same CAD end faces and fin sockets. Only the perimeter vertices
// change diameter. The mutable mantle is in stock coordinates, not camera space.
function turningMesh(mesh){
 const {angles:A,n:N,dx}=BENCH;
 const legacy=mesh.geometry,legacyMaterial=mesh.material,end=mesh.children[0],caps=end.geometry;
 const m=mesh.material.clone(),ends=caps.clone(),em=end.material.clone();
 const g=new T.BufferGeometry(),P=(N+2)*A;
 const attr=name=>{const q=new T.BufferAttribute(new Float32Array(P*3),3).setUsage(T.DynamicDrawUsage);g.setAttribute(name,q);return q};
 const position=attr('position'),normal=attr('normal'),color=attr('color');
 const idx=new Uint32Array(6*A*(N+1)),cs=[],sn=[];
 for(let j=0;j<A;j++){cs.push(Math.cos(tau*j/A));sn.push(Math.sin(tau*j/A))}
 for(let i=0,k=0;i<=N;i++)for(let j=0;j<A;j++){
  const b=i*A+j,c=i*A+(j+1)%A;
  idx[k++]=b;idx[k++]=c;idx[k++]=b+A;
  idx[k++]=c;idx[k++]=c+A;idx[k++]=b+A;
 }
 g.setIndex(new T.BufferAttribute(idx,1));
 g.boundingBox=legacy.boundingBox.clone();g.boundingSphere=legacy.boundingSphere.clone();
 const original=caps.attributes.position,cap=ends.attributes.position;
 let active=null;
 function fit(s){
  if(active===s)return;
  active=s;
  mesh.geometry=s?g:legacy;mesh.material=s?m:legacyMaterial;
  end.geometry=s?ends:caps;end.material=s?em:legacyMaterial;
  if(!s){end.material=originalEndMaterial;return}
  m.color.set(s.wax.hex);em.color.copy(m.color);m.roughness=.43;
  for(let i=0;i<original.count;i++){
   let y=original.getY(i),z=original.getZ(i)-100,r=Math.hypot(y,z);
   if(r>12.99)cap.setXYZ(i,original.getX(i),y*s.R/r,100+z*s.R/r);
  }
  cap.needsUpdate=true;s.lo=0;s.hi=N-1;
 }
 const originalEndMaterial=end.material;
 function update(s){
  fit(s);if(!s||s.hi<s.lo)return;
  const a=Math.max(0,s.lo-1),b=Math.min(N-1,s.hi+1),D=s.surface;
  const first=a===0?-1:a,last=b===N-1?N:b;
  for(let i=first;i<=last;i++){
   const q=lim(i,0,N-1),x=i<0?-40:i>=N?40:q*dx-30;
   const r=Math.max(0,q-1),t=Math.min(N-1,q+1);
   for(let l=0;l<A;l++){
    const k=(i+1)*A+l,h=q*A+l,depth=D[h],rad=s.R-depth;
    const tilt=(D[t*A+l]-D[r*A+l])/((t-r)*dx);
    const around=(D[q*A+(l+1)%A]-D[q*A+(l+A-1)%A])*A/(2*tau*rad);
    const inv=1/Math.sqrt(1+tilt*tilt+around*around);
    const angle=tau*l/A;
    const glint=.035*Math.sin(3*angle+x*.21)+.023*Math.cos(7*angle-x*.62)+.016*Math.cos(14*angle+x*.31)+.017*Math.sin(2*angle-x*.36)+.005*Math.sin(139*x+2*angle);
    const shine=(depth>.0001?.072+.007*Math.cos(35*x+angle):0)+glint;
    position.setXYZ(k,x+146,cs[l]*rad,100+sn[l]*rad);
    normal.setXYZ(k,tilt*inv,(cs[l]-around*sn[l])*inv,(sn[l]+around*cs[l])*inv);
    color.setXYZ(k,1+shine*.55,1+shine,1+shine*1.15);
   }
  }
  for(const attr of [position,normal,color]){
   attr.clearUpdateRanges();attr.addUpdateRange(3*A*(first+1),3*A*(last-first+1));attr.needsUpdate=true;
  }
  s.lo=N;s.hi=-1;
 }
 // A light curling shaving is a contact cue. Its growth follows removed
 // volume. It never drives the material update or claims to simulate fracture.
 const ribbon=new T.BufferGeometry(),verts=new Float32Array(3*2*64),faces=[];
 for(let i=0;i<63;i++){const k=i*2;faces.push(k,k+1,k+2,k+2,k+1,k+3)}
 ribbon.setIndex(faces);ribbon.setAttribute('position',new T.BufferAttribute(verts,3));
 const curl=new T.Mesh(ribbon,new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.65}));
 curl.frustumCulled=false;curl.castShadow=true;world.add(curl);
 const keyData=atob('/*KEY55*/'),keyBytes=Uint8Array.from(keyData,c=>c.charCodeAt(0));
 const kg=new T.BufferGeometry(),p=new Float32Array((keyBytes.length-84)/50*9);
 const dv=new DataView(keyBytes.buffer);
 for(let i=84,j=0;i<keyBytes.length;i+=50)for(let h=i+12;h<i+48;h+=12){
  p[j++]=311.4-dv.getFloat32(h+8,true);p[j++]=dv.getFloat32(h+4,true)-2;p[j++]=dv.getFloat32(h,true)+57.6;
 }
 kg.setAttribute('position',new T.BufferAttribute(p,3));kg.computeVertexNormals();
 const key=new T.Mesh(kg,new T.MeshStandardMaterial({color:0xe4bd68,metalness:.1,roughness:.45}));
 key.castShadow=key.receiveShadow=true;world.add(key);
 return s=>{
  update(s);key.visible=!!s?.key;
  curl.visible=!!s&&s.cutAge<.065&&s.spinning&&s.engaged;
  if(!curl.visible)return;
  const len=2+6*((s.volume*.65)%1),w=.15+.31*lim((s.load-.37)*2.4,0,1);
  curl.material.color.copy(m.color).multiplyScalar(1.28);
  for(let i=0;i<64;i++){
   const h=i/63*len,u=h*1.58,dist=.65+.065*h;
   for(let j=0;j<2;j++){
    const k=(i*2+j)*3;
    verts[k]=146+s.chipX+(j-.5)*w+.09*h;
    verts[k+1]=-s.gap-.07-dist*(1-Math.cos(u))-.3*h;
    verts[k+2]=100+.04+.37*h+.5*Math.sin(u);
   }
  }
  ribbon.attributes.position.needsUpdate=true;ribbon.computeVertexNormals();
 };
}
