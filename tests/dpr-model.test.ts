import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from '../src/features/dpr/model';
test('base DPR reconciles',()=>{const m=calculate(defaults);assert.equal(m.cost,125);assert.equal(m.loan,100);assert.ok(Math.abs(m.years[0].revenue-43.092)<1e-8);assert.ok(Math.abs(m.monthly.reduce((s,a)=>s+a.principal,0)-m.loan)<1e-8);assert.ok(m.years.every(a=>Math.abs(a.check)<1e-8));assert.ok(m.monthly.slice(0,9).every(a=>a.principal===0));});
test('changes recalculate and invalid tenure rejected',()=>{const m=calculate({...defaults,capacity:30000,margin:30,tenure:10});assert.equal(m.loan,87.5);assert.equal(m.monthly.length,120);assert.ok(m.years.every(a=>Math.abs(a.check)<1e-8));assert.throws(()=>calculate({...defaults,moratorium:96}));});
test('unlevered projects have no debt coverage ratio',()=>{const m=calculate({...defaults,margin:100});assert.equal(m.aggregate,null);assert.equal(m.minimum,null);});

test('revised DPR accounting basis',()=>{const m=calculate(defaults);assert.ok(Math.abs(m.years[0].dep-14.9)<1e-8);assert.ok(Math.abs(m.years[0].nwc-1.464054794520548)<0.01);assert.ok(Math.abs(m.years[0].cash-17.78)<0.02);assert.ok(Math.abs(m.years[4].netWorth-55.58)<0.02);});

test('all debt, statement and cash reconciliations hold when margin changes', () => {
 for (const margin of [0,20,35,100]) {
  const model = calculate({...defaults,margin});
  assert.equal(model.monthly.at(-1)?.closing,0);
  assert.ok(Math.abs(model.loan+model.equity-model.cost)<1e-9);
  for (const row of model.monthly) assert.ok(Math.abs(row.opening-row.principal-row.closing)<1e-9);
  for (const row of model.years) {
   assert.ok(Math.abs(row.check)<1e-9);
   assert.ok(Math.abs(row.openingCash+row.cfads-row.service-row.cash)<1e-9);
   assert.ok(Math.abs(row.interest-model.monthly.slice((row.year-1)*12,row.year*12).reduce((total,month)=>total+month.interest,0))<1e-9);
  }
 }
});

test('saved assumptions survive reopening and new fields receive defaults',async()=>{
 const {restoreProject} = await import('../src/features/dpr/model');
 const original = {gc:14,location:'Saved location',capacity:21000,expenses:16,preparerAddress:'Saved address',ifsc:'TEST0000001'};
 const restored = restoreProject(original);
 for (const [key,value] of Object.entries(original)) assert.equal(restored[key as keyof typeof restored],value);
 assert.equal(restored.contact,defaults.contact);
});

test('financial charts follow their own statement and preserve unavailable ratios', async()=>{
 const {statementCharts,statements}=await import('../src/features/dpr/statementCharts');
 const model=calculate(defaults);
 const firstYear=statements.map(([,statement])=>statementCharts(statement,model).map(chart=>[chart.title,chart.points[0].value]));
 assert.deepEqual(firstYear,[
  [['Growing Charge Revenue',model.years[0].revenue],['EBITDA',model.years[0].ebitda],['Net Profit After Tax',model.years[0].profit]],
  [['Total Assets',model.years[0].assets],['Net Worth',model.years[0].netWorth],['Outstanding Term Loan',model.years[0].closing]],
  [['Cash Available for Debt Service',model.years[0].cfads],['Debt Service Paid',model.years[0].service],['Closing Cash',model.years[0].cash]],
  [['Trade Receivables',model.years[0].receivables],['Inventory',model.years[0].inventory],['Net Working Capital',model.years[0].nwc]],
  [['Accounting DSCR',model.years[0].dscr],['Current Ratio',model.years[0].currentRatio],['EBITDA Margin',100*model.years[0].ebitda/model.years[0].revenue]],
  [['Net Profit After Tax',model.years[0].profit],['Net Profit on Initial Project Capital',100*model.years[0].profit/model.cost],['Net Profit on Initial Promoter Contribution',100*model.years[0].profit/model.equity]],
 ]);
 assert.equal(statementCharts('DSCR and Financial Ratios',calculate({...defaults,margin:100}))[0].points[0].value,null);
});

