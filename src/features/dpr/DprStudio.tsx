import { businessModels, type WorkingInputs } from './workingCapital';
import { newPoultryAssistance } from './assistance';
import { PoultryAssistancePanel } from './PoultryAssistancePanel';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { secureRequest } from '../../lib/secureRequest';
import { consultancyDefaults, applyAkbsFinancing, applyFinalBudget, calculate, newProject, poultryCompanyName, restoreProject, type Dpr } from './model';
import { noSubsidy, subsidySchemes, type SubsidyInput } from './subsidy';
import { WorkingCapitalPanel } from './WorkingCapitalPanel';
import { poultrySupportTable, reportSections, type Table } from './report';
import './studio.css';

import { Download, Eye, Printer, Save } from 'lucide-react';
import { dprNavigation, type DprTab } from './navigation';
import { Dashboard, FinancialCharts, FinancialInsights, Metrics } from './DprDashboards';
import { Funding, Panel, Rows, money } from './ExecutiveSummary';
import './approved.css';
import { statements as financial } from './statementCharts';

const FarmInfrastructure = lazy(()=>import('./FarmInfrastructure').then(m=>({default:m.FarmInfrastructure})));
const BusinessJourney = lazy(()=>import('./FarmVisuals').then(m=>({default:m.BusinessJourney})));
const headings:Record<DprTab,[string,string]> = {
 'Executive Dashboard':['Executive Dashboard','Project funding, projected performance and investment returns.'],
 'Executive Summary':['Executive Summary Dashboard','Project overview, financial projections and bank appraisal highlights.'],
 'Company & Promoters':['Company & Promoters','Business profile, promoter details and documentation for bank appraisal.'],
 'Farm Infrastructure':['Farm Infrastructure & Architectural Plan','Layout, design, equipment and construction costs for the proposed EC broiler farm.'],
 'Business Model':['Poultry Farming Business Model','Proposed integration, operating workflow and batch economics.'],
 'Financial Projections':['Financial Projections (5-Year)','Projected performance under the selected farming model.'],
 'Working Capital Analysis':['Working Capital Analysis','Assess batch costs, funding responsibilities and liquidity.'],
 'Debt & Repayment':['Debt & Repayment Plan','Term loan structure, repayment schedules and debt service coverage.'],
 'Risk & Sensitivity':['Risk & Sensitivity Analysis','Impact of growing-charge changes and key project risks.'],
 'Government Subsidy & Credit Guarantee':['Government Subsidy & Credit Guarantee','Poultry working capital eligibility, application tracking and financing assessment.'],
 'Subsidy':['Recorded Subsidy & Interest Subvention','Configure the scheme and its treatment in the bank appraisal.'],
 'Configuration':['DPR Configuration — Bank, Firm & Promoter Settings','Update project assumptions and recalculate the financial projections.'],
};

type SavedProject = {id:string; version:number; data:Dpr; updated_at:string};
const request = (action:string,data:Record<string,unknown>={}) =>
 secureRequest('akbs_dpr_workspace',{p_action:action,p_data:data});
const logo = '/akbs-quotation-logo.jpg';
const format = (value:number) => value.toLocaleString('en-IN',{maximumFractionDigits:2});
const reportDate = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const message = (error:unknown) => error instanceof Error ? error.message : String(error);

const basicFields = [
 ['company','Company name'],['constitution','Legal constitution'],['cin','CIN (if applicable)'],
 ['registration','Other registrations'],['contact','Company contact'],['companyWebsite','Company website'],
 ['bank','Bank name'],['branch','Branch name'],['ifsc','IFSC'],['bankAddress','Branch address'],
 ['prepared','Prepared by'],['preparerAddress','Preparer address reference'],['website','Preparer website'],
] as const;
const advancedFields = [
 ['location','Project location'],['integrator','Proposed integrator'],['scheme','Guarantee scheme'],
 ['capacity','Birds per batch'],['length','Length (ft)'],['width','Width (ft)'],['lots','Annual cycles'],
 ['mortality','Mortality (%)'],['weight','Average weight (kg)'],['gc','Growing charge (INR/kg)'],
 ['rate','Annual interest (%)'],['tenure','Loan tenure (years)'],['moratorium','Principal moratorium (months)'],
 ['tax','Tax provision (%)'],['expenses','Year 1 operating expenses (lakh)'],['inflation','Expense escalation (%)'],
 ['escalation','GC escalation (%)'],['working','Opening working cash (lakh)'],
] as const;

