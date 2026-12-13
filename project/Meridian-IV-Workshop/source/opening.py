"""One offline HTML file and an optional static host package with on-demand layers."""
from pathlib import Path
import base64, gzip, json, zipfile, hashlib
here=Path(__file__).resolve().parent
def file(name):return (here/name).read_text()
def b64(blob):return base64.b64encode(blob).decode('ascii')
def package(page,points,roads):
    page=page.replace('<button id="project"', '<button id="prototype" aria-haspopup="dialog">Unprinted prototype</button><button id="project"',1)
    page=page.replace('<div id="setupPage">',file('prototype.html')+'<div id="setupPage">',1)
    page=page.replace(" $('#learn').onclick=", " $('#prototype').onclick=()=>panel('prototypePage');\n $('#learn').onclick=",1)
    page=page.replace('<div id="helpPage">','<div id="helpPage"><p><b>Simulation only.</b> This lathe has never been printed, assembled or physically tested.</p>',1)
    # The title and close button share a fixed row. Only the active page scrolls.
    page=page.replace('<dialog id="benchPanel">', '<dialog id="benchPanel" aria-labelledby="panelTitle"><h2 id="panelTitle" tabindex="-1" autofocus></h2>',1)
    page=page.replace(' if(!d.open)d.showModal();d.scrollTop=0;', """ const body=document.getElementById(id);
 const title=d.querySelector('#panelTitle');
 title.textContent=body.querySelector('h2').textContent;
 if(!d.open)d.showModal();
 title.focus({preventScroll:true});body.scrollTop=0;""",1)
    assert 'title.textContent=body.querySelector' in page and 'id="panelTitle"' in page
    p=page.replace('<body class="practice">','<body class="practice opening">')
    p=p.replace('</style>',file('opening.css')+'</style>',1)
    p=p.replace('<div id="canvas"><div id="loading" role="status">Preparing model…</div></div>',file('opening.html')+'<div id="canvas"></div>')
    p=p.replace('<title>Meridian IV · The workshop</title>','''<title>Meridian № 04 · Interactive wax lathe</title>
<meta name="description" content="Cut a groove in wax, take the lathe apart and watch the parts print layer by layer. A simulation of an unprinted prototype.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='16' fill='%23182f46'/%3E%3Cpath fill='%23e3b762' d='M16 2l2 10 6-4-4 6 10 2-10 2 4 6-6-4-2 10-2-10-6 4 4-6-10-2 10-2-4-6 6 4z'/%3E%3C/svg%3E">''')
    p=p.replace('</main>','</main>\n<script>'+file('opening.js')+'</script>',1)
    a=p.index("const raw = '")
    b=p.index("';",a)
    geometry=base64.b64decode(p[a+len("const raw = '"):b])
    p=p[:a]+p[b+2:]
    a=p.index("async function inflate(encoded)")
    b=p.index("  let at=0;",a)
    start=p.index("await inflate('",a)+len("await inflate('")
    surfaces=base64.b64decode(p[start:p.index("'",start)],validate=True)
    assert len(surfaces)>0 and surfaces[:2]==geometry[:2]==bytes([31,139])
    p=p[:a]+"""function inflate(bytes){
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
"""+file('surfaces.js')+p[p.index('const surfaceGLSL=',b):]
    p=p.replace('async function loadGeometry(){\n  const data = await inflate(raw);','async function loadGeometry(payload){\n  const data = await inflate(payload);')
    a=p.index("  if(!$('#loading').hidden){")
    b=p.index("  if(state.running||animated",a)
    p=p[:a]+'  debut.reveal(renderer);\n'+p[b:]
    p=p[:p.index('Promise.all([loadGeometry(),loadSurfaces(),loadKit(),loadTrays()])')]
    assert '/*FOLIO*/' in p and "function loadGeometry(payload)" in p and "debut.reveal(renderer)" in p
    assets={'shape':geometry,'kit':gzip.compress(points,6,mtime=0),'finish':surfaces}
    print('Startup bytes',[(k,len(b)) for k,b in assets.items()])
    illustration=(here/'folio.webp').read_bytes()
    layers=[base64.b64decode(x) for x in roads]
    # Keep the static version deployable in a subdirectory with no build or server.
    web=here.parent.parent/'Meridian-IV-Web.zip'
    with zipfile.ZipFile(web,'w') as z:
        def asset(name,blob,ext='bin'):
            key=name+'-'+hashlib.sha256(blob).hexdigest()[:12]+'.'+ext
            info=zipfile.ZipInfo(key)
            info.external_attr=0o100644<<16
            z.writestr(info,blob,compress_type=zipfile.ZIP_DEFLATED if ext=='js' else zipfile.ZIP_STORED)
            return key
        art=asset('drawing',illustration,'webp')
        urls={k:[asset(k,b),len(b)] for k,b in assets.items()}
        jobs=[asset('layers-'+str(i),b) for i,b in enumerate(layers)]
        net=file('network.js').replace('/*ASSETS*/',json.dumps(urls)).replace('/*JOBS*/',json.dumps(jobs))
        # Serve a small paper shell before the renderer, even without HTTP compression.
        shell,code=p.split('<script>/*\nThe MIT License',1)
        vendor,app=code.split("</script>\n<script>'use strict';",1)
        start=file('start.js')
        prelude,launch=start.split('async function openWorkshop()',1)
        bundle='/*\nThe MIT License'+vendor+"\n;\n"+app+'\nasync function openWorkshop()'+launch
        js=asset('workshop',("'use strict';\n"+bundle).encode(),'js')
        shell=shell.replace('<!--RESOURCES-->',file('links.html'))
        index=shell.replace('/*FOLIO*/',json.dumps(art)).replace('<style>',f'<link rel="preload" as="image" fetchpriority="high" href="{art}"><style>',1)
        index+='<script>'+net+prelude+'\nrequestBench()</script>'
        index+=f'<script defer src="{js}" onerror="debut.fail(new Error(&quot;Workshop script unavailable&quot;))"></script></body></html>'
        info=zipfile.ZipInfo('index.html')
        info.external_attr=0o100644<<16
        z.writestr(info,index,compress_type=zipfile.ZIP_DEFLATED)
    # Stream the startup sections as the HTML parser reaches them. The script
    # blocks after the bench contain only layers, which stay compressed.
    p=p.replace('/*FOLIO*/',json.dumps('data:image/webp;base64,'+b64(illustration)))
    sizes={k:len(b) for k,b in assets.items()}
    html=[p,file('embedded.js').replace('/*SIZES*/',json.dumps(sizes)),file('start.js'),'</script>']
    for key,blob in assets.items():
        for off in range(0,len(blob),384*1024):
            html.append('<script>acceptBlock("'+key+'","'+b64(blob[off:off+384*1024])+'")</script>\n')
    print('Bench stream ends at',sum(map(len,html)))
    for i,blob in enumerate(layers):
        html.append(f'<script type="application/octet-stream" id="layers-{i}">'+b64(blob)+f'</script><script>availableLayer({i})</script>\n')
    return ''.join(html)+'</body></html>\n'
