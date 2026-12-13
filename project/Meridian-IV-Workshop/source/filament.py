"""Offline shader substitutions shared by mapped PLA and workshop parts.

The archived face and seam data are decoded on the photographed parts. New
components without a matching cap map use procedural raster tracks. All
surface lengths are in bed-space mm. Optical constants are artistic estimates.
"""

# Integrate the bead slope and valley darkening across a pixel. With
# u=2*fract(z)-1 the derivatives below are .18u+.28u^3+.19u^5 and
# u^6-1/7 respectively. Both primitives meet at layer boundaries. No
# temporal samples, texture builds or tessellation are required.
COMMON = """
vec2 beadPrimitive(float z){
  float u=fract(z)*2.-1.,q=u*u;
  return vec2(q*(.045+q*(.035+q*.015833333)), u*(q*q*q-1.)/14.);
}
vec2 beadMean(float phase,float width){
  float w=clamp(width,.012,1.);
  float z=fract(phase);
  return (beadPrimitive(z+.5*w)-beadPrimitive(z-.5*w))/w;
}
// Flow changes along a road and from one layer to the next. Keep the fast
// variation stationary on the polymer as the part turns under the light.
void printedWall(vec3 p,float phase,float span,float relief,
                 inout vec3 albedo,inout float rough,out vec3 tilt,out float groove){
  float flowAA=1.-smoothstep(.95,3.6,span);
  float aa=1.-smoothstep(.32,.84,span);
  tilt=vec3(0.);
  groove=0.;
  rough+=.023-.064*aa;
  if(flowAA<=.001)return;
  vec2 drift=grainAt(vec2(phase*.52,dot(p.xy,vec2(.086,.057))));
  float rowShade=drift.x*.038;
  tilt.z=.036*drift.y*flowAA;
  if(aa>.001){
    vec2 flow=grainAt(p.xy*.71+phase*vec2(.72,-.38));
    float actual=phase+relief*(.021*flow.x+.036*drift.x);
    vec2 profile=beadMean(actual,span);
    vec2 row=randPair(vec2(floor(actual),13.));
    float strandWeight=1.-smoothstep(.12,.69,span);
    tilt.z+=aa*(profile.x*(1.+.074*drift.y)+.032*flow.y+.022*strandWeight*row.x);
    groove=aa*.166*profile.y;
    rowShade+=strandWeight*(.031*row.y+.015*flow.y);
    rough+=aa*(.025*flow.x+.021*drift.y+.012*strandWeight*row.x);
  }
  albedo*=1.+flowAA*rowShade;
}
// The tiny plate dimples are impressed only on material touching the bed.
// Roll unresolved normal variance into roughness to prevent sparkling at
// distance. Each octave has its own screen-space cutoff.
vec2 powderCoat(vec2 p,float pixel,inout float rough){
  float a=1.-smoothstep(.065,.21,pixel);
  float b=1.-smoothstep(.018,.074,pixel);
  float c=1.-smoothstep(.008,.032,pixel);
  vec2 slope=vec2(0.);
  if(a>.001)slope+=.20*a*grainAt(mat2(6.3,3.4,-3.4,6.3)*p);
  if(b>.001)slope+=.18*b*grainAt(p*18.+11.2);
  if(c>.001)slope+=.083*c*grainAt(mat2(32.,-23.,23.,32.)*p);
  rough+=.07-.07*a-.054*b+.043*slope.y;
  return slope;
}
void polymerSkin(vec3 p,float pixel,inout float rough,inout vec3 tilt){
  float aa=1.-smoothstep(.018,.084,pixel);
  if(aa<.001)return;
  vec2 speck=grainAt(p.xy*15.+p.z*vec2(9.7,-11.1));
  float tiny=1.-smoothstep(.006,.029,pixel);
  if(tiny>.001)speck+=.6*tiny*grainAt(p.xy*43.+p.z*vec2(-33.,23.));
  tilt+=vec3(speck,speck.x-.42*speck.y)*(.039*aa);
  rough+=.036*aa*speck.x;
}
"""

