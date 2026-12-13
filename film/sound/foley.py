"""Meridian No. 04 — mechanical picture track. Original procedural sound only.

The unscrewing sequence runs the actual workshop release and contact models.
Other gestures are staged to picture, with approximate dry polymers, a soft
hollow wax sleeve, and a maple desk. Dynamic scale and timing are editorial.
"""
from pathlib import Path
import json, subprocess, sys, os, re
import numpy as np
from scipy import signal
from scipy.io import wavfile
os.chdir(Path(__file__).resolve().parent)
clock=json.load(open('clock.json'))
contacts=json.loads(subprocess.check_output(['node','joints.cjs',*sys.argv[1:]]))
S=48000
N=80*S
pi=np.pi
tau=pi*2
rng=np.random.default_rng(23883)
r=rng.uniform
def axis(d):return np.arange(round(S*d))/S
def sat(a):return np.clip(a,0,1)
def sm(a):
    x=sat(a);return x*x*(3.-2*x)
def norm(x):return x/max(np.sqrt(np.mean(x*x)),1.e-8)
def peak(x):return x/max(np.max(abs(x)),1.e-8)
def pink(t,hz):return norm(signal.lfilter([1],[1,-np.exp(-tau*hz/S)],rng.normal(size=len(t))))
def mode(x,hz,q):return signal.lfilter(*signal.iirpeak(hz,q,S),x)
def band(x,lo,hi):return signal.sosfilt(signal.butter(2,[lo,hi],fs=S,btype='band',output='sos'),x)
def smooth(x,hz):return signal.sosfilt(signal.butter(2,hz,fs=S,output='sos'),x)
def env(t,st=.03,en=.055):return sm(t/st)*sm((t[-1]-t)/en)
def panval(x):return (np.clip(x,-.9,.9)+1)*pi/4
def stereo(time,x,p):
    a=panval(p)
    for k,g in enumerate([np.cos(a),np.sin(a)]):
        i=round(time*S)+round(max(0,(1-2*k)*float(np.mean(p)))*S*.00048)
        if i>=N or i<0:continue
        mix[i:i+len(x),k]+=(g*x)[:N-i]
def new():return np.zeros((N,2),np.float32)

# Interruptions of contact by individual ridges and flecks of loose material.
# Use a sparse, damped sequence of slip impulses with variable density.
def dust(t,density=320,width=.0007):
    u=rng.normal(size=len(t))*(rng.random(len(t))<density/S)
    return norm(signal.lfilter([1],[1,-np.exp(-1/(S*width))],u))

# Body resonances lean into the handwheel's mandrel, thread, sleeve or bench.
# Friction is driven by the same rough excitations across all modal bands.
modes={
'shaft':(298,8.7,158,925,.48,.25),
'feed':(472,7.6,232,1360,.46,.30),
'dial':(791,9.1,391,1930,.36,.33),
'thread':(585,10.6,329,1510,.44,.37),
'slide':(285,4.7,173,910,.52,.25),
'wax':(927,3.9,466,2250,.15,.61),
'felt':(478,3.4,230,1210,.39,.26)}
def rub(start,d,kind,gain,p=0,speed=1,pressure=1,body=1,attack=.035,release=.055,angle=0):
    t=axis(d)
    h,q,sub,edge,sw,ew=modes[kind]
    rough=pink(t,1790)+.66*dust(t,470,.0005)+.37*dust(t,84,.0022)
    rough*=np.clip(1+.13*pink(t,30)+.12*pink(t,9),.36,2.)
    rough=np.tanh(rough*.54)
    low=mode(rough,sub*body,6.2)
    mid=mode(rough,h*body,q)
    top=mode(rough,edge*body,2.4)
    fibre=band(rng.normal(size=len(t))+.74*dust(t,1110,.00022),2400,9300)
    if kind=='wax':
        # Tiny clumps of short brittle scrapes follow the ribbon's changing load.
        grains=np.maximum(.03,.75+.28*pink(t,24)+.37*pink(t,7))
        top*=grains
        fibre*=grains
        edge2=norm(band(dust(t,330,.00031),1150,4200))
        fibre+=.86*edge2
    motion=np.clip(speed,.15,1.75)
    x=(norm(low)*sw+norm(mid)*.72+norm(top)*ew*motion**.5+
        norm(fibre)*(.34 if kind=='wax' else .088)*motion)
    if kind=='wax':
        # Dry flaking over intermittent, airy ribbon noise. Avoid continuous
        # motor-like low modes. Narrow fractures carry the transients.
        gate=np.clip(.39+.31*pink(t,4)+.18*pink(t,17),.07,1.23)
        x=(.15*norm(mid)+.29*norm(top)+.48*norm(fibre)+.58*norm(edge2))*gate
        x=4.1*np.tanh(norm(band(x,850,8200))/4.1)
    if kind in ['shaft' ,'dial','feed']:
        phi=tau*np.cumsum(np.broadcast_to(speed,t.shape))/S+angle
        x*=.79+.16*np.cos(phi-.42)+.42*(.5+.5*np.sin(phi))**16
    x=norm(x)*env(t,attack,release)*pressure
    if kind=='wax':x=5.7*np.tanh(x/5.7)
    stereo(start,x*gain,p)
