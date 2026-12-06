import type { Cargo, Plan } from './types';
import { unloadBlockers } from './geometry';
import { deliveryIndices, deliveryStops, hasUnusedUnassignedLot, UNASSIGNED_LOT } from './deliveryStops';
export { hasUnusedUnassignedLot, UNASSIGNED_LOT };
const palette=['#6b88ad','#9272a2','#9b8957','#6f9764','#bc7185','#658f9b'];
export function colorForLot(id:string):string {
  if(id==='lot1')return '#d98b45';if(id==='lot2')return '#4d9290';
  let hash=0;for(const c of id)hash=((hash<<5)-hash+c.charCodeAt(0))|0;
  return palette[Math.abs(hash)%palette.length];
}
export function cargoColor(_p:Plan,id:string):string {return colorForLot(id);}
export function deliveryIndex(p:Plan,id:string):number {return deliveryIndices(p).get(id) ?? -1;}
export function nextToUnload(p:Plan):Cargo|null {
  const loaded = p.cargo.filter(c => c.status === "loaded");
  const loadedOrders = new Set(loaded.map(c => c.lot));
  const stop = deliveryStops(p).find(({ orders }) => orders.some(order => loadedOrders.has(order.id)));
  if (!stop) return null;
  const due = new Set(stop.orders.map(order => order.id));
  return loaded.filter(c => due.has(c.lot)).sort((a, b) => b.y - a.y)
    .find(c => !unloadBlockers(c, loaded).length) ?? null;
}
export function reorderStop(p:Plan,id:string,delta:number):Plan {
  const stops = deliveryStops(p);
  const from = stops.findIndex(stop => stop.orders.some(order => order.id === id));
  const to = from + delta;
  if (from < 0 || to < 0 || to >= stops.length || !Number.isInteger(to)) return p;
  [stops[from], stops[to]] = [stops[to], stops[from]];
  const lots = stops.flatMap(stop => stop.orders);
  if (hasUnusedUnassignedLot(p)) lots.unshift(p.lots.find(lot => lot.id === UNASSIGNED_LOT)!);
  return { ...p, lots };
}
export function removeStop(p:Plan,id:string):Plan {
  if(p.cargo.some(c=>c.lot===id))throw new Error('请先将该配送单的货物转移到其他配送单');
  if(p.lots.length<=1)throw new Error('至少保留一条配送记录');
  return {...p,lots:p.lots.filter(l=>l.id!==id)};
}
