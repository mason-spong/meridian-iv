// Nominal hand-fed motion. Each pass has entry, a lock interval, a traverse and withdrawal.
// A stop for locking has zero spindle speed. The slide stays out during the hand return.
const CUT={pitch:2.5,withdraw:-1.2,angles:112};
const plan=/*PLAN*/;
const cut={i:0,t:0,mode:'tour',over:true,push:CUT.withdraw,stop:CUT.withdraw,loose:0,angle:0,turns:0,phase:'Finished'};
let stock;
const ramp=v=>clamp(v,0,1),heading=i=>i<3?'Pass '+(i+1):'Ring '+(1+Math.floor((i-3)/3))+' · '+(1+i%3)+'/3';
function duration(i){return i<3?37:6}
function pose(){
 const i=cut.i,seg=plan[i],t=cut.t,d=seg.depth,a=i<3,go=a?30:0,prior=plan[i-1];
 let z=CUT.withdraw,n=0,x=seg.start,s=0,phase='Return clear';
 if(cut.over){x=0;phase='Reel'}
 else if(cut.mode==='inspect'){x=cut.inspect;phase='Slide clear'}
 else{
  x=(prior?prior.end:0)+(seg.start-(prior?prior.end:0))*ramp(t/1.4);
  const from=Math.max(0,d-.1);
  z=CUT.withdraw+(from-CUT.withdraw)*ramp((t-1.5)/.8)+.1*ramp((t-2.3)*2);
  s=1.25*(i===0?ramp(t/.55):1);
  if(i===0&&t<.55)phase='Release lock';
  if(t>=1.5)phase='Approach';
  if(t>=2.3)phase='Set depth';
  if(t>=2.8)phase='Seat lock';
  s-=1.25*ramp((t-2.8)/.35);
  if(t>=3.2)phase='First turn';
  n=clamp((t-3.2)*2,0,a?63:3);
  if(a){
   x-=12*ramp((t-4.2)/30);
   if(t>=4.2)phase='Turn wax';
   if(t>=34.2)phase='Finish';
  }else if(t>=3.7)phase='Finish ring';
  const release=a?34.8:4.75;
  s+=1.25*ramp((t-release)/(a?.8:.35));
  if(t>=release)phase='Release lock';
  const back=a?35.7:5.15;
  if(t>=back){phase='Withdraw';z=d+(CUT.withdraw-d)*ramp((t-back)/(a?1.05:.8))}
 }
 Object.assign(cut,{push:z,stop:z,loose:s,turns:n,phase});
 wheelPhase=n*tau;state.feed=x;
}
function selectCut(i,mode='tour'){
 cut.i=i;cut.mode=mode;cut.t=0;cut.over=mode==='end';pose();syncOffset();request()
}
function playFromHere(){
 if(cut.over||cut.mode==='inspect')selectCut(0);
 else if(cut.t>=duration(cut.i))selectCut((cut.i+1)%plan.length,cut.mode);
}
function tickCut(dt){
 cut.t+=dt;
 if(cut.t>=duration(cut.i)){
  cut.t=duration(cut.i);
  if(cut.mode==='tour'&&cut.i<plan.length-1){cut.i++;cut.t=0}
  else running(false);
 }
 pose();syncOffset()
}
function setupCut(){
 const s=$('#passChoice');
 s.add(new Option('Finished reel','end'));s.add(new Option('Full sequence','tour'));
 plan.forEach((p,i)=>s.add(new Option(heading(i)+' · '+p.depth.toFixed(2)+' mm',String(i))));
 s.add(new Option('Free carriage · tool clear','inspect'));
 s.onchange=()=>{let k=s.value;running(false);
  if(k==='inspect')seekBand(0);
  else if(k==='tour'||k==='end')selectCut(0,k);
  else selectCut(+k,'one');s.blur()};
 $('#single').onclick=()=>{running(false);let i=cut.over||cut.mode==='inspect'?0:cut.t>=duration(cut.i)?(cut.i+1)%plan.length:cut.i;selectCut(i,'one');cut.t=duration(i);pose();syncOffset();request()};
 selectCut(0,'end')
}
function syncCut(){
 const {i,over,mode}=cut,free=mode==='inspect';
 $('#passChoice').value=over?'end':mode==='one'?String(i):mode;
 $('#passText').textContent=over?'Finished':free?'Inspect':mode==='tour'?'Tour '+(i+1)+'/15':heading(i);
 $('#phase').textContent=over?'Play reel':cut.phase;
 $('#phase').dataset.cutting=String(cut.phase==='Turn wax'||cut.phase==='First turn');
 $('#stage').hidden=over||!!inspection||state.expanded||!$('#index').hidden;
 $('#bandLabel').textContent=free?'Tool withdrawn':heading(i)+'   ·   '+cut.push.toFixed(2)+' mm radial';
 $('#volume').textContent=free?'':'   ·   '+cut.turns.toFixed(1)+' rev';
}
function seekBand(x){
 running(false);cut.inspect=clamp(x,-28,28);selectCut(0,'inspect');
}
function radiusCut(dx,depth){
 const q=Math.abs(dx)-.53;
 return q<=0?Math.max(0,depth):q>=.22?0:Math.max(0,depth-.22+Math.sqrt(.0484-q*q))
}
function makeStock(mesh){
  // Retain the original center impressions and drive rib sockets. Only the
  // outer mantle is replaced. Its end rings land on the original end faces.
  const old=mesh.geometry, vertices=old.attributes.position,index=old.index;
  const caps=[];
  for(let j=0;j<index.count;j+=3){
    const tri=[index.getX(j),index.getX(j+1),index.getX(j+2)];
    const radius=k=>Math.hypot(vertices.getY(k),vertices.getZ(k)-100);
    if(tri.some(k=>radius(k)<12.99) && tri.every(k=>{
      const x=vertices.getX(k);
      return x<110.001||x>185.999||(x>=181.999&&radius(k)<5);
    }))caps.push(...tri);
  }
  const capGeo=new T.BufferGeometry();
  capGeo.setAttribute('position',vertices);capGeo.setAttribute('normal',old.attributes.normal);
  capGeo.setIndex(caps);
  const ends=new T.Mesh(capGeo,mesh.material);
  ends.castShadow=ends.receiveShadow=true;
  mesh.add(ends);
  const g=mesh.geometry=new T.BufferGeometry();
  g.boundingBox=old.boundingBox.clone();g.boundingSphere=old.boundingSphere.clone();
  mesh.material=mesh.material.clone();mesh.material.vertexColors=true;
  const A=CUT.angles,step=tau/A;
  let capacity=0,prev,rows,wear,attr,lastKey='',lastTurn=-1;
  function reserve(N){
    if(capacity>=N)return;
    capacity=Math.max(1024,N+128);
    const ix=new Uint32Array((capacity-1)*A*6);
    for(let j=0,k=0;j<capacity-1;j++)for(let l=0;l<A;l++){
      const b=j*A+l,c=j*A+(l+1)%A;
      ix[k++]=b;ix[k++]=c;ix[k++]=b+A;
      ix[k++]=c;ix[k++]=c+A;ix[k++]=b+A;
    }
    g.setIndex(new T.BufferAttribute(ix,1));
    for(const name of ['position','normal','color'])
      g.setAttribute(name,new T.BufferAttribute(new Float32Array(3*capacity*A),3).setUsage(T.DynamicDrawUsage));
    attr=g.attributes;
  }
  const x=[];
  for(let j=-1600;j<=1600;j++){
   if(Math.abs(j)<615||j%100===0)x.push(j*.025)
  }
  reserve(x.length);
  const M=x.length;
  g.setDrawRange(0,(M-1)*A*6);
  wear=new Float32Array(M*A);
  const pos=attr.position.array,norm=attr.normal.array,color=attr.color.array;
  const prior=[],cs=[],sn=[];
  for(let l=0;l<A;l++){cs.push(Math.cos(l*step));sn.push(Math.sin(l*step))}
  let last='';
  for(let i=0;i<=plan.length;i++){
   const row=new Float32Array(M);
   for(let j=0;j<M;j++){
    for(const a of plan.slice(0,i))
     row[j]=Math.max(row[j],radiusCut(Math.max(a.end-x[j],x[j]-a.start,0),a.depth));
   }
   prior.push(row)
  }
  function update(){
   const i=cut.over||cut.mode==='inspect'?15:cut.i,n=cut.turns,key=i+'/'+n;
   if(key===last)return;
   const newPass=last.split('/')[0]!==String(i)||!last;
   last=key;
   let lo=M,hi=-1;
   for(let j=0;j<M;j++){
    if(!newPass&&(i===15||x[j]>plan[i].start+.8||x[j]<plan[i].end-.8))continue;
    lo=Math.min(lo,j);hi=Math.max(hi,j);
    const before=prior[i][j];
    for(let l=0;l<A;l++){
     const b=j*A+l,k=b*3;
     let d=before;
     if(i<15&&n>0){
      const f=n+l/A-.5,at=n-(f-Math.floor(f));
      // Last angular encounter of the sector and the first complete
      // revolution at entry. Feed 0.20 mm per turn after two entry turns.
      if(at>=0){
       const a=plan[i],reach=clamp(.2*(at-2),0,a.start-a.end);
       const distance=Math.max(x[j]-a.start,a.start-reach-x[j],0);
       d=Math.max(before,radiusCut(distance,a.depth))
      }
     }
     wear[b]=d;
     pos[k]=146+x[j];pos[k+1]=cs[l]*(13-d);pos[k+2]=100+sn[l]*(13-d);
     const grain=.017*Math.sin(3*l*step+x[j]*.25)+.01*Math.cos(l*step*7-x[j]*.71);
     const shine=(d>0?.085+.024*Math.cos(x[j]*tau/.2-l*step):0)+grain;
     const hot=d>before+.0001?.16:0;
     color[k]=1+shine*.6+hot;color[k+1]=1+shine+hot;color[k+2]=1+shine+hot;
    }
   }
   if(hi<0)return;
   lo=Math.max(0,lo-1);hi=Math.min(M-1,hi+1);
   for(let r=lo;r<=hi;r++){
    const a=Math.max(0,r-1),b=Math.min(M-1,r+1),dx=x[b]-x[a];
    for(let l=0;l<A;l++){
     const h=r*A+l,k=3*h;
     const dxSlope=(wear[b*A+l]-wear[a*A+l])/dx;
     const da=(wear[r*A+(l+1)%A]-wear[r*A+(l+A-1)%A])/(2*step*(13-wear[h]));
     const inv=1/Math.sqrt(1+dxSlope*dxSlope+da*da);
     norm[k]=dxSlope*inv;norm[k+1]=(cs[l]-da*sn[l])*inv;norm[k+2]=(sn[l]+da*cs[l])*inv;
    }
   }
   for(const a of Object.values(attr)){a.clearUpdateRanges();a.addUpdateRange(3*A*lo,(hi-lo+1)*A*3);a.needsUpdate=true}
  }
  return {update};
}
