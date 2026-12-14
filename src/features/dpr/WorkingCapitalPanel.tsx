import { useState } from 'react';
import { workingScenarios, type Dpr } from './model';
import { type WorkingInputs } from './workingCapital';
import type { Model } from './report';
import { f, money, Panel, Rows } from './ExecutiveSummary';

const inputs = [
 ['sheds','Sheds'],['cycleDays','Production cycle (days)'],['fcr','FCR on marketed live weight'],
 ['extraFeedPct','Extra feed for losses (%)'],['generator','Generator (kVA)'],['transformer','Transformer (kVA)'],
 ['chickRate','Chick price (INR/chick)'],['feedRate','Feed price (INR/kg)'],['medicineRate','Medicine (INR/chick)'],
 ['marketPrice','Live-bird sale price (INR/kg)'],['marketShare','Hybrid market-sale share (%)'],
 ['chickShare','Hybrid AKBS chick share (%)'],['feedShare','Hybrid AKBS feed share (%)'],['medicineShare','Hybrid AKBS medicine share (%)'],
 ['starterShare','Starter feed share (%)'],['growerShare','Grower feed share (%)'],
 ['seasonal','Seasonal reserve (INR lakh)'],['paymentReserve','Payment reserve (INR lakh)'],['emergency','Emergency liquidity (INR lakh)'],
 ['buffer','Independent buffer (%)'],['delayDays','Collection delay after batch (days)'],['creditDays','Supplier credit (days)'],
 ['expenseDay','Average expense day in batch'],['availableCash','Available cash against assessment (INR lakh)'],
 ['minimumLiquidity','Minimum funding provision (INR lakh)'],['densityLimit','Approved density limit (kg/m², 0 if pending)'],
 ['land','Land purchase (INR lakh)'],['existingLand','Existing land contribution (INR lakh)'],
 ['constructionInterest','Construction-period interest (INR lakh)'],['gst','Capital GST (INR lakh)'],['otherCapital','Other capital costs (INR lakh)'],
 ['discountRate','Discount rate for NPV (%)'],
 ['optimisticRevenue','Optimistic realization increase (%)'],['optimisticCost','Optimistic unit-cost decrease (%)'],
 ['conservativeRevenue','Conservative realization decrease (%)'],['conservativeCost','Conservative unit-cost increase (%)'],
] as const;
const periods={lot:'Per Lot',monthly:'Monthly Average',quarterly:'Quarterly Average',annual:'Annual',five:'Five-Year Projection'} as const;

