import { assessPoultryAssistance, newPoultryAssistance, validatePoultryAssistance, type PoultryAssistance } from './assistance';
import { businessModels, calculateWorkingCapital, finalCapitalItems, workingDefaults, type WorkingInputs } from './workingCapital';
import { calculateSubsidy, noSubsidy } from './subsidy';

export const poultryCompanyName='AKBS Poultry Farming Private Limited';

export const defaults={company:poultryCompanyName,constitution:'Legal constitution pending verification',cin:'',registration:'',contact:'9893345906',companyWebsite:'https://www.akbspoultry.com/',ifsc:'',bankAddress:'',location:'Kundali, Bamhori, Silwani, Raisen, Madhya Pradesh – 464671',bank:'',branch:'',scheme:'CGTMSE eligibility pending',prepared:'Savrdh Financial Services Private Limited',preparerAddress:'01, Gaur Yamuna City, Greater Noida, Uttar Pradesh (address to verify)',website:'https://www.savrdhfinancialservices.com/',integrator:'IB Group (proposed)',directors:[{name:'Balram Singh Ahirwar',role:'',margin:0,profile:''},{name:'Kirti',role:'',margin:0,profile:''}],capacity:20000,length:300,width:45,lots:7,mortality:5,weight:2.4,gc:13.5,margin:20,rate:10.5,tenure:8,moratorium:9,tax:25,inflation:5,escalation:0,working:5,items:[{name:'EC shed structure and civil works',cost:52,life:10},{name:'Site development and ancillary rooms',cost:10,life:10},{name:'Automatic pan feeding',cost:9,life:1/0.15},{name:'Nipple drinking',cost:7,life:1/0.15},{name:'Tunnel ventilation',cost:8,life:1/0.15},{name:'Evaporative cooling',cost:6,life:1/0.15},{name:'Climate automation',cost:4,life:1/0.15},{name:'Electrical distribution',cost:3,life:1/0.15},{name:'Power backup',cost:8,life:1/0.15},{name:'Brooding',cost:3,life:1/0.15},{name:'Water equipment',cost:2,life:1/0.15},{name:'External utility connections',cost:8,life:1/0.15}],expenses:14,subsidy:{...noSubsidy}};
export type ConsultancyInputs={enabled:boolean;projects:number;averageValue:number;feePct:number;expensePct:number;collectionDays:number;growthPct:number};
export const consultancyDefaults:ConsultancyInputs={enabled:false,projects:4,averageValue:125,feePct:5,expensePct:30,collectionDays:30,growthPct:0};
export type DprSignature={name:string;designation:string;image:string;enabled:boolean};
export type Dpr=typeof defaults & {signature?:DprSignature;consultancy?:ConsultancyInputs;workingCapital?:WorkingInputs; gcMin?:number; gcMax?:number; selfFundContractWorkingCash?:boolean; excludeContractOpeningCash?:boolean; poultryAssistance?:PoultryAssistance};
// User-selected planning assumptions; these are not contractual payout guarantees.
export function applyAkbsFinancing(project:Dpr):Dpr {
 return {...project,gc:14.85,gcMin:14.85,gcMax:17.85,margin:20,tenure:7,moratorium:6,
  selfFundContractWorkingCash:true,excludeContractOpeningCash:false,
  workingCapital:{...structuredClone(workingDefaults),...project.workingCapital,model:'contract'}};
}
export function applyFinalBudget(project:Dpr):Dpr {
 return applyAkbsFinancing({...project,capacity:20000,length:300,width:45,lots:7,mortality:5,weight:2.4,
  items:structuredClone(finalCapitalItems),workingCapital:structuredClone(workingDefaults)});
}
export const newProject = () => applyFinalBudget(structuredClone(defaults));
export function calculate(p:Dpr){
 const nums=[p.capacity,p.length,p.width,p.lots,p.mortality,p.weight,p.gc,p.margin,p.rate,p.tenure,p.moratorium,p.tax,p.inflation,p.escalation,p.working,p.expenses,...p.items.flatMap(i=>[i.cost,i.life]),...p.directors.map(d=>d.margin)];
 if(nums.some(n=>!Number.isFinite(n)||n<0)||!Number.isInteger(p.capacity)||!Number.isInteger(p.lots)||p.lots<=0||p.capacity<=0||p.length<=0||p.width<=0||p.weight<=0||p.mortality>100||p.margin>100||p.tax>100||!Number.isInteger(p.tenure)||p.tenure<1||p.tenure>30||!Number.isInteger(p.moratorium)||p.moratorium>=p.tenure*12||p.items.some(i=>i.life<1))throw Error('Check numeric inputs, percentages and loan tenure.');
 if((p.gcMin!==undefined||p.gcMax!==undefined)&&
    (!Number.isFinite(p.gcMin)||!Number.isFinite(p.gcMax)||p.gcMin!<0||p.gcMax!<p.gcMin!))throw Error('Check minimum and maximum growing-charge assumptions.');
 if(p.signature&& (typeof p.signature.name!=='string'||p.signature.name.length>100||typeof p.signature.designation!=='string'||p.signature.designation.length>100||typeof p.signature.enabled!=='boolean'||typeof p.signature.image!=='string'||p.signature.image.length>200000|| (p.signature.image!==''&&!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(p.signature.image))))throw Error('Invalid signature settings. Upload a PNG, JPG or WEBP image again.');
 const c={...consultancyDefaults,...p.consultancy};
 if(typeof c.enabled!=='boolean'||[c.projects,c.averageValue,c.feePct,c.expensePct,c.collectionDays,c.growthPct].some(v=>!Number.isFinite(v)||v<0)||!Number.isInteger(c.projects)||c.feePct>5||c.expensePct>100||c.collectionDays>365||c.growthPct>100)throw Error('Check consultancy assumptions (fee up to 5%, costs up to 100%, collection up to 365 days).');
 const workingCapital=p.workingCapital?calculateWorkingCapital(p,p.workingCapital):null;
 const excludesOpeningCash=Boolean(p.excludeContractOpeningCash&&p.workingCapital?.model==='contract');
 const openingWorking=excludesOpeningCash?0:workingCapital?.net??p.working;
 const capex=p.items.reduce((s,i)=>s+i.cost,0)+(workingCapital?.additionalCapital??0);
 const cost=capex+openingWorking;
 const selfFundedWorking=p.workingCapital?.model==='contract'?openingWorking:0;
 // The selected margin is inclusive of opening working cash. Protect the self-funded
 // cash and existing land contribution from being financed by the term loan.
 const marginBase=cost;
 const equity=Math.max(marginBase*p.margin/100,(p.workingCapital?.existingLand??0)+selfFundedWorking);
 const subsidy=calculateSubsidy(p.subsidy,capex,cost-equity);
 const loan=cost-equity-subsidy.applied,months=p.tenure*12,installment=loan/(months-p.moratorium);
 let outstanding=loan,cash=openingWorking,retained=0,netAssets=capex,previousNwc=0;
 const monthly=Array.from({length:months},(_,i)=>{const opening=outstanding,interest=opening*p.rate/1200,principal=i<p.moratorium?0:i===months-1?opening:Math.min(opening,installment);outstanding=Math.max(0,opening-principal);return {month:i+1,opening,interest,principal,payment:interest+principal,closing:outstanding};});
 const kg=(workingCapital?.liveKg??p.capacity*(1-p.mortality/100)*p.weight)*p.lots;
 const years=Array.from({length:Math.max(10,p.tenure)},(_,i)=>{const operating=workingCapital?.year(i); const debt=monthly.slice(i*12,i*12+12),principal=debt.reduce((s,d)=>s+d.principal,0),interest=debt.reduce((s,d)=>s+d.interest,0),closing=debt.at(-1)?.closing??0,farmRevenue=operating?.revenue??kg*p.gc/100000*(1+p.escalation/100)**i,farmExpense=operating?.expense??p.expenses*(1+p.inflation/100)**i,consultancyRevenue=c.enabled?c.projects*c.averageValue*c.feePct/100*(1+c.growthPct/100)**i:0,consultancyExpense=consultancyRevenue*c.expensePct/100,revenue=farmRevenue+consultancyRevenue,expense=farmExpense+consultancyExpense,ebitda=revenue-expense,dep=p.items.reduce((s,a)=>s+a.cost*(1/a.life)*(1-1/a.life)**i,0),pbt=ebitda-dep-interest,tax=Math.max(0,pbt)*p.tax/100,profit=pbt-tax,receivables=farmRevenue*(p.workingCapital?.delayDays??15)/365+consultancyRevenue*c.collectionDays/365,inventory=farmExpense*(p.workingCapital?.cycleDays??7)/365,payables=farmExpense*(p.workingCapital?.creditDays??15)/365,nwc=receivables+inventory-payables,deltaNwc=nwc-previousNwc,cfads=ebitda-tax-deltaNwc,service=principal+interest,openingCash=cash;previousNwc=nwc;cash+=cfads-service;retained+=profit;netAssets-=dep;const netWorth=equity+subsidy.applied+retained;
 const cashShortfall=Math.max(0,-cash);
 const currentPrincipal=monthly.slice((i+1)*12,(i+2)*12).reduce((sum,row)=>sum+row.principal,0);
 const currentAssets=Math.max(0,cash)+receivables+inventory;
 const currentLiabilities=payables+currentPrincipal;
 return {year:i+1,farmRevenue,farmExpense,consultancyRevenue,consultancyExpense,revenue,expense,ebitda,dep,interest,principal,pbt,tax,profit,cfads,service,dscr:service?(ebitda-tax)/service:null,cashCoverage:service?cfads/service:null,receivables,inventory,payables,nwc,deltaNwc,currentAssets,currentLiabilities,currentPrincipal,cashShortfall,currentRatio:currentLiabilities>0?currentAssets/currentLiabilities:null,closing,openingCash,cash,netAssets,netWorth,retained,assets:netAssets+currentAssets,liabilities:netWorth+closing+payables+cashShortfall,check:netAssets+currentAssets-netWorth-closing-payables-cashShortfall,debtEquity:netWorth>0?closing/netWorth:null};});
 if(years.some(year=>Object.values(year).some(value=>typeof value==='number'&&!Number.isFinite(value))))throw Error('The inputs produce values outside the supported projection range.');
 if(p.poultryAssistance)validatePoultryAssistance(p.poultryAssistance);
 const poultryAssistance=assessPoultryAssistance(p.poultryAssistance??newPoultryAssistance(),openingWorking,loan);
 const debtYears=years.filter(y=>y.service>0),totalService=debtYears.reduce((s,y)=>s+y.service,0);
 return {cost,capex,openingWorking,excludesOpeningCash,selfFundedWorking,marginBase,aggregateCashCoverage:totalService?debtYears.reduce((sum,year)=>sum+year.cfads,0)/totalService:null,minimumCashCoverage:debtYears.length?Math.min(...debtYears.map(year=>year.cashCoverage!)):null,workingCapital,poultryAssistance,businessModel:p.workingCapital?businessModels[p.workingCapital.model]:businessModels.contract,equity,loan,subsidy,kg,monthly,years,aggregate:totalService?debtYears.reduce((s,y)=>s+y.ebitda-y.tax,0)/totalService:null,minimum:debtYears.length?Math.min(...debtYears.map(y=>y.dscr!)):null,marginGap:equity-p.directors.reduce((s,d)=>s+d.margin,0),density:p.capacity/(p.length*p.width)};
}

