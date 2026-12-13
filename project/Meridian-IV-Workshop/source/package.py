from pathlib import Path
import hashlib,json,zipfile,math
import trimesh as tm,numpy as np
D=Path(__file__).resolve().parents[1];base=D.parent/'Meridian-IV'
rows=[];sc=tm.Scene()
palette=dict(W='#FFFFFF',G='#E4BD68',N='#112f53',B='#5B6579',K='#16181C',S='#A6A9AA')
guide=[]
for root in [base,D/'shuttle',D/'jaws',D/'handles',D/'handles/wheel']:
 for r in json.loads((root/'assembly.json').read_text()):
  n=int(r['part'].split('-')[0])
  if root==base and n in (1,13,15,16,60):continue
  m=tm.load(D/'pointer/40-Saddle-G.stl' if n==40 and r['color']=='G' else (D/'crowns' if 80<=n<=87 else root)/r['file']);assert m.is_volume
  if n==64:
   m.apply_transform(tm.transformations.rotation_matrix(math.radians(225),(0,1,0),(146,0,34)))
   m.apply_translation([0,1.5625,0])
  m.visual=tm.visual.TextureVisuals(material=tm.visual.material.PBRMaterial(name=r['color'],baseColorFactor=list(bytes.fromhex(palette[r['color']][1:]))+[255],metallicFactor=.02,roughnessFactor=.53))
  node=r['part']+'-'+r['color']
  m.apply_transform(tm.transformations.rotation_matrix(-math.pi/2,(1,0,0)))
  m.apply_scale(.001)
  sc.add_geometry(m,node_name=node,geom_name=node)
  rows.append((r['part'],r['color']))
key=tm.load(base/'layout/55-Dial-key-G.stl')
key.vertices=np.column_stack([key.vertices[:,1]+244,key.vertices[:,0]+84.6,39-key.vertices[:,2]])
key.visual=tm.visual.TextureVisuals(material=tm.visual.material.PBRMaterial(name='G',baseColorFactor=[228,189,104,255],metallicFactor=.02,roughnessFactor=.53))
key.apply_transform(tm.transformations.rotation_matrix(-math.pi/2,(1,0,0)))
key.apply_scale(.001)
assert key.is_volume
sc.add_geometry(key,node_name="55-Dial-key-G",geom_name="55-Dial-key-G")
rows.append(('55-Dial-key','G'))
sc.export(str(D/'Workshop.glb'))
assert len(tm.load(D/'Workshop.glb',force='scene').geometry)==len(rows)
print('Bodies',len(rows),len(set(n for n,c in rows)))
files={('55-Dial-key','G'):'00-Check'}
for part in json.loads((base/'print.json').read_text())+json.loads((D/'print.json').read_text()):
 if part['plate'][:2] not in ('01','02','03','04','05','06','07','11','12','13'):continue
 key=(part['part'],part['color'])
 if key in rows and part['plate'][:2]!='11':files[key]=part['plate']
assert not set(rows)-files.keys()
for name in sorted(set(k[0] for k in rows),key=lambda x:int(x.split("-")[0])):
 cols=[c for n,c in rows if n==name]
 guide.append([name,files[name,cols[0]],'/'.join(cols)])
(D/'reports/Parts.csv').write_text('Part,Plate,Materials\n'+'\n'.join(','.join(r) for r in guide)+'\n')
plates=[]
for path in sorted((D/'plates').glob('*.3mf')):
 report=json.loads((D/'reports'/(path.stem+'.json')).read_text())
 assert report['project_sha256']==hashlib.sha256(path.read_bytes()).hexdigest()
 assert report['wall_result']=='PASS'
 with zipfile.ZipFile(path) as z:
  assert not z.testzip()
  assert not any(f.endswith('.gcode') for f in z.namelist())
  assert json.loads(z.read('Metadata/project_settings.config'))['printer_model']=='Bambu Lab H3C'
 print(path.stem,report['time'],report['grams'],report['longest_wall_mm'])
 plates.append({k:report[k] for k in ['project_sha256','grams','seconds','time','wall_result','longest_wall_mm','longest_bridge','review']}|dict(plate=path.stem))
print('totals',sum(p['grams'] for p in plates),sum(p['seconds'] for p in plates)/3600)
(D/'reports/ledger.json').write_text(json.dumps(plates,indent=2))
