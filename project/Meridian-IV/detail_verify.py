"""Compare nominal G-code bead footprints to exposed STL inlays. Run after receipts.py."""
from pathlib import Path
import json, hashlib
import numpy as np
import shapely as sh
import trimesh

root = Path(__file__).resolve().parent
rows = json.loads((root/'print.json').read_text())
palette = dict(W='#FFFFFF', K='#000000', N='#042F56', B='#5B6579', G='#E4BD68', S='#A6A9AA')
result = dict(
    scope='Nominal G-code footprints only. No measured print, optical contrast or material response.',
    method='Round-ended commanded widths. Bed sampled 0.20 and 0.30 mm inside the front face, stacked by layer. Downward faces use the first layer. Coverage is intersection / STL face area. IoU also penalizes excess material.',
    criteria='Screening thresholds only. Require one connected region per feature, matching counters and at least 80% intersection over union per region.',
    sources={}, palette=palette, checks={})
checks = result['checks']


def load(prefix):
    parts = [row for row in rows if row['part'].startswith(prefix+'-')]
    name, plate = parts[0]['part'], parts[0]['plate']
    report = json.loads((root/f'reports/{plate}.json').read_text())
    settings = report['settings']
    colors = settings['filament_colour'].split(';')
    assert colors == (['#FFFFFF'] if prefix in ('61','89') else list(palette.values()))
    assert ('0.2 nozzle' if prefix in ('61','89') else '0.4 nozzle') in settings['printer_settings_id']
    sha = report['gcode_sha256']
    folder = root/'build'/('tracks-'+sha)
    receipt = json.loads((folder/'receipt.json').read_text())
    assert receipt['sha256']==sha
    digest = hashlib.sha256()
    for obj, count in sorted(receipt['counts'].items()):
        raw = (folder/(obj+'.bin')).read_bytes()
        assert len(raw) == 40*count
        digest.update(raw)
    assert digest.hexdigest()==receipt['records']
    a = np.fromfile(folder/(name+'.bin'),'<f4').reshape(-1,10)
    used = {list(palette)[int(t)] for t in np.unique(a[:,7])}
    assert used == {p['color'] for p in parts} and np.all(a[:,9]==-1)
    result['sources'][name] = dict(plate=plate, gcode_sha256=sha,
        tool_by_color={k:i for i,k in enumerate(palette) if k in used},
        nozzle_map=settings['filament_nozzle_map'], profile=settings['printer_settings_id'])
    return a.astype(float)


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
    for label,window in [('MERIDIAN',sh.box(51.5,7,119.5,17)), ('NO.04',sh.box(220.5,7,254.5,17))]:
        key = tag+label
        wanted,found = compare(key,w & window,white & window,len(label))
        checks[key].update(expected_counters=[len(x.interiors) for x in wanted],
                           observed_counters=[len(x.interiors) for x in found],
                           glyph_iou=[round((x & y).area/(x | y).area,3) for x,y in zip(wanted,found)])

    black = front(a,'K',depth)
    k = face('01','K')
    # Confine the count to the two inscription windows. A black fleck at the
    # star (x=45) is outside the letters, as is the bed scale.
    def counters(shape):
        return sh.union_all([p for p in parts(shape) if p.area<50 and
            (51.5 < p.centroid.x < 119.5 or 220.5 < p.centroid.x < 254.5)])
    compare(tag+'enclosed black counters',counters(k),counters(black),5)


def downward():
    for prefix, features in [('13', [('W',46),('G',11)]), ('41',[('G',60)]),
                             ('62',[('W',24),('G',1)])]:
        a = load(prefix)
        a = a[a[:,5]<.21]
        assert np.allclose(a[:,5],.2)
        for c,n in features:
            # The annular trim and hub occupy larger contiguous regions than the ticks.
            def marks(geometry):
                return sh.union_all([p for p in parts(geometry) if p.area < (20 if prefix=='62' else 15)])
            compare(prefix+' '+c,marks(face(prefix,c)),marks(deposit(tool(a,c))),n)


def tip():
    a = load('61')
    first = a[(a[:,5]<.11)&(np.minimum(a[:,1],a[:,3])<140.3)]
    assert np.allclose(first[:,5],.1)
    region = sh.box(138,138,144,140)
    ref = face('61','W') & region
    actual = deposit(first) & region
    key='61 W final 1 mm'
    compare(key,ref,actual,1)
    line = sh.LineString([(138,139.2),(144,139.2)])
    checks[key].update(front_setback_mm=round(actual.bounds[1]-ref.bounds[1],4),
        expected_width_0p2mm_in_mm=round((ref & line).length,4),
        predicted_width_0p2mm_in_mm=round((actual & line).length,4))


if __name__=='__main__':
    bed(.20)
    bed(.30)
    downward()
    tip()
    result['failed'] = [k for k,v in checks.items()
        if not (v['expected']==v['observed']==v['unique_matches'] and v['min_iou']>=.80
                and v.get('expected_counters')==v.get('observed_counters'))]
    result['status'] = 'FAIL' if result['failed'] else 'PASS'
    (root/'detail_verify.json').write_text(json.dumps(result,indent=2)+'\n')
    if result['failed']:
        raise SystemExit(result['failed'])
