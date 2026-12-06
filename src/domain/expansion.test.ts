import { describe, expect, it } from 'vitest';
import { createSeed } from './seed';
import { checkedPlan, parsePlan } from './storage';
import { assessPlan, validatePlacement, weightSummary } from './geometry';
import { nextToUnload, reorderStop, removeStop, deliveryIndex, cargoColor } from './delivery';
import { convertUnit } from './units';
import { yardLayout, yardBounds, transferAtPoint, parkCargo, prepareYardEdit } from './yard';

describe('independent delivery records',()=>{
  it('keeps duplicate addresses and cargo assignment when reordered',()=>{
    const p=createSeed();p.lots.push({id:'job-3',name:'订单 003',address:p.lots[0].address,note:'',orderRef:'SO-003'});
    p.cargo[0].lot='job-3';
    expect(parsePlan(JSON.stringify(p)).lots).toHaveLength(3);
    const sorted=reorderStop(p,'job-3',-1);
    expect(sorted.lots[1].id).toBe('job-3');expect(sorted.cargo[0].lot).toBe('job-3');
    expect(deliveryIndex(sorted,'job-3')).toBe(1);
    expect(cargoColor(sorted,'job-3')).not.toBeUndefined();
  });
  it('blocks removing an occupied record and permits removing an empty record',()=>{
    const p=createSeed();expect(()=>removeStop(p,'lot1')).toThrow(/货物/);
    p.lots.push({id:'empty',name:'空单',address:'相同地址',note:''});
    expect(removeStop(p,'empty').lots).toHaveLength(2);
    expect(()=>checkedPlan({...p,cargo:p.cargo.map(c=>({...c,lot:'missing'}))})).toThrow();
  });
  it('unloads by user order and detects later-stop cargo blocking an earlier stop',()=>{
    const p=createSeed();p.lots.reverse();
    expect(nextToUnload(p)).toBeNull();
    expect(assessPlan(p).some(w=>w.code==='sequence')).toBe(true);
    const after={...p,cargo:p.cargo.map(c=>c.lot==='lot1'?{...c,status:'unloaded' as const}:c)};
    expect(nextToUnload(after)?.lot).toBe('lot2');
  });
  it('preserves legacy plans and rejects duplicate record IDs',()=>{
    const p=createSeed();expect(parsePlan(JSON.stringify(p)).cargo).toHaveLength(5);
    expect(()=>checkedPlan({...p,lots:[p.lots[0],p.lots[0]]})).toThrow();
  });
});
describe('visibility is visual only',()=>{
  it('hidden packages still contribute weight and collisions',()=>{
    const p=createSeed(),hidden={...p.cargo[0],hidden:true};
    expect(checkedPlan({...p,cargo:[hidden,...p.cargo.slice(1)]}).cargo[0].hidden).toBe(true);
    expect(weightSummary([hidden]).kg).toBe(weightSummary([p.cargo[0]]).kg);
    expect(validatePlacement({...hidden,id:'other'},[hidden],p.vehicle)).toMatch(/重叠/);
  });
});
describe('unit changes preserve real geometry',()=>{
  it('converts mm cm m and kg t bidirectionally without rounding away millimetres',()=>{
    expect(convertUnit(6000,'mm','m')).toBe(6);
    expect(convertUnit(85,'mm','cm')).toBe(8.5);
    expect(convertUnit(.085,'m','mm')).toBe(85);
    expect(convertUnit(1560,'kg','t')).toBe(1.56);
    expect(convertUnit(convertUnit(12.345,'mm','m'),'m','mm')).toBeCloseTo(12.345,8);
    expect(()=>convertUnit(1,'kg','mm')).toThrow();
  });
});
describe('full-size yard and truck transfers',()=>{
  it('re-parks a resized yard pack without overlap and reports imported overlaps',()=>{
    const p=createSeed();p.cargo=p.cargo.slice(0,2).map((c,i)=>({...c,status:'staged',yardX:-5.2+i,yardZ:.2}));
    const edited=prepareYardEdit(p,{...p.cargo[0],width:2});
    const next={...p,cargo:[edited,p.cargo[1]]};
    expect(assessPlan(next).some(w=>w.code==='yard-overlap')).toBe(false);
    const broken={...p,cargo:p.cargo.map(c=>({...c,yardX:-5.2}))};
    expect(assessPlan(broken).some(w=>w.code==='yard-overlap')).toBe(true);
  });
  it('generated positions remain serializable beyond 64 six-metre packs',()=>{
    const p=createSeed();const template=p.cargo[0];
    p.cargo=Array.from({length:65},(_,i)=>({...template,id:`pack-${i}`,status:'staged'}));
    const last=parkCargo(p,'pack-64');
    expect(last.yardZ).toBeGreaterThan(200);
    expect(checkedPlan({...p,cargo:p.cargo.map(c=>c.id===last.id?last:c)}).cargo).toHaveLength(65);
  });
  it('places staged packs at true size in separate positions and roundtrips saved ground coordinates',()=>{
    const p=createSeed();p.cargo=p.cargo.map(c=>({...c,status:'staged'}));
    const layout=yardLayout(p);
    expect(layout).toHaveLength(5);
    const a=layout[0];expect(a.length).toBe(6);
    for(let i=0;i<layout.length;i++)for(let j=i+1;j<layout.length;j++){
      const a=layout[i],b=layout[j];expect(Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>0&&Math.min(a.z+a.length,b.z+b.length)-Math.max(a.z,b.z)>0).toBe(false);
    }
    const b=yardBounds(p);expect(b.maxX).toBeLessThan(-p.vehicle.width/2);
    const imported=checkedPlan({...p,cargo:p.cargo.map((c,i)=>({...c,yardX:layout[i].x,yardZ:layout[i].z}))});
    expect(imported.cargo[0].yardX).toBe(a.x);
  });
  it('cannot move a hidden supporting package to the yard',()=>{
    const p=createSeed();p.cargo[2].hidden=true;
    const b=yardBounds(p);
    expect(()=>transferAtPoint(p,'L2-A',b.minX+1,3,'yard')).toThrow(/上层/);
  });
  it('moves a top package to the yard and then back to a legal deck position',()=>{
    const p=createSeed(),b=yardBounds(p);
    const moved=transferAtPoint(p,'L1-A',b.minX+1,3.25,'yard');
    expect(moved.status).toBe('staged');expect(moved.yardX).toBeDefined();
    const next={...p,cargo:p.cargo.map(c=>c.id===moved.id?moved:c)};
    const loaded=transferAtPoint(next,'L1-A',.31-p.vehicle.width/2+.4,3.25,'truck');
    expect(loaded.status).toBe('loaded');expect(loaded.y).toBeCloseTo(.69);
    expect(validatePlacement(loaded,next.cargo,p.vehicle)).toBeNull();
  });
});
