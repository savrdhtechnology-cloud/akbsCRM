export const businessModels = {contract:'Contract Farming',independent:'Independent Farming',hybrid:'Hybrid Farming'} as const;
const lakh = 100000;

const expenses = [
 ['Labour salary',77000],['Electricity',68000],['Generator diesel',28500],['Rice husk / litter',36000],
 ['Brooding and heating',25000],['Cleaning and disinfection',12000],['Equipment maintenance',15000],
 ['Water and consumables',5000],['Insurance',15000],['Administration',10000],['Miscellaneous',8500],
] as const;

type Expense = { name:string; quantity:number; rate:number; frequency:number; escalation:number; akbsShare:number };
export type WorkingInputs = {
 model:keyof typeof businessModels;
 sheds:number; cycleDays:number; fcr:number; extraFeedPct:number; generator:number; transformer:number;
 chickRate:number; feedRate:number; medicineRate:number; marketPrice:number; marketShare:number;
 chickShare:number; feedShare:number; medicineShare:number;
 starterShare:number; growerShare:number;
 seasonal:number; paymentReserve:number; emergency:number; buffer:number;
 delayDays:number; creditDays:number; expenseDay:number; availableCash:number; minimumLiquidity:number;
 land:number; existingLand:number; constructionInterest:number; gst:number; otherCapital:number;
 discountRate:number; densityLimit:number; optimisticRevenue:number; optimisticCost:number; conservativeRevenue:number; conservativeCost:number; operating:Expense[];
};
export const workingDefaults:WorkingInputs = {
 model:'contract',sheds:1,cycleDays:45,fcr:1.65,extraFeedPct:0,generator:62.5,transformer:63,
 chickRate:40,feedRate:38,medicineRate:5,marketPrice:0,marketShare:50,
 chickShare:50,feedShare:50,medicineShare:50,starterShare:0,growerShare:0,
 seasonal:.45,paymentReserve:.60,emergency:.95,buffer:15,delayDays:0,creditDays:0,expenseDay:0,
 availableCash:0,minimumLiquidity:0,land:0,existingLand:0,constructionInterest:0,gst:0,otherCapital:0,
 discountRate:12,densityLimit:0,optimisticRevenue:5,optimisticCost:5,conservativeRevenue:10,conservativeCost:10,operating:expenses.map(([name,rate])=>({name,rate,quantity:1,frequency:1,escalation:5,akbsShare:100})),
};
const capitalGroups:[string,number,[string,number][]][]=[
 ['Shed construction',10,[['Land levelling',2],['RCC foundation and pedestal',5],['PEB steel structure',23],['Concrete flooring',9],['Roofing sheets',8],['Thermal insulation',5],['Side walls and cladding',4],['Doors, drainage and finishing',2],['Transportation and erection',2]]],
 ['EC equipment',1/.15,[['Automatic pan feeding system',5.5],['Nipple drinking system',3.5],['Exhaust fans',5],['Cooling pads and pumps',3],['Climate controller',1.75],['Temperature and humidity sensors',.75],['Feed silo and delivery system',3.5],['Brooding and heating system',2],['Air inlet system',1.5],['Automatic LED lighting',.75],['Installation and commissioning',2.75]]],
 ['Electrical',1/.15,[['Generator with AMF',7.5],['Transformer',1.5],['Transformer infrastructure',1.25],['Electricity connection and approval',1.25],['Electrical panel and wiring',2],['Earthing and electrical safety',1]]],
 ['Other infrastructure',10,[['Borewell and water supply',2],['Water storage and filtration',1.5],['Office and labour room',2],['Boundary fencing and gate',1.5],['CCTV',.5],['Biosecurity and waste management',1],['Internal road and drainage',1.5]]],
 ['Contingency',10,[['Capital contingency',5]]],
];
export const finalCapitalItems=capitalGroups.flatMap(([group,life,rows])=>rows.map(([name,cost])=>({name:group+' / '+name,cost,life})));

type Production = {capacity:number;length:number;width:number;lots:number;mortality:number;weight:number;gc:number;escalation:number;inflation:number};

