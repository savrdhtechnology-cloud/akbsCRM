export const subsidySchemes = {
 none: {name:'No subsidy', kind:'capital', rate:0},
 ahidf: {name:'Animal Husbandry Infrastructure Development Fund (AHIDF)', kind:'interest', rate:3},
 capital: {name:'', kind:'capital', rate:0},
 interest: {name:'', kind:'interest', rate:0},
} as const;

export type SubsidyInput = {
 scheme: keyof typeof subsidySchemes;
 name: string;
 rate: number;
 eligibleCost: number;
 confirmedUpfront: boolean;
 expectedDate?:string;
 sanctionReference?:string;
};

export const noSubsidy: SubsidyInput = {scheme:'none',name:'',rate:0,eligibleCost:0,confirmedUpfront:false};

export function calculateSubsidy(input:SubsidyInput, fixedCost:number, grossLoan:number) {
 if (!Object.hasOwn(subsidySchemes,input.scheme) || typeof input.name!=='string' ||
     typeof input.confirmedUpfront!=='boolean' || !Number.isFinite(input.rate) || input.rate<0 || input.rate>100 ||
     !Number.isFinite(input.eligibleCost) || input.eligibleCost<0) throw Error('Check the subsidy scheme, rate and eligible amount.');
 const option=subsidySchemes[input.scheme];
 const active=input.scheme!=='none';
 const capital=option.kind==='capital';
 const name=option.name || input.name.trim() || (capital?'Custom capital subsidy':'Custom interest subvention');
 const eligibleBase=active?Math.min(input.eligibleCost,capital?fixedCost:grossLoan):0;
 const rate=active?input.rate:0;
 const estimate=eligibleBase*rate/100;
 const applied=active&&capital&&input.confirmedUpfront?Math.min(grossLoan,estimate):0;
 type Detail=[string,string|number];
 const rows:Detail[]=active?[
  ['Scheme',name],['Benefit type',capital?'Capital subsidy':'Interest subvention'],
  [capital?'Subsidy rate':'Annual subvention rate',rate+'%'],
  [capital?'Eligible fixed investment (INR lakh)':'Eligible opening loan balance (INR lakh)',eligibleBase],
  [capital?'Estimated subsidy (INR lakh)':'Indicative annual benefit on opening balance (INR lakh)',estimate],
  ...(input.sanctionReference?.trim()?[['Sanction reference',input.sanctionReference.trim()] as Detail]:[]),
  ...(input.expectedDate?[['Expected disbursement date',input.expectedDate] as Detail]:[]),
  ['Treatment',capital&&input.confirmedUpfront?'Lender-confirmed upfront funding':'Shown separately from base projections'],
  ['Capital subsidy applied to funding (INR lakh)',applied],
 ]:[['Scheme','No subsidy selected'],['Capital subsidy applied to funding (INR lakh)',0]];
 return {active,capital,name,rate,eligibleBase,estimate,applied,rows};
}

// Show the promoter's requested appraisal scenarios independently of confirmed funding.
export function poultrySupportScenarios(fixedInvestment:number,termLoan:number) {
 return {
  stateRate:25,
  indicativeStateGrant:fixedInvestment*.25,
  ahidfRate:3,
  scGuaranteeRate:85,
  indicativeGuarantee:termLoan*.85,
 };
}
