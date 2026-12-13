export const themes = [
 {id:'midnight',name:'Midnight Purple',surface:'#100f1c',panel:'#181728',raised:'#24243c',line:'#444664',text:'#f2f1fa',muted:'#b8b7ce',accent:'#bba7ff',primary:'#6945c9',light:false},
 {id:'ocean',name:'Ocean Blue',surface:'#0b192c',panel:'#142b43',raised:'#1d3955',line:'#456481',text:'#eff6ff',muted:'#b8cde5',accent:'#7dd3fc',primary:'#0369a1',light:false},
 {id:'emerald',name:'Poultry Emerald',surface:'#09251e',panel:'#14352c',raised:'#20483b',line:'#416d5d',text:'#ecfdf5',muted:'#b8d9ca',accent:'#6ee7b7',primary:'#047857',light:false},
 {id:'gold',name:'Royal Gold',surface:'#191714',panel:'#2b261d',raised:'#3a3225',line:'#6d5b40',text:'#fff8e7',muted:'#d9c9ad',accent:'#f4d477',primary:'#805517',light:false},
 {id:'cloud',name:'Cloud White',surface:'#eef2f7',panel:'#ffffff',raised:'#e1e8f0',line:'#9daec1',text:'#17233b',muted:'#42536b',accent:'#1d4ed8',primary:'#1d4ed8',light:true},
 {id:'graphite',name:'Graphite Pro',surface:'#18181b',panel:'#242429',raised:'#303038',line:'#52525b',text:'#fafafa',muted:'#c4c4cc',accent:'#5eead4',primary:'#0f766e',light:false},
 {id:'aurora',name:'Aurora Glass',surface:'#f0edf8',panel:'#ffffff',raised:'#e9e4f5',line:'#b9afce',text:'#241c37',muted:'#554b69',accent:'#6542b8',primary:'#6945c9',light:true},
 {id:'cyan',name:'SAVRDH Cyan Intelligence',surface:'#03090E',panel:'#071722',raised:'#0A2631',line:'#16404B',text:'#F5FAFF',muted:'#A5BECB',accent:'#00E5FF',primary:'#00BCD6',light:false}
] as const;
export type ThemeId = typeof themes[number]['id'];
export const scopes = ['all','admin','manager','employee','finance','customer','partner'] as const;
export type Scope = typeof scopes[number];
export const fonts = {system:'-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',jakarta:'"Plus Jakarta Sans","Segoe UI",sans-serif',inter:'Inter,Arial,sans-serif',segoe:'"Segoe UI",Arial,sans-serif',roboto:'Roboto,Arial,sans-serif',poppins:'Poppins,Arial,sans-serif',manrope:'Manrope,Arial,sans-serif',dm:'"DM Sans",Arial,sans-serif',outfit:'Outfit,Arial,sans-serif',arial:'Arial,sans-serif'} as const;
export type FontId=keyof typeof fonts;
export type Density='compact'|'comfortable'|'spacious';
export type MotionLevel='off'|'low'|'medium'|'premium';
export type NumberStyle='default'|'tabular'|'mono';
export type Appearance = { themes: Partial<Record<Scope,ThemeId>>; motion:boolean; bodyFont?:FontId; headingFont?:FontId; numeric?:NumberStyle; density?:Density; intensity?:MotionLevel; glow?:number; glass?:number; radius?:number; ambient?:boolean; eco?:boolean; accent?:string; sidebar?:'glass'|'solid' };
export const fontLabels:Record<FontId,string>={system:'Apple / System',jakarta:'Plus Jakarta Sans',inter:'Inter',segoe:'Segoe UI',roboto:'Roboto',poppins:'Poppins',manrope:'Manrope',dm:'DM Sans',outfit:'Outfit',arial:'Arial'};
const validFont=(v:unknown):FontId=>typeof v==='string'&&Object.prototype.hasOwnProperty.call(fonts,v)?v as FontId:'system';
const key='akbs.crm.appearance.v1';
export const accents=['#00E5FF','#00FFD5','#58B9FF','#B4A5FF'] as const;
const bounded=(v:unknown,min:number,max:number,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):fallback;
export const cinematic=(value:Appearance,scope:Scope):Appearance=>({...value,themes:scope==='all'?{all:'cyan'}:{...value.themes,[scope]:'cyan'},motion:true,intensity:'premium',density:'comfortable',bodyFont:'system',headingFont:'system',numeric:'tabular',glow:65,glass:72,radius:16,ambient:true,eco:false,accent:accents[0],sidebar:'glass'});
export const APPEARANCE_RECORD_KEY='akbs-appearance-v1';
export function normalizeAppearance(input:unknown):Appearance {
 try { const x=(input&&typeof input==='object'?input:{}) as Record<string,any>; const selected:Appearance['themes']={}; for(const s of scopes){ if(themes.some(t=>t.id===x.themes?.[s])) selected[s]=x.themes[s]; } return {themes:selected,motion:x.motion!==false,bodyFont:validFont(x.bodyFont),headingFont:validFont(x.headingFont),numeric:['default','tabular','mono'].includes(x.numeric)?x.numeric:'tabular',density:['compact','comfortable','spacious'].includes(x.density)?x.density:'compact',intensity:['off','low','medium','premium'].includes(x.intensity)?x.intensity:(x.motion===false?'off':'medium'),glow:bounded(x.glow,0,100,65),glass:bounded(x.glass,55,100,72),radius:bounded(x.radius,8,20,16),ambient:x.ambient!==false,eco:x.eco===true,accent:accents.includes(x.accent)?x.accent:accents[0],sidebar:x.sidebar==='solid'?'solid':'glass'}; } catch { return {themes:{},motion:true}; }
}
export function loadAppearance():Appearance {try{return normalizeAppearance(JSON.parse(localStorage.getItem(key)||'{}'));}catch{return normalizeAppearance({});}}
export function saveAppearance(value:Appearance){const normalized=normalizeAppearance(value);const serialized=JSON.stringify(normalized);localStorage.setItem(key,serialized);if(localStorage.getItem(key)!==serialized)throw new Error('Browser storage verification failed');return normalized;}
export function resolveTheme(value:Appearance,scope:Scope){ return themes.find(t=>t.id===(value.themes[scope]||value.themes.all))||themes[0]; }
export function applyAppearance(value:Appearance,scope:Scope){
 const t=resolveTheme(value,scope); const root=document.documentElement;
 root.style.setProperty('--goat-surface',t.surface);root.style.setProperty('--goat-panel',t.panel);root.style.setProperty('--goat-raised',t.raised);root.style.setProperty('--goat-line',t.line);root.style.setProperty('--goat-text',t.text);root.style.setProperty('--goat-muted',t.muted);root.style.setProperty('--goat-accent',t.accent);root.style.setProperty('--goat-primary',t.primary);
 root.dataset.akbsTheme=t.id; const intensity=value.eco?'off':value.intensity||(value.motion?'medium':'off'); root.dataset.akbsMotion=intensity==='off'?'off':'on';root.dataset.akbsIntensity=intensity;root.dataset.akbsDensity=value.density||'compact';root.dataset.akbsNumeric=value.numeric||'tabular';root.dataset.akbsAmbient=value.ambient===false||value.eco?'off':'on';root.dataset.akbsSidebar=value.sidebar||'glass';
 root.style.setProperty('--cyan-glow',String(bounded(value.glow,0,100,65)/100));root.style.setProperty('--cyan-glass',String(bounded(value.glass,55,100,72)/100));root.style.setProperty('--cyan-radius',bounded(value.radius,8,20,16)+'px');root.style.setProperty('--cyan-accent',accents.includes(value.accent as typeof accents[number])?value.accent!:accents[0]);
 const body=fonts[validFont(value.bodyFont)],heading=fonts[validFont(value.headingFont)];
 root.style.setProperty('--akbs-body-font',body);root.style.setProperty('--akbs-heading-font',heading);
 root.style.setProperty('--akbs-number-font',value.numeric==='mono'?'ui-monospace, SFMono-Regular, Consolas, monospace':body);
}
export function routeScope(path:string):Scope { return /^\/partner-(registration|portal)(\/|$)/.test(path)?'partner':/^\/customer-registration(\/|$)/.test(path)?'customer':'admin'; }
