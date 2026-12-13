from core import *
scene=tm.Scene()
for r in json.loads((D/'show.json').read_text()):
 t=tm.load(D/r['file'])
 rgba=list(bytes.fromhex(r['hex'][1:]))+[255]
 t.visual=tm.visual.TextureVisuals(material=tm.visual.material.PBRMaterial(name=r['color'],baseColorFactor=rgba,metallicFactor=0.01,roughnessFactor=.51))
 t.apply_transform(tm.transformations.rotation_matrix(-pi/2,[1,0,0]));t.apply_scale(.001)
 scene.add_geometry(t,node_name=Path(r['file']).stem,geom_name=Path(r['file']).stem)
scene.export(str(D/'Meridian-IV.glb'))
a=tm.load(D/'Meridian-IV.glb',force='scene')
assert len(a.geometry)==len(json.loads((D/"show.json").read_text()))
print(a.extents)
