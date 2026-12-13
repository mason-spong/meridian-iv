"""Check installed per-color meshes directly, without the CAD generators or viewer transforms.

Run from the package directory in the project Python environment. Lengths in mm.
"""
from collections import defaultdict
from itertools import combinations
import json, hashlib
from pathlib import Path

import numpy as np
import trimesh as tm
import manifold3d as m

D=Path(__file__).resolve().parent
M=m.Manifold
report={}
parts={}
groups={}
members=defaultdict(list)

def load():
    digest=hashlib.sha256()
    def read(name):
        b=(D/name).read_bytes()
        digest.update(b)
        return b
    rows=json.loads(read('assembly.json'))
    colors=defaultdict(list)
    from io import BytesIO
    for row in rows:
        i=int(row['part'][:2])
        assert groups.setdefault(i,row['group'])==row['group']
        t=tm.load(BytesIO(read(row['file'])),file_type='stl')
        assert t.is_volume,row['file']
        v=M(m.Mesh64(np.array(t.vertices,float),np.array(t.faces,np.uint64)))
        assert v.status()==m.Error.NoError,row['file']
        colors[i].append(v)
    for i in sorted(colors):
        v=M.batch_boolean(colors[i],m.OpType.Add)
        assert v.status()==m.Error.NoError and v.volume()>0,i
        assert len([u for u in v.decompose() if abs(u.volume())>.001])==1,i
        parts[i]=v
        members[groups[i]].append(i)
    trace=json.loads(read('trace.json'))
    assert len(trace)==4
    assert set(parts)=={1,*range(10,18),*range(20,24),*range(40,55),*range(60,70),*range(70,78),*range(80,88)}
    report['inputs']=dict(components=len(parts),stl_files=len(rows),groups=members,
        sha256_assembly_then_listed_meshes_then_trace=digest.hexdigest())
    return trace

def check(a,b):
    A=a.bounding_box();B=b.bounding_box()
    if any(A[i+3]<=B[i] or B[i+3]<=A[i] for i in range(3)):
        return 0.
    c=a^b
    assert c.status()==m.Error.NoError
    return max(c.volume(),0.)

# STL coordinates rounded to float32 can leave thin slivers on mating planes.
# Keep the measured peaks, with a separate threshold for known fitted surfaces.
contacts={(40,52),(60,65),(60,66),(61,65),(60,63),(40,45),(40,46),(44,45),(44,46)}
def threshold(pair):
    return .001 if pair in contacts else .000001

def shift(v,x=0,y=0):
    if x or y:return v.translate((x,y,0))
    return v

def turn(v,x,deg):
    return v.translate((-146,0,-34)).rotate((0,deg,0)).translate((146+x,0,34))

def spin(v,axis,angle):
    return v.translate((0,-axis[0],-axis[1])).rotate((angle,0,0)).translate((0,*axis))

def pose(x=0,y=0,stop=0,angle=0,key=0):
    p=parts.copy()
    for i in members['saddle']:p[i]=shift(parts[i],x+(key if i in (45,46) else 0))
    for i in members['cross']:p[i]=shift(parts[i],x,y)
    for i in members['dial']:p[i]=turn(parts[i],x,-y*360/2.5)
    if stop:p[64]=shift(turn(parts[64],x,stop*360/2.5),y=y+stop)
    p[41]=spin(parts[41],(-58,34),-120*x)
    for i in members['spindle']:p[i]=spin(parts[i],(0,100),angle)
    return p

def rowname(i,j):return f'{i:02}/{j:02}'
failures={}
def sweep(label,states):
    n=count=0
    peaks={}
    for coord,p,ids in states:
        n+=1
        for i,j in ids:
            count+=1
            v=check(p[i],p[j])
            if v<=1.e-10:continue
            pair=rowname(i,j)
            if pair not in peaks or peaks[pair]['mm3']<v:
                peaks[pair]=dict(mm3=v,at=coord)
            if v>threshold((i,j)) and (label,pair) not in failures:
                print('CLASH',label,pair,v,coord,flush=True)
                failures[label,pair]=True
    report['sweeps'][label]=dict(states=n,pair_evaluations=count,peaks_above_1e_10_mm3=peaks)
    print(label,n,count,peaks,flush=True)

def between(moving,pool):
    return [(i,j) for i,j in combinations(parts,2)
            if (i in moving and j in pool) or (j in moving and i in pool)]

def run():
    load()
    report.update(method='Nominal rigid intersections. 1e-6 mm³ except 0.001 mm³ for float32 slivers on listed fitted planes. Broad-phase exclusions included. No loading, friction, creep, or material deformation.',contacts=sorted(contacts),sweeps={})
    rest=list(combinations(parts,2))
    sweep('nominal',[(0,pose(),rest)])
    rot=set(members['spindle'])
    fixed=set(members['fixed'])
    rad=set(members['dial']+members['cross'])
    move=rad|set(members['saddle'])
    sweep('spindle',((a,pose(angle=a),between(rot,set(parts)-rot)) for a in range(0,360,5)))
    sweep('stroke',(([x,y,k],pose(x,y,k),between(rad,set(parts)-rad)+between(members['dial'],members['cross'])+between({64},rad-{64})) for x in [-28,0,28] for y in [i/10 for i in range(-22,21)] for k in [0,1.25]))
    translating=between(move|{41},rot|fixed)+between(move,{41})
    sweep('axial',(([x,y],pose(x,y,0,j*37%360),translating) for j in range(113) for x in [(j-56)/2] for y in [-2.2,2]))
    sweep('reel',(([x,y],pose(x,y,0,j*90%360),translating) for y in [.1,.2,.3] for j in range(241) for x in [6-j/20]))
    report['clearance']={}
    for x,c in [(-28,12),(28,21)]:
        p=pose(x,2)
        report['clearance'][str(x)]={'tip_to_center_mm':min(p[61].min_gap(spin(p[c],(0,100),a),30) for a in range(0,360,10)),
               'nearest_bearing_mm':min(p[i].min_gap(p[j],50) for i in move for j in [42,43,47,48,49,50,51,54])}
    report['above_threshold']=list(failures)
    (D/'full_verify.json').write_text(json.dumps(report,indent=2))
    assert not failures
if __name__=='__main__':run()
