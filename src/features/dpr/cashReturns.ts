import type { Dpr } from './model';
import type { Model } from './report';

function npv(flows:number[],rate:number) {
 return flows.reduce((sum,flow,year)=>sum+flow/(1+rate)**year,0);
}

function irr(flows:number[]) {
 const signs=flows.filter(value=>value!==0).map(Math.sign);
 if(signs[0]!==-1||signs.filter((sign,i)=>i>0&&sign!==signs[i-1]).length!==1)return null;
 let low=-.999,high=1;
 while(high<1024&&npv(flows,high)>0)high*=2;
 if(npv(flows,low)<0||npv(flows,high)>0)return null;
 for(let i=0;i<70;i++){
  const middle=(low+high)/2;
  if(npv(flows,middle)>0)low=middle;
  else high=middle;
 }
 return 100*(low+high)/2;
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
