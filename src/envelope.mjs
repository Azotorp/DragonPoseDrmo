import {Box3,Vector3} from './vendor/three.module.min.js';

// Offline only. Pose a detached flight root at the origin for each sample.
// Supply all gaze and body extremes independently of the phase.
export function measure(root,pose,extremes,samples=180,pad=.035){
  if(root.parent || !extremes.length || samples<2) throw Error('Invalid sampling setup');
  const box=new Box3(),point=new Vector3();
  for(const state of extremes){
    for(let frame=0;frame<samples;frame++){
      pose(frame/samples,state);
      root.updateMatrixWorld(true);
      root.traverseVisible(mesh=>{
        if(!mesh.isMesh)return;
        if(mesh.isSkinnedMesh)mesh.skeleton.update();
        const count=mesh.geometry.attributes.position.count;
        for(let i=0;i<count;i++){
          mesh.getVertexPosition(i,point);
          box.expandByPoint(point.applyMatrix4(mesh.matrixWorld));
        }
      });
    }
  }
  if(box.isEmpty()||!Number.isFinite(box.getSize(point).length())) throw Error('Invalid posed geometry');
  box.expandByScalar(pad*point.length());
  const {min,max}=box;
  return {minX:min.x,maxX:max.x,minY:min.y,maxY:max.y,minZ:min.z,maxZ:max.z};
}
