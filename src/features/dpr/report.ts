import { poultrySupportScenarios } from './subsidy';
import { farmBudget, costItemLabel } from './farmBudget';
import { kccDocuments, kccMilestones, newPoultryAssistance, poultryKccReference } from './assistance';
import { appraisalWarnings, calculate, poultryCompanyName, sensitivity, workingScenarios, type Dpr } from './model';

import { cashReturns } from './cashReturns';
import { investmentReturns, returnNotes } from './investmentReturns';

export type Cell = string | number | null;
export type Table = { title: string; headers: string[]; rows: Cell[][]; rowKinds?: Record<number, 'group'|'total'> };
export type Section = { title: string; startPage?: boolean; landscape?: boolean; paragraphs?: string[]; tables?: Table[] };
export type Model = ReturnType<typeof calculate>;

type Year = Model['years'][number];
type FinancialRow = [label:string,value:((year:Year)=>number|null)|null,kind?:'group'|'total'];

function balanceSheet(model:Model, years:Year[], prefix:string):Table {
 const hasGap=years.some(year=>year.cashShortfall>0);
 const rows:FinancialRow[]=[
  ['Assets',null,'group'],
  ['Net fixed assets',y=>y.netAssets],
  ['Trade receivables',y=>y.receivables],
  ['Inventory',y=>y.inventory],
  ['Cash and bank balances',y=>Math.max(0,y.cash)],
  ['Total current assets',y=>y.currentAssets,'total'],
  ['Total assets',y=>y.assets,'total'],
  ['Equity and liabilities',null,'group'],
  ['Promoter capital',()=>model.equity],
  ...(model.subsidy.applied?[['Capital subsidy reserve',()=>model.subsidy.applied] as FinancialRow]:[]),
  ['Retained earnings',y=>y.retained],
  ['Total net worth',y=>y.netWorth,'total'],
  ['Non-current term loan',y=>Math.max(0,y.closing-y.currentPrincipal)],
  ['Current portion of term loan',y=>y.currentPrincipal],
  ['Trade payables',y=>y.payables],
  ['Total current liabilities',y=>y.currentLiabilities,'total'],
  ...(hasGap?[['Unfunded cash shortfall',y=>y.cashShortfall] as FinancialRow]:[]),
  ['Total equity and liabilities',y=>y.liabilities,'total'],
  ['Balance check',y=>y.check],
 ];
 return {
  title:'Balance sheet at financial year-end (INR lakh)',
  headers:['Particulars',...years.map(y=>prefix+y.year)],
  rows:rows.map(([label,get])=>[label,...years.map(year=>get?get(year):null)]),
  rowKinds:Object.fromEntries(rows.flatMap((row,index)=>row[2]?[[index,row[2]]]:[])),
 };
}

const balanceNotes=(years:Year[])=>[
 'Current debt includes principal due in the next 12 months. Balance check is total assets less total equity and liabilities.',
 ...(years.some(year=>year.cashShortfall>0)?['An unfunded cash shortfall is shown separately as a balancing requirement. Projected cash flow assumes no additional borrowing.']:[]),
];

export function poultryAssistanceSection(project:Dpr,model:Model):Section {
 const inputs=project.poultryAssistance??newPoultryAssistance();
 const assessment=model.poultryAssistance;
 return {title:'Government Assistance | Poultry Working Capital',paragraphs:[
  'Animal Husbandry Kisan Credit Card | '+assessment.status+'. '+assessment.reason,
  'This is a short-term working-capital credit assessment. Hypothetical funding and unverified benefits do not change project cost, term repayment or debt service.',
  'No confirmed CGTMSE cover or government capital subsidy arises from this assessment.',
  'Official reference: '+poultryKccReference,
 ],tables:[
  {title:'Poultry working capital and bank assessment',headers:['Particulars','Details'],rows:[
   ['Applicant type',inputs.applicant],['Shed access',inputs.shed],['District',inputs.district],
   ['Bank and branch',inputs.bank],['Application stage',inputs.stage],['Application number',inputs.application],
   ['Working capital requirement (INR lakh)',model.openingWorking],['Recorded district limit (INR lakh)',inputs.districtScale||null],
   ['Indicative KCC within current financing (INR lakh)',assessment.requested],
   ['Illustrative remaining term finance (INR lakh)',assessment.illustrativeTerm],
   ['Recorded sanction with evidence (INR lakh)',assessment.sanctioned],['Recorded drawdown with evidence (INR lakh)',assessment.drawn],
  ]},
  {title:'Application and drawdown timeline',headers:['Milestone','Estimated','Confirmed'],
   rows:kccMilestones.map(item=>[item,inputs.datePlan[item]?.estimated||null,inputs.datePlan[item]?.confirmed||null])},
  {title:'Document status',headers:['Document','Status'],rows:kccDocuments.map(item=>[item,inputs.checked.includes(item)?'Checked':'Pending'])},
 ]};
}

