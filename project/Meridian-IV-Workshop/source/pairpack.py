"""Check the quality gate again, export only the selected independent pairs."""
from pathlib import Path
import sys,shutil,json
from trays import D,read,project,solids,tower
import deposition
src=solids()
for f in sys.argv[1:]:
 info=read(Path(f));d=Path(f).parent
 assert read(d/'screen.json')['quality'] and info['wall_result']=='PASS'
 p=next(d.glob('Pair-*.3mf'));name=p.stem
 (D/'paired').mkdir(exist_ok=True)
 shutil.copy2(p,D/'paired'/p.name)
 shutil.copy2(f,D/'reports'/(name+'.json'))
 g=d/'slice/plate_1.gcode'
 paths=tower(g.read_bytes(),info)
 (D/'reports/towers'/(name+'.json')).write_text(json.dumps(dict(hash=info['gcode_sha256'],segments=paths)))
 j=project(D/'paired'/p.name,src)
 (D/'reports'/(name+'.layout.json')).write_text(json.dumps(j,separators=(',',':')))
 deposition.process((name,g))
 print(name,j['residual'])
