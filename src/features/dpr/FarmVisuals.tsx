import React from 'react';
import {motion,useReducedMotion} from 'motion/react';
import {type Dpr,calculate} from './model';
import {workflow} from './report';
type Model=ReturnType<typeof calculate>;
const f=(n:number)=>n.toLocaleString('en-IN',{maximumFractionDigits:2});
const Panel=({title,children}:{title:string;children:React.ReactNode})=><section className="dpr-panel farm-panel"><h2>{title}</h2>{children}</section>;
export function FarmVisuals({p}:{p:Dpr}){
 const reduce=useReducedMotion();
 return <div className="farm-visuals"><Panel title="Proposed EC farm · architectural concept"><svg viewBox="0 0 900 370" role="img" aria-label="Conceptual 3D exterior of single poultry house with insulated roof, cooling pad and ventilation wall"><defs><linearGradient id="farmRoof" x2="0" y2="1"><stop stopColor="#e0eaee"/><stop offset="1" stopColor="#8ba6b3"/></linearGradient><linearGradient id="farmGround" x2="1" y2="1"><stop stopColor="#dcebdc"/><stop offset="1" stopColor="#a9c8a9"/></linearGradient></defs><path d="M25 215 L590 35 L875 150 L310 345 Z" fill="url(#farmGround)"/><path d="M100 205 L590 58 L778 140 L290 288 Z" fill="#c6cfcb"/><path d="M120 168 L590 30 L748 104 L275 245 Z" fill="url(#farmRoof)" stroke="#587580"/><path d="M120 168 L275 245 L275 287 L120 212 Z" fill="#d7e0e2" stroke="#587580"/><path d="M275 245 L748 104 L748 146 L275 287 Z" fill="#f6f9f9" stroke="#587580"/><path d="M120 168 L198 125 L668 0 L590 30 Z" fill="#f0f5f7" stroke="#78939d"/><path d="M198 125 L275 245 L748 104 L668 0 Z" fill="#a8bec8" stroke="#587580"/>{Array.from({length:12},(_,i)=><path key={i} d={'M'+(198+i*39)+' '+(125-i*10.4)+' L'+(275+i*39)+' '+(245-i*11.7)} stroke="#dce7ec" strokeWidth="2"/>)}<path d="M130 174 L260 239 L260 269 L130 204 Z" fill="#258977"/>{Array.from({length:9},(_,i)=><path key={i} d={'M'+(138+i*13)+' '+(179+i*6.5)+' v27'} stroke="#b5e1d2" strokeWidth="2"/>)}{[0,1,2,3,4,5].map(i=><g key={i} transform={'translate('+(308+i*68)+' '+(252-i*20)+')'}><ellipse rx="11" ry="15" fill="#234b59"/><path d="M-7 0 H7 M0 -10 V10" stroke="#c0d2d8" strokeWidth="2"/></g>)}<path d="M300 310 L765 170" stroke="#456875" strokeWidth="1.5"/><text x="530" y="265" fill="#173344" fontSize="19" fontWeight="bold" transform="rotate(-17 530 265)">{p.length} ft long shed</text><text x="82" y="249" fontSize="14" fill="#173344">Cooling end</text><text x="688" y="188" fontSize="14" fill="#173344">Insulated side wall</text><text x="27" y="348" fontSize="13" fill="#405862">Illustrative massing only · ventilation outlets shown schematically; final tunnel exhaust at opposite end</text></svg><div className="farm-facts"><span><b>{p.length} × {p.width} ft</b>Footprint</span><span><b>{f(p.length*p.width)} sq.ft.</b>Covered area</span><span><b>{f(p.capacity)}</b>Bird placement</span><span><b>{f(p.capacity/(p.length*p.width))}</b>Birds / sq.ft.</span></div></Panel><Panel title="Top view · tunnel ventilation and internal equipment"><svg viewBox="0 0 900 300" role="img" aria-label="Plan view showing cooling pads at left, exhaust at right, illustrative feed and drinking lines"><rect x="80" y="65" width="740" height="170" rx="4" fill="#eef6f1" stroke="#385e60" strokeWidth="3"/><rect x="80" y="65" width="24" height="170" fill="#2c9985"/><rect x="796" y="65" width="24" height="170" fill="#254a59"/>{[91,126,174,209].map((y,i)=><g key={i}><line x1="120" y1={y} x2="780" y2={y} stroke={i%2?'#3988bc':'#c39337'} strokeWidth="3" strokeDasharray={i%2?'3 5':'12 8'}/></g>)}{[90,120,150,180,210].map(y=><circle key={y} cx="808" cy={y} r="9" fill="#e4eef0" stroke="#587580"/>)}{[0,1,2].map(i=><motion.g key={i} initial={false} animate={reduce?{x:0}:{x:[0,25,0]}} transition={{duration:3,repeat:reduce?0:Infinity,delay:i*.35}}><path d={'M'+(180+i*190)+' 150 h100 l-12 -8 m12 8 l-12 8'} stroke="#168b81" strokeWidth="3" fill="none"/></motion.g>)}<path d="M80 43 H820 M80 36 V50 M820 36 V50 M840 65 V235 M833 65 H847 M833 235 H847" stroke="#405862"/><text x="450" y="33" textAnchor="middle" fontSize="18" fill="#173344">{p.length} ft</text><text x="862" y="150" transform="rotate(90 862 150)" textAnchor="middle" fontSize="15" fill="#173344">{p.width} ft</text><text x="92" y="255" fontSize="13" fill="#173344">Cooling pads</text><text x="690" y="255" fontSize="13" fill="#173344">Tunnel exhaust</text><text x="450" y="148" textAnchor="middle" fontSize="15" fill="#173344">Air movement</text><text x="120" y="283" fill="#986917" fontSize="13">— Pan feed lines</text><text x="345" y="283" fill="#286c9d" fontSize="13">··· Nipple drinker lines</text><text x="610" y="283" fill="#147c6c" fontSize="13">→ Tunnel airflow</text></svg><p>Equipment lines are illustrative, not a final quantity or engineering specification. Separate clean entry, service access, water storage, generator and feed delivery space are required.</p></Panel><Panel title="Cross-section and supporting systems"><div className="farm-two"><svg viewBox="0 0 500 260" role="img" aria-label="Cross section showing insulated pitched roof, feeding and drinking systems, floor and litter"><path d="M45 105 L250 25 L455 105 V220 H45 Z" fill="#f0f6f3" stroke="#587580" strokeWidth="3"/><path d="M30 110 L250 19 L470 110" stroke="#78939d" strokeWidth="12" fill="none"/><path d="M45 218 H455" stroke="#806642" strokeWidth="14"/>{[110,190,310,390].map((x,i)=><g key={x}><line x1={x} y1="100" x2={x} y2="180" stroke="#829ca3"/><ellipse cx={x} cy="182" rx="18" ry="6" fill={i%2?'#3988bc':'#c39337'}/></g>)}<text x="250" y="65" textAnchor="middle" fontSize="14" fill="#173344">Insulated roof</text><text x="250" y="145" textAnchor="middle" fontSize="13" fill="#173344">Controlled indoor environment</text><text x="250" y="246" textAnchor="middle" fontSize="13" fill="#173344">Concrete floor + litter · {p.width} ft width</text></svg><div className="farm-systems">{[['Structure','Insulated roof and sidewalls, sealed openings and service entry'],['Climate','Tunnel fans, cooling pads, sensors and controller'],['Feeding','Feed storage, automated delivery and pan feeders'],['Water','Storage, treatment, pressure regulation and nipple lines'],['Utilities','Electrical panel, alarms, backup power and emergency plan'],['Biosecurity','Controlled access, cleaning and veterinary-approved waste management']].map(([a,b])=><div key={a}><b>{a}</b><p>{b}</p></div>)}</div></div></Panel><SitePlan/><EquipmentShowcase/></div>
}
export function BusinessJourney({p,m}:{p:Dpr;m:Model}){
 const base=m.years[0],placed=p.capacity,lifted=placed*(1-p.mortality/100);
 const perLot=base.revenue/p.lots, expense=base.expense/p.lots, surplus=base.ebitda/p.lots;
 const days=365/p.lots,expenseShare=perLot>0?Math.min(100,100*expense/perLot):0;
 const value=(n:number)=>'₹'+n.toFixed(2)+' L';
 const steps=[
  ['Bank Appraisal','DPR, project cost and loan review'],['Shed Construction',p.length+' × '+p.width+' ft EC shed'],
  ['Integration Agreement',p.integrator+' · proposed'],['Chick Placement',f(placed)+' day-old chicks'],
  ['Grow-Out','Feeding, climate and flock management'],['Lifting & GC Settlement','Verified live weight and growing charges'],
  ['Bank Repayment','Apply cash to scheduled principal and interest'],['Next Batch','Cleaning, reset and next placement'],
 ];
 return <div className="farm-visuals dpr-business">
  <Panel title="End-to-End Operating Workflow (One Production Lot)"><div className="dpr-operating-steps">
   {steps.map(([label,description],i)=><article key={label}><img src={'/images/akbs/dpr-workflow-'+(i+1)+'.webp'} alt=""/>
    <strong><span>{String(i+1).padStart(2,'0')}</span>{label}</strong><p>{description}</p>
   </article>)}
  </div></Panel>
  <div className="dpr-grid dpr-pair">
   <Panel title="Roles & Responsibilities"><div className="dpr-grid dpr-pair dpr-business-inner">
    <div><strong>Proposed Integrator</strong><ul className="dpr-checks"><li>Chick placement and feed supply</li><li>Technical and veterinary support</li><li>Lifting and growing-charge settlement</li></ul></div>
    <div><strong>{p.company}</strong><ul className="dpr-checks"><li>Farm infrastructure and utilities</li><li>Daily operations and biosecurity</li><li>Equipment and environmental controls</li></ul></div>
   </div></Panel>
   <Panel title="Revenue & Unit Economics (Per Production Lot)"><div className="dpr-economics">
    {[[f(placed),'Chicks placed'],[f(lifted),'Expected lifted'],[f(m.kg/p.lots)+' kg','Live weight'],['₹'+p.gc+' / kg','Assumed GC rate'],[value(perLot),'Gross growing charges'],[value(expense),'Operating expense'],[value(surplus),'EBITDA per lot']].map(([number,label])=><div key={label}><b>{number}</b><span>{label}</span></div>)}
   </div></Panel>
  </div>
  <div className="dpr-grid dpr-three">
   <Panel title="Recurring Production Lifecycle"><div className="dpr-cycle-summary">
    <div className="dpr-ring"><strong>{days.toFixed(1)}<small>days per lot</small></strong></div>
    <ul className="dpr-checks"><li>Placement and brooding</li><li>Grow-out and monitoring</li><li>Lifting and settlement</li><li>Cleaning and readiness</li></ul>
   </div></Panel>
   <Panel title="Cash Allocation (Per Lot)"><div className="dpr-cycle-summary">
    {perLot>0&&<div className="dpr-ring" style={{background:'conic-gradient(#b8d56a '+expenseShare+'%, #096646 0)'}}><strong>{value(perLot)}<small>gross GC</small></strong></div>}
    <ul className="dpr-checks"><li>{value(expense)} operating expense</li><li>{value(surplus)} EBITDA</li></ul>
   </div></Panel>
   <Panel title="Annual Summary (Steady State)"><div className="dpr-economics">
    {[[value(base.revenue),'Gross GC revenue'],[value(base.ebitda),'Annual EBITDA'],[p.lots+' lots/year','Production cycles']].map(([number,label])=><div key={label}><b>{number}</b><span>{label}</span></div>)}
   </div></Panel>
  </div>
  <details className="dpr-business-detail"><summary>Detailed operating workflow</summary><ol>{workflow.map(([title,detail])=><li key={title}><strong>{title}</strong> · {detail}</li>)}</ol></details>
 </div>;
}
const site = [
 ['Controlled entry','Biosecurity checkpoint'],['Office and utilities','Records and staff facilities'],['Water storage','Supply and treatment'],
 ['Vehicle access','Feed and bird transport'],['EC broiler shed','Single enclosed rearing space'],['Feed storage','Delivery and handling'],
 ['Waste management','Veterinary-approved provision'],['Generator','Backup power'],['Electrical control','Isolated distribution area'],
];
function SitePlan() {
 return <Panel title="Site development concept">
  <svg viewBox="0 0 780 248" role="img" aria-label="Conceptual site arrangement with controlled entry, single shed, utilities and waste management">
   <rect x="10" y="10" width="760" height="228" rx="12" fill="#e3efe7"/>
   {site.map(([name,detail],i)=>{
    const x=25+(i%3)*250,y=24+Math.floor(i/3)*69;
    return <g key={name}><rect x={x} y={y} width="230" height="58" rx="7" fill={i===4?'#08765c':'#fff'}/>
     <text x={x+12} y={y+23} fontSize="15" fontWeight="bold" fill={i===4?'#fff':'#142c45'}>{name}</text>
     <text x={x+12} y={y+43} fontSize="13" fill={i===4?'#fff':'#364d61'}>{detail}</text></g>;
   })}
  </svg>
  <p>Confirm access paths, setbacks, utility clearances and biosecurity separation during site engineering.</p>
 </Panel>;
}
const equipment = [
 ['Pan feeding','Suspended distribution lines and feeding pans','M 8 7 H 40 M 24 7 V 26 M 11 26 H 37 L 31 37 H 17 Z'],
 ['Nipple drinking','Regulated water lines and drinkers','M 8 14 H 40 M 16 14 V 24 M 32 14 V 24 M 16 30 L 12 37 H 20 Z M 32 30 L 28 37 H 36 Z'],
 ['Tunnel ventilation','Exhaust fans at the opposite end from the pads','M 24 7 A 17 17 0 1 1 23.99 7 M 24 24 L 24 10 M 24 24 L 37 30 M 24 24 L 12 32'],
 ['Cooling pads','Evaporative inlet wall and recirculation','M 8 8 H 40 V 40 H 8 Z M 14 12 V 36 M 24 12 V 36 M 34 12 V 36'],
 ['Climate controller','Setpoints, ventilation staging and alarms','M 7 10 H 41 V 38 H 7 Z M 13 16 H 35 V 26 H 13 Z M 15 32 H 22 M 28 32 H 35'],
 ['Temperature and humidity sensors','Measure rearing conditions at suitable measurement points','M 14 10 V 30 A 6 6 0 1 0 20 30 V 10 A 3 3 0 0 0 14 10 M 32 14 L 27 26 A 6 6 0 1 0 37 26 Z'],
 ['Electrical distribution','Protection, distribution and emergency isolation','M 9 7 H 39 V 41 H 9 Z M 28 12 L 18 24 H 27 L 21 36'],
 ['Generator and backup','Standby power for essential equipment','M 6 15 H 42 V 36 H 6 Z M 11 36 V 40 M 37 36 V 40 M 17 21 H 29 V 30 H 17 Z'],
 ['Water systems','Storage, treatment and pressure management','M 11 11 H 37 V 38 H 11 Z M 11 20 H 37 M 20 7 H 28 M 24 38 V 44'],
 ['Brooding equipment','Controlled heat and chick placement zone','M 24 6 V 14 M 15 14 H 33 L 41 27 H 7 Z M 12 34 L 9 39 M 24 34 V 40 M 36 34 L 39 39'],
];
export function EquipmentShowcase() {
 return <Panel title="Proposed equipment systems">
  <div className="dpr-equipment">{equipment.map(([title,detail,path])=><article key={title}>
   <svg viewBox="0 0 48 48" aria-hidden="true"><path d={path} fill="none" stroke="#08765c" strokeWidth="2.3" strokeLinejoin="round"/></svg>
   <h3>{title}</h3><p>{detail}</p>
  </article>)}</div>
  <p>Equipment selection and quantities require engineering, veterinary and integrator approval.</p>
 </Panel>;
}