export function poultrySupportTable(model:Model):Table {
 const support=poultrySupportScenarios(model.capex,model.loan);
 const amount=(n:number)=>'INR '+n.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})+' lakh';
 return {title:'Promoter category and assistance scenarios',headers:['Particulars','Position for appraisal'],rows:[
  ['Promoter category','Scheduled Caste (SC), as stated by the applicant; documentary verification pending.'],
  ['Madhya Pradesh capital subsidy scenario',support.stateRate+'% of '+amount(model.capex)+' illustrative fixed investment = '+amount(support.indicativeStateGrant)+'. Applicable state order, eligible expenditure, cap and sanction to be verified.'],
  ['Animal Husbandry interest subvention (AHIDF)',support.ahidfRate+' percentage points p.a. under the cited guidelines for eligible activities. Activity and current sanction window to be verified; no interest saving included.'],
  ['CGTMSE SC-category guarantee illustration',support.scGuaranteeRate+'% of '+amount(model.loan)+' modeled term loan = '+amount(support.indicativeGuarantee)+', if the full facility and SC ownership qualify. Confirm eligibility and cover with the member lender.'],
  ['Capital subsidy applied to base funding',amount(model.subsidy.applied)],
 ]};
}

export function workingCapitalSection(project:Dpr, model:Model):Section {
 const w=model.workingCapital;
 if(!w||!project.workingCapital)return {title:'Working Capital Assessment',tables:[{
  title:'Legacy working capital provision',headers:['Particulars','INR lakh'],
  rows:[['Opening working cash',model.openingWorking],['Year 1 net operating working capital',model.years[0].nwc]],
 }]};
 return {title:'Working Capital Assessment',paragraphs:[
  model.businessModel+' | '+project.lots+' batches per year. One-time reserves are excluded from annual recurring costs.',
  model.excludesOpeningCash?'The integration resource assessment is indicative. No separate bank working-capital facility is requested. AKBS operating expenses and cash-cycle movements remain in the projections.':'Goods supplied by the integrator represent third-party operating resources. Only the AKBS share enters the project funding and financial statements.',
  'Cash-cycle provision assumes at least one batch and increases for overlapping exposure. Batch and supplier terms are planning assumptions.',
 ],tables:[
  {title:'Production and working capital provision',headers:['Particulars','Per lot / opening','Annual'],rows:[
   ['Chicks placed',project.capacity,project.capacity*project.lots],['Expected mortality',w.mortality,w.mortality*project.lots],
   ['Marketed live weight (kg)',w.liveKg,model.kg],['Feed consumption (kg)',w.feedKg,w.feedKg*project.lots],
   ['Gross recurring expenses (INR lakh)',w.base.gross,w.base.gross*project.lots],
   ['Integrator inputs and expenses (INR lakh)',w.base.integrator,w.base.integrator*project.lots],
   ['AKBS recurring expenses (INR lakh)',w.base.akbs,w.base.expense],
   ['Cash cycle (days)',w.cashCycleDays,null],...(model.excludesOpeningCash?[]:[['Reserve / buffer (INR lakh)',w.reserves,null]]),
   ['Gross resource provision (INR lakh)',w.grossProvision,null],
   ...(model.excludesOpeningCash?[['Bank working capital facility requested (INR lakh)',0,null]]:[['Net opening AKBS working capital (INR lakh)',w.net,null]]),
  ]},
  {title:'Recurring batch cost and responsibility (INR lakh)',headers:['Particulars','Gross per lot','Integrator','AKBS','Gross annual','AKBS annual'],
   rows:[...w.base.rows.map(row=>[row.name,row.gross,row.integrator,row.akbs,row.gross*project.lots,row.akbs*project.lots]),['Total recurring cost',w.base.gross,w.base.integrator,w.base.akbs,w.base.gross*project.lots,w.base.expense]],rowKinds:{[w.base.rows.length]:'total'}},
 ]};
}

export const workflow: [string, string][] = [
 ['Project preparation','Validate site, land rights, vendor quotes and promoter funds.'],
 ['Bank appraisal and financing','Submit the DPR and evidence. Confirm sanction terms and disbursement conditions.'],
 ['Site development','Prepare access, drainage, utilities and the biosecurity perimeter.'],
 ['EC shed construction','Build the single insulated shed to approved designs.'],
 ['Equipment installation','Install feeding, drinking, climate control and backup systems.'],
 ['Technical commissioning','Test ventilation, alarms, backup power and water before placement.'],
 ['IB integration agreement','Confirm written supply, veterinary, lifting, deduction and settlement terms.'],
 ['Chick placement','Record the placement count and prepare brooding conditions.'],
 ['Growing operations','Monitor feed, weight, health, welfare and the controlled environment.'],
 ['Bird lifting','Reconcile lifted birds and verified live weight with the integrator.'],
 ['GC settlement','Check the rate and contractual deductions against the weight statement.'],
 ['Bank repayment','Reserve scheduled principal and interest from collected receipts.'],
 ['Next production cycle','Clean and disinfect the shed and confirm the next placement.'],
];

