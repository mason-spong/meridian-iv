"""Produce a review release offline, using only this checkout and installed dependencies."""
from pathlib import Path
import hashlib, html, json, os, re, shutil, subprocess, sys, tempfile, zipfile

root=Path(__file__).resolve().parents[1]
base='Meridian-IV'
work=base+'-Workshop'
out=root/'dist'
def digest(b):return hashlib.sha256(b).hexdigest()
def require(test,why):
    if not test:raise RuntimeError(why)

def archive(file,files):
    with zipfile.ZipFile(file,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for name,src in sorted(files.items()):
            require('..' not in name.split('/') and not name.startswith('/'),name)
            info=zipfile.ZipInfo(name)
            info.external_attr=0o100644<<16
            z.writestr(info,src.read_bytes() if isinstance(src,Path) else src,
                       compress_type=zipfile.ZIP_DEFLATED,compresslevel=6)
    with zipfile.ZipFile(file) as z:require(z.testzip() is None,'bad zip')

def render_notes():
    blocks=[]
    for p in sorted((root/'conversations').glob('0*.md')):
        for par in p.read_text().strip().split('\n\n'):
            elem='h2' if par.startswith('# ') else 'blockquote' if par.startswith('> ') else 'p'
            body=html.escape(par[2:] if elem!='p' else par)
            blocks.append(f'<{elem}>{body}</{elem}>')
    require(len(blocks)>10,'missing making-of chapters')
    return (root/'docs/folio.html').read_text().replace('<!--STORY-->','\n'.join(blocks))

def notices():
    return {'LICENSE':root/'LICENSE','THIRD-PARTY.md':root/'THIRD-PARTY.md',
            'docs/RIGHTS.md':root/'docs/RIGHTS.md',
            **{'docs/notices/'+p.name:p for p in (root/'docs/notices').glob('*.txt')}}

def package_prints(w,output):
    jobs=json.loads((w/'reports/build-plan.json').read_text())
    require(len(jobs)==9,'expected nine jobs')
    jobs.append(dict(json.loads((w/'sample/14-Joint.json').read_text()),file='sample/14-Joint.3mf'))
    files={**notices(),'00 READ FIRST - UNPRINTED.txt':root/'docs/PRINT-STATUS.txt'}
    for i,job in enumerate(jobs):
        src=w/job['file']
        require(digest(src.read_bytes())==job['project_sha256'],str(src))
        with zipfile.ZipFile(src) as z:
            require(not z.testzip() and not any('.gcode' in f.lower() for f in z.namelist()),src.name)
            config=json.loads(z.read('Metadata/project_settings.config'))
            require(config['printer_model']=='Bambu Lab H3C',src.name)
        folder='1 - Trials' if i<3 else '2 - Build' if i<9 else 'Optional'
        files[folder+'/'+src.name]=src
    archive(output,files)

def run():
    require(__debug__,'Run without -O so that geometry checks remain active')
    env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1',PYTHONHASHSEED='0',TZ='UTC')
    with tempfile.TemporaryDirectory(prefix='meridian-') as tmp:
        d=Path(tmp)
        path=d/'project'
        shutil.copytree(root/'project',path,ignore=shutil.ignore_patterns('build','__pycache__','.DS_Store','*.pyc','Live.html','Workshop.html','Lathe.html','Workshop.glb','*.zip'))
        w=path/work
        target=d/'release';target.mkdir()
        for step in (base+'/viewer/build.py',base+'-Lab/tests/build.py',work+'/source/build.py',work+'/source/package.py'):
            print('Building',step,flush=True)
            subprocess.run([sys.executable,step],cwd=path,env=env,check=True)
        if '--test' in sys.argv:
            subprocess.run([sys.executable,'source/print_destinations.py'],cwd=w,check=True,env=env)
            subprocess.run([sys.executable,'source/parting_check.py'],cwd=w,check=True,env=env)
            for t in ('chip-mesh','chip-flight','manual','chiptest','rake','chip-physical','endurance'):
                subprocess.run(['node','source/'+t+'.cjs'],cwd=w,check=True,env=env)
        status=root/'docs/PRINT-STATUS.txt'
        prints='Meridian-IV-Prints.zip'
        package_prints(w,w/prints)
        shutil.copyfile(w/prints,target/prints)
        shutil.copyfile(w/'Workshop.glb',target/'Meridian-IV-UNPRINTED.glb')
        standalone=(w/'Workshop.html').read_text()
        require('never been 3D printed' in standalone and 'Unprinted prototype' in standalone,'missing status')
        archive(target/'Meridian-IV-Demo.zip',{**notices(),'Meridian IV.html':standalone,'UNPRINTED.txt':status})
        # The dedicated code download is for reading. The full checkout
        # supplies the scene, meshes, and reference slices for regeneration.
        code={'README.md':root/'docs/SOURCE.md',**notices(),'UNPRINTED.txt':status}
        for folder in (path/base/'viewer',path/(base+'-Lab')/'tests',w/'source'):
            for f in folder.rglob('*'):
                if f.is_file() and f.name!='paths.gz':
                    code[f.relative_to(d).as_posix()]=f
        archive(w/'Renderer.zip',code)
        (w/'Workshop.html').write_text(standalone.replace('<!--RESOURCES-->',(w/'source/links.html').read_text()))
        (w/'Making-of.html').write_text(render_notes())
        for name,notice in notices().items():
            (w/name).parent.mkdir(exist_ok=True,parents=True)
            shutil.copyfile(notice,w/name)
        shutil.copyfile(status,w/'UNPRINTED.txt')
        # Site extras are linked documents, never requested on first load.
        with zipfile.ZipFile(path/'Meridian-IV-Web.zip') as z:site={n:z.read(n) for n in z.namelist()}
        for name in ('Guide.html','Making-of.html'):
            src=(w/name).read_text().replace('href="Workshop.html"','href="index.html"')
            site[name]=src
            for href in re.findall(r'(?:href|src)="([^"#]+)',src):
                if ':' in href or href in ('index.html','Guide.html','Making-of.html'):continue
                require((w/href).is_file(),href)
                site[href]=w/href
        for name in [prints,'Renderer.zip','UNPRINTED.txt',*notices()]:site[name]=w/name
        require('href="Making-of.html"' in site['index.html'].decode(),'missing project menu')
        for file in site.values():
            require((file.stat().st_size if isinstance(file,Path) else len(file))<25*1024**2,'oversize static asset')
        archive(target/'Meridian-IV-Web.zip',site)
        files={f.relative_to(w).as_posix():f for f in w.rglob('*') if f.is_file()}
        (w/'SHA256SUMS').write_text(''.join(digest(f.read_bytes())+'  '+key+'\n' for key,f in sorted(files.items())))
        files['SHA256SUMS']=w/'SHA256SUMS'
        archive(target/'Meridian-IV-Workshop.zip',{work+'/'+key:f for key,f in files.items()})
        (target/'SHA256SUMS').write_text(''.join(digest(f.read_bytes())+'  '+f.name+'\n' for f in sorted(target.iterdir())))
        if '--verify' in sys.argv:
            require((target/'SHA256SUMS').read_bytes()==(root/'docs/SHA256SUMS').read_bytes(),'release bytes changed')
        out.mkdir(exist_ok=True)
        for f in target.iterdir():shutil.copyfile(f,out/f.name)
        print((out/'SHA256SUMS').read_text())
if __name__=='__main__':run()
