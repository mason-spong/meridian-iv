
const startupSizes=/*SIZES*/,incoming=new Map(),pendingLayers=new Map();
function resource(id){
 return new Promise((resolve,reject)=>incoming.set(id,{resolve,reject,offset:0}))
}
function acceptBlock(id,text){
 const s=incoming.get(id);
 if(!s)return;
 try{
  const data=s.data||(s.data=new Uint8Array(startupSizes[id]));
  const length=data.setFromBase64?data.subarray(s.offset).setFromBase64(text).written:(()=>{
   const block=openingBytes(text);data.set(block,s.offset);return block.length
  })();
  s.offset+=length;account(length);
  if(s.offset===data.length){incoming.delete(id);s.resolve(data)}
 }catch(e){incoming.delete(id);s.reject(e)}
 finally{document.currentScript.remove()}
}
function availableLayer(i){
 const resolve=pendingLayers.get(i);
 if(resolve){pendingLayers.delete(i);resolve()}
}
async function layerSource(i){
 if(document.readyState==='loading'&&!document.getElementById('layers-'+i))
  await new Promise(resolve=>pendingLayers.set(i,resolve));
 const tag=document.getElementById('layers-'+i);
 if(!tag)throw Error('Missing print layer data');
 const bytes=openingBytes(tag.textContent);tag.remove();return bytes
}
document.addEventListener('DOMContentLoaded',()=>{
 for(const s of incoming.values())s.reject(Error('Incomplete workshop file'));
 for(const i of pendingLayers.keys())availableLayer(i)
},{once:true});
