"""Escapement / through-composed score for the sixty-second cut."""
import sys,os,math,random,glob,re
from pathlib import Path
os.chdir(Path(__file__).parent)
import rack as lake
import numpy as np,soundfile as sf
from scipy import signal as sg
R=48000
N=60*R
tau=np.pi*2
rng=lake.rng=np.random.default_rng(740)
random.seed(222)
U=rng.uniform
def buf():return np.zeros((N,2),'f')
def timeline(d):return np.arange(round(d*R))/R
def hz(n):return 440*2**((n-69)/12)
def smooth(t):
    t=np.clip(t,0,1);return t*t*(3-2*t)
def norm(x):return x/max(.000001,np.sqrt(np.mean(x*x)))
def peak(x):return x/(abs(x).max()+1e-7)
def env(t,a,r):return smooth(t/a)*smooth((t[-1]-t)/r)
def band(x,lo,hi):return lake.filt(x,lo,hi,3)
def add(out,x,b,vol,p=0):
    if x.ndim==1:lake.put(out,x*vol,b,p);return
    a=round(R*b)
    if a<0:x=x[-a:];a=0
    x=x[:len(out)-a,:]
    out[a:a+len(x)]+=x*(vol*np.sqrt([1-p,1+p]))
def curve(z,pts):return np.interp(z,*zip(*pts))
def save(name,x):sf.write(name+'.wav',x,R,subtype='FLOAT')
low,wood,bows,air,metal,punch=[buf() for _ in range(6)]
bank={}
for f in sorted(glob.glob('chairs/*.wav')):
    key=Path(f).name[:2]
    note,sharp,oct,v=re.search(r'_([A-G])(#?)(\d)_v(\d)',f).groups()
    k=24+12*int(oct)+'C D EF G A B'.index(note)+bool(sharp)
    bank.setdefault(key,[]).append((k,int(v),f))
