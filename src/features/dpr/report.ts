import { appraisalWarnings, calculate, sensitivity, type Dpr } from './model';

export type Cell = string | number | null;
export type Table = { title: string; headers: string[]; rows: Cell[][]; rowKinds?: Record<number, 'group'|'total'> };
export type Section = { title: string; startPage?: boolean; landscape?: boolean; paragraphs?: string[]; tables?: Table[] };
export type Model = ReturnType<typeof calculate>;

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
 const amount = (value: number) => value.toFixed(2);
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
  {title:'Project Overview',paragraphs:['The project proposes a single automated environment-controlled shed for broiler contract growing. Growing charges are projected on lifted live weight. Existing land value is excluded from funding unless separately verified and accepted by the lender.'],tables:[fields('Technical assumptions',[
   ['Shed footprint',p.length+' × '+p.width+' ft'],['Covered area (sq.ft.)',p.length*p.width],['Capacity per lot',p.capacity],
   ['Annual cycles',p.lots],['Mortality assumption (%)',p.mortality],['Average live weight (kg)',p.weight],['Growing charge (INR/kg)',p.gc],['Annual live weight (kg)',m.kg],
  ])]},
  {title:'Business Model',tables:[
   table('Production economics',['Operating measure','Per lot','Year 1'],[
    ['Chicks placed',p.capacity,p.capacity*p.lots],['Expected birds lifted',p.capacity*(1-p.mortality/100),p.capacity*p.lots*(1-p.mortality/100)],
    ['Live weight (kg)',m.kg/p.lots,m.kg],['Growing charge (INR/kg)',p.gc,p.gc],
    ['Gross receipts (INR lakh)',year.revenue/p.lots,year.revenue],['Operating expense (INR lakh)',year.expense/p.lots,year.expense],
    ['EBITDA (INR lakh)',year.ebitda/p.lots,year.ebitda],['Debt service reserve (INR lakh)',year.service/p.lots,year.service],
    ['Cash after debt service (INR lakh)',(year.cfads-year.service)/p.lots,year.cfads-year.service],
   ]),
   table('Responsibility matrix',['Integrator duties (proposed)','AKBS duties'],[
    ['Supply day-old chicks and feed','Provide infrastructure, equipment and trained staff'],
    ['Provide technical, veterinary and agreed health support','Manage utilities, maintenance, biosecurity and welfare'],
    ['Lift birds and verify live weight','Monitor production and reconcile each batch'],
    ['Settle growing charges under agreed terms','Manage cash, reserves and debt repayment'],
   ]),
  ],paragraphs:['All integrator duties are subject to a signed agreement. EBITDA excludes depreciation, interest and tax. Keep a separate liquidity reserve for placement delays, deductions and unplanned outages.']},
  {title:'IB Integration and Production Lifecycle',tables:[table('Development and operations',['Stage','Action'],workflow)]},
  {title:'Farm Infrastructure',paragraphs:['Conceptual exterior and site arrangement. Final engineering, veterinary and integrator approvals are required.']},
  {title:'Dimensioned Farm Layout',landscape:true,paragraphs:['Conceptual floor plan. Equipment placement and quantities require qualified engineering and integrator approval.']},
  {title:'Cross-Section and Equipment Systems',paragraphs:['The proposed section includes insulated roofing and closed sidewalls, suspended feeding and drinking lines, and a concrete floor with litter.']},
  {title:'Machinery and Equipment',landscape:true,tables:[
   table('Indicative equipment and civil BOQ',['Item','Cost (INR lakh)','Annual WDV depreciation (%)'],p.items.map(i=>[i.name,i.cost,100/i.life])),
  ],paragraphs:['Vendor quotations, quantities, power demand, controller and sensor configuration, and backup capacity remain subject to approval.']},
  {title:'Project Cost',tables:[fields('Investment summary (INR lakh)',[
   ['Fixed capital',m.cost-p.working],['Initial working cash',p.working],['Total investment',m.cost],
  ])]},
  {title:'Means of Finance',tables:[fields('Funding structure (INR lakh)',[
   ['Term loan',m.loan],['Promoter equity',m.equity],['Total funding',m.cost],['Promoter contribution allocated',m.equity-m.marginGap],['Contribution reconciliation gap',m.marginGap],['Subsidy',0],
  ])]},
  {title:'Working Capital',landscape:true,tables:[series('Operating expenses and working capital (INR lakh)',[
   ['Operating expenses',y=>y.expense],['Receivables',y=>y.receivables],['Inventory',y=>y.inventory],['Trade payables',y=>y.payables],['Net working capital',y=>y.nwc],['Increase / release',y=>y.deltaNwc],
  ])],paragraphs:['Assumes 15 receivable days, 7 inventory days and 15 payable days. Confirm actual settlement periods and operating terms.']},
  {title:'Five-Year Profit and Loss',landscape:true,tables:[series('Production and growing charge projections',[
   ['Annual chick placement',()=>p.capacity*p.lots],['Expected live weight (kg)',()=>m.kg],
   ['Growing charge (INR/kg)',y=>m.kg?y.revenue*100000/m.kg:null],['Annual growing charges (INR lakh)',y=>y.revenue],
  ]),series('Income statement (INR lakh)',[
   ['Revenue',y=>y.revenue],['Operating expense',y=>y.expense],['EBITDA',y=>y.ebitda],['WDV depreciation',y=>y.dep],['Interest',y=>y.interest],['Profit before tax',y=>y.pbt],['Tax provision',y=>y.tax],['Net profit',y=>y.profit],
  ])],paragraphs:['Tax provision uses '+p.tax+'% of positive taxable projection before loss carry-forward. Operating expenses rise '+p.inflation+'% annually.']},
  {title:'Five-Year Balance Sheet',landscape:true,tables:[series('Balance sheet (INR lakh)',[
   ['Fixed assets',y=>y.netAssets],['Receivables',y=>y.receivables],['Inventory',y=>y.inventory],['Cash / funding shortfall',y=>y.cash],['Total assets',y=>y.assets],
   ['Promoter equity',()=>m.equity],['Retained earnings',y=>y.retained],['Outstanding loan',y=>y.closing],['Trade payables',y=>y.payables],['Liabilities and equity',y=>y.liabilities],['Reconciliation',y=>y.check],
  ])]},
  {title:'Five-Year Cash Flow',landscape:true,tables:[series('Cash flow (INR lakh)',[
   ['Opening cash',y=>y.openingCash],['Net profit',y=>y.profit],['Depreciation add-back',y=>y.dep],['Interest add-back',y=>y.interest],
   ['Increase / release in NWC',y=>y.deltaNwc],['Cash available for debt service',y=>y.cfads],['Interest paid',y=>y.interest],['Principal paid',y=>y.principal],['Closing cash',y=>y.cash],
  ])]},
  {title:'Loan Repayment',landscape:true,paragraphs:[p.tenure+' years including '+p.moratorium+' months of principal moratorium. Interest is payable monthly at '+p.rate+'% per year on the opening balance, with equal principal after the moratorium.'],tables:[
   table('Annual repayment (INR lakh)',['Year','Opening loan','Principal','Interest','Debt service','Closing loan','DSCR'],m.years.slice(0,p.tenure).map(y=>[String(y.year),m.monthly[(y.year-1)*12].opening,y.principal,y.interest,y.service,y.closing,y.dscr])),
  ]},
  {title:'DSCR and Financial Ratios',landscape:true,paragraphs:['Accounting DSCR uses EBITDA less tax divided by debt service. Cash debt coverage also deducts the increase in net working capital.'],tables:[series('Coverage and profitability',[
   ['Accounting DSCR (x)',y=>y.dscr],['Cash debt coverage (x)',y=>y.cashCoverage],['Debt / equity (x)',y=>y.debtEquity],['Current ratio (x)',y=>y.currentRatio],
   ['EBITDA margin (%)',y=>y.revenue?100*y.ebitda/y.revenue:null],['Net profit margin (%)',y=>y.revenue?100*y.profit/y.revenue:null],
   ['Operating break-even GC (INR/kg)',y=>m.kg?100000*y.expense/m.kg:null],
   ['Return on closing capital employed (%)',y=>y.netWorth+y.closing>0?100*(y.ebitda-y.dep)/(y.netWorth+y.closing):null],
  ])]},
  {title:'Risk and Sensitivity',landscape:true,paragraphs:appraisalWarnings(p,m),tables:[
   table('Year 1 GC sensitivity',['GC (INR/kg)','Revenue (lakh)','EBITDA (lakh)','Cash (lakh)','Accounting DSCR','Cash coverage','Aggregate DSCR'],sensitivity(p).map(y=>[y.rate,y.revenue,y.ebitda,y.cash,y.dscr,y.cashCoverage,y.aggregate])),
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
 const summary = detailRows('Executive Summary').filter(([label])=>[
  'Capacity and footprint','Integrator','Annual placement / live weight','Aggregate / minimum DSCR',
 ].includes(String(label)));
 const applicant = populated(detailRows('Company Profile').filter(([label])=>label!=='Project address'));
 const namedPromoters = project.directors.filter(person=>person.name.trim());
 const promoterRows = namedPromoters.map(person=>[person.name,person.role||'To be confirmed',person.margin>0?person.margin:'Allocation pending']);
 const years=model.years.slice(0,5);
 type Year=Model['years'][number];
 type FinancialRow=[label:string,value:((year:Year)=>number|null)|null,kind?:'group'|'total'];
 const statement=(title:string,rows:FinancialRow[]):Table=>({
  title,headers:['Particulars',...years.map(y=>'FY '+y.year)],
  rows:rows.map(([label,value])=>[label,...years.map(y=>value?value(y):null)]),
  rowKinds:Object.fromEntries(rows.flatMap((row,i)=>row[2]?[[i,row[2]]]:[])),
 });
 const hasTermLoan = model.loan>0;
 const fundingGap=(year:Year)=>Math.max(0,-year.cash);
 const hasGap=years.some(year=>fundingGap(year)>0);
 const debt=model.years.slice(0,project.tenure);
 const totalInterest=debt.reduce((sum,y)=>sum+y.interest,0);
 const totalPrincipal=debt.reduce((sum,y)=>sum+y.principal,0);
 const annualRepayment:Table={
  title:'Annual debt service schedule (INR lakh, except DSCR)',
  headers:['Year','Opening','Principal','Interest','Total debt service','Closing','DSCR (x)'],
  rows:[
   ...debt.map(y=>[String(y.year),model.monthly[(y.year-1)*12].opening,y.principal,y.interest,y.service,y.closing,y.dscr]),
   ['Total',model.loan,totalPrincipal,totalInterest,totalPrincipal+totalInterest,debt.at(-1)?.closing??0,null],
  ],
  rowKinds:{[debt.length]:'total'},
 };
 return [
  {title:'1. Executive Summary',tables:[
   fields('Project and financing highlights',[
    ['Project address',project.location],...summary,
    ['Project cost (INR lakh)',model.cost],['Proposed term loan (INR lakh)',model.loan],
    ['Promoter contribution (INR lakh)',model.equity],['Year 1 revenue (INR lakh)',model.years[0].revenue],
    ['Year 1 EBITDA (INR lakh)',model.years[0].ebitda],['Year 1 net profit (INR lakh)',model.years[0].profit],
   ]),
  ]},
  {title:'2. Applicant and Promoters',tables:[
   fields('Applicant and banking details',applicant),
   ...(promoterRows.length?[{title:'Promoters and proposed contributions',headers:['Name','Role','Amount (INR lakh)'],rows:promoterRows}]:[]),
  ]},
  {title:'3. Technical and Operating Plan',paragraphs:[
   'The project proposes one automated environment-controlled broiler shed. Revenue is earned on live weight lifted under proposed contract-growing terms.',
   'Site rights, equipment specifications, technical approvals and integrator terms are subject to verification before implementation.',
  ],tables:[...tables('Project Overview'),tables('Business Model')[1]]},
  {title:'4. Project Cost and Means of Finance',tables:[
   ...tables('Machinery and Equipment'),
   fields('Project cost and funding summary (INR lakh)',[
    ...detailRows('Project Cost'),['Proposed term loan',model.loan],['Promoter contribution',model.equity],
    ...(Math.abs(model.marginGap)>0.005?[['Promoter contribution allocation variance',model.marginGap]]:[]),
   ]),
  ]},
  {title:'5. Working Capital Assessment',landscape:true,paragraphs:section('Working Capital').paragraphs,tables:tables('Working Capital')},
  {title:'6. Projected Profit and Loss',startPage:true,paragraphs:section('Five-Year Profit and Loss').paragraphs,tables:[
   statement('Projected income statement (INR lakh unless noted)',[
    ['Operating performance',null,'group'],
    ['Growing charges and operating revenue',y=>y.revenue],['Less: operating expenses',y=>y.expense],
    ['EBITDA',y=>y.ebitda,'total'],['EBITDA margin (%)',y=>y.revenue?100*y.ebitda/y.revenue:null],
    ['Depreciation, finance costs and tax',null,'group'],
    ['Less: depreciation (WDV)',y=>y.dep],['Profit before interest and tax',y=>y.ebitda-y.dep,'total'],
    ['Less: interest on term loan',y=>y.interest],['Profit before tax',y=>y.pbt,'total'],
    ['Less: tax provision',y=>y.tax],['Profit after tax',y=>y.profit,'total'],
   ]),
  ]},
  {title:'7. Projected Balance Sheet',startPage:true,
   paragraphs:hasGap?['Projected negative cash is shown as an unfunded shortfall. No additional borrowing is assumed in the cash flow.']:undefined,
   tables:[statement('Balance sheet at financial year-end (INR lakh)',[
    ['Assets',null,'group'],['Net fixed assets',y=>y.netAssets],
    ['Trade receivables',y=>y.receivables],['Inventory',y=>y.inventory],['Cash and bank balances',y=>Math.max(0,y.cash)],
    ['Total current assets',y=>y.receivables+y.inventory+Math.max(0,y.cash),'total'],
    ['Total assets',y=>y.assets+fundingGap(y),'total'],
    ['Equity and liabilities',null,'group'],
    ['Promoter capital',()=>model.equity],['Retained earnings',y=>y.retained],['Total net worth',y=>y.netWorth,'total'],
    ['Term loan outstanding',y=>y.closing],['Trade payables',y=>y.payables],
    ...(hasGap?[['Unfunded cash shortfall',fundingGap] as FinancialRow]:[]),
    ['Total equity and liabilities',y=>y.liabilities+fundingGap(y),'total'],
   ])]},
  {title:'8. Projected Cash Flow',startPage:true,
   paragraphs:['Year 1 opens with the working cash included in the project cost. This statement covers the operating period after initial project funding.'],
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
  ...(hasTermLoan?[
   {title:'9. Loan Repayment',startPage:true,paragraphs:section('Loan Repayment').paragraphs,tables:[
    fields('Modeled term loan assumptions',[
     ['Loan amount (INR lakh)',model.loan],['Annual interest rate (%)',project.rate],
     ['Tenure (months)',project.tenure*12],['Principal moratorium (months)',project.moratorium],
     ['Principal method','Equal monthly principal after moratorium'],
     ['Aggregate accounting DSCR (x)',model.aggregate],['Minimum annual accounting DSCR (x)',model.minimum],
    ]),annualRepayment,
   ]},
   {...section('DSCR and Financial Ratios'),title:'10. Debt Coverage and Financial Ratios'},
  ]:[{...section('DSCR and Financial Ratios'),title:'9. Financial Ratios',paragraphs:undefined,
   tables:tables('DSCR and Financial Ratios').map(table=>({...table,rows:table.rows.filter(([label])=>label!=='Accounting DSCR (x)'&&label!=='Cash debt coverage (x)')}))}]),
  {...section('Risk and Sensitivity'),title:hasTermLoan?'11. Sensitivity and Key Risks':'10. Sensitivity and Key Risks',
   paragraphs:appraisalWarnings(project,model)},
  {...section('Implementation Timeline'),title:hasTermLoan?'12. Implementation Milestones':'11. Implementation Milestones'},
  {...section('Documents and Annexures'),title:hasTermLoan?'13. Appraisal Documents':'12. Appraisal Documents'},
  {title:'Annexure A. Conceptual Shed Layout',startPage:true,
   paragraphs:['Dimensions are indicative. Equipment placement and quantities require engineering and integrator approval.']},
  ...(hasTermLoan?[{...section('Monthly Repayment Annexure'),title:'Annexure B. Monthly Loan Repayment'}]:[]),
 ];
}
