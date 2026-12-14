import { investmentReturns } from './investmentReturns';
import { statementCharts, type Statement } from './statementCharts';
import { Building2, ChartNoAxesCombined, Coins, Landmark, Layers3, ShieldCheck, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { Bars, Funding, Panel, Rows, money, f } from './ExecutiveSummary';
import { type Dpr, calculate, workingScenarios } from './model';
import type { DprTab } from './navigation';

type Model = ReturnType<typeof calculate>;
const whole = (value:number)=>value.toLocaleString('en-IN',{maximumFractionDigits:0});
const ratio = (value:number|null)=>value===null?'—':f(value)+'×';
export function farmIllustration(p:Dpr) {
 return p.length===300&&p.width===45 ? '/images/akbs/dpr-infrastructure.jpg' : '/images/akbs/dpr-farm-concept.webp';
}

export function Metrics({values,columns}:{values:[string,ReactNode][];columns?:3}) {
 const icons=[Coins,ChartNoAxesCombined,TrendingUp,ShieldCheck,Landmark,Layers3];
 return <div className="dpr-metrics" data-columns={columns}>{values.map(([label,value],i)=>{
  const Icon=icons[i%icons.length];
  return <div key={label}><Icon size={27}/><span><strong>{value}</strong><small>{label}</small></span></div>;
 })}</div>;
}

function Approvals({p}:{p:Dpr}) {
 return <Panel title="Project Development & Approvals"><Rows rows={[
  ['Integration agreement','Proposed · pending'],['Credit guarantee',p.scheme],
  ['Bank appraisal',p.bank?'Approval pending':'Bank selection pending'],
 ]}/></Panel>;
}

export function Dashboard({tab,p,m}:{tab:DprTab;p:Dpr;m:Model}) {
 const years=m.years.slice(0,5),first=years[0],labels=years.map(y=>'Year '+y.year);
 const debtYears=m.years.slice(0,p.tenure);
 const sampled=debtYears.filter((_,i)=>i%Math.ceil(p.tenure/8)===0||i===p.tenure-1);
 const margin=years.map(y=>y.revenue?100*y.ebitda/y.revenue:0);
 if(tab==='Executive Dashboard'){
  const returns=investmentReturns(m);
  const percent=(value:number|null)=>value===null?'—':f(value)+'%';
  return <>
   <Metrics values={[
    ['Project Cost',money(m.cost)],['Proposed Term Loan',money(m.loan)],
    ['Promoter Contribution',money(m.equity)],['Aggregate DSCR',ratio(m.aggregate)],
    ['Annual Revenue',money(first.revenue)],['Year 1 EBITDA',money(first.ebitda)],
    ['Annual Birds Placed',whole(p.capacity*p.lots)],['Annual Marketed Live Weight',whole(m.kg)+' kg'],
   ]}/>
   <div className="dpr-grid dpr-three">
    <Panel title="Project Snapshot"><Rows rows={[
     ['Business model',m.businessModel],['Bank and branch',[p.bank,p.branch].filter(Boolean).join(' · ')||'Pending'],
     ['Project location',p.location],['Fixed capital',money(m.capex)],['Opening working capital',money(m.openingWorking)],
    ]}/></Panel>
    <Funding m={m}/>
    <Panel title="Year 1 Cash and Debt Coverage"><Rows rows={[
     ['Cash available for debt service',money(first.cfads)],['Scheduled debt service',money(first.service)],
     ['Closing cash balance',money(first.cash)],['Minimum accounting DSCR',ratio(m.minimum)],
    ]}/></Panel>
   </div>
   <div className="dpr-grid dpr-four">
    <Panel title="Annual Revenue (₹ Lakh)"><Bars values={years.map(y=>y.revenue)} labels={labels}/></Panel>
    <Panel title="Net Profit After Tax (₹ Lakh)"><Bars values={years.map(y=>y.profit)} labels={labels}/></Panel>
    <Panel title="Term Loan Outstanding (₹ Lakh)"><Bars values={years.map(y=>y.closing)} labels={labels}/></Panel>
    <Panel title="Cash Available for Debt Service (₹ Lakh)"><Bars values={years.map(y=>y.cfads)} labels={labels}/></Panel>
   </div>
   <Metrics values={[
    ['Five-Year Net Profit',money(returns.cumulativeProfit)],
    ['Five-Year Profit on Project Capital',percent(returns.cumulativeCapitalReturn)],
    ['Five-Year Profit on Promoter Funds',percent(returns.cumulativeMarginReturn)],
    ['Net Profit CAGR',percent(returns.profitCagr)],
   ]}/>
  </>;
 }
 if(tab==='Executive Summary')return <>
  <div className="dpr-grid dpr-overview">
   <img className="dpr-farm-cover" src='/images/akbs/dpr-farm-concept.webp' alt="Conceptual exterior of the proposed AKBS broiler farm" width={469} height={216}/>
   <Panel title="Project Snapshot"><Rows rows={[
    ['Project type','Fully automatic EC broiler poultry farm'],['Capacity',whole(p.capacity)+' birds per batch'],
    ['Shed area',whole(m.workingCapital?.area??p.length*p.width)+' sq.ft.'],
    ['Production cycles',p.lots+' lots annually'],['Proposed integrator',p.integrator],
    ['Base realization','₹'+f(m.workingCapital?.base.price??p.gc)+' per kg (assumed)'],['Location',p.location],
   ]}/></Panel>
   <Funding m={m}/>
  </div>
  <Metrics values={[[ 'Annual Revenue',money(first.revenue)],['Year 1 EBITDA',money(first.ebitda)],['Aggregate DSCR',ratio(m.aggregate)],['Minimum DSCR',ratio(m.minimum)]]}/>
  {m.workingCapital&&<Metrics columns={3} values={[
   ['Fixed Capital',money(m.capex)],['Gross Working Capital',money(m.workingCapital.grossProvision)],
   ['Net Working Capital',money(m.openingWorking)],['Integrator per Lot',money(m.workingCapital.base.integrator)],
   ['Annual Feed',whole(m.workingCapital.feedKg*p.lots)+' kg'],['Annual AKBS Operating Cost',money(first.expense)],
   ['Net Profit',money(first.profit)],['Annual Debt Service',money(first.service)],['Available Closing Cash',money(first.cash)],
  ]}/>}
  <div className="dpr-grid dpr-four">
   <Panel title="Annual Revenue (₹ Lakh)"><Bars values={years.map(y=>y.revenue)} labels={labels}/></Panel>
   <Panel title="EBITDA (₹ Lakh) & Margin"><Bars values={years.map(y=>y.ebitda)} labels={labels} line={margin}/></Panel>
   <Panel title="Loan Outstanding (₹ Lakh)"><Bars values={years.map(y=>y.closing)} labels={labels}/></Panel>
   <Panel title="Cash Coverage / DSCR"><Bars values={years.map(y=>y.cfads)} labels={labels} suffix=" L" line={m.loan>0?years.map(y=>y.dscr??0):undefined} lineSuffix="×"/><small>Cash available for debt service (₹ L) · DSCR (×)</small></Panel>
  </div>
  <div className="dpr-grid dpr-three">
   <Panel title="Key Takeaways"><Rows rows={[[ 'Project investment',money(m.cost)],['Promoter contribution',money(m.equity)],['Annual live weight',whole(m.kg)+' kg'],['Year 5 net worth',money(years[4].netWorth)]]}/></Panel>
   <Approvals p={p}/>
   <Panel title="Overall Conclusion (Indicative)" cls="dpr-gold-panel"><p>{m.minimum!==null&&m.minimum<1?'Projected minimum debt coverage falls below 1.00×. Review assumptions and funding.':'Review the modeled cash position, margin documentation and lender terms during appraisal.'} Integration and credit guarantee are subject to approval.</p></Panel>
  </div>
 </>;
 if(tab==='Company & Promoters')return <>
  <div className="dpr-grid dpr-pair">
   <Panel title="Company Profile"><div className="dpr-company"><img src="/akbs-quotation-logo.jpg" alt="AKBS logo"/><Rows rows={[
    ['Firm',p.company],['Legal constitution',p.constitution],['Project location',p.location],
    ['Website',p.companyWebsite],['Registration',p.registration||p.cin||'Pending verification'],
   ]}/></div></Panel>
   <Panel title="Promoters / Key Personnel"><div className="dpr-grid dpr-pair">{p.directors.length?p.directors.map((director,i)=><div className="dpr-person" key={i}>
    <Building2 size={22}/><strong>{director.name||'Unnamed promoter'}</strong>
    <Rows rows={[[ 'Role',director.role||'Pending verification'],['Profile',director.profile||'Pending evidence'],['Contribution',director.margin?money(director.margin):'Pending allocation']]}/>
   </div>):<p>No promoters entered.</p>}</div></Panel>
  </div>
  <div className="dpr-grid dpr-three">
   <Panel title="Funding & Bank Details"><Rows rows={[[ 'Project cost',money(m.cost)],['Combined margin',money(m.equity)],['Term loan',money(m.loan)],['Bank and branch',[p.bank,p.branch].filter(Boolean).join(' · ')||'Pending'],['IFSC',p.ifsc||'Pending']]}/></Panel>
   <Panel title="Documentation Checklist"><ul className="dpr-checks">{['Promoter KYC and income evidence','Business registration and formalities','Land and site documentation','Bank application and financial documents','Proposed integration agreement'].map(item=><li key={item}>{item}</li>)}</ul></Panel>
   <Approvals p={p}/>
  </div>
  <Panel title="Prepared By"><Rows rows={[[ 'Firm',p.prepared],['Website',p.website],['Address reference',p.preparerAddress]]}/></Panel>
 </>;
 if(tab==='Financial Projections')return <Metrics values={[[ 'Project Cost',money(m.cost)],['Term Loan',money(m.loan)],['Annual Revenue',money(first.revenue)],['Year 1 EBITDA',money(first.ebitda)],['Aggregate DSCR',ratio(m.aggregate)],['Year 5 Net Worth',money(years[4].netWorth)]]}/>;
 if(tab==='Debt & Repayment')return <>
  <Metrics values={[[ 'Project Cost',money(m.cost)],['Term Loan',money(m.loan)],['Promoter Margin',money(m.equity)],['Interest Rate',f(p.rate)+'% p.a.'],['Tenure',p.tenure+' years'],['Principal Moratorium',p.moratorium+' months']]}/>
  <Metrics values={[[ 'Repayment Type','Equal principal'],['First Principal + Interest',money(m.monthly[p.moratorium].payment)],['Aggregate DSCR',ratio(m.aggregate)],['Minimum DSCR',ratio(m.minimum)]]}/>
  <div className="dpr-grid dpr-pair">
   <Panel title="Loan Outstanding Reduction (₹ Lakh)"><Bars values={sampled.map(y=>y.closing)} labels={sampled.map(y=>'Y'+y.year)}/></Panel>
   <Panel title="Annual DSCR Trend">{m.loan>0?<Bars values={sampled.map(y=>y.dscr??0)} labels={sampled.map(y=>'Y'+y.year)} suffix="×"/>:<p>No term debt modeled.</p>}</Panel>
  </div>
 </>;
 if(tab==='Risk & Sensitivity') {
  const cases=p.workingCapital?workingScenarios(p).map(s=>({...s,base:s.label.startsWith('Base Case'),minimum:s.minimum})):
   [...new Set([12,13,p.gc,14])].sort((a,b)=>a-b).map(gc=>{
    const scenario=calculate({...p,gc});
    return {label:'₹'+f(gc)+'/kg',base:gc===p.gc,year:scenario.years[0],aggregate:scenario.aggregate,minimum:scenario.minimum};
   });
  return <>
   <Metrics values={[[ 'Birds per Batch',whole(p.capacity)],['Lots per Year',p.lots],['Base Realization','₹'+f(m.workingCapital?.base.price??p.gc)+' / kg'],['Annual Live Weight',whole(m.kg)+' kg'],['Upfront Subsidy',money(m.subsidy.applied)]]}/>
   <div className="dpr-grid dpr-risk">
    <Panel title="Sensitivity Analysis – Annual Revenue"><Bars values={cases.map(x=>x.year.revenue)} labels={cases.map(x=>x.label)}/></Panel>
    <Panel title="Annual EBITDA Impact"><Rows rows={cases.map(x=>[x.label,money(x.year.ebitda)])}/></Panel>
    <Panel title="Key Risks & Mitigation"><Rows rows={[[ 'GC variation','Confirm pricing in the integration agreement'],['Placement delays','Coordinate batch schedules and allow downtime'],['Power outages','Confirm backup capacity and maintain alarms'],['Biosecurity','Follow approved veterinary and integrator protocols'],['Margin evidence','Confirm promoter funding documentation']]}/></Panel>
   </div>
   <Panel title="Scenario Comparison – Annual Performance"><div className="dpr-table" tabIndex={0}><table><thead><tr>{['Scenario','Live Weight (kg)','Revenue (₹ L)','EBITDA (₹ L)','Aggregate DSCR','Minimum DSCR'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>
    {cases.map(x=><tr key={x.label} data-base={x.base}><td>{x.label}</td><td>{whole(m.kg)}</td><td>{f(x.year.revenue)}</td><td>{f(x.year.ebitda)}</td><td>{ratio(x.aggregate)}</td><td>{ratio(x.minimum)}</td></tr>)}
   </tbody></table></div></Panel>
  </>;
 }
 return null;
}

export function FinancialCharts({m,statement}:{m:Model;statement:Statement}) {
 const colors=['#087044','#b88b17','#167f68'];
 return <div className="dpr-grid dpr-three" aria-label={statement+' charts'}>
  {statementCharts(statement,m).map(({title,unit,points},i)=>{
   const available=points.flatMap(({label,value})=>value===null?[]:[{label,value}]);
   return <Panel key={title} title={title+' ('+unit+')'}>
    {available.length?<Bars values={available.map(point=>point.value)} labels={available.map(point=>point.label)} color={colors[i]} suffix={unit==='₹ Lakh'?' lakh':unit}/>:<p>Ratio unavailable under the current assumptions.</p>}
    {available.length>0&&available.length<points.length&&<small>Unavailable: {points.filter(point=>point.value===null).map(point=>point.label).join(', ')}</small>}
   </Panel>;
  })}
 </div>;
}

export function FinancialInsights({p,m,statement,notes}:{
 p:Dpr;m:Model;statement:Statement;notes?:string[];
}) {
 const first=m.years[0],last=m.years[4];
 const points:Record<Statement,[string,ReactNode][]> = {
  'Five-Year Profit and Loss': [
   ['Year 1 operating revenue',money(first.revenue)],
   ['Year 1 operating expenses',money(first.expense)],
   ['EBITDA margin, Year 1 to Year 5',first.revenue&&last.revenue?f(100*first.ebitda/first.revenue)+'% to '+f(100*last.ebitda/last.revenue)+'%':'—'],
   ['Net profit, Year 1 to Year 5',money(first.profit)+' to '+money(last.profit)],
  ],
  'Five-Year Balance Sheet': [
   ['Year 5 total assets',money(last.assets)],['Year 5 net worth',money(last.netWorth)],
   ['Year 5 outstanding term loan',money(last.closing)],
  ],
  'Five-Year Cash Flow': [
   ['Year 1 cash available for debt service',money(first.cfads)],
   ['Year 1 debt service',money(first.service)],['Year 1 cash after debt service',money(first.cfads-first.service)],
   ['Closing cash, Year 1 to Year 5',money(first.cash)+' to '+money(last.cash)],
  ],
  'Working Capital': [
   ['Opening working cash',money(m.openingWorking)],['Year 1 net working capital',money(first.nwc)],
   ['Year 5 net working capital',money(last.nwc)],
  ],
  'Investment Returns': [
   ['Year 1 revenue',money(first.revenue)],
   ['Year 5 revenue',money(last.revenue)],
   ['Year 5 cash after debt service',money(last.cfads-last.service)],
  ],
  'DSCR and Financial Ratios': [
   ['Aggregate DSCR (loan tenure)',ratio(m.aggregate)],['Minimum DSCR',ratio(m.minimum)],
   ['Year 5 current ratio',ratio(last.currentRatio)],
  ],
 };
 return <aside className="dpr-financial-insights">
  <Panel title="Key Highlights"><Rows rows={points[statement]}/></Panel>
  <Panel title="Projection Basis">
   <p>{whole(p.capacity)} birds per batch · {p.lots} lots/year · ₹{f(m.workingCapital?.base.price??p.gc)}/kg realization. Figures are projected using the current project inputs.</p>
   {notes?.map(note=><p key={note}>{note}</p>)}
  </Panel>
 </aside>;
}
