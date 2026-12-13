"""Compare nominal G-code bead footprints to exposed STL inlays. Supply bench build directory first, then remaining plate build directories."""
from pathlib import Path
import json, hashlib
import numpy as np
import shapely as sh
import trimesh

root = Path(__file__).resolve().parents[1]
rows = json.loads((root/'print.json').read_text())
palette = dict(W='#FFFFFF', K='#000000', N='#042F56', B='#5B6579', G='#E4BD68', S='#A6A9AA')
result = dict(
    scope='Nominal G-code footprints only. No measured print, optical contrast or material response.',
    method='Round-ended commanded widths. Bed sampled 0.20 and 0.30 mm inside the front face, stacked by layer. Downward faces use the first layer. Coverage is intersection / STL face area. IoU also penalizes excess material.',
    criteria='Screening thresholds only. Require one connected region per feature, matching counters and at least 80% intersection over union per region.',
    sources={}, palette=palette, checks={})
checks = result['checks']


import sys
sys.path.insert(0,str(root.parent/'Meridian-IV'))
from optics.reader import paths
build=Path(sys.argv[1]) if len(sys.argv)>1 else root/'build'
def sliced(plate):
    report=json.loads((root/'reports'/(plate+'.json')).read_text())
    return next(p.parent for basepath in sys.argv[1:] for p in Path(basepath).glob(plate+'-*/verified.json') if json.loads(p.read_text())['project_sha256']==report['project_sha256'])
def read(plate,limit):
    folder=sliced(plate)
    exp=json.loads((folder/'verified.json').read_text())
    path=folder/'slice/plate_1.gcode'
    assert hashlib.sha256(path.read_bytes()).hexdigest()==exp['gcode_sha256']
    result['sources'][plate]=exp['gcode_sha256']
    with path.open() as f:
        reader=paths(f,None,limit)
        cfg=next(reader)
        assert not any(int(x) for x in cfg['filament_is_mixed'].replace(',',';').split(';'))
        return np.array([row for layer,row,feat in reader if (plate!='01-Bed' or max(row[0],row[2])>238.3) and (plate!='12-Bench' or layer<.21 or layer>27.95)])
def load(prefix):return bed_data

def face(prefix, color):
    path, = [root/r['file'] for r in rows if r['part'].startswith(prefix+'-') and r['color']==color]
    t = trimesh.load_mesh(path, process=False).triangles + [165,160,0]
    if prefix=='01':
        t = t[np.all(abs(t[:,:,0]-239)<1e-4, axis=1),:,1:]
    else:
        t = t[np.all(abs(t[:,:,2])<1e-4, axis=1),:,:2]
    return sh.union_all(sh.polygons(t))


def parts(g):
    return sorted(sh.get_parts(g),key=lambda p:p.bounds[0])


def deposit(a):
    return sh.union_all(sh.buffer(sh.linestrings(a[:,:4].reshape(-1,2,2)),a[:,4]/2,quad_segs=12))


def tool(a, color):
    return a[a[:,7]==list(palette).index(color)]


def front(a, color, depth):
    a = tool(a,color)
    z = np.round(a[:,5],3)
    bars = []
    for h in np.unique(z):
        layer = a[z==h]
        assert np.allclose(layer[:,6],.2)
        line = deposit(layer).intersection(sh.LineString([(239-depth,45),(239-depth,275)]))
        for s in sh.get_parts(line):
            if s.length:
                bars.append(sh.box(s.bounds[1], round(h-.2,3), s.bounds[3], h))
    return sh.union_all(bars)


def compare(key, desired, actual, n):
    expect = parts(desired)
    observed = parts(actual)
    assert len(expect)==n, (key,len(expect))
    # Match by largest intersection, so missing, merged and split marks are apparent.
    shared = sh.area(sh.intersection(np.array(expect)[:,None],np.array(observed)[None,:]))
    match = shared.argmax(axis=1)
    areas = sh.area(expect)
    overlap = shared.max(axis=1)
    union = areas + sh.area(observed)[match] - overlap
    checks[key] = dict(expected=n, observed=len(observed), unique_matches=len(set(match.tolist())),
        coverage=round(float(overlap.sum()/areas.sum()),4),
        min_coverage=round(float(min(overlap/areas)),4),
        min_iou=round(float(min(overlap/union)),4))
    print(key, checks[key],flush=True)
    return expect, [observed[i] for i in match]


def bed(depth):
    tag = f"01 at {depth:.2f} mm "
    a = load('01')
    a = a[(a[:,5]>7)&(a[:,5]<17.21)&(np.maximum(a[:,0],a[:,2])>238.3)]
    white, gold = front(a,'W',depth), front(a,'G',depth)
    w, g = face('01','W'),face('01','G')
    ticks = sh.box(134.5,7,206.5,17)
    for c,ref,seen,n in [('W',w,white,46),('G',g,gold,11)]:
        key = tag+'scale '+c
        wanted, found = compare(key,ref & ticks,seen & ticks,n)
        checks[key].update(max_center_error_mm=round(max(abs(x.centroid.x-y.centroid.x)
            for x,y in zip(wanted,found)),4), max_height_error_mm=round(max(
            abs(x.bounds[k]-y.bounds[k]) for x,y in zip(wanted,found) for k in (1,3)),4))
    for label,window in [('MERIDIAN',sh.box(49.8,7,119.6,17)), ('NO.04',sh.box(221.5,7,257.5,17))]:
        key = tag+label
        wanted,found = compare(key,w & window,white & window,len(label))
        checks[key].update(expected_counters=[len(x.interiors) for x in wanted],
                           observed_counters=[len(x.interiors) for x in found],
                           glyph_iou=[round((x & y).area/(x | y).area,3) for x,y in zip(wanted,found)])

    for x in (124.5,214.5):
        mask=sh.box(x-5,7,x+5,17.2)
        compare(tag+'star '+str(x),g & mask,gold & mask,1)
    if depth==.2:
        proofs['Bed']=((white,'W'),(gold,'G'))
    black = front(a,'K',depth)
    k = face('01','K')
    # Confine the count to the two inscription windows. A black fleck at the
    # star (x=124.5) is outside the letters, as is the bed scale.
    def counters(shape):
        return sh.union_all([p for p in parts(shape) if p.area<50 and
            (49.8 < p.centroid.x < 119.6 or 221.5 < p.centroid.x < 257.5)])
    compare(tag+'enclosed black counters',counters(k),counters(black),5)



