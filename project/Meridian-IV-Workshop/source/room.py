"""Daylit Z-up studio for the bundled Three r160 renderer."""
def apply(page):
    def patch(old,new):
        nonlocal page
        if page.count(old)!=1:
            raise ValueError(('room renderer injection site',old[:80],page.count(old)))
        page=page.replace(old,new)
    i=page.index('// Finite white cards in the room.')
    j=page.index('float hasCap(',i)
    # Surface-only additive cards would duplicate the light now that every
    # StandardMaterial shares the same finite window response.
    page=page[:i]+page[j:]
    i=page.index("    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`if(uPrint>.5)")
    j=page.index("    s.fragmentShader=s.fragmentShader.replace('#include <common>'",i)
    page=page[:i]+page[j:]
    patch('function setup(geometries){',STUDIO+'\nfunction setup(geometries){\n  installDaylight();')
    patch('  renderer.shadowMap.autoUpdate=i===0;', '''  renderer.shadowMap.autoUpdate=false;
  if(i===0)renderer.shadowMap.needsUpdate=studioShadowsChanged();''')
    patch('new T.HemisphereLight(0xe1eafa,0xfbe8d8,.61)','new T.HemisphereLight(0xe6efff,0xffd9b9,.53)')
    page=page.replace('v(-180,-235,430)','v(128,-204,430)')
    patch('0xfff9f0,2.17','0xf8faff,2.56')
    patch('light(v(170,170,240),0xfff2de,1.19)','light(v(-127,258,145),0xffeacb,1.19)')
    patch('light(v(-120,80,25),0xd9e7ff,.53)','light(v(-248,-121,45),0xcfdfff,.45)')
    patch('light(v(340,-200,40),0xebf3ff,.52)','light(v(272,-227,22),0xfff0da,.32)')
    return page

STUDIO=r"""
// Cached shadow passes. Compare the complete caster pose rather than
// guessing when a control was touched. Neither the lens nor the orbit
// changes a directional shadow. Moving a chip or a clip plane does.
const studioShadowState=[];
function studioShadowsChanged(){
 let dirty=false,i=0;
 function track(value){
   if(studioShadowState[i]!==value){dirty=true;studioShadowState[i]=value}
   i++
 }
 scene.traverseVisible(o=>{
   if(!o.castShadow)return;
   track(o.id);
   if(o.isDirectionalLight){
     const c=o.shadow.camera;
     for(const p of [o.position,o.target.position]){track(p.x);track(p.y);track(p.z)}
     track(c.right);track(c.top);track(c.far);
   }else if(o.geometry){
     const g=o.geometry,m=o.material;
     for(const a of o.matrixWorld.elements)track(a);
     track(g.id);track(g.attributes.position.version);track(g.index?.version);
     track(g.drawRange.start);track(g.drawRange.count);track(o.count);
     track(o.instanceMatrix?.version);track(m.visible);track(m.side);
     if(m.clipShadows&&m.clippingPlanes)for(const p of m.clippingPlanes){
       track(p.normal.x);track(p.normal.y);track(p.normal.z);track(p.constant)
     }
   }
 });
 if(i!==studioShadowState.length){studioShadowState.length=i;dirty=true}
 return dirty
}

function installDaylight(){
 const chunks=T.ShaderChunk;
 // Approximate the reflected solid angle of the two broad windows by
 // integrating a separable roughness kernel over their angular extents.
 // Normal, roughness, shadow and reflectance come from the actual surface.
 // The frame rotates with the light. A gap separates the two panes.
 const windowModel=`
  vec2 studioFalloff(vec2 x,float alpha2){
    return x*inversesqrt(x*x+alpha2);
  }
  vec3 studioGlass(vec3 L,vec3 V,vec3 N,PhysicalMaterial mat){
    vec3 vertical=viewMatrix[2].xyz;
    vec3 across=normalize(cross(vertical,L));
    vec3 R=reflect(-V,N);
    float facing=dot(R,L);
    vec2 xy=vec2(dot(R,across),dot(R,cross(L,across)));
    float h=dot(vertical,L);
    float key=smoothstep(.54,.74,h);
    vec2 span=mix(vec2(.51,.112),vec2(.46,.193),key);
    float alpha=mat.roughness*mat.roughness;
    float a2=1.56*alpha*alpha+.0024;
    vec2 gain=.5*(studioFalloff(xy+span,a2)-studioFalloff(xy-span,a2));
    vec2 mullion=vec2(.014,.011);
    gain-=key*.43*(studioFalloff(xy+mullion,a2)-studioFalloff(xy-mullion,a2));
    float share=gain.x*gain.y*smoothstep(.05,.82,facing)/(.04+4.*span.x*span.y);
    float nv=saturate(dot(N,V));
    vec3 f=F_Schlick(mat.specularColor,mat.specularF90,nv);
    return f*(.84*share*smoothstep(-.03,.21,dot(N,L)));
  }
 `;
 const direct='void RE_Direct_Physical(';
 chunks.lights_physical_pars_fragment=chunks.lights_physical_pars_fragment
   .replace(direct,windowModel+direct)
   .replace('irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material )',
      'directLight.color * studioGlass( directLight.direction, geometryViewDir, geometryNormal, material )')
   .replace('reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
      `reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
       float edge=1.-saturate(dot(geometryNormal,geometryViewDir));
       reflectedLight.indirectSpecular+=irradiance*(.21*material.specularColor+vec3(.050*edge*edge*edge))*(1.-.57*material.roughness);`);

 // Bounded blocker search for the two orthographic maps. Widen the
 // penumbra in proportion to blocker/receiver separation. Fixed-cost
 // spiral sampling fits within the previous 17-lookup PCF budget.
 const s=chunks.shadowmap_pars_fragment;
 const first=s.indexOf('float getShadow('), last=s.indexOf('vec2 cubeToUV(',first);
 if(first<0||last<0)throw Error('Unexpected Three shadow shader');
 chunks.shadowmap_pars_fragment=s.slice(0,first)+`
 float getShadow(sampler2D mapD,vec2 sizeD,float biasD,float radiusD,vec4 coordD){
   vec3 p=coordD.xyz/coordD.w;
   p.z+=biasD;
   float margin=.5-max(abs(p.x-.5),abs(p.y-.5));
   if(margin<=0.||p.z>=1.||p.z<=0.)return 1.;
   vec2 delta=1./sizeD;
   float b=0.,w=0.;
   vec2 r=vec2(.0061,.0034);
   for(int i=0;i<5;i++){
     float d=p.z-unpackRGBAToDepth(texture2D(mapD,p.xy+(i==0?vec2(0.):r)));
     float k=smoothstep(.00005,.002,d);
     if(i>0)k*=smoothstep(.009,.039,d);
     b+=max(0.,d)*k;w+=k;
     if(i>0)r=vec2(-r.y,r.x);
   }
   float blur=clamp(b/max(w,.001)*sizeD.x*.105,1.22,sizeD.x*.009);
   float phi=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   vec2 dir=vec2(cos(phi),sin(phi));
   float visible=0.;
   for(int i=0;i<12;i++){
     float t=(float(i)+.5)/12.;
     vec2 q=dir*blur*sqrt(t);
     float d=unpackRGBAToDepth(texture2D(mapD,p.xy+q*delta));
     visible+=smoothstep(-.00014,.00014,d-p.z+blur*t*delta.x*.28);
     dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
   }
   return mix(1.,visible/12.,smoothstep(0.,.045,margin));
 }
 `+s.slice(last);
}
"""
