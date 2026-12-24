import * as T from '../src/vendor/three.module.min.js';
import {measure} from '../src/envelope.mjs';
import assert from 'node:assert/strict';
const geometry=new T.BufferGeometry();
geometry.setAttribute('position',new T.Float32BufferAttribute([2,0,0],3));
geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute([0,0,0,0],4));
geometry.setAttribute('skinWeight',new T.Float32BufferAttribute([1,0,0,0],4));
const mesh=new T.SkinnedMesh(geometry,new T.MeshBasicMaterial());
const joint=new T.Bone();
mesh.add(joint);
mesh.bind(new T.Skeleton([joint]));
const bounds=measure(mesh,(phase,y)=>{
  joint.rotation.z=phase*2*Math.PI;
  mesh.position.y=y;
},[-1,1],60,0);
assert.deepEqual(bounds,{minX:-2,maxX:2,minY:-3,maxY:3,minZ:0,maxZ:0});
console.log('Skinned test vertex traced full circle with both pose offsets');
