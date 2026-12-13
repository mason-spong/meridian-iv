from pathlib import Path
import os,sys,random,math
os.chdir(Path(__file__).parent)
import rack as lake
import numpy as np,soundfile as sf
from scipy import signal as sg
rng=lake.rng=np.random.default_rng(77)
random.seed(22)
U=rng.uniform
N=60*48000
t=np.arange(N)/48000
tau=np.pi*2
def read(k):return sf.read(k+'.wav',dtype='float32')[0]
def band(x,a,b):return lake.filt(x,a,b,3)
def smooth(x):
    x=np.clip(x,0,1);return x*x*(3-2*x)
def axis(d):return np.arange(round(48000*d))/48000
def norm(x):return x/np.sqrt(np.mean(x*x)+1e-12)
def peak(x):return x/np.max(abs(x))
def window(x,a,b):return smooth(x/a)*smooth((x[-1]-x)/b)
def ride(points):return np.interp(t,*zip(*points))[:,None]
def mix(m):return sum(read(x)*v for x,v in m.items())
# Tailored electronic percussion on missed divisions of the 6/4 figure.
def details():
    out=np.zeros((N,2),dtype='f')
    def tick(s,g,p,hz):
        x=axis(.18)
        y=norm(band(rng.normal(size=len(x)),hz*.88,hz*1.76))*.58
        for i,(k,v) in enumerate([(1,.66),(1.62,.38),(2.73,.21),(3.12,.105)]):
            y+=v*np.sin(tau*k*hz*(x+.00019*np.sin(230*x))+.33*i)*np.exp(-x*22*i)
        y*=smooth(x/.00042)*np.exp(-x*U(83,167))
        lake.put(out,peak(y)*g,s,p)
    def rotor(s,n,g,p,d=.33):
        f=440*2**((n-69)/12);x=axis(d)
        ph=tau*f*(x+.00091*(1-np.exp(-x*139)))
        y=np.sin(ph+2.68*np.exp(-28*x)*np.sin(ph*2+.19))+.52*np.sin(2.004*ph+.6)
        y=band(np.tanh(y*1.31),75,2800)
        lake.put(out,y*window(x,.002,d*.55)*np.exp(-4*x/d)*g,s,p)
    def strain(s,d,n,g):
        f=440*2**((n-69)/12);x=axis(d);u=x/d
        for sign in [-1,1]:
            ph=tau*np.cumsum((1+.005*sign)*f*2**(u**3*0.19))/48000
            y=np.sin(ph+(1+2*u**2)*np.sin(ph*1.996))+.4*np.sin(ph*3.01)
            y=band(np.tanh(y*1.31),80,2300)
            lake.put(out,y*window(x,d*.83,d*.12)*g,s,.44*sign)
    for b,j in enumerate([26,26,26,29,26,26,26,26,26,26,22,24,29,31,22,24,26,26,22,24,22,24]):
        base=b*2.5
        if b in [0,6,7,13,14,15]:continue
        for i in ([5,10] if b in [1,2,16] else [1.5,3,5,7.5,10,11.5]):
            s=base+i*5/24
            if s<4.9 or s>=54.9:continue
            tick(s,.144 if i in [3,10] else .063,U(-.51,.51),U(1500,2800))
            if i in [3,11.5]:tick(s+.026,.062,U(-.42,.42),U(1180,2110))
        for i,n in [(2,19),(5.5,12),(8,24),(10.5,19)]:
            s=base+i*5/24
            if s<5 or s>54.91:continue
            if b in [12,20,21,16] and i!=5.5:continue
            rotor(s,j+n,.195 if i!=8 else .125,U(-.41,.41))
    for end,d,k in [(3.125,1.24,38),(6.877,.64,33),(15,1.18,38),(18.75,.67,38),(20,.65,26),(32.5,1.93,29),(39.19,2.62,36),(50,2.45,34),(55,1.52,33)]:
        strain(end-d,d,k,.047)
        for i in range(5):
            tick(end-.075*.72**i,.068,.33*math.cos(i),800+i*453)
    return lake.room(lake.echo(out,.3125,.16),1.05,.32)

music=mix(dict(bows=.59,air=.81,punch=1.28,low=1.11,metal=.83))
music+=read('wood')*ride([(0,.74),(10,.74),(15,.82),(18.8,.82),(22,.99),(30,.92),(48,1.05),(54,.88)])
music+=details()*.96

