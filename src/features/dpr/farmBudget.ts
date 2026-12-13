import type { Dpr } from './model';

export function farmBudget(project: Dpr) {
 const buckets = {
  civil: { label:'Civil and site works', items:[] as Dpr['items'] },
  equipment: { label:'Equipment and automation', items:[] as Dpr['items'] },
  utilities: { label:'External utility connections', items:[] as Dpr['items'] },
  other: { label:'Other configured items', items:[] as Dpr['items'] },
 };
 for(const item of project.items) {
  const name=item.name.trim();
  const group=/^(EC shed structure|Site development|Shed construction)/i.test(name)?'civil':
   (/^External utility connections/i.test(name)||name.startsWith("Electrical / "))?'utilities':
   /^(EC equipment|Automatic pan feeding|Nipple drinking|Tunnel ventilation|Evaporative cooling|Climate automation|Electrical distribution|Power backup|Brooding|Water equipment)/i.test(name)?'equipment':'other';
  buckets[group].items.push(item);
 }
 return Object.fromEntries(Object.entries(buckets).map(([key,bucket])=>{
  return [key,{...bucket,total:bucket.items.reduce((sum,item)=>sum+item.cost,0)}];
 })) as Record<keyof typeof buckets,{label:string;items:Dpr['items'];total:number}>;
}
