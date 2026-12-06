import { describe, expect, it } from 'vitest';
import { createSeed } from './seed';
import { assessPlan, dimensions, snapPosition, unloadBlockers, validatePlacement, supportRatio, suggestPlacement } from './geometry';
import { parsePlan } from './storage';
import { checkedPlan } from './storage';
import { PointerSession } from '../scene/pointerSession';

describe('metre-based loading rules', () => {
  const seed = createSeed();
  const base = seed.cargo.find(c => c.id === 'L2-A')!;
  it('6m sample nearly fills deck and plywood fronts touch without a gap', () => {
    expect(dimensions(base).length / seed.vehicle.length).toBeCloseTo(6 / 6.5);
    const [a, b] = ['L2-B', 'L2-C'].map(id => seed.cargo.find(c => c.id === id)!);
    expect(a.z + dimensions(a).length).toBeCloseTo(b.z);
    expect(a.height).toBe(.085);
    expect(dimensions(a).height).toBe(.235);
  });
  it('upper bundles are also face-to-face rather than separated by a cosmetic gap', () => {
    const a=seed.cargo.find(c=>c.id==='L1-A')!,b=seed.cargo.find(c=>c.id==='L1-B')!;
    expect(a.x+dimensions(a).width).toBeCloseTo(b.x);
  });
  it('rejects rotation outside the deck and non-finite dimensions', () => {
    expect(validatePlacement({...base, rotated: true}, [], seed.vehicle)).toMatch(/边界/);
    expect(validatePlacement({...base, width: NaN}, [], seed.vehicle)).toMatch(/有效/);
    expect(validatePlacement({...base, length: -1}, [], seed.vehicle)).toMatch(/有效/);
  });
  it('allows touching faces but rejects intersecting volumes', () => {
    const a = {...base, x: 0, width: 1};
    const b = {...base, id: 'second', x: 1, width: 1};
    expect(validatePlacement(b, [a], seed.vehicle)).toBeNull();
    expect(validatePlacement({...b, x: .99}, [a], seed.vehicle)).toMatch(/重叠/);
  });
  it('does not accept a completely floating upper package', () => {
    expect(validatePlacement({...base,y:2},[],seed.vehicle)).toMatch(/支撑/);
  });
  it('snaps to a neighbouring face rather than silently overlapping it', () => {
    const a = {...base, x: 0, width: 1};
    const b = {...base, id: 'b', width: 1, x: 1.035};
    expect(snapPosition(b, [a], seed.vehicle).x).toBeCloseTo(1);
  });
  it('checks top load before removing the supporting lower bundle', () => {
    expect(unloadBlockers(base, seed.cargo).map(c => c.id)).toContain('L1-A');
    const top = seed.cargo.find(c => c.id === 'L1-A')!;
    expect(unloadBlockers(top, seed.cargo)).toHaveLength(0);
  });
  it('reports unsupported span and does not claim unknown weights are verified', () => {
    const top = seed.cargo.find(c => c.id === 'L1-B')!;
    expect(supportRatio(top, seed.cargo)).toBeCloseTo(.8);
    expect(assessPlan(seed).some(w => w.code === 'support')).toBe(true);
    expect(assessPlan(seed).some(w => w.code === 'mass')).toBe(true);
  });
  it('returns no candidate when an object cannot fit and handles a rotated fit', () => {
    expect(suggestPlacement({...base, length: 20, width: 20}, [], seed.vehicle)).toBeNull();
    const candidate = suggestPlacement({...base, length: 2.4, width: 3, z: 0}, [], {...seed.vehicle, length: 4, width: 2.5});
    expect(candidate?.rotated).toBe(true);
  });
  it('seed has no volume intersections or deck boundary errors', () => {
    for(const item of seed.cargo) expect(validatePlacement(item, seed.cargo, seed.vehicle)).toBeNull();
  });
});

describe('plan import boundary', () => {
  it('validates composed package dimensions before a plan can be saved', () => {
    const p=createSeed();
    expect(()=>checkedPlan({...p,cargo:[...p.cargo,{...p.cargo[0],id:'large',height:50,status:'staged'}]})).toThrow();
    expect(checkedPlan(p).cargo).toHaveLength(5);
  });
  it('accepts its own export, rejects broken records and unsupported schemas', () => {
    const seed = createSeed();
    expect(parsePlan(JSON.stringify(seed)).cargo).toHaveLength(5);
    expect(() => parsePlan('{')).toThrow();
    expect(() => parsePlan(JSON.stringify({...seed, schema: 99}))).toThrow();
    expect(() => parsePlan(JSON.stringify({...seed, cargo: [{id:'bad'}]}))).toThrow();
    expect(() => parsePlan(JSON.stringify({...seed, vehicle:{...seed.vehicle, width: -5}}))).toThrow();
    expect(() => parsePlan(JSON.stringify({...seed, cargo: [...seed.cargo, seed.cargo[0]]}))).toThrow();
  });
});

describe('touch drag ownership',()=>{
  it('second finger cannot replace or finish the first finger drag',()=>{
    const session=new PointerSession();
    expect(session.begin(10)).toBe(true);
    expect(session.begin(20)).toBe(false);
    expect(session.owns(20)).toBe(false);
    expect(session.end(20)).toBe(false);
    expect(session.owns(10)).toBe(true);
    expect(session.end(10)).toBe(true);
    expect(session.begin(20)).toBe(true);
  });
});