def impact(start,gain,mass,p=0,hard=.55,kind='polymer'):
    """Strike excites inharmonic flexural modes, edge fibres and a short bench tail."""
    t=axis(.21)
    if kind=='wax':
        hz=r(521,647); decay=.0069; hard=.24; ratios=[1,1.451,2.63,3.34,4.92]
    elif kind=='chip':
        hz=r(1580,2380);decay=r(.0013,.0028);ratios=[1,1.88,2.81,3.37,4.60]
    elif kind=='bed':
        hz=r(214,255);decay=.023;ratios=[1,1.358,2.84,4.63,6.94]
    else:
        hz=1050*.236**mass*r(.932,1.076);decay=(.0058+.0095*mass);ratios=[1,1.73,3.16,3.84,5.31]
    modesum=np.zeros_like(t)
    for f,level,tail in zip(ratios,[.87,.62,.46,.35,.31],[1.,.73,.51,.31,.18]):
        modesum+=np.sin(tau*hz*f*t+r(-.44,.44))*np.exp(-t/(decay*tail))*level*r(.64,1.12)
    onset=band(rng.normal(size=len(t)),hz*.73,min(14000,2400+11400*hard))
    x=(modesum+onset*(.73+.86*hard)*np.exp(-t/(.0012+decay*.16)))*sm(t/.00041)
    if kind!='chip':
        desk=.32*np.sin(tau*154*t)*np.exp(-t/.023)+.41*np.sin(tau*97*t)*np.exp(-t/.031)
        x+=desk*mass*sm(t/.0015)
    stereo(start,gain*peak(x),p)
def grip(t,p,amt=1):
    rub(t-.055,.15,'felt',.016*amt,p,attack=.04)
    impact(t,.174*amt,.48,p,.43)
    impact(t+.023,.058*amt,.29,p,.25)
def crank(a,b,amp,speed,pan=-.32,stress=0):
    t=axis(b-a);u=t/(b-a)
    rate=np.interp(u,*speed) if isinstance(speed,tuple) else speed
    rate=rate*(1+.04*np.sin(t*6.15)+.028*np.sin(t*9))
    for k in range(2):
        press=(.69+.065*pink(t,3))*(1+stress*u*u)
        rub(a,b-a,'shaft',amp*.81,pan+.15*k,rate,press,.95+.13*k,.054,.032,k*.35)
    # The parting line moves through the journal once per turn.
    turns=np.cumsum(rate)/S
    for i in np.flatnonzero(np.diff(np.floor(turns+.53))>0):
        w=amp*(1+stress*u[i]**2)
        rub(a+t[i]-.041,.09,'thread',w*.65,pan,body=.73,attack=.027,release=.061)
        impact(a+t[i],w*r(1.25,2.4),.32,pan,.26)
