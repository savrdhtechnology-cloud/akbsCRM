import { calculateSubsidy, noSubsidy } from './subsidy';

export const defaults={company:'AKBS Poultry Farming',constitution:'Legal constitution pending verification',cin:'',registration:'',contact:'9893345906',companyWebsite:'https://www.akbspoultry.com/',ifsc:'',bankAddress:'',location:'Kundali, Bamhori, Silwani, Raisen, Madhya Pradesh – 464671',bank:'',branch:'',scheme:'CGTMSE eligibility pending',prepared:'Savrdh Financial Services Private Limited',preparerAddress:'01, Gaur Yamuna City, Greater Noida, Uttar Pradesh (address to verify)',website:'https://www.savrdhfinancialservices.com/',integrator:'IB Group (proposed)',directors:[{name:'Balram Singh Ahirwar',role:'',margin:0,profile:''},{name:'Kirti',role:'',margin:0,profile:''}],capacity:20000,length:300,width:45,lots:7,mortality:5,weight:2.4,gc:13.5,margin:20,rate:10.5,tenure:8,moratorium:9,tax:25,inflation:5,escalation:0,working:5,items:[{name:'EC shed structure and civil works',cost:52,life:10},{name:'Site development and ancillary rooms',cost:10,life:10},{name:'Automatic pan feeding',cost:9,life:1/0.15},{name:'Nipple drinking',cost:7,life:1/0.15},{name:'Tunnel ventilation',cost:8,life:1/0.15},{name:'Evaporative cooling',cost:6,life:1/0.15},{name:'Climate automation',cost:4,life:1/0.15},{name:'Electrical distribution',cost:3,life:1/0.15},{name:'Power backup',cost:8,life:1/0.15},{name:'Brooding',cost:3,life:1/0.15},{name:'Water equipment',cost:2,life:1/0.15},{name:'External utility connections',cost:8,life:1/0.15}],expenses:14,subsidy:{...noSubsidy}};
export type Dpr=typeof defaults;
export function calculate(p:Dpr){
 const nums=[p.capacity,p.length,p.width,p.lots,p.mortality,p.weight,p.gc,p.margin,p.rate,p.tenure,p.moratorium,p.tax,p.inflation,p.escalation,p.working,p.expenses,...p.items.flatMap(i=>[i.cost,i.life]),...p.directors.map(d=>d.margin)];
 if(nums.some(n=>!Number.isFinite(n)||n<0)||!Number.isInteger(p.capacity)||!Number.isInteger(p.lots)||p.lots<=0||p.capacity<=0||p.length<=0||p.width<=0||p.weight<=0||p.mortality>100||p.margin>100||p.tax>100||!Number.isInteger(p.tenure)||p.tenure<1||p.tenure>30||!Number.isInteger(p.moratorium)||p.moratorium>=p.tenure*12||p.items.some(i=>i.life<1))throw Error('Check numeric inputs, percentages and loan tenure.');
 const capex=p.items.reduce((s,i)=>s+i.cost,0),cost=capex+p.working,equity=cost*p.margin/100;
 const subsidy=calculateSubsidy(p.subsidy,capex,cost-equity);
 const loan=cost-equity-subsidy.applied,months=p.tenure*12,installment=loan/(months-p.moratorium);
 let outstanding=loan,cash=p.working,retained=0,netAssets=capex,previousNwc=0;
 const monthly=Array.from({length:months},(_,i)=>{const opening=outstanding,interest=opening*p.rate/1200,principal=i<p.moratorium?0:i===months-1?opening:Math.min(opening,installment);outstanding=Math.max(0,opening-principal);return {month:i+1,opening,interest,principal,payment:interest+principal,closing:outstanding};});
 const kg=p.capacity*p.lots*(1-p.mortality/100)*p.weight;
 const years=Array.from({length:Math.max(10,p.tenure)},(_,i)=>{const debt=monthly.slice(i*12,i*12+12),principal=debt.reduce((s,d)=>s+d.principal,0),interest=debt.reduce((s,d)=>s+d.interest,0),closing=debt.at(-1)?.closing??0,revenue=kg*p.gc/100000*(1+p.escalation/100)**i,expense=p.expenses*(1+p.inflation/100)**i,ebitda=revenue-expense,dep=p.items.reduce((s,a)=>s+a.cost*(1/a.life)*(1-1/a.life)**i,0),pbt=ebitda-dep-interest,tax=Math.max(0,pbt)*p.tax/100,profit=pbt-tax,receivables=revenue*15/365,inventory=expense*7/365,payables=expense*15/365,nwc=receivables+inventory-payables,deltaNwc=nwc-previousNwc,cfads=ebitda-tax-deltaNwc,service=principal+interest,openingCash=cash;previousNwc=nwc;cash+=cfads-service;retained+=profit;netAssets-=dep;const netWorth=equity+subsidy.applied+retained;
 const cashShortfall=Math.max(0,-cash);
 const currentPrincipal=monthly.slice((i+1)*12,(i+2)*12).reduce((sum,row)=>sum+row.principal,0);
 const currentAssets=Math.max(0,cash)+receivables+inventory;
 const currentLiabilities=payables+currentPrincipal;
 return {year:i+1,revenue,expense,ebitda,dep,interest,principal,pbt,tax,profit,cfads,service,dscr:service?(ebitda-tax)/service:null,cashCoverage:service?cfads/service:null,receivables,inventory,payables,nwc,deltaNwc,currentAssets,currentLiabilities,currentPrincipal,cashShortfall,currentRatio:currentLiabilities>0?currentAssets/currentLiabilities:null,closing,openingCash,cash,netAssets,netWorth,retained,assets:netAssets+currentAssets,liabilities:netWorth+closing+payables+cashShortfall,check:netAssets+currentAssets-netWorth-closing-payables-cashShortfall,debtEquity:netWorth>0?closing/netWorth:null};});
 if(years.some(year=>Object.values(year).some(value=>typeof value==='number'&&!Number.isFinite(value))))throw Error('The inputs produce values outside the supported projection range.');
 const debtYears=years.filter(y=>y.service>0),totalService=debtYears.reduce((s,y)=>s+y.service,0);
 return {cost,equity,loan,subsidy,kg,monthly,years,aggregate:totalService?debtYears.reduce((s,y)=>s+y.ebitda-y.tax,0)/totalService:null,minimum:debtYears.length?Math.min(...debtYears.map(y=>y.dscr!)):null,marginGap:equity-p.directors.reduce((s,d)=>s+d.margin,0),density:p.capacity/(p.length*p.width)};
}

