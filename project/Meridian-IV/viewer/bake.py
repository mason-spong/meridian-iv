"""Bake both faces and perimeter starts from the seven verified production slices.

Pass slice folders, sliced .3mf archives or raw G-code in plate order (01–07).
--cache accepts the original extracted records. --no-cache forces a full bake.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from xml.etree import ElementTree as ET
import argparse
import ctypes as ct
import gzip
import hashlib
import json
import math
import os
import subprocess
import tempfile
import time
import zipfile

here = Path(__file__).resolve().parent
root = here.parent
ref = json.loads((root/'optics/assembled.json').read_text())

RECORDS=[p['records'] for p in ref['plates']]
class Object(ct.Structure):
    _fields_ = [('id',ct.c_int), ('capacity',ct.c_int),
                ('count',ct.c_int), ('rows',ct.c_void_p)]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def verify_records(rows, index):
    checksum = hashlib.sha256()
    for name in sorted(rows):
        checksum.update(rows[name])
    if checksum.hexdigest() != RECORDS[index]:
        raise ValueError(f'Plate {index+1} extraction differs from verified records')
    return rows


def read_plate(index, path, cache):
    plate = ref['plates'][index]
    ids = plate['objects']
    if cache:
        if json.loads((cache/f'{index+1:02}.json').read_text()) != plate:
            raise ValueError(f'Plate {index+1} differs from the verified slice')
        return verify_records({name:(cache/(name+'.bin')).read_bytes()
                               for name in ids.values()}, index)
    folder = path.is_dir()
    if folder or path.suffix.lower() == '.3mf':
        with zipfile.ZipFile(path/'sliced.3mf' if folder else path) as archive:
            model = ET.fromstring(archive.read('Metadata/model_settings.config'))
            names = {k.get('id'):k.find("metadata[@key='name']").get('value')
                     for k in model.findall('object')}
            found = {}
            for inst in model.iter('model_instance'):
                meta = {k.get('key'):k.get('value') for k in inst}
                found[meta['identify_id']] = names[meta['object_id']]
            if found != ids:
                raise ValueError(f'Object IDs differ from plate {index+1}')
            data = ((path/'plate_1.gcode').read_bytes() if folder
                    else archive.read('Metadata/plate_1.gcode'))
    else:
        data = path.read_bytes()
    if digest(data) != plate['sha256']:
        raise ValueError(f'Plate {index+1} G-code differs from the verified slice')
    return data


def extract(core, index, data):
    ids = ref['plates'][index]['objects']
    if isinstance(data, dict):
        rows = {name:np.frombuffer(buf, '<f4').reshape(-1,10) for name,buf in data.items()}
    else:
        rows = {name:np.empty((ref['counts'][name],10), np.float32) for name in ids.values()}
        objects = (Object*len(ids))(*(Object(int(i),len(rows[name]),0,rows[name].ctypes.data)
                                      for i,name in ids.items()))
        error = core.extract(data, len(data), objects, len(ids))
        if error:
            raise ValueError(f'Plate {index+1}: {error.decode()}')
        verify_records(rows, index)
    return rows


def seams(rows, lower, pitch):
    # Preserve original print order, including multiple starts on one layer.
    layer=np.rint(rows[:,5].astype(float)/pitch).astype(int)-1
    depth=int(layer.max()+1)
    assert min(layer)==0 and np.max(abs((layer+1)*pitch-rows[:,5]))<.001
    idx = rows[:,8]>0
    seam = layer[idx]
    counts = np.bincount(seam,minlength=depth)
    width = 1+int(counts.max())
    if width>256 or (np.diff(layer)<0).any():
        raise ValueError('Invalid seam count or layer order')
    tab = np.zeros((depth,width,4),'u1')
    points = np.rint((rows[idx,:2]-lower)*160).astype('<u2')
    tab[:,0,3] = counts
    column = 1+np.arange(len(seam))-(np.cumsum(counts)-counts)[seam]
    tab[seam,column] = points.view('u1')
    return tab


def project(core, item, rows):
    name = item['name']
    if len(rows)!=ref['counts'][name] or not np.all((rows[:,7]>=0)&(rows[:,7]<6)):
        raise ValueError(f'Invalid records for {name}')
    R = np.round(Rotation.from_euler('xyz',item['rotation'],degrees=True).as_matrix(),12)
    shift = np.array(item['offset'])+[165,160,0]
    if np.allclose(abs(R).sum(axis=0),1):
        corners = np.array(item['box']).reshape(2,3)@R.T+shift
    else:
        # Keys lie on inclined faces. Transform their true vertices, not their world AABBs.
        parts=[x for x in json.loads((root/'assembly.json').read_text()) if x['part']==name]
        vertices=np.vstack([np.frombuffer((root/x['file']).read_bytes(),dtype='V50',offset=84).view(np.dtype([('xyz','<f4',(4,3)),('tag','u2')]))['xyz'][:,1:].reshape(-1,3) for x in parts])@R.T+shift
        corners=np.array([vertices.min(axis=0),vertices.max(axis=0)])
    if abs(corners[:,2].min())>=1e-4:
        raise ValueError(f'{name} is off the bed')
    size = np.ptp(corners,axis=0)
    ppm = (18 if name in ('13-Handwheel','41-Longitudinal-feed','62-Depth-dial','14-Hub-Nut')
           else 10 if name=='01-Bed' else 12)
    w,h = (np.ceil(size[:2]*ppm/2).astype(int)*2+8).tolist()
    n = max(w,h)
    center = corners.mean(0)
    lower = center[:2]-np.array([w,h])/(2*ppm)
    chunks = []
    for face in (-1,1):
        cfg = np.array([*center[:2],0,n/ppm,math.pi/2,0.,face,1.,1.,1.,.6,1.,1.],float)
        frame = np.zeros((n,n,9),np.float32)
        core.visible(frame.ctypes.data,n,rows.ctypes.data,len(rows),cfg.ctypes.data)
        z,t,_,x,y,_,r,_,_ = frame[(n-h)//2:(n+h)//2,(n-w)//2:(n+w)//2][::-face].transpose(2,0,1)
        # Planar channels: 10 micron ticks (zero = empty), physical tool
        # plus 32 angular bins, then the radial groove coordinate.
        ticks = np.where(z>-1e4,np.round(z*face*100)+1,0).astype('<u2')
        direction = np.rint(np.arctan2(face*y,x)*16/math.pi).astype('i1') & 31
        data = (direction+t*32).astype('u1')
        radius = np.rint(np.minimum(r,1)*127).astype('u1')
        chunks.extend((ticks.tobytes(),data.tobytes(),radius.tobytes()))
        del frame,z,t,x,y,r,_
    pitch=.10 if name=='61-Scraper' else .2
    tab = seams(rows,lower,pitch)
    chunks.append(tab.tobytes())
    info = dict(matrix=R.flatten().tolist(), offset=(shift-[*lower,0]).tolist(),
                pitch=pitch,ppm=ppm,w=w,h=h,layers=tab.shape[0],columns=tab.shape[1])
    return info, b''.join(chunks)


def load_core(tmp):
    lib = tmp/'fastpaths.so'
    subprocess.run(['cc','-O3','-std=c11','-shared','-fPIC',str(here/'fastpaths.c'),
                    '-o',str(lib),'-lm'],check=True)
    core = ct.CDLL(str(lib))
    core.extract.argtypes = [ct.c_char_p,ct.c_size_t,ct.POINTER(Object),ct.c_int]
    core.extract.restype = ct.c_char_p
    core.visible.argtypes = [ct.c_void_p,ct.c_int,ct.c_void_p,ct.c_int,ct.c_void_p]
    core.visible.restype = None
    return core


def assembly_digest():
    scene = (root/'show.json').read_bytes()
    h = hashlib.sha256(scene)
    for body in json.loads(scene):
        h.update((root/body['file']).read_bytes())
    return h.hexdigest()


def bake(args):
    global np, Rotation
    start = time.perf_counter()
    out = args.out.resolve()
    out.mkdir(exist_ok=True,parents=True)
    # Keep the reuse receipt separate from the distributable viewer. Both
    # inputs and outputs are content checked, even on a warm run.
    receipt = (root/'build/viewer-bake.json' if out==here else out/'.bake.json')
    scene = assembly_digest()
    if scene != ref['assembly']:
        raise ValueError('The verified G-code is for the original assembly. Use build.py --cad for new geometry.')
    version = [digest(path.read_bytes()) for path in
               (Path(__file__), here/'fastpaths.c', root/'optics/bead.c', root/'optics/assembled.json')]
    key = digest(json.dumps([version,scene]).encode())
    with ThreadPoolExecutor(args.jobs) as pool, tempfile.TemporaryDirectory(dir=out) as folder:
        paths = args.plates or [None]*7
        sources = [pool.submit(read_plate,i,path,args.cache) for i,path in enumerate(paths)]
        if not args.no_cache:
            try:
                valid = json.loads(receipt.read_text()) == [key,digest((out/'paths.json').read_bytes()),
                                                          digest((out/'paths.gz').read_bytes())]
            except (OSError,ValueError):
                valid = False
            if valid:
                for source in sources:
                    source.result()
                print(f'Verified seven plates and reused maps in {time.perf_counter()-start:.2f}s')
                return
        tmp = Path(folder)
        library = pool.submit(load_core,tmp)
        import numpy as np
        from scipy.spatial.transform import Rotation
        core = library.result()
        plates = [pool.submit(extract,core,i,source.result()) for i,source in enumerate(sources)]
        del sources
        rows = {name:row for plate in plates for name,row in plate.result().items()}
        del plates
        ready = time.perf_counter()
        items = {item['name']:item for item in ref['parts'] if item['name'] in ref['counts']}
        if set(rows)-set(items)!={'91-Center-finder','89-Ring-point','88-Fine-witness'} or set(rows)!=set(ref['counts']):
            raise ValueError('Part list differs from verified records')
        # Start expensive parts first. Always write the original assembly order.
        tasks = {name:pool.submit(project,core,items[name],rows[name])
                 for name in sorted(items,key=ref['counts'].get,reverse=True)}
        meta = {}
        with (tmp/'paths.gz').open('wb') as fp, gzip.GzipFile(
                filename='',mode='wb',fileobj=fp,compresslevel=6,mtime=0) as stream:
            for name in items:
                meta[name],blob = tasks.pop(name).result()
                stream.write(blob)
        proof = digest((tmp/'paths.gz').read_bytes())
        doc = dict(parts=meta,assembly=scene,plates=[p['sha256'] for p in ref['plates']],paths=proof)
        manifest = (json.dumps(doc,indent=2)+'\n').encode()
        (tmp/'paths.json').write_bytes(manifest)
        for file in ('paths.gz','paths.json'):
            (tmp/file).replace(out/file)
        if not args.no_cache:
            receipt.parent.mkdir(parents=True,exist_ok=True)
            receipt.write_text(json.dumps([key,digest(manifest),proof]))
        print(f'{len(meta)} parts, {sum(ref["counts"].values()):,} segments, '
              f'{ready-start:.2f}s input and setup, {time.perf_counter()-ready:.2f}s bake and pack')


if __name__=='__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('plates',nargs='*',type=Path)
    p.add_argument('--cache',type=Path,help='Previously verified extracted records')
    p.add_argument('--out',type=Path,default=here,help='Output directory (default: viewer)')
    p.add_argument('--jobs',type=int,default=min(6,os.cpu_count() or 1),help='Parallel workers')
    p.add_argument('--no-cache',action='store_true',help='Ignore and do not write the reuse receipt')
    a = p.parse_args()
    if len(a.plates)!=(0 if a.cache else 7):
        p.error('Supply either plates 01 through 07 or --cache DIR')
    if a.jobs<1:
        p.error('Choose at least one worker')
    bake(a)
