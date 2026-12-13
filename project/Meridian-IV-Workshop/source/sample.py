"""Cut full-scale, unloaded fit and color samples straight from the released installed meshes."""
from pathlib import Path
import numpy as np, manifold3d as m, trimesh as tm, json
root=Path(__file__).resolve().parents[1]
D=root/'sample'
(D/'layout').mkdir(parents=True,exist_ok=True)
rows=[]
for part,name,lower,upper,rot,xy in [('01-Bed','150-Seat',(-1,-75,-1),(125,-44,20.5),(0,0,90),(202,147)),('100-Anchor','151-Crown',(8,-111,1),(40,-46,42),(0,-90,0),(133,146))]:
    box=m.Manifold.cube(tuple(np.subtract(upper,lower))).translate(lower)
    solids={}
    for row in json.loads((root/'jaws/assembly.json').read_text()):
        if row['part']!=part:continue
        t=tm.load(root/'jaws'/row['file'])
        sub=m.Manifold(m.Mesh64(np.array(t.vertices,float),np.array(t.faces,np.uint64)))^box
        if sub.volume()>.0001:solids[row['color']]=sub.rotate(rot)
    full=m.Manifold.batch_boolean(list(solids.values()),m.OpType.Add)
    assert len([u for u in full.decompose() if u.volume()>.001])==1
    a,b,c,x,y,z=full.bounding_box()
    print(name, x-a,y-b,z-c)
    for color,sub in solids.items():
        file='layout/'+name+'-'+color+'.stl'
        data=sub.translate((xy[0]-165-(a+x)/2,xy[1]-160-(b+y)/2,-c)).to_mesh64()
        mesh=tm.Trimesh(np.array(data.vert_properties)[:,:3],np.array(data.tri_verts))
        mesh.export(D/file)
        assert tm.load(D/file).is_volume
        rows.append(dict(plate='14-Joint',part=name,file=file,color=color))
(D/'print.json').write_text(json.dumps(rows,indent=2))
