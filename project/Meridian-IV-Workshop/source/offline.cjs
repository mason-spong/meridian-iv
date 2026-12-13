const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict'),fs=require('fs');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
 try{
 const p=await browser.newPage({viewport:{width:1300,height:800},offline:true,acceptDownloads:true});
 const errors=[],remote=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-200))});
 p.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url())});
 const src=path.resolve(__dirname,'../Workshop.html'),solo=path.resolve('Meridian IV.html');
 fs.copyFileSync(src,solo);
 await p.goto(pathToFileURL(solo).href);
 await p.waitForSelector('#loading',{state:'hidden'});
 await p.click('#view');const [download]=await Promise.all([p.waitForEvent('download'),p.click('#save')]);
 const data=fs.readFileSync(await download.path());
 assert.equal(data.toString('ascii',1,4),'PNG');assert.equal(data.readUInt32BE(16),1300);assert(data.length>100000);
 await p.click('#tag-crank');await p.waitForFunction(()=>sim.turns>1);
 await p.click('#tag-crank');await p.click('#openParts');await p.click('#tabPrint');
 await p.waitForFunction(()=>trays.amount===1);
 assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
 console.log('passed · offline standalone viewer, camera PNG, turning and plates with zero remote requests')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
