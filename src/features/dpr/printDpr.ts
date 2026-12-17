import { businessModels } from './workingCapital';
import { jsPDF } from 'jspdf';
import type { Dpr } from './model';
import { bankReportSections, reportSections, workingCapitalSection, poultryAssistanceSection, type Cell, type Model, type Table } from './report';


const navy = '#193958';
const emerald = '#244d6f';
const gold = '#ddb02b';
const ink = '#18334a';
const margin = 15;

function clean(value: Cell) {
 if (value === null || value === '') return 'Not provided';
 if (typeof value === 'number') return (Math.abs(value) < 0.005 ? 0 : value).toFixed(2);
 return value.replace(/[\u0000-\u001f\u007f]/g,' ').replaceAll('₹','INR ').replace(/[–—]/g,'-');
}

export function reportFilename(project: Dpr, date: string) {
 const slug = (value: string) => value.trim().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'').slice(0,70);
 return `${slug(project.company)||'AKBS'}_${slug(project.bank)||'Bank-Pending'}_${slug(businessModels[project.workingCapital?.model??'contract'])}_DPR_${date}.pdf`;
}

export function generateDpr(project: Dpr, model: Model, options: { version: string; date: string; crossSection?: Uint8Array; report?:'working'|'capital'|'finance'|'repayment'|'subsidy'|'assistance' }) {
 const reportTitles={working:'WORKING CAPITAL ASSESSMENT',capital:'CAPITAL EXPENDITURE REPORT',finance:'FIVE-YEAR FINANCIAL PROJECTION',repayment:'REPAYMENT AND DSCR REPORT',subsidy:'SUBSIDY ASSESSMENT',assistance:'POULTRY WORKING CAPITAL ASSISTANCE'};
 const coverTitle=options.report?reportTitles[options.report]:'TERM LOAN PROPOSAL AND FINANCIAL PROJECTIONS';
 const doc = new jsPDF({compress:true, format:'a4', unit:'mm', orientation:'landscape'});
 doc.setProperties({title:project.company+' | Detailed Project Report',author:project.prepared,subject:'Indicative poultry project appraisal'});
 let pageWidth=doc.internal.pageSize.getWidth(),pageHeight=doc.internal.pageSize.getHeight();
 let bottom=pageHeight-19;
 let y=0;
 let sectionTitle = 'Detailed Project Report';

 function write(value: Cell, x: number, at: number, size: number, bold = false, color = ink) {
  doc.setFont('helvetica',bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
  doc.text(clean(value),x,at);
 }

 function wrapped(value: Cell, width: number, size: number, bold = false): string[] {
  doc.setFont('helvetica',bold?'bold':'normal').setFontSize(size);
  return doc.splitTextToSize(clean(value),width);
 }

 function newPage(continued = false) {
  doc.addPage('a4','landscape');
  pageWidth=doc.internal.pageSize.getWidth();
  pageHeight=doc.internal.pageSize.getHeight();
  bottom=pageHeight-17;
  const heading=wrapped(sectionTitle+(continued?' (continued)':''),pageWidth-2*margin,16,true);
  heading.forEach((line,i)=>write(line,margin,15+7*i,16,true,navy));
  const rule=18+7*(heading.length-1);
  doc.setDrawColor(gold).setLineWidth(.45).line(margin,rule,pageWidth-margin,rule);
  y=rule+8;
 }

 const signature=project.signature?.enabled&&project.signature.image&&project.signature.name.trim()?project.signature:null;
 function drawSignature(x:number,top:number,maxWidth:number,maxHeight:number) {
  if(!signature)return;
  const props=doc.getImageProperties(signature.image);
  const scale=Math.min(maxWidth/props.width,maxHeight/props.height);
  doc.addImage(signature.image,'PNG',x,top,props.width*scale,props.height*scale);
 }
 function branchLetter() {
  doc.addPage('a4','portrait');
  const width=doc.internal.pageSize.getWidth(), left=20, right=width-left;
  const amount=(value:number)=>'INR '+value.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})+' lakh';
  let cursor=23;
  function block(value:string,{size=10,bold=false,gap=0,maxLines=5}={}){
   for(const line of wrapped(value,right-left,size,bold).slice(0,maxLines)){
    write(line,left,cursor,size,bold);
    cursor+=5;
   }
   cursor+=gap;
  }
  block(project.company,{size:17,bold:true,maxLines:2,gap:5});
  if(project.cin.trim())block('CIN: '+project.cin,{size:8,maxLines:1});
  doc.setDrawColor(gold).setLineWidth(.55).line(left,cursor,right,cursor);
  cursor+=11;
  const date=new Date(options.date+'T00:00:00Z');
  const formatted=Number.isFinite(date.getTime())
   ?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(date)
   :options.date;
  doc.setFont('helvetica','normal').setFontSize(10).setTextColor(ink);
  doc.text('Date: '+formatted,right,cursor,{align:'right'});
  cursor+=10;
  block('To');
  block('The Branch Manager',{bold:true});
  block(project.bank.trim()||'[Bank name]',{maxLines:2});
  block(project.branch.trim()?project.branch.trim()+ ' Branch':'[Branch name]',{maxLines:2});
  if(project.bankAddress.trim())block(project.bankAddress,{maxLines:2});
  cursor+=5;
  block(model.loan>0?'Subject: Application for term loan of '+amount(model.loan)+' for an EC broiler farm':'Subject: Submission of EC broiler farm project report for appraisal',{size:11,bold:true,gap:6,maxLines:3});
  block('Dear Sir / Madam,',{gap:4});
  block('We submit the enclosed Detailed Project Report for our proposed '+project.capacity.toLocaleString('en-IN')+'-bird environment-controlled broiler farm at '+project.location+'.',{gap:4,maxLines:4});
  if(model.loan>0)block('We request a term of '+project.tenure+' years, including '+project.moratorium+' months of principal moratorium, subject to the Bank’s appraisal and sanction terms.',{gap:5,maxLines:3});
  const metrics:[string,number][]=[
   ['Total project cost',model.cost],['Promoter contribution',model.equity],['Term loan requested',model.loan],
  ];
  if(model.subsidy.applied>0)metrics.splice(2,0,['Upfront capital subsidy',model.subsidy.applied]);
  const cardWidth=(right-left)/metrics.length;
  metrics.forEach(([label,value],i)=>{
   const x=left+i*cardWidth;
   doc.setFillColor('#edf3f7').roundedRect(x,cursor-4,cardWidth-2,16,1,1,'F');
   write(label,x+3,cursor+1,8,true,navy);
   write(amount(value),x+3,cursor+7,10,true,navy);
  });
  cursor+=22;
  block('We request your consideration of the proposal and will provide any additional documents required for appraisal.',{gap:7,maxLines:2});
  block('Yours faithfully,');
  block('For '+project.company,{bold:true,maxLines:2,gap:2});
  if(signature){drawSignature(left,cursor-2,56,12);cursor+=12;}else cursor+=6;
  doc.setDrawColor('#8499aa').setLineWidth(.25).line(left,cursor,left+56,cursor);
  cursor+=5;
  block('Authorised Signatory',{bold:true,gap:signature?0:4});
  if(signature)block([signature.name,signature.designation].filter(Boolean).join(' | '),{size:9,gap:3,maxLines:2});
  block('Enclosure: Detailed Project Report with financial projections, working capital assessment and repayment schedule.',{size:8,maxLines:2});
 }

 function available(height: number) {
  if (y+height>bottom) newPage(true);
 }

 function paragraph(value: string) {
  for (const line of wrapped(value,pageWidth-2*margin,11)) {
   available(5.5);
   write(line,margin,y,11);
   y+=5.5;
  }
  y+=3;
 }

 function columnWidths(table: Table) {
  const width=pageWidth-2*margin;
  if(table.headers.length===2)return [width*.36,width*.64];
  if(table.headers[0]==='Item'&&table.headers.length===3)return [width*.52,width*.22,width*.26];
  if(table.headers[1]?.startsWith('FY '))return [width*.25,...table.headers.slice(1).map(()=>width*.75/(table.headers.length-1))];
  const primary=table.headers[0]==='Month'||table.headers[0]==='Year'||table.headers[0].startsWith('GC (')?width*.13:width*.30;
  return [primary,...table.headers.slice(1).map(()=> (width-primary)/(table.headers.length-1))];
 }

 function layout(table:Table) {
  const widths=columnWidths(table);
  const balance=table.title.startsWith('Balance sheet at');
  const lineHeight=balance?5:4, padding=balance?1.8:table.headers[0]==='Month'?1.5:2;
  const fontSize=balance?9:table.headers.length>=10?8.1:table.headers.length>=7?8.5:9.5;
  const split=(row:Cell[],bold=false)=>row.map((cell,i)=>wrapped(cell,widths[i]-5,fontSize,bold));
  const height=(cells:string[][])=>Math.max(1,...cells.map(cell=>cell.length))*lineHeight+padding;
  const labels=split(table.headers,true);
  const rows=table.rows.map((values,i)=>table.rowKinds?.[i]==='group'?[wrapped(values[0],pageWidth-2*margin-5,fontSize,true)]:split(values.map(value=>value===null?'—':value),table.rowKinds?.[i]==='total'));
  const numeric=table.headers.map((_,i)=>table.rows.some(row=>typeof row[i]==='number')&&table.rows.every(row=>typeof row[i]==='number'||row[i]===null));
  const titleLines=wrapped(table.title,pageWidth-2*margin,11,true);
  return {widths,lineHeight,fontSize,height,labels,rows,numeric,titleLines,
   headerHeight:titleLines.length*4.7+height(labels),rowHeight:rows.reduce((total,row)=>total+height(row),0)};
 }

 function grid(table: Table) {
  const width=pageWidth-2*margin;
  const {widths,lineHeight,fontSize,height,labels,rows,numeric,titleLines,headerHeight}=layout(table);
  function row(cells:string[][],headerRow:boolean,index:number) {
   const h=height(cells);
   const kind=headerRow?undefined:table.rowKinds?.[index];
   const bold=headerRow||Boolean(kind);
   doc.setFillColor(headerRow?navy:kind==='group'?'#e5eef5':kind==='total'?'#dbede7':index%2===0?'#f1f5f9':'#ffffff').rect(margin,y,width,h,'F');
   if(kind==='total')doc.setDrawColor('#adc7b9').setLineWidth(.22).line(margin,y,margin+width,y);
   let x=margin;
   cells.forEach((lines,i)=>{
    lines.forEach((line,j)=>{
     doc.setFont('helvetica',bold?'bold':'normal').setFontSize(fontSize);
     const left=numeric[i]?x+widths[i]-2.5-doc.getTextWidth(line):x+2.5;
     write(line,left,y+3.8+j*lineHeight,fontSize,bold,headerRow?'#ffffff':ink);
    });
    x+=widths[i];
   });
   y+=h;
  }
  function tableHeader() {
   titleLines.forEach(line=>{write(line,margin,y,11,true,emerald);y+=4.7;});
   row(labels,true,0);
  }
  available(headerHeight+(rows[0]?Math.min(height(rows[0]),24):0));
  tableHeader();
  rows.forEach((cells,i)=>{
   const lineCount=Math.max(1,...cells.map(cell=>cell.length));
   const maxLines=Math.max(1,Math.floor((bottom-52-headerHeight)/lineHeight)-1);
   for(let offset=0;offset<lineCount;offset+=maxLines){
    const slice=cells.map(cell=>cell.slice(offset,offset+maxLines));
    if(y+height(slice)>bottom){newPage(true);tableHeader();}
    row(slice,false,i);
   }
  });
  y+=7;
 }

 function planDiagram() {
  available(103);
  const width=options.crossSection?(pageWidth-2*margin-10)/2:pageWidth-2*margin;
  const x=margin+7,w=width-25,top=y;
  write('A1. Shed plan (schematic)',margin,top,11,true,emerald);
  doc.setFillColor('#f0f6f2').roundedRect(margin,top+6,width,76,2,2,'F');
  doc.setDrawColor(ink).setLineWidth(.3);
  doc.line(x,top+18,x+w,top+18).line(x,top+15,x,top+21).line(x+w,top+15,x+w,top+21);
  write(project.length+' ft  |  overall shed length',x+w/2-26,top+15,9,true);
  doc.setFillColor('#ffffff').setDrawColor('#284e40').rect(x,top+26,w,34,'FD');
  doc.setFillColor('#3d9776').rect(x,top+26,7,34,'F');
  doc.setFillColor(navy).rect(x+w-7,top+26,7,34,'F');
  [31,36,50,55].forEach((line,i)=>doc.setDrawColor(i%2?'#367ea9':gold).line(x+11,top+line,x+w-11,top+line));
  doc.setDrawColor(emerald).line(x+16,top+43,x+w-16,top+43).line(x+w-16,top+43,x+w-22,top+41).line(x+w-16,top+43,x+w-22,top+45);
  doc.setDrawColor(ink).line(x+w+4,top+26,x+w+4,top+60).line(x+w+2,top+26,x+w+6,top+26).line(x+w+2,top+60,x+w+6,top+60);
  write(project.width+' ft',x+w+7,top+44,8,true);
  write('Cooling pads / air inlet',x,top+67,8,true);
  const exhaust='Tunnel fans / exhaust';
  doc.setFont('helvetica','bold').setFontSize(8);
  write(exhaust,x+w-doc.getTextWidth(exhaust),top+67,8,true);
  write('Gold: feeder lines   |   Blue: drinker lines   |   Green: airflow',x,top+76,8);
  write('Shed: '+project.length+' x '+project.width+' ft    |    Footprint: '+(project.length*project.width).toLocaleString('en-IN')+' sq ft',margin,top+91,9,true);
  write('Capacity: '+project.capacity.toLocaleString('en-IN')+' birds per batch',margin,top+97,9);
  if(options.crossSection){
   const left=margin+width+10, image=doc.getImageProperties(options.crossSection);
   const imageHeight=width*image.height/image.width;
   write('A2. Indicative cross-section',left,top,11,true,emerald);
   doc.addImage(options.crossSection,'JPEG',left,top+6,width,imageHeight);
   wrapped('Insulated roof, suspended feeding and drinker lines, and concrete floor with litter.',width,8)
    .forEach((line,i)=>write(line,left,top+12+imageHeight+4*i,8));
  }
  y+=105;
 }

 doc.setFillColor(gold).rect(margin,22,44,.7,'F');
 write(coverTitle,margin,32,22,true,navy);
 wrapped(project.bank?'Prepared for '+project.bank:'Proposed lender to be confirmed',pageWidth-2*margin,11)
  .slice(0,2).forEach((line,i)=>write(line,margin,40+5*i,11));
 wrapped(project.company,pageWidth-2*margin,16,true)
  .slice(0,2).forEach((line,i)=>write(line,margin,56+6*i,16,true,navy));
 write(project.capacity.toLocaleString('en-IN')+'-bird EC broiler farm | '+model.businessModel,margin,69,10);
 const coverMetric=(value:number|null)=>value===null?'Not applicable':value.toFixed(2)+'x';
 y=79;
 grid({title:'Proposal at a glance',headers:['Particulars','Details'],rows:[
  ...(project.cin.trim()?[['CIN',project.cin]]:[]),['Project location',project.location],
  ['Project cost (INR lakh)',model.cost],['Term loan requested (INR lakh)',model.loan],
  ['Tenure and principal moratorium',project.tenure+' years including '+project.moratorium+' months of principal moratorium'],
  ['Promoter contribution (INR lakh)',model.equity],
  ...(model.subsidy.applied?[['Upfront capital subsidy (INR lakh)',model.subsidy.applied]]:[]),['Guarantee status',project.scheme],
  ['Projected accounting DSCR', 'Aggregate '+coverMetric(model.aggregate)+' | Minimum '+coverMetric(model.minimum)],
 ]});
 wrapped('Prepared by '+project.prepared+' | '+options.date+' | '+options.version,pageWidth-2*margin,9)
  .forEach(line=>{available(5);write(line,margin,y,9);y+=5;});

 const bank=bankReportSections(project,model);
 const openingSections=['1. Applicant and Project Profile','2. Project Cost, Means of Finance and Security','3. Key Assumptions'];

 const standard=reportSections(project,model);
 const selected=options.report==='assistance'?[poultryAssistanceSection(project,model)]:options.report==='working'?[workingCapitalSection(project,model)]:
  options.report==='capital'?bank.filter(s=>s.title.includes('Project Cost, Means of Finance')):
  options.report==='finance'?standard.filter(s=>s.title.startsWith('Five-Year')||s.title==='Investment Returns'||s.title==='DSCR and Financial Ratios'):
  options.report==='repayment'?bank.filter(s=>s.title.startsWith('7.')||s.title.startsWith('Annexure B.')):
  options.report==='subsidy'?bank.filter(s=>s.title.includes('Subsidy and Interest Subvention')):bank;
 for (const section of selected) {
  sectionTitle=section.title;
  if(sectionTitle==='Covering Letter'){branchLetter();y=Infinity;continue;}
  const first=section.tables?.[0];
  const firstLayout=first?layout(first):null;
  const paragraphsHeight=(section.paragraphs??[]).reduce((sum,line)=>sum+wrapped(line,pageWidth-2*margin,11).length*5.5+3,0);
  const firstTableHeight=firstLayout?firstLayout.headerHeight+firstLayout.rowHeight+5:0;
  if(!options.report&&openingSections.includes(sectionTitle)&&y+paragraphsHeight+firstTableHeight+18<=bottom){
   y+=3;
   write(sectionTitle,margin,y,14,true,navy);
   doc.setDrawColor(gold).setLineWidth(.35).line(margin,y+2,pageWidth-margin,y+2);
   y+=10;
  }else newPage();
  section.paragraphs?.forEach(line=>{if(!sectionTitle.includes('Enclosures and Declaration')||!line.includes('Authorised signatory:'))paragraph(line.startsWith('Date: ___')?'Date: '+options.date:line);});
  if(sectionTitle.includes('Enclosures and Declaration')){
   available(38);
   write('For '+project.company,margin,y,10,true);y+=5;
   if(signature)drawSignature(margin,y,56,12);
   y+=14;
   doc.setDrawColor('#8499aa').setLineWidth(.25).line(margin,y,margin+56,y);
   write('Date: '+(signature?options.date:'____________________'),margin+100,y,9);
   y+=5;write('Authorised Signatory',margin,y,10,true);y+=5;
   if(signature){paragraph([signature.name,signature.designation].filter(Boolean).join(' | '));}else y+=3;
  }
  if(sectionTitle.startsWith('Annexure A.'))planDiagram();
  section.tables?.forEach(grid);
 }

 const pages = doc.getNumberOfPages();
 for (let page=1;page<=pages;page++) {
  doc.setPage(page);
  const width = doc.internal.pageSize.getWidth(), height = doc.internal.pageSize.getHeight();
  doc.setDrawColor('#c6d4df').line(margin,height-13,width-margin,height-13);
  const footer = wrapped(project.prepared+'  |  Indicative appraisal',width-2*margin-30,8)[0];
  const color=ink;
  write(footer,margin,height-8,8,false,color);
  write(page+' / '+pages,width-margin-15,height-8,8,false,color);
 }
 return doc;
}
