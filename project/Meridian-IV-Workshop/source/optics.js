// Wax is unprinted. Use stock coordinates for inclusions and the actual
// per-vertex removed depth for the smoother, brighter sheared face.
let bloomNoise;
function waxSkin(material,center=0,offset=-100){
 if(!bloomNoise){
  const data=new Uint8Array(256*256*4);
  for(let i=0,seed=149;i<data.length;i++){
   seed=Math.imul(seed,1664525)+1013904223|0;data[i]=seed>>>24
  }
  bloomNoise=new T.DataTexture(data,256,256);
  bloomNoise.wrapS=bloomNoise.wrapT=T.RepeatWrapping;bloomNoise.generateMipmaps=true;
  bloomNoise.magFilter=T.LinearFilter;bloomNoise.minFilter=T.LinearMipmapLinearFilter;bloomNoise.needsUpdate=true
 }
 material.customProgramCacheKey=()=>'wax-stock-v2';
 material.onBeforeCompile=s=>{
  s.uniforms.waxGrain={value:bloomNoise};s.uniforms.waxOrigin={value:v(center,0,offset)};
  s.vertexShader='varying vec3 waxPoint; varying vec3 waxAxis; uniform vec3 waxOrigin;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n waxPoint=position+waxOrigin; waxAxis=normalMatrix[0];');
  s.fragmentShader='varying vec3 waxPoint; varying vec3 waxAxis; uniform sampler2D waxGrain;\n'+s.fragmentShader.replace('#include <color_fragment>','').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec2 uvW=vec2(waxPoint.x+.34*waxPoint.y,waxPoint.z-.52*waxPoint.y);
    vec3 cloud=texture2D(waxGrain,uvW/680.).rgb-.5;
    vec3 flake=texture2D(waxGrain,(waxPoint.xy+.39*waxPoint.z)/73.).rgb-.5;
    vec3 crystal=texture2D(waxGrain,(uvW+.123*waxPoint.xy)/8.).rgb-.5;
    float cutFace=0.;
    #ifdef USE_COLOR
      cutFace=smoothstep(.0001,.007,vColor.r);
    #endif
    float line=texture2D(waxGrain,vec2(waxPoint.x*.069,uvW.y*.0019)).g-.5;
    // Native stock coordinates keep inclusions attached to the spindle.
    // Fine scoring runs around the cylinder on the freshly sheared face.
    vec2 cell=texture2D(waxGrain,uvW/23.4).rg-.5;
    float score=texture2D(waxGrain,vec2(waxPoint.x*.162,uvW.y*.003)).b-.5;
    float haze=smoothstep(.19,.47,cell.r+.22*flake.g);
    float satin=dot(crystal,vec3(.13,.22,.25))+.20*flake.r;
    float bloom=.084*cloud.x+.067*flake.g+.18*satin+.06*cell.g+.058*haze;
    diffuseColor.rgb*=vec3(1.)+(bloom+(.10+.106*score+.08*line)*cutFace)*vec3(.67,1.,1.37);
    roughnessFactor=clamp(.42+.09*cloud.z+.17*satin+.025*haze-cutFace*(.12+.12*line),.24,.53);
    normal=normalize(normal+normalize(waxAxis)*(.063*crystal.r+cutFace*(line*.08+score*.054))+cross(normal,waxAxis)*(.023*flake.b+.048*crystal.g));
  `).replace('#include <opaque_fragment>',`
    // Approximate diffuse return through the first few tenths of a mm.
    float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    outgoingLight+=diffuseColor.rgb*(.045+.23*grazing*grazing)*vec3(1.,.78,.55);
    #include <opaque_fragment>`)
 };return material
}
