import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { secureRequest } from '../../lib/secureRequest';
import { calculate, defaults, restoreProject, type Dpr } from './model';
import { reportSections, type Table } from './report';
import './studio.css';

const ExecutiveSummary = lazy(()=>import('./ExecutiveSummary').then(m=>({default:m.ExecutiveSummary})));
const SectionVisuals = lazy(()=>import('./ExecutiveSummary').then(m=>({default:m.SectionVisuals})));
const FarmVisuals = lazy(()=>import('./FarmVisuals').then(m=>({default:m.FarmVisuals})));
const BusinessJourney = lazy(()=>import('./FarmVisuals').then(m=>({default:m.BusinessJourney})));

const navigation = [
 'Executive Summary','Company Profile','Directors and Promoters','Business Model','Farm Infrastructure',
 'Machinery and Equipment','Project Cost','Means of Finance','Financial Projections','Working Capital',
 'Loan Repayment','DSCR and Financial Ratios','Risk and Sensitivity','Implementation Timeline',
 'Documents and Annexures','DPR Configuration','Print Preview',
] as const;

type Tab = typeof navigation[number];
type SavedProject = {id:string; version:number; data:Dpr; updated_at:string};
const request = (action:string,data:Record<string,unknown>={}) =>
 secureRequest('akbs_dpr_workspace',{p_action:action,p_data:data});
const logo = '/akbs-quotation-logo.jpg';
const format = (value:number) => value.toLocaleString('en-IN',{maximumFractionDigits:2});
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

function ReportTable({table}:{table:Table}) {
 return <section className="dpr-panel"><h3>{table.title}</h3><div className="dpr-table" tabIndex={0} aria-label={table.title}>
  <table><thead><tr>{table.headers.map(header=><th scope="col" key={header}>{header}</th>)}</tr></thead>
   <tbody>{table.rows.map((row,i)=><tr key={i}>{row.map((cell,j)=>
    <td key={j}>{typeof cell==='number'?format(cell):cell||'—'}</td>)}</tr>)}</tbody></table>
 </div></section>;
}

