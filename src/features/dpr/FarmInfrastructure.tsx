import { useId, useState } from 'react';
import { Building2, Calculator, MapPin, Ruler, Settings2, ShieldCheck } from 'lucide-react';
import { Metrics, farmIllustration } from './DprDashboards';
import { Funding, Panel, Rows, money, f } from './ExecutiveSummary';
import { EquipmentShowcase, ShedTopView, SitePlan } from './FarmVisuals';
import { costItemLabel, farmBudget, projectCostGroups } from './farmBudget';
import type { Dpr } from './model';
import type { Model } from './report';

const tabs = [
 ['Farm Overview',Building2],['Site Layout',MapPin],['Structural Design',Ruler],
 ['Equipment & Automation',Settings2],['Utilities & Biosecurity',ShieldCheck],['Construction Cost',Calculator],
] as const;

const utilities = [
 ['Water storage and supply','water','Water source, storage, treatment and distribution. Confirm demand and storage capacity.'],
 ['Backup power','generator','Proposed generator with changeover. Size against the approved connected and critical loads.'],
 ['Electrical and climate monitoring','climate','Distribution and protection, monitoring, alarms and emergency isolation.'],
 ['Controlled entry and hygiene','entry','Controlled personnel and vehicle entry, disinfection and hand hygiene.'],
 ['Litter and waste management','waste','Designated litter handling and storage with an approved disposal route.'],
 ['Emergency preparedness','emergency','Fire response, equipment failure procedure and veterinary emergency contacts.'],
] as const;

const colors=['#075d40','#daa719','#53906d','#547e98','#b59758','#678956','#637a2a','#aa7133','#6b8f8c'];
const whole=(n:number)=>n.toLocaleString('en-IN');
const art=(name:string)=>'/images/akbs/dpr-farm-'+name+'.webp';

function CostTable({title,items,total,projectTotal=total}:{title:string;items:{name:string;cost:number}[];total:number;projectTotal?:number}) {
 return <Panel title={title}><div className="dpr-table dpr-infra-table" role="region" aria-label={title} tabIndex={0}>
  <table><thead><tr><th scope="col">Item</th><th scope="col">₹ lakh</th><th scope="col">Share</th></tr></thead>
   <tbody>{items.map(({name,cost},i)=><tr key={i}><th scope="row">{name}</th><td>{f(cost)}</td><td>{projectTotal?f(100*cost/projectTotal)+'%':'—'}</td></tr>)}</tbody>
   <tfoot><tr><th scope="row">Total</th><td>{f(total)}</td><td>{projectTotal?f(100*total/projectTotal)+'%':'—'}</td></tr></tfoot>
  </table>
 </div>{items.length===0&&<p>No matching budget lines in the saved configuration.</p>}</Panel>;
}

function GroupedProjectCosts({groups,total}:{groups:ReturnType<typeof projectCostGroups>;total:number}) {
 const share=(cost:number)=>total?f(100*cost/total)+'%':'—';
 return <Panel title="Item-wise Project Cost">
  <div className="dpr-table dpr-infra-table" role="region" aria-label="Project cost by category" tabIndex={0}>
   <table>
    <thead><tr><th scope="col">Category / item</th><th scope="col">₹ lakh</th><th scope="col">Project share</th></tr></thead>
    {groups.map(group=><tbody key={group.label}>
     <tr className="dpr-cost-category"><th scope="rowgroup">{group.label} subtotal</th><td>{f(group.total)}</td><td>{share(group.total)}</td></tr>
     {group.items.map(({name,cost},index)=><tr key={index} className="dpr-cost-item">
      <th scope="row">{name}</th><td>{f(cost)}</td><td>{share(cost)}</td>
     </tr>)}
    </tbody>)}
    <tfoot><tr><th scope="row">Total project cost</th><td>{f(total)}</td><td>{share(total)}</td></tr></tfoot>
   </table>
  </div>
 </Panel>;
}

function CostBreakdown({title,items}:{title:string;items:{name:string;cost:number}[]}) {
 const positive=items.filter(item=>item.cost>0);
 const total=positive.reduce((sum,item)=>sum+item.cost,0);
 let position=0;
 const chart=positive.map((item,i)=>{
  const start=position;
  position+=100*item.cost/total;
  return colors[i%colors.length]+' '+start+'% '+position+'%';
 });
 return <Panel title={title}>
  {total>0?<div className="dpr-infra-breakdown">
   <div className="dpr-infra-donut" aria-hidden="true" style={{background:'conic-gradient('+[...chart,colors[0]+' '+position+'% 100%'].join(',')+')'}}><strong>{money(total)}</strong></div>
   <ul>{positive.map((item,i)=><li key={i}><i style={{background:colors[i%colors.length]}}/><span>{item.name}</span><b>{f(100*item.cost/total)}%</b></li>)}</ul>
  </div>:<p>No budget value has been configured.</p>}
 </Panel>;
}

