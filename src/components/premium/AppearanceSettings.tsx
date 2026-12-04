import React,{useEffect,useRef,useState} from 'react';
import {useCrm} from '../../lib/crm';
import {applyAppearance,loadAppearance,saveAppearance,resolveTheme,scopes,themes,fontLabels,cinematic,accents,normalizeAppearance,APPEARANCE_RECORD_KEY,type FontId,type Density,type MotionLevel,type NumberStyle,type Appearance,type Scope} from './appearance';
export function AppearanceSettings(){
 const crm=useCrm();
 const role=crm.user.role.toLowerCase() as Scope;
 const record=crm.records.find(r=>r.kind==='settings'&&r.data?.key===APPEARANCE_RECORD_KEY);
 const [saved,setSaved]=useState(()=>record?.data?.appearance?normalizeAppearance(record.data.appearance):loadAppearance());
 const [draft,setDraft]=useState<Appearance>(saved);
 const [scope,setScope]=useState<Scope>('all');
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [failed,setFailed]=useState(false);
 const committed=useRef(saved);
 const dirty=JSON.stringify(normalizeAppearance(draft))!==JSON.stringify(normalizeAppearance(saved));
 const [tab,setTab]=useState<'themes'|'typography'|'motion'>('themes');
 useEffect(()=>()=>applyAppearance(committed.current,role),[role]);
 const preview=(next:Appearance,target:Scope)=>{setDraft(next);applyAppearance(next,target);setFailed(false);setNotice('Unsaved preview — choose Save appearance.');};
 const selected=resolveTheme(draft,scope);
 async function persist(){
  if(busy)return;setBusy(true);setFailed(false);setNotice('Saving appearance…');
  const next=normalizeAppearance(draft);
  try{
   if(crm.user.role==='ADMIN'){
    const current=crm.records.find(r=>r.kind==='settings'&&r.data?.key===APPEARANCE_RECORD_KEY);
    await crm.command('record_save',{...(current?{id:current.id,version:current.version}:{}),kind:'settings',data:{key:APPEARANCE_RECORD_KEY,appearance:next}});
   }
   committed.current=next;setSaved(next);setDraft(next);applyAppearance(next,role);
   try{saveAppearance(next);}catch(e){if(crm.user.role!=='ADMIN')throw e;setNotice('Saved to CRM. Browser cache unavailable.');return;}
   setNotice(crm.user.role==='ADMIN'?'Saved to CRM and this browser.':'Saved to this browser.');
  }catch(e){setFailed(true);setNotice('Save failed: '+(e instanceof Error?e.message:String(e)));}
  finally{setBusy(false);}
 }
 return <section className="akbs-appearance akbs-studio-v3">
 <div className="akbs-appearance-head"><div><span className="akbs-studio-kicker">DESIGN SYSTEM / PERSONALIZATION</span><h2>Appearance Studio</h2><p>Customize your workspace with a live visual preview.</p></div><span>{crm.user.role==='ADMIN'?'CRM settings':'Local preferences'}</span></div>
 <label>Apply to <select value={scope} onChange={e=>{const s=e.target.value as Scope;setScope(s);applyAppearance(draft,s);}}>{scopes.map(s=><option key={s} value={s}>{s==='all'?'All portals':s==='admin'?'Super Admin':s.charAt(0).toUpperCase()+s.slice(1)}</option>)}</select></label>
 <div className="akbs-studio-feature"><div><span className="akbs-studio-kicker">NEW TEMPLATE · FULL CINEMATIC</span><h3>SAVRDH Cyan Intelligence</h3><p>Deep navy glass, neon cyan, compact navigation and lightweight cinematic motion.</p><button type="button" className="akbs-cyan-apply" onClick={()=>preview(cinematic(draft,scope),scope)}>Apply Full Cinematic Template</button></div><div className="akbs-cyan-preview" aria-label="Illustrative cyan dashboard preview"><div className="akbs-cyan-preview-top">AKBS CRM <span>Overview</span></div><div className="akbs-cyan-preview-kpis">{['Leads','Projects','Customers'].map((x,i)=><div key={x}><small>{x}</small><b>{[17,8,12][i]}</b></div>)}</div><div className="akbs-cyan-preview-bars">{[28,44,36,68,53,80,64,90].map((x,i)=><i key={i} style={{height:x+'%',animationDelay:i*60+'ms'}}/>)}</div></div></div>
 <div className="akbs-studio-tabs" role="group" aria-label="Appearance sections">{(['themes','typography','motion'] as const).map(x=><button key={x} type="button" aria-pressed={tab===x} onClick={()=>setTab(x)}>{x==='themes'?'Themes':x==='typography'?'Typography & density':'Motion & effects'}</button>)}</div>
 {tab==='themes'&&<div className="akbs-theme-grid">{themes.map(t=><button type="button" key={t.id} aria-pressed={selected.id===t.id} className="akbs-theme-option" onClick={()=>preview({...draft,themes:scope==='all'?{all:t.id}:{...draft.themes,[scope]:t.id}},scope)}>
 <div className="akbs-theme-demo" style={{background:t.surface,color:t.text,borderColor:t.line}}><aside style={{background:t.panel}}><i style={{background:t.primary}}/><i/><i/><i/></aside><div><strong>AKBS CRM</strong><div className="akbs-theme-demo-cards">{['Leads','Projects','Customers'].map((n,i)=><div key={n} style={{background:t.panel,borderColor:t.line,color:t.text}}><small style={{color:t.muted}}>{n}</small><b>{[17,8,12][i]}</b></div>)}</div><svg viewBox="0 0 180 36" aria-hidden="true"><path d="M0 32 L30 20 L60 26 L90 8 L120 18 L150 5 L180 12" fill="none" stroke={t.accent} strokeWidth="2"/></svg></div></div>
 <strong>{t.name}</strong><span>{t.light?'Light':'Dark'} · {selected.id===t.id?'Selected':'Preview'}</span><div className="akbs-theme-swatches">{[t.surface,t.panel,t.primary,t.accent].map(c=><i key={c} style={{background:c}}/>)}</div></button>)}</div>}
 {tab==='typography'&&<div className="akbs-studio-controls">
 <label>Body font<select value={draft.bodyFont||'system'} onChange={e=>preview({...draft,bodyFont:e.target.value as FontId},scope)}>{Object.entries(fontLabels).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
 <label>Heading font<select value={draft.headingFont||'system'} onChange={e=>preview({...draft,headingFont:e.target.value as FontId},scope)}>{Object.entries(fontLabels).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
 <label>Numeric font<select value={draft.numeric||'tabular'} onChange={e=>preview({...draft,numeric:e.target.value as NumberStyle},scope)}><option value="default">Proportional</option><option value="tabular">Aligned numbers</option><option value="mono">Monospace</option></select></label>
 <label>Screen density<select value={draft.density||'compact'} onChange={e=>preview({...draft,density:e.target.value as Density},scope)}>{['compact','comfortable','spacious'].map(v=><option key={v}>{v}</option>)}</select></label>
 </div>}
 {tab==='motion'&&<div className="akbs-studio-controls">
 <label>Accent<select value={draft.accent||accents[0]} onChange={e=>preview({...draft,accent:e.target.value},scope)}>{accents.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Glow intensity · {draft.glow??65}%<input type="range" min="0" max="100" value={draft.glow??65} onChange={e=>preview({...draft,glow:Number(e.target.value)},scope)}/></label>
 <label>Glass opacity · {draft.glass??72}%<input type="range" min="55" max="100" value={draft.glass??72} onChange={e=>preview({...draft,glass:Number(e.target.value)},scope)}/></label>
 <label>Panel radius · {draft.radius??16}px<input type="range" min="8" max="20" value={draft.radius??16} onChange={e=>preview({...draft,radius:Number(e.target.value)},scope)}/></label>
 <label>Sidebar<select value={draft.sidebar||'glass'} onChange={e=>preview({...draft,sidebar:e.target.value as 'glass'|'solid'},scope)}><option value="glass">Glass</option><option value="solid">Solid</option></select></label>
 <label className="akbs-studio-check"><input type="checkbox" checked={draft.ambient!==false} onChange={e=>preview({...draft,ambient:e.target.checked},scope)}/> Background motion</label>
 <label className="akbs-studio-check"><input type="checkbox" checked={draft.eco===true} onChange={e=>preview({...draft,eco:e.target.checked},scope)}/> Eco / reduced motion</label>
 <label>Animation intensity<select value={draft.intensity||(draft.motion?'medium':'off')} onChange={e=>preview({...draft,intensity:e.target.value as MotionLevel,motion:e.target.value!=='off'},scope)}>{['off','low','medium','premium'].map(v=><option key={v}>{v}</option>)}</select></label>
 <div className="akbs-font-sample"><h3>AKBS Poultry Farming</h3><p>Lead management and project proposals</p><b className="font-mono">₹1,25,000 · 20,000 Birds</b></div>
 </div>}<p>Named fonts use installed fonts with system fallbacks; font and density preferences are shared across local portals.</p>
 <div className="akbs-appearance-actions akbs-studio-footer"><span className="akbs-save-indicator" role={failed?"alert":"status"} data-error={failed}>{notice||(dirty?"Unsaved changes":"Saved settings")}</span><button type="button" className="pc-btn" onClick={()=>preview({themes:{},motion:true,bodyFont:'system',headingFont:'system',numeric:'tabular',density:'compact',intensity:'medium'},scope)}>Reset defaults</button><button type="button" className="pc-btn" onClick={()=>{setDraft(saved);applyAppearance(saved,role);setFailed(false);setNotice('Preview cancelled.');}}>Cancel preview</button><button type="button" className="pc-btn gold" disabled={busy} onClick={()=>void persist()}>{busy?'Saving…':'Save appearance'}</button></div>
 <p>Admin settings are saved using the existing CRM settings record. Other portal routes use browser preferences; the separate public website is not changed.</p>
 </section>
}
