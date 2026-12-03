import React,{useEffect,useState} from 'react';
import {applyAppearance,loadAppearance,saveAppearance,resolveTheme,scopes,themes,fontLabels,type FontId,type Density,type MotionLevel,type NumberStyle,type Appearance,type Scope} from './appearance';
export function AppearanceSettings(){
 const [saved,setSaved]=useState(loadAppearance);
 const [draft,setDraft]=useState<Appearance>(saved);
 const [scope,setScope]=useState<Scope>('all');
 const [notice,setNotice]=useState('');
 useEffect(()=>()=>applyAppearance(loadAppearance(),'admin'),[]);
 const preview=(next:Appearance,target:Scope)=>{setDraft(next);applyAppearance(next,target);setNotice('Preview only — save to keep these changes.');};
 const selected=resolveTheme(draft,scope);
 return <section className="akbs-appearance">
 <div className="akbs-appearance-head"><div><h2>Appearance Studio</h2><p>Coordinated themes for this CRM and its local portal routes.</p></div><span>Browser settings</span></div>
 <label>Apply to <select value={scope} onChange={e=>{const s=e.target.value as Scope;setScope(s);applyAppearance(draft,s);}}>{scopes.map(s=><option key={s} value={s}>{s==='all'?'All portals':s==='admin'?'Super Admin':s.charAt(0).toUpperCase()+s.slice(1)}</option>)}</select></label>
 <div className="akbs-theme-grid">{themes.map(t=><button type="button" key={t.id} aria-pressed={selected.id===t.id} className="akbs-theme-option" onClick={()=>preview({...draft,themes:scope==='all'?{all:t.id}:{...draft.themes,[scope]:t.id}},scope)}>
 <div className="akbs-theme-demo" style={{background:t.surface,color:t.text,borderColor:t.line}}><aside style={{background:t.panel}}><i style={{background:t.primary}}/><i/><i/><i/></aside><div><strong>AKBS CRM</strong><div className="akbs-theme-demo-cards">{['Leads','Projects','Customers'].map((n,i)=><div key={n} style={{background:t.panel,borderColor:t.line}}><small>{n}</small><b>{[17,8,12][i]}</b></div>)}</div><svg viewBox="0 0 180 36" aria-hidden="true"><path d="M0 32 L30 20 L60 26 L90 8 L120 18 L150 5 L180 12" fill="none" stroke={t.accent} strokeWidth="2"/></svg></div></div>
 <strong>{t.name}</strong><span>{t.light?'Light':'Dark'} · {selected.id===t.id?'Selected':'Preview'}</span><div className="akbs-theme-swatches">{[t.surface,t.panel,t.primary,t.accent].map(c=><i key={c} style={{background:c}}/>)}</div></button>)}</div>
 <div className="akbs-studio-controls">
 <label>Body font<select value={draft.bodyFont||'system'} onChange={e=>preview({...draft,bodyFont:e.target.value as FontId},scope)}>{Object.entries(fontLabels).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
 <label>Heading font<select value={draft.headingFont||'system'} onChange={e=>preview({...draft,headingFont:e.target.value as FontId},scope)}>{Object.entries(fontLabels).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
 <label>Numeric font<select value={draft.numeric||'tabular'} onChange={e=>preview({...draft,numeric:e.target.value as NumberStyle},scope)}><option value="default">Proportional</option><option value="tabular">Aligned numbers</option><option value="mono">Monospace</option></select></label>
 <label>Screen density<select value={draft.density||'compact'} onChange={e=>preview({...draft,density:e.target.value as Density},scope)}>{['compact','comfortable','spacious'].map(v=><option key={v}>{v}</option>)}</select></label>
 <label>Animation intensity<select value={draft.intensity||(draft.motion?'medium':'off')} onChange={e=>preview({...draft,intensity:e.target.value as MotionLevel,motion:e.target.value!=='off'},scope)}>{['off','low','medium','premium'].map(v=><option key={v}>{v}</option>)}</select></label>
 <div className="akbs-font-sample"><h3>AKBS Poultry Farming</h3><p>Lead management and project proposals</p><b className="font-mono">₹1,25,000 · 20,000 Birds</b></div>
 </div><p>Named fonts use installed fonts with system fallbacks; font and density preferences are shared across local portals.</p>
 <div className="akbs-appearance-actions"><button type="button" className="pc-btn" onClick={()=>preview({themes:{},motion:true,bodyFont:'system',headingFont:'system',numeric:'tabular',density:'compact',intensity:'medium'},scope)}>Reset defaults</button><button type="button" className="pc-btn" onClick={()=>{setDraft(saved);applyAppearance(saved,'admin');setNotice('Preview cancelled.');}}>Cancel preview</button><button type="button" className="pc-btn gold" onClick={()=>{try{saveAppearance(draft);setSaved(draft);applyAppearance(draft,'admin');setNotice('Appearance saved on this browser.');}catch{setNotice('Unable to save browser settings.');}}}>Save appearance</button></div>
 <p role="status">{notice}</p><p>Preferences persist on this browser and origin. They do not publish to other devices or the separate public website.</p>
 </section>
}
