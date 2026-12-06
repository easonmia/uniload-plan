import type { Cargo, Plan, Warning } from './types';
import { dimensions, round, settleHeight, snapPosition, unloadBlockers, validatePlacement } from './geometry';
export interface YardPack {id:string;x:number;z:number;width:number;length:number}
export function prepareYardEdit(p:Plan,c:Cargo):Cargo {
  const old=p.cargo.find(o=>o.id===c.id);
  if(c.status==='loaded'||(old&&old.length===c.length&&old.width===c.width&&old.rotated===c.rotated))return c;
  const parked=parkCargo({...p,cargo:p.cargo.map(o=>o.id===c.id?c:o)},c.id,c.status);
  return {...parked,hidden:c.hidden};
}
export function inspectYard(p:Plan):Warning[] {
  const layout=yardLayout(p),out:Warning[]=[];const b=yardBounds(p);
  layout.forEach((a,i)=>{
    if(a.x<b.minX-.001||a.x+a.width>b.maxX+.001||a.z<0||a.z+a.length>b.maxZ+.001)out.push({code:'yard-boundary',level:'error',title:`${a.id} · 超出待装区`,detail:'请重新放置整包货物，不能侵入货车或作业通道。',cargoId:a.id});
    const other=layout.slice(i+1).find(b=>intersects(a,b));
    if(other)out.push({code:'yard-overlap',level:'error',title:`${a.id} · 待装区重叠`,detail:`与 ${other.id} 的实际包装外尺寸重叠，请重新摆放。`,cargoId:a.id});
  });return out;
}
const intersects=(a:YardPack,b:YardPack)=>Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>.0001&&Math.min(a.z+a.length,b.z+b.length)-Math.max(a.z,b.z)>.0001;
function spacing(p:Plan){return {w:Math.max(1.2,...p.cargo.map(c=>dimensions(c).width))+.3,l:Math.max(6,...p.cargo.map(c=>dimensions(c).length))+.3};}
export function yardBounds(p:Plan):{minX:number;maxX:number;minZ:number;maxZ:number} {
  const s=spacing(p),packs=p.cargo.filter(c=>c.status!=='loaded');
  const maxX=-p.vehicle.width/2-.8,minX=Math.min(maxX-s.w*2-.4,...packs.flatMap(c=>c.yardX===undefined?[]:[c.yardX-.15]));
  return {minX:round(minX),maxX:round(maxX),minZ:0,maxZ:Math.max(p.vehicle.length+.4,Math.ceil(packs.length/2)*s.l+.4,...packs.flatMap(c=>c.yardZ===undefined?[]:[c.yardZ+dimensions(c).length+.15]))};
}
export function yardLayout(p:Plan):YardPack[] {
  const b=yardBounds(p),s=spacing(p),result:YardPack[]=[];
  const pending=p.cargo.filter(c=>c.status!=='loaded');
  for(const c of pending.filter(c=>c.yardX!==undefined&&c.yardZ!==undefined)){const d=dimensions(c);result.push({id:c.id,x:c.yardX!,z:c.yardZ!,width:d.width,length:d.length});}
  for(const c of pending.filter(c=>c.yardX===undefined||c.yardZ===undefined)) {
    const d=dimensions(c);let placed=false;
    for(let row=0;row<100&&!placed;row++)for(let col=0;col<2&&!placed;col++){
      const pack={id:c.id,x:round(b.maxX-s.w*2-.2+col*s.w),z:round(.2+row*s.l),width:d.width,length:d.length};
      if(!result.some(r=>intersects(pack,r))){result.push(pack);placed=true;}
    }
  }
  return result;
}
export function parkCargo(p:Plan,id:string,status:'staged'|'unloaded'='staged'):Cargo {
  const c=p.cargo.find(c=>c.id===id);if(!c)throw new Error('未找到货物');
  if(c.status==='loaded'&&unloadBlockers(c,p.cargo).length)throw new Error('请先移开上层货物，再将下层包装移入待装区');
  const next={...c,status,hidden:false,yardX:undefined,yardZ:undefined};
  const pack=yardLayout({...p,cargo:p.cargo.map(c=>c.id===id?next:c)}).find(c=>c.id===id)!;
  return {...next,yardX:pack.x,yardZ:pack.z};
}
export function transferAtPoint(p:Plan,id:string,x:number,z:number,target:'truck'|'yard',snap=true):Cargo {
  const c=p.cargo.find(c=>c.id===id);if(!c)throw new Error('未找到货物');
  if(![x,z].every(Number.isFinite))throw new Error('放置位置无效');
  if(c.status==='loaded'&&unloadBlockers(c,p.cargo).length)throw new Error('请先移开上层货物，再移动下层包装');
  const d=dimensions(c);
  if(target==='yard'){
    const pack={id,x:round(x-d.width/2),z:round(z-d.length/2),width:d.width,length:d.length};
    const b=yardBounds({...p,cargo:p.cargo.map(o=>o.id===id?{...o,status:'staged'}:o)});
    if(pack.x<b.minX||pack.x+d.width>b.maxX+.001||pack.z<b.minZ||pack.z+d.length>b.maxZ+.001)throw new Error('请将整包货物放在待装区边界内');
    if(yardLayout(p).some(o=>o.id!==id&&intersects(pack,o)))throw new Error('待装区货物重叠，请选择空位');
    return {...c,status:'staged',hidden:false,yardX:pack.x,yardZ:pack.z};
  }
  let next:Cargo={...c,status:'loaded',hidden:false,x:round(x+p.vehicle.width/2-d.width/2),z:round(z-d.length/2)};
  if(snap)next=snapPosition(next,p.cargo,p.vehicle);
  if(c.status!=='loaded')next={...next,y:settleHeight(next,p.cargo)};
  const error=validatePlacement(next,p.cargo,p.vehicle);if(error)throw new Error(error);
  return next;
}
