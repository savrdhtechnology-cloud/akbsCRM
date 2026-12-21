import {expect,test,vi,afterEach} from 'vitest';
import {checkoutConfig,ownedPayableApplication,orderDestination,createAkbsCheckout} from '../server/savrdh-pay';
const app='AKBS-2026-000049';
const id='8e4b5c28-f0be-49fc-ae8b-35151f01cb7d';
const origin='https://pay.savrdhtechnologies.com/pay/'+id;
const plan='AKBS_INITIAL_FEE';
const order={id,customer_external_id:app,idempotency_key:'akbs:'+app,product_code:'AKBS',plan_code:plan,currency:'INR',amount_paise:299900,subtotal_paise:299900,metadata:{purpose:'akbs_registration_fee',application_id:app},state:'CREATED',checkout_url:origin,status_url:origin+'/status'};
const cfg={key:'sp_live_test',plan,gst:0};
afterEach(()=>vi.unstubAllGlobals());
test('requires explicit enablement, merchant key, AKBS plan and GST configuration',()=>{
 expect(checkoutConfig({})).toBeNull();
 expect(checkoutConfig({AKBS_SAVRDH_PAY_ENABLED:'true',AKBS_SAVRDH_PAY_MERCHANT_ROUTING_VERIFIED:'true',AKBS_SAVRDH_PAY_API_KEY:'sp_live_test',AKBS_SAVRDH_PAY_PLAN_CODE:plan,AKBS_SAVRDH_PAY_GST_PERCENT:'0'})).toEqual(cfg);
 expect(checkoutConfig({AKBS_SAVRDH_PAY_ENABLED:'true',AKBS_SAVRDH_PAY_MERCHANT_ROUTING_VERIFIED:'true',AKBS_SAVRDH_PAY_API_KEY:'sp_live_test',AKBS_SAVRDH_PAY_PLAN_CODE:'ARTHIQ_PERSONAL',AKBS_SAVRDH_PAY_GST_PERCENT:'0'})).toBeNull();
});
test('only a submitted application owned by the enrolled account can checkout',()=>{
 const snap={enrolled:true,applications:[{appId:app,formData:{}}]};
 expect(ownedPayableApplication(snap,app)).toBeTruthy();
 expect(ownedPayableApplication(snap,'AKBS-2026-000050')).toBeNull();
 expect(ownedPayableApplication({...snap,enrolled:false},app)).toBeNull();
 expect(ownedPayableApplication({enrolled:true,applications:[{appId:app,formData:{_initialPayment:{verificationStatus:'VERIFIED'}}}]},app)).toBeNull();
});
test('rejects wrong product, amount, owner, application metadata and untrusted redirect',()=>{
 for(const bad of [{product_code:'ARTHIQ'},{amount_paise:300000},{customer_external_id:'OTHER'},{metadata:{}},{checkout_url:'https://example.com/pay/'+id}])
  expect(orderDestination({...order,...bad},app,plan,299900,299900)).toBeNull();
 expect(orderDestination(order,app,plan,299900,299900)).toEqual({url:origin,statusOnly:false});
 expect(orderDestination({...order,state:'PENDING'},app,plan,299900,299900)).toEqual({url:origin+'/status',statusOnly:true});
 expect(orderDestination({...order,state:'PAID'},app,plan,299900,299900)).toEqual({url:origin+'/status',statusOnly:true});
});
test('refuses mismatched provider catalog before creating an order',async()=>{
 const fetcher=vi.fn(async()=>new Response(JSON.stringify({data:[{code:plan,product_code:'AKBS',currency:'INR',amount_paise:300000}]})));
 vi.stubGlobal('fetch',fetcher);
 await expect(createAkbsCheckout(app,299900,{},cfg)).rejects.toThrow('amount out of sync');
 expect(fetcher).toHaveBeenCalledTimes(1);
});
test('uses server-side exact fee, approved host and deterministic application idempotency',async()=>{
 const fetcher=vi.fn(async(url:string,opts:any)=>new Response(JSON.stringify(url.endsWith('/plans')?{data:[{code:plan,product_code:'AKBS',currency:'INR',amount_paise:299900}]}:order)));
 vi.stubGlobal('fetch',fetcher);
 await expect(createAkbsCheckout(app,299900,{},cfg)).resolves.toEqual({url:origin,statusOnly:false});
 const payload=JSON.parse(fetcher.mock.calls[1][1].body);
 expect(payload.idempotency_key).toBe('akbs:'+app);
 expect(payload.return_url).toBe('https://crm.akbspoultry.com/customer-registration?payment=return&application='+app);
 expect(payload.customer.external_id).toBe(app);
});

test('18% GST is added to the exact configured base fee',async()=>{const fetcher=vi.fn(async(url:string)=>new Response(JSON.stringify(url.endsWith('/plans')?{data:[{code:plan,product_code:'AKBS',currency:'INR',amount_paise:299900}]}:{...order,amount_paise:353882})));vi.stubGlobal('fetch',fetcher);await expect(createAkbsCheckout(app,299900,{}, {...cfg,gst:18})).resolves.toEqual({url:origin,statusOnly:false});});