function Schedule() {
 const schedule = [
  ['Design and approvals',1,1],['Civil and site work',2,4],['Equipment procurement',2,4],
  ['Installation and utilities',4,5],['Testing and commissioning',5,6],['Trial and readiness',6,6],
 ] as const;
 return <Panel title="Indicative construction schedule"><div className="dpr-table dpr-infra-schedule" role="region" aria-label="Indicative construction schedule" tabIndex={0}>
  <table><thead><tr><th scope="col">Activity</th>{[1,2,3,4,5,6].map(month=><th key={month} scope="col">M{month}</th>)}</tr></thead>
   <tbody>{schedule.map(([name,from,to])=><tr key={name}><th scope="row">{name}</th>{[1,2,3,4,5,6].map(month=><td key={month} data-phase={month>=from&&month<=to} aria-label={month>=from&&month<=to?'Proposed':'Outside proposed period'}/>)}</tr>)}</tbody>
  </table></div><small>Illustrative six-month sequence. Confirm the dates with the contractor and lender.</small>
 </Panel>;
}

function Elevation({front,p}:{front:boolean;p:Dpr}) {
 return <svg viewBox="0 0 420 125" className="dpr-infra-image" role="img" aria-label={(front?'Front elevation, width ':'Side elevation, length ')+(front?p.width:p.length)+' feet'}>
  <path d={front?'M35 86V47L210 15L385 47V86Z':'M30 86V38H390V86Z'} fill="#e5f0eb" stroke="#1b5d46" strokeWidth="2"/>
  <path d="M30 86H390M30 101H390M30 96V106M390 96V106" stroke="#285744"/>
  <text x="210" y="119" textAnchor="middle" fill="#153b2e" fontSize="13">{front?p.width:p.length} ft</text>
 </svg>;
}