test('bank DPR retains the required financial statements and separates loan schedules', async()=>{
 const {bankReportSections}=await import('../src/features/dpr/report');
 const report=bankReportSections(defaults,calculate(defaults));
 for(const name of ['Projected Profit and Loss','Projected Balance Sheet','Projected Cash Flow'])
  assert.ok(report.some(section=>section.title.endsWith(name)));
 assert.ok(!report.some(section=>section.title.includes('Production Lifecycle')));
 assert.equal(report.find(section=>section.title.startsWith('Annexure B.'))?.tables?.[0].rows.length,96);
 const equityFunded={...defaults,margin:100};
 assert.ok(!bankReportSections(equityFunded,calculate(equityFunded)).some(section=>section.title.includes('Loan Repayment')));
});

test('bank DPR uses portrait A4 for the branch letter and landscape for the appraisal',async()=>{
 const {generateDpr}=await import('../src/features/dpr/printDpr');
 const doc=generateDpr(defaults,calculate(defaults),{version:'Draft',date:'2026-12-13'});
 for(let page=1;page<=doc.getNumberOfPages();page++){
  doc.setPage(page);
  assert.ok(Math.abs(doc.internal.pageSize.getWidth()-(page===2?210:297))<0.05);
  assert.ok(Math.abs(doc.internal.pageSize.getHeight()-(page===2?297:210))<0.05);
 }
 assert.ok(doc.getNumberOfPages()>1);
});

test('bank DPR statements reconcile to the model for the base and a funding-shortfall case',async()=>{
 const {bankReportSections}=await import('../src/features/dpr/report');
 for(const project of [defaults,{...defaults,gc:0}]){
  const model=calculate(project);
  const report=bankReportSections(project,model);
  const row=(title:string,label:string)=>report.find(section=>section.title.endsWith(title))?.tables?.flatMap(table=>table.rows).find(cells=>cells[0]===label);
  for(let i=0;i<5;i++){
   const year=model.years[i],col=i+1;
   assert.equal(row('Projected Profit and Loss','Profit after tax')?.[col],year.profit);
   assert.equal(row('Projected Cash Flow','Closing cash balance / (shortfall)')?.[col],year.cash);
   const assets=Number(row('Projected Balance Sheet','Total assets')?.[col]);
   const equityAndLiabilities=Number(row('Projected Balance Sheet','Total equity and liabilities')?.[col]);
   assert.ok(Math.abs(assets-equityAndLiabilities)<1e-8);
   assert.equal(row('Projected Balance Sheet','Cash and bank balances')?.[col],Math.max(0,year.cash));
  }
  const annual=report.find(section=>section.title.includes('Loan Repayment, DSCR'))?.tables?.[0];
  const closing=annual?.rows.find(cells=>cells[0]==='Closing balance');
  const principal=annual?.rows.find(cells=>cells[0]==='Less: principal repaid');
  assert.equal(closing?.at(-1),0);
  assert.equal(annual?.headers.length,11);
  assert.ok(Math.abs((principal?.slice(1).reduce<number>((sum,value)=>sum+Number(value),0)??0)-model.loan)<1e-8);
 }
});

test('farm cost groups reconcile to configured capital costs without double counting',async()=>{
 const {farmBudget}=await import('../src/features/dpr/farmBudget');
 const budget=farmBudget(defaults);
 assert.equal(budget.civil.total,62);
 assert.equal(budget.equipment.total,50);
 assert.equal(budget.utilities.total,8);
 assert.equal(Object.values(budget).reduce((sum,bucket)=>sum+bucket.total,0)+defaults.working,calculate(defaults).cost);
 const custom={...defaults,items:[...defaults.items,{name:'Custom site provision',cost:2.5,life:10}]};
 assert.equal(farmBudget(custom).other.total,2.5);
});


test('executive dashboard exports all three approved landscape pages',async()=>{
 const {generateDashboard}=await import('../src/features/dpr/printDashboard');
 const doc=generateDashboard(defaults,calculate(defaults),'2026-12-13');
 assert.equal(doc.getNumberOfPages(),3);
 assert.ok(Math.abs(doc.internal.pageSize.getWidth()-297)<0.05);
});

