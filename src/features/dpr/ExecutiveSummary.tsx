import React from 'react';
import {calculate} from './model';
type Model=ReturnType<typeof calculate>;
export const f=(v:number|null)=>v===null?'N/A':v.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
export const money=(v:number)=>'₹'+f(v)+' L';
export const Panel=({title,children,cls=''}:{title:string;children:React.ReactNode;cls?:string})=><section className={'dx-panel '+cls}><h3>{title}</h3><div className="dx-body">{children}</div></section>;
export const Rows=({rows}:{rows:[string,React.ReactNode][]})=><dl className="dx-rows">{rows.map(([k,v],i)=><div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
export function Bars({values,labels,color='#087044',suffix='',line,lineSuffix='%'}:{values:number[];labels:string[];color?:string;suffix?:string;line?:number[];lineSuffix?:string}){
 const low=Math.min(0,...values),high=Math.max(low+1,...values)*1.18,span=high-low,top=20,bottom=145,scale=(v:number)=>bottom-(v-low)/span*(bottom-top),zero=scale(0),step=270/Math.max(1,values.length);
 return <svg className="dx-bars" viewBox="0 0 320 178" role="img" aria-label={labels.map((l,i)=>l+': '+f(values[i])+suffix).join(', ')}>{[0,1,2,3].map(i=>{const v=low+span*i/3,z=scale(v);return <g key={i}><line x1="36" x2="310" y1={z} y2={z} stroke="#d8e4e5" strokeDasharray="3 3"/><text x="30" y={z+3} textAnchor="end" fill="#627582" fontSize="9">{v.toFixed(1)}</text></g>})}{values.map((v,i)=>{const x=38+step*i+step*.16,w=step*.68,z=scale(v);return <g key={i}><rect x={x} y={Math.min(z,zero)} width={w} height={Math.abs(z-zero)} rx="4" fill={color}/><text x={x+w/2} y={v>=0?z-5:z+12} textAnchor="middle" fontSize="10" fontWeight="700" fill="#193748">{f(v)}</text><text x={x+w/2} y="166" textAnchor="middle" fontSize="9" fill="#506575">{labels[i]}</text></g>})}{line&&<><polyline points={line.map((v,i)=>(38+step*(i+.5))+','+(42-(v/Math.max(1,...line))*25)).join(' ')} stroke="#cc7b29" strokeWidth="2" fill="none"/>{line.map((v,i)=><text key={i} x={38+step*(i+.5)} y={12} textAnchor="middle" fontSize="9" fill="#9b5414">{v.toFixed(lineSuffix==='%'?1:2)}{lineSuffix}</text>)}</>}</svg>
}
export function Funding({m}:{m:Model}) {
 const sources = [
  {name:'Term loan',value:m.loan,color:'#096442'},
  {name:'Promoter fixed capital / margin',value:m.equity-m.selfFundedWorking,color:'#d5ab26'},
  ...(m.selfFundedWorking?[{name:'Promoter-funded working capital',value:m.selfFundedWorking,color:'#7d9cb5'}]:[]),
  ...(m.subsidy.applied?[{name:'Upfront capital subsidy',value:m.subsidy.applied,color:'#2779cb'}]:[]),
 ];
 const share=(value:number)=>m.cost?100*value/m.cost:0;
 return <Panel title="Funding Structure (₹ Lakh)"><div className="dx-funding">
  <svg viewBox="0 0 130 130" role="img" aria-label={sources.map(source=>source.name+' '+f(share(source.value))+'%').join(', ')}>
   <circle cx="65" cy="65" r="48" fill="none" stroke="#d8e4e5" strokeWidth="20"/>
   {sources.map((source,i)=><circle key={source.name} cx="65" cy="65" r="48" fill="none" stroke={source.color} strokeWidth="20"
    pathLength="100" strokeDasharray={share(source.value)+' 100'}
    strokeDashoffset={-share(sources.slice(0,i).reduce((sum,item)=>sum+item.value,0))} transform="rotate(-90 65 65)"/>)}
   <text x="65" y="63" textAnchor="middle" fontSize="17" fontWeight="800" fill="#173344">₹{f(m.cost)}</text>
   <text x="65" y="79" textAnchor="middle" fontSize="10" fill="#506575">Lakh</text>
  </svg>
  <div>{sources.map(source=><p key={source.name}><i style={{background:source.color}}/>{source.name}<br/><b>{money(source.value)} ({f(share(source.value))}%)</b></p>)}</div>
 </div></Panel>;
}
