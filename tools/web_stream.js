// Independent offsets let concurrent fetches fill the final buffer in place.
// Progress and decompression still operate on one logical section.
async function downloadSection(id){
 const [parts,len]=sourceFiles[id], data=new Uint8Array(len);
 await Promise.all(parts.map(async ([url,start,size])=>{
  const body=(await binary(url)).body.getReader();
  const target=data.subarray(start,start+size);
  let at=0;
  for(;;){
   const {value,done}=await body.read();
   if(done)break;
   target.set(value,at);at+=value.length;account(value.length)
  }
  if(at!==size)throw Error('Incomplete '+id)
 }));
 return data
}
