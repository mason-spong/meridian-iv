
// Begin decompression independently as each resource arrives. Geometry
// and finish retain their original precision. The bench never needs layers.
let receivedBytes=0;
const allBytes=Object.values(startupSizes).reduce((a,b)=>a+b,0);
function account(count){
 receivedBytes+=count;
 debut.progress(3+Math.floor(81*receivedBytes/allBytes))
}
function openingBytes(text){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text);
 const a=atob(text),b=new Uint8Array(a.length);
 for(let i=0;i<a.length;i++)b[i]=a.charCodeAt(i);
 return b
}
async function openWorkshop(){
 if(typeof DecompressionStream==='undefined')throw Error('Missing DecompressionStream');
 debut.progress(3);
 const [geo]=await Promise.all([
  resource('shape').then(loadGeometry),resource('kit').then(loadKit),
  resource('finish').then(loadSurfaces),loadTrays()
 ]);
 performance.mark('bench-unpacked');debut.progress(89);
 setup(geo);
 debut.frame();debut.progress(93)
}
openWorkshop().catch(debut.fail);
