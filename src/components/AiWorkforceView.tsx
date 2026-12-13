import React, { useRef, useState } from 'react';
import { Bot, ClipboardList, RefreshCw, ShieldCheck } from 'lucide-react';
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
 async function createTasks(){
  if(lock.current||crm.user.role!=='ADMIN'||!chosen.length)return;
  if(!window.confirm('Create '+chosen.length+' internal follow-up tasks? No customer message will be sent.'))return;
  lock.current=true;setBusy(true);setMessage('');
  let done=0;const failed:string[]=[];
  try{
   for(const q of chosen){
    try{await crm.command('workflow_create',{lead_id:q.l.id,kind:'task',title:'Workforce: lead follow-up',status:'OPEN',notes:q.reason,due_at:new Date(Date.now()+86400000).toISOString()});done++;}
    catch{failed.push(q.l.reference||q.l.id);}
   }
   setSelected([]);setMessage(done+' task(s) created.'+(failed.length?' Failed: '+failed.join(', '):''));
  }finally{lock.current=false;setBusy(false);}
 }
 if(crm.user.role!=='ADMIN')return null;
 return <section className="p-4 lg:p-6 space-y-4">
  <GeminiConnection/>
  <div className="pc-card rounded-2xl border border-current/10 p-5">
   <div className="flex items-center gap-3"><Bot className="w-8 h-8 text-cyan-500"/><div><h2 className="text-xl font-bold">AKBS AI Workforce</h2><p className="text-sm opacity-70">Super Admin command center · Rule-based workflow assistant · Manual approval</p></div></div>
   <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">{[['Open leads',leads.length],['Needs follow-up',eligible.length],['Possible duplicates',queue.filter(q=>q.duplicate).length],['Active tasks / follow-ups',active.length]].map(([label,value])=><div key={label} className="rounded-xl border border-current/10 p-4"><p className="text-xs opacity-70">{label}</p><strong className="text-2xl">{value}</strong></div>)}</div>
   <p className="mt-4 text-xs opacity-75 flex gap-2"><ShieldCheck className="w-4 h-4 shrink-0"/> No automatic outreach, stage changes, deletion or financial approvals. Review every action.</p>
  </div>
  <div className="pc-card rounded-2xl border border-current/10 p-4 space-y-3">
   <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold flex items-center gap-2"><ClipboardList className="w-5 h-5"/> Lead work queue</h3><button className="rounded-lg border px-3 py-2" disabled={busy} onClick={()=>void crm.refresh().catch(e=>setMessage(String(e)))}><RefreshCw className="w-4 h-4 inline mr-2"/>Refresh</button></div>
   <div className="flex flex-wrap gap-2"><button disabled={busy} className="border rounded-lg px-3 py-2" onClick={()=>setSelected(eligible.map(q=>q.l.id))}>Select eligible</button><button disabled={busy||!chosen.length} className="bg-cyan-700 text-white rounded-lg px-3 py-2 disabled:opacity-50" onClick={()=>void createTasks()}>{busy?'Creating…':'Approve '+chosen.length+' tasks'}</button></div>
   {message&&<p role="status" className="text-sm">{message}</p>}
   {queue.map(q=><div key={q.l.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-current/10 p-3"><input aria-label={'Select '+q.l.name} type="checkbox" disabled={busy||q.duplicate||pending.has(q.l.id)} checked={chosen.some(c=>c.l.id===q.l.id)} onChange={e=>setSelected(prev=>e.target.checked?[...prev,q.l.id]:prev.filter(id=>id!==q.l.id))}/><div className="flex-1 min-w-[180px]"><p className="font-semibold">{q.l.name}</p><p className="text-xs opacity-70">{q.l.reference} · {q.reason}</p><p className="text-xs opacity-70">{pending.has(q.l.id)?'Existing open task':q.duplicate?'Manual duplicate review':'Ready for review'}</p></div><button className="border rounded-lg px-3 py-2 text-sm" onClick={()=>setDraftId(q.l.id)}>Draft message</button></div>)}
   {!queue.length&&<p>No open leads in the current CRM snapshot.</p>}
  </div>
  {draft&&<div className="pc-card rounded-2xl border border-current/10 p-4 space-y-2"><h3 className="font-semibold">Communication draft · {draft.l.name}</h3><textarea readOnly className="w-full min-h-32 rounded-lg border border-current/20 bg-transparent p-3" value={'Hello '+draft.l.name+', thank you for your interest in AKBS Poultry Farming. Could you please confirm your project location, planned bird capacity, land availability and estimated budget? Our team can then discuss suitable next steps. Regards, AKBS Poultry Farming'}/><p className="text-xs opacity-70">Review and edit before sending through an authorized communication channel. No message has been sent.</p><button className="border rounded-lg px-3 py-2" onClick={()=>setDraftId('')}>Close draft</button></div>}
 </section>;
}