MAPPED = """
  // All production plates use single physical filaments. The previous
  // virtual mixture slots are unused, including on the gold accents.
  float z=clamp(p.z/pitch,0.,profileSize.y-.0001);
  float row=floor(z);
  float dz=max(fwidth(p.z)/pitch,.0001);
  float footprint=max(length(dFdx(p.xy)),length(dFdy(p.xy)));
  float pixel=max(footprint,dz*pitch);
  float wallAA=1.-smoothstep(.32,.84,dz);
  float faceAA=1.-smoothstep(.071,.27,footprint);
  vec3 wall=base,tilt=vec3(0.);
  float groove=0.;
  rough=.47;
  if(cap<.999){
    printedWall(p,z,dz,1.-step(1.5,uPrint),wall,rough,tilt,groove);
    if(wallAA>.02){
      float seam=0.;
      float count=stackAt(row,0.).w;
      for(int k=1;k<=255;k++){
        if(float(k)>count)break;
        vec4 s=stackAt(row,float(k));
        vec2 d=p.xy-(s.xz+s.yw*256.)/160.;
        seam=max(seam,max(0.,1.-dot(d,d)*5.6));
      }
      tilt.z+=seam*(.24-.26*(fract(z)*2.-1.))*wallAA;
      groove+=seam*.16*wallAA;
      float edgeLift=1.-smoothstep(.0,.16,min(p.z,profileSize.y*pitch-p.z));
      tilt.z+=sign(p.z-.5*pitch*profileSize.y)*edgeLift*.51*wallAA;
    }
  }
  float upperId=recipe>6.5?4.:2.;
"""

KIT = """
    vec3 n=normalize(normal*fromBed);
    vec2 p=buildP.xy;
    float phase=buildP.z/kitPitch;
    float span=fwidth(phase);
    float cap=smoothstep(.82,.998,abs(n.z));
    float contact=(n.z<-.995&&buildP.z<.018&&kitFinish<1.5)?1.:0.;
    float footprint=max(length(dFdx(p)),length(dFdy(p)));
    float pixel=max(footprint,span*kitPitch);
    vec2 diagonal=vec2(.70710678,.70710678);
    float track=dot(p,diagonal)/(kitPitch>.15?.42:.22);
    float lineWidth=fwidth(track);
    vec3 slope=vec3(0.),albedo=diffuseColor.rgb;
    float valley=0.,rough=roughnessFactor;
    if(cap<.999)printedWall(buildP,phase,span,1.-step(1.5,kitFinish),albedo,rough,slope,valley);
    if(cap>.001){
      float aa=1.-smoothstep(.32,.84,lineWidth);
      vec2 bead=vec2(0.);
      if(aa>.001)bead=aa*beadMean(track+.026*grainAt(p*.83).y,lineWidth);
      float faceRough=roughnessFactor-.04-.074*contact;
      vec2 skin=diagonal*bead.x*mix(.61,.145,contact);
      if(contact>.5){
        if(kitSheet<.5){
          faceRough+=.046;
          skin+=powderCoat(p,footprint,faceRough);
        }
        if(kitSheet>1.5)albedo+=.024*aa*(1.+cos(vec3(0.,2.094,4.189)+p.x*.86-p.y*1.51+cameraPosition.x*.015));
      }
      slope=mix(slope,vec3(skin,0.),cap);
      valley=mix(valley,bead.y*mix(.15,.04,contact),cap);
      rough=mix(rough,faceRough,cap);
    }
    polymerSkin(buildP,pixel,rough,slope);
    diffuseColor.rgb=albedo*(1.-valley);
    roughnessFactor=clamp(rough,.25,.82);
    normal=normalize(normal+fromBed*(slope-n*dot(n,slope)));
"""

def apply(page):
    def replace(start,end,body):
        nonlocal page
        i=page.index(start)
        j=page.index(end,i+len(start))
        page=page[:i]+body+page[j:]
    # Shared GLSL lives in the same reach as the grain functions.
    start=page.index('vec4 stackAt(float row')
    page=page[:start]+COMMON+page[start:]
    replace('  float wobble=grainAt','  if(cap>.001){',MAPPED)
    replace('    if(pei>.5){','    // Roll the outer lip', '''    float imprint=0.;
    if(pei>.5){
      vec2 grain=powderCoat(p.xy,footprint,imprint);
      slope+=grain;
      surface*=1.+grain.x*.058;
    }
''')
    replace('    rough=mix(rough,mix(.43,','    if(contact>.5 && finishKind', '''    rough=mix(rough,mix(.43,mix(.33,.40+imprint,pei),contact),cap);
''')
    replace('  vec2 micro=grainAt((p.xy+p.z','  N=normalize(N+bedToView', '''  polymerSkin(p,pixel,rough,tilt);
  rough=clamp(rough+materialBias,.25,.82);
  base=wall*(1.-groove);
''')
    replace('    vec3 n=normalize(normal*fromBed);','   }`);',KIT)
    # The resized crowns keep their original scene nodes. Their older
    # cap textures belong to a larger nut with a different perimeter.
    replace('   dest.geometry=m.geometry;', '   kit.splice', '''   dest.geometry=m.geometry;
   dest.material=m.material;
   finishPolymer(dest.material,'z',1,m.geometry.boundingBox.min.z);
''')
    return page