export function restoreProject(data: Partial<Dpr>): Dpr {
 const project = { ...structuredClone(defaults), ...data,subsidy:{...noSubsidy,...data.subsidy} };
 calculate(project);
 return project;
}

export function sensitivity(project: Dpr) {
 return [...new Set([13, project.gc, 14])].sort((a,b)=>a-b).map(rate => {
  const model = calculate({ ...project, gc: rate });
  return { rate, ...model.years[0], aggregate: model.aggregate, minimum: model.minimum };
 });
}
export function appraisalWarnings(project: Dpr, model: ReturnType<typeof calculate>) {
 const warnings = ['Signed integration, CGTMSE eligibility, engineering, veterinary and lender approvals are pending.'];
 if (project.margin < 20) warnings.push('Margin is below the standard template assumption of 20%. Confirm lender requirements.');
 if (Math.abs(model.marginGap) > 0.005) warnings.push('Individual contributions do not reconcile to the combined promoter margin.');
 if (model.minimum !== null && model.minimum < 1) warnings.push('Projected accounting debt coverage falls below 1.00x.');
 if (model.years.some(year => (year.cashCoverage ?? 1) < 1)) warnings.push('Cash available for debt service falls below scheduled debt service in at least one year.');
 if (model.years.some(year => year.cash < 0)) warnings.push('Projected closing cash is negative. Additional funding is required.');
 return warnings;
}
