// Virtual inspection. Opposing radial samples, not a contact model of caliper jaws.
function measureWax(s,x){
 const j=Math.round((x+30)/BENCH.dx),n=BENCH.angles,offset=j*n;
 let min=Infinity,max=-Infinity,count=0,low=Infinity,high=0;
 for(let a=0;a<n;a++){
  const d=s.surface[offset+a],opposite=s.surface[offset+(a+n/2)%n];
  low=Math.min(low,d);high=Math.max(high,d);
  const diameter=2*s.R-d-opposite;min=Math.min(min,diameter);max=Math.max(max,diameter);
  if(d>.0001)count++;
 }
 return {min,max,low,high,fraction:count/n,j};
}
function showGauge(){
 if(sim.spinning||sim.jog!==null||sim.feed||sim.d>=0){
  act(()=>sim.reject('Stop and withdraw before measuring the wax.'));return;
 }
 $('#probeX').value=Math.round(sim.x*20)/20;
 panel('gaugePage');drawGauge();
}
function drawGauge(){
 const s=sim,x=Number($('#probeX').value),{j,min,max,low,high,fraction}=measureWax(s,x);
 const cv=$('#meterPlot'),w=cv.clientWidth,h=240,dpr=2;
 cv.width=w*dpr;cv.height=h*dpr;
 const c=cv.getContext('2d');c.scale(dpr,dpr);
 const X=q=>12+(w-24)*(q+30)/60,Y=23,gain=38/Math.max(.35,sim.peak);
 const navy='#162d43',pale='#e3daca',copper='#99502e';
 const line=(color,width=1)=>{c.strokeStyle=color;c.lineWidth=width;c.stroke()};
 function txt(v,x,y,align='center',color=navy){c.fillStyle=color;c.font='11px -apple-system,sans-serif';c.textAlign=align;c.fillText(v,x,y)}
 c.beginPath();c.moveTo(X(-30),Y+45);c.lineTo(X(-30),Y);
 for(let i=0;i<BENCH.n;i++)c.lineTo(X(i*BENCH.dx-30),Y+gain*s.mean[i]);
 c.lineTo(X(30),Y+45);c.closePath();c.fillStyle=s.wax.hex;c.globalAlpha=.33;c.fill();c.globalAlpha=1;line(navy);
 if(targetProfile){
  c.beginPath();for(let i=0;i<BENCH.n;i++)c.lineTo(X(i*BENCH.dx-30),Y+gain*targetProfile[i]);
  c.setLineDash([3,3]);line('#956123');c.setLineDash([]);
 }
 c.beginPath();c.moveTo(X(x),Y-8);c.lineTo(X(x),Y+49);line(copper,1.7);
 txt('−30',X(-30),84);txt('0',X(0),84);txt('+30',X(30),84);
 txt('Mean profile',12,11,'left');txt('Depth enlarged',w-12,11,'right');
 const n=BENCH.angles,cx=w*.245,cy=164,R=Math.min(w*.188,62);
 c.beginPath();c.arc(cx,cy,R,0,tau);line(pale,1.5);
 c.beginPath();
 for(let i=0;i<n;i++){
  const d=s.surface[j*n+i],r=R*(1-.62*d/Math.max(.2,s.peak));
  c.lineTo(cx+r*Math.cos(i*tau/n),cy-r*Math.sin(i*tau/n));
 }
 c.closePath();c.fillStyle=s.wax.hex;c.globalAlpha=.36;c.fill();c.globalAlpha=1;line(navy,1.3);
 for(let i=0;i<n;i++){
  if(s.surface[j*n+i]<.0001)continue;
  c.beginPath();c.arc(cx,cy,R,-(i+1)*tau/n,-i*tau/n);line(copper,3);
 }
 c.beginPath();c.moveTo(cx-4,cy);c.lineTo(cx+4,cy);c.moveTo(cx,cy-4);c.lineTo(cx,cy+4);line(navy);
 const left=w*.50;
 txt('Circumference cut',left,119,'left');
 c.font='26px Georgia';c.fillText((100*fraction).toFixed(1)+'%',left,148);
 txt('Radial cut in mm',left,178,'left');
 txt(fmt(low)+' – '+fmt(high),left,196,'left',copper);
 if(targetProfile)txt('Target   '+fmt(targetProfile[j])+' mm',left,217,'left');
 textAt('#readStation',fmt(x)+' mm');textAt('#lowDia',min.toFixed(3));textAt('#highDia',max.toFixed(3));
 $('#probeX').style.setProperty('--position',((x+28)/.56)+'%');
 textAt('#meterNote',fraction===0?'This station is untouched.':fraction<1?'Part of this section is still uncut. The bronze arc shows where the edge passed.':high-low>.005?'The edge passed all the way around, but the depth still varies.':'The tool reached the same depth all the way around this section.');
}
function setupGauge(){
 $('#progress').onclick=showGauge;$('#probeX').oninput=drawGauge;
 $('#meterPlot').onclick=e=>{
  const b=e.currentTarget.getBoundingClientRect();
  if(e.clientY-b.top>95)return;
  $('#probeX').value=lim(Math.round(((e.clientX-b.left-12)/(b.width-24)*60-30)*20)/20,-28,28);
  drawGauge()
 };
 window.addEventListener('resize',()=>{if($('#benchPanel').open&&!$('#gaugePage').hidden)drawGauge()});
}
