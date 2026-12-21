const ORIGIN = 'https://pay.savrdhtechnologies.com';
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const validApplication = (value: unknown): value is string => typeof value === 'string' && /^AKBS-\d{4}-\d{6}$/.test(value);
export function checkoutConfig(env = process.env) {
 const rate = env.AKBS_SAVRDH_PAY_GST_PERCENT;
 const gst = rate && /^\d+(\.\d+)?$/.test(rate) ? Number(rate) : NaN;
 const plan = (env.AKBS_SAVRDH_PAY_PLAN_CODE || '').trim().toUpperCase();
 const key = (env.AKBS_SAVRDH_PAY_API_KEY || '').trim();
 if (env.AKBS_SAVRDH_PAY_ENABLED !== 'true' || env.AKBS_SAVRDH_PAY_MERCHANT_ROUTING_VERIFIED !== 'true' || !key.startsWith('sp_live_') || !/^AKBS_[A-Z0-9_]+$/.test(plan) || !Number.isFinite(gst) || gst > 100) return null;
 return {gst, plan, key};
}
export function ownedPayableApplication(snapshot: any, appId: string) {
 if (!validApplication(appId) || snapshot?.enrolled !== true || !Array.isArray(snapshot.applications)) return null;
 const app = snapshot.applications.find((a:any) => a.appId === appId);
 if (!app || (app.formData?._initialPayment && String(app.formData._initialPayment.verificationStatus||'').toUpperCase() !== 'REJECTED')) return null;
 return app;
}
export function orderDestination(order: any, appId: string, plan: string, amount: number, subtotal: number) {
 if (!order || typeof order.id !== 'string' || !UUID.test(order.id) ||
  order.customer_external_id !== appId || order.idempotency_key !== 'akbs:'+appId ||
  order.product_code !== 'AKBS' || order.plan_code !== plan || order.currency !== 'INR' ||
  order.amount_paise !== amount || order.subtotal_paise !== subtotal ||
  order.metadata?.purpose !== 'akbs_registration_fee' || order.metadata?.application_id !== appId) return null;
 const statusOnly = order.state !== 'CREATED';
 const expected = ORIGIN+'/pay/'+order.id+(statusOnly?'/status':'');
 try {
  const url = new URL(statusOnly?order.status_url:order.checkout_url);
  if(url.href!==expected || url.username || url.password) return null;
  return {url:expected, statusOnly};
 } catch { return null; }
}
export async function createAkbsCheckout(appId: string, amount: number, profile: {name?:string;email?:string}, config = checkoutConfig()) {
 if (!config || !validApplication(appId) || !Number.isSafeInteger(amount) || amount <= 0) throw new Error('Checkout unavailable');
 const request = async (path: string, body?: object) => {
  const response = await fetch(ORIGIN+'/api/v1'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+config.key,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!response.ok) throw new Error('Payment provider unavailable');
  return response.json();
 };
 const catalog = await request('/plans');
 const plan = Array.isArray(catalog.data) && catalog.data.find((p:any)=>p.code===config.plan && p.product_code==='AKBS' && p.currency==='INR');
 const subtotal = Number(plan?.amount_paise);
 if (!Number.isSafeInteger(subtotal) || subtotal <= 0 || subtotal!==amount) throw new Error('Payment amount out of sync');
 const order = await request('/orders',{plan_code:config.plan,customer:{external_id:appId,name:profile.name,email:profile.email},idempotency_key:'akbs:'+appId,return_url:'https://crm.akbspoultry.com/customer-registration?payment=return&application='+encodeURIComponent(appId),metadata:{purpose:'akbs_registration_fee',application_id:appId}});
 const total = subtotal + Math.round(subtotal * config.gst / 100);
 const destination = orderDestination(order,appId,config.plan,total,subtotal);
 if (!destination) throw new Error('Invalid checkout order');
 return destination;
}
