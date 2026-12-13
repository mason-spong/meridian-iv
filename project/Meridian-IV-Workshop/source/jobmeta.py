"""Retain per-object settings and height-range overrides from each 3MF."""
import json,zipfile
import xml.etree.ElementTree as ET
def apply(folder,job):
 name=job['name']
 with zipfile.ZipFile(folder/('sample' if name=='14-Joint' else 'paired' if name.startswith('Pair-') else 'plates')/(name+'.3mf')) as z:
  config=json.loads(z.read('Metadata/project_settings.config'))
  objects=ET.fromstring(z.read('Metadata/model_settings.config')).findall('object')
  ranges=ET.fromstring(z.read('Metadata/layer_config_ranges.xml')) if 'Metadata/layer_config_ranges.xml' in z.namelist() else []
  job['nozzle']=float(config['nozzle_diameter'][0])
  for i,obj in enumerate(objects):
   props={k.get('key'):k.get('value') for k in obj.findall('metadata')}
   row=next(o for o in job['objects'] if o['name']==props['name'])
   colors=[]
   for part in obj.findall('part'):
    n=int(next((e.get("value") for e in part.findall("metadata") if e.get("key")=="extruder"),props.get("extruder",1)))-1
    assert 0<=n<len(config['filament_settings_id'])
    colors.append([config['filament_colour'][n],config['filament_settings_id'][n].split(' @')[0].replace('Bambu PLA ', '')])
   def get(k):
    v=props.get(k,config[k]);return v[0] if isinstance(v,list) else v
   row['settings']=dict(colors=colors,loops=get('wall_loops'),density=get('sparse_infill_density'),pattern=get('sparse_infill_pattern'),width=get('outer_wall_line_width'),speed=get('outer_wall_speed'),foot=get('elefant_foot_compensation'),top=get('top_shell_layers'),bottom=get('bottom_shell_layers'),ranges=[])
   for key in ranges:
    if int(key.get('id'))!=i+1:continue
    for interval in key:
     opts={o.get('opt_key'):o.text for o in interval}
     row['settings']['ranges'].append([float(interval.get('min_z')),float(interval.get('max_z')),opts.get('sparse_infill_density'),opts.get('wall_loops')])
