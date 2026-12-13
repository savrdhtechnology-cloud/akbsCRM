import { jsPDF } from 'jspdf';
import type { Dpr } from './model';
import { bankReportSections, type Cell, type Model, type Table } from './report';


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

export function generateDpr(project: Dpr, model: Model, options: { logo: Uint8Array; version: string; date: string; exterior?: Uint8Array }) {
 const doc = new jsPDF({compress:true, format:'a4', unit:'mm'});
 doc.setProperties({title:project.company+' | Detailed Project Report',author:project.prepared,subject:'Indicative poultry project appraisal'});
 const pageWidth=doc.internal.pageSize.getWidth(),pageHeight=doc.internal.pageSize.getHeight();
 const bottom=pageHeight-19;
 let y=0;
 let sectionTitle = 'Detailed Project Report';

 function write(value: Cell, x: number, at: number, size: number, bold = false, color = ink) {
  doc.setFont('helvetica',bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
  doc.text(clean(value),x,at);
 }

 function header() {
  doc.setFillColor(navy).rect(0,0,pageWidth,17,'F');
  doc.setFillColor(gold).rect(0,17,pageWidth,0.65,'F');
  const runningTitle=wrapped(project.company+'  /  PROJECT APPRAISAL',pageWidth-2*margin,10,true)[0];
  write(runningTitle,margin,11,10,true,'#ffffff');
  y = 27;
 }

 function wrapped(value: Cell, width: number, size: number, bold = false): string[] {
  doc.setFont('helvetica',bold?'bold':'normal').setFontSize(size);
  return doc.splitTextToSize(clean(value),width);
 }

 function headingLines(title:string) {return wrapped(title,pageWidth-2*margin,18,true);}
 function heading(title: string) {
  headingLines(title).forEach(line=>{write(line,margin,y,18,true,navy);y+=7.5;});
  y+=2;
 }

 function newPage(continued = false) {
  doc.addPage('a4','portrait');
  header();
  if (continued) heading(sectionTitle+' (continued)');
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
  const primary=table.headers[0]==='Month'||table.headers[0]==='Year'||table.headers[0].startsWith('GC (')?width*.13:width*.30;
  return [primary,...table.headers.slice(1).map(()=> (width-primary)/(table.headers.length-1))];
 }

 function layout(table:Table) {
  const widths=columnWidths(table);
  const lineHeight=4, padding=table.headers[0]==='Month'?1.5:2;
  const fontSize=table.headers.length>=7?8.5:9.5;
  const split=(row:Cell[],bold=false)=>row.map((cell,i)=>wrapped(cell,widths[i]-5,fontSize,bold));
  const height=(cells:string[][])=>Math.max(1,...cells.map(cell=>cell.length))*lineHeight+padding;
  const labels=split(table.headers,true);
  const rows=table.rows.map(values=>split(values));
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
   doc.setFillColor(headerRow?navy:index%2===0?'#eef5f3':'#ffffff').rect(margin,y,width,h,'F');
   let x=margin;
   cells.forEach((lines,i)=>{
    lines.forEach((line,j)=>{
     doc.setFont('helvetica',headerRow?'bold':'normal').setFontSize(fontSize);
     const left=numeric[i]?x+widths[i]-2.5-doc.getTextWidth(line):x+2.5;
     write(line,left,y+3.8+j*lineHeight,fontSize,headerRow,headerRow?'#ffffff':ink);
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
   const maxLines=Math.max(1,Math.floor((bottom-42-headerHeight)/lineHeight)-1);
   for(let offset=0;offset<lineCount;offset+=maxLines){
    const slice=cells.map(cell=>cell.slice(offset,offset+maxLines));
    if(y+height(slice)>bottom){newPage(true);tableHeader();}
    row(slice,false,i);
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

 function planDiagram() {
  available(68);
  const x=margin+8,w=pageWidth-2*(margin+8),top=y;
  doc.setFillColor('#edf5f1').roundedRect(margin,top,pageWidth-2*margin,61,2,2,'F');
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
   write('Brooding and service access',x+length*.28,top+48,8);
   write('Tunnel exhaust',x+length-22,top+48,8);
   write('Gold: feeder lines    Blue: nipple drinkers    Green: airflow',x,top+55,9);
  y+=68;
 }

 header();
 const logoSize = doc.getImageProperties(options.logo);
 const logoHeight = Math.min(25,55*logoSize.height/logoSize.width);
 doc.addImage(options.logo,'JPEG',margin,y,logoHeight*logoSize.width/logoSize.height,logoHeight);
 y+=logoHeight+11;
 write('DETAILED PROJECT REPORT',margin,y,12,true,emerald);
 y+=11;
 heading(project.company);
 paragraph('Fully Automatic Environment Controlled Broiler Poultry Farm');
 paragraph(project.capacity.toLocaleString('en-IN')+' birds per batch  |  '+project.location);
 if(options.exterior)photo(options.exterior,'Conceptual exterior. Subject to engineering and lender approval.',55);
 grid({title:'Indicative credit proposal',headers:['Particulars','Details'],rows:[
  ['Prepared for',[project.bank,project.branch].filter(Boolean).join(' / ')||'Proposed lender'],['Prepared by',project.prepared],
  ['Total project cost (INR lakh)',model.cost],['Proposed term loan (INR lakh)',model.loan],['Promoter margin (INR lakh)',model.equity],
  ['Report date / version',options.date+' / '+options.version],['Status','Indicative appraisal'],
 ]});

 for (const section of bankReportSections(project,model)) {
  const plan=section.title.startsWith('Annexure A.');
  const annexure=section.title.startsWith('Annexure B.');
  const tables=(section.tables??[]).map(layout);
  const paragraphs=(section.paragraphs??[]).reduce((sum,value)=>sum+wrapped(value,pageWidth-2*margin,11).length*5.5+3,0);
  const titleHeight=headingLines(section.title).length*7.5+2;
  const blockHeight=titleHeight+paragraphs+tables.reduce((sum,table)=>sum+table.headerHeight+table.rowHeight+7,0)+(plan?68:0);
  const first=tables[0];
  const openingHeight=titleHeight+paragraphs+(first?first.headerHeight+(first.rows[0]?Math.min(first.height(first.rows[0]),24):0):0);
  const needsPage=section.title.startsWith('1.')||annexure||y+Math.min(blockHeight,bottom-27)>bottom||y+Math.min(openingHeight,bottom-27)>bottom;
  sectionTitle=section.title;
  if(needsPage)newPage();
  heading(sectionTitle);
  section.paragraphs?.forEach(paragraph);
  if(plan)planDiagram();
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
