"""Reconstruct visible downward faces from first layer paths, using verified slice directories."""
from pathlib import Path
import numpy as np,shapely as sh,json,sys,hashlib,trimesh
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root.parent/'Meridian-IV'))
from optics.reader import paths
base=root.parent/'Meridian-IV'
rows=json.loads((root/'print.json').read_text())+json.loads((base/'print.json').read_text())
out={}; plots={}
for plate,num,features in [('03-Spindle',13,dict(W=44,G=10)),('04-Feed',41,dict(G=60)),('05-Slide',62,dict(W=24,G=1)),('13-Controls',125,dict(G=2))]:
    info=json.loads((root/'reports'/(plate+'.json')).read_text())
    folder=next(p.parent for name in sys.argv[1:] for p in Path(name).glob(plate+'-*/verified.json') if json.loads(p.read_text())['project_sha256']==info['project_sha256'])
    path=folder/'slice/plate_1.gcode'
    assert hashlib.sha256(path.read_bytes()).hexdigest()==info['gcode_sha256']
    with path.open() as f:
        it=paths(f,None,.21);cfg=next(it);data=np.array([row for l,row,feat in it])
    for color,count in features.items():
        item=next(r for r in rows if int(r['part'].split('-')[0])==num and r['color']==color)
        t=trimesh.load_mesh((base if num==41 else root)/item['file'],process=False).triangles+[165,160,0]
        ref=sh.union_all(sh.polygons(t[np.all(abs(t[:,:,2])<1e-4,axis=1),:,:2]))
        a=data[data[:,7]=='WKNBGS'.index(color)]
        model=sh.union_all(sh.buffer(sh.linestrings(a[:,:4].reshape(-1,2,2)),a[:,4]/2,quad_segs=10))
        plots.setdefault(num,[]).append((model & sh.box(*ref.bounds).buffer(1),color))
        def regions(shape):
            return [p for p in sh.get_parts(shape & sh.box(*ref.bounds).buffer(1)) if p.area>.1 and (num==125 or p.area<(20 if num==62 else 15))]
        want=regions(ref); got=regions(model)
        print(plate,num,color,len(want),len(got),flush=True)
        iou=[]
        for t in want:
            best=max(got,key=lambda p:p.intersection(t).area)
            iou.append(round((best&t).area/(best|t).area,4))
        print('min',min(iou),flush=True)
        out[str(num)+' '+color]=dict(expected=count,design=len(want),observed=len(got),min_iou=min(iou),gcode_sha256=info['gcode_sha256'])
(root/'reports/dials.json').write_text(json.dumps(out,indent=2))
assert all(q['expected']==q['design']==q['observed'] and q['min_iou']>=.8 for q in out.values())
