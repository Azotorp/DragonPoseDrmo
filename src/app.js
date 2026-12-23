'use strict';
const V=(x,y,z)=>new THREE.Vector3(x,y,z), rad=Math.PI/180;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t, smooth=t=>t*t*(3-2*t);
let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

/* ---------- renderer ---------- */
const canvas=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.15;
const scene=new THREE.Scene(); scene.fog=new THREE.Fog(0x9c6a92,70,520);
const camera=new THREE.PerspectiveCamera(30,1,1,900);
const world=new THREE.Group(); world.rotation.x=.13; scene.add(world);

/* ---------- sky, light ---------- */
const skyFrag=`varying vec3 p; void main(){ float h=normalize(p).y;
 vec3 a=vec3(1.,.60,.36),b=vec3(.62,.25,.42),c=vec3(.16,.11,.33),d=vec3(.07,.07,.22);
 vec3 k=mix(a,b,smoothstep(-.10,.05,h)); k=mix(k,c,smoothstep(.02,.17,h)); k=mix(k,d,smoothstep(.14,.5,h));
 gl_FragColor=vec4(pow(k,vec3(2.2))*1.1,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
 vertexShader:'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:skyFrag});
const sky=new THREE.Mesh(new THREE.SphereGeometry(700,32,24),skyMat); scene.add(sky);
{ // reflections come from the same sky
  const s=new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50,24,16),skyMat));
  const l=new THREE.Mesh(new THREE.SphereGeometry(7,12,8),new THREE.MeshBasicMaterial({color:new THREE.Color(9,6.5,4.5)})); l.position.set(-18,22,26); s.add(l);
  const pm=new THREE.PMREMGenerator(renderer); scene.environment=pm.fromScene(s,.03).texture;
}
scene.add(new THREE.HemisphereLight(0xaab0ff,0x5a4458,1.15));
const sun=new THREE.DirectionalLight(0xffdcb0,3.4); sun.position.set(-11,20,24); sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048); Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-15,near:1,far:70}); sun.shadow.bias=-.0006; sun.shadow.normalBias=.03;
scene.add(sun);
const rim=new THREE.DirectionalLight(0xff7a4d,2.2); rim.position.set(9,7,-16); scene.add(rim);

/* ---------- textures ---------- */
function canvasTex(w,h,draw,srgb){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t;}
function drawScales(bump){return (g,w,h)=>{ // pointed overlapping scales, tips toward the tail (v down)
  g.fillStyle=bump?'#000':'#777';g.fillRect(0,0,w,h);const n=8,m=8,sw=w/n,sh=h/m;
  for(let j=-2;j<=m+2;j++)for(let i=-1;i<=n;i++){const x=(i+(((j%2)+2)%2)/2+.5)*sw,y=h-j*sh;
    const k=.82+.18*Math.sin(((i+n)%n)*12.9+((j+m)%m)*78.2);
    g.beginPath();g.moveTo(x,y+sh*.35);g.quadraticCurveTo(x-sw*.62,y-sh*.25,x-sw*.42,y-sh*1.35);g.lineTo(x+sw*.42,y-sh*1.35);g.quadraticCurveTo(x+sw*.62,y-sh*.25,x,y+sh*.35);
    const q=g.createLinearGradient(0,y+sh*.35,0,y-sh*1.1),c=v=>`rgb(${v*k|0},${v*k|0},${v*k|0})`;
    if(bump){q.addColorStop(0,'#fff');q.addColorStop(1,'#222');}else{q.addColorStop(0,c(255));q.addColorStop(.35,c(225));q.addColorStop(1,c(95));}
    g.fillStyle=q;g.fill();g.lineWidth=w/170;g.strokeStyle=bump?'#000':'rgba(20,10,30,.75)';g.stroke();
    if(!bump){g.beginPath();g.moveTo(x,y+sh*.25);g.lineTo(x,y-sh*.7);g.strokeStyle='rgba(255,255,255,.28)';g.lineWidth=w/260;g.stroke();}
  }};}
const scaleMap=canvasTex(512,512,drawScales(false),true), scaleBump=canvasTex(512,512,drawScales(true));
const stoneTex=canvasTex(512,512,(g,w,h)=>{g.fillStyle='#5d5763';g.fillRect(0,0,w,h);const R=12;
  for(let j=0;j<R;j++){let x=-(j%2)*36;while(x<w){const bw=64;const v=150+rnd()*62;g.fillStyle=`rgb(${v},${v*.95},${v*.97})`;
    g.fillRect(x+2,j*h/R+2,bw-4,h/R-4);for(let k=0;k<9;k++){g.fillStyle=`rgba(${rnd()>.5?'255,240,230':'30,20,40'},.10)`;g.fillRect(x+4+rnd()*48,j*h/R+4+rnd()*28,4+rnd()*10,3+rnd()*7);}x+=bw;}}},true);

/* ---------- geometry builder (positions + skin weights) ---------- */
class GB{constructor(){this.p=[];this.u=[];this.c=[];this.si=[];this.sw=[];this.i=[];}
  v(p,uv,col,sk){this.p.push(p.x,p.y,p.z);this.u.push(uv[0],uv[1]);this.c.push(col.r,col.g,col.b);const s=sk||[0,0,0];this.si.push(s[0],s[1],0,0);this.sw.push(1-s[2],s[2],0,0);return this.p.length/3-1;}
  grid(rows,cols,f,flip){const b=this.p.length/3;for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++)this.v(...f(r,c));
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const a=b+r*(cols+1)+c,d=a+cols+1;flip?this.i.push(a,d,a+1,a+1,d,d+1):this.i.push(a,a+1,d,a+1,d+1,d);}return this;}
  build(){const g=new THREE.BufferGeometry(),F=(n,a,s)=>g.setAttribute(n,new THREE.Float32BufferAttribute(a,s));
    F('position',this.p,3);F('uv',this.u,2);F('color',this.c,3);F('skinWeight',this.sw,4);g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(this.si,4));g.setIndex(this.i);g.computeVertexNormals();return g;}}
// curved blade: base at origin along +Y, flat across X, bends toward -Z
function spike(gb,M,len,w,th,bend,c0,c1,sk,seg=5){
  gb.grid(seg,8,(r,c)=>{const t=r/seg,a=c/8*Math.PI*2,k=Math.pow(1-t,.8)*(1+.25*Math.sin(t*3));
    const p=V(Math.cos(a)*w*k,t*len,Math.sin(a)*th*k-bend*t*t*len).applyMatrix4(M);return [p,[c/8*.5,t*.5],c0.clone().lerp(c1,smooth(t)),sk];},true);}
function basis(pos,y,z){const Y=y.clone().normalize(),X=Y.clone().cross(z).normalize(),Z=X.clone().cross(Y);return new THREE.Matrix4().makeBasis(X,Y,Z).setPosition(pos);}
// tapered tube through points [x,y,z,r]
function tube(gb,pts,o={}){const cv=new THREE.CatmullRomCurve3(pts.map(p=>V(p[0],p[1],p[2])),false,'centripetal'),n=o.seg||22,m=o.rad||12,fr=[];
  let side=o.side||V(1,0,0);for(let r=0;r<=n;r++){const t=r/n,T=cv.getTangent(t);side=side.clone().addScaledVector(T,-side.dot(T)).normalize();
    const f=t*(pts.length-1),i=Math.min(pts.length-2,Math.floor(f));fr.push([cv.getPoint(t),side,T.clone().cross(side),lerp(pts[i][3],pts[i+1][3],smooth(f-i))]);}
  gb.grid(n,m,(r,c)=>{const [P,S,U,R]=fr[r],a=c/m*Math.PI*2,t=r/n,k=R*(o.ridge?1+.09*Math.sin(t*o.ridge*Math.PI*2):1);
    return [P.clone().addScaledVector(S,Math.cos(a)*k*(o.flat||1)).addScaledVector(U,Math.sin(a)*k),[c/m*(o.uu||2),t*(o.vv||3)],o.col(t,a),o.sk?o.sk(P):null];});}

/* ---------- dragons ---------- */
const STYLE={
 green:{dark:'#1d5a22',base:'#3fa035',light:'#9be04a',belly:'#e8cd8c',horn:'#5a4526',claw:'#4d3b2a',iris:['#d8f4ff','#2f8dff','#0a2f8f'],eye:.15,snout:.86,
   wing:{o:[925,372],px:176,box:[915,40,1665,515]},spine:.22},
 purple:{dark:'#3a0f6a',base:'#7d2bc0',light:'#d777ff',belly:'#7d5a72',horn:'#2a2038',claw:'#1c1728',iris:['#fff0a8','#ff9a1f','#a32c00'],eye:.138,snout:1.0,
   wing:{o:[1022,338],px:186,box:[1016,0,1774,530]},spine:.34}};
//            x    y    z    halfW halfH
const SPINE=[[2.55,-2.15,1.15,.03,.03],[2.72,-1.75,.45,.07,.07],[2.75,-1.25,-.5,.11,.11],[2.45,-.6,-1.55,.16,.16],[1.7,.12,-2.4,.22,.22],[.8,.75,-2.65,.29,.3],[.2,1.35,-2.15,.39,.42],
 [0,1.72,-1.4,.56,.6],[0,1.78,-.7,.56,.6],[0,1.86,0,.64,.72],[0,2.06,.62,.7,.82],[0,2.55,1.02,.55,.62],[0,3.05,1.16,.41,.44],[0,3.52,1.13,.34,.36],[0,3.95,1.06,.3,.32],[0,4.33,1.08,.27,.29]];
const PELVIS=7, CHEST=10;
function makeDragon(name,side){
  const S=STYLE[name],C={};for(const k of ['dark','base','light','belly','horn','claw'])C[k]=new THREE.Color(S[k]);
  const root=new THREE.Group(),N=SPINE.length;
  const sp=SPINE.map(p=>[p[0]*side,...p.slice(1)]);
  // skeleton: pelvis is the root; chain runs forward to the head and backward to the tail tip
  const bones=sp.map((p,i)=>{const b=new THREE.Bone();b.name='spine'+i;return b;});
  bones.forEach((b,i)=>{const par=i===PELVIS?null:i>PELVIS?i-1:i+1;b.position.set(sp[i][0],sp[i][1],sp[i][2]);if(par!==null){b.position.sub(V(...sp[par].slice(0,3)));bones[par].add(b);}});
  root.add(bones[PELVIS]);
  const cv=new THREE.CatmullRomCurve3(sp.map(p=>V(p[0],p[1],p[2])),false,'centripetal'),SEG=110,fr=[];
  for(let r=0;r<=SEG;r++)fr.push({P:cv.getPoint(r/SEG),T:cv.getTangent(r/SEG)});
  const mid=Math.round(PELVIS/(N-1)*SEG);
  const tr=(from,to,st)=>{let s=V(1,0,0);for(let r=from;r!==to+st;r+=st){const T=fr[r].T;s=s.clone().addScaledVector(T,-s.dot(T)).normalize();fr[r].S=s;fr[r].U=T.clone().cross(s);}};
  tr(mid,SEG,1);tr(mid,0,-1);
  fr.forEach((f,r)=>{const u=r/SEG*(N-1),i=Math.min(N-2,Math.floor(u)),t=u-i;f.w=lerp(sp[i][3],sp[i+1][3],t);f.h=lerp(sp[i][4],sp[i+1][4],t);f.sk=[i,i+1,smooth(t)];f.u=u;});
  const mats={
    skin:new THREE.MeshStandardMaterial({vertexColors:true,map:scaleMap,bumpMap:scaleBump,bumpScale:3.2,metalness:.15,roughness:.46,envMapIntensity:1}),
    plain:new THREE.MeshStandardMaterial({vertexColors:true,metalness:.15,roughness:.45,side:THREE.DoubleSide}),
    horn:new THREE.MeshStandardMaterial({vertexColors:true,metalness:.3,roughness:.32})};
  const skinCol=a=>{const t=Math.sin(a);return t>0?C.base.clone().lerp(C.dark,t*.55):C.base.clone().lerp(C.light,-t*.35);};
  const body=new GB();
  body.grid(SEG,28,(r,c)=>{const f=fr[r],a=-Math.PI/2+c/28*Math.PI*2;return [f.P.clone().addScaledVector(f.S,Math.cos(a)*f.w).addScaledVector(f.U,Math.sin(a)*f.h),[c/28*(name==='green'?3:2),r/SEG*(name==='green'?9:7)],skinCol(a),f.sk];});
  // belly plates
  const plain=new GB(),PL=300;
  plain.grid(PL,12,(r,c)=>{const g=r/PL*SEG,i=Math.min(SEG-1,Math.floor(g)),t=g-i,A=fr[i],B=fr[i+1],plate=(r/PL*46)%1,a=-Math.PI/2+(c/12-.5)*1.75,e=1.0+.075*plate-.05*Math.pow(Math.abs(c/12-.5)*2,3);
    const P=A.P.clone().lerp(B.P,t),Sd=A.S.clone().lerp(B.S,t),U=A.U.clone().lerp(B.U,t),w=lerp(A.w,B.w,t)*e,h=lerp(A.h,B.h,t)*e;
    return [P.addScaledVector(Sd,Math.cos(a)*w).addScaledVector(U,Math.sin(a)*h),[0,0],C.belly.clone().multiplyScalar(.55+.6*plate),A.sk];});
  // dorsal spikes
  for(let r=4;r<SEG-1;r+=name==='green'?2:3){const f=fr[r],big=S.spine*(.45+.75*Math.sin(clamp(f.u/(N-1),0,1)*Math.PI*.9));
    for(const off of name==='green'&&f.u>10.5?[-.55,0,.55]:[0]){const d=f.U.clone().multiplyScalar(Math.cos(off)).addScaledVector(f.S,Math.sin(off)),P=f.P.clone().addScaledVector(f.U,Math.cos(off)*f.h*.9).addScaledVector(f.S,Math.sin(off)*f.w*.9);
      spike(plain,basis(P,d.clone().addScaledVector(f.T,-.75),f.T),big*1.5,big*.26,big*.42,.35,C.dark,C.light,f.sk);}}
  // tail tip
  {const f=fr[1],P=f.P.clone(),d=f.T.clone().negate();
   if(name==='purple'){spike(plain,basis(P,d,f.S),.75,.12,.2,0,C.base,C.light,[0,1,0]);for(const s of [-1,1])spike(plain,basis(P,d.clone().multiplyScalar(-.35).addScaledVector(f.S,s),f.U),.38,.07,.1,0,C.base,C.light,[0,1,0]);}
   else spike(plain,basis(P,d,f.S),.35,.04,.04,.2,C.base,C.light,[0,1,0]);}
  // legs, bound to chest and pelvis
  const horn=new GB();
  for(const s of [-1,1]){
    const col=(t,a)=>C.base.clone().lerp(C.dark,.25+.3*t);
    const fs=[CHEST,CHEST,0],hs=[PELVIS,PELVIS,0];
    tube(body,[[.36*s,2.25,.5,.22],[.62*s,1.95,.55,.42],[.76*s,1.3,.36,.27],[.74*s,.78,.55,.19],[.72*s,.35,.74,.15],[.74*s,.13,.88,.19]],{col,sk:()=>fs,uu:2,vv:3,rad:14});
    tube(body,[[.3*s,1.85,-1.35,.25],[.6*s,1.6,-1.2,.5],[.82*s,1.05,-.78,.33],[.8*s,.62,-1.3,.18],[.8*s,.3,-1.42,.14],[.82*s,.12,-1.2,.18]],{col,sk:()=>hs,uu:2,vv:3,rad:14});
    for(const [fx,fz,sk] of [[.74*s,.9,fs],[.82*s,-1.18,hs]])for(let k=-1;k<=1.01;k+=2/3){const a=k*.62+s*.1,dx=Math.sin(a),dz=Math.cos(a);
      tube(body,[[fx+dx*.02,.15,fz,.1],[fx+dx*.2,.17,fz+dz*.2,.095],[fx+dx*.36,.09,fz+dz*.36,.075]],{col,sk:()=>sk,seg:6,rad:8,uu:1,vv:.6});
      tube(horn,[[fx+dx*.32,.12,fz+dz*.32,.06],[fx+dx*.44,.11,fz+dz*.44,.045],[fx+dx*.55,.0,fz+dz*.55,.004]],{col:()=>C.claw,sk:()=>sk,seg:6,rad:8});}
    for(let k=0;k<3;k++)spike(plain,basis(V(.76*s,1.35-k*.24,.2+k*.05),V(.25*s,.5,-1),V(1,0,0)),.3-k*.06,.05,.06,0,C.dark,C.light,fs);
  }
  const skel=new THREE.Skeleton(bones);
  root.updateMatrixWorld(true);skel.calculateInverses();
  const skinned=(gb,m)=>{const x=new THREE.SkinnedMesh(gb.build(),m);x.castShadow=x.receiveShadow=true;x.frustumCulled=false;root.add(x);x.bind(skel,new THREE.Matrix4());return x;};
  skinned(body,mats.skin);skinned(plain,mats.plain);skinned(horn,mats.horn);

  /* head */
  const head=new THREE.Group();head.scale.setScalar(1.5);bones[N-1].add(head);
  const L=S.snout,hs=new GB(),hp=new GB(),hh=new GB();
  const prof=(gb,rows,col,vv)=>{const n=30;gb.grid(n,28,(r,c)=>{const u=r/n*(rows.length-1),i=Math.min(rows.length-2,Math.floor(u)),t=u-i,q=k=>{const a=rows[Math.max(0,i-1)][k],b=rows[i][k],d=rows[i+1][k],e=rows[Math.min(rows.length-1,i+2)][k];return .5*(2*b+(d-a)*t+(2*a-5*b+4*d-e)*t*t+(3*b-a-3*d+e)*t*t*t);};
    const a=-Math.PI/2+c/28*Math.PI*2,cs=Math.cos(a),sn=Math.sin(a),pw=x=>Math.sign(x)*Math.pow(Math.abs(x),.8),y0=(q(2)+q(3))/2,hy=(q(2)-q(3))/2,z=q(0);
    return [V(pw(cs)*q(1),y0+pw(sn)*hy,z>.2?.2+(z-.2)*L:z),[c/28*3,-r/n*(vv||2.4)],col(a,r/n),null];});};
  prof(hs,[[-.5,.05,.1,-.05],[-.42,.24,.28,-.18],[-.18,.35,.37,-.26],[.08,.36,.37,-.24],[.3,.29,.27,-.17],[.52,.225,.18,-.12],[.78,.2,.145,-.1],[1.0,.17,.13,-.1],[1.12,.1,.07,-.1],[1.15,.01,-.02,-.05]],(a,t)=>C.base.clone().lerp(Math.sin(a)>.2?C.dark:C.light,.32));
  const jaw=new THREE.Group();jaw.position.set(0,-.14,.02);head.add(jaw);
  const js=new GB();prof(js,[[-.12,.05,-.02,-.08],[0,.27,.02,-.16],[.3,.22,0,-.17],[.6,.165,.01,-.13],[.88,.135,.02,-.09],[1.0,.07,.02,-.05],[1.04,.01,0,-.02]],(a)=>Math.sin(a)<-.1?C.belly.clone().multiplyScalar(.85):C.base.clone().lerp(C.dark,.4),2);
  // teeth
  for(const s of [-1,1])for(let k=0;k<5;k++){const z=.2+(.36+k*.13-.2)*L;spike(hh,basis(V(s*(.2-k*.012),-.07,z),V(0,-1,.05),V(0,0,1)),.075+(k===4?.05:0),.018,.022,0,new THREE.Color('#fff3d6'),new THREE.Color('#fff'),null,3);}
  // brow ridges, nostrils, cheek and crest spikes
  for(const s of [-1,1]){
    tube(hp,[[s*.1,.19,.54,.035],[s*.25,.262,.42,.06],[s*.37,.31,.16,.065],[s*.4,.36,-.12,.012]],{col:(t)=>C.dark.clone().lerp(C.light,.25+t*.5),seg:12,rad:8,flat:1.2});
    for(let k=0;k<3;k++)spike(hp,basis(V(s*(.24+k*.05),.32,.32-k*.14),V(s*.5,.75,-.7),V(0,0,1)),.17+k*.04,.03,.045,.2,C.dark,C.light,null);
    if(name==='purple'){
      tube(hh,[[s*.17,.3,-.08,.115],[s*.25,.5,-.3,.105],[s*.4,.68,-.62,.085],[s*.55,.92,-.86,.06],[s*.58,1.2,-.88,.034],[s*.5,1.42,-.74,.004]],{col:t=>C.horn.clone().lerp(new THREE.Color('#6a5590'),t*.6),seg:60,rad:12,ridge:16});
      for(let k=0;k<7;k++){const a=.75-k*.33;spike(hp,basis(V(s*Math.cos(a)*.31,.03+Math.sin(a)*.27,-.22),V(s*Math.cos(a),Math.sin(a)*.9,-.75),V(0,0,1)),.62-Math.abs(k-2)*.065,.085,.03,.12,C.dark,C.light,null);}
      for(let k=0;k<4;k++){const a=.35-k*.4;spike(hp,basis(V(s*.33,.02+Math.sin(a)*.2,-.02),V(s*Math.cos(a),Math.sin(a)*.7,-.9),V(0,0,1)),.34,.05,.025,.1,C.base,C.light,null);}
    }else{
      for(let row=0;row<4;row++)for(let k=0;k<6;k++){const a=1.45-k*.44-(row%2)*.2;spike(hp,basis(V(s*Math.cos(a)*(.33-row*.02),.04+Math.sin(a)*.31,.08-row*.15),V(s*Math.cos(a)*.75,Math.sin(a)*.8,-.85),V(0,0,1)),.3+row*.05,.075,.028,.12,C.dark,C.light,null);}
    }}
  if(name==='purple'){for(let k=0;k<5;k++)spike(hp,basis(V(0,.33-.02*k,.12-k*.12),V(0,1,-.8),V(0,0,1)),.24+k*.04,.03,.06,.3,C.dark,C.light,null);
    spike(hp,basis(V(0,.0,.2+.86*L),V(0,-.55,1),V(1,0,0)),.17,.05,.05,0,C.dark,C.horn,null);}
  const add=(gb,m,p)=>{const x=new THREE.Mesh(gb.build(),m);x.castShadow=x.receiveShadow=true;p.add(x);return x;};
  const headSkin=mats.skin.clone();headSkin.bumpScale=1.4;headSkin.metalness=.08;headSkin.roughness=.55;headSkin.envMapIntensity=.7;add(hs,headSkin,head);add(js,headSkin,jaw);add(hp,mats.plain,head);add(hh,mats.horn,head);
  const black=new THREE.MeshStandardMaterial({color:0x0b0710,roughness:.6});
  const eyes=[];
  const irisT=canvasTex(256,256,(g,w)=>{const q=g.createRadialGradient(128,128,10,128,128,105);q.addColorStop(0,S.iris[0]);q.addColorStop(.42,S.iris[1]);q.addColorStop(.95,S.iris[2]);q.addColorStop(1,'#050208');g.fillStyle='#120812';g.fillRect(0,0,w,w);
    g.beginPath();g.arc(128,128,108,0,7);g.fillStyle=q;g.fill();for(let k=0;k<70;k++){const a=k/70*6.283;g.strokeStyle=`rgba(255,255,255,${.05+rnd()*.2})`;g.lineWidth=1.5;g.beginPath();g.moveTo(128+Math.cos(a)*34,128+Math.sin(a)*34);g.lineTo(128+Math.cos(a)*(60+rnd()*40),128+Math.sin(a)*(60+rnd()*40));g.stroke();}
    g.fillStyle='#030104';g.beginPath();g.ellipse(128,128,17,78,0,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(95,88,13,0,7);g.fill();},true);
  for(const s of [-1,1]){
    const n=new THREE.Mesh(new THREE.SphereGeometry(.036,10,8),black);n.scale.set(.8,.7,1.2);n.position.set(s*.095,.085,.2+.86*L);head.add(n);
    const pivot=new THREE.Group();pivot.position.set(s*.25,.135,.33);head.add(pivot);
    const sock=new THREE.Mesh(new THREE.SphereGeometry(S.eye*1.05,20,14),black);sock.position.set(0,0,-.035);pivot.add(sock);
    const g=new THREE.SphereGeometry(S.eye,28,20),pos=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<pos.count;i++)uv.setXY(i,.5+pos.getX(i)/S.eye*.62,.5+pos.getY(i)/S.eye*.62);
    const e=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:irisT,emissiveMap:irisT,emissive:0xffffff,emissiveIntensity:.75,roughness:.08}));pivot.add(e);
    const lid=new THREE.Mesh(new THREE.SphereGeometry(S.eye*1.07,20,10,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:C.dark,roughness:.6,side:THREE.DoubleSide}));lid.rotation.set(-.5,0,-s*.25);pivot.add(lid);
    eyes.push({e,lid,s});
  }

  /* wings: silhouette and membrane come from the original art, on a boned, curved mesh */
  const W=S.wing,[bx0,by0,bx1,by1]=W.box,img=new Image();
  const tex=new THREE.Texture(img);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;img.onload=()=>{tex.needsUpdate=true;};img.src=WING_IMG[name];
  const wmat=new THREE.MeshStandardMaterial({map:tex,alphaTest:.5,side:THREE.DoubleSide,roughness:.5,metalness:.1,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.28});
  const wings=[];
  for(const s of [-1,1]){
    const g=new GB(),span=(bx1-W.o[0])/W.px,jx=[0,span*.17,span*.5];
    const wt=x=>{const X=Math.abs(x);return X<jx[1]?[0,1,smooth(clamp(X/jx[1],0,1))*.5]:[1,2,smooth(clamp((X-jx[1])/(jx[2]-jx[1]),0,1))];};
    g.grid(22,34,(r,c)=>{const px=lerp(bx0,bx1,c/34),py=lerp(by0,by1,r/22),x=(px-W.o[0])/W.px,y=(W.o[1]-py)/W.px,t=x/span;
      return [V(x*s,y,-.28*Math.sin(t*Math.PI)-.12*Math.sin(t*22-y*2)*t*.35),[c/34,1-r/22],new THREE.Color(1,1,1),wt(x)];},s>0);
    const wb=jx.map(()=>new THREE.Bone());wb[1].position.x=jx[1]*s;wb[2].position.x=(jx[2]-jx[1])*s;wb[0].add(wb[1]);wb[1].add(wb[2]);
    const holder=new THREE.Group();holder.position.set(.34*s,.52,-.35);bones[CHEST].add(holder);holder.add(wb[0]);
    const m=new THREE.SkinnedMesh(g.build(),wmat);m.castShadow=true;m.frustumCulled=false;m.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:tex,alphaTest:.5});holder.add(m);
    root.updateMatrixWorld(true);const sk=new THREE.Skeleton(wb);m.bind(sk,m.matrixWorld);
    wings.push({s,wb});
    // muscle root that ties the wing to the shoulder
  }
  return {name,root,bones,head,jaw,eyes,wings,yaw:0,pitch:0,wide:.75,vy:0,vp:0,phase:side>0?1.7:0,blink:2+rnd()*3,side};
}

/* Head pose: turn is shared along six neck bones, the head bone finishes aimed exactly at the target */
const NECK=[[11,.12],[12,.3],[13,.5],[14,.72],[15,1]], YMAX=95*rad, PMAX=52*rad;
const _a=V(),_b=V(),_q=new THREE.Quaternion(),_e=new THREE.Euler(0,0,0,'YXZ');
function poseDragon(d,target,t,dt){
  d.root.updateMatrixWorld();
  _a.copy(target);d.root.worldToLocal(_a);d.head.getWorldPosition(_b);d.root.worldToLocal(_b);_a.sub(_b);
  const ty=clamp(Math.atan2(_a.x,_a.z),-YMAX,YMAX),tp=clamp(-Math.atan2(_a.y,Math.hypot(_a.x,_a.z)),-PMAX,PMAX);
  const K=70,D=14.5,st=Math.min(dt,.033);
  d.vy+=((ty-d.yaw)*K-d.vy*D)*st;d.yaw+=d.vy*st;d.vp+=((tp-d.pitch)*K-d.vp*D)*st;d.pitch+=d.vp*st;
  const sway=Math.sin(t*.8+d.phase)*.025; let prev=new THREE.Quaternion();
  const chestQ=new THREE.Quaternion();
  for(const [i,f] of NECK){const w=i===15?0:sway*f;
    const R=new THREE.Quaternion().setFromEuler(_e.set(d.pitch*f+w,d.yaw*f+w*1.5,i===15?0:-d.yaw*.10*f));
    d.bones[i].quaternion.copy(chestQ.copy(prev).invert().multiply(R));prev.copy(R);}
  // eyes arrive before the head does
  d.head.updateMatrixWorld(true);
  _a.copy(target);d.head.worldToLocal(_a).normalize();
  const ey=clamp(Math.atan2(_a.x,_a.z),-.55,.55),ep=clamp(-Math.atan2(_a.y,Math.hypot(_a.x,_a.z)),-.4,.4);
  d.wide=lerp(d.wide,viewer.present?0:.75,1-Math.exp(-dt*6)); // in profile, turn the irises outward so they read
  d.blink-=dt;if(d.blink<-.16)d.blink=2.5+Math.random()*4;const bl=d.blink<0?Math.sin(clamp(-d.blink/.16,0,1)*Math.PI):0;
  for(const o of d.eyes){o.e.rotation.set(ep,ey+o.s*d.wide,0,'YXZ');o.lid.rotation.x=-.5+bl*1.85;}
  const br=Math.sin(t*1.5+d.phase);
  d.jaw.rotation.x=.09+.03*br;
  d.bones[9].scale.setScalar(1);d.bones[8].rotation.x=0;
  // tail
  for(let i=5;i>=0;i--){d.bones[i].rotation.y=Math.sin(t*1.1+d.phase-(5-i)*.6)*.035*(6-i)*.5;d.bones[i].rotation.x=Math.sin(t*.9+d.phase-(5-i)*.5)*.02;}
  // wings
  for(const w of d.wings){const f=Math.sin(t*1.25+d.phase),s=w.s,inner=(s*d.side<0);
    w.wb[0].rotation.set(0,s*(inner?-.15:.62),s*((inner?.98:.42)+f*.045),'YXZ');
    w.wb[1].rotation.set(0,s*(.10+f*.04),s*(.05+f*.03));w.wb[2].rotation.set(0,s*(.22+Math.sin(t*1.25+d.phase-.7)*.09),0);}
}
const green=makeDragon('green',-1),purple=makeDragon('purple',1),dragons=[green,purple];
const DX=2.45;
for(const d of dragons){d.root.position.set(DX*d.side,0,0);d.root.rotation.y=-d.side*34*rad;world.add(d.root);}

/* ---------- castle ---------- */
const stone=(ru,rv,col=0xa7a9c4)=>{const t=stoneTex.clone();t.needsUpdate=true;t.repeat.set(ru,rv);return new THREE.MeshStandardMaterial({map:t,bumpMap:t,bumpScale:2,color:col,roughness:.95,metalness:0,envMapIntensity:.5});};
const roofM=new THREE.MeshStandardMaterial({color:0x35406f,roughness:.65,metalness:.1,flatShading:true}),glow=new THREE.MeshBasicMaterial({color:0xffb04f,toneMapped:false,fog:false}),goldM=new THREE.MeshStandardMaterial({color:0xffc46b,metalness:.9,roughness:.3});
function mesh(g,m,x,y,z,p=world,sh=true){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=sh;p.add(o);return o;}
function windowAt(x,y,z,ry,s=1){const sh=new THREE.Shape();sh.moveTo(-.16,0);sh.lineTo(-.16,.45);sh.absarc(0,.45,.16,Math.PI,0,true);sh.lineTo(.16,0);const o=mesh(new THREE.ShapeGeometry(sh),glow,x,y,z,world,false);o.rotation.y=ry;o.scale.setScalar(s);}
function merlons(cx,cy,cz,r,n,m,s=1){const im=new THREE.InstancedMesh(new THREE.BoxGeometry(.42*s,.5*s,.3*s),m,n),o=new THREE.Object3D();for(let i=0;i<n;i++){const a=(i+.5)/n*Math.PI*2;o.position.set(cx+Math.sin(a)*r,cy,cz+Math.cos(a)*r);o.rotation.y=a;o.updateMatrix();im.setMatrixAt(i,o.matrix);}im.castShadow=im.receiveShadow=true;world.add(im);}
function tower(x,z,r,top,bot,opt={}){const h=top-bot,m=stone(Math.max(2,Math.round(r*3.2)),h/3.2);
  mesh(new THREE.CylinderGeometry(r,r*1.1,h,36),m,x,top-h/2,z);
  mesh(new THREE.CylinderGeometry(r*1.13,r*1.0,.55,36),stone(Math.round(r*4),.25,0x9295b4),x,top-.42,z);
  if(opt.roof){mesh(new THREE.ConeGeometry(r*1.32,opt.roof,24),roofM,x,top+opt.roof/2-.12,z);mesh(new THREE.SphereGeometry(r*.1,10,8),goldM,x,top+opt.roof,z);}
  else merlons(x,top-.0,z,r*1.06,Math.round(r*7.4),stone(.4,.4),opt.ms||1);
  for(const [a,y] of opt.win||[]){const rr=r*(1+.1*(-y)/h)+.03;windowAt(x+Math.sin(a)*rr,top+y,z+Math.cos(a)*rr,a,opt.ws||1);}}
tower(-DX,-.35,2.22,0,-13,{win:[[-.35,-2.6],[.35,-4.4],[-.3,-6.4]]});
tower(DX,-.35,2.22,0,-13,{win:[[.35,-2.6],[-.35,-4.4],[.3,-6.4]]});
// gatehouse and curtain wall between the towers
mesh(new THREE.BoxGeometry(9,7,1.6),stone(5,3.4),0,-5.0,-.4);
{const sh=new THREE.Shape();sh.moveTo(-.55,-1.1);sh.lineTo(-.55,.4);sh.absarc(0,.4,.55,Math.PI,0,true);sh.lineTo(.55,-1.1);}
// keep and spires behind
tower(0,-6.5,1.5,1.6,-12,{roof:4.2,win:[[0,-1.4],[-.5,-3]],ws:1.2});
tower(-5.3,-5,1.05,-1.2,-12,{roof:3,win:[[.3,-1.2]]});tower(5.4,-5.2,1.05,-.6,-12,{roof:3.1,win:[[-.3,-1.2]]});
tower(-7.6,-1.5,1.2,-3.6,-15,{roof:2.7,win:[[.3,-1.3]]});tower(7.6,-1.5,1.2,-4,-15,{roof:2.7,win:[[-.3,-1.3]]});
tower(-4.6,2.9,.85,-4.6,-13,{win:[[.2,-1.4]],ms:.75});tower(4.6,2.9,.85,-4.6,-13,{win:[[-.2,-1.4]],ms:.75});
mesh(new THREE.BoxGeometry(9.2,5.5,.9),stone(5,2.6),0,-8.15,2.7);
{const im=new THREE.InstancedMesh(new THREE.BoxGeometry(.42,.5,.4),stone(.4,.4),12),o=new THREE.Object3D();for(let i=0;i<12;i++){o.position.set(-3.6+i*.655,-5.2,2.95);o.updateMatrix();im.setMatrixAt(i,o.matrix);}im.castShadow=true;world.add(im);}
{const sh=new THREE.Shape();sh.moveTo(-.8,-2.4);sh.lineTo(-.8,0);sh.absarc(0,0,.8,Math.PI,0,true);sh.lineTo(.8,-2.4);mesh(new THREE.ShapeGeometry(sh),new THREE.MeshBasicMaterial({color:0xe07a2c,toneMapped:false,fog:false}),0,-7.1,3.17,world,false);
 for(let x=-.6;x<=.61;x+=.3)mesh(new THREE.BoxGeometry(.06,3.2,.06),new THREE.MeshStandardMaterial({color:0x1a1420}),x,-7.9,3.2);}
const banner=(x,y,z,c)=>{const g=new THREE.PlaneGeometry(.95,2.7,4,10),p=g.attributes.position;for(let i=0;i<p.count;i++){if(p.getY(i)<-1.3&&Math.abs(p.getX(i))<.1)p.setY(i,-.95);}const o=mesh(g,new THREE.MeshStandardMaterial({color:c,side:THREE.DoubleSide,roughness:.8}),x,y,z);o.userData.b=1;banners.push(o);};
const banners=[];banner(-1.15,-3.0,.46,0x3b9a35);banner(1.15,-3.0,.46,0x7a2bbd);

/* ---------- mountain ---------- */
const hash=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s);};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v);};
const ridge=(x,y)=>{let s=0,a=.55,f=1;for(let k=0;k<5;k++){s+=a*(1-Math.abs(noise(x*f+k*7,y*f+3*k)*2-1));f*=2.05;a*=.5;}return s;};
function peak(cx,cz,top,R,H,off,flat,segs){const g=new THREE.PlaneGeometry(R*2,R*2,segs,segs);g.rotateX(-Math.PI/2);const p=g.attributes.position,col=[],nrm=V();
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z*1.15),k=Math.max(0,r-flat)/R;p.setY(i,-Math.pow(k,.78)*H+(ridge(x*.11*(30/R)+off,z*.11*(30/R)+off)-.75)*H*.42*smooth(clamp(k*3.2,0,1)));}
  g.computeVertexNormals();const n=g.attributes.normal,rock=new THREE.Color(0x3b3a55),lt=new THREE.Color(0x6d6a8c),snow=new THREE.Color(0xeef0ff);
  for(let i=0;i<p.count;i++){const up=n.getY(i),y=p.getY(i),c=rock.clone().lerp(lt,noise(p.getX(i)*.7+9,p.getZ(i)*.7));const s=smooth(clamp((up-.52+noise(p.getX(i)*.9,p.getZ(i)*.9)*.25-.1)*4,0,1))*clamp(1.25+y/H*1.3,0,1);c.lerp(snow,s);col.push(c.r,c.g,c.b);}
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,envMapIntensity:.45,flatShading:true}),cx,top,cz,world,R<60);}
peak(0,-2,-8.6,42,46,3.3,6.4,170);
peak(-34,-120,12,75,85,11,0,130);peak(40,-150,22,85,95,23,0,130);peak(6,-230,24,110,95,37,0,120);peak(-120,-190,24,90,90,51,0,90);peak(125,-200,22,90,90,71,0,90);

/* ---------- moon, stars, clouds, embers ---------- */
{const s=[];for(let i=0;i<700;i++){const a=rnd()*6.283,h=.12+rnd()*.88;const r=Math.sqrt(1-h*h);s.push(Math.cos(a)*r*600,h*600,Math.sin(a)*r*600);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(s,3));scene.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xffeedd,size:2,sizeAttenuation:false,fog:false,transparent:true,opacity:.75,depthWrite:false})));}
const softT=canvasTex(128,128,(g)=>{const q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.35,'rgba(255,255,255,.42)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,128,128);},true);
const moonT=canvasTex(256,256,(g)=>{g.beginPath();g.arc(128,128,122,0,7);g.clip();g.fillStyle='#fff3dc';g.fillRect(0,0,256,256);for(let i=0;i<26;i++){g.fillStyle=`rgba(190,150,150,${.08+rnd()*.16})`;g.beginPath();g.arc(rnd()*256,rnd()*256,8+rnd()*34,0,7);g.fill();}},true);
const sprite=(t,x,y,z,s,o,c=0xffffff,b)=>{const m=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,opacity:o,color:c,fog:false,depthWrite:false,blending:b||THREE.NormalBlending}));m.position.set(x,y,z);m.scale.set(s,s,1);scene.add(m);return m;};
sprite(softT,-25,97,-330,95,.5,0xffc9a0,THREE.AdditiveBlending);sprite(moonT,-25,97,-329,24,1);
const clouds=[];for(let i=0;i<46;i++){const z=-16-rnd()*95,m=sprite(softT,(rnd()-.5)*(60-z*.9),-15-rnd()*7+z*.1,z,22+rnd()*22,.34,rnd()>.5?0xffb79a:0xc98bb4);m.scale.y*=.34;clouds.push(m);}
const embers=(()=>{const n=60,p=new Float32Array(n*3);for(let i=0;i<n;i++){p[i*3]=(rnd()-.5)*13;p[i*3+1]=rnd()*22-11;p[i*3+2]=rnd()*9-4;}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
 const m=new THREE.Points(g,new THREE.PointsMaterial({map:softT,color:0xffb060,size:.2,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));scene.add(m);return m;})();

/* ---------- who is looking, and from where ----------
   viewer.dir is the direction from the screen to your eyes, in screen axes (x right, y up, z out of the glass). */
const viewer={present:false,dir:V(0,0,1),cur:V(0,0,1)};
let mode='wait',q0=null,qNow=null,away=0,settle=0,qPrev=null;
function deviceQuat(e){ // W3C deviceorientation angles -> orientation of the *screen* in the world
  const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(e.beta*rad,e.alpha*rad,-e.gamma*rad,'YXZ'));
  q.multiply(new THREE.Quaternion(-Math.SQRT1_2,0,0,Math.SQRT1_2));
  const o=(screen.orientation&&screen.orientation.angle)??window.orientation??0;
  return q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0,0,1),-o*rad));}
function onOrient(e){if(e.beta==null||e.gamma==null)return;qNow=deviceQuat({alpha:e.alpha||0,beta:e.beta,gamma:e.gamma});
  if(mode==='starting'||!q0){q0=qNow.clone();if(mode!=='gyro')setMode('gyro');}}
const msg=document.getElementById('msg'),go=document.getElementById('go'),re=document.getElementById('re');
let fade;const say=(t,ms)=>{msg.textContent=t;clearTimeout(fade);if(ms)fade=setTimeout(()=>msg.textContent='',ms);};
function setMode(m){mode=m;go.hidden=true;re.hidden=m!=='gyro';if(m==='gyro'){viewer.present=true;say('Tilt your phone. They keep watching you.',5000);}
  if(m==='pointer')say(matchMedia('(pointer:fine)').matches?'Move your mouse. That is where they think you are.':'No motion sensor here, so drag to move where they look.',7000);}
async function start(){mode='starting';go.hidden=true;let ok=true;
  try{if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission)ok=(await DeviceOrientationEvent.requestPermission())==='granted';}catch(_){ok=false;}
  if(ok){addEventListener('deviceorientation',onOrient);setTimeout(()=>{if(mode==='starting')setMode('pointer');},1300);}
  else{setMode('pointer');say('Motion access is off, so drag to move where they look.',7000);}}
go.onclick=start;re.onclick=()=>{if(qNow){q0=qNow.clone();away=0;viewer.present=true;say('Recentered.',1500);}};
const orientReset=()=>{q0=null;};
(screen.orientation&&screen.orientation.addEventListener?screen.orientation:window).addEventListener(screen.orientation?'change':'orientationchange',orientReset);
let ptrIdle=0;
function point(e){if(mode!=='pointer')return;const x=(e.clientX/innerWidth*2-1),y=-(e.clientY/innerHeight*2-1);viewer.dir.set(x*.85,y*.6,1).normalize();viewer.present=true;ptrIdle=0;}
addEventListener('pointermove',point);addEventListener('pointerdown',point);document.addEventListener('mouseleave',()=>{if(mode==='pointer')ptrIdle=99;});

function updateViewer(dt){
  if(mode==='gyro'&&qNow&&q0){
    viewer.dir.set(0,0,1).applyQuaternion(q0).applyQuaternion(_q.copy(qNow).invert());
    // Past ~65 degrees you can't be looking at the screen: nobody is there. Once the phone settles, assume you moved with it.
    if(viewer.dir.z<Math.cos(65*rad))away+=dt;else{away=0;settle=0;viewer.present=true;}
    if(away>.6){viewer.present=false;if(qPrev&&qPrev.angleTo(qNow)<.5*rad)settle+=dt;else settle=0;if(settle>2.5){q0=qNow.clone();settle=away=0;}}
    qPrev=qNow.clone();
  }else if(mode==='pointer'){ptrIdle+=dt;if(ptrIdle>4)viewer.present=false;}
  const goal=viewer.present?viewer.dir:_b.set(0,0,1);
  viewer.cur.lerp(goal,1-Math.exp(-dt*(viewer.present?16:3))).normalize();
}

/* The screen is a window: the camera sits where your eyes are, with an off-axis frustum through the glass. */
let WW=10,WH=20,DIST=36;
function resize(){const w=innerWidth,h=innerHeight,a=w/h;renderer.setSize(w,h,false);
  if(a<1){WW=10.8;WH=WW/a;if(WH<15){WH=15;WW=WH*a;}}else{WH=13.5;WW=WH*a;}DIST=Math.max(WH*1.75,26);}
addEventListener('resize',resize);resize();
const eye=V();
function placeCamera(){const d=viewer.cur,k=DIST/Math.max(d.z,.45),lim=DIST*.95;
  eye.set(clamp(d.x*k,-lim,lim),clamp(d.y*k,-DIST*.42,DIST*.75),DIST);
  const cy=innerWidth<innerHeight?-.6:.6;
  camera.position.set(eye.x,eye.y+cy,eye.z);camera.updateMatrixWorld();
  const n=2,f=900,s=n/DIST;camera.projectionMatrix.makePerspective((-WW/2-eye.x)*s,(WW/2-eye.x)*s,(WH/2-eye.y)*s,(-WH/2-eye.y)*s,n,f);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();}

const clock=new THREE.Clock();let T=0;const tg=[V(),V()];
function step(dt){T+=dt;updateViewer(dt);placeCamera();
  dragons.forEach((d,i)=>{if(viewer.present)tg[i].copy(camera.position);else dragons[1-i].head.getWorldPosition(tg[i]);});
  dragons.forEach((d,i)=>poseDragon(d,tg[i],T,dt));
  clouds.forEach((c,i)=>{c.position.x+=dt*(.12+.02*(i%5));if(c.position.x>75)c.position.x=-75;});
  const p=embers.geometry.attributes.position;for(let i=0;i<p.count;i++){let y=p.getY(i)+dt*(.25+(i%7)*.06);if(y>11)y=-11;p.setY(i,y);p.setX(i,p.getX(i)+Math.sin(T+i)*dt*.12);}p.needsUpdate=true;
  banners.forEach((b,i)=>b.rotation.x=Math.sin(T*1.3+i)*.03-.02);}
function frame(){requestAnimationFrame(frame);step(Math.min(clock.getDelta(),.1));renderer.render(scene,camera);}
frame();
window.dragonPose={viewer,dragons,camera,state:()=>({mode,present:viewer.present})};
