"""Replace only the new sequence, with the score on the original sample grid."""
import numpy as np,soundfile as sf,sys,json
from scipy import signal as sg
from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parent)
sys.path.insert(0,'score')
import rack as lake
sr=48000
n=20*sr
t=np.arange(n)/sr
def smooth(x):
 u=np.clip(x,0,1)
 return u*u*(3-2*u)
def env(a,b,r=.02,f=None):return (smooth((t-a)/r)*smooth((b-t)/(f or r)))[:,None]
def db(x):return 10**(x/20)
def level(points):return db(np.interp(t,*zip(*points)))[:,None]
def read(name):
 x,rate=sf.read(name+'.wav')
 assert rate==sr
 return x
score,old,master=[read('score/'+name) for name in ['score','newFX','base']]
trim=db(-15.3-lake.loudness(score+old))
# The first 210 frames use the opening, mount and crank angles.
frame=2000
cuts=[(6,45),(132,30),(210,90),(320,45)]
source=np.fromfile('sound/opening.f32',dtype='<f4').reshape(-1,2)
assert len(source)==16*sr
# Equal-power handles on jump cuts, no overlap at continuous frames.
raw=np.zeros((n,2))
pos=0
for j,(a,length) in enumerate(cuts):
    pre=0 if not j or sum(cuts[j-1])==a else 1536
    post=0 if j==len(cuts)-1 or a+length==cuts[j+1][0] else 1536
    q=source[a*frame-pre:(a+length)*frame+post].astype(float)
    if pre:q[:2*pre]*=np.sin(np.linspace(0,np.pi/2,pre*2))[:,None]
    if post:q[-2*post:]*=np.cos(np.linspace(0,np.pi/2,post*2))[:,None]
    raw[pos-pre:pos+length*frame+post]+=q
    pos+=length*frame
# Camera cuts to a crank already in motion. Lead from its own acceleration.
start=int(6.875*sr)
ramp=source[300*frame:303*frame]
u=smooth(np.linspace(-1,1,len(ramp)))[:,None]
raw[start:start+len(ramp)]=ramp*np.sqrt(1-u)+raw[start:start+len(ramp)]*np.sqrt(u)
raw[start-1536:start]=0
raw*=env(0,20,.016,.052)
# Keep the relative contour within each action. The stall, restart and two
# landing impacts have much sharper peaks than the moving contacts.
machine=raw*level([(0,6.8),(1.88,6.8),(6.8,12.5),(8.72,12.5),(8.86,13.5),(10.53,13.5),(10.68,9.2),(14.88,9.2),(14.99,5.2),(15.32,5.2),(15.67,7.3),(16.23,7.3),(16.48,9.0),(18.69,9.0),(18.92,6.8),(20,6.8)])
# UI-only tactile taps. No second loop for the spindle or the wax.
taps=old[:n]*(env(6.638,6.77,.009,.065)+env(16.214,16.27,.008,.02)+env(19.759,19.818,.01,.021))*.85
fx=machine+taps
# Ease the centre of the strings back when the wheel and the tool are engaged.
duck=env(-.12,2.12,.1,.31)+env(6.49,15.12,.4,.17)+env(16.10,18.99,.18,.3)
m=score[:n]
mid=sg.sosfiltfilt(sg.butter(2,[255,1530],fs=sr,btype='bandpass',output='sos'),m,axis=0)
music=m*(1-.155*duck)-mid*.19*duck
x=(music+fx)*trim
k=.64
x=np.sign(x)*(np.minimum(abs(x),k)+.209*np.tanh(np.maximum(abs(x)-k,0)/.209))
mix=master.copy()
assert np.isfinite(x).all()
blend=smooth((20-t)/.055)[:,None]
mix[:n]=master[:n]*(1-blend)+x*blend

mount=np.fromfile('sound/mount.f32',dtype='<f4').reshape(-1,2)
assert len(mount)==6*sr
gain=np.interp(np.arange(len(mount))/2000,[76,89,98,99,102,111,114,119],[6,6,6,4,5,5,4,4.5])
fx[:len(mount)]+=mount*gain[:,None]
mix[:len(mount)]+=mount*(gain*1.15)[:,None]
raw=np.zeros_like(fx)
raw[420000:]=np.fromfile('sound/shop.f32',dtype='f').reshape(-1,2)[:540000]
# The in-browser compressor has a 6 ms lookahead delay. Correct it once
# on this stem so the thread-flank impulse stays on the middle subdivision.
raw[:-288]=raw[288:].copy()
raw*=level([(8.75,13.6),(9.96,13.6),(10.10,7.8),(11.22,7.8),(11.42,11.3),(12.9,11.3),(13.2,8.9),(13.72,8.9),(13.85,7.2),(14.92,7.2),(15.04,6.8),(15.27,3.7),(15.4,4.3),(15.58,6.4),(15.62,10.3),(15.65,10.3),(15.73,6.1),(16.19,6.1),(16.32,7.6),(18.65,7.6),(18.78,6.8),(20,6.8)])
raw*=env(8.70,20,.02,.052)
u=smooth((t-8.75)/.052)[:,None]
fx=fx*np.sqrt(1-u)+raw*np.sqrt(u)
duck=env(6.49,15.12,.4,.17)+env(16.10,18.99,.18,.3)
m=score[:n]
mid=sg.sosfiltfilt(sg.butter(2,[255,1530],fs=sr,btype='bandpass',output='sos'),m,axis=0)
music=m*(1-.155*duck)-mid*.19*duck
x=(music+fx)*trim
k=.64
x=np.sign(x)*(np.minimum(abs(x),k)+.209*np.tanh(np.maximum(abs(x)-k,0)/.209))
blend=env(8.75,20,.006,.055)
mix[:n]=mix[:n]*(1-blend)+x*blend
assert np.isfinite(mix).all() and len(mix)==sr*60 and abs(mix).max()<1
for name,data in [('mix',mix),('fx',fx)]:
 print(name,lake.loudness(data),np.abs(data).max(),trim)
 sf.write('out/'+name+'.wav',data,sr,subtype='PCM_24')
