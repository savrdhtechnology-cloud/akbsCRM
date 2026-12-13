import { Building2, Calculator, ChartNoAxesCombined, Coins, Gauge, House, Layers3, Landmark, ShieldCheck } from 'lucide-react';

export const dprNavigation = [
 ['Executive Summary', Gauge],
 ['Company & Promoters', Building2],
 ['Farm Infrastructure', House],
 ['Business Model', Layers3],
 ['Financial Projections', ChartNoAxesCombined],
 ['Debt & Repayment', Coins],
 ['Risk & Sensitivity', ShieldCheck],
 ['Subsidy', Landmark],
 ['Configuration', Calculator],
] as const;

export type DprTab = typeof dprNavigation[number][0];