def plane(a,b,amp,pan,force,rpm,tail=.03):
    t=axis(b-a);u=t/(b-a)
    strength=np.interp(u,*force)
    speed=np.interp(u,*rpm)
    angle=tau*np.cumsum(speed)/S
    amount=1+.19*np.cos(angle+.8)+.078*np.sin(angle*2.6)+.057*np.sin(angle*4.2)+.088*pink(t,5)
    x=pan+.075*np.cos(angle)
    rub(a,b-a,'wax',amp,x,speed,strength*amount,release=tail)
    rub(a,b-a,'felt',amp*.19,x+.03,speed,strength*amount,body=.83,release=tail)
    for h in np.cumsum(r(.066,.243,150)):
        if h>b-a-.10:break
        f=strength[round(h*S)]
        if f<.1:continue
        q=pan+r(-.15,.15)
        release=a+h
        rub(release-.021,.047,'wax',r(.5,1.)*amp*f,q,1.15,body=r(1.11,1.90),attack=.019,release=.024)
        impact(release,.060*f,.08,q,.4,'chip')
        fall=release+r(.092,.25)
        impact(fall,.032*f,.1,q+r(-.06,.06),.37,'chip')
        if rng.random()<.59:impact(fall+r(.016,.052),.015*f,.08,q,.25,'chip')

# The final edit uses only assembly and print cues from the 80s clock.
bench=new()
# Apply the workshop's contact model to the time remapped release & assembly.
from scipy.ndimage import gaussian_filter1d
mix=new()
for arc in clock['assembly']:
    start=arc[0][0];end=arc[-1][0];duration=end-start
    t=axis(duration)
    for typ in ('thread','slide'):
        knots=np.zeros((round(150*duration)+1,4))
        for sec,k,pressure,speed,p,size in contacts:
            if k==typ and start<=sec<=end:knots[round((sec-start)*150)]=[pressure,speed,p,size]
        knots=gaussian_filter1d(knots,1.66,axis=0)
        power,speed,p,mass=[np.interp(t,np.arange(len(knots))/150,curve) for curve in knots.T]
        if typ=='thread':
            # A little eccentricity travels with rotation under load.
            rotation=np.cumsum(speed/(1.08-speed)*6.)/S
            power*=.83+.17*np.sin(rotation*tau)+.11*np.sin(rotation*2*tau+1.1)
        rub(start,duration,typ,.105,p*1.17,speed+.32,power)
    for sec,k,pressure,speed,p,size in contacts:
        if not start<=sec<=end or k not in ['seat','release']:continue
        g=pressure*(.84 if k=='seat' else 1.21)
        impact(sec,g,size,p,.52)
        impact(sec+r(.004,.022),g*.33,.23+.64*size,p+r(-.05,.05),.28)
        if size>.5:impact(sec+.007,g*.33,.8,p*.83,.31,'bed')
impact(75,.42,.87,-.03,.51,'bed')
impact(75.007,.24,.58,.08,.56)
impact(75.031,.078,.27,.03,.31)
joints=mix

# Loose pieces arrive on textured plates at the end of the checked flight.
mix=new()
land=clock['land']
for i in range(27):
    when=land+np.clip(rng.normal(.006,.023),-.044,.067)
    mass=r(.1,.89)
    loc=r(-.73,.73)
    impact(when,.032+mass*.067,mass,loc,.57)
    if i<9:impact(when+.031,.027,.19,loc,.35)
impact(land,.295,.89,-.1,.31,'bed')
for a,d,w in [(53.81,4.98,.0054),(67.78,1.90,.012)]:
    for sign in [-1,1]:
        t=axis(d)
        # Diffuse air displaced by arrays of parts. Wide and quiet.
        m=sm(t/d);window=np.sin(pi*t/d)**2
        stereo(a,norm(band(pink(t,395),98,1680))*w*window,sign*m*.82)
        rub(a+.07,d-.07,'felt',w*.77,sign*.53,body=.52,attack=d*.34,release=d*.6)
for p in (-.4,-.27,.16,.5):
    rub(67.754+r(0,.054),.148,'thread',.015,p,attack=.013,release=.123)
    impact(67.758+r(0,.023),.102,.45,p,.31)

