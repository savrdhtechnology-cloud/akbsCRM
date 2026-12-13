import type { Model } from './report';

export const statements = [
 ['Profit & Loss (P&L)','Five-Year Profit and Loss'],
 ['Balance Sheet','Five-Year Balance Sheet'],
 ['Cash Flow','Five-Year Cash Flow'],
 ['Working Capital','Working Capital'],
 ['Financial Ratios','DSCR and Financial Ratios'],
] as const;

export type Statement = typeof statements[number][1];
type Year = Model['years'][number];

export function statementCharts(statement: Statement, model: Model) {
 const series: Record<Statement, [string, string, (year: Year)=>number|null][]> = {
  'Five-Year Profit and Loss': [
   ['Growing Charge Revenue','₹ Lakh',y=>y.revenue], ['EBITDA','₹ Lakh',y=>y.ebitda],
   ['Net Profit After Tax','₹ Lakh',y=>y.profit],
  ],
  'Five-Year Balance Sheet': [
   ['Total Assets','₹ Lakh',y=>y.assets], ['Net Worth','₹ Lakh',y=>y.netWorth],
   ['Outstanding Term Loan','₹ Lakh',y=>y.closing],
  ],
  'Five-Year Cash Flow': [
   ['Cash Available for Debt Service','₹ Lakh',y=>y.cfads], ['Debt Service Paid','₹ Lakh',y=>y.service],
   ['Closing Cash','₹ Lakh',y=>y.cash],
  ],
  'Working Capital': [
   ['Trade Receivables','₹ Lakh',y=>y.receivables], ['Inventory','₹ Lakh',y=>y.inventory],
   ['Net Working Capital','₹ Lakh',y=>y.nwc],
  ],
  'DSCR and Financial Ratios': [
   ['Accounting DSCR','×',y=>y.dscr], ['Current Ratio','×',y=>y.currentRatio],
   ['EBITDA Margin','%',y=>y.revenue?100*y.ebitda/y.revenue:null],
  ],
 };
 return series[statement].map(([title,unit,get])=>({
  title,unit,points:model.years.slice(0,5).map(y=>({label:'Year '+y.year,value:get(y)})),
 }));
}
