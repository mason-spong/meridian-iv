// Browser integration test for a local Caddy origin and a separate Pages emulator.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const origin = 'http://127.0.0.1:18962/projects/meridian/';
const cdn = 'http://127.0.0.1:18963/meridian/';

async function visit(context, width, height, warm) {
  const p = await context.newPage();
  await p.setViewportSize({width, height});
  const errors = [], assets = [], hits = new Set();
  const session = await context.newCDPSession(p);
  await session.send('Network.enable');
  session.on('Network.requestServedFromCache', e => hits.add(e.requestId));
  session.on('Network.responseReceived', ({requestId, response:r}) => {
    if (r.url.startsWith(cdn)) assets.push({id:requestId, url:r.url, disk:r.fromDiskCache});
  });
  p.on('pageerror', e => errors.push(e.message));
  p.on('request', req => {
    const u = req.url();
    if (/^https?:/.test(u) && !u.startsWith(cdn) && !u.startsWith(origin)) errors.push(u);
    if (u.startsWith(origin) && !['', 'index.html','Guide.html'].includes(u.slice(origin.length))) errors.push(u);
  });
  const response = await p.goto(origin);
  assert.equal(response.headers()['cache-control'], 'no-cache');
  await p.waitForFunction(() => document.querySelector('#loading').hidden || document.querySelector('#loading').classList.contains('failed'));
  assert.deepEqual(errors, []);
  await p.waitForSelector('#loading', {state:'hidden', timeout:5000});
  const hitsCount = assets.filter(a => a.disk || hits.has(a.id)).length;
  console.log(width, 'startup', assets.length, 'cache hits', hitsCount);
  assert.equal(assets.length, 6);
  assert(!assets.some(a => a.url.includes('/layers-')));
  if (warm) assert.equal(hitsCount, assets.length);
  await p.click('#prototype');
  const menu = p.locator('#workLinks a');
  assert.match(await p.innerText('#prototypePage'), /never been 3D printed/);
  const [film, ...links] = await menu.evaluateAll(items => items.map(item => item.href));
  assert.equal(film, 'https://www.youtube.com/watch?v=0kmZ85pZ2b0');
  assert.equal(await menu.first().getAttribute('target'), '_blank');
  assert.match(await menu.first().getAttribute('rel'), /\bnoopener\b/);
  await menu.first().click({trial:true, timeout:4000});
  assert.equal(links.length, 6);
  assert.equal(links[0], origin+'Guide.html');
  assert(links[1].endsWith('/conversations/Transcript.md'));
  assert(links.slice(1).every(u => u.startsWith('https://github.com/')));
  for (const [i, suffix] of ['Prints.zip','/tree/','Demo.zip','Workshop.zip'].entries())
    assert(links[i+2].includes(suffix));
  await menu.last().scrollIntoViewIfNeeded();
  await menu.last().click({trial:true, timeout:4000});
  assert(await p.locator('#workLinks').evaluate(el => el.scrollWidth <= el.clientWidth));
  await p.click('#closePanel');
  if (!warm && width > 700) {
    await p.click('#tag-crank');
    await p.waitForFunction(() => sim.turns > .1);
    await p.click('#tag-crank');
    await p.click('#openParts');
    await p.click('#tabPrint');
    await p.waitForFunction(() => trays.amount === 1);
    await p.selectOption('#traySelect','0');
    await p.click('#layerBack');
    await p.waitForFunction(() => jobs[0].trace && jobs[0].beads?.mesh.visible);
    assert(assets.some(a => a.url.includes('/layers-0-')));
  }
  if (!warm) {
    for (const url of links.slice(0,1)) {
      await p.goto(url);
      assert.equal(await p.locator('a[href$=".3mf"],a[href$=".zip"],a[href$=".glb"]').evaluateAll(
        list => list.filter(a => !a.href.startsWith('https://github.com/')).length), 0);
      await p.evaluate(async () => {
        await Promise.all([...document.images].map(img => {img.loading='eager'; return img.decode()}));
      });
    }
  }
  assert.deepEqual(errors, []);
  await p.close();
}

(async () => {
  const doc = await fetch(origin);
  assert.equal((await fetch(origin,{headers:{'if-none-match':doc.headers.get('etag')}})).status,304);
  const urls = new Set();
  for (const page of ['', 'Guide.html']) {
    const text = await (await fetch(origin+page)).text();
    for (const match of text.matchAll(/"(http:\/\/127\.0\.0\.1:18963\/meridian\/[^"]+)"/g)) urls.add(match[1]);
  }
  for (const url of urls) {
    const res = await fetch(url);
    assert.equal(res.status,200);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    assert.match(res.headers.get('cache-control'), /max-age=31536000, immutable/);
    const hash = crypto.createHash('sha256').update(Buffer.from(await res.arrayBuffer())).digest('hex');
    assert(url.includes('-'+hash.slice(0,12)+'.'), url);
  }
  console.log(urls.size,'CDN objects verified, HTML returned 304');
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || undefined});
  try {
    const context = await browser.newContext();
    await visit(context,1280,800,false);
    await visit(context,1280,800,true);
    await visit(await browser.newContext({isMobile:true, hasTouch:true}),320,568,false);
  } finally {await browser.close()}
})().catch(e => {console.error(e);process.exitCode=1});
