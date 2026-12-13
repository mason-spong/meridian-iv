from full_verify import *
from base import BOLTS
load()
for k in range(70,78):
 hits=[]
 for i in range(83):
  a=parts[k].translate((0,0,-i))
  hits += [(j,i) for j in parts if j!=k and j!=k+10 and check(a,parts[j])>1e-6]
 print(k,set(k for k,i in hits),hits[:3])
 x,y=BOLTS[k-70]
 for i in np.arange(0,15,.2):
  a=parts[k+10].translate((-x,-y,0)).rotate((0,0,i*360/4.56)).translate((x,y,i))
  hits += [(j,i) for j in parts if j!=k+10 and check(a,parts[j])>1e-6]
 print(k+10,set(k for k,i in hits),hits[:3])
for group in [set(range(10,18)),{20,22,23}]:
 hits=[]
 for i in range(44):
  for k in group:
   a=parts[k].translate((0,0,i))
   hits += [(k,j,i) for j in parts if j not in group|{21,*range(80,90)} and check(a,parts[j])>1e-6]
 print(group,hits[:4])
