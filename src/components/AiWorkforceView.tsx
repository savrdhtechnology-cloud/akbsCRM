import React, { useRef, useState } from 'react';
import { Bot, ClipboardList, RefreshCw, ShieldCheck, Activity, Clock } from 'lucide-react';
import { useCrm } from '../lib/crm';
import { secureRequest } from '../lib/secureRequest';
function GeminiConnection(){
 const [result,setResult]=useState<any>(null);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const check=async(action:'status'|'test')=>{setBusy(true);setError('');setResult(null);try{setResult(await secureRequest('akbs_gemini_connection',{action}));}catch(e){setError(e instanceof Error?e.message:'Connection failed');}finally{setBusy(false);}};
 return <div className="pc-card rounded-2xl border border-current/10 p-5 space-y-3"><h3 className="font-semibold flex items-center gap-2"><Bot className="w-5 h-5 text-cyan-500"/> Gemini AI Connection</h3><p className="text-sm opacity-75">Configure GEMINI_API_KEY and optionally GEMINI_MODEL in the server environment. The key never appears in the CRM or test response.</p><div className="flex flex-wrap gap-2"><button disabled={busy} onClick={()=>void check('status')} className="border rounded-lg px-3 py-2">Check configuration</button><button disabled={busy} onClick={()=>void check('test')} className="bg-cyan-700 text-white rounded-lg px-3 py-2 disabled:opacity-50">{busy?'Checking…':'Test connection'}</button></div>{error&&<p role="alert" className="text-sm text-red-500">{error}</p>}{result&&<div role="status" className="text-sm space-y-1"><p>{result.connected?'Connected successfully':result.configured?'Key configured · not tested':'API key not configured'}</p><p>Model: {result.model}</p>{result.connected&&<><p>Response time: {result.latencyMs} ms</p><p>Test response: {result.response}</p></>}</div>}<p className="text-xs opacity-70">Test uses a fixed sample prompt only. No customer data is sent.</p></div>;
}


