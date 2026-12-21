import React from 'react';
import {afterEach,beforeEach,expect,test,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {PortalAccess,usePortal} from '../src/components/PortalAccess';
import {ApplicationProgressTimeline} from '../src/components/ApplicationProgressTimeline';
import {RegistrationConsentDialog} from '../src/components/RegistrationConsentDialog';
import type {ProgressStage} from '../src/lib/applicationProgress';
let authenticated=false,enrolled=true,failEnrollment=false;let calls:any[]=[];
const snap=()=>({enrolled,profile:{name:'Test Farmer',email:'test@example.invalid'},applications:[]});
beforeEach(()=>{sessionStorage.clear();localStorage.clear();authenticated=false;enrolled=true;failEnrollment=false;calls=[];vi.stubGlobal('fetch',vi.fn(async(_url,o)=>{const b=JSON.parse(o.body);calls.push(b);let data:any={},status=200;
 if(b.service==='akbs_portal_otp_send')data={ok:true};
 else if(b.service==='akbs_portal_otp_verify'){authenticated=true;data={authenticated:true};}
 else if(!authenticated){status=401;data={error:'Sign in',status};}
 else if(b.p_action==='logout'){authenticated=false;data={ok:true};}
 else if(b.p_action==='enroll'){if(failEnrollment){status=400;data={error:'Enrollment unavailable'};}else{enrolled=true;data=snap();}}
 else data=snap();return new Response(JSON.stringify(data),{status});}));});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
function Private(){const p=usePortal();return <><p>PRIVATE APPLICATION</p><button onClick={()=>p.signOut()}>Sign out</button></>}
async function otp(){fireEvent.change(await screen.findByLabelText('Email address'),{target:{value:'test@example.invalid'}});fireEvent.click(screen.getByRole('button',{name:'Send email OTP'}));fireEvent.change(await screen.findByLabelText('6-digit OTP'),{target:{value:'123456'}});fireEvent.click(screen.getByRole('button',{name:'Verify OTP & continue'}));}
test.each(['customer','partner'] as const)('%s stays locked without a server session',async kind=>{sessionStorage.setItem('akbs.portal.custom.emailotp.v1',JSON.stringify({token:'forged',kind}));render(<PortalAccess kind={kind}><Private/></PortalAccess>);await screen.findByRole('heading',{name:'Welcome back'});expect(screen.queryByText('PRIVATE APPLICATION')).toBeNull();});
test('OTP login restores cookie session and logout locks portal',async()=>{const v=render(<PortalAccess kind="customer"><Private/></PortalAccess>);await otp();await screen.findByText('PRIVATE APPLICATION');expect(sessionStorage.length).toBe(0);v.unmount();render(<PortalAccess kind="customer"><Private/></PortalAccess>);await screen.findByText('PRIVATE APPLICATION');fireEvent.click(screen.getByText('Sign out'));await screen.findByRole('heading',{name:'Welcome back'});expect(authenticated).toBe(false);});
test('verified email cannot open form until signup succeeds',async()=>{enrolled=false;failEnrollment=true;render(<PortalAccess kind="partner"><Private/></PortalAccess>);await otp();fireEvent.change(await screen.findByLabelText('Full name'),{target:{value:'Test Farmer'}});fireEvent.click(screen.getByRole('checkbox'));fireEvent.click(screen.getByRole('button',{name:'Complete signup & continue'}));await screen.findByText('Enrollment unavailable');expect(screen.queryByText('PRIVATE APPLICATION')).toBeNull();failEnrollment=false;fireEvent.click(screen.getByRole('button',{name:'Complete signup & continue'}));await screen.findByText('PRIVATE APPLICATION');});

test.each(['customer','partner'] as const)('%s access does not inherit authenticated theme selectors',async kind=>{
 const {container}=render(<PortalAccess kind={kind}><Private/></PortalAccess>);
 await screen.findByRole('heading',{name:'Welcome back'});
 expect(container.querySelector('.akbs-portal-access')).not.toBeNull();
 expect(container.querySelector('.akbs-self-service')).toBeNull();
 expect(screen.getByRole('button',{name:kind==='customer'?'Existing Customer':'Existing Partner'}).getAttribute('aria-pressed')).toBe('true');
 await otp();
 await screen.findByText('PRIVATE APPLICATION');
 expect(container.querySelector('.akbs-portal-access')).toBeNull();
 expect(container.querySelector('.akbs-self-service')).not.toBeNull();
});

test.each(['customer','partner'] as const)('%s uses canonical public website navigation',async kind=>{
 render(<PortalAccess kind={kind}><Private/></PortalAccess>);
 await screen.findByRole('heading',{name:'Welcome back'});
 expect(screen.getByRole('link',{name:'Back to website'}).getAttribute('href')).toBe('https://www.akbspoultry.com/');
 expect(screen.getByRole('link',{name:'Send an inquiry'}).getAttribute('href')).toBe('https://www.akbspoultry.com/#contact');
});

test('mobile compact registration progress preserves stage navigation and locked states',()=>{
 const stages:ProgressStage[]=[
   {id:'basic',title:'Basic Details',percentage:100,status:'completed'},
   {id:'project',title:'Project Details',percentage:50,status:'in_progress'},
   {id:'land',title:'Land Details',percentage:0,status:'locked'},
 ];
 const onStageClick=vi.fn();
 const {container}=render(<ApplicationProgressTimeline stages={stages} activeStageId="project" orientation="vertical" compactOnMobile onStageClick={onStageClick} footer={<button>Save & Continue Later</button>}/>);
 expect(container.querySelector('.akbs-progress-mobile-compact')).not.toBeNull();
 expect(screen.getByText('Step 2/3 · Project Details')).toBeTruthy();
 expect(screen.getByRole('button',{name:'Project Details: 50% in progress'}).getAttribute('aria-current')).toBe('step');
 expect((screen.getByRole('button',{name:'Land Details: 0% locked'}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Basic Details: 100% completed'}));
 expect(onStageClick).toHaveBeenCalledWith(stages[0]);
 expect(screen.getByRole('button',{name:'Save & Continue Later'})).toBeTruthy();
});

test('paged declaration requires reading every part and both explicit consents',()=>{
 const readComplete=vi.fn(), submit=vi.fn();
 const content={
   title:'Declaration',intro:'Read all sections',cancelButton:'Cancel',secureText:'Secure',
   termsConsent:'Accept declaration',contactConsent:'Accept contact',
   sections:Array.from({length:5},(_,i)=>({title:`Section ${i+1}`,paragraphs:['Full original content']}))
 };
 function Harness(){
   const [terms,setTerms]=React.useState(false),[contact,setContact]=React.useState(false);
   return <RegistrationConsentDialog language="English" content={content} version="v1" onLanguageChange={()=>{}} onReadComplete={readComplete} termsAccepted={terms} contactAccepted={contact} onTermsChange={setTerms} onContactChange={setContact} onClose={()=>{}} onSubmit={submit} submitting={false}/>;
 }
 render(<Harness/>);
 const reader=screen.getByLabelText('Declaration reading area') as HTMLDivElement;
 Object.defineProperties(reader,{clientHeight:{configurable:true,value:100},scrollHeight:{configurable:true,value:400}});
 const next=screen.getByRole('button',{name:'Next part'}) as HTMLButtonElement;
 expect(next.disabled).toBe(true);
 expect(screen.queryByText('Section 5')).toBeNull();
 fireEvent.scroll(reader,{target:{scrollTop:300}});
 expect(next.disabled).toBe(false);
 fireEvent.click(next);
 expect(screen.getByText('Section 5')).toBeTruthy();
 expect(screen.queryByText('Section 1')).toBeNull();
 const confirm=screen.getByRole('button',{name:'Continue to consent'}) as HTMLButtonElement;
 expect(confirm.disabled).toBe(true);
 fireEvent.scroll(reader,{target:{scrollTop:300}});
 fireEvent.click(confirm);
 expect(readComplete).toHaveBeenLastCalledWith(true);
 const submitButton=screen.getByRole('button',{name:'Accept Terms & Submit Application'}) as HTMLButtonElement;
 expect(submitButton.disabled).toBe(true);
 fireEvent.click(screen.getByRole('checkbox',{name:'Accept declaration'}));
 expect(submitButton.disabled).toBe(true);
 fireEvent.click(screen.getByRole('checkbox',{name:'Accept contact'}));
 expect(submitButton.disabled).toBe(false);
 fireEvent.click(submitButton);
 expect(submit).toHaveBeenCalledTimes(1);
});

test('progress ring percentage is centered vector text and cannot wrap inside the circle',()=>{
 const stages:ProgressStage[]=[{id:'basic',title:'Basic Details',percentage:75,status:'in_progress'},{id:'review',title:'Review & Submit',percentage:100,status:'in_progress'}];
 const {container}=render(<ApplicationProgressTimeline stages={stages} orientation="vertical" compactOnMobile activeStageId="basic"/>);
 const labels=Array.from(container.querySelectorAll('.akbs-progress-ring-value text'));
 expect(labels.map(label=>label.textContent)).toEqual(['75%','100%']);
 for(const label of labels){expect(label.getAttribute('text-anchor')).toBe('middle');expect(label.getAttribute('x')).toBe('16');expect(label.getAttribute('y')).toBe('16');}
});
