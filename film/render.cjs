// Frame numbers are global edit time at 24 fps. Historical in-points are
// specified below, so that a quick proof can skip exposures, never physics.
const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'), {pathToFileURL}=require('node:url');
process.chdir(__dirname);
const width=Number(process.argv[2]||640),full=process.argv.includes('--full');
if(!Number.isInteger(width)||width<320||width>3840||width%32)throw Error('width must be a multiple of 32 between 320 and 3840');
const select=new Set([0,30,44,45,80,119,120,158,209,210,242,275,302,315,347,366,375,414,451,479,480,555,821,965,1021,1139,1247,1428,1440,1580,1631]);
const read=name=>fs.readFileSync('camera/'+name+'.js','utf8');
const dest=full?'out/frames':'out/proof';
fs.mkdirSync(dest,{recursive:true});
const save=(i,jpeg)=>fs.writeFileSync(dest+'/'+String(i).padStart(5,'0')+'.jpg',Buffer.from(jpeg,'base64'));
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,
   args:['--disable-background-timer-throttling',...(process.platform==='darwin'?['--use-angle=metal']:[])]});
 const errors=[];
 let surface;
 try {
   for(const [name,first,end,map] of [
    ['opening',0,45,i=>i+6],['mount',45,120,i=>i],
    ['opening',120,210,i=>i<165?i+135:i+155],
    ['cut',210,480,i=>i],['assembly',480,1440,i=>i]
   ]){
    const page=await browser.newPage({viewport:{width:1920,height:1080}});
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve('out/Workshop.html')).href);
    await page.waitForSelector('#loading',{state:'hidden'});
    if(surface)await page.evaluate(x=>{window.cutSurface=x},surface);
    await page.evaluate('(()=>{\n'+read('lens')+'\n'+read(name)+'\n})()');
    const samples=width<1920?1:name==='assembly'?3:5;
    await page.evaluate(([w,n])=>window.prepare(w,n).then(()=>true),[width,samples]);
    for(let i=first;i<end;i++){
      if(!full&&!select.has(i))continue;
      const [data,info]=await page.evaluate(frame=>window.roll(frame),map(i));
      if(errors.length)throw Error(errors.join('\n'));
      save(i,data);
      if(!full||i%48===0)console.log(name,i);
      if(i===479){
        if(info.parted || info.d<.159 || info.d>.161)throw Error('Unexpected cut depth '+info.d);
        surface=await page.evaluate(()=>({surface:Array.from(sim.surface.slice(500*144,701*144)),
           mean:Array.from(sim.mean.slice(500,701)),turns:sim.turns,volume:sim.volume}));
      }
    }
    await page.close();
   }
   const card=await browser.newPage();
   await card.evaluate(s=>{window.director=s},process.env.DIRECTOR||'Designer');
   await card.evaluate(read('credits'));
   for(let i=1440;i<1632;i++)if(full||select.has(i))
      save(i,await card.evaluate(args=>window.frame(args),[3,i-1440,width]));
   console.log('Rendered',full?1632:select.size,'frames');
 } finally {await browser.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1});