export function AiWorkforceView() {
 const crm=useCrm();
 const lock=useRef(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [selected,setSelected]=useState<string[]>([]);
 const [draftId,setDraftId]=useState('');
 const [filter,setFilter]=useState('all');
 const [query,setQuery]=useState('');
 const [events,setEvents]=useState<{time:string;label:string;state:string}[]>([]);
 const log=(label:string,state:string)=>setEvents(old=>[{time:new Date().toISOString(),label,state},...old].slice(0,100));
 const [runningLead,setRunningLead]=useState('');
 const leads=crm.leads.filter(l=>l.source!=='PARTNER_PORTAL'&&!['CONVERTED','LOST'].includes(l.stage));
 const active=crm.workflows.filter(w=>['task','followup'].includes(w.kind)&&!['COMPLETED','CANCELLED','REJECTED'].includes(w.status));
 const pending=new Set(active.map(w=>w.lead_id));
 const phones=new Map<string,number>();
 const emails=new Map<string,number>();
 const phoneKey=(v:string)=>v.replace(/\D/g,'').slice(-10);
 const emailKey=(v:string)=>v.trim().toLowerCase();
 for(const l of crm.leads.filter(l=>l.source!=='PARTNER_PORTAL')) {const p=phoneKey(l.phone||'');const e=emailKey(l.email||'');if(p.length>=10)phones.set(p,(phones.get(p)||0)+1);if(e)emails.set(e,(emails.get(e)||0)+1);}
 const queue=leads.map(l=>{
  const missing=[!l.location&&'Location',!l.capacity&&'Bird capacity',!l.project_cost&&'Budget',!l.phone&&!l.email&&'Contact'].filter(Boolean);
  const duplicate=(phones.get(phoneKey(l.phone||''))||0)>1||(emails.get(emailKey(l.email||''))||0)>1;
  const reason=duplicate?'Review possible duplicate':missing.length?'Confirm '+missing.join(', '):'Confirm project requirements and interest';
  return {l,missing,duplicate,reason};
 });
 const eligible=queue.filter(q=>!q.duplicate&&!pending.has(q.l.id));
 const draft=queue.find(q=>q.l.id===draftId);
 const chosen=eligible.filter(q=>selected.includes(q.l.id));
 const workforce=crm.workflows.filter(w=>w.title.startsWith('Workforce:'));
 const complete=workforce.filter(w=>w.status==='COMPLETED');
 const overdue=active.filter(w=>w.due_at&&new Date(w.due_at).getTime()<Date.now());
 const visible=queue.filter(q=>(filter==='all'||(filter==='ready'&&!q.duplicate&&!pending.has(q.l.id))||(filter==='duplicate'&&q.duplicate)||(filter==='pending'&&pending.has(q.l.id)))&&[q.l.name,q.l.reference,q.reason].join(' ').toLowerCase().includes(query.toLowerCase()));
 const persisted=workforce.slice().sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))).slice(0,30);
 const percent=workforce.length?Math.round(complete.length/workforce.length*100):0;
 async function createTasks(){
  if(lock.current||crm.user.role!=='ADMIN'||!chosen.length)return;
  if(!window.confirm('Create '+chosen.length+' internal follow-up tasks? No customer message will be sent.'))return;
  lock.current=true;setBusy(true);setMessage('');log('Approved batch: '+chosen.length+' follow-up tasks','Running');
  let done=0;const failed:string[]=[];
  try{
   for(const q of chosen){
    setRunningLead(q.l.name);log('Creating task · '+q.l.name,'Running');
    try{await crm.command('workflow_create',{lead_id:q.l.id,kind:'task',title:'Workforce: lead follow-up',status:'OPEN',notes:q.reason,due_at:new Date(Date.now()+86400000).toISOString()});done++;log('Task created · '+q.l.name,'Completed');}
    catch{failed.push(q.l.reference||q.l.id);log('Task failed · '+q.l.name,'Failed');}
   }
   setSelected([]);setMessage(done+' task(s) created.'+(failed.length?' Failed: '+failed.join(', '):''));
  }finally{lock.current=false;setBusy(false);setRunningLead('');}
 }
 if(crm.user.role!=='ADMIN')return null;
 return <section className="p-4 lg:p-6 space-y-4">
  <div className="pc-card rounded-2xl border border-cyan-500/25 p-5 lg:p-7 overflow-hidden relative">
   <div className="absolute inset-0 pointer-events-none bg-gradient-to-br from-cyan-500/10 via-transparent to-emerald-500/5"/>
   <div className="relative flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-4"><div className="rounded-2xl bg-cyan-500/10 p-3"><Bot className="w-10 h-10 text-cyan-500"/></div><div><p className="text-xs tracking-widest uppercase text-cyan-500 font-semibold">AKBS Intelligence</p><h2 className="text-2xl font-bold">AI Workforce Command Center</h2><p className="text-sm opacity-70">Supervised execution · Real CRM data</p></div></div><span className="rounded-full border border-current/15 px-3 py-2 text-xs flex items-center gap-2"><span className={'w-2 h-2 rounded-full '+(busy?'bg-cyan-500 animate-pulse':'bg-slate-400')}/>{busy?'Executing approved tasks':'Awaiting instructions'}</span></div>
   <div className="relative grid grid-cols-2 xl:grid-cols-6 gap-3 mt-6">{[['Open leads',leads.length],['Ready to work',eligible.length],['Duplicates',queue.filter(q=>q.duplicate).length],['Active work',active.length],['Overdue',overdue.length],['Workforce completed',complete.length]].map(([label,value])=><div key={label} className="rounded-xl border border-current/10 bg-current/[0.02] p-4"><p className="text-xs opacity-70">{label}</p><strong className="text-3xl tabular-nums">{value}</strong></div>)}</div>
   <p className="relative mt-4 text-xs opacity-75 flex gap-2"><ShieldCheck className="w-4 h-4 shrink-0"/> Internal tasks require approval. No automatic customer outreach or financial commitments.</p>
  </div>
  <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
   <div className="pc-card rounded-2xl border border-current/10 p-5 xl:col-span-2 space-y-4">
    <div className="flex items-center justify-between"><h3 className="font-semibold flex gap-2 items-center"><Activity className="w-5 h-5 text-cyan-500"/> Work execution monitor</h3><span className="text-xs opacity-70">Current session</span></div>
    {busy&&<div role="status" className="rounded-xl border border-cyan-500/30 p-3"><p className="text-sm font-semibold">Working on: {runningLead||'Preparing batch'}</p><div className="mt-2 h-1 rounded bg-cyan-500/10 overflow-hidden"><div className="h-full w-1/2 bg-cyan-500 motion-safe:animate-pulse"/></div></div>}
    <div className="max-h-64 overflow-y-auto space-y-2" aria-live="polite">{events.length?events.map((e,i)=><div key={e.time+'-'+i} className="flex items-start gap-3 border-b border-current/10 pb-2"><span className={'mt-1 w-2 h-2 rounded-full shrink-0 '+(e.state==='Failed'?'bg-red-500':e.state==='Completed'?'bg-emerald-500':'bg-cyan-500')}/><div className="flex-1 min-w-0"><p className="text-sm break-words">{e.label}</p><p className="text-xs opacity-65">{new Date(e.time).toLocaleTimeString('en-IN')} · {e.state}</p></div></div>):<p className="text-sm opacity-70 py-6">No actions in this session. Approve work from the lead queue to begin.</p>}</div>
   </div>
   <div className="pc-card rounded-2xl border border-current/10 p-5 space-y-3"><h3 className="font-semibold">Workforce completion</h3><div className="text-4xl font-bold tabular-nums">{percent}%</div><div className="h-2 rounded-full bg-current/10 overflow-hidden"><div className="h-full bg-emerald-500 transition-all duration-500" style={{width:percent+'%'}}/></div><p className="text-xs opacity-70">{complete.length} completed of {workforce.length} saved workforce tasks</p><p className="text-xs opacity-70">This measures task completion, not customer conversion.</p></div>
  </div>
  <div className="pc-card rounded-2xl border border-current/10 p-5 space-y-3"><h3 className="font-semibold">CRM workload overview</h3><div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">{[['Leads',leads.length],['Customers',crm.records.filter(r=>r.kind==='customer').length],['Proposals',crm.workflows.filter(w=>w.kind==='proposal').length],['Financing',crm.workflows.filter(w=>w.kind==='financing').length],['Site visits',crm.workflows.filter(w=>w.kind==='visit').length],['Staff',crm.users.filter(u=>u.active).length]].map(([name,n])=><div key={name} className="border border-current/10 rounded-xl p-3"><p className="text-xs opacity-70">{name}</p><p className="font-bold text-xl">{n}</p></div>)}</div><p className="text-xs opacity-65">Read-only overview of the available CRM snapshot; these departments are not autonomous agents yet.</p></div>
  <div className="pc-card rounded-2xl border border-current/10 p-4 space-y-3">
   <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold flex items-center gap-2"><ClipboardList className="w-5 h-5"/> Lead work queue</h3><button className="rounded-lg border px-3 py-2" disabled={busy} onClick={()=>void crm.refresh().catch(e=>setMessage(String(e)))}><RefreshCw className="w-4 h-4 inline mr-2"/>Refresh</button></div>
   <div className="flex flex-wrap gap-2"><button disabled={busy} className="border rounded-lg px-3 py-2" onClick={()=>setSelected(eligible.map(q=>q.l.id))}>Select eligible</button><button disabled={busy||!chosen.length} className="bg-cyan-700 text-white rounded-lg px-3 py-2 disabled:opacity-50" onClick={()=>void createTasks()}>{busy?'Creating…':'Approve '+chosen.length+' tasks'}</button></div>
   {message&&<p role="status" className="text-sm">{message}</p>}
   <div className="flex flex-wrap items-center gap-2"><input aria-label="Search work queue" placeholder="Search lead or reference" className="border rounded-lg px-3 py-2 bg-transparent flex-1 min-w-0" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filter work queue" className="border rounded-lg px-3 py-2 bg-transparent" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All leads</option><option value="ready">Ready</option><option value="pending">Existing work</option><option value="duplicate">Duplicate review</option></select></div>
   {visible.map(q=><div key={q.l.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-current/10 p-3"><input aria-label={'Select '+q.l.name} type="checkbox" disabled={busy||q.duplicate||pending.has(q.l.id)} checked={chosen.some(c=>c.l.id===q.l.id)} onChange={e=>setSelected(prev=>e.target.checked?[...prev,q.l.id]:prev.filter(id=>id!==q.l.id))}/><div className="flex-1 min-w-[180px]"><p className="font-semibold">{q.l.name}</p><p className="text-xs opacity-70">{q.l.reference} · {q.reason}</p><p className="text-xs opacity-70">{pending.has(q.l.id)?'Existing open task':q.duplicate?'Manual duplicate review':'Ready for review'}</p></div><button className="border rounded-lg px-3 py-2 text-sm" onClick={()=>{setDraftId(q.l.id);log('Draft prepared · '+q.l.name,'Draft only');}}>Draft message</button></div>)}
   {!visible.length&&<p>No leads match this view.</p>}
  </div>
  {draft&&<div className="pc-card rounded-2xl border border-current/10 p-4 space-y-2"><h3 className="font-semibold">Communication draft · {draft.l.name}</h3><textarea readOnly className="w-full min-h-32 rounded-lg border border-current/20 bg-transparent p-3" value={'Hello '+draft.l.name+', thank you for your interest in AKBS Poultry Farming. Could you please confirm your project location, planned bird capacity, land availability and estimated budget? Our team can then discuss suitable next steps. Regards, AKBS Poultry Farming'}/><p className="text-xs opacity-70">Review and edit before sending through an authorized communication channel. No message has been sent.</p><button className="border rounded-lg px-3 py-2" onClick={()=>setDraftId('')}>Close draft</button></div>}
  <div className="pc-card rounded-2xl border border-current/10 p-5 space-y-3"><h3 className="font-semibold flex items-center gap-2"><Clock className="w-5 h-5"/> Saved workforce history</h3><p className="text-xs opacity-70">Actual CRM task records, including completed work. Session-only events above are not a persistent audit log.</p>{persisted.map(w=><div key={w.id} className="flex flex-wrap justify-between gap-2 border-b border-current/10 py-2"><div><p className="text-sm font-medium">{crm.leads.find(l=>l.id===w.lead_id)?.name||'Linked lead'} · {w.title}</p><p className="text-xs opacity-70">{w.notes} · {w.due_at?new Date(w.due_at).toLocaleString('en-IN'):'No due date'}</p></div><span className="text-xs rounded-full border px-2 py-1">{w.status}</span></div>)}{!persisted.length&&<p className="text-sm opacity-70">No saved workforce tasks yet.</p>}</div>
  <GeminiConnection/>
 </section>;
}