test('projected subsidies export separately until an upfront capital grant is confirmed', async()=>{
 const {bankReportSections}=await import('../src/features/dpr/report');
 const project={...defaults,subsidy:{scheme:'capital' as const,name:'Example capital grant',rate:25,eligibleCost:80,confirmedUpfront:false}};
 const original=calculate(project);
 assert.equal(original.subsidy.estimate,20);
 assert.equal(original.loan,100);
 project.subsidy.confirmedUpfront=true;
 const revised=calculate(project);
 assert.equal(revised.loan,80);
 assert.equal(revised.loan+revised.equity+revised.subsidy.applied,revised.cost);
 assert.ok(revised.years.every(year=>Math.abs(year.check)<1e-8));
 const section=bankReportSections(project,revised).find(item=>item.title.includes('Subsidy and Interest Subvention'));
 assert.ok(section?.tables?.flatMap(table=>table.rows).some(([label,value])=>label==='Scheme'&&value==='Example capital grant'));
 assert.ok(section?.tables?.flatMap(table=>table.rows).some(([label,value])=>label==='Term loan'&&value===80));
 const interest=calculate({...project,subsidy:{...project.subsidy,scheme:'ahidf',rate:3}});
 assert.equal(interest.subsidy.estimate,2.4);
 assert.equal(interest.loan,100);
});

test('investment returns use initial capital and four CAGR intervals over five years',async()=>{
 const {investmentReturns}=await import('../src/features/dpr/investmentReturns');
 const model=calculate(defaults);
 const result=investmentReturns(model);
 assert.equal(result.cumulativeProfit,model.years.slice(0,5).reduce((sum,year)=>sum+year.profit,0));
 assert.ok(Math.abs(result.years[0].profitOnCapital!-100*model.years[0].profit/model.cost)<1e-10);
 assert.ok(Math.abs(result.cumulativeMarginReturn!-100*result.cumulativeProfit/model.equity)<1e-10);
 assert.equal(result.profitCagr,100*((model.years[4].profit/model.years[0].profit)**0.25-1));
 const withoutMargin=investmentReturns(calculate({...defaults,margin:0,gc:0}));
 assert.equal(withoutMargin.profitCagr,null);
 assert.equal(withoutMargin.years[0].profitOnMargin,null);
 assert.equal(withoutMargin.years[0].netMargin,null);
 assert.ok(withoutMargin.years[0].profitOnCapital!<0);
});

test('balance sheet classification and long-tenure repayment reconcile in both report views',async()=>{
 const {reportSections,bankReportSections}=await import('../src/features/dpr/report');
 const project={...defaults,tenure:17,gc:0};
 const model=calculate(project);
 const first=model.years[0];
 assert.ok(first.cashShortfall>0);
 assert.equal(first.currentPrincipal,model.years[1].principal);
 assert.equal(first.currentAssets,first.inventory+first.receivables);
 assert.equal(first.currentRatio,first.currentAssets/first.currentLiabilities);
 for(const report of [reportSections(project,model),bankReportSections(project,model)]){
  const rows=report.find(section=>section.title.endsWith('Balance Sheet'))?.tables?.[0].rows;
  const cell=(label:string)=>rows?.find(row=>row[0]===label)?.[1];
  assert.equal(cell('Unfunded cash shortfall'),first.cashShortfall);
  assert.equal(cell('Current portion of term loan'),first.currentPrincipal);
  assert.ok(Math.abs(Number(cell('Total assets'))-Number(cell('Total equity and liabilities')))<1e-9);
 }
 const bank=bankReportSections(project,model);
 const annual=bank.find(section=>section.title.includes('Loan Repayment, DSCR'))?.tables?.slice(0,2)??[];
 const principal=annual.flatMap(table=>table.rows.find(row=>row[0]==='Less: principal repaid')?.slice(1)??[]);
 assert.equal(annual[1].headers.at(-1),'FY 17');
 assert.ok(Math.abs(principal.reduce<number>((sum,value)=>sum+Number(value),0)-model.loan)<1e-9);
});

