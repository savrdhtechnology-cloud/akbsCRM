import { checkoutConfig, ownedPayableApplication, createAkbsCheckout, validApplication } from '../server/savrdh-pay.js';
import { getSalesReviewStatus, runSalesReview, setSalesReviewMode } from '../server/sales-review.js';
import { randomUUID } from 'node:crypto';
class SecurityError extends Error { status:number; retryAt?:string; constructor(message:string,status=400,retryAt?:string){super(message);this.status=status;this.retryAt=retryAt;} }
const STAFF_COOKIE='akbs_staff';
const portalCookie=(kind:string)=>`akbs_portal_${kind}`;
function workforceFeeState(row:any){
 const details=row?.details||row?.formData||{};
 const portal=details?.portal_form||details?.formData||{};
 const payment=portal?._initialPayment||details?._initialPayment||{};
 const application=String(row?.reference||row?.appId||row?.applicationId||'').trim();
 const required=/^AKBS-\d{4}-\d{6}$/.test(application);
 const explicit=String(row?.feeStatus||row?.paymentStatus||row?.fee_status||row?.payment_status||'').trim().toUpperCase();
 const embedded=String(payment?.verificationStatus||payment?.status||'').trim().toUpperCase();
 const feeStatus=explicit||embedded||(required?'PENDING':'NOT_REQUIRED');
 const amount=Number(row?.feeAmount??row?.payable??row?.amount??payment?.amount??0);
 return {application,required,feeStatus,amount:Number.isFinite(amount)?amount:0};
}
async function syncWorkforceLead(row:any){
 const url=(process.env.AKBS_WORKFORCE_SYNC_URL||'').trim();
 const token=(process.env.AKBS_WORKFORCE_SYNC_TOKEN||'').trim();
 if(!url||!token||!row?.id)return {ok:false,skipped:true};
 const details=row.details||row.formData||{};
 const portal=details.portal_form||details.formData||{};
 const d={...details,...portal};
 const fee=workforceFeeState(row);
 const payload={
  lead_id:String(row.id||row.leadId||''),
  application_reference:fee.application,
  fee_required:fee.required,
  fee_status:fee.feeStatus,
  fee_amount:fee.amount,
  name:String(row.name||row.customerName||d.fullName||'').trim(),
  email:String(row.email||d.email||'').trim(),
  phone:String(row.phone||row.mobileNumber||d.mobileNumber||'').trim(),
  company:'AKBS Poultry Farming Private Limited',
  city:String(d.villageOrCity||d.village||d.city||row.location||'').trim(),
  state:String(d.state||'').trim(),
  location:String(row.location||'').trim(),
  source:String(row.source||(row.appId?'CUSTOMER_PORTAL':'AKBS CRM')),
  notes:String(row.message||'').trim(),
  email_consent:Boolean(d.communicationConsentAccepted||d.emailConsent||false),
  whatsapp_consent:Boolean(d.communicationConsentAccepted||d.whatsappConsent||false),
  tags:['akbs-crm',String(row.source||'lead').toLowerCase()]
 };
 if(!payload.name||(!payload.email&&!payload.phone))return {ok:false,skipped:true};
 const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','x-akbs-sync-token':token},body:JSON.stringify(payload),signal:AbortSignal.timeout(12000),cache:'no-store'});
 const body=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(String(body?.error||'Workforce sync failed'));
 return body;
}

