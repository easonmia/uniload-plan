import * as T from 'three';
import type { Plan } from '../domain/types';
/** Classify the nearest visible physical surface, not its projection onto the floor. */
export function resolveDropTarget(ray:T.Raycaster,groups:{truck:T.Group;cargo:T.Group;yard:T.Group},plan:Plan,excludeId:string):{target:'truck'|'yard';x:number;z:number}|null {
  for(const hit of ray.intersectObjects([groups.truck,groups.cargo,...(groups.yard.visible?[groups.yard]:[])],true)){
    if(!(hit.object instanceof T.Mesh))continue;
    let node:T.Object3D|null=hit.object,root:T.Object3D|null=null;
    while(node){if(node.parent===groups.cargo){root=node;break;}if(node===groups.truck||node===groups.yard){root=node;break;}node=node.parent;}
    if(!root)continue;
    if(root.userData.cargoId===excludeId)continue;
    const target=root===groups.yard?'yard':root===groups.truck?'truck':plan.cargo.find(c=>c.id===root.userData.cargoId)?.status==='loaded'?'truck':'yard';
    return {target,x:hit.point.x,z:hit.point.z};
  }
  return null;
}