export function calculateWorkingCapital(p:Production,w:WorkingInputs) {
 const numeric=Object.values(w).filter((v):v is number=>typeof v==='number');
 if(!Object.hasOwn(businessModels,w.model)||numeric.some(value=>!Number.isFinite(value)||value<0)||
    !Number.isInteger(w.sheds)||w.sheds<1||w.cycleDays<=0||w.expenseDay>w.cycleDays||w.fcr<=0||
    [w.marketShare,w.chickShare,w.feedShare,w.medicineShare,w.starterShare+w.growerShare,w.optimisticCost,w.conservativeRevenue].some(value=>value>100)||
    w.operating.some(row=>[row.quantity,row.rate,row.frequency,row.escalation,row.akbsShare].some(value=>!Number.isFinite(value)||value<0)||row.akbsShare>100)){
  throw Error('Check working capital rates, quantities, percentages and cycle days.');
 }
 const mortality=p.capacity*p.mortality/100;
 const birds=p.capacity-mortality;
 const liveKg=birds*p.weight;
 const feedKg=liveKg*w.fcr*(1+w.extraFeedPct/100);
 const area=p.length*p.width*w.sheds;
 const density=liveKg/(area*.09290304);
 const inputShare=(hybrid:number)=>w.model==='contract'?0:w.model==='independent'?1:hybrid/100;
 const operatingShare=(hybrid:number)=>w.model==='hybrid'?hybrid/100:1;
 const marketShare=inputShare(w.marketShare);
 const inputs=[
  {name:'Day-old chicks',quantity:p.capacity,rate:w.chickRate,share:inputShare(w.chickShare)},
  {name:'Poultry feed',quantity:feedKg,rate:w.feedRate,share:inputShare(w.feedShare)},
  {name:'Medicines and vaccination',quantity:p.capacity,rate:w.medicineRate,share:inputShare(w.medicineShare)},
 ];
 const cashCycleDays=Math.max(0,w.cycleDays+w.delayDays-w.expenseDay-w.creditDays);
 const year=(index:number)=>{
  const inputRows=inputs.map(row=>({...row,gross:row.quantity*row.rate/lakh*(1+p.inflation/100)**index}));
  const farmRows=w.operating.map(row=>({...row,share:operatingShare(row.akbsShare),gross:row.quantity*row.rate*row.frequency/lakh*(1+row.escalation/100)**index}));
  const rows=[...inputRows,...farmRows].map(row=>({...row,akbs:row.gross*row.share,integrator:row.gross*(1-row.share)}));
  const gross=rows.reduce((sum,row)=>sum+row.gross,0);
  const akbs=rows.reduce((sum,row)=>sum+row.akbs,0);
  const integrator=gross-akbs;
  const price=(p.gc*(1-marketShare)+w.marketPrice*marketShare)*(1+p.escalation/100)**index;
  return {rows,gross,akbs,integrator,price,revenue:liveKg*price/lakh*p.lots,expense:akbs*p.lots};
 };
 const base=year(0);
 const reserves=w.model==='independent'?base.akbs*w.buffer/100:w.seasonal+w.paymentReserve+w.emergency;
 // Fund one batch by default. Additional overlapping exposure arises when the cash cycle exceeds placement spacing.
 const coverage=Math.max(1,cashCycleDays*p.lots/365);
 const assessed=Math.max(w.minimumLiquidity,base.akbs*coverage+reserves);
 const rounded=w.model==='independent'?Math.ceil(assessed-1e-9):assessed;
 const net=Math.max(0,rounded-w.availableCash);
 const grossProvision=net+base.integrator;
 const feedStages=[['Starter',w.starterShare],['Grower',w.growerShare],['Finisher',100-w.starterShare-w.growerShare]] as const;
 return {year,base,liveKg,feedKg,mortality,birds,area,density,reserves,assessed,net,grossProvision,cashCycleDays,
  marketPriceRequired:marketShare>0&&w.marketPrice===0,
  feedStages:feedStages.map(([name,share])=>({name,kg:feedKg*share/100,cost:feedKg*share/100*w.feedRate/lakh})),
  additionalCapital:w.land+w.existingLand+w.constructionInterest+w.gst+w.otherCapital,
 };
}
