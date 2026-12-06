export type Unit='mm'|'cm'|'m'|'kg'|'t';
const scale:Record<Unit,number>={mm:.001,cm:.01,m:1,kg:1,t:1000};
export const isLengthUnit=(u:string):u is 'm'|'cm'|'mm'=>['m','cm','mm'].includes(u);
export function convertUnit(value:number,from:Unit,to:Unit):number {
  if(isLengthUnit(from)!==isLengthUnit(to))throw new Error('不能换算不同种类的单位');
  return value*scale[from]/scale[to];
}
export function unitValue(n:number):string {return String(Number(n.toFixed(8)));}
