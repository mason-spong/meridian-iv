const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});try{
const p=await b.newPage({viewport:{width:1120,height:848}});await p.goto('file://'+path.resolve(__dirname,'../Guide.html'));
const links=await p.evaluate(()=>[...document.querySelectorAll('a,img')].map(t=>t.href||t.src));
for(const l of links)if(l.startsWith('file:'))assert(fs.existsSync(new URL(l)),l)
assert(await p.evaluate(()=>[...document.images].every(i=>i.naturalWidth>0)));
await p.screenshot({path:'guide.png'});
await p.locator('#desk').focus();await p.keyboard.press('End');assert.equal(await p.locator('#drop').textContent(),'146 mm');
await p.keyboard.press('Home');assert.equal(await p.locator('#drop').textContent(),'116 mm');
for(let width of [1152,768,390,320]){await p.setViewportSize({width,height:820});assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))}
console.log('Guide passed plus '+links.length+' links and images');
}finally{await b.close()}})()
