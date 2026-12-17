import { poultrySupportScenarios } from './subsidy';

import { jsPDF } from 'jspdf';
import { calculate, poultryCompanyName, workingScenarios, type Dpr } from './model';
import { investmentReturns } from './investmentReturns';
import type { Model } from './report';

const navy = '#193958';
const blue = '#2779cb';
const orange = '#e67937';
const gold = '#ddb02b';
const green = '#32876c';
const palette = [blue, orange, green, gold, '#785e9d'];
const number = (value: number) => value.toLocaleString('en-IN',{maximumFractionDigits:2});
const money = (value: number) => 'INR '+number(value)+' L';
const ratio = (value: number|null) => value===null?'N/A':value.toFixed(2)+'x';

export function generateDashboard(project:Dpr, model:Model, date:string) {
 const doc=new jsPDF({orientation:'landscape',format:'a4',unit:'mm',compress:true});
 doc.setProperties({title:project.company+' | Executive Dashboard',author:project.prepared});
 const first=model.years[0];
 const returns=investmentReturns(model);
 const percent=(value:number|null)=>value===null?'N/A':value.toFixed(2)+'%';
 const years=model.years.slice(0,Math.min(10,Math.max(5,project.tenure)));
 const panel=(x:number,y:number,w:number,h:number,fill='#ffffff')=>
  doc.setFillColor(fill).roundedRect(x,y,w,h,2,2,'F');
 function label(value:string,x:number,y:number,size=9,bold=false,color=navy,width=270,maxLines=2) {
  doc.setFont('helvetica',bold?'bold':'normal').setFontSize(size).setTextColor(color);
  const clean=value.replace(/[–—]/g,'-').replaceAll('₹','INR ');
  doc.text(doc.splitTextToSize(clean,width).slice(0,maxLines),x,y);
 }
 function page(title:string,subtitle:string,n:number) {
  if(n>1)doc.addPage('a4','landscape');
  doc.setFillColor('#f1f4f8').rect(0,0,297,210,'F');
  panel(10,9,277,20,navy);
  doc.setFillColor(gold).rect(12,28,273,.7,'F');
  label(title,15,17,17,true,'#ffffff');
  label(subtitle,15,24,8,false,'#ffffff',192,1);
  label(project.company,215,16,8,true,'#ffffff',66);
  label('Page '+n+' of 3',215,24,8,false,'#ffffff');
  label('Projected figures | '+date,10,203,8);
 }
 function tiles(entries:string[][],y:number) {
  const w=277/entries.length-2;
  entries.forEach(([key,value,detail],i)=>{
   const x=10+i*(w+2);
   panel(x,y,w,22);
   label(key,x+4,y+5,8,true,navy,w-8,1);
   label(value,x+4,y+13,14,true,navy,w-8,1);
   label(detail,x+4,y+18,7,false,navy,w-8,1);
  });
 }
 function flow(title:string,entries:string[][],y:number) {
  panel(10,y,277,29);
  label(title,14,y+5,10,true);
  const w=262/entries.length;
  entries.forEach(([name,detail],i)=>{
   const x=15+i*w;
   panel(x,y+9,w-4,16,'#eaf1f9');
   label(name,x+3,y+15,9,true,navy,w-10,1);
   label(detail,x+3,y+20,7,false,navy,w-10,1);
  });
 }
 function ledger(title:string,center:string,entries:[string,number][],x:number, format=money) {
  panel(x,123,91,45);
  label(title,x+4,129,10,true);
  const total=entries.reduce((sum,[,value])=>sum+Math.max(0,value),0);
  doc.setDrawColor('#e8eef5').setLineWidth(4).circle(x+18,149,11,'S');
  let angle=-Math.PI/2;
  entries.forEach(([key,value],i)=>{
   const color=palette[i%palette.length];
   const end=angle+(total?Math.max(0,value)/total:0)*Math.PI*2;
   doc.setDrawColor(color);
   for(let at=angle;at<end;at+=.035){
    const next=Math.min(end,at+.035);
    doc.line(x+18+11*Math.cos(at),149+11*Math.sin(at),x+18+11*Math.cos(next),149+11*Math.sin(next));
   }
   angle=end;
   doc.setFillColor(color).rect(x+34,134+i*5.7,2,2,'F');
   label(key,x+38,136+i*5.7,7,false,navy,26,1);
   label(format(value),x+65,136+i*5.7,7,true,navy,24,1);
  });
  doc.setFont('helvetica','bold').setFontSize(8).setTextColor(navy);
  doc.text(center,x+18,150,{align:'center',maxWidth:18});
 }
 const placements=project.capacity*project.lots;
 const debtShare=first.revenue?100*first.service/first.revenue:0;
 const costShare=first.revenue?100*first.expense/first.revenue:0;
 const surplus=100-debtShare-costShare;
 page('Executive Summary',(project.bank||'Proposed term loan')+' | '+number(project.capacity)+'-bird EC broiler farm | '+project.location,1);
 tiles([
  ['Project cost',money(model.cost),model.excludesOpeningCash?'Fixed capital investment':'Fixed investment and opening working cash'],
  ['Term loan sought',money(model.loan),project.tenure+' years | '+project.moratorium+' months principal moratorium'],
  ['Promoter funds',money(model.equity),number(model.cost?100*model.equity/model.cost:0)+'% of total cost'+(model.selfFundedWorking?' incl. opening working cash':'')],
  ['Aggregate accounting DSCR',ratio(model.aggregate),'Min '+ratio(model.minimum)+' | Cash '+ratio(model.aggregateCashCoverage)+' / '+ratio(model.minimumCashCoverage)],
 ],34);
 tiles([
  ['Annual revenue',money(first.revenue),project.consultancy?.enabled?'Combined farm and professional fees':'Year 1 operating revenue'],
  ['EBITDA',money(first.ebitda),first.revenue?number(100*first.ebitda/first.revenue)+'% of revenue':'Year 1'],
  ['Birds placed',number(placements),number(project.lots)+' lots per year'],
  ['Live weight lifted',number(model.kg/1000)+' t',number(project.mortality)+'% mortality assumed'],
 ],59);
 // Revenue streams are separate from financing and never count client capex as AKBS turnover.
 panel(10,86,277,33);
 label('Revenue sources | Year 1 projected',14,91,10,true);
 const farmShare=first.revenue>0?100*first.farmRevenue/first.revenue:0;
 const feeShare=first.revenue>0?100*first.consultancyRevenue/first.revenue:0;
 const revenueCards=project.consultancy?.enabled?[
  {name:'01  '+model.businessModel+' poultry',amount:money(first.farmRevenue),share:farmShare,color:blue,
   basis:number(model.kg)+' kg x INR '+number(model.workingCapital?.base.price??project.gc)+'/kg | '+number(project.lots)+' lots'},
  {name:'02  Farm development & consultancy',amount:money(first.consultancyRevenue),share:feeShare,color:green,
   basis:number(project.consultancy.projects)+' projects x '+money(project.consultancy.averageValue)+' x '+number(project.consultancy.feePct)+'% fee'},
 ]:[
  {name:model.businessModel,amount:money(first.farmRevenue),share:farmShare,color:blue,
   basis:number(model.kg)+' kg x INR '+number(model.workingCapital?.base.price??project.gc)+'/kg | '+number(project.lots)+' lots'},
 ];
 const revenueWidth=268/revenueCards.length;
 revenueCards.forEach((item,i)=>{
  const x=14+i*revenueWidth;
  panel(x,94,revenueWidth-3,18,'#eaf1f9');
  doc.setFillColor(item.color).roundedRect(x,94,1.4,18,.5,.5,'F');
  label(item.name,x+4,98.5,8.5,true,navy,revenueWidth-12,1);
  label(item.amount,x+4,104,12,true,item.color,revenueWidth-12,1);
  doc.setFont('helvetica','bold').setFontSize(9).setTextColor(item.color);
  doc.text(number(item.share)+'% of revenue',x+revenueWidth-8,104,{align:'right'});
  label(item.basis,x+4,109,7,false,navy,revenueWidth-12,1);
 });
 label(project.consultancy?.enabled?'Consultancy fees are projected, not guaranteed; client mandates and collections subject to verification.':'Farm income is projected and subject to production and realization assumptions.',14,116.3,7,false,navy,267,1);
 ledger('Project cost',money(model.cost),[
  ['Fixed investment',model.capex],...(model.excludesOpeningCash?[]:[['Opening AKBS cash',model.openingWorking] as [string,number]]),
 ],10);
 ledger('Means of finance',money(model.cost),[
  ['Term loan',model.loan],['Promoter margin',model.equity],['Upfront subsidy',model.subsidy.applied],
 ],103);
 if(first.revenue>0 && surplus>=0)ledger('Out of every INR 100 earned','INR '+number(surplus),[
  ['Loan dues',debtShare],['Running costs',costShare],['Before tax and WC',surplus],
 ],196,value=>'INR '+number(value));
 else {
  panel(196,123,91,45);
  label('Operating cash and debt service',200,129,10,true);
  label('Cash available '+money(first.cfads),200,141);
  label('Loan dues '+money(first.service),200,148);
 }
 tiles([
  ['Total net profit (5 years)',money(returns.cumulativeProfit),'After interest and tax'],
  ['Profit on total capital',percent(returns.cumulativeCapitalReturn),'5-year profit / initial project cost'],
  ['Profit on promoter contribution',percent(returns.cumulativeMarginReturn),'5-year profit / initial promoter funds'],
  ['Net profit CAGR',percent(returns.profitCagr),'Year 1 to Year 5'],
 ],174);

 type Series = {name:string;values:(number|null)[];color:string};
 function chart(title:string,series:Series[],x:number,y:number,w:number,h:number,line=false) {
  panel(x,y,w,h);
  label(title,x+4,y+5,10,true,navy,w-8,1);
  series.forEach(({name,color},i)=>{
   doc.setFillColor(color).rect(x+5+i*53,y+8,2,2,'F');
   label(name,x+9+i*53,y+10,7,false,navy,46,1);
  });
  const values=series.flatMap(item=>item.values.filter((v):v is number=>v!==null));
  const hi=Math.max(line?1:0,...values)*1.18 || 1;
  const lo=Math.min(0,...values)*1.18;
  const left=x+12,right=x+w-5,top=y+15,bottom=y+h-7;
  const ordinate=(value:number)=>bottom-(value-lo)/(hi-lo)*(bottom-top);
  const slot=(right-left)/years.length;
  for(const value of [lo,(lo+hi)/2,hi]){
   const at=ordinate(value);
   doc.setDrawColor('#dce5ee').setLineWidth(.25).line(left,at,right,at);
   label(number(value),x+2,at+1,6,false,navy,10,1);
  }
  if(line)doc.setDrawColor(orange).setLineDashPattern([1,1],0).line(left,ordinate(1),right,ordinate(1)).setLineDashPattern([],0);
  years.forEach((year,i)=>{
   label('Y'+year.year,left+i*slot+slot*.35,bottom+4,6);
   series.forEach(({values,color},j)=>{
    const v=values[i];
    if(v===null)return;
    const at=ordinate(v);
    const cx=left+i*slot+slot*.5;
    if(line){
     const prior=values[i-1];
     if(prior!=null)doc.setDrawColor(color).setLineWidth(.65).line(cx-slot,ordinate(prior),cx,at);
     doc.setFillColor(color).circle(cx,at,.8,'F');
     label(v.toFixed(2),cx-3,at-2,6,true);
    }else{
     const width=slot*.78/series.length;
     const zero=ordinate(0);
     const barX=cx-slot*.39+j*width;
     doc.setFillColor(color).rect(barX,Math.min(zero,at),width*.88,Math.abs(at-zero),'F');
     if(series.length===1)label(number(v),barX,at+(v<0?2.5:-1),6,true,navy,slot,1);
    }
   });
  });
 }
 const series=(name:string,key:keyof Pick<Model['years'][number],'revenue'|'ebitda'|'cfads'|'service'|'profit'|'closing'|'dscr'|'cashCoverage'>,color=blue):Series=>({name,color,values:years.map(y=>y[key])});
 page('Financial Trends',number(project.lots)+' lots per year | INR '+number(model.workingCapital?.base.price??project.gc)+' / kg base realization | '+number(project.escalation)+'% annual escalation',2);
 chart('Revenue and EBITDA (INR lakh)',[series('Revenue','revenue'),series('EBITDA','ebitda',orange)],10,34,137,55);
 chart('Cash available vs loan dues (INR lakh)',[series('Cash available','cfads'),series('Principal and interest','service',orange)],150,34,137,55);
 chart('Profit after tax (INR lakh)',[series('Profit after tax','profit')],10,92,137,55);
 chart('Loan balance at year-end (INR lakh)',[series('Outstanding loan','closing')],150,92,137,55);
 chart('Debt coverage (x) | Dashed line at 1.00',[series('Accounting DSCR','dscr'),series('Cash coverage','cashCoverage','#d97706')],10,150,277,47,true);

 page('Risk and Readiness',project.consultancy?.enabled?'Consultancy fees are projected, not contracted; verify client mandates and collections.':project.workingCapital?'Full-tenure coverage across all scheduled repayment years':'Stress test uses the lowest accounting DSCR in any repayment year',3);
 panel(10,34,277,72);
 label(project.workingCapital?'Stress test: aggregate accounting DSCR':'Stress test: minimum DSCR',14,41,11,true);
 const downside=Math.max(1,project.lots-1);
 const stress:[string,number|null][]=project.workingCapital?workingScenarios(project).map(scenario=>[scenario.label,scenario.aggregate]):[
  ['Base case',model.minimum],
  ['One additional lot',calculate({...project,lots:project.lots+1}).minimum],
  ['One fewer lot',project.lots>1?calculate({...project,lots:downside}).minimum:null],
  ['Growing charge +10%',calculate({...project,gc:project.gc*1.1}).minimum],
  ['Growing charge -10%',calculate({...project,gc:project.gc*.9}).minimum],
  ['Growing charge -10%, operating costs +10%',calculate({...project,gc:project.gc*.9,expenses:project.expenses*1.1}).minimum],
 ];
 if(project.consultancy?.enabled){const farm=calculate({...project,consultancy:{...project.consultancy,enabled:false}});stress.unshift(['Poultry only (no fees)',project.workingCapital?farm.aggregate:farm.minimum]);}
 const scale=160/Math.max(1.15,...stress.map(([,value])=>value??0));
 stress.forEach(([name,value],i)=>{
  const y=48+i*9;
  label(name,14,y+3,8,false,navy,63,1);
  if(value!==null){
   doc.setFillColor(value>=1?blue:orange).roundedRect(79,y,Math.max(.4,Math.max(0,value)*scale),3,.8,.8,'F');
  }
  label(ratio(value),244,y+3,8,true);
 });
 doc.setDrawColor(navy).setLineWidth(.25).setLineDashPattern([1,1],0).line(79+scale,45,79+scale,101).setLineDashPattern([],0);
 flow('Timeline (proposed)',[
  ['Appraisal','Sanction and approvals'],['Construction','Site and shed readiness'],['Commissioning','Installation and trial'],
  ['Operations','First production lot'],['Loan maturity','Modeled year '+project.tenure],
 ],110);
 panel(10,144,137,48);
 panel(150,144,137,48);
 label('Subsidy and interest subvention',14,153,12,true);
 if(project.company===poultryCompanyName){
  const aid=poultrySupportScenarios(model.capex,model.loan);
  label('MP capital subsidy: 25% illustration | '+money(aid.indicativeStateGrant),14,161,8,false,navy,125);
  label('AHIDF: 3 percentage points p.a. for eligible activities',14,168,8,false,navy,125);
  label('SC CGTMSE: 85% illustration | '+money(aid.indicativeGuarantee),14,175,8,false,navy,125);
  label('Eligibility and sanction pending. Base grant applied: '+money(model.subsidy.applied),14,182,8,false,navy,125);
 }else if(model.subsidy.active){
  label(model.subsidy.name,14,161,9,true,navy,125);
  label(number(model.subsidy.rate)+'%'+(model.subsidy.capital?'':' annually')+' | Estimated benefit '+money(model.subsidy.estimate),14,171,9,false,navy,125);
  label(model.subsidy.applied?'Upfront funding applied: '+money(model.subsidy.applied):'Shown separately from base projections',14,180,9,false,navy,125);
 }else{
  label(project.poultryAssistance?'Poultry KCC: '+model.poultryAssistance.status+' | Indicative '+money(model.poultryAssistance.requested):'No subsidy scheme selected.',14,163,10,false,navy,124);
 }
 label('Needed before sanction',154,153,12,true);
 ['Signed integrator agreement and growing-charge terms','Applicant KYC, financial records and margin evidence','Land title or use rights and technical approvals','Civil estimates and equipment quotations','Lender approval of terms and guarantee eligibility'].forEach((item,i)=>label(item,154,161+i*5,8));
 return doc;
}