cache={}
def live(key,time,n,d,g,at=.08,rel=.12,pan=None,br=1,sh=0):
    k,v,f=min(bank[key],key=lambda x:abs(x[0]-n)+.32*abs(x[1]-br)+U(0,.24))
    if f not in cache:
        x,s=sf.read(f,dtype='float32',always_2d=True)
        a=np.where(np.max(abs(x),axis=1)>abs(x).max()*.045)[0][0]
        x=x[max(0,a-340):];cache[f]=(x,s)
    x,s=cache[f];rate=s/R*2**((n-k+U(-.027,.027))/12)
    short=key[-1]=='p'
    t=timeline(min((len(x)-1)/rate/R,d))
    pos=np.arange(len(t))*rate
    if not short:pos+=np.sin(t*U(2,4))*1.3
    y=np.stack([np.interp(pos,np.arange(len(x)),c) for c in x.T],axis=1)
    y=y if y.shape[1]==2 else np.repeat(y,2,axis=1)
    y=band(y,45 if key[0] in 'bc' else 128,8500)
    scale=np.quantile(np.sqrt((y[:len(y)//400*400].reshape(-1,400,2)**2).mean(axis=(1,2))),.91)
    y/=scale+1e-7
    mid=y.mean(axis=1,keepdims=True);y=.66*y+.34*mid
    if short:amp=env(t,.003,min(.13,d*.44))*(.75+.25*np.exp(-t*14))
    else:amp=env(t,at,rel)*(1-sh+sh*smooth(t/d))
    if pan is None:pan=dict(c=.2,a=-.09,v=-.32,b=.06)[key[0]]
    add(wood if short else bows,y*amp[:,None],time,g,pan+U(-.1,.1))
def pluck(s,n,g,p,dec=.21,rev=False):
    t=timeline(min(dec*6,3.6));f=hz(n)
    env1=np.exp(-t/dec)
    # A struck cylinder and its damped sympathetic fifth.
    y=np.zeros_like(t)
    for rt,a,ta in [(1,1,1),(2.002,.52,.52),(3.006,.32,.43),(4.94,.22,.18),(6.13,.09,.14),(9.17,.062,.08),(1.501,.12,1.05)]:
        if f*rt>14000:continue
        y+=a*np.sin(tau*f*rt*(t+.00052*(1-np.exp(-60*t)))+U(-1,1))*np.exp(-t/dec/ta)
    y*=env(t,.0025,.065)
    add(metal,y[::-1] if rev else y,s-len(y)/R if rev else s,g,p)
def pulse(s,n,d,g,drive=1):
    t=timeline(d);f=hz(n)
    phase=tau*f*(t+.004*(1-np.exp(-t*116)))
    y=np.sin(phase+.27*np.sin(phase*2)*np.exp(-6*t))
    y+=.42*np.sin(phase*2+.1)+.26*np.sin(phase*3-.8)+.08*np.sin(phase*5)
    y=np.tanh(drive*y)*env(t,.009,min(d*.48,.17))*(.68+.32*np.exp(-t*13))
    add(low,y,s,g)
def knock(s,g,kind=0,p=0):
    t=timeline(.61)
    if kind==0:
        ph=tau*(48*t+31*.044*(1-np.exp(-t/.044))+103*.007*(1-np.exp(-t/.007)))
        y=np.tanh(1.55*np.sin(ph)+.15*np.sin(ph*2))*np.exp(-t*10)
    else:
        f=[0,177,680,1150][kind]*U(.94,1.06)
        y=sum(a*np.sin(tau*f*k*t+U(-1,1))*np.exp(-t*k**.7*(30+13*kind)) for a,k in [(1,1),(.62,1.54),(.42,2.45),(.21,3.44)])
        y+=norm(band(rng.normal(size=len(t)),400,4700))*.26*np.exp(-t*(80+50*kind))
    add(punch,peak(y)*env(t,.0007,.022),s,g,p)
def arc(a,b,n,g,up=0,sh=.3,p=0):
    # Draw harmonics out of a slow detuned comb, spatial motion independent of violin seats.
    t=timeline(b-a);u=t/(b-a)
    for side in [-1,1]:
        f=hz(n)*2**((up*smooth(u)+.058*side+.017*np.sin(3*t))/12)
        phase=tau*np.cumsum(f)/R
        y=sum(np.sin(phase*k+U(0,tau)+.42*np.cos(.66*k*t))*(.58+.42*np.sin(1.22*k*t+side))/k**1.15 for k in [1,2,3,4,6,7,9,12])
        amp=env(t,(b-a)*sh,(b-a)*(.92-sh))
        add(air,norm(y)*amp,a,g,p+side*.63)
# Prelude / A single ring of brass, intake, first motion.
arc(0,5.9,38,.089,0,.42)
arc(.25,3.16,62,.046,7,.8)
live('bs',.03,38,3.39,.17,.8,.54,sh=.48)
live('vt',.62,76,2.54,.047,1.95,.14)
pluck(.13,86,.11,.28,.52);pluck(1.875,81,.22,-.32,.33)
pluck(2.30,76,.112,.45,.22);pluck(3.1,74,.114,.23,.32,True)
for a,n,g,d in [(3.125,26,.61,1.36),(5,26,.46,.59),(5.836,33,.34,.31),(6.875,26,.54,.64),(7.5,26,.4,.38),(8.333,33,.41,.33),(8.75,29,.49,.87),(10,24,.47,.56),(11.25,26,.54,.42),(12.5,26,.58,.45),(13.125,27,.44,.42),(13.75,26,.57,.56)]:
    pulse(a,n,d,g,1.3)
    knock(a,g*.8)
for a,n,d,g in [(2.91,50,3.81,.17),(3.28,57,3.48,.108),(4.4,64,2.086,.095),(5.0,65,1.49,.11),(6.69,50,2.08,.14),(8.46,53,1.74,.16),(9.87,52,1.51,.15),(11.02,50,3.91,.18),(12.5,57,2.45,.148)]:
    live('cs' if n<58 else 'as',a,n,d,g,.31,.22,sh=.22)
for a,n in [(3.127,38),(5,45),(5.835,50),(6.875,38),(7.5,45),(7.91,50),(8.335,52),(8.75,41),(9.38,48),(10,40),(10.63,52),(11.25,38),(11.88,45),(12.5,50),(13.13,52),(13.75,53),(14.16,57),(14.58,64)]:
    live('cp' if n<58 else 'ap',a-.022,n,.45,.22 if n<50 else .142,br=2)
for a,n in [(6.875,74),(7.5,81),(7.916,76),(8.75,77),(10,76),(10.625,72),(11.25,74),(12.5,69),(13.125,70),(13.75,76),(14.16,77),(14.58,81)]:
    pluck(a,n,.138,U(-.62,.62),.14)
live('vt',11.45,69,3.55,.12,2.84,.1,sh=.35)
arc(12.3,15,45,.092,12,.83)
# The silhouette freezes. A lone pickup answers it, returning with tension.
pluck(16.25,81,.105,.3,.39)
for a,n in [(16.25,38),(16.875,45),(17.5,50),(17.92,52),(18.13,53),(18.33,57)]:
    live('cp',a-.025,n,.49,.216,br=2)
pulse(16.25,26,1.23,.53);knock(16.25,.49)
live('vt',16.23,76,2.51,.131,1.78,.17)
arc(16.22,18.73,38,.122,12,.7)
pluck(18.695,88,.13,.52,.4);pluck(20,69,.22,-.45,.26,True)
# 6/4, 144 bpm. An asymmetrical mechanism under the bowed line.
beat=5/12
chords=[
 (26,[38,45,50,52,57,64],[50,57,65,76]),
 (26,[38,50,45,53,57,62],[50,57,65,74]),
 (22,[34,41,46,48,53,62],[46,53,62,69]),
 (24,[36,43,48,50,55,64],[48,55,64,67]),
 (29,[41,48,53,55,60,64],[53,60,65,69]),
 (31,[43,50,55,57,62,69],[55,62,70,74]),
 (22,[34,46,53,57,60,65],[46,58,65,77]),
 (24,[36,43,48,55,62,67],[48,55,67,79])]
for j,(root,fig,h) in enumerate(chords):
    a=20+j*2.5
    for b in [0,3,4.5][:2+(j%2)]:
        if j==7 and b>0:continue
        pulse(a+b*beat,root,.76 if b==0 else .4,.58 if b==0 else .39,1.2)
        knock(a+b*beat,.54 if b==0 else .34)
    live('bp',a-.036,root+12,.7,.24,br=3)
    ix=[0,2,1,3,2,4,1,2,5,4,2,3] if j%2==0 else [0,2,3,1,2,5,0,4,3,2,4,5]
    for k,m in enumerate(ix):
        if (j==0 and k in [1,4,5,7,9,10]) or (j==1 and k in [1,4,7]) or (j>=5 and k%3!=0) or (j==7 and k>3):continue
        n=fig[m]
        live('ap' if n>=54 else 'cp',a+k*beat/2-.027+U(-.009,.008),n,.34,.204 if k%3==0 else .104,br=2 if k%3==0 else 1)
    for k in [0,3,5,8,11]:
        if j>=5 or (j==0 and k<8):continue
        pluck(a+k*beat/2,fig[ix[k]]+24,.142 if k%3==0 else .071,U(-.67,.67),.076)
    if j<5:
        for k in [3,8,10.5]:knock(a+k*beat/2,.174 if k==3 else .11,1,U(-.45,.45))
    for i,n in enumerate(h):
        if j<2 and i>0 or j==2 and i>1:continue
        play='cs' if i<1 else 'as' if i==1 else 'vs'
        d=2.97 if j<7 else 1.96
        live(play,a-.31+U(-.072,.042),n,d,[.168,.121,.132,.099][i]*(.72 if j<4 else 1),.48,.46,br=2 if j>=5 else 1,sh=.38)
    if j>=4:arc(a-.5,a+2.68,root+24,.046,0,.46)
# Flight: sing through the high register in two unbroken motions
for a,n,d in [(30.84,69,1.87),(32.34,74,1.59),(33.65,76,1.34),(34.71,77,2.55),(36.9,81,1.31),(37.8,79,1.48)]:
    live('vs',a,n,d,.115,.42,.29,pan=.36,br=2)
arc(32.42,39.25,50,.067,12,.81)
# Plate landing. Tonal clicks stretch back into the handwheel.
for j,root in enumerate([26,26,22,24]):
    a=40+j*2.5
    notes=[62,69,76,77,81,86] if j!=2 else [58,65,69,74,77,81]
    for i in range(12):
        if i%3==1 and j<2 or j==0 and i%2 or j==3 and i>7:continue
        pluck(a+beat*i*.5,notes[[0,1,3,2,4,3,1,2,0,1,4,5][i]],.15 if i%3==0 else .08,.53*math.sin(i*1.36),.125)
    if j!=0:
        pulse(a,root,1.47,.5,1.31)
        live('cs',a-.26,root+24,2.78,.17,.6,.46)
        for k in [0,3,6,8]:
            live('cp',a+k*beat*.5-.018,root+12+([0,7,12,14][[0,3,6,8].index(k)]),.34,.16)
            knock(a+k*beat*.5,.25 if k==0 else .14,1,.21)
arc(40.0,45,62,.047,-12,.36)
arc(46.62,50,38,.103,19,.78)
live('vt',46.72,69,3.38,.163,2.32,.32)
for a,h in [(49.76,[46,53,62,69,77]),(52.25,[48,55,62,67,76]),(54.72,[38,50,57,62,76])]:
    for i,n in enumerate(h):live(['bs','cs','as','vs','vs'][i],a+U(-.07,.07),n,3 if a<54 else 4.56,[.181,.16,.122,.114,.085][i],.46,.52 if a<54 else 2.87,pan=[.03,.31,-.08,-.35,.37][i],br=2)
for a,n in [(50,22),(51.25,22),(52.5,24),(53.75,24),(55,26)]:
    pulse(a,n,.87 if a!=55 else 2.1,.52 if a!=55 else .67)
    knock(a,.46)
    for j in range(6 if a!=55 else 1):
        live('cp',a+j*.5*beat-.025,n+12+[0,7,12,14,19,12][j],.395,.22 if j==0 else .126,br=2)
for a,n,g in [(55,74,.23),(55.63,81,.12),(56.04,76,.149),(57.82,86,.182)]:
    pluck(a,n,g,U(-.38,.38),.59)
# Mix positions. Pull the entire room down at the stall.
wood=lake.room(wood,.97,.32)
metal=lake.room(lake.echo(metal,.3125,.29),2.24,.46)
bows=lake.room(bows,2.25,.55)
air=lake.room(air,3.3,.53)
punch=lake.room(punch,.54,.13)
for k,x in dict(wood=wood,metal=metal,bows=bows,air=air,punch=punch,low=low).items():
    save(k,x);print(k,lake.loudness(x))