function ReportTable({table,financial=false}:{table:Table;financial?:boolean}) {
 return <section className={financial?"dpr-panel dpr-statement-table":"dpr-panel"}><h3>{table.title}</h3><div className="dpr-table" tabIndex={0} aria-label={table.title}>
  <table><thead><tr>{table.headers.map(header=><th scope="col" key={header}>{header}</th>)}</tr></thead>
   <tbody>{table.rows.map((row,i)=><tr key={i} data-kind={table.rowKinds?.[i]} data-total={financial&&/^(EBITDA|Net profit|Total assets|Liabilities and equity|Closing cash|Net working capital)$/i.test(String(row[0]))}>{row.map((cell,j)=>
    table.rowKinds?.[i]==='group'?(j===0?<th key={j} scope="rowgroup" colSpan={row.length}>{cell}</th>:null):financial&&j===0?<th key={j} scope="row">{cell}</th>:<td key={j}>{typeof cell==='number'?(financial?cell.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}):format(cell)):cell||'—'}</td>)}</tr>)}</tbody></table>
 </div></section>;
}

export function DprStudio({tab,userId,onDirtyChange}:{tab:DprTab;userId:string;onDirtyChange:(dirty:boolean)=>void}) {
 const [project,setProject] = useState(newProject);
 const [saved,setSaved] = useState(()=>JSON.stringify(newProject()));
 const [projects,setProjects] = useState<SavedProject[]>([]);
 const [selected,setSelected] = useState<Pick<SavedProject,'id'|'version'>|null>(null);
 const [statement,setStatement] = useState(0);
 const [monthly,setMonthly] = useState(false);
 const [documents,setDocuments] = useState(false);
 const [search,setSearch] = useState('');
 const [notice,setNotice] = useState('');
 const [saving,setSaving] = useState(false);
 const [infrastructureReport,setInfrastructureReport] = useState<'download'|'capital'>('download');
 const [pdfBusy,setPdfBusy] = useState(false);
 const [preview,setPreview] = useState('');
 const [loading,setLoading] = useState(true);
 const [loadError,setLoadError] = useState('');
 const [loadAttempt,setLoadAttempt] = useState(0);
 const storageKey='akbs.dpr.active.'+userId;
 const [advanced,setAdvanced] = useState(false);
 const dirty = JSON.stringify(project)!==saved;
 const {model,error} = useMemo(()=>{
  try { return {model:calculate(project),error:''}; }
  catch (error) { return {model:null,error:message(error)}; }
 },[project]);
 const sections = useMemo(()=>model?reportSections(project,model):[],[project,model]);
 const reload = async()=>{const out=await request('list');setProjects(out.projects??[]);};
 useEffect(()=>{
  let active=true;
  setLoading(true);
  setLoadError('');
  void request('list').then(out=>{
   if(!active)return;
   const rows:SavedProject[]=out.projects??[];
   setProjects(rows);
   let remembered:string|null=null;
   try { remembered=localStorage.getItem(storageKey); } catch { /* Optional preference. */ }
   const row=rows.find(entry=>entry.id===remembered)??[...rows].sort((a,b)=>
    (b.updated_at??'').localeCompare(a.updated_at??'')||b.version-a.version)[0];
   if(row)applySaved(row);
  }).catch(error=>{if(active)setLoadError(message(error));})
   .finally(()=>{if(active)setLoading(false);});
  return ()=>{active=false;};
 },[storageKey,loadAttempt]);

 useEffect(()=>{onDirtyChange(dirty);return ()=>onDirtyChange(false);},[dirty,onDirtyChange]);
 useEffect(()=>{
  if(!dirty)return;
  const warn = (event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
  window.addEventListener('beforeunload',warn);
  return ()=>window.removeEventListener('beforeunload',warn);
 },[dirty]);
 useEffect(()=>{setPreview('');},[project,selected]);
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);

 function update<K extends keyof Dpr>(key:K,value:Dpr[K]) {
  setProject(previous=>({...previous,[key]:value}));
 }

 function remember(id:string) {
  try {localStorage.setItem(storageKey,id);} catch { /* The server remains authoritative. */ }
 }

 function applySaved(row:SavedProject) {
  const next=restoreProject(row.data);
  setProject(next);
  setSaved(JSON.stringify(next));
  setSelected({id:row.id,version:row.version});
  remember(row.id);
 }

 function open(id:string) {
  const row = projects.find(entry=>entry.id===id);
  if (!row || (dirty&&!window.confirm('Discard unsaved changes?'))) return;
  try {
   applySaved(row);
   setNotice('Opened version '+row.version+'.');
  } catch(error) {setNotice(message(error));}
 }

 async function save(copy = false, downloadAfterSave = false) {
  if (saving || pdfBusy || !model || (downloadAfterSave&&model.workingCapital?.marketPriceRequired)) return;
  setSaving(true);
  const snapshot = structuredClone(project);
  try {
   const out = await request('save',{project:snapshot,...(!copy&&selected?selected:{})});
   if(!out.project?.id||!Number.isInteger(out.project.version))throw Error('Save was not confirmed.');
   let row:SavedProject=out.project;
   if(!row.data){
    const listed=await request('list');
    const confirmed=(listed.projects??[]).find((entry:SavedProject)=>entry.id===row.id&&entry.version===row.version);
    if(!confirmed?.data)throw Error('Save response could not be verified. Refresh projects before generating a report.');
    row=confirmed;
   }
   const canonical=restoreProject(row.data);
   setProject(current=>JSON.stringify(current)===JSON.stringify(snapshot)?canonical:current);
   setSelected({id:row.id,version:row.version});
   remember(row.id);
   setSaved(JSON.stringify(canonical));
   setProjects(previous=>[row,...previous.filter(entry=>entry.id!==row.id)]);
   setNotice('Saved version '+row.version+'.');
   if(downloadAfterSave)await pdf('download',{project:canonical,version:row.version});
  } catch(error) {setNotice(message(error));}
  finally {setSaving(false);}
 }

 async function pdf(action:'download'|'preview'|'print'|'dashboard'|'working'|'capital'|'finance'|'repayment'|'subsidy'|'assistance',confirmed?:{project:Dpr;version:number}) {
  if(pdfBusy||(!confirmed&&(saving||!model)))return;
  const reportProject=structuredClone(confirmed?.project??project);
  const reportModel=calculate(reportProject);
  const reportVersion=confirmed?String(confirmed.version):dirty||!selected?'Draft':String(selected.version);
  if(reportModel.workingCapital?.marketPriceRequired){setNotice('Enter the live-bird sale price before generating the selected DPR.');return;}
  const printWindow = action==='print'?window.open('','_blank'):null;
  if(action==='print'&&!printWindow) { setNotice('Allow pop-ups to open the print dialog.');return; }
  setPdfBusy(true);
  try {
   const date = reportDate();
   const executive=action==='dashboard'||(action==='print'&&tab==='Executive Dashboard');
   if(action==='dashboard'){
    const [{generateDashboard},{reportFilename}]=await Promise.all([import('./printDashboard'),import('./printDpr')]);
    generateDashboard(reportProject,reportModel,date).save('Executive_Dashboard_'+reportFilename(reportProject,date));
    return;
   }
   const report=action==='working'||action==='capital'||action==='finance'||action==='repayment'||action==='subsidy'||action==='assistance'?action:undefined;
   const doc=executive
    ? (await import('./printDashboard')).generateDashboard(reportProject,reportModel,date)
    : await (async()=>{
       const [{generateDpr},crossSection]=await Promise.all([
        import('./printDpr'),fetch('/images/akbs/dpr-cross-section.jpg'),
       ]);
       return generateDpr(reportProject,reportModel,{
        report,date,version:reportVersion,
        crossSection:crossSection.ok?new Uint8Array(await crossSection.arrayBuffer()):undefined,
       });
      })();
   if(action==='download'||report){
    const {reportFilename}=await import('./printDpr');
    const filename=reportFilename(reportProject,date).replace(/\.pdf$/i,'_'+(reportVersion==='Draft'?'draft':'v'+reportVersion)+'.pdf');
    doc.save((report?report+'_':'')+filename);
   }
   else if(action==='print'&&printWindow) {
    doc.autoPrint();
    const url = URL.createObjectURL(doc.output('blob'));
    printWindow.opener = null;
    printWindow.location.replace(url);
    window.setTimeout(()=>URL.revokeObjectURL(url),300000);
   } else {
    setPreview(URL.createObjectURL(doc.output('blob')));
   }
  } catch(error) {printWindow?.close();setNotice(message(error));}
  finally {setPdfBusy(false);}
 }

 const input = (key:keyof Dpr,label:string) => <label key={key}>{label}
  <input type={typeof project[key]==='number'?'number':'text'} step="any" value={String(project[key])}
   onChange={e=>update(key,typeof project[key]==='number'?Number(e.target.value):e.target.value)}/>
 </label>;
 function exportProject() {
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}));
  link.href = url;
  link.download = 'dpr-project.json';
  link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }

 async function importProject(file:File) {
  try {
   if(file.size>65536)throw Error('Project file is too large.');
   const raw = JSON.parse(await file.text());
   if (!raw || Array.isArray(raw) || typeof raw !== 'object' || typeof raw.company !== 'string') throw Error('Invalid project file.');
   const next = restoreProject(raw);
   if(dirty&&!window.confirm('Discard unsaved changes?'))return;
   setProject(next);
   setSaved('');
   setSelected(null);
   setNotice('Imported as a new project.');
  } catch(error) {setNotice(message(error));}
 }

 const projectionsPending=Boolean(model?.workingCapital?.marketPriceRequired);
 const visible = sections.filter(section=>
  (tab==='Financial Projections'&&section.title===financial[statement][1]) ||
  (tab==='Debt & Repayment'&&section.title===(monthly?'Monthly Repayment Annexure':'Loan Repayment')) ||
  (tab==='Business Model'&&!projectionsPending&&section.title==='Business Model') ||
  (tab==='Company & Promoters'&&documents&&['Documents and Annexures','Implementation Timeline','Project Overview'].includes(section.title)));
 const Icon = dprNavigation.find(([name])=>name===tab)![1];
 const matching = projects.filter(row=>row.id===selected?.id||[row.data.company,row.data.bank,row.data.branch]
  .some(value=>value?.toLowerCase().includes(search.trim().toLowerCase())));

 if(loading)return <p role="status">Loading saved DPR project…</p>;
 if(loadError)return <section role="alert"><p>Unable to load saved DPR projects. {loadError}</p>
  <button onClick={()=>setLoadAttempt(attempt=>attempt+1)}>Retry</button></section>;

 return <div className="dpr-studio dpr-approved akbs-paper-surface">
    <header className="dpr-masthead">
     <div><small>DPR STUDIO › {tab.toUpperCase()}</small><h1>{project.company}</h1><p>EC Broiler Farm · {format(project.capacity)} birds · Detailed Project Report &amp; Bank Appraisal</p></div>
     <div className="dpr-head-actions">
      <label className="dpr-header-field">DPR type<select value={project.workingCapital?.model??'contract'} onChange={event=>{
       const type=event.target.value as WorkingInputs['model'];
       if(!project.workingCapital&&!window.confirm('Apply the final AKBS costing template to enable DPR type switching in this legacy draft?'))return;
       setProject(previous=>{
        const next=previous.workingCapital?previous:applyFinalBudget(previous);
        return {...next,workingCapital:{...next.workingCapital!,model:type}};
       });
      }}>
       {Object.entries(businessModels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>
      {project.workingCapital&&(project.workingCapital.model==='independent'||(project.workingCapital.model==='hybrid'&&project.workingCapital.marketShare>0))&&
       <label className="dpr-header-field">Live-bird sale price (INR/kg)<input type="number" min="0" step="any" value={project.workingCapital.marketPrice||''} placeholder="Enter sale price"
        onChange={event=>update('workingCapital',{...project.workingCapital!,marketPrice:Number(event.target.value)})}/></label>}
      {tab==='Farm Infrastructure'&&<label className="dpr-header-field">PDF report<select value={infrastructureReport}
       onChange={event=>setInfrastructureReport(event.target.value as 'download'|'capital')}>
       <option value="download">Complete DPR</option><option value="capital">Capital expenditure</option>
      </select></label>}

      {tab!=='Executive Dashboard'&&<>
      <button disabled={!model||saving||pdfBusy||projectionsPending} onClick={()=>void pdf('preview')}><Eye size={16}/>Preview DPR</button>
      <button disabled={!model||saving||pdfBusy||projectionsPending} onClick={()=>void pdf(tab==='Farm Infrastructure'?infrastructureReport:'download')}><Download size={16}/>Download PDF</button>
      </>}
      <button disabled={!model||saving||pdfBusy||projectionsPending} onClick={()=>void pdf('dashboard')}><Download size={16}/>Executive PDF</button>
      <button disabled={!model||saving||pdfBusy||projectionsPending} onClick={()=>void pdf('print')}><Printer size={16}/>{tab==='Executive Dashboard'?'Print Executive PDF':'Print'}</button>
      <button className="dpr-primary" disabled={!model||saving||pdfBusy} onClick={()=>void save()}><Save size={16}/>{saving?'Saving…':'Save DPR'}</button>
      <button disabled={!model||saving||pdfBusy||projectionsPending} onClick={()=>void save(false,true)}><Download size={16}/>Save &amp; Download DPR</button>
     </div>
    </header>
    <div className="dpr-screen">
    <div className="dpr-screen-title"><Icon size={32}/><div><h2>{headings[tab][0]}</h2><p>{headings[tab][1]}</p></div>
     <span className="dpr-context">{tab==='Farm Infrastructure'?'Conceptual Design · Approval Pending':tab==='Business Model'?'Projected · Integration Agreement Pending':'Project Status: Proposed · Bank Appraisal Pending'}</span>
    </div>
    {(notice||dirty)&&<p className="dpr-status" role="status">{[notice,dirty?'Unsaved changes':''].filter(Boolean).join(' · ')}</p>}
    {error&&<p role="alert">{error}</p>}
    {model?.workingCapital?.marketPriceRequired&&<p className="dpr-status">Enter the live-bird sale price to complete the revenue projection for this DPR type.</p>}
    {tab==='Working Capital Analysis'&&<WorkingCapitalPanel project={project} model={model}
     onChange={value=>update('workingCapital',value)} onDownload={()=>void pdf('working')}
     onApply={()=>{if(window.confirm('Apply the final costing template to this draft? Existing project identity, bank and promoter details will be retained.'))
      setProject(previous=>applyFinalBudget(previous));}}/>}
    {model&&(['Financial Projections','Debt & Repayment','Subsidy'] as const).some(name=>name===tab)&&
     <div className="dpr-switch"><button disabled={saving||pdfBusy||projectionsPending} onClick={()=>void pdf(tab==='Financial Projections'?'finance':tab==='Debt & Repayment'?'repayment':'subsidy')}>Download {tab==='Financial Projections'?'Five-Year Financial Projection':tab==='Debt & Repayment'?'Repayment and DSCR':'Subsidy Assessment'} PDF</button></div>}
    {tab==='Government Subsidy & Credit Guarantee'&&<PoultryAssistancePanel
     key={selected?.id??'draft'} data={project.poultryAssistance??newPoultryAssistance()} model={model}
     onChange={value=>update('poultryAssistance',value)} onDownload={()=>void pdf('assistance')}/>}
    {tab==='Subsidy'&&model&&project.company===poultryCompanyName&&<ReportTable table={poultrySupportTable(model)}/>}
    {tab==='Subsidy'&&<div className="dpr-grid dpr-pair">
     <Panel title="Scheme Details"><div className="dpr-fields">
      <label>Scheme<select value={project.subsidy.scheme} onChange={event=>{
       const scheme=event.target.value as SubsidyInput['scheme'];
       update('subsidy',{...noSubsidy,scheme,rate:subsidySchemes[scheme].rate});
      }}>
       <option value="none">No subsidy</option>
       <option value="capital">State or custom capital subsidy</option>
       {project.subsidy.scheme==='ahidf'&&<option value="ahidf">AHIDF (saved historical record)</option>}
       <option value="interest">Other interest subvention</option>
      </select></label>
      {project.subsidy.scheme!=='none'&&<>
       {!subsidySchemes[project.subsidy.scheme].name&&<label>Scheme name<input value={project.subsidy.name}
        onChange={event=>update('subsidy',{...project.subsidy,name:event.target.value})}/></label>}
       <label>{project.subsidy.scheme==='capital'?'Subsidy rate (%)':'Annual interest subvention rate (%)'}<input type="number" min="0" max="100" step="any" value={project.subsidy.rate}
        onChange={event=>update('subsidy',{...project.subsidy,rate:Number(event.target.value)})}/></label>
       <label>{project.subsidy.scheme==='capital'?'Eligible fixed investment (INR lakh)':'Eligible opening loan balance (INR lakh)'}<input type="number" min="0" step="any" value={project.subsidy.eligibleCost}
        onChange={event=>update('subsidy',{...project.subsidy,eligibleCost:Number(event.target.value)})}/></label>
       <label>Expected subsidy disbursement<input type="date" value={project.subsidy.expectedDate??''}
        onChange={event=>update('subsidy',{...project.subsidy,expectedDate:event.target.value})}/></label>
       <label>Sanction reference<input value={project.subsidy.sanctionReference??''}
        onChange={event=>update('subsidy',{...project.subsidy,sanctionReference:event.target.value})}/></label>
       {project.subsidy.scheme==='capital'&&<label><input type="checkbox" checked={project.subsidy.confirmedUpfront}
        onChange={event=>update('subsidy',{...project.subsidy,confirmedUpfront:event.target.checked})}/> Lender confirmed subsidy as upfront funding</label>}
      </>}
     </div>
     {project.subsidy.scheme==='ahidf'&&<p>Verify current scheme availability, eligible activity and sanctioned terms with the lender.</p>}
     </Panel>
     {model&&<Panel title="DPR Treatment"><Rows rows={[
      ...model.subsidy.rows.map(([label,value]):[string,string]=>[label,typeof value==='number'?money(value):value]),
      ['Revised term loan',money(model.loan)],
     ]}/></Panel>}
    </div>}
    {tab==='Configuration'&&<section className="dpr-library">
     <strong>Saved DPR Projects</strong>
   <div className="dpr-actions">
    <input type="search" aria-label="Search saved projects" placeholder="Search company or bank" value={search} onChange={e=>setSearch(e.target.value)}/>
    <select aria-label="Saved projects" value={selected?.id??''} disabled={saving} onChange={e=>open(e.target.value)}>
     <option value="">Select saved project</option>
     {matching.map(row=><option key={row.id} value={row.id}>{row.data.company} · {row.data.bank||'Bank pending'} · v{row.version} · {row.updated_at?.slice(0,10)}</option>)}
    </select>
    <button disabled={saving} onClick={()=>{
     if(dirty&&!window.confirm('Discard unsaved changes?'))return;
     setProject(newProject());setSaved(JSON.stringify(newProject()));setSelected(null);setNotice('');
    }}>New DPR</button>
    <button disabled={!model||saving} onClick={()=>void save(true)}>Duplicate DPR</button>
    <button disabled={saving} onClick={()=>void reload().catch(error=>setNotice(message(error)))}>Refresh projects</button>
   </div>
    </section>}
    {model&&(!projectionsPending||!['Executive Summary','Executive Dashboard','Financial Projections','Debt & Repayment','Risk & Sensitivity'].includes(tab))&&<Dashboard tab={tab} p={project} m={model}/>}
    {tab==='Financial Projections'&&model&&!projectionsPending&&<>
     <div className="dpr-switch dpr-financial-switch" role="group" aria-label="Financial statements">
      {financial.map(([label],i)=><button key={label} aria-pressed={statement===i} onClick={()=>setStatement(i)}>{label}</button>)}
     </div>
     <FinancialCharts m={model} statement={financial[statement][1]}/>
     {visible.map(section=><div className="dpr-financial-details" key={section.title}>
      <div className="dpr-report-section">
       {(section.title==='Five-Year Profit and Loss'?section.tables?.slice(-1):section.tables)?.map(table=><ReportTable key={table.title} table={table} financial/>)}
      </div>
      <FinancialInsights p={project} m={model} statement={financial[statement][1]} notes={section.paragraphs}/>
     </div>)}
    </>}
    {(tab==='Debt & Repayment'||tab==='Configuration')&&(!project.workingCapital||project.workingCapital.model==='contract')&&<Panel title="AKBS term-loan & GC configuration">
     <p>Planning GC range, seven-year tenure including six months of principal moratorium, 25% of total project cost, inclusive of fully promoter-funded working capital. No bank WC facility.</p>
     <button disabled={saving} onClick={()=>{if(window.confirm('Apply the AKBS financing preset to this draft? Existing cost items, bank and promoter identities are retained. Review and Save DPR.'))setProject(previous=>applyAkbsFinancing(previous));}}>Apply AKBS financing preset</button>
     {project.gcMin!==undefined&&project.gcMax!==undefined&&<div className="dpr-fields">
      {input('gcMin','Minimum gross GC (INR/kg)')}
      {input('gc','Base gross GC (INR/kg)')}
      {input('gcMax','Maximum gross GC (INR/kg)')}
      {input('rate','Annual interest (%)')}
     </div>}
     {model&&<div className="dpr-fields">
      <label>Promoter margin (% of total project cost)<input type="number" min="0" max="100" step=".01" value={project.margin} onChange={e=>update('margin',Math.max(0,Math.min(100,Number(e.target.value))))}/></label>
      <label>Total promoter contribution (INR lakh, includes working cash)<input type="number" min="0" max={model.cost} step=".01" value={Number((project.margin*model.marginBase/100).toFixed(4))}
       onChange={e=>{if(model.marginBase)update('margin',Math.max(0,Math.min(100,Number(e.target.value)*100/model.marginBase)));}}/></label>
      {input('tenure','Term loan tenure (years)')}
      {input('moratorium','Principal moratorium (months)')}
     </div>}
     {model&&model.equity>project.margin*model.marginBase/100+0.00001&&<p role="status">The minimum promoter funding is higher than the selected percentage because existing land and promoter-only opening cash must be funded first.</p>}
     {model&&<Rows rows={[[ 'Fixed farm cost',money(model.capex)],['Total project cost',money(model.cost)],['Effective promoter margin',model.cost?(100*model.equity/model.cost).toFixed(2)+'%':'—'],['Total promoter contribution (inclusive of working cash)',money(model.equity)],['Fixed capital promoter contribution',money(model.equity-model.selfFundedWorking)],['Working cash included in promoter margin',money(model.selfFundedWorking)],['Bank term loan',money(model.loan)],['Bank working capital facility',project.selfFundContractWorkingCash?'₹0 (not requested)':'Apply the preset to exclude WC from bank finance'],['Tenure / principal moratorium',project.tenure+' years / '+project.moratorium+' months']]}/>}
    </Panel>}
    {tab==='Debt & Repayment'&&<div className="dpr-switch" role="group" aria-label="Repayment schedule">
     <button aria-pressed={!monthly} onClick={()=>setMonthly(false)}>Annual Repayment</button>
     <button aria-pressed={monthly} onClick={()=>setMonthly(true)}>Monthly Repayment</button>
    </div>}
    {tab==='Company & Promoters'&&<div className="dpr-switch"><button aria-expanded={documents} onClick={()=>setDocuments(!documents)}>{documents?'Hide':'Show'} appraisal documents and project details</button></div>}
    <Suspense fallback={<p role="status">Loading section…</p>}>
     {tab==='Farm Infrastructure'&&<FarmInfrastructure p={project} m={model}/>}
     {tab==='Business Model'&&model&&(!project.workingCapital||project.workingCapital.model==='contract')&&<BusinessJourney p={project} m={model}/>}
    </Suspense>
    {tab!=='Financial Projections'&&visible.map(section=><div className="dpr-report-section" key={section.title}>
     {section.tables?.map(table=><ReportTable key={table.title} table={table}/>)}
     {section.paragraphs?.map(paragraph=><p key={paragraph}>{paragraph}</p>)}
    </div>)}
    {tab==='Debt & Repayment'&&model&&<div className="dpr-grid dpr-pair">
     <Funding m={model}/>
     <Panel title="Principal vs Interest (Total over Tenure)"><Rows rows={[
      ['Principal',money(model.loan)],['Interest',money(model.monthly.reduce((sum,row)=>sum+row.interest,0))],
      ['Total Debt Service',money(model.monthly.reduce((sum,row)=>sum+row.payment,0))],
     ]}/></Panel>
    </div>}
    {tab==='Configuration'&&<>
     <Panel title="Authorised Signatory — DPR PDF">
      <p>Upload only a signature you are authorised to use. Save settings to retain it with this project. Enable only after the signatory approves the report.</p>
      <div className="dpr-fields">
       <label>Signatory name<input value={project.signature?.name??''} maxLength={100} onChange={e=>update('signature',{designation:'',image:'',enabled:false,...project.signature,name:e.target.value})}/></label>
       <label>Designation<input value={project.signature?.designation??''} maxLength={100} onChange={e=>update('signature',{name:'',image:'',enabled:false,...project.signature,designation:e.target.value})}/></label>
       <label>Upload / replace signature (PNG, JPG, WEBP)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{
        const file=e.currentTarget.files?.[0];e.currentTarget.value='';
        if(!file)return;
        if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){setNotice('Choose a PNG, JPG or WEBP image up to 5 MB.');return;}
        const url=URL.createObjectURL(file);
        try{
         const image=new Image();image.src=url;await image.decode();
         const scale=Math.min(1,600/image.width,240/image.height);
         const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
         const ctx=canvas.getContext('2d');if(!ctx)throw Error('Image processing unavailable.');
         ctx.drawImage(image,0,0,canvas.width,canvas.height);
         const data=canvas.toDataURL('image/png');if(data.length>200000)throw Error('Signature image is too detailed. Use a smaller cropped image.');
         setProject(previous=>({...previous,signature:{name:'',designation:'',...previous.signature,image:data,enabled:false}}));
         setNotice('Signature uploaded. Review and enable before saving.');
        }catch(error){setNotice(message(error));}finally{URL.revokeObjectURL(url);}
       }}/></label>
       <label><input type="checkbox" checked={project.signature?.enabled??false} disabled={!project.signature?.image||!project.signature?.name.trim()} onChange={e=>update('signature',{...project.signature!,enabled:e.target.checked})}/> Signatory has approved inclusion in this DPR</label>
      </div>
      {project.signature?.image&&<div><img src={project.signature.image} alt="Uploaded signature preview" style={{maxWidth:220,maxHeight:80,objectFit:'contain',background:'#fff'}}/><button type="button" onClick={()=>update('signature',{...project.signature!,image:'',enabled:false})}>Remove signature</button></div>}
      <p>Placement: bank covering letter and Enclosures and Declaration section. Disabled or removed signatures leave blank signing lines.</p>
     </Panel>
     <Panel title="Poultry Farm Development & Consultancy">
      <label><input type="checkbox" checked={project.consultancy?.enabled??false} onChange={e=>update('consultancy',{...consultancyDefaults,...project.consultancy,enabled:e.target.checked})}/> Include projected consultancy fees in combined financials</label>
      <p>Uncontracted planning assumptions; verify customer mandates and permitted activities. Poultry-only coverage remains separately disclosed.</p>
      <div className="dpr-fields">
       {([['projects','Client projects per year',0,1000,1],['averageValue','Average client project value (INR lakh)',0,100000,.01],['feePct','Professional fee (%)',0,5,.1],['expensePct','Operating cost (% of fees)',0,100,1],['collectionDays','Collection period (days)',0,365,1],['growthPct','Annual fee revenue growth (%)',0,100,1]] as const).map(([key,label,min,max,step])=><label key={key}>{label}<input type="number" min={min} max={max} step={step} value={project.consultancy?.[key]??consultancyDefaults[key]} onChange={e=>update('consultancy',{...consultancyDefaults,...project.consultancy,[key]:Math.max(min,Math.min(max,Number(e.target.value)))})}/></label>)}
      </div>
      {model&&<Rows rows={[[ 'Poultry revenue',money(model.years[0].farmRevenue)],['Projected consultancy fees',money(model.years[0].consultancyRevenue)],['Consultancy expenses',money(model.years[0].consultancyExpense)],['Combined revenue',money(model.years[0].revenue)],['Combined accounting DSCR',model.aggregate?.toFixed(2)??'—'],['Combined cash coverage',model.aggregateCashCoverage?.toFixed(2)??'—']]}/>}
     </Panel>
     <div className="dpr-grid dpr-pair"><section className="dpr-panel"><h3>Company &amp; Bank Details</h3><div className="dpr-fields">{basicFields.map(([key,label])=>input(key,label))}</div></section>
     <section className="dpr-panel"><h3>Directors / Promoters</h3>
     {project.directors.map((director,i)=><div className="dpr-fields" key={i}>
      {(['name','role','profile','margin'] as const).map(key=><label key={key}>{({name:'Name',role:'Verified role',profile:'Profile',margin:'Contribution (INR lakh)'})[key]}
       <input type={key==='margin'?'number':'text'} step="any" value={director[key]} onChange={e=>update('directors',project.directors.map((d,j)=>i===j?{...d,[key]:key==='margin'?Number(e.target.value):e.target.value}:d))}/>
      </label>)}
      <button onClick={()=>update('directors',project.directors.filter((_,j)=>j!==i))}>Remove promoter</button>
     </div>)}
     <button onClick={()=>update('directors',[...project.directors,{name:'',role:'',profile:'',margin:0}])}>Add promoter</button>
     </section></div>
     {model&&<div className="dpr-grid dpr-pair">
      <Funding m={model}/>
      <section className="dpr-panel"><h3>Margin Adjustment &amp; Live Recalculation</h3><div className="dpr-fields">
       {input('margin','Combined margin (%)')}
       <label>Combined contribution (INR lakh)<input type="number" step="any" value={Number((project.margin*model.marginBase/100).toFixed(4))}
        onChange={e=>{if(model.marginBase)update('margin',Math.max(0,Math.min(100,Number(e.target.value)*100/model.marginBase)));}}/></label>
       <label>Promoter margin slider<input type="range" min="0" max="100" step=".25" value={project.margin} onChange={e=>update('margin',Number(e.target.value))}/></label>
      </div><Rows rows={[[ 'Term loan',money(model.loan)],['Promoter contribution',money(model.equity)],['Aggregate DSCR',model.aggregate?.toFixed(2)??'—']]}/></section>
     </div>}
     <Panel title="Standard Project Template"><Metrics values={[[ 'Birds per batch',format(project.capacity)],['Shed dimension',project.length+' × '+project.width+' ft'],['Production',project.lots+' lots/year'],['GC rate','₹'+project.gc+' / kg'],['Interest rate',project.rate+'%'],['Loan tenure',project.tenure+' years']]}/></Panel>
     <section className="dpr-panel"><div className="dpr-actions">
      <button onClick={exportProject}>Export project</button>
      <label className="dpr-import">Import project<input type="file" accept=".json" onChange={event=>{
       const file=event.currentTarget.files?.[0];
       if(file)void importProject(file);
       event.currentTarget.value='';
      }}/></label>
      <button disabled={saving} onClick={()=>{
       if (!window.confirm('Create an unsaved copy using the standard AKBS technical and financial assumptions?')) return;
       setProject({...newProject(),...Object.fromEntries(basicFields.map(([key])=>[key,project[key]])),directors:structuredClone(project.directors)});
       setSelected(null);setSaved('');setNotice('Standard template applied to a new unsaved copy.');
      }}>Apply standard template to copy</button>
     </div></section>
     <section className="dpr-panel"><button aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)}>Advanced Settings</button>
      {advanced&&<>
       <div className="dpr-fields">{advancedFields.filter(([key])=>!project.workingCapital||(key!=='expenses'&&key!=='working')).map(([key,label])=>input(key,label))}</div>
       <h3>Capital Cost &amp; Depreciation</h3>
       <div className="dpr-table dpr-cost-table" tabIndex={0} aria-label="Capital cost and depreciation">
        <table>
         <thead><tr><th scope="col">Capital item</th><th scope="col">Cost (₹ lakh)</th><th scope="col">Annual WDV (%)</th></tr></thead>
         <tbody>{project.items.map((item,i)=><tr key={i}>
          <td><input aria-label={'Capital item '+(i+1)} value={item.name} onChange={e=>update('items',project.items.map((row,j)=>i===j?{...row,name:e.target.value}:row))}/></td>
          <td><input aria-label={'Cost for '+item.name} type="number" min="0" step="0.01" inputMode="decimal" value={item.cost} onChange={e=>update('items',project.items.map((row,j)=>i===j?{...row,cost:Number(e.target.value)}:row))}/></td>
          <td><input aria-label={'Annual WDV for '+item.name} type="number" min="0.01" max="100" step="0.01" inputMode="decimal" value={Number.isFinite(item.life)?Number((100/item.life).toFixed(2)):''} onChange={e=>update('items',project.items.map((row,j)=>i===j?{...row,life:100/Number(e.target.value)}:row))}/></td>
         </tr>)}</tbody>
         <tfoot>
          <tr><th scope="row">Capital expenditure subtotal</th><td>{money(project.items.reduce((sum,item)=>sum+item.cost,0))}</td><td>—</td></tr>
          <tr><th scope="row">Opening working cash</th><td>{money(model?.openingWorking??project.working)}</td><td>—</td></tr>
          <tr><th scope="row">Total project cost</th><td>{model?money(model.cost):'—'}</td><td>—</td></tr>
         </tfoot>
        </table>
       </div>
      </>}
     </section>
    </>}
    {preview&&<div className="dpr-preview-overlay" role="dialog" aria-modal="true" aria-label="DPR PDF preview">
     <div><button autoFocus onClick={()=>setPreview('')}>Close preview</button><iframe className="dpr-preview" title="DPR PDF preview" src={preview}/></div>
    </div>}
    </div>
 </div>;
}
