import type { Model } from './report';

function percentage(amount:number, base:number) {
 return base>0?100*amount/base:null;
}

function growth(start:number, end:number, intervals:number) {
 return start>0&&end>0&&intervals>0?100*((end/start)**(1/intervals)-1):null;
}

export function investmentReturns(model:Model) {
 const years=model.years.slice(0,5).map(year=>({
  year:year.year,
  revenue:year.revenue,
  profit:year.profit,
  netMargin:percentage(year.profit,year.revenue),
  operatingReturn:percentage(year.ebitda-year.dep,model.cost),
  profitOnCapital:percentage(year.profit,model.cost),
  profitOnMargin:percentage(year.profit,model.equity),
  cashAfterDebt:year.cfads-year.service,
 }));
 const first=years[0],last=years[years.length-1];
 const cumulativeProfit=years.reduce((sum,year)=>sum+year.profit,0);
 return {
  years,cumulativeProfit,
  cumulativeCapitalReturn:percentage(cumulativeProfit,model.cost),
  cumulativeMarginReturn:percentage(cumulativeProfit,model.equity),
  profitCagr:growth(first.profit,last.profit,last.year-first.year),
  revenueCagr:growth(first.revenue,last.revenue,last.year-first.year),
 };
}

export const returnNotes = [
 'Operating return is EBIT divided by initial project cost. Net profit returns use profit after interest and tax divided by initial project cost or initial promoter contribution.',
 'Five-year cumulative return uses total projected profit over the five years. Profit on promoter contribution measures accounting profit, while cash after debt service deducts principal and interest and is shown separately from owner withdrawals.',
 'CAGR compares Year 1 with Year 5 over four intervals. CAGR is unavailable when either endpoint is zero or negative.',
];