proofs={}
bed_data=read('01-Bed',17.21)
bed(.20)
bed(.30)
if '--bed' not in sys.argv:
    # Limit the full plate to the two rectangular cheek footprints.
    a=read('12-Bench',28.01)
    for name,y in [('100',65),('110',144)]:
        part=next(root/r['file'] for r in rows if r['part'].startswith(name) and r['color']=='G')
        t=trimesh.load_mesh(part,process=False).triangles+[165,160,0]
        for z,h in [(0,.2),(28,28.)]:
            wanted=sh.union_all(sh.polygons(t[np.all(abs(t[:,:,2]-z)<1e-4,axis=1),:,:2]))
            actual=deposit(tool(a[(np.abs(a[:,5]-h)<.0001)&(np.abs(a[:,1]-y)<37)&(abs(a[:,0]-177)<66)],'G'))
            tag=name+' gold cheek Z'+str(h)
            desired,obs=compare(tag,wanted,actual,3)
            checks[tag]['center_error_mm']=[round(q.centroid.distance(p.centroid),3) for p,q in zip(desired,obs)]
            checks[tag]['open_areas_over_0p02_mm2']=[[round(sh.Polygon(h).area,4) for h in p.interiors if sh.Polygon(h).area>.02] for p in obs]
            if name=='100':proofs['Cheek '+str(z)]=[(actual,'G')]
    import matplotlib
    matplotlib.use('Agg')
    from matplotlib import pyplot as plt
    from matplotlib.patches import PathPatch
    from matplotlib.path import Path as MP
    fig=plt.figure(figsize=(14,8))
    axs=[fig.add_axes(rect) for rect in [[.035,.742,.93,.10],[.035,.39,.445,.266],[.52,.39,.445,.266]]]
    fig.text(.035,.916,'Meridian IV',fontfamily='DejaVu Serif',size=27,color='#112b49')
    fig.text(.965,.922,'PRINT STUDY     /     SIX SOLID COLORS',ha='right',fontsize=11,weight='bold',color='#90602b')
    fig.text(.035,.865,'01    BED LETTERING    /    0.20 mm inside the front face',size=10,color='#112b49',weight='bold')
    for xx,caption in [(.035,'12    CLAMP    /    Build plate face, layer 1'),(.52,'12    CLAMP    /    Upper face, layer 140')]:
        fig.text(xx,.68,caption,size=10,color='#112b49',weight='bold')
    import dials
    for j,(k,name) in enumerate([(13,'HANDWHEEL'),(41,'FEED'),(62,'DEPTH'),(125,'COUNTERWEIGHT')]):
        ax=fig.add_axes([.035+.235*j,.09,.224,.235])
        axs.append(ax);proofs[k]=dials.plots[k]
        fig.text(.147+.235*j,.060,str(k)+'    '+name,size=9,color='#112b49',weight='bold',ha='center')
    fig.text(.5,.012,'Nominal bead widths on plain backgrounds   /   Separate enlargements   /   Physical flow and surface finish will vary',size=9,ha='center',color='#675944')
    fig.patch.set_facecolor('#f7f2e6')
    for ax,(label,layers) in zip(axs,proofs.items()):
        ax.set_aspect('equal')
        ax.set_facecolor('#151c23' if label=='Bed' else '#112e51')
        ax.set_xticks([]);ax.set_yticks([])
        for sp in ax.spines.values():sp.set_visible(False)
        for shape,color in layers:
            for p in parts(shape):
                if p.area<.006 or p.geom_type!='Polygon':continue
                ax.add_patch(PathPatch(MP.make_compound_path(*[MP(np.array(r.coords),closed=True) for r in [p.exterior,*p.interiors]]),facecolor=palette[color],lw=0))
        if label=='Bed':ax.set(xlim=(48.5,258.5),ylim=(7,17.2))
        elif type(label)==str:ax.set(xlim=(112,182),ylim=(31.7,56.3))
        else:
            x,y,r={13:(147,105,51.5),41:(123,163,27.5),62:(174,182,22.5),125:(245,108,14)}[label]
            ax.set(xlim=(x-r,x+r),ylim=(y-r,y+r))

    fig.savefig(root/'images/Proof.png',dpi=180)
    result['failed'] = [k for k,v in checks.items()
        if not (v['expected']==v['observed']==v['unique_matches'] and v['min_iou']>=.80
                and v.get('expected_counters')==v.get('observed_counters'))]
    result['status'] = 'FAIL' if result['failed'] else 'PASS'
    (root/'reports/markings.json').write_text(json.dumps(result,indent=2)+'\n')
    if result['failed']:
        raise SystemExit(result['failed'])