music*=ride([(0,.68),(1.9,.94),(5,1),(12,1),(14.94,.97),(15,.02),(16.158,.015),(16.25,1.02),(18.53,1),(18.75,.26),(19.55,.22),(19.96,1.05),(22,1.05),(32,.84),(33,1),(38.35,1),(39.2,.24),(39.91,.26),(40.04,1.24),(42.25,1.1),(48,1),(50,.94),(54,.85),(55,1),(58,1),(60,0)])
music=band(music,30,15800)
music=lake.match(music,-16.65)
# Retain the original release, landing and print effects only.
old=read('../sound/foley')
fx=np.zeros((N,2),dtype='f')
fx[20*48000:]=old[40*48000:]*ride([(20,0),(20.055,1.19),(25,1.1),(36,1),(39,1.3),(39.65,1),(39.97,.155),(47.42,.155),(47.7,1.21),(55,1.09),(59.88,1),(60,0)])[20*48000:]
def add(s,y,g,p=0):lake.put(fx,y*g,s,p)
def touch(s,g,p=0,f=377,tail=.014):
    x=axis(.25)
    y=sum(np.sin(tau*f*k*x+U(-.44,.44))*a*np.exp(-x/tail/d) for a,k,d in [(1,1,1),(.45,1.68,.77),(.31,2.78,.47),(.21,4.27,.32)])
    y+=.39*np.sin(tau*149*x)*np.exp(-x/.023)
    # Soft front on the body and one very short, higher contact at the shoulder
    z=norm(band(rng.normal(size=len(x)),f*1.05,min(9300,4.4*f)))
    y+=z*np.exp(-x/.0028)*.94
    y+=.59*np.sin(tau*f*.62*x)*np.exp(-x/.0085)
    add(s,peak(y)*smooth(x/.00038),g,p)
def wheel(a,d,hz=.99):
    x=axis(d)
    phase=hz*tau*x
    # Soft bushing pressure plus very quiet spokes.
    y=norm(band(rng.normal(size=len(x)),152,364))
    y+=.39*norm(band(rng.normal(size=len(x)),450,706))
    y*=.61+.31*np.cos(phase)+.11*np.sin(phase*6.1)
    add(a,y*window(x,.14,.1),.007,-.23)
    for e in np.arange(.19,d,.5/hz):touch(a+e,.024,-.33,U(277,346),.009)
def peel(s,d,pan,level):
    x=axis(d);q=x/d
    # Compliant contact, bending then separating. Muted low-mid resonance,
    # no grain train or broadband dust layer.
    ph=np.cumsum(283-77*q+32*np.sin(np.pi*q))/48000*tau
    press=np.sin(np.pi*q)**1.38*(.74+.26*smooth((q-.5)/.3))
    y=norm(band(rng.normal(size=len(x)),352,842))
    y+=.35*norm(band(rng.normal(size=len(x)),801,1520))
    y+=.34*np.sin(ph)+.31*np.sin(1.62*ph+.1)
    add(s,y*press,level,pan)
    touch(s+d*.83,level*1.12,pan,U(370,580),.005)
wheel(0,1.85,.42);wheel(6.86,8.14);wheel(16.26,2.48)
for a,d in [(0,1.875),(11.23,2.48),(17.47,1.25)]:
    for k in np.arange(a,a+d-.14,.421):
        peel(k,min(U(.34,.67),d+a-k),U(-.17,.17),U(.012,.0175))
for a,g,p in [(1.77,.024,.18),(6.65,.074,-.46),(6.876,.112,-.4),(8.81,.089,.3),(10.635,.075,-.15),(11.2,.049,.22),(12.59,.03,.13),(14.998,.22,.21),(15.022,.082,-.1),(15.781,.044,.29),(16.226,.081,.35),(16.283,.066,-.21),(18.727,.11,0),(19.774,.071,.33)]:
    if a in (6.65,6.876,8.81,10.635):g*=1.77
    touch(a,g*1.23,p,U(310,483),.009);touch(a+.011,g*.77,p,U(840,1480),.005)
    if a==14.998 or a>18.7:
        touch(a+.005,.118,p,161,.033)
        touch(a+.023,.068,p,580,.009)
for a,p in [(19.166,-.34),(19.18,.29),(19.833,-.5)]:
    touch(a,.14,p,U(216,258),.023);touch(a+.004,.08,p,618,.006)
for s in (8.84,9.16,9.55,9.93,10.14):
    touch(s,.041,.18,U(781,987),.006)
for s in (15.69,15.855,15.951,16.054):
    touch(s,.027,-.12,U(436,778),.008)
fx[:960000]=lake.room(fx[:960000],.43,.135)
sf.write('newFX.wav',fx,48000,subtype='FLOAT')
sf.write('score.wav',music,48000,subtype='FLOAT')
total=lake.match(music+fx,-15.3)
# Soft peak control
knee=.64
total=np.sign(total)*(np.minimum(abs(total),knee)+.209*np.tanh(np.maximum(abs(total)-knee,0)/.209))
print('LUFS',*[round(lake.loudness(x),2) for x in (music,fx,total)],'peak',abs(total).max())
sf.write('base.wav',total,48000,subtype='PCM_24')
