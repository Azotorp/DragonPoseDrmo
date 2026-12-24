import assert from 'node:assert/strict';
import {Guidance,orientation} from '../src/guidance.mjs';
import {formation,framing} from '../src/framing.mjs';

for (const angle of [0,90,-90,270]) {
  const g=new Guidance();
  const device=(pitch)=>orientation({beta:-pitch*Math.cos(angle*Math.PI/180),
    gamma:pitch*Math.sin(angle*Math.PI/180),alpha:0},angle);
  g.sample(device(0));
  g.sample(device(2));
  assert.equal(g.target,0);
  g.sample(device(12));
  assert.ok(g.target>0.5, String(angle));
  g.sample(device(-22));
  assert.equal(g.target,-1);
  g.pointer=1;
  g.steer(35,{top:10,height:100});
  g.sample(device(-18));
  assert.equal(g.target,.5);
  g.pointer=null;
  g.rebase();
  g.sample(device(-18));
  assert.equal(g.target,.5);
  for(let i=0;i<60;i++)g.update(1/60);
  assert.ok(Math.abs(g.height-.5*(1-Math.exp(-6)))<1e-8);
}
assert.equal(orientation({beta:null,gamma:0},0),null);
const a={minX:-2,maxX:2.2,minY:-1,maxY:1.1,maxZ:1};
const b={...a,minX:-2.4};
const f=formation(a,b);
assert.ok(f.x[1]+b.minX-f.x[0]-a.maxX>=f.gap-1e-9);
for(const aspect of [390/844,844/390,16/9,3440/1440,4]){
  const {distance,fov,travel}=framing(f,aspect);
  const half=(distance-f.nearZ)*Math.tan(fov*Math.PI/360);
  assert.ok(travel>0 && travel+f.halfHeight<half && f.halfWidth<half*aspect);
}
console.log('Passed orientation, handoff, damping and synthetic envelope tests');
