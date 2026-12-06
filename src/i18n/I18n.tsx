import {createContext,useCallback,useContext,useEffect,useMemo,useState} from 'react';
import type {ReactNode} from 'react';
import {initialLanguage,translate} from './translate';
import type {Language} from './translate';
const Context=createContext({language:'en' as Language,setLanguage:(_language:Language)=>{},t:(text:string)=>translate(text,'en')});
export function I18nProvider({children}:{children:ReactNode}){
 const [language,setLanguage]=useState<Language>(()=>{try{return initialLanguage(localStorage.getItem('loadplan.language'));}catch{return 'en';}});
 useEffect(()=>{document.documentElement.lang=language==='en'?'en-NZ':'zh-CN';document.title=language==='en'?'UniLoad Plan | 3D Truck Loading for Building Materials':'UniLoad Plan | 建材货车 3D 装载规划';try{localStorage.setItem('loadplan.language',language);}catch{/* UI preferences may be unavailable in private storage. */}},[language]);
 const t=useCallback((text:string)=>translate(text,language),[language]);
 const value=useMemo(()=>({language,setLanguage,t}),[language,t]);
 return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useI18n(){return useContext(Context);}
export function LanguageSwitch(){const {language,setLanguage}=useI18n();return <div className="language-switch" role="group" aria-label="Language / 语言"><button aria-label="English" aria-pressed={language==='en'} className={language==='en'?'active':''} onClick={()=>setLanguage('en')}><span className="language-full">English</span><span className="language-short">EN</span></button><button aria-label="切换中文" aria-pressed={language==='zh'} className={language==='zh'?'active':''} onClick={()=>setLanguage('zh')}>中文</button></div>;}
