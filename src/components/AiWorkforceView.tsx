import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bot, ClipboardList, RefreshCw, ShieldCheck, Activity, Clock } from 'lucide-react';
import { useCrm } from '../lib/crm';
import { secureRequest } from '../lib/secureRequest';
function GeminiConnection(){
 const [result,setResult]=useState<any>(null);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [models,setModels]=useState<string[]>([]);
 const [model,setModel]=useState('');
 const check=async(action:'status'|'test'|'models')=>{setBusy(true);setError('');setResult(null);try{const out=await secureRequest('akbs_gemini_connection',{action,...(action==='test'&&model?{model}:{})});if(Array.isArray(out.models)){setModels(out.models);setModel(old=>out.models.includes(old)?old:out.models.includes(out.model)?out.model:out.models[0]||'');}setResult(out);}catch(e){setError(e instanceof Error?e.message:'Connection failed');}finally{setBusy(false);}};
 return <div className="pc-card rounded-2xl border border-current/10 p-5 space-y-3"><h3 className="font-semibold flex items-center gap-2"><Bot className="w-5 h-5 text-cyan-500"/> Gemini AI Connection</h3><p className="text-sm opacity-75">In the AKBS Vercel project, open Settings → Environment Variables and add GEMINI_API_KEY (server only), then redeploy. Set GEMINI_MODEL to an available Gemini model if required. The key never appears in the CRM or test response.</p><div className="flex flex-wrap gap-2"><button disabled={busy} onClick={()=>void check('models')} className="border rounded-lg px-3 py-2">Load available models</button>{models.length>0&&<select aria-label="Gemini test model" disabled={busy} className="border rounded-lg px-3 py-2 bg-transparent max-w-full" value={model} onChange={e=>setModel(e.target.value)}>{models.map(m=><option key={m} value={m}>{m}</option>)}</select>}<button disabled={busy} onClick={()=>void check('status')} className="border rounded-lg px-3 py-2">Check configuration</button><button disabled={busy} onClick={()=>void check('test')} className="bg-cyan-700 text-white rounded-lg px-3 py-2 disabled:opacity-50">{busy?'Checking…':'Test connection'}</button></div>{error&&<p role="alert" className="text-sm text-red-500">{error}</p>}{result&&<div role="status" className="text-sm space-y-1"><p>{result.connected?'Connected successfully':result.configured?'Key configured · not tested':'API key not configured'}</p><p>Model: {result.model}</p>{result.connected&&<><p>Response time: {result.latencyMs} ms</p><p>Test response: {result.response}</p><p>{result.fallback?'Fallback model used':'Requested model connected'} · {result.attempts?.length||1} generation attempt(s)</p>{result.attempts?.map((a:any,i:number)=><p key={i} className="text-xs opacity-70">{a.model} · HTTP {a.status}</p>)}</>}</div>}<p className="text-xs opacity-70">Test uses a fixed sample prompt only. If generation fails, the test tries other available Flash models. Model selection applies to this test, not permanent server configuration. No customer data is sent.</p></div>;
}


