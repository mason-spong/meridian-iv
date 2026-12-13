
const sourceFiles=/*ASSETS*/,layerFiles=/*JOBS*/;
const startupSizes=Object.fromEntries(Object.entries(sourceFiles).map(([k,a])=>[k,a[1]]));
async function binary(path){
 const r=await fetch(path);
 if(!r.ok)throw Error(path+' could not be loaded');
 return r
}
async function downloadSection(id){
 const [url,len]=sourceFiles[id],response=await binary(url);
 const body=response.body.getReader(),data=new Uint8Array(len);
 let at=0;
 for(;;){
  const {value,done}=await body.read();
  if(done)break;
  data.set(value,at);at+=value.length;account(value.length)
 }
 if(at!==len)throw Error('Incomplete '+id);
 return data
}
async function layerSource(i){
 return new Uint8Array(await (await binary(layerFiles[i])).arrayBuffer())
}
// Start the three independent streams as soon as the small shell is parsed.
// The network can run while the JS bundle is still in flight. Drop references
// as soon as the viewer takes them.
const streams=new Map();
function requestBench(){
 for(const id of Object.keys(sourceFiles)){
  const task=downloadSection(id);
  streams.set(id,task);task.catch(debut.fail)
 }
}
function resource(id){
 const task=streams.get(id);streams.delete(id);return task
}