export function reportSections(p: Dpr, m: Model): Section[] {
 const table = (title: string, headers: string[], rows: Cell[][]): Table => ({title, headers, rows});
 const fields = (title: string, rows: Cell[][]) => table(title, ['Particulars', 'Details'], rows);
 const years = m.years.slice(0,5);
 const year = years[0];
 const series = (title: string, rows: [string,(y: typeof year)=>number|null][]) =>
  table(title,['Particulars', ...years.map(y=>'Year '+y.year)],rows.map(([label, get])=>[label,...years.map(get)]));
 const boqRows:Cell[][]=[];
 const boqKinds:NonNullable<Table['rowKinds']>={};
 for(const group of Object.values(farmBudget(p))){
  if(!group.items.length)continue;
  boqKinds[boqRows.length]='group';
  boqRows.push([group.label,null,null]);
  boqRows.push(...group.items.map(item=>[costItemLabel(item.name),item.cost,100/item.life]));
  boqKinds[boqRows.length]='total';
  boqRows.push([group.label+' subtotal',group.total,null]);
 }
 const amount = (value: number) => value.toFixed(2);
 const returns=investmentReturns(m);
 const cash=cashReturns(p,m);
 const returnRow=(label:string,get:(year:typeof returns.years[number])=>number|null)=>
  [label,...returns.years.map(get)];
 return [
  {title:'Executive Summary',landscape:true,tables:[fields('Loan appraisal snapshot',[
   ['Applicant',p.company],['Promoters',p.directors.map(d=>d.name).filter(Boolean).join(', ')],['Location',p.location],
   ['Project','Fully Automatic Environment Controlled Broiler Poultry Farm'],['Capacity and footprint',p.capacity+' birds / '+p.length+' × '+p.width+' ft'],
   ['Bank and branch',[p.bank,p.branch].filter(Boolean).join(' / ')],['Integrator',p.integrator],['Guarantee',p.scheme],['Development status','Proposed, subject to appraisal and approvals'],
   ['Total investment / term loan / margin (INR lakh)',[m.cost,m.loan,m.equity].map(amount).join(' / ')],
   ['Year 1 GC / EBITDA / profit / CFADS (INR lakh)',[year.revenue,year.ebitda,year.profit,year.cfads].map(amount).join(' / ')],
   ['Aggregate / minimum DSCR', [m.aggregate,m.minimum].map(n=>n===null?'N/A':amount(n)+'x').join(' / ')],
   ['Year 5 net worth / debt (INR lakh)',[years[4].netWorth,years[4].closing].map(amount).join(' / ')],
   ['Annual placement / live weight',p.capacity*p.lots+' chicks / '+m.kg.toFixed(0)+' kg'],
  ])]},
  {title:'Company Profile',tables:[fields('Applicant and proposed bank',[
   ['Applicant',p.company],['Constitution',p.constitution],['CIN, where applicable',p.cin],['Other registrations',p.registration],
   ['Contact',p.contact],['Website',p.companyWebsite],['Project address',p.location],['Bank',p.bank],['Branch',p.branch],['IFSC',p.ifsc],['Branch address',p.bankAddress],
  ])]},
  {title:'Directors and Promoters',paragraphs:['Confirm each role, identity and funding source with current documentation before final submission.'],tables:[
   table('Promoter profiles',['Name','Role','Profile','Contribution (INR lakh)'],p.directors.map(d=>[d.name,d.role,d.profile,d.margin])),
  ]},
  {title:'Project Overview',paragraphs:['The project proposes an automated EC broiler farm under '+m.businessModel+'. Any existing land contributed is included only when entered as a project assumption.'],tables:[fields('Technical assumptions',[
   ['Shed footprint',p.length+' × '+p.width+' ft'],['Shed count',p.workingCapital?.sheds??1],['Covered area (sq.ft.)',m.workingCapital?.area??p.length*p.width],['Capacity per lot',p.capacity],
   ['Annual cycles',p.lots],['Mortality assumption (%)',p.mortality],['Average live weight (kg)',p.weight],['Base realization (INR/kg)',m.workingCapital?.base.price??p.gc],['Annual live weight (kg)',m.kg],
  ])]},
  {title:'Business Model',tables:[
   table('Production economics',['Operating measure','Per lot','Year 1'],[
    ['Chicks placed',p.capacity,p.capacity*p.lots],['Expected birds lifted',p.capacity*(1-p.mortality/100),p.capacity*p.lots*(1-p.mortality/100)],
    ['Live weight (kg)',m.kg/p.lots,m.kg],['Blended realization (INR/kg)',m.workingCapital?.base.price??p.gc,m.workingCapital?.base.price??p.gc],
    ['Gross receipts (INR lakh)',year.farmRevenue/p.lots,year.farmRevenue],['Operating expense (INR lakh)',year.farmExpense/p.lots,year.farmExpense],
    ['Farm EBITDA (INR lakh)',(year.farmRevenue-year.farmExpense)/p.lots,year.farmRevenue-year.farmExpense],
   ]),
   ...(!p.workingCapital||p.workingCapital.model==='contract'?[table('Responsibility matrix',['Integrator duties (proposed)','AKBS duties'],[
    ['Supply day-old chicks and feed','Provide infrastructure, equipment and trained staff'],
    ['Provide technical, veterinary and agreed health support','Manage utilities, maintenance, biosecurity and welfare'],
    ['Lift birds and verify live weight','Monitor production and reconcile each batch'],
    ['Settle growing charges under agreed terms','Manage cash, reserves and debt repayment'],
   ])]:[]),
  ],paragraphs:['All integrator duties are subject to a signed agreement. EBITDA excludes depreciation, interest and tax. Keep a separate liquidity reserve for placement delays, deductions and unplanned outages.']},
  {title:'IB Integration and Production Lifecycle',tables:[table('Development and operations',['Stage','Action'],workflow)]},
  {title:'Farm Infrastructure',paragraphs:['Conceptual exterior and site arrangement. Final engineering, veterinary and integrator approvals are required.']},
  {title:'Dimensioned Farm Layout',landscape:true,paragraphs:['Conceptual floor plan. Equipment placement and quantities require qualified engineering and integrator approval.']},
  {title:'Cross-Section and Equipment Systems',paragraphs:['The proposed section includes insulated roofing and closed sidewalls, suspended feeding and drinking lines, and a concrete floor with litter.']},
  {title:'Machinery and Equipment',landscape:true,tables:[
   {...table('Indicative capital BOQ by category',['Item','Cost (INR lakh)','Annual WDV depreciation (%)'],boqRows),rowKinds:boqKinds},
  ],paragraphs:['Vendor quotations, quantities, power demand, controller and sensor configuration, and backup capacity remain subject to approval.']},
  {title:'Project Cost',tables:[fields('Investment summary (INR lakh)',[
   ['Fixed capital',m.capex],...(m.excludesOpeningCash?[]:[['Initial working cash (included in project cost and promoter margin)',m.openingWorking]]),['Total investment',m.cost],
   ...(p.workingCapital?[['Land purchase',p.workingCapital.land],['Existing land contribution',p.workingCapital.existingLand],
    ['Construction-period interest',p.workingCapital.constructionInterest],['Capital GST',p.workingCapital.gst],
    [m.excludesOpeningCash?'Provisional capital allowance (quotation pending)':'Other capital costs (itemized quotations pending)',p.workingCapital.otherCapital],...(!m.excludesOpeningCash?[['Third-party integrator operating resources (excluded from project cost)',(m.workingCapital?.grossProvision??0)-(m.workingCapital?.net??0)]]:[])]:[]),
  ])]},
  {title:'Means of Finance',tables:[fields('Funding structure (INR lakh)',[
   ['Term loan',m.loan],...(m.selfFundedWorking?[['Fixed capital portion of promoter contribution',m.equity-m.selfFundedWorking],['Opening working cash included in promoter contribution',m.selfFundedWorking],['Bank working capital facility (not requested)',0]]:[]),['Promoter equity',m.equity],['Total funding',m.cost],['Promoter contribution allocated',m.equity-m.marginGap],['Contribution reconciliation gap',m.marginGap],['Upfront capital subsidy',m.subsidy.applied],
  ])]},
  {title:'Working Capital',landscape:true,tables:[series('Operating expenses and working capital (INR lakh)',[
   ['Operating expenses',y=>y.expense],['Receivables',y=>y.receivables],['Inventory',y=>y.inventory],['Trade payables',y=>y.payables],['Net working capital',y=>y.nwc],['Increase / release',y=>y.deltaNwc],
  ])],paragraphs:[p.workingCapital?'Settlement, production cycle and supplier credit use the saved Working Capital inputs.':'Assumes 15 receivable days, 7 inventory days and 15 payable days.']},
  {title:'Five-Year Profit and Loss',landscape:true,tables:[series('Production and growing charge projections',[
   ['Annual chick placement',()=>p.capacity*p.lots],['Expected live weight (kg)',()=>m.kg],
   ['Growing charge (INR/kg)',y=>m.kg?y.revenue*100000/m.kg:null],['Annual growing charges (INR lakh)',y=>y.revenue],
  ]),series('Income statement (INR lakh)',[
   ['Revenue',y=>y.revenue],['Operating expense',y=>y.expense],['EBITDA',y=>y.ebitda],['WDV depreciation',y=>y.dep],['Interest',y=>y.interest],['Profit before tax',y=>y.pbt],['Tax provision',y=>y.tax],['Net profit',y=>y.profit],
  ])],paragraphs:['Tax provision uses '+p.tax+'% of positive taxable projection before loss carry-forward. Operating expenses rise '+p.inflation+'% annually.']},
  {title:'Five-Year Balance Sheet',landscape:true,tables:[balanceSheet(m,years,'Year ')],paragraphs:balanceNotes(years)},
  {title:'Five-Year Cash Flow',landscape:true,tables:[series('Cash flow (INR lakh)',[
   ['Opening cash',y=>y.openingCash],['Net profit',y=>y.profit],['Depreciation add-back',y=>y.dep],['Interest add-back',y=>y.interest],
   ['Working capital cash movement',y=>-y.deltaNwc],['Cash available for debt service',y=>y.cfads],['Interest paid',y=>y.interest],['Principal paid',y=>y.principal],['Net cash movement',y=>y.cfads-y.service],['Closing cash',y=>y.cash],
  ])]},
  {title:'Loan Repayment',landscape:true,paragraphs:[p.tenure+' years including '+p.moratorium+' months of principal moratorium. Interest is payable monthly at '+p.rate+'% per year on the opening balance, with equal principal after the moratorium.'],tables:[
   table('Annual repayment (INR lakh)',['Year','Opening loan','Principal','Interest','Debt service','Closing loan','DSCR'],m.years.slice(0,p.tenure).map(y=>[String(y.year),m.monthly[(y.year-1)*12].opening,y.principal,y.interest,y.service,y.closing,y.dscr])),
  ]},
  {title:'Investment Returns',landscape:true,paragraphs:[...returnNotes,'Cash returns use '+cash.horizon+' projected years and a '+cash.discount+'% discount rate. No terminal asset proceeds or working capital release assumed. Equity IRR uses cash after debt service as a proxy for distributable cash.'],tables:[
   fields('Five-year investment summary',[
    ['Total initial project capital (INR lakh)',m.cost],['Bank term loan (INR lakh)',m.loan],
    ['Initial promoter contribution (INR lakh)',m.equity],
    ...(m.subsidy.applied?[['Upfront capital subsidy (INR lakh)',m.subsidy.applied] as Cell[]]:[]),
    ['Cumulative net profit after tax (INR lakh)',returns.cumulativeProfit],
    ['Cumulative net profit on project capital (%)',returns.cumulativeCapitalReturn],
    ['Cumulative net profit on promoter contribution (%)',returns.cumulativeMarginReturn],
    ['Net profit CAGR (%)',returns.profitCagr],['Revenue CAGR (%)',returns.revenueCagr],
    ['Project IRR (%)',cash.projectIrr],['Equity IRR (%)',cash.equityIrr],
    ['Project NPV (INR lakh)',cash.projectNpv],['Equity NPV (INR lakh)',cash.equityNpv],
    ['Project cash payback (years)',cash.payback],
   ]),
   table('Annual projected profitability and returns',['Particulars',...returns.years.map(y=>'Year '+y.year)],[
    returnRow('Net profit after tax (INR lakh)',y=>y.profit),
    returnRow('Net profit margin (%)',y=>y.netMargin),
    returnRow('Operating return on initial project capital (%)',y=>y.operatingReturn),
    returnRow('Net profit on initial project capital (%)',y=>y.profitOnCapital),
    returnRow('Net profit on initial promoter contribution (%)',y=>y.profitOnMargin),
    returnRow('Cash after scheduled debt service (INR lakh)',y=>y.cashAfterDebt),
   ]),
  ]},
  {title:'DSCR and Financial Ratios',landscape:true,paragraphs:['Accounting DSCR uses EBITDA less tax divided by debt service. Cash debt coverage also deducts the increase in net working capital.'],tables:[series('Coverage and profitability',[
   ['Accounting DSCR (x)',y=>y.dscr],['Cash debt coverage (x)',y=>y.cashCoverage],['Debt / equity (x)',y=>y.debtEquity],['Current ratio (x)',y=>y.currentRatio],
   ['Interest coverage (x)',y=>y.interest?(y.ebitda-y.dep)/y.interest:null],['ROE on closing net worth (%)',y=>y.netWorth>0?100*y.profit/y.netWorth:null],
   ['EBITDA margin (%)',y=>y.revenue?100*y.ebitda/y.revenue:null],['Net profit margin (%)',y=>y.revenue?100*y.profit/y.revenue:null],
   ['Operating break-even realization (INR/kg)',y=>m.kg?100000*y.expense/m.kg:null],
   ['Return on closing capital employed (%)',y=>y.netWorth+y.closing>0?100*(y.ebitda-y.dep)/(y.netWorth+y.closing):null],
  ])]},
  {title:'Risk and Sensitivity',landscape:true,paragraphs:appraisalWarnings(p,m),tables:[
   ...(m.workingCapital?[table('Editable operating scenarios',['Scenario','Revenue (lakh)','EBITDA (lakh)','AKBS WC (lakh)','Year 1 DSCR','Tenure DSCR','Tenure cash coverage'],
    workingScenarios(p).map(({label,year,working,aggregate,cashCoverage})=>[label,year.revenue,year.ebitda,working,year.dscr,aggregate,cashCoverage]))]:[]),
   ...(!m.workingCapital?[table('Year 1 GC sensitivity',['GC (INR/kg)','Revenue (lakh)','EBITDA (lakh)','Cash (lakh)','Accounting DSCR','Cash coverage','Aggregate DSCR'],sensitivity(p).map(y=>[y.rate,y.revenue,y.ebitda,y.cash,y.dscr,y.cashCoverage,y.aggregate]))]:[]),
   table('Risk and mitigation',['Exposure','Mitigation'],[
    ['Placement interruptions','Confirm contractual scheduling and allow for downtime.'],
    ['Power or water failure','Test backup power, alarms and water storage at commissioning.'],
    ['Settlement delays','Reconcile weight statements and maintain a debt service reserve.'],
    ['Construction cost increases','Verify fixed quotations and lender-approved contingency funding.'],
   ]),
  ]},
  {title:'Implementation Timeline',tables:[table('Indicative milestones',['Sequence','Completion gate'],workflow.slice(0,8))],paragraphs:['Confirm dates once finance, permissions, purchase orders and site readiness are in place.']},
  {title:'Documents and Annexures',tables:[fields('Documentation and credit conditions',[
   ['Applicant','Current registration and KYC, bank statements and applicable returns'],['Promoter funds','Evidence of source of funds and committed deposits'],
   ['Site','Title or use rights, applicable permissions and approved technical drawings'],['Procurement','Current vendor quotations and engineering sign-off'],
   ['Integration','Signed agreement, site acceptance, GC, placement and settlement terms'],['Credit','Lender terms, charges, applicable CGTMSE eligibility and disbursement conditions'],
  ])]},
  {title:'Monthly Repayment Annexure',landscape:true,tables:[
   table('Monthly repayment (INR lakh)',['Month','Opening','Principal','Interest','Payment','Closing'],m.monthly.map(a=>[String(a.month),a.opening,a.principal,a.interest,a.payment,a.closing])),
  ]},
  {title:'Conclusion and Prepared By',paragraphs:['Indicative appraisal based on the stated assumptions. Verify lender fees, construction-period interest, borrower documents, technical approvals and integration terms before sanction or commitment.'],tables:[
   fields('Prepared by',[['Firm',p.prepared],['Address reference',p.preparerAddress],['Website',p.website]]),
  ]},
 ];
}

