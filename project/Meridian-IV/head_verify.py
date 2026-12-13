"""Test spindle and quill on assembled STLs. For development use --native.
No printer access. Distances in mm. Nominal rigid fits with all other freedoms frozen.
"""
import itertools
from pathlib import Path
import sys,json
import numpy as np
import core
from core import m,tm,M,spin
from head import head

def read_parts(root):
    ids=[*range(10,18),*range(20,24)]
    if '--native' in sys.argv:
        core.export_geometry=False
        head()
        return {int(k[:2]):s for k,s in core.objects.items()}
    parts={}
    for i in ids:
        files=sorted((root/'solids').glob(f'{i}-*.stl'))
        assert files,i
        for path in files:
            t=tm.load(path)
            assert t.is_volume,path.name
            s=M(m.Mesh64(np.array(t.vertices,float),np.array(t.faces,np.uint64)))
            assert s.status()==m.Error.NoError,path.name
            parts[i]=parts[i]+s if i in parts else s
        assert parts[i].status()==m.Error.NoError
        assert len([q for q in parts[i].decompose() if q.volume()>.001])==1,i
    return parts

def volume(a,b):
    A=a.bounding_box();B=b.bounding_box()
    if any(A[k+3]<=B[k]+1e-8 or B[k+3]<=A[k]+1e-8 for k in range(3)):return 0.
    overlap=a^b
    assert overlap.status()==m.Error.NoError
    return max(0.,overlap.volume())

