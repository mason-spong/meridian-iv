"""The audio primitives used by Escapement, extracted from Lake Studio."""
import random
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import butter, sosfilt, oaconvolve
rate=48000
meter=pyln.Meter(rate)
pi=np.pi
tau=pi*2

def n(s):return int(round(rate*s))
def filt(x,lo=30,hi=11500,order=2):
    return sosfilt(butter(order,[lo,hi],btype='bandpass',fs=rate,output='sos'),x,axis=0).astype('f')
def gain(x,db):return x*10**(db/20)
def loudness(x):
    return meter.integrated_loudness(x)
def match(x,db):
    l=loudness(x)
    return gain(x,db-l) if np.isfinite(l) else x
def put(result,x,sec,pan):
    i=n(sec)
    if i<0:x=x[-i:];i=0
    if i>=len(result):return
    count=min(len(x),len(result)-i)
    if count<=0:return
    c=result[i:i+count]
    c[:,0]+=x[:count]*np.sqrt(1-pan)
    c[:,1]+=x[:count]*np.sqrt(1+pan)
def room(x,rt,amount):
    t=np.arange(n(rt),dtype='f')/rate
    sweep=np.minimum(1,t*21)*np.exp(-6.91*t/rt)
    out=np.zeros_like(x)
    for ch in range(2):
        tail=filt(rng.standard_normal(len(t),dtype='f'),145,5700)*sweep
        tail/=np.sqrt(np.sum(tail*tail))
        for j in range(7):
            tail[n(random.uniform(.017,.086))]+=random.uniform(-.32,.32)
        dry=x[:,ch];diffuse=.64*dry+.36*x[:,1-ch]
        out[:,ch]=dry+amount*oaconvolve(diffuse,tail)[:len(x)]
    return out
def echo(x,sec,amount):
    out=x.copy()
    for k in range(1,5):
        j=n(sec*k)
        if j>=len(out):break
        out[j:]+=filt(x[:-j,::-1] if k%2 else x[:-j],260,4600)*amount**k
    return out