export function restoreProject(data: Partial<Dpr>): Dpr {
 const project: Dpr = { ...structuredClone(defaults), ...data,subsidy:{...noSubsidy,...data.subsidy} };
 if(/^AKBS Poultry Farming(?: Pvt\.? Ltd\.?)?$/i.test(project.company.trim()))project.company=poultryCompanyName;
 if(/^Central Bank of Inda$/i.test(project.bank.trim()))project.bank='Central Bank of India';
 if(data.consultancy)project.consultancy={...consultancyDefaults,...data.consultancy};
 if(data.poultryAssistance)project.poultryAssistance={...newPoultryAssistance(),...data.poultryAssistance};
 if(data.workingCapital)project.workingCapital={...structuredClone(workingDefaults),...data.workingCapital};
 calculate(project);
 return project;
}

export function sensitivity(project: Dpr) {
 return [...new Set(project.workingCapital?[project.gc*.9,project.gc,project.gc*1.1]:[13,project.gc,14])].sort((a,b)=>a-b).map(rate => {
  const model = calculate({ ...project, gc: rate });
  return { rate, ...model.years[0], aggregate: model.aggregate, minimum: model.minimum };
 });
}
export function workingScenarios(project:Dpr) {
 const w=project.workingCapital;
 if(!w)return [];
 if(w.model==='contract'&&project.gcMin!==undefined&&project.gcMax!==undefined){
  const rates=[...new Set([project.gcMin,project.gc,(project.gcMin+project.gcMax)/2,project.gcMax])].sort((a,b)=>a-b);
  return rates.map(rate=>{
   const model=calculate({...project,gc:rate});
   const label=(rate===project.gc?'Base Case':rate===project.gcMin?'Minimum GC':rate===project.gcMax?'Maximum GC':'Mid-range GC')+' (₹'+rate.toFixed(2)+'/kg)';
   return {label,year:model.years[0],aggregate:model.aggregate,minimum:model.minimum,cashCoverage:model.aggregateCashCoverage,working:model.openingWorking};
  });
 }
 return ([
  ['Base Case',1,1],['Optimistic Case',1+w.optimisticRevenue/100,1-w.optimisticCost/100],
  ['Conservative Case',1-w.conservativeRevenue/100,1+w.conservativeCost/100],
 ] as const).map(([label,revenue,cost])=>{
  const model=calculate({...project,gc:project.gc*revenue,workingCapital:{
   ...w,marketPrice:w.marketPrice*revenue,chickRate:w.chickRate*cost,feedRate:w.feedRate*cost,
   medicineRate:w.medicineRate*cost,operating:w.operating.map(expense=>({...expense,rate:expense.rate*cost})),
  }});
  return {label,year:model.years[0],aggregate:model.aggregate,minimum:model.minimum,cashCoverage:model.aggregateCashCoverage,working:model.openingWorking};
 });
}