test('final cost template reconciles per-lot and annual working capital in all three farming models',async()=>{
 const {newProject,restoreProject}=await import('../src/features/dpr/model');
 const contract=newProject();
 const base=calculate(contract);
 const close=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' != '+expected);
 close(base.capex,119.5);
 close(base.cost,124.5);
 close(base.openingWorking,5);
 close(base.workingCapital!.feedKg,75240);
 close(base.workingCapital!.base.integrator,37.5912);
 close(base.workingCapital!.grossProvision,42.5912);
 close(base.years[0].revenue,47.4012);
 close(base.years[0].expense,21);
 close(base.years[0].ebitda,26.4012);
 const saved=restoreProject(JSON.parse(JSON.stringify(contract)));
 assert.deepEqual(saved,contract);
 const independent=calculate({...contract,workingCapital:{...contract.workingCapital!,model:'independent',marketPrice:100}});
 close(independent.workingCapital!.assessed,46.67988);
 close(independent.cost,166.5);
 close(independent.years[0].revenue,319.2);
 close(independent.years[0].expense,284.1384);
 close(independent.workingCapital!.base.integrator,0);
 const hybrid=calculate({...contract,workingCapital:{...contract.workingCapital!,model:'hybrid',marketPrice:100}});
 close(hybrid.years[0].revenue,183.3006);
 close(hybrid.years[0].expense,152.5692);
 for(const model of [base,independent,hybrid]){
  close(model.equity+model.loan+model.subsidy.applied,model.cost);
  close(model.monthly.reduce((sum,row)=>sum+row.principal,0),model.loan);
  for(const year of model.years){
   close(year.check,0);
   close(year.cash,year.openingCash+year.cfads-year.service);
  }
 }
});

test('poultry KCC assessment caps the indicative split without changing base cash flow or loan',async()=>{
 const {newProject,restoreProject}=await import('../src/features/dpr/model');
 const {newPoultryAssistance}=await import('../src/features/dpr/assistance');
 const {bankReportSections}=await import('../src/features/dpr/report');
 const project=newProject();
 const original=calculate(project);
 const tracked={...project,poultryAssistance:{...newPoultryAssistance(),applicant:'individual' as const,shed:'leased' as const,
  requested:7,districtScale:4,bankAcceptedBase:3.5,sanctioned:7,drawn:2,stage:'Disbursed' as const}};
 const hypothetical=calculate(tracked);
 assert.equal(hypothetical.poultryAssistance.requested,3.5);
 assert.equal(hypothetical.poultryAssistance.sanctioned,0);
 assert.deepEqual(hypothetical.monthly,original.monthly);
 assert.deepEqual(hypothetical.years,original.years);
 tracked.poultryAssistance.reference='Bank decision reference';
 tracked.poultryAssistance.evidence='Draw statement reference';
 const reopened=restoreProject(JSON.parse(JSON.stringify(tracked)));
 const recorded=calculate(reopened);
 assert.equal(recorded.poultryAssistance.drawn,2);
 assert.equal(recorded.cost,124.5);
 assert.ok(bankReportSections(reopened,recorded).some(section=>section.title.includes('Government Assistance')));
});

 test('AKBS financing preset funds all opening working cash separately and models the GC endpoints',async()=>{
  const {newProject,applyAkbsFinancing,workingScenarios,restoreProject}=await import('../src/features/dpr/model');
  const project=newProject(), model=calculate(project);
  const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
  assert.equal(project.gc,14.85); assert.equal(project.gcMax,17.85); assert.equal(project.margin,20);
  assert.equal(project.tenure,7); assert.equal(project.moratorium,6);
  close(model.capex,119.5); close(model.openingWorking,5); close(model.selfFundedWorking,5);
  close(model.marginBase,124.5); close(model.loan,99.6); close(model.equity,24.9);
  close(model.equity-model.selfFundedWorking,19.9);
  assert.equal(model.monthly.length,84); assert.ok(model.monthly.slice(0,6).every(row=>row.principal===0&&row.interest>0));
  close(model.monthly[83].closing,0); close(model.monthly.reduce((s,row)=>s+row.principal,0),model.loan);
  const cases=workingScenarios(project); assert.equal(cases.length,3);
  close(cases[0].year.revenue,47.4012); close(cases[2].year.revenue,56.9772);
  assert.equal(restoreProject(JSON.parse(JSON.stringify(project))).gcMax,17.85);
  const edited={...project,bank:'Existing bank',items:project.items.map(i=>({...i,cost:i.cost+1}))};
  assert.deepEqual(applyAkbsFinancing(edited).items,edited.items); assert.equal(applyAkbsFinancing(edited).bank,'Existing bank');
 });

 test('inclusive margin never finances promoter-only working cash through term debt',async()=>{
  const {newProject}=await import('../src/features/dpr/model');
  const project=newProject();
  for(const margin of [0,2,25,40,100]){
   const model=calculate({...project,margin});
   assert.ok(model.equity>=model.openingWorking);
   assert.ok(model.loan<=model.capex+1e-8);
   assert.ok(Math.abs(model.loan+model.equity+model.subsidy.applied-model.cost)<1e-8);
   assert.ok(model.years.every(y=>Math.abs(y.check)<1e-8));
  }
 });

