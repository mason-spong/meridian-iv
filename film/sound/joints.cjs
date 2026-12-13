/* Sample the same relative motions and bearing engagements as the viewer.
   Node only. The release is scaled by the editorial clock rather than an
   assumed cadence of taps. A mild stereo curve stands in for the listener. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=process.argv[2] || path.resolve(__dirname,'../../project/Meridian-IV-Workshop/source');
const take=JSON.parse(fs.readFileSync(path.join(__dirname,'clock.json'),'utf8'));
const xpart=n=> n>=100&&n<=119?n<110?24:268:n>=70&&n<=87?[20,62,230,272][(n%10)>>1]:
 (n>=10&&n<20)||n>=120&&n<130?25:n>=20&&n<=23||n===43||n===51||n===54||n===55?258:n===42?86:146;
const atlas={progress:0,open:true,items:new Map(),amount:1};
const lim=(x,a,b)=>Math.min(b,Math.max(a,x)),ease=x=>{x=lim(x,0,1);return x*x*(3-2*x)};
const installed=n=>n!==104&&n!==114&&n!==99,frameRate=150;
const context=vm.createContext({atlas,lim,ease,trays:{amount:0},fxPose:{table:25},installed,camera:{},v:()=>({}),tau:Math.PI*2});
for(const file of ['release.js','foley.js'])vm.runInContext(fs.readFileSync(path.join(source,file),'utf8'),context);
const pose=vm.runInContext('(n,t)=>clearForRelease(n,t,0,0,25,0,1.5625,0,true,0,.49,0)',context);
let poses=[];
context.inspectionPose=n=>poses[n];
const contacts=vm.runInContext('soundAssembly',context);
for(let n=1;n<=140;n++){
 atlas.items.set(n,{track:{x:0,y:0,z:0},box:{isEmpty:()=>false,getCenter:()=>({project:()=>({x:(xpart(n)+poses[n][0]-146)/191})})}});
}
function progress(time,keys){
 const i=keys.findIndex(pair=>pair[0]>=time);
 if(i<0)return keys.at(-1)[1];if(i===0)return keys[0][1];
 const [a,q]=keys[i-1],[b,r]=keys[i];
 const t=(time-a)/(b-a);return q+(r-q)*(take.ease?ease(t):t);
}
const result=[];
for(const keys of take.assembly){
 for(let i=Math.round(keys[0][0]*frameRate)-1;i<=Math.round(keys.at(-1)[0]*frameRate)+1;i++){
  let t=i/frameRate;
  atlas.progress=progress(t,keys);
  for(const [n,item] of atlas.items) {
   const p=poses[n]=pose(n,atlas.progress*100);
   [item.track.x,item.track.y,item.track.z]=p;
  }
  contacts(t*1000,(kind,power,rate,pan,size)=>result.push([t,kind,power,rate,pan,size]));
 }
}
console.log(JSON.stringify(result));
