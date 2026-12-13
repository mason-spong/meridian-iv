"""Lumped bearing-drag sensitivity using the fitted rotor's local Bambu extrusion data."""
from pathlib import Path
import json
D=Path(__file__).resolve().parents[1]
dep=json.loads((D/'handles/deposition.json').read_text())
r=dep['results']
w=dep['spindle']['objects']['100']
masses=[(r['grip_g'],r['grip_axis_mm']),(r['counterpoise_g'],r['weight_axis_mm']),(r['handwheel_g'],w['centroid'][2]-9)]
rear=14.5;nose=74
reaction=sum(.00981*g*(nose-x)/(nose-rear) for g,x in masses)
data={'assumptions':'Light cone thrust 1 N, friction .2. Increment at rear journal from 13, 120, 121 and 125 only. Omit journal loads from stock, operator, hub, shaft and dynamic forces. Assumed friction, not measured.', 'rotor_g_and_x_mm':masses, 'rear_N':reaction,'gravity_ripple_Nmm':r['opposed_Nmm'],'scenarios':[]}
for mu in [.05,.1,.15,.2,.25,.3]:
 T=6.41+mu*reaction*14
 data['scenarios'].append(dict(mu=mu,drag_Nmm=T,no_load_hand_N=T/41,max_tangential_cut_N=(.42*41-T)/13))
(D/'reports/drag.json').write_text(json.dumps(data,indent=2))
print(reaction, data['scenarios'][3])