test('coverage ratios reconcile to annual and aggregate cash flows',async()=>{
 const {newProject}=await import('../src/features/dpr/model');
 const m=calculate({...newProject(),rate:8.55,margin:20});
 const debt=m.years.filter(y=>y.service>0);
 const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-8);
 for(const y of debt){
  near(y.dscr!, (y.profit+y.dep+y.interest)/y.service);
  near(y.cashCoverage!, (y.profit+y.dep+y.interest-y.deltaNwc)/y.service);
 }
 const total=debt.reduce((a,y)=>a+y.service,0);
 near(m.aggregate!,debt.reduce((a,y)=>a+y.profit+y.dep+y.interest,0)/total);
 near(m.aggregateCashCoverage!,debt.reduce((a,y)=>a+y.cfads,0)/total);
 near(m.minimumCashCoverage!,Math.min(...debt.map(y=>y.cashCoverage!)));
});
test('IRR accepts a unique root despite an intervening negative cash year',async()=>{
 const {irr}=await import('../src/features/dpr/cashReturns');
 const value=irr([-25,6.62,1.02,.80,.58,.37,.14,-.10,14.57,13.29,11.97]);
 assert.ok(value!==null&&Math.abs(value-10.11081)<.001);
 assert.equal(irr([-100,230,-132]),null);
});

test('optional consultancy fees reconcile through financial statements and both PDF exporters',async()=>{
 const {newProject,consultancyDefaults,restoreProject}=await import('../src/features/dpr/model');
 const {generateDpr}=await import('../src/features/dpr/printDpr');
 const {generateDashboard}=await import('../src/features/dpr/printDashboard');
 const {bankReportSections}=await import('../src/features/dpr/report');
 const base={...newProject(),rate:8.55,tax:25.168,bank:'Central Bank of India',branch:'Silwani'};
 const farm=calculate(base);
 const project=restoreProject({...base,consultancy:{...consultancyDefaults,enabled:true}});
 const combined=calculate(project);
 const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7);
 near(combined.years[0].consultancyRevenue,25);
 near(combined.years[0].consultancyExpense,7.5);
 near(combined.years[0].revenue-farm.years[0].revenue,25);
 near(combined.years[0].receivables-farm.years[0].receivables,25*30/365);
 near(combined.loan,farm.loan);
 assert.ok(combined.aggregate!>farm.aggregate!);
 assert.ok(combined.years.every(y=>Math.abs(y.check)<1e-7));
 assert.ok(bankReportSections(project,combined).some(s=>s.tables?.some(t=>t.title.includes('Development & Consultancy'))));
 assert.ok(generateDpr(project,combined,{version:'Test',date:'2026-12-17'}).getNumberOfPages()>10);
 assert.equal(generateDashboard(project,combined,'2026-12-17').getNumberOfPages(),3);
 assert.throws(()=>calculate({...project,consultancy:{...project.consultancy!,feePct:6}}));
});

test('approved signature renders on covering letter and declaration only',async()=>{
 const {newProject,restoreProject}=await import('../src/features/dpr/model');
 const {generateDpr}=await import('../src/features/dpr/printDpr');
 // Synthetic 1x1 PNG fixture, never an actual personal signature.
 const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP1sAAAAASUVORK5CYII=';
 const project=restoreProject({...newProject(),signature:{name:'Test authorised signer',designation:'Director',image,enabled:true}});
 const doc=generateDpr(project,calculate(project),{version:'Test',date:'2026-12-17'});
 const pages=(doc.internal as unknown as {pages:string[][]}).pages;
 const drawn=pages.map((commands,index)=>({index,commands:commands?.join('\n')??''})).filter(p=>p.commands.includes('Test authorised signer'));
 assert.equal(drawn.length,2);
 assert.equal(drawn[0].index,2);
 assert.ok(drawn.every(p=>/\/I\d+ Do/.test(p.commands)));
 const unsigned={...project,signature:{...project.signature!,enabled:false}};
 const blank=generateDpr(unsigned,calculate(unsigned),{version:'Test',date:'2026-12-17'});
 assert.ok(!(blank.internal as unknown as {pages:string[][]}).pages.some(commands=>commands?.join('\n').includes('Test authorised signer')));
});