# Accelerating printer-head passes. A pulse train from a virtual stepper drives
# belt and case modes at low level over a fine staccato texture of extrusion.
def pass_head(a,d,g,pan,rate):
    t=axis(d);x=t/d
    v=sm(x/.24)*sm((1-x)/.26)
    pulses=np.cumsum((v*.97+.03)*rate*(1+.012*pink(t,18)))/S
    excitation=np.diff(np.floor(pulses),prepend=0)*(1+.14*pink(t,170))
    impulse=band(excitation,123,2990)
    body=norm(mode(impulse,458,6))+.51*norm(mode(impulse,1333,3.3))
    motion=norm(band(pink(t,670),170,3400))
    nozzle=norm(band(dust(t,1437,.00022),1750,7380))
    x=norm(.25*body+motion+.30*nozzle)
    stereo(a,x*g*(.41+.59*v)*env(t,.023,.021),pan*(sm(t/d)*2-1))
    impact(a+d-.009,g*2.4,.32,pan,.26)
for j,count in enumerate((2,2,3,3,4,5)):
    for i in range(count):
        d=1.25/count
        a=60+j*1.25+i*d
        pan=(-1)**(i+j)*.42
        pass_head(a,d*.96,.0175+r(0,.006),pan,195+31*j+r(-23,23))
        if i==0:impact(a,.097,.36,pan,.37)
plates=mix
mix=new()
for p in [-.82,.82]:
    t=axis(80)
    x=norm(band(pink(t,87),69,1980))
    stereo(0,x*env(t,.21,1.94)*.00095,p)
dry=bench+joints+plates+mix
del mix
# Compact stereo control room. Discrete desktop and walls first, then
# a short decorrelated tail filtered progressively darker. Preserve attack.
room=np.zeros_like(dry)
for ear in range(2):
    t=axis(.64)
    tail=norm(band(rng.normal(size=len(t)),113,6300))*np.exp(-t/.057)*sm((t-.011)/.022)
    tail*=.135/np.linalg.norm(tail)
    for delay,amp in [(.00312,.092),(.00973,-.076),(.01323,.058),(.02181,.051),(.02713,-.036)]:
        tail[round((delay+r(-.00032,.00032))*S)]+=amp
    incident=.79*dry[:,ear]+.41*dry[:,1-ear]
    room[:,ear]=signal.oaconvolve(incident,tail)[:N]
master=signal.sosfilt(signal.butter(2,53,btype='highpass',fs=S,output='sos'),dry+room,axis=0)
def measure(x):
    ans=subprocess.run(['ffmpeg','-v','info','-nostats','-f','f32le','-ar',str(S),'-ac','2','-i','-','-af','loudnorm=I=-24:TP=-3:LRA=12:print_format=json','-f','null','-'],input=x.astype('<f4').tobytes(),capture_output=True,check=True)
    stats=json.loads(re.search(r"\{[^{}]*input_i[^{}]*\}",ans.stderr.decode())[0])
    return float(stats['input_i']),float(stats['input_tp'])
# Match the score. Keep cut-in and cut-out tactile, leave space for piano.
def ride(x,points):
    u=np.interp(np.arange(len(x))/S,*zip(*points))
    x*=10**(u[:,None]/20)
db=2.8
ride(master,[(0,-4.5),(4.65,-4.5),(5,0),(17.38,0),(17.45,-2),(20,-2),(22.5,-3.5),
             (22.75,-3.5),(29.86,-3.5),(30,0),(32.12,0),(32.44,-3.5),(38.51,-3.5),(38.71,0)])
lufs,tp=measure(master)
master*=10**(db/20)
wavfile.write('foley.wav',S,master.astype('float32'))
print(f'Foley, 48 kHz stereo, {len(master)/S:.3f}s. {lufs+db:.1f} LUFS, {tp+db:.1f} dBTP')
for a,b in zip((0,5,12.5,17.5,22.5,30,31.25,38.75,40,52.5,60,67.5,70,75),(5,12.5,17.5,22.5,30,31.25,38.75,40,52.5,60,67.5,70,75,80)):
    x=master[round(a*S):round(b*S)]
    print(f'{a:5} — {b:5} RMS {10*np.log10(np.mean(x*x)):5.1f} peak {20*np.log10(np.max(abs(x))):5.1f}')
