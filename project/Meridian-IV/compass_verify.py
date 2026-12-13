"""Review the former square on the two barrels using production extrusion segments."""
from detail_verify import load, json, np, result, root
import shapely as sh
for name,cx in [('10',108.25),('20',280.75)]:
 a=load(name)
 # The original badge was 19.2 mm wide. Include its depth, plus a margin.
 a=a[(a[:,5]>=25.3)&(a[:,5]<=44.9)&(np.minimum(a[:,1],a[:,3])<140)]
 line=sh.linestrings(a[:,:4].reshape(-1,2,2))
 mask=sh.dwithin(line,sh.box(cx-9.6,135,cx+9.6,139.5),a[:,4]/2)
 b=a[mask]
 n={k:int((b[:,7]==i).sum()) for i,k in enumerate('WKNBGS')}
 assert n['B'] and n['G'] and sum(n.values())==n['G']+n['B'],n
 print(name,n)
 result['checks'][name]=n
report=dict(sources=result['sources'],scope='Counts by color of nominal extrusion segments reaching the 19.2 mm badge area at the front of each stock. Only Blue Grey and Gold allowed.',counts=result['checks'])
(root/'evidence/compass.json').write_text(json.dumps(report,indent=2))