function Orchestration({mode,status,standby,current,counts,drafts,created,failed,onInspect}:{onInspect:(kind:'source'|'agent',index:number)=>void;standby:boolean;mode:'review'|'task'|null;status:string;current:string;counts:number[];drafts:number;created:number;failed:number}){
 const busy=mode!==null;
 const activeAgent=mode==='review'?0:mode==='task'?1:-1;
 const sources=['CRM leads','Customer records','Tasks & follow-ups','DPR & proposals','Loan & financing','Site visits'];
 const agents=[['Lead intelligence',mode==='review'?'Reviewing with Gemini':'Gemini sales review'],['Task manager',mode==='task'?'Executing':created+' created'],['Communication',drafts+' saved drafts'],['Project specialist','Read-only overview'],['Finance specialist','Read-only overview'],['Operations specialist','Read-only overview']];
 return <div className="pc-card rounded-2xl border border-cyan-500/20 p-4 lg:p-5 space-y-4">
 <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold text-lg">AI Agent Orchestration</h3><p className="text-xs opacity-70">CRM sources → Master AI workspace → specialist workflows</p></div><span className="text-xs border rounded-full px-3 py-1">{status}</span></div>
 <div className="relative grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(180px,0.85fr)_minmax(0,1fr)] gap-4 items-center">
 <svg aria-hidden="true" className="hidden lg:block absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 900 360" preserveAspectRatio="none">
 {sources.map((_,i)=><path key={'in'+i} d={'M285 '+(30+i*60)+' C350 '+(30+i*60)+' 350 180 410 180'} fill="none" stroke="currentColor" opacity=".16" strokeWidth="1.3" strokeDasharray="4 6"/>)}
 {agents.map((_,i)=><path key={'out'+i} d={'M490 180 C550 180 550 '+(30+i*60)+' 615 '+(30+i*60)} fill="none" stroke="currentColor" opacity=".16" strokeWidth="1.3" strokeDasharray="4 6"/>)}
 {busy&&<g className="motion-reduce:hidden" fill="none" stroke="#22d3ee" strokeWidth="2" strokeDasharray="6 12"><path d="M285 30 C350 30 350 180 410 180"><animate attributeName="stroke-dashoffset" from="36" to="0" dur="1s" repeatCount="indefinite"/></path>{mode==='task'&&<path d="M285 150 C350 150 350 180 410 180"><animate attributeName="stroke-dashoffset" from="36" to="0" dur="1s" repeatCount="indefinite"/></path>}<path d={mode==='review'?'M490 180 C550 180 550 30 615 30':'M490 180 C550 180 550 90 615 90'}><animate attributeName="stroke-dashoffset" from="36" to="0" dur="1s" repeatCount="indefinite"/></path></g>}
 </svg>
 <div className="relative space-y-2"><p className="text-xs font-semibold uppercase tracking-widest opacity-65">Data sources</p>{sources.map((name,i)=><button type="button" onClick={()=>onInspect("source",i)} key={name} className="w-full text-left hover:border-cyan-500 flex items-center justify-between gap-2 rounded-xl border border-current/10 p-3 bg-current/[0.025]"><span className="text-sm font-medium">{name}</span><span className="text-xs tabular-nums text-cyan-500">{counts[i]} records</span></button>)}</div>
 <div className="relative flex flex-col items-center justify-center py-8 text-center"><div className="relative w-40 h-40 rounded-full grid place-items-center"><div className={'absolute inset-0 rounded-full border border-dashed border-cyan-500/40 '+(busy?'motion-safe:animate-spin':'')} style={{animationDuration:'14s'}}/><div className={'absolute inset-3 rounded-full border border-cyan-500/30 '+(busy?'motion-safe:animate-pulse':'')}/><div className="absolute inset-6 rounded-full bg-cyan-500/10 border border-cyan-500/60"/><div className="relative flex flex-col items-center gap-1"><Bot className="w-8 h-8 text-cyan-500"/><strong className="text-sm tracking-widest">AKBS AI</strong><span className="text-xs opacity-75">Master workspace</span><span className="text-xs text-cyan-500">{busy?'Active':standby?'Standby':'Ready'}</span></div></div><p className="mt-3 text-xs max-w-48 break-words">{current}</p></div>
 <div className="relative space-y-2"><p className="text-xs font-semibold uppercase tracking-widest opacity-65">Specialist workflows</p>{agents.map(([name,state],i)=><button type="button" onClick={()=>onInspect('agent',i)} key={name} className={'w-full text-left hover:border-cyan-500 flex items-center gap-2 rounded-xl border p-3 '+(i===activeAgent?'border-cyan-500/60 bg-cyan-500/10':'border-current/10 bg-current/[0.025]')}><span className="text-xs opacity-50">{String(i+1).padStart(2,'0')}</span><span className="text-sm flex-1 font-medium">{name}</span><span className={'text-xs text-right '+(i===activeAgent?'text-cyan-500':'opacity-70')}>{state}</span></button>)}</div></div>
 <div className="grid grid-cols-2 md:grid-cols-4 gap-2 border-t border-current/10 pt-3">{[['Data available',true],['Review queue',true],['Execution',busy],['Saved tasks',created>0]].map(([name,on])=><div key={String(name)} className="flex items-center gap-2 text-xs rounded-lg border border-current/10 p-2"><span className={'w-2 h-2 rounded-full '+(on?'bg-emerald-500':'bg-current/20')}/>{name}</div>)}</div>
 {failed>0&&<p className="text-xs text-red-500">{failed} failed task attempts in this session.</p>}
 <p className="text-xs opacity-65">The highlighted paths show the workflow currently processing.</p></div>;
}

