import {useI18n} from '../i18n/I18n';
import { createContext, useContext, useEffect, useState } from 'react';
import { convertUnit, isLengthUnit, unitValue } from '../domain/units';
import type { Unit } from '../domain/units';
import type { ReactNode } from 'react';
export type LengthPreference='auto'|'mm'|'cm'|'m';
export const LengthUnitContext=createContext<LengthPreference>('auto');
export function NumberField({label,value,onChange,unit='m',min=0,max=100,step=.01,disabled=false}:{label:string;value:number;onChange:(n:number)=>void;unit?:string;min?:number;max?:number;step?:number;disabled?:boolean}) {
  const {t}=useI18n();

  const preference=useContext(LengthUnitContext),[override,setOverride]=useState<Unit|null>(null);
  useEffect(()=>setOverride(null),[preference]);
  const convertible=isLengthUnit(unit)||unit==='kg'||unit==='t';
  const shown=override??(isLengthUnit(unit)&&preference!=='auto'?preference:unit);
  const display=(n:number)=>convertible?convertUnit(n,unit as Unit,shown as Unit):n;
  const [text,setText]=useState(unitValue(display(value)));
  useEffect(()=>setText(unitValue(display(value))),[value,shown,unit]);
  const commit=()=>{const parsed=Number(text),n=convertible?convertUnit(parsed,shown as Unit,unit as Unit):parsed;if(text.trim()&&Number.isFinite(n)&&n>=min-.000000001&&n<=max+.000000001)onChange(n);else setText(unitValue(display(value)));};
  return <label className="field"><span>{t(label)}</span><div className={`input-unit ${convertible?'convertible':''}`}><input type="number" inputMode="decimal" aria-label={t(label)} min={display(min)} max={display(max)} step={unitValue(display(step))} value={text} disabled={disabled} onChange={e=>setText(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}}/>{convertible?<select aria-label={t(`${label}单位`)} value={shown} disabled={disabled} onChange={e=>{commit();setOverride(e.target.value as Unit);}}>{(isLengthUnit(unit)?['mm','cm','m']:['kg','t']).map(u=><option key={u} value={u}>{u}</option>)}</select>:<small>{t(unit)}</small>}</div></label>;
}
export function OptionalMassField({label,value,onChange,placeholder='待确认'}:{label:string;value:number|null;onChange:(n:number|null)=>void;placeholder?:string}) {
  const {t}=useI18n();

  const [unit,setUnit]=useState<'kg'|'t'>('kg'),[text,setText]=useState(value===null?'':unitValue(value));
  useEffect(()=>setText(value===null?'':unitValue(convertUnit(value,'kg',unit))),[value,unit]);
  const commit=()=>{if(!text.trim()){onChange(null);return;}const n=convertUnit(Number(text),unit,'kg');if(Number.isFinite(n)&&n>=0&&n<=100000)onChange(n);else setText(value===null?'':unitValue(convertUnit(value,'kg',unit)));};
  return <label className="field"><span>{t(label)}</span><div className="input-unit convertible"><input type="number" inputMode="decimal" aria-label={t(label)} min={0} max={convertUnit(100000,'kg',unit)} step="any" placeholder={t(placeholder)} value={text} onChange={e=>setText(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}}/><select aria-label={t(`${label}单位`)} value={unit} onChange={e=>{commit();setUnit(e.target.value as 'kg'|'t');}}><option value="kg">kg</option><option value="t">t</option></select></div></label>;
}
export function Field({label,children}:{label:string;children:ReactNode}) {
  const {t}=useI18n();
return <label className="field"><span>{t(label)}</span>{children}</label>;}
export function TruckThumb({crane=true,long=false,color='#346e66'}:{crane?:boolean;long?:boolean;color?:string}){
  return <svg viewBox="0 0 160 70" fill="none" aria-hidden="true"><path d="M12 28h24l8 10v15H9V37l3-9Z" fill="#edf1ea" stroke="#7b8c81" strokeWidth="1.5"/><path d="M15 31h16v11H12l3-11Z" fill="#8aa7a7"/><path d="M9 48h35v8H9z" fill="#3b514b"/><path d={`M44 43h${long?104:90}v10H44z`} fill={color}/><path d="M47 45h86" stroke="#d8e3da"/><circle cx="25" cy="55" r="8" fill="#30473d"/><circle cx="25" cy="55" r="3.5" fill="#bcc7b9"/><circle cx="111" cy="55" r="8" fill="#30473d"/><circle cx="111" cy="55" r="3.5" fill="#bcc7b9"/><circle cx="131" cy="55" r="8" fill="#30473d"/><circle cx="131" cy="55" r="3.5" fill="#bcc7b9"/>{crane&&<><path d="M48 43V17l20 8-11 11" stroke="#ba664d" strokeWidth="7" strokeLinejoin="round"/><circle cx="48" cy="17" r="4" fill="#8a4939"/></>}</svg>;
}
export const fmt=(n:number)=>Number(n.toFixed(3)).toLocaleString('en-NZ',{maximumFractionDigits:3});
