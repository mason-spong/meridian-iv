"""Loose six-position stop for the longitudinal dial. Remove before turning 41."""
from core import *

def wheel_key():
 # Pins fit the unmodified pair of web holes below the hub. The toes flank
 # the two side walls of the fixed sight. Back face lies flat on the plate.
 z=34-17.5*sqrt(3)/2
 y=-58
 body=ex([(y+v,w) for v,w in [(-14.8,.4),(14.8,.4),(14.8,21.4),(11.4,24.8),
                               (6.5,24.8),(3,21.3),(-3,21.3),(-6.5,24.8),
                               (-11.4,24.8),(-14.8,21.4)]],305.4,311.4)
 body-=ex([(y-3.2,16),(y+3.2,16),(y+3.2,10.8),(y,7.6),(y-3.2,10.8)],305,312)
 for j in [-1,1]:
  body+=lathe([(293.4,3.05),(294.2,3.85),(305.6,3.85)],(y+j*8.75,z),72)
  body+=ex([(y+j*v,w) for v,w in [(8.34,.4),(14.8,.4),(14.8,7.8),(8.34,7.8)]],293.4,305.6)
 return body

def accessory():
 part('55-Dial-key','accessory',T,(0,0),(0,90,0),(46,0,0),[('G',wheel_key())])
