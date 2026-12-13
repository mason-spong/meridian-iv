import math, re
def paths(f, obj, cutoff):
    config={}
    xyze=re.compile(r'([XYZIJEPR])([-+]?\d*\.?\d+)')
    x=y=z=width=height=layer=0.
    t=0
    feat='Custom'
    active=obj is None
    rel=ext=printing=False
    for line in f:
        if line.startswith('; '):
            if not layer and ' = ' in line:
                k,v=line[2:].rstrip('\r\n').split(' = ',1)
                if k in ('filament_colour','filament_is_mixed','filament_mixed_components','filament_mixed_sublayer_ratios','printer_model','curr_bed_type','print_sequence','elefant_foot_compensation'):config[k]=v
            elif line.startswith('; Z_HEIGHT:'):
                if not layer:
                    if config.get('print_sequence','by layer')!='by layer': raise ValueError('Need a by-layer slice')
                    yield config
                if float(line.split()[-1])<=layer: raise ValueError('Non-increasing layer Z')
                layer=float(line.split()[-1])
                if layer>cutoff+1e-5:return
                printing=False
            elif line.startswith('; LAYER_HEIGHT:'):height=float(line.split()[-1])
            elif line.startswith('; LINE_WIDTH:'):width=float(line.split()[-1])
            elif line.startswith('; FEATURE:'):feat=line[11:].strip();printing=False
            elif line.startswith('; start printing object, unique label id:'):active=obj is None or int(line.split()[-1])==obj
            elif line.startswith('; stop printing object'):active=obj is None
            continue
        code=line.partition(';')[0].strip().split(None,1)
        if not code:continue
        op=code[0]
        if op in ('G90','G91'):rel=op=='G91'
        elif op in ('M82','M83'):ext=op=='M83'
        elif op=='G92' and len(code)>1 and re.search('[XYZ]',code[1]):raise ValueError('XYZ reset')
        elif op.startswith('T') and op[1:].isdigit():t=int(op[1:]);printing=False
        elif op in ('G0','G1','G2','G3'):
            m={k:float(v) for k,v in xyze.findall(code[1] if len(code)>1 else '')}
            a,b,z=[v+m.get(k,0) if rel else m.get(k,v) for k,v in zip('XYZ',(x,y,z))]
            arc=op in ('G2','G3')
            if active and layer and feat not in ('Custom','Prime tower','Brim','Skirt','Flush','Support','Support interface','Support transition','Ironing') and m.get('E',0)>0 and (arc or (x,y)!=(a,b)):
                if not ext or rel or min(width,height,z)<=0:raise ValueError('Need M83 G90 and positive height/width/Z')
                end=[]
                if arc:
                    if not ('I' in m or 'J' in m) or 'R' in m or m.get('P',1)!=1:raise ValueError('Need single I/J arc')
                    cx,cy=x+m.get('I',0),y+m.get('J',0)
                    r=math.hypot(x-cx,y-cy)
                    if not r or abs(r-math.hypot(a-cx,b-cy))>.05:raise ValueError('Arc radius')
                    s=math.atan2(y-cy,x-cx)
                    d=1 if op=='G3' else -1
                    q=d*((d*(math.atan2(b-cy,a-cx)-s))%math.tau or math.tau)
                    n=max(2, math.ceil(abs(q)*max(10,r/.19)))
                    end=[(cx+r*math.cos(s+q*i/n),cy+r*math.sin(s+q*i/n)) for i in range(1,n)]
                for u,v in end+[(a,b)]:
                    if (x,y)!=(u,v):
                        yield layer,(x,y,u,v,width,z,height,t,not printing and feat=='Outer wall'),feat
                        printing=True
                    x,y=u,v
            elif (x,y)!=(a,b) or m.get('E',0)<0:printing=False
            x,y=a,b

