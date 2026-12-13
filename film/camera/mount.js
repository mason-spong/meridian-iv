function mountView(frame){
 const stock=atlas.items.get(99).meshes[0];
 const move=(a,b)=>smooth((frame-a)/(b-a));
 // Ø26 x 80 with its drive impressions facing the camera. Lower the whole
 // blank through the 82 mm gap before sliding it over the drive ribs.
 const slide=5*(1-move(89,99)),back=10*(1-move(99,114)),lock=1.2*(1-move(114,119));
 const height=90*(1-move(74,89));
 for(const n of [21,22,23]){
  const dx=n===23?back+lock:back;
  for(const m of atlas.items.get(n).meshes){
   if(n!==21)about(m,v(0,0,100),axisX,dx*tau/10);
   m.position.x+=dx;m.updateMatrix()
  }
 }
 stock.position.x+=slide;stock.position.z+=height;stock.updateMatrix();
 if(frame<75){
  const u=C((frame-45)/30),s=.3*u+.7*smooth(u);
  lensAt([151-36*(1-s),0,100+height,70+66*s,-1.44+1.084*s,.072+.114*s,.016,0,226]);
 }else{
  const u=C((frame-75)/45);
  lensAt([151-5*u,0,100+height-14*move(75,82)*(1-move(82,90))+2*move(76,86)*(1-u),136+91*(1-(1-u)**2),-.356+.63*u,.186-.105*Math.sin(u*Math.PI)+.085*u,.022,0,Math.max(226,(136+91*(1-(1-u)**2))*1.68)])
 }
 world.updateMatrixWorld(true)
}
function mountExposure(frame){
 const samples=N===1?1:9;
 for(let j=0;j<samples;j++){
  const shutter=j?(j%2?1:-1)*Math.ceil(j/2)*.38/(samples-1):0;
  transform();mountView(Math.max(frame<75?45:75,frame+shutter));sampleFrame(j);
 }
 ctx.drawImage(renderer.domElement,0,0);
 if(frame<75){
  ctx.save();ctx.scale(W/1920,W/1920);
  ctx.globalAlpha=.96*smooth((74-frame)/10);
  ctx.font='400 27px "Helvetica Neue", sans-serif';ctx.letterSpacing='.22px';
  ctx.fillStyle='#293544';
  ctx.fillText('Rendered entirely in-browser.',76,1013);ctx.restore()
 }
 return [output.toDataURL('image/jpeg',.982).split(',')[1],[frame]]
}
window.roll=frame=>{
 if(iteration<0){
  sim=new WaxBench(26,0,.2,0);advance(0);iteration=0;
 }
 return mountExposure(frame)
}
