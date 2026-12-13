import { jsPDF } from 'jspdf';
import type { Dpr } from './model';
import { reportSections, type Cell, type Model, type Table } from './report';

import { statementCharts, statements, type Statement } from './statementCharts';

const navy = '#10372a';
const emerald = '#08765c';
const gold = '#bd9550';
const ink = '#18334a';
const margin = 15;

function clean(value: Cell) {
 if (value === null || value === '') return 'Not provided';
 if (typeof value === 'number') return (Math.abs(value) < 0.005 ? 0 : value).toFixed(2);
 return value.replace(/[\u0000-\u001f\u007f]/g,' ').replaceAll('₹','INR ').replace(/[–—]/g,'-');
}

export function reportFilename(project: Dpr, date: string) {
 const slug = (value: string) => value.trim().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'').slice(0,70);
 return `${slug(project.company)||'AKBS'}_${slug(project.bank)||'Bank-Pending'}_DPR_${date}.pdf`;
}

export function generateDpr(project: Dpr, model: Model, options: { logo: Uint8Array; version: string; date: string; exterior?: Uint8Array; section?: Uint8Array }) {
 const doc = new jsPDF({compress:true, format:'a4', unit:'mm'});
 doc.setProperties({title:project.company+' | Detailed Project Report',author:project.prepared,subject:'Indicative poultry project appraisal'});
 let pageWidth = 210, pageHeight = 297, y = 0, landscape = false;
 let sectionTitle = 'Detailed Project Report';

 function write(value: Cell, x: number, at: number, size: number, bold = false, color = ink) {
  doc.setFont('helvetica',bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
  doc.text(clean(value),x,at);
 }

 function header() {
  pageWidth = doc.internal.pageSize.getWidth();
  pageHeight = doc.internal.pageSize.getHeight();
  doc.setFillColor(navy).rect(0,0,pageWidth,21,'F');
  doc.setFillColor(gold).rect(0,21,pageWidth,0.8,'F');
  const runningTitle=wrapped(project.company+'  /  PROJECT APPRAISAL',pageWidth-2*margin,10,true)[0];
  write(runningTitle,margin,13,10,true,'#ffffff');
  y = 29;
 }

 function wrapped(value: Cell, width: number, size: number, bold = false): string[] {
  doc.setFont('helvetica',bold?'bold':'normal').setFontSize(size);
  return doc.splitTextToSize(clean(value),width);
 }

 function heading(title: string) {
  const lines = wrapped(title,pageWidth-2*margin,22,true);
  lines.forEach(line=>{write(line,margin,y,22,true,navy);y+=9;});
  y+=2;
 }

 function newPage(continued = false) {
  doc.addPage('a4',landscape?'landscape':'portrait');
  header();
  if (continued) heading(sectionTitle+' (continued)');
 }

 function available(height: number) {
  if (y+height>pageHeight-20) newPage(true);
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
  const primary=table.headers[0]==='Month'||table.headers[0]==='Year'?width*.13:width*.30;
  return [primary,...table.headers.slice(1).map(()=> (width-primary)/(table.headers.length-1))];
 }

 function grid(table: Table) {
  const width = pageWidth-2*margin;
  const widths=columnWidths(table);
  const lineHeight = 4.0;
  const split = (row: Cell[], bold: boolean) => row.map((cell,i)=>wrapped(cell,widths[i]-6,10,bold));
  const height = (cells: string[][]) => Math.max(...cells.map(c=>c.length))*lineHeight+2;
  function row(cells: string[][], headerRow: boolean, index: number, values?:Cell[]) {
   const h = height(cells);
   doc.setFillColor(headerRow?navy:index%2===0?'#eef5f3':'#ffffff').rect(margin,y,width,h,'F');
   let x = margin;
   cells.forEach((lines,i)=>{
    lines.forEach((line,j)=>{
     doc.setFont('helvetica',headerRow?'bold':'normal').setFontSize(10);
     const left=typeof values?.[i]==='number'?x+widths[i]-3-doc.getTextWidth(line):x+3;
     write(line,left,y+4.5+j*lineHeight,10,headerRow,headerRow?'#ffffff':ink);
    });
    x+=widths[i];
   });
   y+=h;
  }
  const labels = split(table.headers,true);
  function tableHeader() {
   write(table.title,margin,y,12,true,emerald);
   y+=5;
   row(labels,true,0);
  }
  available(height(labels)+(table.rows[0]?height(split(table.rows[0],false)):0)+7);
  tableHeader();
  table.rows.forEach((values,i)=>{
   const cells = split(values,false);
   const maxLines = Math.max(1,Math.floor((pageHeight-80-height(labels))/lineHeight));
   const lineCount = Math.max(...cells.map(cell=>cell.length));
   for (let offset=0;offset<lineCount;offset+=maxLines) {
    const slice = cells.map(cell=>cell.slice(offset,offset+maxLines));
    if (y+height(slice)>pageHeight-20) {
     newPage(true);
     tableHeader();
    }
    row(slice,false,i,values);
   }
  });
  y+=7;
 }

 function photo(data:Uint8Array,caption:string,maxHeight:number) {
  const image=doc.getImageProperties(data);
  const width=Math.min(pageWidth-2*margin,maxHeight*image.width/image.height);
  const height=width*image.height/image.width;
  available(height+13);
  doc.addImage(data,'JPEG',(pageWidth-width)/2,y,width,height);
  y+=height+5;
  for(const line of wrapped(caption,pageWidth-2*margin,8)) {
   write(line,margin,y,8);
   y+=4;
  }
  y+=4;
 }

 function concept(kind: 'exterior'|'plan'|'section'|'site') {
  available(66);
  const x = margin+8, w = pageWidth-2*(margin+8), top = y;
  doc.setFillColor('#edf5f1').roundedRect(margin,top,pageWidth-2*margin,61,2,2,'F');
  if (kind==='exterior') {
   const front = x+w*.09, right = x+w*.86;
   doc.setFillColor('#cfdbcb').triangle(x,top+46,right,top+12,x+w,top+43,'F');
   doc.setFillColor('#7299a8').triangle(front,top+34,front+13,top+16,right,top+26,'F');
   doc.setFillColor('#b4c9d0').triangle(front+13,top+16,right-3,top+8,right,top+26,'F');
   doc.setFillColor('#94b5b7').rect(front,top+34,right-front,12,'F');
   doc.setFillColor(emerald).rect(front,top+34,14,12,'F');
   doc.setFillColor(navy).rect(right-12,top+34,12,12,'F');
   write('Cooling pad end',front,top+52,9);
   write('Insulated EC shed',x+w*.38,top+52,9,true);
   write('Exhaust end',right-14,top+52,9);
  } else if (kind==='plan') {
   const length = w-30;
   doc.setDrawColor(ink).setLineWidth(.35).line(x,top+10,x+length,top+10);
   doc.line(x,top+8,x,top+12).line(x+length,top+8,x+length,top+12);
   write(project.length+' ft',x+length/2-6,top+8,10,true);
   doc.setFillColor('#dcece5').rect(x,top+14,length,28,'F');
   doc.setFillColor(emerald).rect(x,top+14,8,28,'F');
   doc.setFillColor(navy).rect(x+length-8,top+14,8,28,'F');
   [20,24,33,37].forEach((line,i)=>doc.setDrawColor(i%2?'#3579ad':gold).line(x+12,top+line,x+length-12,top+line));
   doc.setDrawColor(emerald).line(x+20,top+28,x+length-20,top+28).line(x+length-20,top+28,x+length-27,top+26);
   write(project.width+' ft',x+length+4,top+29,10,true);
   write('Cooling pads',x,top+48,9);
   write('Brooding / service access / climate controls',x+length*.32,top+48,9);
   write('Tunnel exhaust',x+length-22,top+48,9);
   write('Gold: feeder lines    Blue: nipple drinkers    Green: airflow',x,top+55,9);
  } else if (kind==='section') {
   doc.setFillColor('#bbd0d9').triangle(x+12,top+27,x+w/2,top+7,x+w-12,top+27,'F');
   doc.setDrawColor(navy).rect(x+12,top+27,w-24,20);
   doc.setDrawColor(gold).line(x+12,top+46,x+w-12,top+46);
   write('Insulated roof structure',x+w/2-18,top+23,9,true);
   for (const offset of [.22,.4,.6,.78]) {
    const support = x+w*offset;
    doc.setDrawColor('#537c8a').line(support,top+27,support,top+40);
    doc.setFillColor(offset<.5?gold:'#3579ad').ellipse(support,top+41,3,1.3,'F');
   }
   write('Suspended feeder and drinker lines',x+23,top+35,9);
   write('Concrete floor and litter',x+23,top+54,9);
  } else {
   const labels = ['Controlled entry','Office / utilities','Water storage','Vehicle access','EC poultry shed','Feed storage','Waste provision','Generator','Electrical control'];
   labels.forEach((label,i)=>{
    const left = x+(i%3)*w/3, at = top+7+Math.floor(i/3)*16;
    doc.setFillColor(i===4?emerald:'#dcece5').roundedRect(left,at,w/3-3,12,2,2,'F');
    write(label,left+3,at+7,9,true,i===4?'#ffffff':ink);
   });
  }
  y+=68;
 }

 function chart(title: string, values: (number|null)[], chartWidth: number, x: number, top: number) {
  write(title,x,top,9,true,emerald);
  const available=values.flatMap(value=>value===null?[]:[value]);
  const min = Math.min(0,...available), max = Math.max(min+1,...available);
  const scale = (v:number)=>top+25-(v-min)/(max-min)*12;
  const step = chartWidth/values.length;
  const zero = scale(0);
  doc.setDrawColor('#8ca4ac').line(x,zero,x+chartWidth,zero);
  values.forEach((v,i)=>{
   const left = x+i*step+step*.29;
   if(v===null) {
    write('N/A',left-1,top+21,8);
    write('Y'+(i+1),left,top+31,8);
    return;
   }
   const at=scale(v);
   doc.setFillColor(i%2?navy:emerald).rect(left,Math.min(at,zero),step*.42,Math.max(.1,Math.abs(at-zero)),'F');
   write(v.toFixed(2),left-1,v>=0?at-2:at+4,8);
   write('Y'+(i+1),left,top+31,8);
  });
 }

 header();
 const logoSize = doc.getImageProperties(options.logo);
 const logoHeight = Math.min(28,52*logoSize.height/logoSize.width);
 doc.addImage(options.logo,'JPEG',margin,y,logoHeight*logoSize.width/logoSize.height,logoHeight);
 y+=logoHeight+14;
 write('DETAILED PROJECT REPORT',margin,y,12,true,emerald);
 y+=11;
 heading(project.company);
 paragraph('Fully Automatic Environment Controlled Broiler Poultry Farm');
 paragraph(project.capacity.toLocaleString('en-IN')+' birds per batch  |  '+project.location);
 if(options.exterior)photo(options.exterior,'Conceptual exterior for appraisal. Subject to engineering and lender approval.',55);
 else concept('exterior');
 grid({title:'Indicative credit proposal',headers:['Particulars','Details'],rows:[
  ['Prepared for',[project.bank,project.branch].filter(Boolean).join(' / ')||'Proposed lender'],['Prepared by',project.prepared],
  ['Total project cost (INR lakh)',model.cost],['Proposed term loan (INR lakh)',model.loan],['Promoter margin (INR lakh)',model.equity],
  ['Report date / version',options.date+' / '+options.version],['Status','Indicative appraisal'],
 ]});

 const financialStatements=new Set<string>(statements.map(([,key])=>key));
 const ownPage=new Set(['Executive Summary','Farm Infrastructure','Dimensioned Farm Layout','Cross-Section and Equipment Systems','Monthly Repayment Annexure']);

 for (const section of reportSections(project,model)) {
  const nextLandscape=!!section.landscape;
  const charted=financialStatements.has(section.title);
  const paragraphs=(section.paragraphs??[]).reduce((sum,value)=>sum+wrapped(value,pageWidth-2*margin,11).length*5.5+4,0);
  const tableHeight=(section.tables??[]).reduce((sum,table)=>{
   const widths=columnWidths(table);
   const count=(row:Cell[],bold=false)=>Math.max(...row.map((cell,i)=>wrapped(cell,widths[i]-6,10,bold).length))*4+2;
   return sum+15+count(table.headers,true)+table.rows.reduce((total,row)=>total+count(row),0);
  },0);
  const needsPage=ownPage.has(section.title)||nextLandscape!==landscape||y+14+paragraphs+tableHeight+(charted?35:0)>pageHeight-20;
  landscape=nextLandscape;
  sectionTitle=section.title;
  if(needsPage)newPage();
  heading(sectionTitle);
  section.paragraphs?.forEach(paragraph);
  if (sectionTitle==='Farm Infrastructure') {
   if(options.exterior)photo(options.exterior,'Farm exterior concept. Verify the final specifications and site layout before construction.',55);
   else concept('exterior');
   concept('site');
  }
  if (sectionTitle==='Dimensioned Farm Layout') concept('plan');
  if (sectionTitle==='Cross-Section and Equipment Systems') {
   if(options.section)photo(options.section,'Conceptual shed cross section and equipment placement.',72);
   else concept('section');
  }
  if(charted) {
   available(35);
   const width=(pageWidth-2*margin-20)/3;
   statementCharts(sectionTitle as Statement,model).forEach(({title,unit,points},index)=>{
    chart(title+' ('+unit.replace('₹ ','INR ').replace('×','x')+')',points.map(point=>point.value),width,margin+index*(width+10),y);
   });
   y+=35;
  }
  if (sectionTitle==='Executive Summary') {
   const data = model.years.slice(0,5);
   const width = (pageWidth-2*margin-20)/3;
   chart('GC revenue (INR lakh)',data.map(a=>a.revenue),width,margin,y);
   chart('EBITDA (INR lakh)',data.map(a=>a.ebitda),width,margin+width+10,y);
   chart('Cash available (INR lakh)',data.map(a=>a.cfads),width,margin+2*(width+10),y);
   y+=35;
  }
  section.tables?.forEach(grid);
 }

 const pages = doc.getNumberOfPages();
 for (let page=1;page<=pages;page++) {
  doc.setPage(page);
  const width = doc.internal.pageSize.getWidth(), height = doc.internal.pageSize.getHeight();
  doc.setDrawColor(gold).line(margin,height-15,width-margin,height-15);
  const footer = wrapped(project.prepared+'  |  Indicative appraisal',width-2*margin-30,8)[0];
  write(footer,margin,height-9,8);
  write(page+' / '+pages,width-margin-15,height-9,8);
 }
 return doc;
}
