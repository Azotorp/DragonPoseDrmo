import * as T from './vendor/three.module.min.js';

// A repeating field of three-dimensional noise sampled along camera rays.
// Accumulate sunlit density front to back, behind all opaque characters.
const fragmentShader = `
varying vec2 uvSky;
uniform highp sampler3D field;
uniform float aspect, time, steps;
float density(vec3 p){
  vec3 q=p*.0034;
  float n=texture(field,q).r*.55+texture(field,q*2.08).r*.27+
          texture(field,q*4.35).r*.13+texture(field,q*8.9).r*.05;
  float profile=min(abs(p.y+1.1)*.048,.16);
  return smoothstep(.635,.89,n+profile-.23*smoothstep(6.,11.,abs(p.y)));
}
void main(){
  vec2 screen=uvSky*2.-1.;
  vec3 ray=normalize(vec3(screen*vec2(aspect,1.)/max(1.,aspect*.61),1.65));
  vec3 sun=normalize(vec3(-.52,.63,.6));
  float glow=pow(max(dot(ray,sun),0.),6.);
  vec3 sky=mix(vec3(.64,.84,1.),vec3(.025,.22,.61),smoothstep(-.6,.68,ray.y));
  sky+=glow*vec3(.49,.38,.22);
  float ds=32./steps;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  float trans=1.;
  vec3 rgb=vec3(0.);
  for(int i=0;i<64;i++){
    if(float(i)>=steps || trans<.015) break;
    float d=2.+(float(i)+jitter)*ds;
    vec3 p=ray*d+vec3(.12*time,0.,time*1.6);
    float rho=density(p)*smoothstep(2.,6.,d);
    if(rho<.01) continue;
    float shade=density(p+sun*.86);
    if(steps>36.) shade+=.45*density(p+sun*2.);
    vec3 light=mix(vec3(.29,.43,.67),vec3(1.12,1.07,1.),exp(-shade*1.8));
    light=mix(light,sky,smoothstep(11.,36.,d)*.85);
    float a=1.-exp(-rho*ds*.94);
    rgb+=trans*a*light;
    trans*=1.-a;
  }
  gl_FragColor=vec4(rgb+trans*sky,1.);
}`;
export function atmosphere(renderer, mobile) {
  const size=64, bytes=new Uint8Array(size**3);
  let seed=103;
  for(let i=0;i<bytes.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    bytes[i]=seed>>>24;
  }
  const field=new T.Data3DTexture(bytes,size,size,size);
  field.format=T.RedFormat;
  field.wrapS=field.wrapT=field.wrapR=T.RepeatWrapping;
  field.magFilter=field.minFilter=T.LinearFilter;
  field.needsUpdate=true;
  const scene=new T.Scene(), camera=new T.Camera();
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  target.texture.colorSpace=T.SRGBColorSpace;
  const uniforms={field:{value:field},aspect:{value:1},time:{value:0},steps:{value:0}};
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,fragmentShader,vertexShader:`
      varying vec2 uvSky;
      void main(){uvSky=uv; gl_Position=vec4(position.xy,0.,1.);}`
  }));
  quad.frustumCulled=false;
  scene.add(quad);
  return {
    texture:target.texture,
    resize(w,h,low=false){
      const ratio=Math.min(1,Math.sqrt((low?65000:mobile?130000:360000)/(w*h)));
      target.setSize(Math.ceil(w*ratio),Math.ceil(h*ratio));
      uniforms.aspect.value=w/h;
      uniforms.steps.value=low?24:mobile?34:56;
    },
    draw(t){
      uniforms.time.value=t;
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
    }
  };
}