def slide(a,x=0,y=0):return a.translate((x,y,0))
def helix(a,x,pitch=8,offset=0):return slide(spin(a,x*360/pitch,(offset,100)),x)
def tilt(a,angle,at):return a.translate((-at,0,-100)).rotate((0,0,angle)).translate((at,0,100))
def run(root):
    o=read_parts(root)
    results={'input':'native' if '--native' in sys.argv else 'assembly STLs',
        'method':'One freedom at a time, others fixed. Bounds to first overlap above 1e-6 mm³. Null if no hit in bracket. Centered thread phase, no jam applied unless stated. No compliance, contact force, roughness or thermal effects.',
        'fits':{}, 'sweeps':{}}
    def fit(key,vol,limit=1.,unit='mm'):
        assert vol(0)<=1e-6,key
        def bound(sign):
            lo,hi=0.,limit
            if vol(sign*hi)<=1e-6:return None
            for _ in range(16):
                mid=(lo+hi)/2
                if vol(sign*mid)>1e-6:hi=mid
                else:lo=mid
            return (lo+hi)/2
        a,b=bound(-1),bound(1)
        span=None if a is None or b is None else round(a+b,4)
        row={'unit':unit,'bracket':limit,'minus':None if a is None else round(a,4),'plus':None if b is None else round(b,4),'span':span}
        print(key,row,flush=True)
        results['fits'][key]=row
        return row
    def sweep(key,pairs):
        values=[volume(a,b) for a,b in pairs]
        print(key,len(values),max(values),flush=True)
        results['sweeps'][key]={'pairs':len(values),'max_overlap_mm3':max(values)}
        assert max(values)<.0001,key
    sweep('reference',itertools.combinations(o.values(),2))
    for key,i,j in [('spindle',11,10),('quill',22,20),('centre',21,22),('arbor',12,11)]:
        fit(key+'_radial',lambda y:volume(slide(o[i],y=y),o[j]))
    for key,i,j in [('quill',22,20),('ring',23,22),('hub',14,11),('jam',17,11),('centre',21,22),('arbor',12,11)]:
        fit(key+'_axial',lambda x:volume(slide(o[i],x),o[j]))
    fit('wheel_hex',lambda a:volume(spin(o[13],a),o[11]),6,'deg')
    fit('quill_rotation',lambda a:volume(spin(o[22],a),o[20]),30,'deg')
    # When the nuts are jammed on the shaft and touch the wheel, its
    # inner face limits motion to the right. The front cone limits left travel.
    fit('spindle_end_with_nuts_fixed_to_shaft',lambda x:max(volume(slide(o[i],x),o[10]) for i in (11,13)))
    for dx in [0,-.09,.09]:
        row=fit(f'spindle_pure_tilt_x{dx:+.2f}',lambda a:volume(slide(tilt(o[11],a,41.06),dx),o[10]),1,'deg')
        row['tip_at_110_mm_one_side']=round(float((110-41.06)*np.sin(np.deg2rad(row['plus']))),4)
        row['pivot_x_mm']=41.06
    row=fit('quill_pure_tilt',lambda a:volume(tilt(o[22],a,246),o[20]),1,'deg')
    row['tip_at_182_mm_one_side']=round(float(64*np.sin(np.deg2rad(row['plus']))),4)
    row['pivot_x_mm']=246
    # Move the two nuts to within 0.01 mm of opposite thread flanks without
    # altering their faces. Predict residual axial space for a rigid screw.
    def jammed(key,i,j,pitch,move):
        a=results['fits'][i]['plus']-.01
        b=results['fits'][j]['minus' if move==11 else 'plus']-.01
        if move==11:
            neighbors=[spin(o[14],-a*360/pitch),spin(o[17],b*360/pitch)]
        else:
            neighbors=[o[20],spin(o[23],-(a+b)*360/pitch)]
        row=fit(key,lambda x:max(volume(slide(o[move],x if move==11 else a+x),n) for n in neighbors),.1)
        row['rotations_deg']=[round(t,4) for t in ((-a*360/pitch,b*360/pitch) if move==11 else (0,-(a+b)*360/pitch))]
        row['quill_start_shift_mm']=0 if move==11 else round(a,4)
        if move==22:
            fit('opposed_quill_radial',lambda y:max(volume(slide(o[22],a,y),n) for n in neighbors),.2)
            row=fit('opposed_quill_tilt',lambda t:max(volume(slide(tilt(o[22],t,246),a),n) for n in neighbors),.1,'deg')
            row['pivot_x_mm']=246
            row['tip_at_182_mm_worst_side']=round(float(64*np.sin(np.deg2rad(max(row['plus'],row['minus'])))),4)
    jammed('opposed_hub_flanks_14_17','hub_axial','jam_axial',8,11)
    jammed('opposed_quill_flanks_20_23','quill_axial','ring_axial',10,22)
    sweep('spindle_from_right',((slide(o[11],d),o[10]) for d in range(122,-1,-1)))
    sweep('wheel_from_left',((slide(o[13],d),o[j]) for d in range(-52,1) for j in (11,10)))
    sweep('hub_from_left',((helix(o[14],d),o[j]) for d in np.arange(-37,.01,.5) for j in (11,13)))
    sweep('jam_from_left',((helix(o[17],d),o[j]) for d in np.arange(-19,.01,.5) for j in (11,14)))
    sweep('arbor_from_right',((helix(o[12],d),o[11]) for d in np.arange(22,-.01,-.25)))
    sweep('axle_from_left',((helix(o[15],d,5.2,41),o[13]) for d in np.arange(-12,.01,.25)))
    sweep('grip',((spin(o[16],a,(41,100)),o[15]) for a in range(0,360,10)))
    # Assembly on the bench, ring parked 0.83 mm off the stock at working depth.
    sweep('lock_ring_over_quill',((helix(o[23],d,10),o[22]) for d in range(-116,2)))
    sweep('quill_from_right',((helix(o[22],d,10),o[20]) for d in range(99,-1,-1)))
    sweep('quill_range',((helix(o[22],d,10),o[j]) for d in np.arange(-1.5,10.01,.5) for j in (20,23)))
    sweep('live_centre_from_left',((slide(o[21],d),o[22]) for d in np.arange(-8,.01,.25)))
    sweep('revolution',((spin(o[i],a),o[j]) for a in range(0,360,5) for i,j in ((11,10),(13,10),(15,10),(21,22))))
    # With the quill one turn out the unmarked blank can enter radially.
    blank=core.xc(111,191,13)
    sweep('blank_entry_quill_plus_10',((slide(blank,y=y),s) for y in range(30,-1,-1) for s in (o[12],slide(o[21],10))))
    results['blank_entry']={'x_mm':[111,191],'diameter_mm':26,'tip_gap_mm':82,'axial_margin_each_end_mm':1}
    # A deliberately simple torque sensitivity. Uniform pressure on 45 degree
    # annuli, three fins sharing evenly, no journal, tool slide or crank drag.
    def mean_r(r,R):return (2/3)*(R*R+R*r+r*r)/(R+r)
    scenario={'assumptions':'Illustrative uniform pressure, pure axial thrust. Dry friction coefficients and loads are scenarios, not measurements. Excludes journal drag, binding, compliance, cutting transients and wax failure.',
              'head_mean_radius_mm':mean_r(14.35,18.35),'tail_mean_radius_mm':mean_r(3.5,8.31),'examples':[]}
    for mu,load,edge in [(.2,1,0),(.2,1,.5),(.4,2,.5)]:
        front,tail=[np.sqrt(2)*mu*load*scenario[k+'_mean_radius_mm'] for k in ('head','tail')]
        wax=tail+13*edge
        scenario['examples'].append({'mu':mu,'thrust_N':load,'tangential_cut_N':edge,
             'front_Nmm':round(front,4),'tail_Nmm':round(tail,4),
             'tangential_grip_N':round((front+wax)/41,4),
             'average_per_fin_at_8_2_mm_N':round(wax/(3*8.2),4)})
    results['cone_drag']=scenario
    return results

if __name__=='__main__':
    root=Path(__file__).resolve().parent
    report=run(root)
    (root/'head_verify.json').write_text(json.dumps(report,indent=2)+'\n')
