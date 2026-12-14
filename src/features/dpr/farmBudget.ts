import type { Dpr } from './model';

export function farmBudget(project: Dpr) {
 const buckets = {
  civil: { label:'Civil and site works', items:[] as Dpr['items'] },
  equipment: { label:'Equipment and automation', items:[] as Dpr['items'] },
  utilities: { label:'External utility connections', items:[] as Dpr['items'] },
  contingency: { label:'Contingency', items:[] as Dpr['items'] },
  other: { label:'Other infrastructure and configured items', items:[] as Dpr['items'] },
 };
 for(const item of project.items) {
  const name=item.name.trim();
  const group=/^Contingency\s*\//i.test(name)?'contingency':
   /^(EC shed structure|Site development|Shed construction)/i.test(name)?'civil':
   (/^External utility connections/i.test(name)||name.startsWith("Electrical / "))?'utilities':
   /^(EC equipment|Automatic pan feeding|Nipple drinking|Tunnel ventilation|Evaporative cooling|Climate automation|Electrical distribution|Power backup|Brooding|Water equipment)/i.test(name)?'equipment':'other';
  buckets[group].items.push(item);
 }
 return Object.fromEntries(Object.entries(buckets).map(([key,bucket])=>{
  return [key,{...bucket,total:bucket.items.reduce((sum,item)=>sum+item.cost,0)}];
 })) as Record<keyof typeof buckets,{label:string;items:Dpr['items'];total:number}>;
}

export function costItemLabel(name:string) {
 return name.replace(/^(Shed construction|EC equipment|Electrical|Other infrastructure|Contingency)\s*\/\s*/i,'');
}

export function projectCostGroups(project:Dpr, openingWorking:number) {
 const groups=Object.values(farmBudget(project)).filter(group=>group.items.length).map(group=>({
  ...group,items:group.items.map(({name,cost})=>({name:costItemLabel(name),cost})),
 }));
 const w=project.workingCapital;
 if(w){
  const items=[{name:'Land purchase',cost:w.land},{name:'Existing land contribution',cost:w.existingLand},
   {name:'Construction-period interest',cost:w.constructionInterest},{name:'Capital GST',cost:w.gst},
   {name:'Other capital costs',cost:w.otherCapital}].filter(item=>item.cost>0);
  if(items.length)groups.push({label:'Additional capital costs',items,total:items.reduce((sum,item)=>sum+item.cost,0)});
 }
 groups.push({label:'Working capital',items:[{name:'Opening working cash',cost:openingWorking}],total:openingWorking});
 return groups;
}
