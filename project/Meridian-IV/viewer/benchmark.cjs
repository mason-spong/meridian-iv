// Optional development check. Node + Playwright + a local Chromium browser.
// Run with node viewer/benchmark.cjs [path/to/Lathe.html].
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
  const url=pathToFileURL(resolve(process.argv[2]||'Lathe.html')).href;
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined});
  try{
    const page=await browser.newPage({viewport:{width:1300,height:820}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,500))});
    await page.addInitScript(()=>{
      function first(){
        if(!document.querySelector('#loading')?.hidden)return requestAnimationFrame(first);
        const gl=renderer.getContext(),pixel=new Uint8Array(4);
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        performance.mark('gpu-sync');
      }
      requestAnimationFrame(first);
    });
    for(let i=0;i<3;i++){
      if(i===0)await page.goto(url);else await page.reload();
      await page.waitForFunction(()=>performance.getEntriesByName('print-refined').length>0);
      const data=await page.evaluate(async()=>{
        const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
        const mark=name=>Math.round(performance.getEntriesByName(name)[0].startTime);
        const start=performance.now();
        for(let n=0;n<24;n++){
          state.az+=.013;request();
          await new Promise(requestAnimationFrame);
        }
        return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL',
          gpuSyncMs:mark('gpu-sync'),lastSampleSubmittedMs:mark('print-refined'),
          orbitMsPerFrame:+((performance.now()-start)/24).toFixed(2),
          parts:Object.keys(maps).length,bodies:pieces.length};
      });
      console.log(data);
      assert.equal(data.parts,54);assert.equal(data.bodies,110);
    }
    // A drag must never change the key direction as the lens resolves.
    await page.evaluate(()=>{
      const render=renderer.render.bind(renderer);
      window.shadowTrace=[];
      renderer.render=(s,c)=>{
        if(s===scene)window.shadowTrace.push([lamp.position.toArray(),renderer.shadowMap.autoUpdate]);
        return render(s,c);
      };
    });
    for(const [x,y] of [[575,380],[704,326],[612,422]]){
      await page.mouse.move(685,365);
      await page.mouse.down();
      await page.evaluate(()=>window.shadowTrace.length=0);
      await page.mouse.move(x,y);
      await page.mouse.up();
      await page.waitForFunction(()=>window.shadowTrace.length>=17 && fx.uniforms.weight.value<.059);
      const trace=await page.evaluate(()=>window.shadowTrace.slice(-17));
      assert.equal(new Set(trace.map(([pos])=>JSON.stringify(pos))).size,1);
      assert.deepEqual(trace.map(([,refresh])=>refresh),[true,...Array(16).fill(false)]);
    }
    console.log('Shadow stability passed at three angles.');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
