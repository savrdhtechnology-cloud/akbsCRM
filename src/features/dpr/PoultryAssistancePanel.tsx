import {useState} from 'react';
import {cgtmseAssessmentReference,kccDocuments,kccMilestones,kccStages,poultryKccReference,type PoultryAssistance} from './assistance';
import type {Model} from './report';
import {money,Panel,Rows} from './ExecutiveSummary';

const tabs=['Assessment','Application & documents','Timeline','Financing impact'] as const;
const numbers=[
 ['requested','Requested KCC (INR lakh)'],['districtScale','District scale for this project (INR lakh)'],
 ['bankAcceptedBase','Verified eligible cost (INR lakh)'],['sanctioned','Bank-sanctioned limit (INR lakh)'],['drawn','Bank drawdown (INR lakh)'],
] as const;
const fields=[['district','District'],['bank','Participating bank and branch'],['application','Application number'],
 ['reference','Bank sanction / decision reference'],['evidence','Evidence reference'],['notes','Remarks and follow-up']] as const;
const protectedStages=['Sanctioned','Disbursed'];

export function PoultryAssistancePanel({data,model,onChange,onDownload}:{
 data:PoultryAssistance;model:Model|null;onChange:(value:PoultryAssistance)=>void;onDownload:()=>void;
}){
 const [tab,setTab]=useState<typeof tabs[number]>('Assessment');
 const [proposedStage,setProposedStage]=useState<PoultryAssistance['stage']|null>(null);
 const result=model?.poultryAssistance;
 const stage=proposedStage??data.stage;
 const canRecord=!protectedStages.includes(stage)||Boolean(data.reference.trim()&&data.evidence.trim()&&data.sanctioned>0&&
  (stage!=='Disbursed'||data.drawn>0));
 return <>
  <div className="dpr-switch" role="group" aria-label="Poultry assistance sections">
   {tabs.map(name=><button key={name} aria-pressed={tab===name} onClick={()=>setTab(name)}>{name}</button>)}
   <button disabled={!model} onClick={onDownload}>Poultry Assistance PDF</button>
  </div>
  {tab==='Assessment'&&<div className="dpr-grid dpr-pair">
   <Panel title="Animal Husbandry Kisan Credit Card">
    <p>Short-term credit for eligible poultry working capital. Final eligibility and the limit depend on lender assessment and the district scale of finance.</p>
    <div className="dpr-fields">
     <label>Applicant type<select value={data.applicant} onChange={event=>onChange({...data,applicant:event.target.value as PoultryAssistance['applicant']})}>
      <option value="unknown">Select applicant type</option><option value="individual">Individual</option>
      <option value="joint">Joint borrower</option><option value="jlg">Joint Liability Group</option><option value="shg">Self Help Group</option><option value="other">Other constitution</option>
     </select></label>
     <label>Shed access<select value={data.shed} onChange={event=>onChange({...data,shed:event.target.value as PoultryAssistance['shed']})}>
      <option value="unknown">Select shed access</option><option value="owned">Owned</option><option value="rented">Rented</option>
      <option value="leased">Leased</option><option value="other">Other arrangement</option>
     </select></label>
    </div>
    {result&&<p><strong>{result.status}.</strong> {result.reason}</p>}
    <a href={poultryKccReference} target="_blank" rel="noreferrer">DAHD applicant guidelines</a>
   </Panel>
   <Panel title="Capital Subsidy and Guarantee">
    <p>No verified capital subsidy is included for this commercial broiler configuration. CGTMSE coverage is unconfirmed for this activity and excluded from the financing case.</p>
    <a href={cgtmseAssessmentReference} target="_blank" rel="noreferrer">CGTMSE scheme document</a>
   </Panel>
  </div>}
  {tab==='Application & documents'&&<div className="dpr-grid dpr-pair">
   <Panel title="Bank Application">
    <p>Ask the participating bank to confirm poultry eligibility and the district scale of finance. Submit the applicant, shed and batch cash-flow records with the application.</p>
    <div className="dpr-fields">
     {fields.map(([key,label])=><label key={key}>{label}<input value={data[key]} onChange={event=>onChange({...data,[key]:event.target.value})}/></label>)}
     <label>Application stage<select value={stage} onChange={event=>setProposedStage(event.target.value as PoultryAssistance['stage'])}>
      {kccStages.map(option=><option key={option}>{option}</option>)}
     </select></label>
    </div>
    <button disabled={stage===data.stage||!canRecord} onClick={()=>{
     onChange({...data,stage,history:[...data.history,{stage,date:new Date().toISOString(),reference:data.reference}]});
     setProposedStage(null);
    }}>Record stage</button>
    {!canRecord&&<p>Enter the bank decision, evidence reference and approved amount under Financing impact first.</p>}
    <Rows rows={data.history.map(entry=>[entry.stage,new Date(entry.date).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})+' '+entry.reference])}/>
   </Panel>
   <Panel title="Documentation Checklist">
    {kccDocuments.map(name=><p key={name}><label><input type="checkbox" checked={data.checked.includes(name)} onChange={event=>
     onChange({...data,checked:event.target.checked?[...data.checked,name]:data.checked.filter(value=>value!==name)})}/> {name}</label></p>)}
   </Panel>
  </div>}
  {tab==='Timeline'&&<Panel title="KCC Application and Drawdown Timeline">
   <div className="dpr-table" tabIndex={0}><table><thead><tr><th>Milestone</th><th>Estimated date</th><th>Confirmed date</th></tr></thead>
    <tbody>{kccMilestones.map(name=><tr key={name}><th scope="row">{name}</th>
     {(['estimated','confirmed'] as const).map(key=><td key={key}><input type="date" aria-label={name+' '+key} value={data.datePlan[name]?.[key]??''}
      onChange={event=>onChange({...data,datePlan:{...data.datePlan,[name]:{estimated:'',confirmed:'',...data.datePlan[name],[key]:event.target.value}}})}/></td>)}
    </tr>)}</tbody></table></div>
  </Panel>}
  {tab==='Financing impact'&&<div className="dpr-grid dpr-pair">
   <Panel title="Working Capital Credit Assessment">
    <div className="dpr-fields">{numbers.map(([key,label])=><label key={key}>{label}<input type="number" min="0" step="any" value={data[key]}
     onChange={event=>onChange({...data,[key]:Number(event.target.value)})}/></label>)}</div>
    <p>A zero district scale or eligible cost field means the limit is awaiting verification.</p>
   </Panel>
   {model&&result&&<Panel title="Illustrative Funding Split">
    <Rows rows={[['Net AKBS working capital',money(model.openingWorking)],['Current modeled bank finance',money(model.loan)],
     ['KCC within current working capital and proposed finance',money(result.requested)],['Illustrative remaining term finance',money(result.illustrativeTerm)],
     ['Evidence-backed sanction recorded',money(result.sanctioned)],['Evidence-backed drawdown recorded',money(result.drawn)]]}/>
    <p>The indicative split leaves total proposed bank finance unchanged. KCC drawdown records are tracked separately from the term-loan repayment schedule.</p>
   </Panel>}
  </div>}
 </>;
}