export function appraisalWarnings(project: Dpr, model: ReturnType<typeof calculate>) {
 const warnings = ['Signed integration, CGTMSE eligibility, engineering, veterinary and lender approvals are pending.'];
 if(project.consultancy?.enabled)warnings.push('Consultancy fees are projected, not contracted or guaranteed. Verify permitted business activity, client mandates, collection timing, costs and liquidity. Assess poultry-only debt coverage separately.');
 if (model.workingCapital?.marketPriceRequired) warnings.push('Enter an assumed live bird selling price for the market-sale share.');
 if (project.workingCapital&&model.workingCapital){
  if(project.workingCapital.cycleDays*project.lots>365)warnings.push('Planned lots exceed the annual days available at the configured cycle length.');
  if(project.workingCapital.densityLimit>0&&model.workingCapital.density>project.workingCapital.densityLimit)warnings.push('Projected marketed live-weight density exceeds the entered design limit.');
 }
 if (project.workingCapital?.model==='contract'&&project.tenure>5) warnings.push('The reference IB contract term is five years; obtain a renewal or extension covering the entire loan tenure. Growing-charge assumptions and batch placement are not guaranteed.');
 if (project.workingCapital?.model==='contract'&&project.gcMin!==undefined) warnings.push('GC projections are gross growing charges; medicine recovery, technology/handling deductions and TDS must be assessed separately from the quoted rate.');
 if (project.margin < 20) warnings.push('Margin is below the standard template assumption of 20%. Confirm lender requirements.');
 if (Math.abs(model.marginGap) > 0.005) warnings.push('Individual contributions do not reconcile to the combined promoter margin.');
 if (model.minimum !== null && model.minimum < 1) warnings.push('Projected accounting debt coverage falls below 1.00x.');
 if (model.years.some(year => (year.cashCoverage ?? 1) < 1)) warnings.push('Cash available for debt service falls below scheduled debt service in at least one year.');
 if (model.years.some(year => year.cash < 0)) warnings.push('Projected closing cash is negative. Additional funding is required.');
 return warnings;
}
