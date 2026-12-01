import React,{useEffect,useState} from 'react';
import {applyAppearance,loadAppearance,saveAppearance,resolveTheme,scopes,themes,type Appearance,type Scope} from './appearance';
export function AppearanceSettings(){
 const [saved,setSaved]=useState(loadAppearance);
 const [draft,setDraft]=useState<Appearance>(saved);
 const [scope,setScope]=useState<Scope>('all');
 const [notice,setNotice]=useState('');
 useEffect(()=>()=>applyAppearance(loadAppearance(),'admin'),[]);
 const preview=(next:Appearance,target:Scope)=>{setDraft(next);applyAppearance(next,target);setNotice('Preview only — save to keep these changes.');};
 const selected=resolveTheme(draft,scope);
 return <section className="akbs-appearance">
 <div className="akbs-appearance-head"><div><h2>Appearance</h2><p>Six coordinated themes for this CRM and its local portal routes.</p></div><span>Browser settings</span></div>
 <label>Apply to <select value={scope} onChange={e=>{const s=e.target.value as Scope;setScope(s);applyAppearance(draft,s);}}>{scopes.map(s=><option key={s} value={s}>{s==='all'?'All portals':s==='admin'?'Super Admin':s.charAt(0).toUpperCase()+s.slice(1)}</option>)}</select></label>
 <div className="akbs-theme-grid">{themes.map(t=><button type="button" key={t.id} aria-pressed={selected.id===t.id} className="akbs-theme-option" onClick={()=>preview({...draft,themes:scope==='all'?{all:t.id}:{...draft.themes,[scope]:t.id}},scope)}>
 <div className="akbs-theme-demo" style={{background:t.surface,color:t.text,borderColor:t.line}}><aside style={{background:t.panel}}><i style={{background:t.primary}}/><i/><i/><i/></aside><div><strong>AKBS CRM</strong><div className="akbs-theme-demo-cards">{['Leads','Projects','Customers'].map((n,i)=><div key={n} style={{background:t.panel,borderColor:t.line}}><small>{n}</small><b>{[17,8,12][i]}</b></div>)}</div><svg viewBox="0 0 180 36" aria-hidden="true"><path d="M0 32 L30 20 L60 26 L90 8 L120 18 L150 5 L180 12" fill="none" stroke={t.accent} strokeWidth="2"/></svg></div></div>
 <strong>{t.name}</strong><span>{t.light?'Light':'Dark'} · {selected.id===t.id?'Selected':'Preview'}</span><div className="akbs-theme-swatches">{[t.surface,t.panel,t.primary,t.accent].map(c=><i key={c} style={{background:c}}/>)}</div></button>)}</div>
 <label className="akbs-motion-option"><input type="checkbox" checked={draft.motion} onChange={e=>preview({...draft,motion:e.target.checked},scope)}/> Enable background and UI motion</label>
 <div className="akbs-appearance-actions"><button type="button" className="pc-btn" onClick={()=>preview({themes:{},motion:true},scope)}>Reset defaults</button><button type="button" className="pc-btn" onClick={()=>{setDraft(saved);applyAppearance(saved,'admin');setNotice('Preview cancelled.');}}>Cancel preview</button><button type="button" className="pc-btn gold" onClick={()=>{try{saveAppearance(draft);setSaved(draft);applyAppearance(draft,'admin');setNotice('Appearance saved on this browser.');}catch{setNotice('Unable to save browser settings.');}}}>Save appearance</button></div>
 <p role="status">{notice}</p><p>Preferences persist on this browser and origin. They do not publish to other devices or the separate public website.</p>
 </section>
}