export function AiWorkforceView() {
 const crm=useCrm();
 const lock=useRef(false);
 const [busy,setBusy]=useState(false);
 const [inspection,setInspection]=useState<{kind:'source'|'agent';index:number}|null>(null);
 const [question,setQuestion]=useState('');
 const [answer,setAnswer]=useState('');
 const [asking,setAsking]=useState(false);
 const [message,setMessage]=useState('');
 const [selected,setSelected]=useState<string[]>([]);
 const [draftId,setDraftId]=useState('');
 const [tab,setTab]=useState<'overview'|'queue'|'activity'|'settings'|'communication'>('overview');
 const [draftText,setDraftText]=useState('');
 const [contactFilter,setContactFilter]=useState('');
 const [contactId,setContactId]=useState('');
 const [copyNotice,setCopyNotice]=useState('');
 const [filter,setFilter]=useState('all');
 const [query,setQuery]=useState('');
 const [events,setEvents]=useState<{time:string;label:string;state:string}[]>([]);
 const log=(label:string,state:string)=>setEvents(old=>[{time:new Date().toISOString(),label,state},...old].slice(0,100));
 const [runningLead,setRunningLead]=useState('');
 const [reviewing,setReviewing]=useState(false);
 const [modeSaving,setModeSaving]=useState(false);
 const [modeNotice,setModeNotice]=useState('');
 const [reviewStatus,setReviewStatus]=useState<{enabled?:boolean;running:number;queued:number;completed:number;lastCompletedAt:string|null}|null>(null);
 const refreshRef=useRef(crm.refresh);
 refreshRef.current=crm.refresh;
 useEffect(()=>{
  if(crm.user.role!=='ADMIN')return;
  let stopped=false;
  let timer:ReturnType<typeof setTimeout>;
  let lastCompleted:string|null|undefined;
  async function poll(){
   try{
    if(document.visibilityState==='visible'){
     const response=await secureRequest('akbs_gemini_connection',{action:'sales-review-status'});
     if(!stopped){
      const next=response.status;
      setReviewStatus(next);
      if(next?.lastCompletedAt&&lastCompleted!==next.lastCompletedAt&&lastCompleted!==undefined)void refreshRef.current().catch(()=>{});
      if(next)lastCompleted=next.lastCompletedAt;
     }
    }
   }catch(error){if(!stopped){setReviewStatus(null);setModeNotice(error instanceof Error?error.message:'Worker status unavailable');}}
   finally{if(!stopped)timer=setTimeout(poll,2500);}
  }
  void poll();
  return ()=>{stopped=true;clearTimeout(timer);};
 },[crm.user.role]);
 const standby=reviewStatus?.enabled===false;
 const autoLock=useRef(false);
 const enabled=reviewStatus?.enabled===true;
 useEffect(()=>{
  if(!enabled||crm.user.role!=='ADMIN')return;
  let stopped=false;let timer:ReturnType<typeof setTimeout>;
  async function tick(){
   if(stopped)return;
   if(document.visibilityState==='visible'&&!lock.current&&!autoLock.current){
    autoLock.current=true;lock.current=true;setReviewing(true);
    try{const out=await secureRequest('akbs_gemini_connection',{action:'sales-review-next'});if(!stopped&&out.reviewed){setEvents(old=>[{time:new Date().toISOString(),label:'Automatic lead review saved',state:'Completed'},...old].slice(0,100));await refreshRef.current();}}
    catch(e){if(!stopped)setEvents(old=>[{time:new Date().toISOString(),label:e instanceof Error?e.message:'Automatic review failed',state:'Failed'},...old].slice(0,100));}
    finally{autoLock.current=false;lock.current=false;if(!stopped)setReviewing(false);}
   }
   if(!stopped)timer=setTimeout(tick,15000);
  }
  void tick();return()=>{stopped=true;clearTimeout(timer);setReviewing(false);};
 },[enabled,crm.user.role]);
 const mode=reviewing||Boolean(reviewStatus?.running)?'review':busy?'task':null;
 const status=!reviewStatus&&!reviewing&&!busy?'Status unavailable':mode==='review'?'Active · Reviewing leads':mode==='task'?'Active · Creating tasks':standby?'Standby':reviewStatus?.queued?'Ready · Reviews queued':'Ready';
 const detail=mode==='review'?(reviewing?'Processing queued lead with Gemini':`${reviewStatus?.running} lead review(s) running`):mode==='task'?(runningLead||'Creating follow-up tasks'):standby?'New reviews are paused':reviewStatus?.lastCompletedAt?`Last review ${new Date(reviewStatus.lastCompletedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})}`:reviewStatus?.queued?`${reviewStatus.queued} review(s) queued`:'Waiting for new work';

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
 const savedDrafts=new Map(crm.activities.filter(a=>a.action==='AI_MESSAGE_DRAFT_READY').map(a=>[a.lead_id,a.note]));
 const communicationActions=['AI_MESSAGE_DRAFT_READY','AI_EMAIL_SENT','AI_EMAIL_DELIVERED','AI_EMAIL_FAILED','AI_EMAIL_REPLY','AI_WHATSAPP_SENT','AI_WHATSAPP_DELIVERED','AI_WHATSAPP_FAILED','AI_WHATSAPP_REPLY'];
 const communications=crm.activities.filter(a=>communicationActions.includes(a.action));
 const contact=crm.leads.find(l=>l.id===contactId);
 const conversation=communications.filter(a=>a.lead_id===contactId);
 const salesReviews=new Map(crm.activities.filter(a=>a.action==='AI_SALES_REVIEW_COMPLETED').map(a=>[a.lead_id,a.note]));
 const eligible=queue.filter(q=>!q.duplicate&&!pending.has(q.l.id));
 const draft=crm.leads.find(l=>l.id===draftId);
 const chosen=eligible.filter(q=>selected.includes(q.l.id));
 const workforce=crm.workflows.filter(w=>w.title.startsWith('Workforce:'));
 const complete=workforce.filter(w=>w.status==='COMPLETED');
 const overdue=active.filter(w=>w.due_at&&new Date(w.due_at).getTime()<Date.now());
 const visible=queue.filter(q=>(filter==='all'||(filter==='ready'&&!q.duplicate&&!pending.has(q.l.id))||(filter==='duplicate'&&q.duplicate)||(filter==='pending'&&pending.has(q.l.id)))&&[q.l.name,q.l.reference,q.reason].join(' ').toLowerCase().includes(query.toLowerCase()));
 const persisted=workforce.slice().sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))).slice(0,30);
 const sourceRows=[
 leads.map(l=>({title:l.name,detail:l.reference+' · '+l.stage})),
 crm.records.filter(r=>r.kind==='customer').map(r=>({title:String(r.id),detail:'Customer record'})),
 active.map(w=>({title:w.title,detail:w.status+' · '+(w.due_at||'No due date')})),
 ...['proposal','financing','visit'].map(kind=>crm.workflows.filter(w=>w.kind===kind).map(w=>({title:w.title,detail:w.status})))
 ];
 const agentRows=[leads.map(l=>({title:l.name,detail:salesReviews.get(l.id)||'No saved AI review'})),workforce.map(w=>({title:w.title,detail:w.status+' · '+(w.notes||'')})),crm.activities.filter(a=>a.action==='AI_MESSAGE_DRAFT_READY').map(a=>({title:crm.leads.find(l=>l.id===a.lead_id)?.name||'Linked lead',detail:a.note})),...sourceRows.slice(3)];
 const inspectNames=inspection?.kind==='source'?['CRM leads','Customer records','Tasks & follow-ups','DPR & proposals','Loan & financing','Site visits']:['Lead intelligence','Task manager','Communication','Project specialist','Finance specialist','Operations specialist'];
 const inspectRows=inspection?(inspection.kind==='source'?sourceRows:agentRows)[inspection.index]:[];
 async function askManager(){
  if(!question.trim()||asking)return;
  setAsking(true);setAnswer('');
  try{
   const facts={openLeads:leads.length,customers:sourceRows[1].length,activeTasks:active.length,overdueTasks:overdue.length,proposals:sourceRows[3].length,financing:sourceRows[4].length,siteVisits:sourceRows[5].length,activeStaff:crm.users.filter(u=>u.active).length,reviewStatus:reviewStatus?{enabled:reviewStatus.enabled,running:reviewStatus.running,queued:reviewStatus.queued,completed:reviewStatus.completed}:null,workforceTasks:workforce.length,completedTasks:complete.length,duplicateLeads:queue.filter(q=>q.duplicate).length};
   const out=await secureRequest('akbs_gemini_connection',{action:'manager-summary',question:question.trim(),facts});
   setAnswer(out.answer||'No answer returned.');
  }catch(e){setAnswer(e instanceof Error?e.message:'Manager unavailable');}finally{setAsking(false);}
 }
 const percent=workforce.length?Math.round(complete.length/workforce.length*100):0;
 async function changeMode(enabled:boolean){
  if(modeSaving)return;
  setModeSaving(true);
  setModeNotice(enabled?'Enabling reviews…':'Pausing new reviews…');
  try{
   const response=await secureRequest('akbs_gemini_connection',{action:'sales-review-mode',enabled});
   if(response.status)setReviewStatus(response.status);
   setModeNotice(response.retryPending?'Ready. A review is queued for retry.':enabled
    ? response.processed?`Ready. ${response.processed} queued review(s) saved.`:'Ready for new leads.'
    :'Standby enabled. Reviews already running can finish.');
   if(response.processed)await crm.refresh();
  }catch(error){
   setModeNotice(error instanceof Error?error.message:'Unable to change workforce mode.');
  }finally{setModeSaving(false);}
 }
 async function reviewLead(id:string){
  if(lock.current||standby||modeSaving)return;
  lock.current=true;
  setReviewing(true);
  setMessage('Reviewing lead with Gemini…');
  try{
   const result=await secureRequest('akbs_gemini_connection',{action:'sales-review',leadId:id});
   await crm.refresh();
   setMessage(result.reviewed?'Gemini sales review saved.':'No pending sales review for this lead.');
  }catch(error){
   setMessage(error instanceof Error?error.message:'Gemini sales review is pending retry.');
  }finally{setReviewing(false);lock.current=false;}
 }
 async function createTasks(){
  if(lock.current||standby||modeSaving||crm.user.role!=='ADMIN'||!chosen.length)return;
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
   <div className="relative flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-4"><div className="rounded-2xl bg-cyan-500/10 p-3"><Bot className="w-10 h-10 text-cyan-500"/></div><div><p className="text-xs tracking-widest uppercase text-cyan-500 font-semibold">AKBS Intelligence</p><h2 className="text-2xl font-bold">AI Workforce Command Center</h2><p className="text-sm opacity-70">Supervised execution · Real CRM data</p></div></div><span className="rounded-full border border-current/15 px-3 py-2 text-xs flex items-center gap-2"><span className={'w-2 h-2 rounded-full '+(mode?'bg-cyan-500 motion-safe:animate-pulse':'bg-emerald-500')}/>{status}</span></div>
   <div className="relative mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Workforce mode">
    <button type="button" aria-pressed={reviewStatus?.enabled===true} disabled={modeSaving||reviewStatus?.enabled===true}
      className="rounded-lg border border-current/20 px-3 py-2 text-sm aria-pressed:border-emerald-500 disabled:opacity-70" onClick={()=>void changeMode(true)}>Ready</button>
    <button type="button" aria-pressed={standby} disabled={modeSaving||reviewStatus?.enabled===false}
      className="rounded-lg border border-current/20 px-3 py-2 text-sm aria-pressed:border-amber-500 disabled:opacity-70" onClick={()=>void changeMode(false)}>Standby</button>
    <span role="status" className="text-xs opacity-75">{modeNotice||(!reviewStatus||reviewStatus.enabled===undefined?'Mode controls unavailable':'')}</span>
   </div>
   <div className="relative grid grid-cols-2 xl:grid-cols-6 gap-3 mt-6">{[['Open leads',leads.length],['Ready to work',eligible.length],['Duplicates',queue.filter(q=>q.duplicate).length],['Active work',active.length],['Overdue',overdue.length],['Workforce completed',complete.length]].map(([label,value])=><div key={label} className="rounded-xl border border-current/10 bg-current/[0.02] p-4"><p className="text-xs opacity-70">{label}</p><strong className="text-3xl tabular-nums">{value}</strong></div>)}</div>
   <p className="relative mt-4 text-xs opacity-75 flex gap-2"><ShieldCheck className="w-4 h-4 shrink-0"/> AI reviews can create internal follow-up tasks automatically. Customer outreach and financial commitments are not automatic.</p>
  </div>
  <nav aria-label="Workforce views" className="pc-card rounded-xl border border-current/10 p-2 flex flex-wrap gap-2 sticky top-0 z-10">
   {([['overview','Overview'],['queue','Work queue ('+queue.length+')'],['activity','Activity & history'],['communication','Communication'],['settings','AI settings']] as const).map(([id,label])=><button type="button" key={id} aria-current={tab===id?'page':undefined} onClick={()=>setTab(id)} className={'rounded-lg px-4 py-2 text-sm font-medium '+(tab===id?'bg-cyan-700 text-white':'hover:bg-current/5')}>{label}</button>)}
   <button type="button" onClick={()=>setTab('settings')} className="ml-auto rounded-lg border border-cyan-500/30 px-3 py-2 text-sm text-cyan-500">Gemini setup</button>
  </nav>
  {busy&&<div role="status" className="rounded-lg border border-cyan-500/30 px-4 py-2 text-sm flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-cyan-500 motion-safe:animate-pulse"/>Executing: {runningLead||'Preparing batch'} <button className="ml-auto underline" onClick={()=>setTab('activity')}>View activity</button></div>}
  {(tab==='overview'||mode)&&<Orchestration onInspect={(kind,index)=>{if(kind==='agent'&&index===2){setInspection(null);setTab('communication');}else setInspection({kind,index});}} mode={mode} status={status} standby={standby} current={detail} counts={[leads.length,crm.records.filter(r=>r.kind==='customer').length,active.length,crm.workflows.filter(w=>w.kind==='proposal').length,crm.workflows.filter(w=>w.kind==='financing').length,crm.workflows.filter(w=>w.kind==='visit').length]} drafts={crm.activities.filter(a=>a.action==='AI_MESSAGE_DRAFT_READY').length} created={workforce.length} failed={events.filter(e=>e.state==='Failed').length}/>}
  {inspection&&<div role="region" aria-label="Workflow details" className="pc-card rounded-2xl border border-cyan-500/30 p-5 space-y-3"><div className="flex justify-between items-center"><h3 className="font-semibold">{inspectNames[inspection.index]} · Work details</h3><button onClick={()=>setInspection(null)} className="border rounded-lg px-3 py-1">Close</button></div><p className="text-xs opacity-75">{inspection.kind==='agent'&&inspection.index===0?detail:inspection.kind==='agent'&&inspection.index>=2?'No autonomous execution configured for this specialist. Showing available records or session drafts.':'Live CRM snapshot'}</p><div className="max-h-80 overflow-y-auto space-y-2">{inspectRows.map((r,i)=><div key={i} className="border border-current/10 rounded-lg p-3"><p className="font-medium text-sm">{r.title}</p><p className="text-xs opacity-75 whitespace-pre-wrap">{r.detail}</p></div>)}{!inspectRows.length&&<p className="text-sm opacity-70">No records or saved work available.</p>}</div></div>}
  {tab==='overview'&&<>
  <div className="pc-card rounded-2xl border border-cyan-500/30 p-5 space-y-3"><h3 className="font-semibold">Ask AKBS AI Manager</h3><p className="text-xs opacity-75">Ask about live CRM totals, lead reviews, tasks and department workload. Read-only aggregate data; no customer identifiers sent to Gemini.</p><form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void askManager();}}><input value={question} maxLength={500} onChange={e=>setQuestion(e.target.value)} placeholder="What is today's pending workload?" className="flex-1 min-w-0 border rounded-lg p-3 bg-transparent"/><button disabled={asking||!question.trim()} className="bg-cyan-700 text-white rounded-lg px-4 py-2">{asking?'Analyzing…':'Ask AI'}</button></form>{answer&&<p role="status" className="whitespace-pre-wrap text-sm">{answer}</p>}</div>
  <div className="pc-card rounded-2xl border border-current/10 p-5 space-y-3"><h3 className="font-semibold">CRM workload overview</h3><div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">{[['Leads',leads.length],['Customers',crm.records.filter(r=>r.kind==='customer').length],['Proposals',crm.workflows.filter(w=>w.kind==='proposal').length],['Financing',crm.workflows.filter(w=>w.kind==='financing').length],['Site visits',crm.workflows.filter(w=>w.kind==='visit').length],['Staff',crm.users.filter(u=>u.active).length]].map(([name,n])=><div key={name} className="border border-current/10 rounded-xl p-3"><p className="text-xs opacity-70">{name}</p><p className="font-bold text-xl">{n}</p></div>)}</div><p className="text-xs opacity-65">Read-only overview of the available CRM snapshot; these departments are not autonomous agents yet.</p></div>
  </>}
  {tab==='communication'&&<div className="pc-card rounded-2xl border border-cyan-500/25 p-4 lg:p-5 space-y-4"><div className="flex flex-wrap justify-between gap-2"><div><h3 className="font-semibold text-lg">AI Communication Center</h3><p className="text-xs opacity-70">Customer-wise saved communication activity. No delivery or reply is inferred from a draft.</p></div><button className="border rounded-lg px-3 py-2" onClick={()=>void crm.refresh().catch(e=>setMessage(String(e)))}>Refresh records</button></div>
  <div className="grid grid-cols-2 md:grid-cols-5 gap-2">{[['Drafts','DRAFT_READY'],['Sent','_SENT'],['Delivered','_DELIVERED'],['Replies','_REPLY'],['Failed','_FAILED']].map(([label,suffix])=><div key={label} className="border border-current/10 rounded-xl p-3"><p className="text-xs opacity-70">{label}</p><strong className="text-2xl">{communications.filter(a=>a.action.endsWith(suffix)).length}</strong></div>)}</div>
  <div className="grid grid-cols-1 lg:grid-cols-[minmax(220px,1fr)_minmax(0,2fr)] gap-4"><div className="border border-current/10 rounded-xl p-3 space-y-2"><input aria-label="Search customer" value={contactFilter} onChange={e=>setContactFilter(e.target.value)} placeholder="Search customer or reference" className="w-full border rounded-lg bg-transparent p-2"/><div className="max-h-96 overflow-y-auto space-y-2">{crm.leads.filter(l=>[l.name,l.reference].join(' ').toLowerCase().includes(contactFilter.toLowerCase())).map(l=><button type="button" key={l.id} onClick={()=>setContactId(l.id)} className={'w-full text-left rounded-lg border p-3 '+(contactId===l.id?'border-cyan-500 bg-cyan-500/10':'border-current/10')}><p className="text-sm font-medium">{l.name}</p><p className="text-xs opacity-70">{l.reference} · {communications.filter(a=>a.lead_id===l.id).length} saved events</p></button>)}</div></div>
  <div className="border border-current/10 rounded-xl p-4 min-w-0 space-y-3">{contact?<><h4 className="font-semibold">{contact.name}</h4><p className="text-xs break-all opacity-80">Email: {contact.email||'Not recorded'} · Phone: {contact.phone||'Not recorded'}</p><p className="text-xs opacity-75">Next open task: {active.find(w=>w.lead_id===contact.id)?.title||'None recorded'}</p><div className="max-h-96 overflow-y-auto space-y-3">{conversation.map((a,i)=><div key={i} className="border border-current/10 rounded-lg p-3"><p className="text-xs font-semibold text-cyan-500">{a.action.replace(/^AI_/,'').replace(/_/g,' ')}</p><p className="whitespace-pre-wrap break-words text-sm mt-2">{a.note}</p></div>)}{!conversation.length&&<p className="text-sm opacity-70">No saved messages or replies for this customer. Provider synchronization is not configured in this view.</p>}</div><button className="border rounded-lg px-3 py-2" onClick={()=>{setCopyNotice('');setDraftId(contact.id);setDraftText(savedDrafts.get(contact.id)||'Hello '+contact.name+', thank you for your interest in AKBS Poultry Farming. Please confirm your project requirements. Regards, AKBS Poultry Farming');}}>Preview draft</button></>:<p className="text-sm opacity-70">Select a customer to see their communication history and draft preview.</p>}</div></div></div>}
  {tab==='queue'&&<>
  <div className="pc-card rounded-2xl border border-current/10 p-4 space-y-3">
   <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold flex items-center gap-2"><ClipboardList className="w-5 h-5"/> Lead work queue</h3><button className="rounded-lg border px-3 py-2" disabled={busy} onClick={()=>void crm.refresh().catch(e=>setMessage(String(e)))}><RefreshCw className="w-4 h-4 inline mr-2"/>Refresh</button></div>
   <div className="flex flex-wrap gap-2"><button disabled={busy} className="border rounded-lg px-3 py-2" onClick={()=>setSelected(eligible.map(q=>q.l.id))}>Select eligible</button><button disabled={busy||standby||modeSaving||!chosen.length} className="bg-cyan-700 text-white rounded-lg px-3 py-2 disabled:opacity-50" onClick={()=>void createTasks()}>{busy?'Creating…':'Approve '+chosen.length+' tasks'}</button></div>
   {message&&<p role="status" className="text-sm">{message}</p>}
   <div className="flex flex-wrap items-center gap-2"><input aria-label="Search work queue" placeholder="Search lead or reference" className="border rounded-lg px-3 py-2 bg-transparent flex-1 min-w-0" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filter work queue" className="border rounded-lg px-3 py-2 bg-transparent" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All leads</option><option value="ready">Ready</option><option value="pending">Existing work</option><option value="duplicate">Duplicate review</option></select></div>
   <div className="max-h-[52vh] overflow-y-auto space-y-2 pr-1">{visible.map(q=><div key={q.l.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-current/10 p-3"><input aria-label={'Select '+q.l.name} type="checkbox" disabled={busy||q.duplicate||pending.has(q.l.id)} checked={chosen.some(c=>c.l.id===q.l.id)} onChange={e=>setSelected(prev=>e.target.checked?[...prev,q.l.id]:prev.filter(id=>id!==q.l.id))}/><div className="flex-1 min-w-[180px]"><p className="font-semibold">{q.l.name}</p><p className="text-xs opacity-70">{q.l.reference} · {q.reason}</p><p className="text-xs opacity-70">{pending.has(q.l.id)?'Existing open task':q.duplicate?'Manual duplicate review':'Ready for review'}</p></div><button className="border rounded-lg px-3 py-2 text-sm" onClick={()=>{setDraftId(q.l.id);setDraftText(savedDrafts.get(q.l.id)||('Hello '+q.l.name+', thank you for your interest in AKBS Poultry Farming. Could you please confirm your project location, planned bird capacity, land availability and estimated budget? Our team can then discuss suitable next steps. Regards, AKBS Poultry Farming'));log('Draft prepared · '+q.l.name,'Draft only');}}>{savedDrafts.has(q.l.id)?'View AI draft':'Manual draft'}</button>{salesReviews.has(q.l.id)&&<p className="text-xs opacity-75">{salesReviews.get(q.l.id)}</p>}<button disabled={standby||modeSaving||reviewing||salesReviews.has(q.l.id)} className="border rounded-lg px-3 py-1.5 text-sm" onClick={()=>void reviewLead(q.l.id)}>{salesReviews.has(q.l.id)?'Reviewed':'Run now (override)'}</button></div>)}
   {!visible.length&&<p>No leads match this view.</p>}</div>
  </div>
  </>}
  {tab==='activity'&&<>
  <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
   <div className="pc-card rounded-2xl border border-current/10 p-5 xl:col-span-2 space-y-4">
    <div className="flex items-center justify-between"><h3 className="font-semibold flex gap-2 items-center"><Activity className="w-5 h-5 text-cyan-500"/> Work execution monitor</h3><span className="text-xs opacity-70">Current session</span></div>
    {busy&&<div role="status" className="rounded-xl border border-cyan-500/30 p-3"><p className="text-sm font-semibold">Working on: {runningLead||'Preparing batch'}</p><div className="mt-2 h-1 rounded bg-cyan-500/10 overflow-hidden"><div className="h-full w-1/2 bg-cyan-500 motion-safe:animate-pulse"/></div></div>}
    <div className="max-h-64 overflow-y-auto space-y-2" aria-live="polite">{events.length?events.map((e,i)=><div key={e.time+'-'+i} className="flex items-start gap-3 border-b border-current/10 pb-2"><span className={'mt-1 w-2 h-2 rounded-full shrink-0 '+(e.state==='Failed'?'bg-red-500':e.state==='Completed'?'bg-emerald-500':'bg-cyan-500')}/><div className="flex-1 min-w-0"><p className="text-sm break-words">{e.label}</p><p className="text-xs opacity-65">{new Date(e.time).toLocaleTimeString('en-IN')} · {e.state}</p></div></div>):<p className="text-sm opacity-70 py-6">No actions in this session. Approve work from the lead queue to begin.</p>}</div>
   </div>
   <div className="pc-card rounded-2xl border border-current/10 p-5 space-y-3"><h3 className="font-semibold">Workforce completion</h3><div className="text-4xl font-bold tabular-nums">{percent}%</div><div className="h-2 rounded-full bg-current/10 overflow-hidden"><div className="h-full bg-emerald-500 transition-all duration-500" style={{width:percent+'%'}}/></div><p className="text-xs opacity-70">{complete.length} completed of {workforce.length} saved workforce tasks</p><p className="text-xs opacity-70">This measures task completion, not customer conversion.</p></div>
  </div>
  <div className="pc-card rounded-2xl border border-current/10 p-5 space-y-3"><h3 className="font-semibold flex items-center gap-2"><Clock className="w-5 h-5"/> Saved workforce history</h3><p className="text-xs opacity-70">Actual CRM task records, including completed work. Session-only events above are not a persistent audit log.</p>{persisted.map(w=><div key={w.id} className="flex flex-wrap justify-between gap-2 border-b border-current/10 py-2"><div><p className="text-sm font-medium">{crm.leads.find(l=>l.id===w.lead_id)?.name||'Linked lead'} · {w.title}</p><p className="text-xs opacity-70">{w.notes} · {w.due_at?new Date(w.due_at).toLocaleString('en-IN'):'No due date'}</p></div><span className="text-xs rounded-full border px-2 py-1">{w.status}</span></div>)}{!persisted.length&&<p className="text-sm opacity-70">No saved workforce tasks yet.</p>}</div>
  </>}
  <div hidden={tab!=='settings'}><GeminiConnection/></div>
  {draft&&createPortal(<div className="fixed inset-0 z-[2147483000] bg-black/70 flex items-center justify-center p-4" onClick={()=>setDraftId('')}><div role="dialog" aria-modal="true" aria-label="Communication draft" className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-cyan-500/50 bg-slate-950 text-slate-100 p-5 space-y-3 shadow-2xl" onClick={e=>e.stopPropagation()}><div className="flex items-center justify-between gap-2"><h3 className="font-semibold">Communication draft · {draft.name}</h3><button autoFocus aria-label="Close draft" onClick={()=>setDraftId('')}>✕</button></div><div className="text-sm space-y-1"><p>To: {draft.email||'Email not recorded'}</p><p>Subject (suggested): Poultry project requirements</p><p className="text-amber-300 text-xs">Preview only · Not sent</p></div><textarea aria-label="Edit message draft" className="w-full min-h-40 rounded-lg border border-current/20 bg-transparent p-3" value={draftText} onChange={e=>setDraftText(e.target.value)}/><p className="text-xs opacity-70">Draft only. No message sent. Review and use an authorized channel.</p>{copyNotice&&<p role="status" className="text-xs">{copyNotice}</p>}<div className="flex gap-2"><button className="border rounded-lg px-3 py-2" onClick={()=>void navigator.clipboard.writeText(draftText).then(()=>setCopyNotice('Draft copied.')).catch(()=>setCopyNotice('Copy failed. Select and copy the draft manually.'))}>Copy draft</button><button className="border rounded-lg px-3 py-2" onClick={()=>setDraftId('')}>Close</button></div></div></div>,document.body)}
 </section>;
}
