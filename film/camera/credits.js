(()=>{
 const canvas=document.createElement('canvas');
 const ctx=canvas.getContext('2d',{alpha:false});
 const ink='#152c44',gold='#9d5c20',paper='#fcf9f2';
  function mark(x,y,z){
  ctx.save();ctx.translate(x,y);ctx.scale(z,z);ctx.font='500 148px Georgia';ctx.letterSpacing='-9px';ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.fillStyle=ink;
  let w=ctx.measureText('Meridian').width;ctx.fillText('Meridian',-w/2-52,45);
  ctx.font='italic 52px Georgia';ctx.letterSpacing='-2px';ctx.fillStyle=gold;ctx.fillText('№ 04',w/2-29,-19);
  ctx.restore()
 }

 const ease=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x));
 const roles=['Concept & direction','Mechanical design & CAD','Wax simulation','Renderer & lighting','Web development','Cinematography','Original score','Sound design','Editing','One last tiny change'];
 const starts=[.56,1.27,1.56,1.83,2.08,2.31,2.52,2.71,2.88,5.12];
 function label(text,x,y,font,color,space=0,align='left'){
   ctx.textAlign=align;ctx.font=font;ctx.fillStyle=color;ctx.letterSpacing=space+'px';ctx.fillText(text,x,y)
 }
 window.frame=([style,f,w])=>{
  if(canvas.width!==w){canvas.width=w;canvas.height=w*9/16}
  ctx.setTransform(w/1920,0,0,w/1920,0,0);
  ctx.globalAlpha=1;ctx.fillStyle=paper;ctx.fillRect(0,0,1920,1080);
  let t=f/24;
  ctx.globalAlpha=1-ease((t-.05)/.55);if(ctx.globalAlpha>0)mark(960,540,1);
  const short=style===2;
  const x=1014;
  for(let i=0;i<roles.length;i++){
    let personal=i===0||i===9,last=i===9;
    const a=ease((t-starts[i])/(personal?.51:.395));
    if(!a)continue;
    ctx.globalAlpha=a;
    const y= (i===0?152:last?969:201+i*79)+7*(1-a);
    let title=roles[i];
    let name=personal?window.director || 'Designer':'GPT-6.3 Astra';
    if(style===1||short){
     label(title,x-28,y-2,last?'italic 44px Georgia':'400 43px Helvetica Neue, sans-serif',personal?gold:ink,-.95,'right');
     label(name,x+28,y,'500 56px Georgia',ink,-2.3)
    }else{
     label(title,x-30,y,'italic 46px Georgia',gold,-1.2,'right');
     label(name,x+30,y,'500 54px Georgia',ink,-1.95)
    }
  }
  return canvas.toDataURL('image/jpeg',.982).split(',')[1]
 }
})()
