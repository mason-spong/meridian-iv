const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true});
 try{
  const p=await b.newPage({viewport:{width:900,height:650}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'||m.text().includes('audio unavailable'))errors.push(m.text().slice(-280))});
  await p.goto('file://'+path.resolve(__dirname,'../Workshop.html'));
  const settled=()=>p.waitForFunction(()=>!drawQueued&&!flight&&!fxPose.busy);
  const delay=t=>p.waitForTimeout(t),click=id=>p.click('#'+id);
  await p.waitForSelector('#loading',{state:'hidden'});await settled();
  await p.mouse.click(20,250);await p.waitForFunction(()=>workshopSound.context?.state==='running');
  await p.evaluate(async()=>{
   const c=workshopSound.context;
   const code='class Recorder extends AudioWorkletProcessor {process([input]){if(input?.[0])this.port.postMessage(input);return true}} registerProcessor("rec",Recorder)';
   await c.audioWorklet.addModule('data:text/javascript;base64,'+btoa(code));
   const tap=new AudioWorkletNode(c,'rec');
   window.audioTake=[];window.audioEvents=[];window.mark=label=>audioEvents.push([label,audioTake.length*128]);
   tap.port.onmessage=e=>audioTake.push(e.data);
   workshopSound.output.connect(tap).connect(c.destination);
  });
  const mark=async name=>{await p.evaluate(n=>mark(n),name);console.log(name)};
  // Optional stress test. Keep this out of the short listening sample.
  if(process.argv.includes('--steady')){
   await click('tag-crank');await delay(9000);
   const report=await p.evaluate(()=>{
    const sr=workshopSound.context.sampleRate;
    const a=new Float32Array(audioTake.length*128);
    audioTake.forEach((block,k)=>a.set(block[0],128*k));
    // Check for a repeated waveform, allowing the natural once-per-turn pulse.
    // Subsample each window to keep the lag search small.
    let repeat=0,lag=0;
    for(let d=Math.floor(3*sr);d<=Math.ceil(5*sr);d+=Math.max(1,Math.floor(sr/6000))){
     let xy=0,xx=0,yy=0;
     for(let i=sr;i<3*sr;i+=83){
      const x=a[i],y=a[i+d];
      xy+=x*y;xx+=x*x;yy+=y*y
     }
     const r=xy/Math.sqrt(xx*yy);
     if(r>repeat){repeat=r;lag=d/sr}
    }
    return {repeat,lag,seconds:a.length/sr,turns:sim.turns}
   });
   console.log('Steady crank',report);
   assert(report.seconds>8&&report.turns>5&&report.repeat>0&&report.repeat<.5);
   const peak=()=>p.evaluate(()=>Math.max(...audioTake.slice(-60).map(b=>Math.max(...b[0].map(Math.abs)))));
   for(const rate of [3,6,1]){
    await click('clockRate');await delay(1100);
    assert.equal(await p.evaluate(()=>clockRate),rate);assert(await peak()>.0005)
   }
   await click('soundToggle');await delay(1900);assert.equal(await peak(),0);
   await click('soundToggle');await delay(600);assert(await peak()>.0005);
   await click('tag-crank');await delay(700);assert.equal(await peak(),0);
   assert.deepEqual(errors,[]);console.log('PASS · steady turn, rates, mute, resume and stop');
   return
  }
  await delay(180);await mark('quiet');await delay(380);
  await mark('feed');await p.evaluate(()=>act(()=>sim.indexBy('feed',180)));await delay(1000);
  await mark('depth');await p.evaluate(()=>act(()=>sim.indexBy('depth',14.4)));await delay(850);
  await mark('spin');await click('tag-crank');await delay(1500);
  await mark('cut');await p.evaluate(()=>act(()=>sim.indexBy('depth',14.4)));await delay(1950);
  console.log('cut volume',await p.evaluate(()=>[sim.volume,sim.message,sim.spinning]));
  await click('tag-crank');await delay(440);
  await mark('explode');await click('openParts');await settled();
  await mark('still');await delay(650);
  await mark('return');await click('openParts');await settled();
  await mark('mute');await click('soundToggle');await delay(600);
  await mark('silenced');await click('openParts');await delay(900);
  const {data,sr,events}=await p.evaluate(()=>{
   const a=new Int16Array(audioTake.length*256);
   audioTake.forEach((t,k)=>{for(let i=0;i<128;i++)for(let j=0;j<2;j++)a[256*k+i*2+j]=Math.round(lim(t[j]?.[i]??t[0][i],-1,1)*32767)});
   let raw='',bytes=new Uint8Array(a.buffer);
   for(let j=0;j<bytes.length;j+=16384)raw+=String.fromCharCode(...bytes.subarray(j,j+16384));
   return {data:btoa(raw),sr:workshopSound.context.sampleRate,events:audioEvents}
  });
  const pcm=Buffer.from(data,'base64'),header=Buffer.alloc(44);
  header.write('RIFF');header.writeUInt32LE(pcm.length+36,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);
  header.writeUInt16LE(1,20);header.writeUInt16LE(2,22);header.writeUInt32LE(sr,24);header.writeUInt32LE(sr*4,28);header.writeUInt16LE(4,32);header.writeUInt16LE(16,34);
  header.write('data',36);header.writeUInt32LE(pcm.length,40);
  fs.writeFileSync('MeridianListening.wav',Buffer.concat([header,pcm]));
  const summary={};
  for(const [i,[name,start]] of events.entries()){
   let end=events[i+1]?.[1]??pcm.length/4,peak=0,power=0;
   for(let k=start*4;k<end*4;k+=2){const val=pcm.readInt16LE(k)/32768;peak=Math.max(peak,Math.abs(val));power+=val*val}
   const rms=Math.sqrt(power/(end-start)/2);
   console.log(name,(start/sr).toFixed(2),[peak,rms].map(x=>(20*Math.log10(x)).toFixed(1)).join(' / '),'dBFS');
   summary[name]=peak
  }
  assert.deepEqual(errors,[]);assert(Object.values(summary).every(x=>x<.95));
  for(const n of ['quiet','silenced'])assert(summary[n]<.0001,n);
  for(const n of ['spin','cut','explode','return','feed','depth'])assert(summary[n]>.0005,n);
  console.log('PASS · stereo workshop recording, idle, mute, cut and both assembly directions')
 }finally{await b.close()}
})()