export function DprStudio({onDirtyChange}:{onDirtyChange:(dirty:boolean)=>void}) {
 const [project,setProject] = useState(()=>structuredClone(defaults));
 const [saved,setSaved] = useState(()=>JSON.stringify(defaults));
 const [projects,setProjects] = useState<SavedProject[]>([]);
 const [selected,setSelected] = useState<Pick<SavedProject,'id'|'version'>|null>(null);
 const [tab,setTab] = useState<Tab>('Executive Summary');
 const [search,setSearch] = useState('');
 const [notice,setNotice] = useState('');
 const [saving,setSaving] = useState(false);
 const [pdfBusy,setPdfBusy] = useState(false);
 const [preview,setPreview] = useState('');
 const [advanced,setAdvanced] = useState(false);
 const dirty = JSON.stringify(project)!==saved;
 const {model,error} = useMemo(()=>{
  try { return {model:calculate(project),error:''}; }
  catch (error) { return {model:null,error:message(error)}; }
 },[project]);
 const sections = useMemo(()=>model?reportSections(project,model):[],[project,model]);
 const reload = async()=>{const out=await request('list');setProjects(out.projects??[]);};
 useEffect(()=>{void reload().catch(error=>setNotice(message(error)));},[]);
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

 function open(id:string) {
  const row = projects.find(entry=>entry.id===id);
  if (!row || (dirty&&!window.confirm('Discard unsaved changes?'))) return;
  try {
   const next = restoreProject(row.data);
   setProject(next);
   setSaved(JSON.stringify(next));
   setSelected({id:row.id,version:row.version});
   setNotice('Opened version '+row.version+'.');
  } catch(error) {setNotice(message(error));}
 }

 async function save(copy = false) {
  if (saving || !model) return;
  setSaving(true);
  const snapshot = structuredClone(project);
  try {
   const out = await request('save',{project:snapshot,...(!copy&&selected?selected:{})});
   if(!out.project?.id)throw Error('Save was not confirmed.');
   setSelected({id:out.project.id,version:out.project.version});
   setSaved(JSON.stringify(snapshot));
   setNotice('Saved version '+out.project.version+'.');
   await reload().catch(()=>setNotice('Saved successfully. The project list could not refresh.'));
  } catch(error) {setNotice(message(error));}
  finally {setSaving(false);}
 }

 function go(next:Tab) {
  setTab(next);
  document.querySelector('.pc-main')?.scrollTo({top:0});
 }

 async function pdf(action:'download'|'preview'|'print') {
  if(!model || pdfBusy) return;
  const printWindow = action==='print'?window.open('','_blank'):null;
  if(action==='print'&&!printWindow) { setNotice('Allow pop-ups to open the print dialog.');return; }
  setPdfBusy(true);
  try {
   const [{generateDpr,reportFilename},response] = await Promise.all([import('./printDpr'),fetch(logo)]);
   if(!response.ok)throw Error('The AKBS logo could not load.');
   const date = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   const doc = generateDpr(project,model,{logo:new Uint8Array(await response.arrayBuffer()),date,version:dirty||!selected?'Draft':String(selected.version)});
   if(action==='download') doc.save(reportFilename(project,date));
   else if(action==='print'&&printWindow) {
    doc.autoPrint();
    const url = URL.createObjectURL(doc.output('blob'));
    printWindow.opener = null;
    printWindow.location.replace(url);
    window.setTimeout(()=>URL.revokeObjectURL(url),300000);
   } else {
    go('Print Preview');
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

 const financial = ['Five-Year Profit and Loss','Five-Year Balance Sheet','Five-Year Cash Flow'];
 const visible = sections.filter(section=>section.title===tab ||
  (tab==='Financial Projections'&&financial.includes(section.title)) ||
  (tab==='Loan Repayment'&&section.title==='Monthly Repayment Annexure') ||
  (tab==='Business Model'&&section.title==='IB Integration and Production Lifecycle') ||
  (tab==='Company Profile'&&section.title==='Project Overview'));
 const matching = projects.filter(row=>row.id===selected?.id||[row.data.company,row.data.bank,row.data.branch]
  .some(value=>value?.toLowerCase().includes(search.trim().toLowerCase())));

 return <div className="dpr-studio">
  <div className="dx-workspace">
   <aside className="dpr-rail">
    <img src={logo} alt="AKBS Poultry Farming"/>
    <nav className="dpr-tabs" aria-label="DPR sections">{navigation.map(item=><button key={item} aria-pressed={item===tab} onClick={()=>go(item)}>{item}</button>)}</nav>
   </aside>
   <div className="dx-content">
    <header className="dpr-banner">
     <div><small>Credit proposal · Detailed Project Report</small><h1>{project.company}</h1><p>Fully automatic EC broiler farm · {project.capacity.toLocaleString('en-IN')} birds per batch</p></div>
     <div className="dx-bank"><strong>{project.bank||'Bank pending'}</strong><span>{project.branch||'Branch pending'}{model?' · ₹'+format(model.loan)+' lakh term loan':''}</span></div>
    </header>
    <div className="dpr-section-top"><h2 className="dx-title">{tab}</h2><span>{project.location}</span></div>
    <div className="dpr-toolbar">
     <div className="dpr-actions">
      <button onClick={()=>go('DPR Configuration')}>Edit DPR settings</button>
      <button disabled={!model||saving} onClick={()=>void save()}>{saving?'Saving…':'Save DPR'}</button>
      <button disabled={!model||pdfBusy} onClick={()=>void pdf('preview')}>Preview DPR</button>
      <button className="dpr-primary" disabled={!model||pdfBusy} onClick={()=>void pdf('download')}>Download DPR PDF</button>
      <button disabled={!model||pdfBusy} onClick={()=>void pdf('print')}>Print DPR</button>
     </div>
     <details className="dpr-library">
      <summary>Saved DPR projects</summary>
   <div className="dpr-actions">
    <input type="search" aria-label="Search saved projects" placeholder="Search company or bank" value={search} onChange={e=>setSearch(e.target.value)}/>
    <select aria-label="Saved projects" value={selected?.id??''} disabled={saving} onChange={e=>open(e.target.value)}>
     <option value="">Select saved project</option>
     {matching.map(row=><option key={row.id} value={row.id}>{row.data.company} · {row.data.bank||'Bank pending'} · v{row.version} · {row.updated_at?.slice(0,10)}</option>)}
    </select>
    <button disabled={saving} onClick={()=>{
     if(dirty&&!window.confirm('Discard unsaved changes?'))return;
     setProject(structuredClone(defaults));setSaved(JSON.stringify(defaults));setSelected(null);setNotice('');
    }}>New DPR</button>
    <button disabled={!model||saving} onClick={()=>void save(true)}>Duplicate DPR</button>
    <button disabled={saving} onClick={()=>void reload().catch(error=>setNotice(message(error)))}>Refresh projects</button>
   </div>
   <p>{[notice,dirty?'Unsaved changes':selected?'Saved':'New project'].filter(Boolean).join(' · ')}</p>
     </details>
    </div>
    <p className="dpr-status" role="status">{[notice,dirty?'Unsaved changes':selected?'Saved':''].filter(Boolean).join(' · ')}</p>
    {error&&<p role="alert">{error}</p>}
    <Suspense fallback={<p role="status">Loading section…</p>}>
     {tab==='Executive Summary'&&model&&<ExecutiveSummary p={project} m={model}/>}
     {model&&<SectionVisuals section={tab} p={project} m={model}/>}
     {tab==='Farm Infrastructure'&&<FarmVisuals p={project}/>}
     {tab==='Business Model'&&model&&<BusinessJourney p={project} m={model}/>}
    </Suspense>
    {visible.filter(section=>section.title!=='Executive Summary').map(section=><div className="dpr-report-section" key={section.title}>
     {section.paragraphs?.map(paragraph=><p key={paragraph}>{paragraph}</p>)}
     {section.tables?.map(table=><ReportTable key={table.title} table={table}/>)}
    </div>)}
    {tab==='DPR Configuration'&&<>
     <section className="dpr-panel"><h3>Company, bank and preparer</h3><div className="dpr-fields">{basicFields.map(([key,label])=>input(key,label))}</div></section>
     <section className="dpr-panel"><h3>Promoter funding</h3><div className="dpr-fields">
      {input('margin','Combined margin (%)')}
      <label>Combined contribution (INR lakh)<input type="number" step="any" value={model?Number(model.equity.toFixed(4)):''}
       onChange={e=>{if(model?.cost)update('margin',Number(e.target.value)*100/model.cost);}}/></label>
     </div>
     {project.directors.map((director,i)=><div className="dpr-fields" key={i}>
      {(['name','role','profile','margin'] as const).map(key=><label key={key}>{({name:'Name',role:'Verified role',profile:'Profile',margin:'Contribution (INR lakh)'})[key]}
       <input type={key==='margin'?'number':'text'} step="any" value={director[key]} onChange={e=>update('directors',project.directors.map((d,j)=>i===j?{...d,[key]:key==='margin'?Number(e.target.value):e.target.value}:d))}/>
      </label>)}
      <button onClick={()=>update('directors',project.directors.filter((_,j)=>j!==i))}>Remove promoter</button>
     </div>)}
     <button onClick={()=>update('directors',[...project.directors,{name:'',role:'',profile:'',margin:0}])}>Add promoter</button>
     </section>
     <section className="dpr-panel"><div className="dpr-actions">
      <button onClick={exportProject}>Export project</button>
      <label className="dpr-import">Import project<input type="file" accept=".json" onChange={event=>{
       const file=event.currentTarget.files?.[0];
       if(file)void importProject(file);
       event.currentTarget.value='';
      }}/></label>
      <button disabled={saving} onClick={()=>{
       if (!window.confirm('Create an unsaved copy using the standard AKBS technical and financial assumptions?')) return;
       setProject({...structuredClone(defaults),...Object.fromEntries(basicFields.map(([key])=>[key,project[key]])),directors:structuredClone(project.directors),margin:project.margin});
       setSelected(null);setSaved('');setNotice('Standard template applied to a new unsaved copy.');
      }}>Apply standard template to copy</button>
     </div></section>
     <section className="dpr-panel"><button aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)}>Advanced Settings</button>
      {advanced&&<>
       <div className="dpr-fields">{advancedFields.map(([key,label])=>input(key,label))}</div>
       <h3>Capital cost and depreciation</h3>
       {project.items.map((item,i)=><div key={i} className="dpr-fields">
        <label>Item<input value={item.name} onChange={e=>update('items',project.items.map((a,j)=>i===j?{...a,name:e.target.value}:a))}/></label>
        <label>Cost (INR lakh)<input type="number" step="any" value={item.cost} onChange={e=>update('items',project.items.map((a,j)=>i===j?{...a,cost:Number(e.target.value)}:a))}/></label>
        <label>Annual WDV (%)<input type="number" step="any" value={Number((100/item.life).toFixed(4))} onChange={e=>update('items',project.items.map((a,j)=>i===j?{...a,life:100/Number(e.target.value)}:a))}/></label>
       </div>)}
      </>}
     </section>
    </>}
    {tab==='Print Preview'&&(preview?<iframe className="dpr-preview" title="DPR PDF preview" src={preview}/>:<button disabled={!model||pdfBusy} onClick={()=>void pdf('preview')}>Generate PDF preview</button>)}
   </div>
  </div>
 </div>;
}
