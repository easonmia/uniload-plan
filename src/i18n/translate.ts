import messages from './messages.json';
export type Language='en'|'zh';
export function initialLanguage(saved:string|null):Language {return saved==='zh'?'zh':'en';}
const forward=new Map<string,string>(Object.entries(messages));
const reverse=new Map<string,string>(Object.entries(messages).map(([zh,en])=>[en,zh]));
const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function patterns(entries:Iterable<[string,string]>) {
 return [...entries].filter(([source])=>/\{\d+\}/.test(source)).map(([source,target])=>{
  const slots:number[]=[];let expression='',index=0;
  for(const match of source.matchAll(/\{(\d+)\}/g)){expression+=escape(source.slice(index,match.index))+'([\\s\\S]*?)';slots.push(Number(match[1]));index=match.index!+match[0].length;}
  expression+=escape(source.slice(index));return {regex:new RegExp('^'+expression+'$'),slots,target};
 });
}
const enPatterns=patterns(forward),zhPatterns=patterns(reverse);
/** Only call for system-owned copy; customer fields are deliberately rendered verbatim. */
export function translate(text:string,language:Language):string {
 const map=language==='en'?forward:reverse,exact=map.get(text);if(exact!==undefined)return exact;
 const trimmed=text.trim();if(trimmed!==text&&map.has(trimmed))return text.slice(0,text.indexOf(trimmed))+map.get(trimmed)+text.slice(text.indexOf(trimmed)+trimmed.length);
 for(const p of language==='en'?enPatterns:zhPatterns){const match=text.match(p.regex);if(match){const values=new Map(p.slots.map((slot,i)=>[slot,match[i+1]]));return p.target.replace(/\{(\d+)\}/g,(_,slot)=>values.get(Number(slot))??'');}}
 return text;
}
