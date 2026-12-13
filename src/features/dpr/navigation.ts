import { Building2, Calculator, ChartNoAxesCombined, Coins, Gauge, House, Layers3, FileChartColumn, Landmark, ShieldCheck } from 'lucide-react';

export const dprNavigation = [
 ['Executive Summary', Gauge],
 ['Executive Dashboard PDF', FileChartColumn],
 ['Company & Promoters', Building2],
 ['Farm Infrastructure', House],
 ['Business Model', Layers3],
 ['Financial Projections', ChartNoAxesCombined],
 ['Working Capital Analysis', Coins],
 ['Debt & Repayment', Coins],
 ['Risk & Sensitivity', ShieldCheck],
 ['Government Subsidy & Credit Guarantee', Landmark],
 ['Subsidy', Landmark],
 ['Configuration', Calculator],
] as const;

export type DprTab = typeof dprNavigation[number][0];
