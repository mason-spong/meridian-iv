"""Regenerate only the five bed materials, in assembly and production coordinates."""
from pathlib import Path
import sys,shutil
D=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(D/'jaws'))
from jaws import bed,raw,tm
for col,s in bed().items():
 name='01-Bed-'+col+'.stl'
 for folder,m in [('installed',s),('print',s.rotate((0,0,90)).translate((2,-152.5,0)))]:
  p=D/'jaws'/folder/name
  raw(m).export(p)
  assert tm.load(p).is_volume
 shutil.copyfile(D/'jaws/print'/name,D/'layout'/name)
