import * as T from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {controls} from './guidance.mjs';
import {formation,framing} from './framing.mjs';
import {atmosphere} from './sky.mjs';

const canvas=document.querySelector('canvas'), status=document.querySelector('output');
let timer;
function say(message,timeout=0){
  clearTimeout(timer);
  status.textContent=message;
  if(timeout) timer=setTimeout(()=>status.textContent='',timeout);
}

async function loadDragon(color,tier,progress){
  const path='./assets/models/'+color+'/';
  const response=await fetch(path+tier+'.json');
  if(!response.ok) throw Error('Missing model configuration for '+color);
  const config=await response.json();
  const manager=new T.LoadingManager();
  let failed=false;
  manager.onError=()=>failed=true;
  const gltf=await new GLTFLoader(manager).loadAsync(path+tier+'.glb',progress);
  const model=gltf.scene;
  const clip=T.AnimationClip.findByName(gltf.animations,config.clip);
  const bones=new Set();
  model.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    mesh.frustumCulled=false;
    if(!mesh.material.map) failed=true;
    const {skinIndex,skinWeight}=mesh.geometry.attributes;
    for(let i=0;i<skinIndex.count;i++){
      for(let k=0;k<4;k++)if(skinWeight.getComponent(i,k)>.01)
        bones.add(mesh.skeleton.bones[skinIndex.getComponent(i,k)]);
    }
  });
  if(failed || !clip?.validate() || !(clip.duration>0)) throw Error('Invalid materials or animation');
  const resolve=name=>{
    const bone=model.getObjectByName(name);
    if(!bone?.isBone || !bones.has(bone)) throw Error('Missing weighted control '+name);
    return bone;
  };
  for(const key of ['wingL','wingR','frontL','frontR','hindL','hindR','tail','neck']){
    const chain=config[key];
    if(!Array.isArray(chain)||chain.length<2)throw Error('Missing chain '+key);
    chain.forEach(resolve);
    if(key.startsWith('wing')||key==='tail'){
      for(const name of chain)if(!clip.tracks.some(t=>t.name===name+'.quaternion'))
        throw Error('Missing flight track '+name);
    }
  }
  const neck=config.neck.map(resolve);
  const mixer=new T.AnimationMixer(model);
  const action=mixer.clipAction(clip).play();
  action.time=config.phase*clip.duration;
  const root=new T.Group(),alignment=new T.Group();
  root.add(alignment);
  alignment.add(model);
  alignment.scale.setScalar(config.scale);
  alignment.quaternion.fromArray(config.rotation);
  alignment.position.fromArray(config.position);
  // Restore the previous unmodified clip pose even for unkeyed neck joints.
  const base=neck.map(b=>b.quaternion.clone());
  const dir=new T.Vector3(), world=new T.Quaternion(), turn=new T.Quaternion();
  const forward=new T.Vector3().fromArray(config.headForward).normalize();
  const head=neck.at(-1);
  return {root,bounds:config.bounds,update(dt,time,camera){
    neck.forEach((b,i)=>b.quaternion.copy(base[i]));
    mixer.update(dt);
    neck.forEach((b,i)=>base[i].copy(b.quaternion));
    root.position.y=config.bob*Math.sin(time*2*Math.PI/clip.duration+config.phase*2*Math.PI);
    neck.forEach((bone,i)=>{
      head.getWorldPosition(dir);
      dir.subVectors(camera.position,dir).normalize();
      head.getWorldQuaternion(world);
      const axis=forward.clone().applyQuaternion(world);
      turn.setFromUnitVectors(axis,dir);
      const angle=turn.angleTo(new T.Quaternion());
      const fraction=Math.min(1/(neck.length-i),config.limits[i]/Math.max(.00001,angle));
      turn.slerp(new T.Quaternion(),1-fraction);
      bone.parent.getWorldQuaternion(world);
      bone.quaternion.premultiply(turn.premultiply(world.clone().invert()).multiply(world));
    });
  }};
}

async function start(){
  const mobile=matchMedia('(pointer:coarse)').matches||navigator.deviceMemory<=4;
  const renderer=new T.WebGLRenderer({canvas,antialias:true});
  if(!renderer.capabilities.isWebGL2)throw Error('WebGL 2 required');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,.01,200);
  const sky=atmosphere(renderer,mobile);
  scene.background=sky.texture;
  const key=new T.DirectionalLight(0xfff3e3,2.4);
  key.position.set(-4,6,5);
  scene.add(key,new T.HemisphereLight(0xe6f5ff,0xc2cde9,1.8));
  const group=new T.Group();
  scene.add(group);
  let pair,bounds,fit,low=false,slow=0;
  function resize(){
    const css=getComputedStyle(canvas);
    const w=innerWidth-parseFloat(css.left)-parseFloat(css.right);
    const h=innerHeight-parseFloat(css.top)-parseFloat(css.bottom);
    renderer.setPixelRatio(Math.min(devicePixelRatio,low?1:mobile?1.35:2));
    renderer.setSize(w,h);
    sky.resize(w,h,low);
    if(!bounds)return;
    camera.aspect=w/h;
    fit=framing(bounds,w/h);
    camera.position.z=fit.distance;
    camera.fov=fit.fov;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize',resize);
  window.visualViewport?.addEventListener('resize',resize);
  let clock=0,last,guide;
  document.addEventListener('visibilitychange',()=>last=undefined);
  renderer.setAnimationLoop(now=>{
    const dt=last===undefined?0:Math.min(.05,(now-last)*.001);
    last=now;
    clock+=dt;
    if(!low && (slow=Math.max(0,slow+(dt>.034?1:-1)))>45){low=true;resize()}
    sky.draw(clock);
    if(guide){
      group.position.y=guide.update(dt)*fit.travel-bounds.centerY;
      pair.forEach(d=>d.update(dt,clock,camera));
    }
    renderer.render(scene,camera);
  });
  if(location.search==='?sky'){
    canvas.setAttribute('aria-label','Volumetric sky study');
    say('');
    return;
  }
  const loaded=[0,0];
  say('Loading both dragons…');
  try{
    pair=await Promise.all(['green','purple'].map((color,i)=>loadDragon(color,mobile?'mobile':'desktop',e=>{
      if(e.total){
        loaded[i]=e.loaded/e.total;
        say('Loading dragons · '+Math.floor(50*(loaded[0]+loaded[1]))+'%');
      }
    })));
    bounds=formation(...pair.map(d=>d.bounds));
    resize();
    pair.forEach((d,i)=>{d.root.position.x=bounds.x[i];group.add(d.root)});
    guide=controls(canvas,document.querySelector('button'),msg=>say(msg,4000));
    say('Drag up or down to steer',3500);
  }catch(error){
    console.error(error);
    say('The dragon pair could not load. Check the flight assets and reload.');
  }
}
start().catch(error=>{console.error(error);say('Sky unavailable. Use a browser with WebGL 2 enabled.')});
