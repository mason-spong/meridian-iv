// Unpack one face at a time. The 129 MB decompressed archive must never
// coexist with a second full copy in the final GPU layout.
async function loadSurfaces(payload){
 if(!hasPaths)return;
 const reader=new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 let chunk=new Uint8Array(0),at=0;
 async function fill(dst){
  let i=0;
  while(i<dst.length){
   if(at===chunk.length){
    const next=await reader.read();
    if(next.done)throw Error('Incomplete print surface');
    chunk=next.value;at=0
   }
   const n=Math.min(dst.length-i,chunk.length-at);
   dst.set(chunk.subarray(at,at+n),i);i+=n;at+=n
  }
 }
 function texture(bytes,w,h){
  const tex=new T.DataTexture(bytes,w,h);tex.needsUpdate=true;return tex
 }
 const all=Object.values(maps);
 const scratch=new Uint8Array(Math.max(...all.map(a=>a.w*a.h*4)));
 let since=performance.now();
 for(const a of all){
  const {w,h,layers,columns}=a,n=w*h;
  const pixels=new Uint8Array(n*8),profile=new Uint8Array(4*columns*layers);
  for(let side=0;side<2;side++){
   await fill(scratch.subarray(0,4*n));
   for(let j=0;j<h;j++){
    let b=4*(2*j+side)*w;
    for(let i=j*w;i<(j+1)*w;i++){
     pixels[b++]=scratch[i*2];
     pixels[b++]=scratch[i*2+1];
     pixels[b++]=scratch[2*n+i];
     pixels[b++]=scratch[3*n+i]
    }
   }
   if(performance.now()-since>20){
    if(globalThis.scheduler?.yield)await scheduler.yield();
    else await new Promise(resolve=>setTimeout(resolve,0));
    since=performance.now()
   }
  }
  await fill(profile);
  a.caps=texture(pixels,2*w,h);
  a.profile=texture(profile,columns,layers)
 }
 if(at!==chunk.length||!(await reader.read()).done)throw Error('Surface map length mismatch')
}