export function FarmInfrastructure({p,m}:{p:Dpr;m:Model|null}) {
 const [active,setActive]=useState<typeof tabs[number][0]>('Farm Overview');
 const panelId=useId();
 const standard=p.length===300&&p.width===45;
 const sheds=p.workingCapital?.sheds??1;
 const area=p.length*p.width*sheds;
 const budget=farmBudget(p);
 const groups=m?projectCostGroups(p,m.openingWorking):[];
 const image=(name:string,alt:string)=><img className="dpr-infra-image" src={art(name)} alt={alt}/>;
 const exterior=(name:string,alt:string)=>standard?image(name,alt):<img className="dpr-infra-image" src={farmIllustration(p)} alt="Generic illustrative EC broiler shed"/>;
 const specifications=(structural=false)=><Panel title={structural?'Structural Design at a Glance':'Project Specifications'}><Rows rows={[
  ['Project type','Environment-controlled broiler shed'],['Batch capacity',whole(p.capacity)+' birds'],
  ['Sheds',whole(sheds)],['Dimensions per shed',p.length+' × '+p.width+' ft'],['Covered area',whole(area)+' sq. ft.'],
  ...(structural?[['Proposed frame','Steel frame; system selection pending'],['Roofing','Proposed insulated roof'],['Floor','Proposed washable concrete floor']] as [string,string][]:[]),
  ['Ventilation','Tunnel fans and evaporative cooling pads'],
 ]}/></Panel>;
 const metrics=<Metrics values={[[ 'Birds per batch',whole(p.capacity)],['Shed dimensions',p.length+' × '+p.width+' ft'],['Covered area',whole(area)+' sq. ft.'],['Shed type','Fully automatic EC']]}/>;
 const cross=<Panel title="Cross Section (Conceptual)"><img className="dpr-infra-image" src="/images/akbs/dpr-cross-section.jpg" alt="Indicative cross section with roof insulation, suspended feeder and drinker lines and concrete flooring"/></Panel>;
 return <div className="dpr-farm-dashboard">
  <div className="dpr-switch dpr-infra-switch" role="toolbar" aria-label="Farm Infrastructure views">
   {tabs.map(([name,Icon])=><button key={name} type="button" aria-pressed={active===name} aria-controls={panelId} onClick={()=>setActive(name)}><Icon size={18} aria-hidden="true"/>{name}</button>)}
  </div>
  <div id={panelId} className="dpr-infra-content" role="region" aria-label={active}>
   {active==='Farm Overview'&&<>
    {exterior('overview','Conceptual farm exterior showing air inlet, tunnel exhaust and utility area')}
    {metrics}
    <div className="dpr-grid dpr-pair"><ShedTopView p={p}/>{cross}</div>
    <div className="dpr-infra-main"><EquipmentShowcase overview/><Panel title="Project Highlights"><ul className="dpr-checks">
     <li>{whole(p.capacity)} birds per batch in a {p.length} × {p.width} ft shed</li>
     <li>Proposed tunnel ventilation and evaporative cooling</li><li>Automated feeding and drinking</li><li>Backup power and controlled entry provisions</li>
    </ul></Panel></div>
   </>}
   {active==='Site Layout'&&<>
    <div className="dpr-infra-main">
     <Panel title="Site Layout (Conceptual Master Plan)">
      {standard?image('site','Conceptual site layout with controlled entry, shed, vehicle access, offices, utilities, feed store and waste handling'):<SitePlan/>}
     </Panel>
     <div className="dpr-infra-stack">{specifications()}<Panel title="Utilities and Support Facilities"><Rows rows={[
      ['Power','Grid and proposed generator backup'],['Water','Proposed storage and distribution'],['Access','Controlled gate and internal road'],
      ['Support areas','Office, feed store and utility control room'],['Waste','Designated litter handling provision'],
     ]}/></Panel></div>
    </div>
    <div className="dpr-grid dpr-pair">
     <Panel title="Layout Legend"><ul className="dpr-checks"><li>Shed and ventilation ends</li><li>Internal road and vehicle circulation</li><li>Utility block, storage and control room</li><li>Controlled entry and proposed biosecurity perimeter</li></ul></Panel>
     <Panel title="Site Planning Checklist"><Rows rows={['Site survey and boundary demarcation','Shed orientation and setbacks','Vehicle circulation and turnaround','Utility siting and drainage','Segregated litter and waste access'].map(label=>[label,'To be verified'])}/></Panel>
    </div>
   </>}
   {active==='Structural Design'&&<>
    <div className="dpr-infra-main">{exterior('structure','Illustrative steel EC shed exterior')}{specifications(true)}</div>
    <div className="dpr-infra-main">
     <div className="dpr-infra-stack">
      <Panel title="Side Elevation (Lengthwise)">{standard?image('side','Conceptual 300 ft shed side elevation'):<Elevation front={false} p={p}/>}</Panel>
      <div className="dpr-grid dpr-pair"><Panel title="Front Elevation (Width)">{standard?image('front','Conceptual 45 ft shed front elevation'):<Elevation front p={p}/>}</Panel>{cross}</div>
     </div>
     <Panel title="3D Structural Frame (Conceptual)">{image('frame','Illustrative steel frame arrangement')}<p>Member sizes, foundations, wind loads and future expansion require structural design and approval.</p></Panel>
    </div>
    <ShedTopView p={p}/>
   </>}
   {active==='Equipment & Automation'&&<>
    {image('interior','Conceptual shed interior with tunnel fans, cooling pads, automatic feeders, nipple drinkers and climate controller')}
    {metrics}
    <div className="dpr-infra-main"><EquipmentShowcase/><div className="dpr-infra-stack">
     <CostTable title="Equipment and Automation Budget" items={budget.equipment.items.map(item=>({...item,name:costItemLabel(item.name)}))} total={budget.equipment.total}/>
     <CostBreakdown title="Equipment Cost Breakdown" items={budget.equipment.items.map(item=>({...item,name:costItemLabel(item.name)}))}/>
    </div></div>
    <ShedTopView p={p}/>
   </>}
   {active==='Utilities & Biosecurity'&&<>
    {exterior('utilities','Illustrative farm utilities showing water storage, backup generator, control room and controlled entry')}
    <Metrics values={[[ 'Birds per batch',whole(p.capacity)],['Covered area',whole(area)+' sq. ft.'],['Backup power','Proposed DG set'],['Controlled entry','Proposed']]}/>
    <div className="dpr-utility-cards">{utilities.map(([title,asset,description])=><Panel key={title} title={title}>
     {asset==='climate'?<img className="dpr-infra-image" src="/images/akbs/dpr-climate.jpg" alt="Illustrative climate controller"/>:image(asset,title+' concept')}
     <p>{description}</p>
    </Panel>)}</div>
    <div className="dpr-grid dpr-pair"><Panel title="Utilities and Biosecurity Flow (Conceptual)">
     <ol className="dpr-utility-flow"><li>Water source and storage</li><li>Pumping and distribution</li><li>EC broiler shed</li><li>Segregated litter handling</li></ol>
     <p>Grid and backup power support critical loads and monitoring. Controlled access and disinfection apply at entry.</p>
    </Panel><Panel title="Proposed Readiness Checklist"><Rows rows={utilities.map(([title])=>[title,'Pending verification'])}/></Panel></div>
   </>}
   {active==='Construction Cost'&&<>
    <div className="dpr-infra-main">{exterior('structure','Illustrative EC shed exterior for the construction estimate')}{specifications()}</div>
    {m?<><Metrics values={[[ 'Total project cost',money(m.cost)],['Fixed investment',money(m.capex)],['Opening working cash',money(m.openingWorking)],['Proposed term loan',money(m.loan)],['Promoter contribution',money(m.equity)]]}/>
     <div className="dpr-grid dpr-pair">
      <CostBreakdown title="Project Cost Breakdown" items={groups.map(group=>({name:group.label,cost:group.total}))}/>
      <Funding m={m}/>
     </div>
     <GroupedProjectCosts groups={groups} total={m.cost}/>
     <Schedule/></>:<p>Check the project inputs to view the funding and cost totals.</p>}
   </>}
   <p className="dpr-infra-note">Conceptual for DPR and bank appraisal. Final dimensions, specifications, quantities and costs require site survey, engineering approval and vendor quotations.</p>
  </div>
 </div>;
}
