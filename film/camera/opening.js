window.roll=i=>{
 while(iteration<i)physics(++iteration);
 const t=i/24,macro=i<120;
 transform();updateBreak(sim,0);lensAt(shot(t));
 const base=wheelPhase,samples=N===1?1:macro?13:i>=300?13:3;
 for(let k=0;k<samples;k++){
  if(i>=300 && k){
   wheelPhase=base+(k%2?-1:1)*Math.ceil(k/2)/(samples-1)*.37*sim.rpm/60*tau/24;
   transform();lensAt(shot(t))
  }
  if(macro){
   // A finite pupil focused just above the rake. A ray displaced on
   // the entrance pupil is projected back through the focal plane.
   lensAt(shot(t));
   const z=present.children[0].material.uniforms.focal.value,m=camera.projectionMatrix.elements;
   const a=Math.ceil(k/2)*2.39996323,r=k?Math.sqrt(Math.ceil(k/2)*2/samples)*(k%2?1:-1)*2.4:0;
   const ax=r*Math.cos(a),ay=r*Math.sin(a);
   camera.translateX(ax);camera.translateY(ay);
   m[8]-=m[0]*ax/z;m[9]-=m[5]*ay/z;
   camera.updateMatrixWorld()
  }
  sampleFrame(k)
 }
 wheelPhase=base;
 ctx.drawImage(renderer.domElement,0,0);type(t);
 if(i>=6&&i<161){
   ctx.save();ctx.scale(W/1920,W/1920);
   ctx.globalAlpha=.96*smooth((i-6)/6)*smooth((161-i)/10);
   ctx.font='500 28px "Helvetica Neue", sans-serif';ctx.letterSpacing='.22px';
   ctx.fillStyle='#fffaf2';ctx.shadowBlur=7*W/1920;ctx.shadowColor='rgba(25,13,6,.7)';ctx.shadowOffsetY=W/1250;
   ctx.fillText('Rendered entirely in-browser.',76,1013);ctx.restore()
 }
 return [output.toDataURL('image/jpeg',.982).split(',')[1]]
}
