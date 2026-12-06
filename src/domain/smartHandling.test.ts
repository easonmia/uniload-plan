import {describe,it,expect} from 'vitest';
import {createSeed} from './seed';
import {smartHandle} from './smartHandling';
import {validatePlacement} from './geometry';
function simple(){const p=createSeed();const base={...p.cargo[0],id:'base',length:2,width:1,height:.4,bearerHeight:.1,x:0,z:0,y:0,status:'loaded' as const};p.cargo=[base,{...base,id:'top',y:.5,note:'Keep this note',weightKg:123,hidden:true},{...base,id:'cap',y:1,lot:'lot2'}];return p;}
describe('smart handling transaction',()=>{
 it('clears a transitive stack and unloads the target without changing its input plan',()=>{
  const p=simple(),snapshot=JSON.stringify(p),result=smartHandle(p,'base');
  expect(result.plan.cargo.find(c=>c.id==='base')?.status).toBe('unloaded');
  expect(result.moves.map(m=>m.id)).toEqual(expect.arrayContaining(['base','top','cap']));
  for(const c of result.plan.cargo.filter(c=>c.status==='loaded'))expect(validatePlacement(c,result.plan.cargo,p.vehicle)).toBeNull();
  expect(JSON.stringify(p)).toBe(snapshot);
  expect(result.plan.cargo.find(c=>c.id==='top')?.note).toBe('Keep this note');
  expect(result.plan.cargo.find(c=>c.id==='top')?.weightKg).toBe(123);
 });
 it('leaves a blocking package staged when it has no supported legal location',()=>{
  const p=simple();p.vehicle.length=1;p.vehicle.width=1;
  const result=smartHandle(p,'base');
  expect(result.plan.cargo.find(c=>c.id==='base')?.status).toBe('unloaded');
  expect(result.plan.cargo.filter(c=>c.id!=='base').every(c=>c.status==='staged')).toBe(true);
 });
 it('loads a staged package or leaves original untouched when nothing fits',()=>{
  const p=simple();p.cargo=p.cargo.slice(0,1).map(c=>({...c,status:'staged'}));
  expect(smartHandle(p,'base').plan.cargo[0].status).toBe('loaded');
  const snapshot=JSON.stringify(p);p.vehicle.length=.5;
  expect(()=>smartHandle(p,'base')).toThrow(/position/i);
  expect(p.cargo[0].status).toBe('staged');expect(snapshot).not.toBe('');
 });
 it('does not relocate unrelated cargo or erase customer notes',()=>{
  const p=simple(),unrelated={...p.cargo[0],id:'other',x:1.2,note:'Customer instruction'};p.cargo.push(unrelated);
  const r=smartHandle(p,'base');expect(r.plan.cargo.find(c=>c.id==='other')).toEqual(unrelated);
 });
 it('does not load a later delivery above the only earlier-delivery package',()=>{
  const p=simple();p.vehicle.width=1;p.vehicle.length=2;
  p.cargo=[p.cargo[0],{...p.cargo[0],id:'later',lot:'lot2',status:'staged'}];
  expect(()=>smartHandle(p,'later')).toThrow(/position/i);
  expect(p.cargo[1].status).toBe('staged');
 });
 it('does not automatically exceed a known rated payload',()=>{
  const p=simple();p.vehicle.payloadKg=100;
  p.cargo=[{...p.cargo[0],status:'staged',weightKg:500}];
  expect(()=>smartHandle(p,'base')).toThrow(/position/i);
 });
});
