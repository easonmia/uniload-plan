import { expect,it } from 'vitest';
import * as T from 'three';
import { createSeed } from '../domain/seed';
import { resolveDropTarget } from './dropTarget';
it('chooses visible truck cargo before the farther ground projection from the right side',()=>{
  const p=createSeed(),truck=new T.Group(),cargo=new T.Group(),yard=new T.Group(),pack=new T.Group();
  pack.userData.cargoId='L1-A';
  const mesh=new T.Mesh(new T.BoxGeometry(.8,.8,6),new T.MeshBasicMaterial());mesh.position.set(-.54,2.34,3.25);pack.add(mesh);cargo.add(pack);
  const ground=new T.Mesh(new T.PlaneGeometry(30,30),new T.MeshBasicMaterial({side:T.DoubleSide}));ground.rotation.x=-Math.PI/2;yard.add(ground);
  truck.updateMatrixWorld(true);cargo.updateMatrixWorld(true);yard.updateMatrixWorld(true);
  const origin=new T.Vector3(10,8,7),ray=new T.Raycaster(origin,new T.Vector3(-.54,2.74,3.25).sub(origin).normalize());
  expect(resolveDropTarget(ray,{truck,cargo,yard},p,'dragged')?.target).toBe('truck');
});
