"""Extra first-course spread on installed STL unions. Run ./run foot.py in the source folder."""
from itertools import combinations
import json
from pathlib import Path
import numpy as np
import manifold3d as m
import full_verify as fv
from scipy.spatial.transform import Rotation
D=Path(__file__).resolve().parent
R=(0,.01,.025,.05,.075,.10,.125,.15,.175,.20)
FULL=len(R)
def run():
    fv.load()
    P=fv.parts
    manifest={int(x['name'][:2]):x for x in json.loads((D/'manifest.json').read_text())}
    shifts={}
    for i,y in [(66,-11.20),(54,-50.20)]:
        dy=y-P[i].bounding_box()[4]
        assert abs(dy)<.201
        if abs(dy)>1.e-5:P[i]=fv.shift(P[i],y=dy);shifts[i]=dy
    result=dict(source=fv.report['inputs'],start_corrections_y_mm=shifts,radial_mm=R,
        method='Installed, color-unioned STL. Mid-height print section with round planar offsets on all exposed edges including holes. Extrude one layer, restore to assembly coordinates. Each row gives maximum of independent band vs opposite STL and band vs band volumes. These volumes are not additive. Additional separate midplane check excludes stair stepping. No G-code, adhesion, material or friction model.',
        layer_mm={'61':.10,'others':.20},volume_floor_mm3=.0002,area_floor_mm2=.0005,tests={})
    H={i:.1 if i==61 else .2 for i in P}
    def foot(i):
        a=manifest[i]['rotation']
        s=P[i].rotate(a)
        z=s.bounding_box()[2]
        rot=Rotation.from_euler('xyz',a,degrees=True).as_matrix().T.copy()
        rot[abs(rot)<1.e-12]=0.
        mat=np.column_stack((rot,rot[:,2]*z))
        cs=s.slice(z+H[i]/2)
        assert cs.area()>0,i
        layers=[m.Manifold.extrude(cs.offset(d,m.JoinType.Round,2,48) if d else cs,H[i]).transform(mat) for d in R]
        assert all(l.status()==m.Error.NoError for l in layers)
        return layers+[P[i]]
    F={i:foot(i) for i in P}
    def intersects(a,b,eps=1e-8):
        A=a.bounding_box();B=b.bounding_box()
        return all(A[k+3]>B[k]+eps and B[k+3]>A[k]+eps for k in range(3))
    def test(label,cases):
        table={}
        for idx,changes,pairs in cases:
            for i,j in pairs:
                row=table.setdefault('%02d/%02d'%(i,j),dict(states=0,peak_mm3=[0.]*FULL,midplane_peak_mm2=[0.]*FULL))
                row['states']+=1
                ai=changes.get(i,lambda a:a)
                bj=changes.get(j,lambda b:b)
                A=[ai(a) for a in F[i]];B=[bj(b) for b in F[j]]
                for a,b,u,v in [(A,B,i,j),(B,A,j,i),(A,B,None,None)]:
                    other=FULL if u else FULL-1
                    if not intersects(a[FULL-1],b[other]):continue
                    if u:
                        # Motion is translation, or rotation about print normal, for all moving parts tested here.
                        # Feed 53 and cross nuts can spin around direction of build.
                        angles=manifest[u]['rotation']
                        z=a[0].rotate(angles).bounding_box()[2]+H[u]*.5
                        mate=b[FULL].rotate(angles).slice(z)
                        mid=a[0].rotate(angles).slice(z)
                    for k,d in reversed(list(enumerate(R))):
                        if u:
                            area=(mid.offset(d,m.JoinType.Round,2,48)^mate).area() if d else (mid^mate).area()
                            if area>max(row['midplane_peak_mm2'][k],.0005):
                                row['midplane_peak_mm2'][k]=round(area,6)
                                if k==FULL-1:row['midplane_source_at_020']=u
                        if not intersects(a[k],b[FULL if u else k]):continue
                        c=a[k]^b[FULL if u else k]
                        assert c.status()==m.Error.NoError
                        vol=c.volume()
                        if vol>max(row['peak_mm3'][k],.0002):
                            row['peak_mm3'][k]=round(vol,7)
                            if k==FULL-1:
                                row.update(peak_source_at_020=u or 'both bands',peak_state_at_020=idx,
                                    region_at_020=[round(x,4) for x in c.bounding_box()])
        first=lambda v:next((r for r,x in zip(R,v) if x),None)
        for pair,row in table.items():
            row.update(first_band_hit_mm=first(row['peak_mm3']),first_midplane_hit_mm=first(row['midplane_peak_mm2']))
            if row['peak_mm3'][-1] or row['midplane_peak_mm2'][-1]:
                print(label,pair,row['first_band_hit_mm'],row['first_midplane_hit_mm'],row.get('peak_source_at_020'),row['peak_mm3'][-1],flush=True)
        result['tests'][label]=dict(pairs_checked=len(table),pairs_with_hits={k:v for k,v in table.items() if any(v['peak_mm3']) or any(v['midplane_peak_mm2'])})
        if label!='installed':result['tests'][label]['clear_pair_states']={k:v['states'] for k,v in table.items() if k not in result['tests'][label]['pairs_with_hits']}
    def move(x=0,y=0):return lambda a:fv.shift(a,x,y)
    def spin(deg,x=0,axis=(0,100)):return lambda a:fv.shift(fv.spin(a,axis,deg),x)
    def turn(deg,y=0):return lambda a:fv.shift(fv.turn(a,0,deg),y=y)
    test('installed',[(0,{},combinations(P,2))])
    test('saddle_X_mm',((x,{**{i:move(x=x) for i in (40,52,53)},41:spin(-120*x,axis=(-58,34))},
        [(1,40),(1,52),(40,41),(41,53),(41,42),(41,43),(41,51),(41,54)]) for x in [-28,-14,-.5,.5,14,28]))
    test('feed_6_teeth_fork_5',[(0,{41:move(x=-.30),53:spin(72,axis=(-58,34))},[(40,41),(41,53),(40,53)]),
        (1,{41:move(x=.1625),54:move(.325,5.2)},[(41,54),(43,54),(51,54)])])
    test('keys_backed_off_X_mm',((x,{45:move(x),46:move(x)},[(40,45),(40,46),(44,45),(44,46)]) for x in [4,8,12]))
    def traverse(y,jam=False,loose=False):
        s,n,k=(-.28,.19,.245) if jam else (0,0,0)
        g=360/2.5
        angle=g*(s-y-k)
        return (y,{60:move(y=y),62:turn(angle,s),63:move(-3 if jam else 0),
            64:turn(-2*k*g+180*loose,y+1.25*loose),66:move(y=y),67:move(y=y+2*jam),
            68:turn(angle+(n-s-k)*g,n),69:turn(angle+(n-s+k)*g,n)},
            [(44,60),(44,63),(44,66),(60,62),(60,64),(60,66),(60,67),(62,63),(62,64),(62,67),(62,68),(62,69),(63,68),(68,69)])
    for label,jam,loose in [('cross_open_Y_mm',False,True),('cross_near_flanks_Y_mm',True,False)]:
        test(label,(traverse(y,jam,loose) for y in [-2.2,-1.5,-1,-.5,0,.5,1,1.5,2]))
    test('spindle_deg',((a,{i:spin(a) for i in [11,13]},[(10,11),(10,13),(11,13)]) for a in range(0,360,15)))
    test('quill_X_mm',((x,{22:spin(36*x,x)},[(20,22),(22,23)]) for x in [-1.5,-1,0,1,2,5,8,10]))
    # Compare nominal screw phase with the separate pressure-side checks in head_verify.py.
    test('opposed_head_threads',[(0,{14:spin(-22.86),17:spin(22.86),22:move(.4717),23:spin(-33.966)},[(11,14),(11,17),(20,22),(22,23)])])
    test('fork_seating_X_mm',((x,{63:move(x)},[(44,63),(62,63),(63,68)]) for x in [20,16,10,5,0,-1,-2,-3]))
    test('gib_66_home',[(0,{66:move(-.002,.2)},[(44,66),(60,66)])])
    test('gib_66_out_5_X_plus_005',[(0,{66:move(.05,-5)},[(44,66),(60,66)])])
    test('gib_52_out_3_X',[(0,{52:move(3)},[(1,52),(40,52)])])
    test('index_67_out_2_Y',[(0,{67:move(0,-2)},[(60,67),(62,67)])])
    assert result['tests']['installed']['pairs_checked']==len(P)*(len(P)-1)//2
    for k in ['01/10','01/40']:
        q=result['tests']['installed']['pairs_with_hits'][k]
        assert q['first_midplane_hit_mm']==.01
    (D/'foot.json').write_text(json.dumps(result,indent=2)+'\n')
if __name__=='__main__':run()