/** The bank document uses the same figures as the studio, with a shorter reading order. */
export function bankReportSections(project: Dpr, model: Model): Section[] {
 const source = reportSections(project,model);
 const section = (title:string) => source.find(item=>item.title===title)!;
 const tables = (title:string) => section(title).tables??[];
 const detailRows = (title:string) => tables(title)[0].rows;
 const fields = (title:string, rows:Cell[][]): Table => ({title,headers:['Particulars','Details'],rows});
 const populated = (rows:Cell[][]) => rows.filter(([,value])=>typeof value==='string'?Boolean(value.trim()):value!==null);
 const applicant = populated(detailRows('Company Profile').filter(([label])=>label!=='Project address'));
 const namedPromoters = project.directors.filter(person=>person.name.trim());
 const promoterRows = namedPromoters.map(person=>[person.name,person.role||'To be confirmed',person.margin>0?person.margin:'Allocation pending']);
 const years=model.years.slice(0,10);
 const statement=(title:string,rows:FinancialRow[],period:Year[]=years):Table=>({
  title,headers:['Particulars',...period.map(y=>'FY '+y.year)],
  rows:rows.map(([label,value])=>[label,...period.map(y=>value?value(y):null)]),
  rowKinds:Object.fromEntries(rows.flatMap((row,i)=>row[2]?[[i,row[2]]]:[])),
 });
 const hasTermLoan = model.loan>0;
 const extraPeriods=Array.from({length:Math.max(0,Math.ceil((project.tenure-10)/10))},(_,index)=>
  model.years.slice(10+index*10,Math.min(20+index*10,project.tenure)));
 const extendedFinancials=extraPeriods.flatMap(period=>[
  {title:'Projected Profit and Loss | FY '+period[0].year+' to '+period.at(-1)!.year,tables:[statement('Tenure profit and loss (INR lakh)',[
   ['Revenue',y=>y.revenue],['Operating expense',y=>y.expense],['EBITDA',y=>y.ebitda,'total'],['Depreciation',y=>y.dep],
   ['Interest',y=>y.interest],['Tax',y=>y.tax],['Profit after tax',y=>y.profit,'total'],
  ],period)]},
  {title:'Projected Balance Sheet | FY '+period[0].year+' to '+period.at(-1)!.year,tables:[balanceSheet(model,period,'FY ')]},
  {title:'Projected Cash Flow | FY '+period[0].year+' to '+period.at(-1)!.year,tables:[statement('Tenure cash flow (INR lakh)',[
   ['Opening cash',y=>y.openingCash],['Cash available for debt service',y=>y.cfads],['Debt service',y=>y.service],['Closing cash',y=>y.cash,'total'],
  ],period)]},
 ]);
 const yearOpening=(y:Year)=>model.monthly[(y.year-1)*12]?.opening??0;
 const repaymentRows:FinancialRow[]=[
  ['Opening balance',y=>y.year===1?0:yearOpening(y)],
  ['Disbursement at start',y=>y.year===1?model.loan:0],
  ['Less: principal repaid',y=>y.principal],['Closing balance',y=>y.closing,'total'],
  ['Interest paid',y=>y.interest],['Total debt service',y=>y.service,'total'],
  ['Accounting DSCR (x)',y=>y.dscr],
 ];
 const annualRepayment=statement('Term loan movement and debt service (INR lakh except DSCR)',repaymentRows);
 const remainingRepayment=Array.from({length:Math.max(0,Math.ceil((project.tenure-10)/10))},(_,index)=>{
  const start=10+index*10;
  return statement('Term loan movement and debt service (continued)',repaymentRows,model.years.slice(start,Math.min(start+10,project.tenure)));
 });
 const sections:Section[] = [
  {title:'1. Applicant Profile',tables:[
   fields('Corporate and contact details',applicant),
   ...(promoterRows.length?[{title:'Promoters and proposed contributions',headers:['Name','Role','Amount (INR lakh)'],rows:promoterRows}]:[]),
  ]},
  {title:'2. Model Assumptions',tables:[
   fields('Production, operating costs and financing inputs',[
    ['Project location',project.location],['Proposed integrator',project.integrator],
    ['Capacity (birds per batch)',project.capacity],['Annual batches',project.lots],
    ['Mortality (%)',project.mortality],['Average live weight (kg)',project.weight],
    ['Base realization (INR/kg)',model.workingCapital?.base.price??project.gc],['Realization escalation (%)',project.escalation],
    ['Business model',model.businessModel],['Year 1 operating cost (INR lakh)',model.years[0].expense],['Operating cost escalation (%)',project.inflation],
    ['Model tax provision (%)',project.tax],['Receivable / inventory / payable days',project.workingCapital?[project.workingCapital.delayDays,project.workingCapital.cycleDays,project.workingCapital.creditDays].join(' / '):'15 / 7 / 15'],
    ['Term interest (%)',project.rate],['Tenure / principal moratorium (months)',project.tenure*12+' / '+project.moratorium],
    ['Interest subvention assumed','None in the base projection'],
   ]),
  ]},
  {title:'3. Project Cost and Means of Finance',tables:[
   fields('Sources and uses (INR lakh)',[
    ...detailRows('Project Cost'),['Proposed term loan',model.loan],['Total promoter contribution',model.equity],
     ...(model.selfFundedWorking?[['Promoter margin (% of total project cost)',100*model.equity/model.cost],['Fixed capital portion of promoter margin',model.equity-model.selfFundedWorking],['Working cash included in promoter margin',model.selfFundedWorking],['Bank working capital facility (not requested)',0]]:[]),
    ...(model.subsidy.active?[['Upfront capital subsidy',model.subsidy.applied]]:[]),
    ...(Math.abs(model.marginGap)>0.005?[['Promoter contribution allocation variance',model.marginGap]]:[]),
    ['Security and guarantees','Subject to lender appraisal. '+project.scheme],
   ]),...tables('Machinery and Equipment'),
  ]},
  {title:'4. Operating Model - Broiler Farming',paragraphs:[
   'Growing charges are earned on live weight lifted under the proposed contract-growing terms.',
  ],tables:[statement('Projected operating drivers',[
   ['Annual batches',()=>project.lots],['Annual placements (birds)',()=>project.capacity*project.lots],
   ['Annual live weight lifted (kg)',()=>model.kg],['Growing charge (INR/kg)',y=>model.kg?y.farmRevenue*100000/model.kg:null],
   ['Farm revenue (INR lakh)',y=>y.farmRevenue,'total'],['Farm expense (INR lakh)',y=>y.farmExpense],
   ['Farm EBITDA (INR lakh)',y=>y.farmRevenue-y.farmExpense,'total'],
  ]),tables('Business Model')[1]]},
  {title:'5. Projected Profit and Loss',startPage:true,paragraphs:section('Five-Year Profit and Loss').paragraphs,tables:[
   statement('Projected income statement (INR lakh unless noted)',[
    ['Operating performance',null,'group'],
    ['Poultry operating revenue',y=>y.farmRevenue],...(project.consultancy?.enabled?[
     ['Consultancy professional fees',y=>y.consultancyRevenue],['Total operating revenue',y=>y.revenue,'total'],['Less: poultry expenses',y=>y.farmExpense],['Less: consultancy expenses',y=>y.consultancyExpense]
    ] as typeof repaymentRows:[['Less: operating expenses',y=>y.expense] ] as typeof repaymentRows),
    ['EBITDA',y=>y.ebitda,'total'],['EBITDA margin (%)',y=>y.revenue?100*y.ebitda/y.revenue:null],
    ['Depreciation, finance costs and tax',null,'group'],
    ['Less: depreciation (WDV)',y=>y.dep],['Profit before interest and tax',y=>y.ebitda-y.dep,'total'],
    ['Less: interest on term loan',y=>y.interest],['Profit before tax',y=>y.pbt,'total'],
    ['Less: tax provision',y=>y.tax],['Profit after tax',y=>y.profit,'total'],
   ]),
  ]},
  ...(hasTermLoan?[
   {title:'6. Loan Repayment',startPage:true,paragraphs:section('Loan Repayment').paragraphs,tables:[
    annualRepayment,...remainingRepayment,
   ]},
  ]:[]),
  {title:'7. Projected Cash Flow',startPage:true,
   paragraphs:[model.excludesOpeningCash?'The operating projection starts with zero opening working cash. Operating expenses and net working capital movements remain included.':'Year 1 opens with the working cash included in the project cost. This statement covers the operating period after initial project funding.'],
   tables:[statement('Operating and debt service cash movements (INR lakh)',[
    ['Opening cash balance',y=>y.openingCash,'total'],
    ['Cash generated from operations',null,'group'],
    ['Profit after tax',y=>y.profit],['Add: depreciation',y=>y.dep],['Add: interest charged to profit',y=>y.interest],
    ['Net working capital cash movement',y=>-y.deltaNwc],
    ['Cash available for debt service',y=>y.cfads,'total'],
    ['Debt service and cash balances',null,'group'],
    ['Less: interest paid',y=>y.interest],['Less: principal repaid',y=>y.principal],
    ['Net cash movement after debt service',y=>y.cfads-y.service,'total'],
    ['Closing cash balance / (shortfall)',y=>y.cash,'total'],
   ])]},
  {title:'8. Projected Balance Sheet',startPage:true,paragraphs:balanceNotes(years),
   tables:[balanceSheet(model,years,'FY ')]},
  ...(hasTermLoan?[{title:'9. Debt Service Coverage Ratio',paragraphs:section('DSCR and Financial Ratios').paragraphs,tables:[
   statement('Projected debt service coverage (INR lakh except ratios)',[
    ['Profit after tax',y=>y.profit],['Add: depreciation',y=>y.dep],['Add: loan interest',y=>y.interest],
    ['Cash accrual before working-capital changes',y=>y.ebitda-y.tax,'total'],
    ['Cash available for debt service',y=>y.cfads],['Principal',y=>y.principal],['Interest',y=>y.interest],
    ['Total debt service',y=>y.service,'total'],['Accounting DSCR (x)',y=>y.dscr,'total'],
    ['Cash debt coverage (x)',y=>y.cashCoverage],
   ]),fields('Tenure coverage summary',[['Aggregate accounting DSCR (x)',model.aggregate],['Minimum annual accounting DSCR (x)',model.minimum],['Aggregate cash coverage (x)',model.aggregateCashCoverage],['Minimum annual cash coverage (x)',model.minimumCashCoverage]]),
  ]}]:[]),
  {title:'10. Working Capital Assessment',paragraphs:section('Working Capital').paragraphs,tables:[
   statement('Projected working capital (INR lakh)',[
    ['Trade receivables',y=>y.receivables],['Inventory',y=>y.inventory],['Less: trade payables',y=>y.payables],
    ['Net working capital',y=>y.nwc,'total'],['Increase / (release)',y=>y.deltaNwc],
   ]),
  ]},
  {...section('Risk and Sensitivity'),title:'11. Operating and Debt-Service Sensitivity',paragraphs:appraisalWarnings(project,model)},
  {title:'Enclosures and Declaration',paragraphs:[
   'The applicant should confirm the accuracy of the particulars and attach supporting records before signing.',
   'For '+project.company+'  |  Authorised signatory: ____________________  |  Date: ____________________',
  ],tables:tables('Documents and Annexures')},
  {title:'Annexure A. Conceptual Shed Layout',startPage:true,
   paragraphs:['Dimensions are indicative. Equipment placement and quantities require engineering and integrator approval.']},
  ...(hasTermLoan?[{...section('Monthly Repayment Annexure'),title:'Annexure B. Monthly Loan Repayment'}]:[]),
 ];
 const get = (title:string) => sections.find(entry=>entry.title.endsWith(title))!;
 const chapter = (entry:Section, title:string) => ({...entry,title});
 const loan = sections.find(entry=>entry.title.endsWith('Loan Repayment'));
 const ratios = sections.find(entry=>entry.title.endsWith('Debt Service Coverage Ratio'));
 return [
  {title:'Covering Letter'},
  chapter(get('Applicant Profile'),'1. Applicant and Project Profile'),
  chapter(get('Project Cost and Means of Finance'),'2. Project Cost, Means of Finance and Security'),
  chapter(get('Model Assumptions'),'3. Key Assumptions'),
  {...chapter(get('Projected Profit and Loss'),'4. Operating Statement and Projected Profit and Loss'),
   tables:[...(get('Projected Profit and Loss').tables??[]),get('Broiler Farming').tables![0],...(project.consultancy?.enabled?[fields('Poultry Farm Development & Consultancy – projected, uncontracted fees',[
    ['Services','Planning, design coordination, procurement and commissioning advisory'],['Client projects per year',project.consultancy.projects],['Average client project value (INR lakh)',project.consultancy.averageValue],['Professional fee (%)',project.consultancy.feePct],['Operating expense (% of fees)',project.consultancy.expensePct],['Collection days',project.consultancy.collectionDays],['Annual fee revenue growth (%)',project.consultancy.growthPct],['Year 1 fee revenue (INR lakh)',model.years[0].consultancyRevenue],['Year 1 consultancy EBITDA (INR lakh)',model.years[0].consultancyRevenue-model.years[0].consultancyExpense],['Poultry-only aggregate accounting DSCR (x)',calculate({...project,consultancy:{...project.consultancy,enabled:false}}).aggregate],['Poultry-only aggregate cash coverage (x)',calculate({...project,consultancy:{...project.consultancy,enabled:false}}).aggregateCashCoverage],['Evidence required','Client mandates, fee agreements, permitted activity and collection evidence']])]:[])]},
  chapter(get('Projected Balance Sheet'),'5. Projected Balance Sheet'),
  {...chapter(get('Projected Cash Flow'),'6. Projected Cash Flow'),
   tables:[...(get('Projected Cash Flow').tables??[]),...(loan?get('Working Capital Assessment').tables??[]:[])]},
  {...chapter(loan??get('Working Capital Assessment'),'7. '+(loan?'Loan Repayment, DSCR and Key Ratios':'Working Capital Assessment')),
   paragraphs:loan?[...(loan.paragraphs??[]),'Aggregate accounting DSCR: '+model.aggregate?.toFixed(2)+'x | Minimum annual accounting DSCR: '+model.minimum?.toFixed(2)+'x. Aggregate cash debt coverage: '+model.aggregateCashCoverage?.toFixed(2)+'x | Minimum annual cash debt coverage: '+model.minimumCashCoverage?.toFixed(2)+'x. Ratios use total scheduled principal and interest; aggregate ratios are debt-service weighted.']:undefined,
   tables:[...(loan?.tables??[]),...(ratios?.tables?.slice(0,1)??[]),...(!loan?get('Working Capital Assessment').tables??[]:[])]},
  ...(model.workingCapital?[workingCapitalSection(project,model)]:[]),
  ...(project.poultryAssistance&&(project.poultryAssistance.application||model.poultryAssistance.requested>0||model.poultryAssistance.sanctioned>0)?[poultryAssistanceSection(project,model)]:[]),
  chapter(get('Operating and Debt-Service Sensitivity'),'8. Sensitivity Analysis'),
  {title:'9. Subsidy and Interest Subvention',paragraphs:[model.subsidy.applied?'The confirmed upfront grant is modeled as a capital reserve and reduces the opening term loan.':'Projected loan and debt service exclude unconfirmed capital subsidy and interest subvention.'],tables:[
   ...(project.company===poultryCompanyName?[poultrySupportTable(model)]:[]),
   ...(project.company!==poultryCompanyName||model.subsidy.applied>0||model.subsidy.active&&model.subsidy.estimate>0?[fields('Recorded subsidy assumption',model.subsidy.rows)]:[]),
   fields('Base borrowing (INR lakh)',[['Term loan',model.loan]]),
  ]},
  chapter(section('Investment Returns'),'10. Projected Investment Returns'),
  chapter(get('Enclosures and Declaration'),'11. Enclosures and Declaration'),
  ...extendedFinancials,
  ...sections.filter(entry=>entry.title.startsWith('Annexure ')),
 ];

}
