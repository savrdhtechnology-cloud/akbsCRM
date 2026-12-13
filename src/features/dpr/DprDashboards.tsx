import { statementCharts, type Statement } from './statementCharts';
import { Building2, ChartNoAxesCombined, Coins, Landmark, Layers3, ShieldCheck, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { Bars, Funding, Panel, Rows, money, f } from './ExecutiveSummary';
import { type Dpr, calculate } from './model';
import type { DprTab } from './navigation';

type Model = ReturnType<typeof calculate>;
const whole = (value:number)=>value.toLocaleString('en-IN',{maximumFractionDigits:0});
const ratio = (value:number|null)=>value===null?'—':f(value)+'×';
export function farmIllustration(p:Dpr) {
 return p.length===300&&p.width===45 ? '/images/akbs/dpr-infrastructure.jpg' : '/images/akbs/dpr-farm-concept.webp';
}

export function Metrics({values}:{values:[string,ReactNode][]}) {
 const icons=[Coins,ChartNoAxesCombined,TrendingUp,ShieldCheck,Landmark,Layers3];
 return <div className="dpr-metrics">{values.map(([label,value],i)=>{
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
 if(tab==='Executive Summary')return <>
  <div className="dpr-grid dpr-overview">
   <img className="dpr-farm-cover" src='/images/akbs/dpr-farm-concept.webp' alt="Conceptual exterior of the proposed AKBS broiler farm" width={469} height={216}/>
   <Panel title="Project Snapshot"><Rows rows={[
    ['Project type','Fully automatic EC broiler poultry farm'],['Capacity',whole(p.capacity)+' birds per batch'],
    ['Shed dimension',p.length+' × '+p.width+' ft ('+whole(p.length*p.width)+' sq.ft.)'],
    ['Production cycles',p.lots+' lots annually'],['Proposed integrator',p.integrator],
    ['Growing charge','₹'+f(p.gc)+' per kg (assumed)'],['Location',p.location],
   ]}/></Panel>
   <Funding m={m}/>
  </div>
  <Metrics values={[[ 'Annual GC Revenue',money(first.revenue)],['Year 1 EBITDA',money(first.ebitda)],['Aggregate DSCR',ratio(m.aggregate)],['Minimum DSCR',ratio(m.minimum)]]}/>
  <div className="dpr-grid dpr-four">
   <Panel title="Annual GC Revenue (₹ Lakh)"><Bars values={years.map(y=>y.revenue)} labels={labels}/></Panel>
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
 if(tab==='Financial Projections')return <Metrics values={[[ 'Project Cost',money(m.cost)],['Term Loan',money(m.loan)],['Annual GC Revenue',money(first.revenue)],['Year 1 EBITDA',money(first.ebitda)],['Aggregate DSCR',ratio(m.aggregate)],['Year 5 Net Worth',money(years[4].netWorth)]]}/>;
 if(tab==='Debt & Repayment')return <>
  <Metrics values={[[ 'Project Cost',money(m.cost)],['Term Loan',money(m.loan)],['Promoter Margin',money(m.equity)],['Interest Rate',f(p.rate)+'% p.a.'],['Tenure',p.tenure+' years'],['Principal Moratorium',p.moratorium+' months']]}/>
  <Metrics values={[[ 'Repayment Type','Equal principal'],['First Principal + Interest',money(m.monthly[p.moratorium].payment)],['Aggregate DSCR',ratio(m.aggregate)],['Minimum DSCR',ratio(m.minimum)]]}/>
  <div className="dpr-grid dpr-pair">
   <Panel title="Loan Outstanding Reduction (₹ Lakh)"><Bars values={sampled.map(y=>y.closing)} labels={sampled.map(y=>'Y'+y.year)}/></Panel>
   <Panel title="Annual DSCR Trend">{m.loan>0?<Bars values={sampled.map(y=>y.dscr??0)} labels={sampled.map(y=>'Y'+y.year)} suffix="×"/>:<p>No term debt modeled.</p>}</Panel>
  </div>
 </>;
 if(tab==='Risk & Sensitivity') {
  const cases=[...new Set([12,13,p.gc,14])].sort((a,b)=>a-b).map(gc=>({gc,model:calculate({...p,gc})}));
  return <>
   <Metrics values={[[ 'Birds per Batch',whole(p.capacity)],['Lots per Year',p.lots],['Base GC Rate','₹'+f(p.gc)+' / kg'],['Annual Live Weight',whole(m.kg)+' kg'],['Subsidy','Not assumed']]}/>
   <div className="dpr-grid dpr-risk">
    <Panel title="Sensitivity Analysis – Annual GC Revenue"><Bars values={cases.map(x=>x.model.years[0].revenue)} labels={cases.map(x=>'₹'+x.gc+'/kg')}/></Panel>
    <Panel title="Annual EBITDA Impact"><Rows rows={cases.map(x=>['₹'+f(x.gc)+'/kg'+(x.gc===p.gc?' (Base)':''),money(x.model.years[0].ebitda)])}/></Panel>
    <Panel title="Key Risks & Mitigation"><Rows rows={[[ 'GC variation','Confirm pricing in the integration agreement'],['Placement delays','Coordinate batch schedules and allow downtime'],['Power outages','Confirm backup capacity and maintain alarms'],['Biosecurity','Follow approved veterinary and integrator protocols'],['Margin evidence','Confirm promoter funding documentation']]}/></Panel>
   </div>
   <Panel title="Scenario Comparison – Annual Performance"><div className="dpr-table" tabIndex={0}><table><thead><tr>{['GC (₹/kg)','Live Weight (kg)','Revenue (₹ L)','EBITDA (₹ L)','Aggregate DSCR','Minimum DSCR'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>
    {cases.map(x=><tr key={x.gc} data-base={x.gc===p.gc}><td>{f(x.gc)}{x.gc===p.gc?' (Base)':''}</td><td>{whole(x.model.kg)}</td><td>{f(x.model.years[0].revenue)}</td><td>{f(x.model.years[0].ebitda)}</td><td>{ratio(x.model.aggregate)}</td><td>{ratio(x.model.minimum)}</td></tr>)}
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
   ['Year 1 growing-charge revenue',money(first.revenue)],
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
   ['Opening working cash',money(p.working)],['Year 1 net working capital',money(first.nwc)],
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
   <p>{whole(p.capacity)} birds per batch · {p.lots} lots/year · ₹{f(p.gc)}/kg growing charge. Figures are projected using the current project inputs.</p>
   {notes?.map(note=><p key={note}>{note}</p>)}
  </Panel>
 </aside>;
}
