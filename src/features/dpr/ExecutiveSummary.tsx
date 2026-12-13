import React from 'react';
import {motion,useReducedMotion} from 'motion/react';
import {type Dpr,calculate,sensitivity} from './model';
type Model=ReturnType<typeof calculate>;
const f=(v:number|null)=>v===null?'N/A':v.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const money=(v:number)=>'₹'+f(v)+' L';
const Panel=({title,children,cls=''}:{title:string;children:React.ReactNode;cls?:string})=><section className={'dx-panel '+cls}><h3>{title}</h3><div className="dx-body">{children}</div></section>;
const Rows=({rows}:{rows:[string,React.ReactNode][]})=><dl className="dx-rows">{rows.map(([k,v],i)=><div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
function Bars({values,labels,color='#168b81',suffix='',line}:{values:number[];labels:string[];color?:string;suffix?:string;line?:number[]}){
 const reduced=useReducedMotion();const low=Math.min(0,...values),high=Math.max(low+1,...values)*1.18,span=high-low,top=20,bottom=145,scale=(v:number)=>bottom-(v-low)/span*(bottom-top),zero=scale(0),step=270/Math.max(1,values.length);
 return <svg className="dx-bars" viewBox="0 0 320 178" role="img" aria-label={labels.map((l,i)=>l+': '+f(values[i])+suffix).join(', ')}>{[0,1,2,3].map(i=>{const v=low+span*i/3,z=scale(v);return <g key={i}><line x1="36" x2="310" y1={z} y2={z} stroke="#d8e4e5" strokeDasharray="3 3"/><text x="30" y={z+3} textAnchor="end" fill="#627582" fontSize="9">{v.toFixed(1)}</text></g>})}{values.map((v,i)=>{const x=38+step*i+step*.16,w=step*.68,z=scale(v);return <g key={i}><motion.rect key={v} x={x} width={w} rx="4" fill={color} initial={reduced?false:{y:zero,height:0}} animate={{y:Math.min(z,zero),height:Math.abs(z-zero)}} transition={{duration:.6,delay:i*.06}}/><text x={x+w/2} y={v>=0?z-5:z+12} textAnchor="middle" fontSize="10" fontWeight="700" fill="#193748">{f(v)}</text><text x={x+w/2} y="166" textAnchor="middle" fontSize="9" fill="#506575">{labels[i]}</text></g>})}{line&&<><polyline points={line.map((v,i)=>(38+step*(i+.5))+','+(42-(v/Math.max(1,...line))*25)).join(' ')} stroke="#cc7b29" strokeWidth="2" fill="none"/>{line.map((v,i)=><text key={i} x={38+step*(i+.5)} y={12} textAnchor="middle" fontSize="9" fill="#9b5414">{v.toFixed(1)}%</text>)}</>}</svg>
}
export function ExecutiveSummary({p,m}:{p:Dpr;m:Model}){
 const y=m.years.slice(0,5),a=y[0],labels=y.map(r=>'Year '+r.year),rep=m.monthly.reduce((s,r)=>s+r.payment,0),interest=m.monthly.reduce((s,r)=>s+r.interest,0),first=m.monthly[p.moratorium],stress=sensitivity(p);
 return <div className="dx-summary"><div className="dx-grid dx-top">
 <Panel title="Project snapshot"><Rows rows={ [['Applicant',p.company],['Promoters',p.directors.map(d=>d.name).join(' / ')],['Location',p.location],['Project','Fully automatic EC broiler'],['Shed',p.length+' × '+p.width+' ft'],['Capacity',p.capacity.toLocaleString('en-IN')+' birds'],['Integrator',p.integrator],['Bank',[p.bank,p.branch].filter(Boolean).join(' / ')||'Pending'],['Guarantee',p.scheme],['Status','Indicative appraisal']]}/></Panel>
 <Funding p={p} m={m}/>
 <Panel title="Appraisal indicators"><div className="dx-kpis">{[['GC revenue',money(a.revenue)],['EBITDA',money(a.ebitda)],['Net profit',money(a.profit)],['Aggregate DSCR',m.aggregate===null?'N/A':f(m.aggregate)+'x']].map(([k,v],i)=><motion.div key={k} className={'dx-kpi dx-kpi-'+i%4} initial={{opacity:0,y:5}} animate={{opacity:1,y:0}}><strong>{v}</strong><small>{k}</small></motion.div>)}</div></Panel>
 </div><div className="dx-grid">
 <Panel title="5-year projected GC revenue"><Bars values={y.map(r=>r.revenue)} labels={labels} color="#397fba"/><small>₹ lakh · GC rate ₹{p.gc}/kg · {p.lots} lots/year</small></Panel>
 <Panel title="5-year EBITDA & margin"><Bars values={y.map(r=>r.ebitda)} labels={labels} line={y.map(r=>r.revenue?r.ebitda/r.revenue*100:0)} color="#198b77"/><small>Bars: ₹ lakh · Gold labels/line: EBITDA margin %</small></Panel>
 <Panel title="Cash available for debt service"><Bars values={y.map(r=>r.cfads)} labels={labels} color="#28a5a2"/><small>₹ lakh · After tax and working capital</small></Panel>
 </div><div className="dx-grid dx-bottom">
 <Panel title="Project cost breakup · ₹ lakh"><Rows rows={[...p.items.map(i=>[i.name,f(i.cost)] as [string,string]),['Initial working cash',f(p.working)],['Total project cost',f(m.cost)]]}/></Panel>
 <Panel title="Loan repayment summary"><Rows rows={ [['Loan amount',money(m.loan)],['Interest rate',p.rate+'% p.a.'],['Tenure',p.tenure+' years'],['Principal moratorium',p.moratorium+' months'],['First post-moratorium payment',money(first?.payment??0)],['Total interest',money(interest)],['Total repayment',money(rep)],['Aggregate DSCR',f(m.aggregate)+'x']]}/><small>Equal principal; reducing-balance interest.</small></Panel>
 <Panel title="Cash debt coverage · Year 1"><Bars values={stress.map(row=>row.cashCoverage??0)} labels={stress.map(row=>'₹'+row.rate+'/kg')} color="#c38b32" suffix="x"/><small>Coverage = CFADS / scheduled debt service. Below 1x indicates shortfall.</small></Panel>
 <Panel title="Credit appraisal takeaways"><Rows rows={ [['Annual live weight',m.kg.toLocaleString('en-IN')+' kg'],['GC per lot',money(p.lots?a.revenue/p.lots:0)],['Year 1 closing cash',money(a.cash)],['Unallocated margin',money(m.marginGap)],['Minimum DSCR',f(m.minimum)+'x'],['Funding gap',m.years.some(r=>r.cash<0)?'Review required':'None in annual model']]}/><p className="dx-warning">CGTMSE and IB agreement subject to confirmation. No subsidy assumed.</p></Panel>
 </div><div className="dx-extra-kpis">{[
  ['Investment',money(m.cost)],['Term loan',money(m.loan)],['Promoter margin',money(m.equity)],['Cash for debt service',money(a.cfads)],
  ['Minimum DSCR',m.minimum===null?'N/A':f(m.minimum)+'x'],['Year 5 net worth',money(y[4].netWorth)],['Year 5 loan outstanding',money(y[4].closing)],
  ['Annual chick placement',(p.capacity*p.lots).toLocaleString('en-IN')],
 ].map(([label,value])=><div className="dx-kpi" key={label}><strong>{value}</strong><small>{label}</small></div>)}</div><div className="dx-grid"><Panel title="Promoter funding allocation"><Rows rows={[...p.directors.map(d=>[d.name||"Unnamed",money(d.margin)] as [string,string]),["Unallocated margin",money(m.marginGap)]]}/></Panel><Panel title="Closing cash · ₹ lakh"><Bars values={y.map(r=>r.cash)} labels={labels}/></Panel><Panel title="Net profit · ₹ lakh"><Bars values={y.map(r=>r.profit)} labels={labels} color="#397fba"/></Panel><Panel title="Loan outstanding · ₹ lakh"><Bars values={y.map(r=>r.closing)} labels={labels} color="#647da2"/></Panel><Panel title="DSCR · first five years"><Bars values={y.map(r=>r.dscr??0)} labels={labels} color="#168b81"/></Panel></div></div>
}

function Funding({p,m}:{p:Dpr;m:Model}) {
 return <Panel title="Funding & project cost"><div className="dx-funding"><svg viewBox="0 0 130 130" role="img" aria-label={'Loan '+(100-p.margin)+'%, contribution '+p.margin+'%'}><circle cx="65" cy="65" r="48" fill="none" stroke="#c9a04b" strokeWidth="20"/><motion.circle cx="65" cy="65" r="48" fill="none" stroke="#147c6c" strokeWidth="20" pathLength="100" strokeDasharray={(100-p.margin)+' '+p.margin} transform="rotate(-90 65 65)" initial={{opacity:0}} animate={{opacity:1}}/><text x="65" y="63" textAnchor="middle" fontSize="17" fontWeight="800" fill="#173344">₹{f(m.cost)}</text><text x="65" y="79" textAnchor="middle" fontSize="10" fill="#506575">Lakh</text></svg><div><p><i style={{background:'#147c6c'}}/>Bank loan<br/><b>{money(m.loan)} ({100-p.margin}%)</b></p><p><i style={{background:'#c9a04b'}}/>Own contribution<br/><b>{money(m.equity)} ({p.margin}%)</b></p></div></div></Panel>;
}
export function SectionVisuals({section,p,m}:{section:string;p:Dpr;m:Model}) {
 const years = m.years.slice(0,5);
 const labels = years.map(year=>'Year '+year.year);
 if(section==='Project Cost')return <div className="dx-grid dx-pair">
  <Funding p={p} m={m}/>
  <Panel title="Opening uses of funds"><Rows rows={[[ 'Fixed capital',money(m.cost-p.working)],['Initial working cash',money(p.working)],['Total project cost',money(m.cost)]]}/></Panel>
  <Panel title="Itemized capital budget" cls="dx-span"><Rows rows={p.items.map(i=>[i.name,money(i.cost)])}/></Panel>
 </div>;
 if(section==='Financial Projections')return <div className="dx-grid">
  <Panel title="Growing-charge revenue · ₹ lakh"><Bars values={years.map(y=>y.revenue)} labels={labels} color="#43789b"/></Panel>
  <Panel title="EBITDA and margin · ₹ lakh / %"><Bars values={years.map(y=>y.ebitda)} labels={labels} line={years.map(y=>y.revenue?100*y.ebitda/y.revenue:0)}/></Panel>
  <Panel title="Cash available for debt service · ₹ lakh"><Bars values={years.map(y=>y.cfads)} labels={labels} color="#147c6c"/></Panel>
 </div>;
 if(section==='Loan Repayment') {
  const debtYears=m.years.slice(0,p.tenure);
  const trend=debtYears.filter((_,i)=>i%Math.ceil(p.tenure/10)===0||i===p.tenure-1);
  return <div className="dx-grid dx-pair">
   <Panel title="Modeled loan terms"><Rows rows={[
    ['Sanction amount',money(m.loan)],['Interest',p.rate+'% p.a.'],['Tenure',p.tenure*12+' months'],
    ['Principal moratorium',p.moratorium+' months'],['First scheduled principal and interest payment',money(m.monthly[p.moratorium].payment)],
    ['Total interest',money(debtYears.reduce((sum,y)=>sum+y.interest,0))],['Total repayment',money(debtYears.reduce((sum,y)=>sum+y.service,0))],
   ]}/></Panel>
   <Panel title="Year-end outstanding loan · ₹ lakh"><Bars values={trend.map(y=>y.closing)} labels={trend.map(y=>'Y'+y.year)} color="#336179"/></Panel>
  </div>;
 }
 if(section==='Risk and Sensitivity'&&m.loan>0) {
  const scenarios=sensitivity(p);
  return <div className="dx-grid dx-pair">
   <Panel title="Year 1 cash debt coverage by GC rate"><Bars values={scenarios.map(y=>y.cashCoverage??0)} labels={scenarios.map(y=>'₹'+y.rate+'/kg')} suffix="x" color="#a57332"/><small>Coverage below 1.00× indicates a debt-service shortfall.</small></Panel>
   <Panel title="Five-year cash debt coverage"><Bars values={years.filter(y=>y.cashCoverage!==null).map(y=>y.cashCoverage!)} labels={labels.slice(0,p.tenure)} suffix="x"/></Panel>
  </div>;
 }
 return null;
}
