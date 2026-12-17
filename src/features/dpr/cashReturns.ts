import type { Dpr } from './model';
import type { Model } from './report';

function npv(flows:number[],rate:number) {
 return flows.reduce((sum,flow,year)=>sum+flow/(1+rate)**year,0);
}

// Search for real roots over a logarithmic discount-factor grid.
 // Return null if no root or multiple distinct roots are detected.
export function irr(flows:number[]) {
 if(flows.some(v=>!Number.isFinite(v))||!flows.some(v=>v<0)||!flows.some(v=>v>0))return null;
 const roots:number[]=[];
 const add=(r:number)=>{if(!roots.some(x=>Math.abs(x-r)<1e-7))roots.push(r);};
 let left=-.9999,fl=npv(flows,left);
 for(let i=1;i<=4096;i++){
  const right=Math.exp(Math.log(.0001)+(Math.log(1025)-Math.log(.0001))*i/4096)-1;
  const fr=npv(flows,right);
  if(fr===0)add(right);
  if(Number.isFinite(fl)&&Number.isFinite(fr)&&Math.sign(fl)!==Math.sign(fr)&&fl!==0&&fr!==0){
   let a=left,b=right,fa=fl;
   for(let j=0;j<70;j++){const m=(a+b)/2,fm=npv(flows,m);if(Math.sign(fm)===Math.sign(fa)){a=m;fa=fm;}else b=m;}
   add((a+b)/2);
  }
  left=right;fl=fr;
 }
 return roots.length===1?100*roots[0]:null;
}

export function cashReturns(project:Dpr,model:Model) {
 const horizon=model.years.length;
 const discount=project.workingCapital?.discountRate??12;
 const projectFlows=[-model.cost,...model.years.map(year=>
  year.ebitda-Math.max(0,year.ebitda-year.dep)*project.tax/100-year.deltaNwc)];
 const equityFlows=[-model.equity,...model.years.map(year=>year.cfads-year.service)];
 let remaining=model.cost;
 let payback:number|null=null;
 for(let i=1;i<projectFlows.length;i++){
  const flow=projectFlows[i];
  if(flow>0&&remaining<=flow){payback=i-1+remaining/flow;break;}
  remaining-=flow;
 }
 return {horizon,discount,projectNpv:npv(projectFlows,discount/100),equityNpv:npv(equityFlows,discount/100),
  projectIrr:irr(projectFlows),equityIrr:irr(equityFlows),payback};
}
