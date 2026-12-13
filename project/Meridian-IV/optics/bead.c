// Extruded swept disks, orthographic camera. All length coordinates are mm.
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#define PI 3.14159265f
static inline float sq(float x){ return x*x; }
static inline float clip(float x){return fminf(1,fmaxf(0,x));}
static inline float hash(int x,int y){
    uint32_t v=x*1597334677u+y*3812015801u;
    v^=v>>16;v*=0x7feb352du;v^=v>>15;v*=0x846ca68bu;v^=v>>16;
    return v*(2.f/4294967296.f)-1;
}
static inline float noise(float x,float y){
    int i=floorf(x),j=floorf(y); x-=i;y-=j;
    x=x*x*(3-2*x);y=y*y*(3-2*y);
    return (1-y)*((1-x)*hash(i,j)+x*hash(i+1,j))+y*((1-x)*hash(i,j+1)+x*hash(i+1,j+1));
}
// frame = depth, physical tool, mixed slot, normal x/y/z, groove, role, tangent angle.
void cast(float *frame,int n,double *rows,int count,double *cfg){
    float px=cfg[3]/n,S=fmaxf(.000001,sinf(cfg[4])),C=fmaxf(.000001,cosf(cfg[4]));
    float U=cosf(cfg[5]),V=sinf(cfg[5]),face=cfg[6];
    for(int k=0;k<count;k++){
        double *a=rows+k*10;
        float x=(a[0]-cfg[0])*U-(a[1]-cfg[1])*V,y=face*((a[0]-cfg[0])*V+(a[1]-cfg[1])*U);
        float dx=(a[2]-a[0])*U-(a[3]-a[1])*V,dy=face*((a[2]-a[0])*V+(a[3]-a[1])*U);
        float h=a[6],z=face*(a[5]-cfg[2])+(face<0?h:0),r=.5f*a[4];
        float len=hypotf(dx,dy),tx=dx/len,ty=dy/len;
        int bed=face<0 && fabs(a[5]-h)<.0001;
        int seam=a[8] && cfg[12]>0;
        float ang=atan2f(ty,tx);
        r+=.006f*hash((int)(a[5]*1000),0);
        for(int pass=0;pass<=seam;pass++){
            // Small local excess at the start of a perimeter.
            if(pass){r+=.032*cfg[12];dx=dy=len=0;tx=1;ty=0;}
            int i0=fmaxf(0,floorf(n*.5f+(x+fminf(0,dx)-r)/px));
            int i1=fminf(n-1,ceilf(n*.5f+(x+fmaxf(0,dx)+r)/px));
            for(int i=i0;i<=i1;i++){
                float X=(i+.5f-n*.5f)*px-x,lo=1e6,hi=-1e6;
                // Intersect this column with the round ends and strip boundaries.
                if(fabsf(X)<=r){hi=sqrtf(r*r-X*X);lo=-hi;}
                if(fabsf(X-dx)<=r){float w=sqrtf(r*r-sq(X-dx));lo=fminf(lo,dy-w);hi=fmaxf(hi,dy+w);}
                if(fabsf(tx)>.000001f)for(int j=-1;j<=1;j+=2){
                    float t=(X+j*r*ty)/tx;
                    if(t>=0&&t<=len){float q=t*ty+j*r*tx;lo=fminf(lo,q);hi=fmaxf(hi,q);}
                }
                if(hi<lo)continue;
                float b=(y+lo)*S+(z-h)*C,t=(y+hi)*S+z*C;
                int j0=fmaxf(0,floorf(n*.5f-t/px)),j1=fminf(n-1,ceilf(n*.5f-b/px));
                for(int j=j0;j<=j1;j++){
                    float Y=(n*.5f-j-.5f)*px;
                    if(Y<b||Y>t)continue;
                    float q=Y-((y+lo)*S+z*C);
                    float u=lo+fmaxf(0,q)/S,v=z+fminf(0,q)/C;
                    float depth=v*S-(y+u)*C;
                    float *f=frame+(j*n+i)*9;
                    if(depth+.0002f<f[0])continue;
                    float l=fminf(len,fmaxf(0,X*tx+u*ty)),nx=X-tx*l,ny=u-ty*l;
                    float d=sqrtf(nx*nx+ny*ny),s=d/r;
                    if(depth<=f[0]+.0002f && q>=0 && f[7]!=0 && s>=f[6])continue;
                    f[0]=depth;f[1]=a[7];f[2]=a[9];f[8]=ang;
                    if(q>=0){
                        float tilt=cfg[9]*(bed?.050f:.42f)*(.23f+.77f*sq(s));
                        f[3]=nx/r*tilt;f[4]=ny/r*tilt;f[5]=1;
                        f[6]=s;f[7]=bed?2:1;
                    }else{
                        float p=2*(v-z)/h+1;
                        f[3]=nx/r;f[4]=ny/r;f[5]=(.21f+.51f*p*p)*p*cfg[9];
                        f[6]=fabsf(p);f[7]=0;
                    }
                }
            }
        }
    }
}
static inline float lobe(float x,float y,float z,float hx,float hy,float hz,float sharp){
    return expf(sharp*(fminf(1,(x*hx+y*hy+z*hz)/sqrtf(hx*hx+hy*hy+hz*hz))-1));
}
static inline uint8_t encode(float x){
    if(x>.76f)x=.76f+.24f*(1-expf(-4.16667f*(x-.76f)));
    return 255*clip(1.055f*powf(fmaxf(x,0),1.f/2.4f)-.055f)+.5f;
}
void shade(float *frame,int n,double *rgb,double *cfg,int mode,uint8_t *out,float *shadow,double *walls,int slots){
    float px=cfg[3]/n,S=sinf(cfg[4]),C=cosf(cfg[4]);
    for(int j=0;j<n;j++)for(int i=0;i<n;i++){
        int k=j*n+i;
        float *f=frame+k*9;
        float u=(i+.5f)/n-.5f,v=.5f-(j+.5f)/n;
        if(f[0]<-1e4){
            float lum=(.83f+.06f*v-.07f*u-.17f*(u*u+v*v))*(1-.51f*shadow[k])+.006f*hash(i,j);
            for(int a=0;a<3;a++)out[3*k+a]=encode(lum*(1.018f-a*.032f));
            continue;
        }
        float X=u*cfg[3],Y=v*cfg[3]*S-f[0]*C;
        float x=f[3],y=f[4],z=f[5],g=sq(sq(f[6])),ao=0;
        int bed=f[7]==2,wall=f[7]==0,tool=f[1],mix=f[2];
        float speckle=hash(i,j),rough=.012f;
        if(bed && mode==1){
            // Two scales of disordered grain plus microfacets. World-plane sample positions.
            rough=.018f;
            float scale=cfg[7];
            x=x*.35f+scale*(.33f*noise(X*8,Y*8)+.25f*noise(X*19,Y*19)+.10f*speckle);
            y=y*.35f+scale*(.33f*noise(X*8+63,Y*8)+.25f*noise(X*19,Y*19-41)+.10f*hash(j,-i));
        }
        x+=rough*speckle;y+=rough*hash(j,-i);
        float inv=1/sqrtf(x*x+y*y+z*z);x*=inv;y*=inv;z*=inv;
        // Depth-neighbor occlusion with a thickness bias for sloping surfaces.
        for(int m=0;m<3;m++){
            int w=1+(.22f*(1<<(m*2)))/px;
            for(int a=0;a<8;a++){
                int dx=(a%4==0?0:(a<4?1:-1))*w;
                int dy=(a%4==2?0:((a+2)%8<4?1:-1))*w;
                int l=i+dx,h=j+dy;
                if(l<0||h<0||l>=n||h>=n)continue;
                float dz=frame[(h*n+l)*9]-f[0];
                float d=px*w;
                float elev=x*dx*px-(y*S+z*C)*dy*px+dz*(z*S-y*C);
                ao+=clip((elev-.32f*d)/(d+.3f*fabsf(dz)))*(.030f+.009f*m);
            }
        }
        ao=fmaxf(.24f,1-ao);
        float A=X*.011f,B=Y*.012f;
        float direct=clip(-.50f*x-.29f*y+.81f*z),bounce=clip(.79f*x-.48f*y+.38f*z);
        float diffuse=(.34f+.68f*direct+.21f*bounce)*(1-.12f*u+.13f*v);
        float spec;
        if(bed){
            float sharp=mode==1?165:85;
            spec=(mode==1?.78f:.16f)*lobe(x,y,z,-.32f-A,-.21f-B,1,sharp)
               +.062f*lobe(x,y,z,.35f-A,.26f-B,1,36)
               +.025f*lobe(x,y,z,-.27f-A,-.09f-B,1,9)+.006f;
        }else{
            float a=f[8],tx=cosf(a),ty=sinf(a);
            float axial=sq((x+.25f+A)*tx+(y+.33f+B)*ty);
            spec=.127f*lobe(x,y,z,-.25f-A,-.33f-B,1,32)*expf(-19*axial)
               +.076f*lobe(x,y,z,.41f-A,.04f-B,1,40)
               +.16f*lobe(x,y,z,-.52f,-1,.14f,22)
               +.12f*lobe(x,y,z,.89f,-.62f,.17f,24)+.009f;
        }
        float groove=1-g*(bed?(mode==1?.055f:.23f):wall?.24f:.38f);
        float shine=cfg[8]*spec;
        float ir=0,tint=0;
        if(bed&&mode==3){
            float a=X+14,b=Y-7;
            float r=hypotf(a,b);
            tint=r*.38f+.4f*sinf(.41f*X)+.32f*sinf(.5f*Y)+4*x-3*y;
            ir=cfg[11]*(.036f+.20f*sq(sinf(.101f*r+1.4f)))*(.74f+.20f*cosf(.39f*Y)+.06f*speckle);
        }
        for(int a=0;a<3;a++){
            float base=rgb[tool*3+a];
            if(wall&&mix>=0){
                base=walls[(mix*slots+tool)*3+a];
            }
            float rainbow=ir*sq(sq(.5f+.5f*cosf(tint-a*2.0944f)));
            out[3*k+a]=encode(ao*groove*(base*diffuse+shine+rainbow));
        }
    }
}
