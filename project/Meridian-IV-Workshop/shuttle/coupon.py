"""Optional sacrificial dry guide replicating both rails and the detent. No collar or thread."""
from shuttle import *
def sample():
 root=box(129.1,166,-128,-104.2,49.2,64)
 # Same bottom shoulder location, same full deck width.
 t=(root+track()).rotate((90,0,0)).translate((-147.55,59.4,128))
 path=HERE/'Guide-trial-N.stl'
 raw(t).export(path)
 s=tm.load(path)
 assert s.is_volume and s.body_count==1 and s.bounds[0,2]==0
 print(path.name,'mm3',s.volume,'bounds',s.bounds)
 base=root+track()
 for x in np.linspace(-4,0,161):
  assert check(shuttle(.9*min(1,abs(x),abs(x+4)),x),base)<1.e-6
if __name__=='__main__':sample()
