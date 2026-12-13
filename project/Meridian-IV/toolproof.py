"""Model the trial tool socket and hand key assembly. Units in mm."""
from cross import tool_key,dummy
from tooling import shoe,blade
import json
import trimesh as tm
s=shoe()
k=tool_key()
results={}
for name,b in [('90',dummy()),('61',blade()),('89',blade(True))]:
 hits=[(s^b.translate((0,0,z))).volume() for z in range(40,-1,-1)]
 for x in range(60,-1,-1):
  v=k.translate((x,0,0))
  hits.extend([(s^v).volume(),(b^v).volume()])
 results[name]=dict(checks=len(hits),largest_mm3=max(hits),edge_beyond_runners_mm=round(b.bounding_box()[4]-s.bounding_box()[4],4))
 if name=='61':
  scene=tm.Scene()
  for label,solid,color in [('94 runners',s,[91,101,121,255]),('95 draw key',k,[228,189,104,255]),('61 edge',b,[255]*4)]:
   m=solid.to_mesh()
   g=tm.Trimesh(m.vert_properties[:,:3],m.tri_verts)
   g.visual.face_colors=color
   g.apply_translation([-146,13.16,-100])
   g.apply_scale(.001)
   scene.add_geometry(g,node_name=label)
  scene.export('Tool-test.glb')
print(results)
assert max(d['largest_mm3'] for d in results.values())<1e-6
open('toolproof.json','w').write(json.dumps(results,indent=2))
