from full_verify import *
load()
p=pose(0,-2.2)
p[21]=shift(p[21],10)
p[22]=shift(p[22],10)
from core import xc
blank=xc(111,191,13)
for desc,vec in [('rear',(0,1,0)),('front',(0,-1,0)),('from above',(0,0,1))]:
 hits=[]
 for i in range(81):
  a=blank.translate(tuple(v*i for v in vec))
  hits += [(j,i) for j in p if check(a,p[j])>1e-6]
 print(desc,set(k for k,i in hits),hits[:4])
p[0]=blank
for k,vec,n,skip in [(65,(1,0,0),60,()),(61,(0,0,1),40,(65,)),(21,(-1,0,0),25,(0,))]:
 hits=[]
 for i in range(n+1):
  a=p[k].translate(tuple(v*i for v in vec))
  hits += [(j,i) for j in p if j!=k and j not in skip and check(a,p[j])>.001]
 print(k,set(k for k,i in hits),hits[:4])