function checkOrigin(req:any){const origin=req.headers.origin;const host=req.headers.host;let value:URL;try{value=new URL(origin);}catch{throw new SecurityError('Request origin is not allowed.',403);}const production=process.env.NODE_ENV==='production';const allowed=(process.env.AKBS_ALLOWED_ORIGINS||'https://crm.akbspoultry.com').split(',').map((s:string)=>s.trim());if(!production)allowed.push('http://localhost:3000','http://127.0.0.1:3000');if(!allowed.includes(value.origin)||value.host!==host||req.headers['sec-fetch-site']==='cross-site')throw new SecurityError('Request origin is not allowed.',403);}
async function readBody(req:any,max=65536){if(!String(req.headers['content-type']||'').startsWith('application/json'))throw new SecurityError('JSON content required.',415);let data=req.body;if(data===undefined){let n=0;const chunks:Buffer[]=[];for await(const chunk of req){const b=Buffer.from(chunk);n+=b.length;if(n>max)throw new SecurityError('Request too large.',413);chunks.push(b);}data=Buffer.concat(chunks).toString('utf8');}const raw=typeof data==='string'?data:JSON.stringify(data);if(Buffer.byteLength(raw||'')>max)throw new SecurityError('Request too large.',413);try{const parsed=typeof data==='string'?JSON.parse(data):data;if(!parsed||Array.isArray(parsed)||typeof parsed!=='object')throw Error();return parsed;}catch{throw new SecurityError('Invalid JSON.');}}
function cookie(req:any,name:string){const value=String(req.headers.cookie||'').split(';').map((s:string)=>s.trim()).find((s:string)=>s.startsWith(name+'='))?.slice(name.length+1)||'';return /^[a-f0-9]{64}$/.test(value)?value:'';}
function setCookie(res:any,name:string,token:string,maxAge=1800){res.setHeader('Set-Cookie',`${name}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${process.env.NODE_ENV==='production'?'; Secure':''}`);}
function send(res:any,status:number,data:any){res.statusCode=status;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.end(JSON.stringify(data));}
async function upstream(fn:string,body:any,edge=false){const url=process.env.AKBS_SUPABASE_URL||process.env.VITE_SUPABASE_URL||'https://ldffgetuzoeupuhoaubn.supabase.co';const key=process.env.AKBS_SUPABASE_PUBLISHABLE_KEY||process.env.VITE_SUPABASE_PUBLISHABLE_KEY||process.env.VITE_SUPABASE_ANON_KEY||'sb_publishable_KzdI4K0qLXgi3MhA5GXPhg_6f5vB8By';const response=await fetch(`${url}/${edge?'functions/v1':'rest/v1/rpc'}/${fn}`,{method:'POST',headers:{apikey:key,'Content-Type':'application/json','x-request-id':randomUUID()},body:JSON.stringify(body),signal:AbortSignal.timeout(25000),cache:'no-store'});const out=await response.json().catch(()=>({error:'Unable to process request.'}));if(!response.ok){const msg=String(out.message||out.error||'');if(/unauthorized|session.*expired|sign in/i.test(msg))throw new SecurityError('Your session has expired. Please sign in.',401);if(/access|forbidden|permission/i.test(msg))throw new SecurityError('You do not have permission for this action.',403);if(edge&&typeof out.error==='string')throw new SecurityError(out.error.slice(0,200),[400,404,409,422,429,502,503].includes(response.status)?response.status:400,out.retryAt);throw new SecurityError('Unable to process this request. Check your input and try again.',response.status===429?429:400);}if(out?.error)throw new SecurityError(String(out.error).slice(0,200),Number(out.status)||400,out.retryAt);return out;}
const staffServices=new Set(['akbs_dpr_workspace','akbs_goatry_dpr_workspace','akbs_delete_portal_account','akbs_staff_login_issue','akbs_crm_email_admin_get','akbs_crm_email_admin_save','akbs_crm_email_admin_test','akbs_crm_email_admin_delete_template','akbs_crm_workspace','akbs_crm_website_analytics','akbs_soft_quotation_workspace','akbs_fee_staff','akbs_fee_events_staff','akbs_fee_transactions_staff','akbs_payment_accounts_staff','akbs_send_approved_soft_quotation_email','akbs-admin-payment-qr-upload','akbs-fee-reminder-email','akbs_crm_partner_access','akbs_crm_partner_remove','akbs_incomplete_applications','akbs-staff-payment-receipt','akbs-payment-proof-view']);
const portalServices=new Set(['akbs_portal_otp_send','akbs_portal_otp_verify','akbs_portal_custom','akbs_portal_draft_save','akbs_portal_draft_load','akbs_portal_draft_delete','akbs_portal_timeline','akbs-customer-payment-proof','akbs-customer-payment-receipt']);
export default async function handler(req:any,res:any){const requestId=randomUUID();res.setHeader('X-Request-ID',requestId);try{if(req.method!=='POST')throw new SecurityError('Method not allowed.',405);checkOrigin(req);const body=await readBody(req,4200000);const {service,...data}=body;const wantsPrivateMac=service==='akbs_crm_workspace'&&data.p_action==='login'&&data.remember_this_mac===true&&typeof req.headers['user-agent']==='string'&&/Macintosh/.test(req.headers['user-agent'])&&/Chrome\//.test(req.headers['user-agent'])&&!/Mobile|Edg\//.test(req.headers['user-agent'])&&String(data.p_data?.login||'').trim().toLowerCase()==='admin@akbspoultry.com';delete data.remember_this_mac;if(typeof service!=='string'||(!staffServices.has(service)&&!portalServices.has(service)&&service!=='akbs_fee_public_config'&&service!=='akbs_gemini_connection'&&service!=='akbs_savrdh_checkout'))throw new SecurityError('Unsupported operation.');if(service==='akbs_savrdh_checkout'){
 const token=cookie(req,portalCookie('customer'));
 if(!token)throw new SecurityError('Please verify your email OTP.',401);
 const snapshot=await upstream('akbs_portal_custom',{p_action:'snapshot',p_kind:'customer',p_session_token:token,p_data:{}});
 if(snapshot?.enrolled!==true)throw new SecurityError('Customer access required.',403);
 const config=checkoutConfig();
 if(data.action==='ready'){
  if(!config){send(res,200,{enabled:false});return;}
  const fee=await upstream('akbs_fee_public_config',{});
  const basePaise=Math.round(Number(fee?.payableFee)*100);
  if(!Number.isSafeInteger(basePaise)||basePaise<=0){send(res,200,{enabled:false});return;}
  const gstPaise=Math.round(basePaise*config.gst/100);
  send(res,200,{enabled:true,basePaise,gstPaise,gstPercent:config.gst,totalPaise:basePaise+gstPaise});return;
 }
 if(data.action!=='create'||!validApplication(data.applicationId)||data.feeAccepted!==true||data.paymentDeclarationAccepted!==true)throw new SecurityError('Confirm your application and fee terms.');
 if(!config)throw new SecurityError('Online checkout is not available yet. Use the official bank payment option.',503);
 const app=ownedPayableApplication(snapshot,data.applicationId);
 if(!app)throw new SecurityError('Application is not eligible for checkout. Check your payment status.',409);
 const fee=await upstream('akbs_fee_public_config',{});
 const amount=Math.round(Number(fee?.payableFee)*100);
 if(!Number.isSafeInteger(amount)||amount<=0)throw new SecurityError('Fee configuration unavailable.',503);
 try{send(res,200,await createAkbsCheckout(app.appId,amount,{name:snapshot.profile?.name,email:snapshot.profile?.email},config));}
 catch{throw new SecurityError('Unable to open Savrdh Pay. Check the fee configuration or contact AKBS support. Do not make a second payment.',503);}
 return;
}
if(service==='akbs_dpr_workspace'||service==='akbs_goatry_dpr_workspace'){
 const token=cookie(req,STAFF_COOKIE);
 if(!token)throw new SecurityError('Please sign in.',401);
 const me=await upstream('akbs_crm_workspace',{p_action:'me',p_data:{},p_token:token});
 if(me?.user?.role!=='ADMIN'||me?.user?.active===false||me?.user?.must_change_password)throw new SecurityError('Super Admin access required.',403);
}
if(service==='akbs_gemini_connection'){
 const token=cookie(req,STAFF_COOKIE);
 if(!token)throw new SecurityError('Please sign in.',401);
 const me=await upstream('akbs_crm_workspace',{p_action:'me',p_data:{},p_token:token});
 if(me?.user?.role!=='ADMIN'||me?.user?.active===false||me?.user?.must_change_password)throw new SecurityError('Super Admin access required.',403);
 const key=(process.env.GEMINI_API_KEY||'').trim();
 const model=(process.env.GEMINI_MODEL||'gemini-3.8-flash').trim();
 if(!/^gemini-[a-zA-Z0-9.-]+$/.test(model))throw new SecurityError('Invalid server model configuration.',503);
 if(data.action==='sales-review-status'){
  const status=await getSalesReviewStatus().catch(()=>{throw new SecurityError('Sales review database status unavailable. Check worker token and database configuration.',503);});
  send(res,200,{status});
  return;
 }
 if(data.action==='sales-review-mode'){
  if(typeof data.enabled!=='boolean')throw new SecurityError('Choose Ready or Standby.');
  try{await setSalesReviewMode(data.enabled);}
  catch{throw new SecurityError('Unable to change workforce mode.',503);}
  let processed=0;
  let retryPending=false;
  if(data.enabled){
   try{processed=await runSalesReview()?1:0;}
   catch{retryPending=true;}
  }
  send(res,200,{status:await getSalesReviewStatus().catch(()=>null),processed,retryPending});
  return;
 }
 if(data.action==='sales-review-next'){
  try{send(res,200,{reviewed:await runSalesReview()});}catch{throw new SecurityError('Gemini sales review failed; queued for retry.',503);}return;
 }
 if(data.action==='sales-review'){
  const id=typeof data.leadId==='string'?data.leadId:'';
  if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))throw new SecurityError('Select a CRM lead.');
  try{send(res,200,{reviewed:await runSalesReview(id)});}
  catch{throw new SecurityError('Gemini sales review is pending retry.',503);}
  return;
 }
 if(data.action==='manager-summary'){
  if(!key)throw new SecurityError('Gemini key not configured.',503);
  const question=typeof data.question==='string'?data.question.trim().slice(0,500):'';
  if(!question)throw new SecurityError('Enter a question.');
  const allowed=['openLeads','customers','activeTasks','overdueTasks','proposals','financing','siteVisits','activeStaff','workforceTasks','completedTasks','duplicateLeads'];
  const facts:Record<string,unknown>={};
  for(const k of allowed){const n=data.facts?.[k];if(typeof n==='number'&&Number.isSafeInteger(n)&&n>=0)facts[k]=n;}
  const rs=data.facts?.reviewStatus;
  if(rs&&typeof rs==='object'){facts.reviewStatus=Object.fromEntries(['enabled','running','queued','completed'].filter(k=>typeof rs[k]==='boolean'||(typeof rs[k]==='number'&&Number.isSafeInteger(rs[k])&&rs[k]>=0)).map(k=>[k,rs[k]]));}
  const prompt='Answer the administrator in the language of the question. Use only supplied CRM aggregate counts, which are a client snapshot and may not be current. Never invent records, revenue, actions or claim you executed anything. Explain when information is missing. Do not provide lending or financial decisions. Question: '+question+'\\nSnapshot: '+JSON.stringify(facts);
  const candidates=[process.env.AKBS_SALES_REVIEW_MODEL||'gemini-3.5-flash-lite','gemini-2.5-flash-lite'];
  const deadline=Date.now()+22000;
  for(const candidate of new Set(candidates)){
   if(!/^gemini-[a-zA-Z0-9.-]+$/.test(candidate)||Date.now()>=deadline)continue;
   try{
    const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+candidate+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:1024}}),signal:AbortSignal.timeout(Math.min(11000,Math.max(1,deadline-Date.now())))});
    if(!response.ok)continue;
    const result=await response.json();
    const answer=(result?.candidates?.[0]?.content?.parts||[]).filter((p:any)=>!p.thought&&typeof p.text==='string').map((p:any)=>p.text).join('').trim();
    if(answer){send(res,200,{answer:answer.slice(0,6000),model:candidate});return;}
   }catch{}
  }
  throw new SecurityError('AI manager generation unavailable. CRM records are still accessible in workflow details.',503);
 }
 if(data.action==='status'){send(res,200,{configured:!!key,model});return;}
 if(!['test','models'].includes(data.action))throw new SecurityError('Unsupported Gemini action.');
 if(!key)throw new SecurityError('Set GEMINI_API_KEY in server environment first.',503);
 const start=Date.now(),base='https://generativelanguage.googleapis.com/v1beta/models';
 const headers={'Content-Type':'application/json','x-goog-api-key':key};
 const request=async(url:string,init:RequestInit={},limit=5000)=>{
  try{return await fetch(url,{...init,headers,signal:AbortSignal.timeout(Math.max(1,Math.min(limit,32000-(Date.now()-start)))),cache:'no-store'});}
  catch(e){console.warn('AKBS Gemini transport failure',{requestId,name:e instanceof Error?e.name:'Unknown'});throw new SecurityError('Gemini network request failed or timed out. Retry shortly.',502);}
 };
 const list=async()=>{
  const out=await request(base+'?pageSize=100');
  if(!out.ok)throw new SecurityError('Gemini model discovery failed (HTTP '+out.status+').',out.status===429?429:502);
  const body=await out.json();
  return (Array.isArray(body.models)?body.models:[]).filter((m:any)=>typeof m.name==='string'&&/^models\/gemini-[a-zA-Z0-9.-]+$/.test(m.name)&&m.supportedGenerationMethods?.includes('generateContent')&&!/(image|audio|live|tts|robotics|transcribe|computer-use|nano-banana|omni)/i.test(m.name)).map((m:any)=>m.name.slice(7)) as string[];
 };
 if(data.action==='models'){send(res,200,{configured:true,model,models:await list()});return;}
 const requested=typeof data.model==='string'?data.model:model;
 if(!/^gemini-[a-zA-Z0-9.-]+$/.test(requested))throw new SecurityError('Invalid Gemini model.');
 const models=await list();
 const stableFlashModels=models.filter(m=>/^gemini-[\d.]+-flash(?:-lite)?$/.test(m))
  .sort((a,b)=>b.localeCompare(a,'en',{numeric:true}));
 const liteModels=stableFlashModels.filter(m=>m.endsWith('-lite'));
 const choices=[...new Set([requested,...liteModels,...stableFlashModels,...models.filter(m=>m.includes('flash'))])]
  .filter(m=>models.includes(m)).slice(0,4);
 if(!choices.length)throw new SecurityError('No supported generation model found for this project.',503);
 const attempts:{model:string;status:number|string}[]=[];
 for(const candidate of choices){
  if(Date.now()-start>=31000)break;
  const thinkingConfig=/^gemini-3(?:\.\d+)?-flash/.test(candidate)?{thinkingLevel:'low'}:undefined;
  const body=JSON.stringify({
   contents:[{parts:[{text:'Reply with exactly: AKBS connection OK'}]}],
   generationConfig:{maxOutputTokens:512,thinkingConfig}
  });
  let response:Response;
  try{
   response=await request(base+'/'+candidate+':generateContent',{method:'POST',body},7500);
  }catch{
   attempts.push({model:candidate,status:'timeout or network error'});
   continue;
  }
  attempts.push({model:candidate,status:response.status});
  if(response.ok){
   const result=await response.json().catch(()=>null);
   const answer=Array.isArray(result?.candidates?.[0]?.content?.parts)?result.candidates[0].content.parts.filter((p:any)=>!p?.thought&&typeof p?.text==='string').map((p:any)=>p.text).join('').trim():'';
   if(answer){
    send(res,200,{configured:true,connected:true,model:candidate,requestedModel:requested,fallback:candidate!==requested,attempts,latencyMs:Date.now()-start,response:answer.slice(0,200)});
    return;
   }
   attempts[attempts.length-1].status='no visible text';
   continue;
  }
  console.warn('AKBS Gemini test attempt',{requestId,model:candidate,status:response.status});
  if(response.status===401||response.status===403)throw new SecurityError('Gemini authentication or permission failed.',502);
  if(![400,404,429,500,502,503,504].includes(response.status))throw new SecurityError('Gemini rejected the test (HTTP '+response.status+').',502);
 }
 const quotaLimited=attempts.some(attempt=>attempt.status===429);
 const details=attempts.map(({model,status})=>model+' ('+status+')').join(', ');
 throw new SecurityError((quotaLimited?'Gemini quota or rate limit reached. ':'Gemini generation failed. ')+details,quotaLimited?429:503);
}delete data.p_token;delete data.p_session_token;delete data.token;delete data.sessionToken;delete data.staffToken;let cookieName='';const edge=service.includes('-');if(staffServices.has(service)){cookieName=STAFF_COOKIE;const token=cookie(req,cookieName);const publicAction=service==='akbs_crm_workspace'&&data.p_action==='login';if(!token&&!publicAction)throw new SecurityError('Please sign in.',401);if(['akbs-staff-payment-receipt','akbs-payment-proof-view'].includes(service))data.staffToken=token;else if(edge)data.token=token;else data.p_token=token;}else if(portalServices.has(service)){const kind=edge?'customer':data.p_kind;if(!['customer','partner'].includes(kind))throw new SecurityError('Invalid portal.');cookieName=portalCookie(kind);const token=cookie(req,cookieName);if(!token&&!['akbs_portal_otp_send','akbs_portal_otp_verify'].includes(service))throw new SecurityError('Please verify your email OTP.',401);if(edge)data.sessionToken=token;else if(!service.includes('_otp_'))data.p_session_token=token;}const out=wantsPrivateMac?await upstream('akbs_staff_private_mac_login',{p_data:data.p_data}):await upstream(service==='akbs-staff-payment-receipt'?'akbs-customer-payment-receipt':service,data,edge);
if(service==='akbs_fee_staff'&&data.p_action==='verify'&&data.p_data?.leadId&&Array.isArray(out?.rows)){
  const feeRow=out.rows.find((x:any)=>String(x.leadId||'')===String(data.p_data.leadId||''));
  if(feeRow){
    try{await syncWorkforceLead({...feeRow,id:feeRow.leadId,name:feeRow.customerName,reference:feeRow.applicationId,feeStatus:feeRow.status,feeAmount:feeRow.amount,source:'CUSTOMER_PORTAL'});}
    catch(e){console.error('AKBS workforce fee-status sync failed',e instanceof Error?e.message:'unknown');}
  }
}
if(service==='akbs_crm_workspace'&&data.p_action==='lead_create'&&out?.lead){
  if(out.lead.id) await runSalesReview(out.lead.id).catch(() => console.warn('AKBS automatic sales review pending'));
  try{await syncWorkforceLead(out.lead);}catch(e){console.error('AKBS workforce lead-create sync failed',e instanceof Error?e.message:'unknown');}
}
if(service==='akbs_crm_workspace'&&data.p_action==='snapshot'&&data.p_data?.workforce_sync===true&&Array.isArray(out?.leads)){
  const results=await Promise.allSettled(out.leads.map((lead:any)=>syncWorkforceLead(lead)));
  out.workforce_sync={attempted:out.leads.length,failed:results.filter((x:any)=>x.status==='rejected').length};
}
if(service==='akbs_portal_custom'&&data.p_action==='submit'&&out?.submittedId&&Array.isArray(out?.applications)){
  const submitted=out.applications.find((x:any)=>String(x.appId||x.reference||x.id||'')===String(out.submittedId));
  if(submitted){
    await runSalesReview(undefined,String(out.submittedId)).catch(() => console.warn('AKBS automatic portal sales review pending'));
    try{await syncWorkforceLead(submitted);}catch(e){console.error('AKBS workforce customer-submit sync failed',e instanceof Error?e.message:'unknown');}}
}
const nextToken=out.token||out.sessionToken;if(nextToken){if(!/^[a-f0-9]{64}$/.test(nextToken))throw new SecurityError('Invalid session response.',502);setCookie(res,cookieName,nextToken,wantsPrivateMac&&out.private_mac_session===true?30*86400:1800);delete out.private_mac_session;delete out.token;delete out.sessionToken;out.authenticated=true;}delete out.temporary_credential;delete out.password;delete out.password_hash;if(data.p_action==='logout')setCookie(res,cookieName,'',0);send(res,200,out);}catch(e){const err=e instanceof SecurityError?e:new SecurityError('Unable to process this request.',500);send(res,err.status,{error:err.message,status:err.status,requestId,...(err.retryAt?{retryAt:err.retryAt}:{})});}}
export const config={api:{bodyParser:{sizeLimit:'4mb'}}};
