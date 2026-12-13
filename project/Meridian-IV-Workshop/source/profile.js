function plot(){
 const s=sim,c=$('#sectionPlot'),w=c.clientWidth;
 if(!w)return;
 const dpr=Math.min(3,devicePixelRatio||1);
 const marks=[[],[-6,6],[-14,-10,-6,6,10,14],[],[-3,3]][projectID]||[];
 const X=x=>(x+28)/56*(w-14)+7;
 const font='500 10.5px -apple-system,system-ui,sans-serif';
 const g=c.getContext('2d');g.font=font;
 const labels=marks.map(x=>({x,text:(x>0?'+':'−')+Math.abs(x)}));
 const rows=[];
 for(const l of labels){
  const half=g.measureText(l.text).width/2;
  let n=0;while(rows[n]>X(l.x)-half-3)n++;
  rows[n]=X(l.x)+half;l.row=n
 }
 const baseline=29,h=baseline+7+rows.length*13;
 const key=[w,h,dpr,s.x,s.volume,projectID].join('/');
 if(lastPlot===key)return;lastPlot=key;
 c.style.height=h+'px';c.width=Math.ceil(w*dpr);c.height=Math.ceil(h*dpr);
 g.scale(dpr,dpr);g.font=font;g.textAlign='center';g.textBaseline='middle';
 const mag=14/Math.max(.35,s.peak);
 function curve(d,color,width){
  g.beginPath();g.strokeStyle=color;g.lineWidth=width;
  for(let i=40;i<=1160;i++)g.lineTo(X(i*.05-30),7+d[i]*mag);
  g.stroke()
 }
 if(targetProfile)curve(targetProfile,'#bb8538',2.5);
 curve(s.mean,'#233c53',1.35);
 for(let i=-28;i<=28;i++){
  const mark=marks.includes(i);
  g.fillStyle=mark?'#896033':i%5?'#303b453d':'#30466288';
  g.fillRect(X(i)-.5,baseline-(mark?3:0),1,mark?8:i%5?2:4)
 }
 g.fillStyle='#9a4625';g.beginPath();g.moveTo(X(s.x)-4,0);g.lineTo(X(s.x)+4,0);g.lineTo(X(s.x),6);g.fill();
 g.fillRect(X(s.x)-.65,6,1.3,baseline-2);
 g.fillStyle='#663d1e';
 for(const l of labels)g.fillText(l.text,X(l.x),baseline+12+13*l.row)
}