export function WorkingCapitalPanel({project,model,onChange,onApply,onDownload}:{
 project:Dpr;model:Model|null;onChange:(value:WorkingInputs)=>void;onApply:()=>void;onDownload:()=>void;
}) {
 const [period,setPeriod]=useState<keyof typeof periods>('lot');
 const w=project.workingCapital;
 if(!w)return <Panel title="Working Capital Analysis"><p>This saved project uses its original assumptions.</p>
  <button onClick={onApply}>Apply final AKBS costing</button></Panel>;
 const result=model?.workingCapital;
 const pending=Boolean(result?.marketPriceRequired);
 const factor=period==='lot'?1:project.lots/(period==='monthly'?12:period==='quarterly'?4:1);
 const figures=period==='five'?[0,1,2,3,4].map(index=>result?.year(index)):null;
 return <>
  <div className="dpr-grid dpr-pair">
   <Panel title="Working Capital Executive Dashboard">
    {result&&model&&<Rows rows={[
     ['Business model',model.businessModel],['Fixed capital',money(model.capex)],
     ['Gross working capital provision',money(result.grossProvision)],['Integrator contribution per lot',money(result.base.integrator)],
     ['Net AKBS working capital',money(result.net)],['Net AKBS project cost',money(model.cost)],
     ['Gross project resource requirement',money(model.capex+result.grossProvision)],
     ['Cash cycle',f(result.cashCycleDays)+' days'],['Stocking density',f(result.density)+' kg/m²'],
     ['Projected annual operating surplus',pending?'Sale price pending':money(model.years[0].ebitda)],
     ['Operating margin',!pending&&model.years[0].revenue?f(100*model.years[0].ebitda/model.years[0].revenue)+'%':'—'],
     ['Operating return on capital',!pending&&model.cost?f(100*model.years[0].ebitda/model.cost)+'%':'—'],
     ['Simple operating payback',!pending&&model.years[0].ebitda>0?f(model.cost/model.years[0].ebitda)+' years':'—'],
     ['AKBS cost per placed chick','₹'+f(result.base.akbs*100000/project.capacity)],
     ['Gross production cost per live kg',result.liveKg?'₹'+f(result.base.gross*100000/result.liveKg):'—'],
     ['Operating break-even realization',result.liveKg?'₹'+f(result.base.akbs*100000/result.liveKg)+'/kg':'—'],
    ]}/>}
    <p>Operating metrics are before interest, depreciation and tax.</p>
    <p>Proposed bird capacity and density require integrator and engineering validation.</p>
    {result?.marketPriceRequired&&<p role="status">Enter a market price for the proposed live-bird sales.</p>}
    <button disabled={!model||pending} onClick={onDownload}>Working Capital Assessment PDF</button>
   </Panel>
   <Panel title="Production, Cash Cycle and Planning Inputs">
    <div className="dpr-fields">
     {inputs.filter(([key])=>key!=='marketPrice'&&
      (w.model==='hybrid'||!['marketShare','chickShare','feedShare','medicineShare'].includes(key))&&
      (w.model==='independent'||key!=='buffer')).map(([key,label])=><label key={key}>{label}<input type="number" min="0" step="any" value={w[key]}
      onChange={event=>onChange({...w,[key]:Number(event.target.value)})}/></label>)}
    </div>
   </Panel>
  </div>
  {result&&<Panel title="Production and Feed">
   <Rows rows={[['Shed area',f(result.area)+' sq.ft.'],['Placed / saleable birds per lot',f(project.capacity)+' / '+f(result.birds)],
    ['Annual placed / saleable birds',f(project.capacity*project.lots)+' / '+f(result.birds*project.lots)],
    ['Mortality per lot / annual',f(result.mortality)+' / '+f(result.mortality*project.lots)],
    ['Live weight per lot / year',f(result.liveKg)+' / '+f(result.liveKg*project.lots)+' kg'],
    ['Total feed per lot / year',f(result.feedKg)+' / '+f(result.feedKg*project.lots)+' kg'],
    ...((w.starterShare||w.growerShare)?result.feedStages.map(({name,kg,cost}):[string,string]=>[name+' feed',f(kg)+' kg · '+money(cost)]):[]),
   ]}/>
  </Panel>}
  {result&&<Panel title="Chicks, Feed, Medicines and Farm Operating Cost">
   <div className="dpr-switch" role="group" aria-label="Working capital period">
    {Object.entries(periods).map(([key,label])=><button key={key} aria-pressed={key===period} onClick={()=>setPeriod(key as keyof typeof periods)}>{label}</button>)}
   </div>
   <p>Monthly and quarterly amounts are annual averages. One-time reserves sit outside recurring expenses.</p>
   <div className="dpr-table" tabIndex={0}><table>
    <thead><tr><th>Expense</th>{figures?figures.map((_,i)=><th key={i}>AKBS Year {i+1}</th>):<><th>Gross</th><th>Integrator</th><th>AKBS</th></>}</tr></thead>
    <tbody>{result.base.rows.map((row,i)=><tr key={row.name}><th scope="row">{row.name}</th>
     {figures?figures.map((year,index)=><td key={index}>{money((year?.rows[i].akbs??0)*project.lots)}</td>)
      :[row.gross,row.integrator,row.akbs].map((value,index)=><td key={index}>{money(value*factor)}</td>)}
    </tr>)}
    <tr><th scope="row">Total recurring expenditure</th>{figures?figures.map((year,i)=><td key={i}>{money(year?.expense??0)}</td>)
     :[result.base.gross,result.base.integrator,result.base.akbs].map((value,i)=><td key={i}>{money(value*factor)}</td>)}</tr>
    </tbody>
   </table></div>
  </Panel>}
  {result&&!pending&&<Panel title="Working Capital Sensitivity">
   <div className="dpr-table" tabIndex={0}><table><thead><tr><th>Scenario</th><th>Annual revenue</th><th>Operating surplus</th><th>AKBS working capital</th><th>Aggregate DSCR</th></tr></thead>
    <tbody>{workingScenarios(project).map(({label,year,working,aggregate})=><tr key={label}>
     <th scope="row">{label}</th><td>{money(year.revenue)}</td><td>{money(year.ebitda)}</td><td>{money(working)}</td><td>{f(aggregate)}</td>
    </tr>)}</tbody>
   </table></div>
  </Panel>}
  <Panel title="Farm Operating Expense Inputs">
   <div className="dpr-table" tabIndex={0}><table>
    <thead><tr><th>Expense</th><th>Quantity</th><th>Unit rate (INR)</th><th>Frequency per lot</th><th>Annual escalation (%)</th><th>Hybrid AKBS share (%)</th></tr></thead>
    <tbody>{w.operating.map((row,i)=><tr key={row.name}><th scope="row">{row.name}</th>
     {(['quantity','rate','frequency','escalation','akbsShare'] as const).map(key=><td key={key}>
      <input aria-label={row.name+' '+key} type="number" min="0" step="any" value={row[key]} onChange={event=>
       onChange({...w,operating:w.operating.map((expense,j)=>j===i?{...expense,[key]:Number(event.target.value)}:expense)})}/>
     </td>)}
    </tr>)}</tbody>
   </table></div>
  </Panel>
 </>;
}
