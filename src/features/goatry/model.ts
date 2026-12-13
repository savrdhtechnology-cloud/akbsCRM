export const defaults={company:'AKBS Goatry Farming',parent:'AKBS Poultry Farming',location:'Madhya Pradesh',promoter:'',bank:'',branch:'',prepared:'Savrdh Financial Services',female:285,male:15,femalePrice:12000,malePrice:22000,shedArea:6000,shedRate:400,fencing:3.5,equipment:3,utilities:2.5,fodder:2,setup:2.5,working:35,adultFeed:15,kidFeed:10,kidDays:185,staff:9.6,vet:2,water:1.2,insurance:1.5,transport:1.5,maintenance:1.2,breedingRate:90,cycles:1.4,litter:1.6,mortality:8,retained:43,culls:35,adultLosses:8,depreciationRate:10,taxRate:25,premiumShare:19.75,commercialPrice:11000,premiumPrice:16000,cullPrice:6500,manure:1,loan:40,cc:10,rate:11,ccRate:12,tenure:8,moratorium:1,confirmedSubsidy:0};
export type Project=typeof defaults;
export type NumKey={ [K in keyof Project]: Project[K] extends number ? K : never }[keyof Project];
export type StrKey={ [K in keyof Project]: Project[K] extends string ? K : never }[keyof Project];
export function calculate(p:Project){
 const adults=p.female+p.male, born=Math.round(p.female*p.breedingRate/100*p.cycles*p.litter),surviving=Math.round(born*(1-p.mortality/100)),sales=Math.max(0,surviving-p.retained),premium=Math.round(sales*p.premiumShare/100),commercial=sales-premium;
 const stock=(p.female*p.femalePrice+p.male*p.malePrice)/1e5,shed=p.shedArea*p.shedRate/1e5,other=p.fencing+p.equipment+p.utilities+p.fodder+p.setup,capex=stock+shed+other,total=capex+p.working;
 // Average kid inventory proxy: surviving cohort days, plus half a cycle for losses.
 const kidInventory=(surviving+(born-surviving)/2)*p.kidDays/365,adultFeed=adults*p.adultFeed*365/1e5,kidFeed=kidInventory*p.kidFeed*365/1e5,feed=adultFeed+kidFeed,nonFeed=p.staff+p.vet+p.water+p.insurance+p.transport+p.maintenance,opex=feed+nonFeed;
 const commercialRevenue=commercial*p.commercialPrice/1e5,premiumRevenue=premium*p.premiumPrice/1e5,cullRevenue=p.culls*p.cullPrice/1e5,revenue=commercialRevenue+premiumRevenue+cullRevenue+p.manure,ebitda=revenue-opex,promoter=total-p.loan-p.cc;
 const issues:string[]=[];
 if(Object.values(p).some(v=>typeof v==='number'&&(!Number.isFinite(v)||v<0)))issues.push('Numeric inputs must be finite and nonnegative.');
 if([p.breedingRate,p.mortality,p.premiumShare,p.rate,p.ccRate,p.depreciationRate,p.taxRate].some(v=>v>100))issues.push('Percentage inputs cannot exceed 100%.');
 if(![p.female,p.male,p.retained,p.culls,p.adultLosses,p.tenure,p.moratorium].every(Number.isInteger))issues.push('Livestock counts and repayment years must be whole numbers.');
 if(adults<=0||p.female<=0||p.male<=0)issues.push('Enter positive female and male breeding stock.');
 if(p.retained>surviving||p.culls+p.adultLosses!==p.retained||p.culls+p.adultLosses>adults)issues.push('Retained replacements must equal annual adult culls plus adult losses for the constant-herd projection.');
 if(p.loan+p.cc>total)issues.push('Loan and CC exceed total project cost.');
 if(p.cc>p.working)issues.push('CC exceeds the working capital provision.');
 if(p.tenure<1||p.tenure>30||p.moratorium>=p.tenure)issues.push('Loan tenure must exceed principal moratorium.');
 if(p.confirmedSubsidy>capex)issues.push('Recorded subsidy exceeds capital expenditure.');
 let balance=p.loan;
 const debt=Array.from({length:Math.max(1,Math.min(30,Math.round(p.tenure)))},(_,i)=>{
 const year=i+1,opening=balance,interest=opening*p.rate/100,principal=year<=p.moratorium?0:Math.min(opening,p.loan/Math.max(1,p.tenure-p.moratorium));
 balance=Math.max(0,opening-principal); const ccInterest=p.cc*p.ccRate/100;return {year,opening,principal,interest,ccInterest,closing:balance,service:principal+interest+ccInterest};
 });
 let cashBalance=p.working,netFixed=capex-stock,equity=promoter;
 const years=Array.from({length:5},(_,i)=>{const r=revenue*[.55,.90,1,1,1][i],o=opex*[.90,.95,1,1,1][i],e=r-o,d=debt[i],interest=(d?.interest??0)+p.cc*p.ccRate/100,principal=d?.principal??0,service=interest+principal;const dep=Math.min(netFixed,Math.max(0,(capex-stock)*p.depreciationRate/100)),pbt=e-interest-dep,tax=Math.max(0,pbt)*p.taxRate/100,pat=pbt-tax,netCash=e-service-tax;netFixed-=dep;cashBalance+=netCash;equity+=pat;const termClosing=d?.closing??0;const assets=stock+netFixed+cashBalance,liabilities=equity+termClosing+p.cc;return {year:i+1,revenue:r,opex:o,ebitda:e,interest,principal,cash:e-service,coverage:service>0?e/service:null,dep,pbt,tax,pat,netCash,cashBalance,netFixed,stock,equity,termClosing,cc:p.cc,assets,liabilities}});
 const warnings:string[]=[];if(years.some(y=>y.cashBalance<0))warnings.push('Projected liquidity deficit: increase cash provision or revise funding and costs.');if(p.shedArea/(adults+kidInventory)<8)warnings.push('Indicative shed space is below 8 sq.ft. per average animal; verify peak pen capacity with a veterinarian.');
 return {warnings,adults,born,surviving,sales,premium,commercial,stock,shed,other,capex,total,kidInventory,adultFeed,kidFeed,feed,nonFeed,opex,commercialRevenue,premiumRevenue,cullRevenue,revenue,ebitda,promoter,debt,years,issues};
}
