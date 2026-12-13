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
  const rowPadding = table.headers[0]==='Month'?1.5:2;
  const height = (cells: string[][]) => Math.max(...cells.map(c=>c.length))*lineHeight+rowPadding;
  function row(cells: string[][], headerRow: boolean, index: number, values?:Cell[]) {
   const h = height(cells);
   doc.setFillColor(headerRow?navy:index%2===0?'#eef5f3':'#ffffff').rect(margin,y,width,h,'F');
   let x = margin;
   cells.forEach((lines,i)=>{
    lines.forEach((line,j)=>{
     doc.setFont('helvetica',headerRow?'bold':'normal').setFontSize(10);
     const left=typeof values?.[i]==='number'?x+widths[i]-3-doc.getTextWidth(line):x+3;
     write(line,left,y+3.8+j*lineHeight,10,headerRow,headerRow?'#ffffff':ink);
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
   write('Brooding / service access / climate controls',x+length*.32,top+48,9);
   write('Tunnel exhaust',x+length-22,top+48,9);
   write('Gold: feeder lines    Blue: nipple drinkers    Green: airflow',x,top+55,9);
  y+=68;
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
 if(options.exterior)photo(options.exterior,'Conceptual exterior. Subject to engineering and lender approval.',55);
 grid({title:'Indicative credit proposal',headers:['Particulars','Details'],rows:[
  ['Prepared for',[project.bank,project.branch].filter(Boolean).join(' / ')||'Proposed lender'],['Prepared by',project.prepared],
  ['Total project cost (INR lakh)',model.cost],['Proposed term loan (INR lakh)',model.loan],['Promoter margin (INR lakh)',model.equity],
  ['Report date / version',options.date+' / '+options.version],['Status','Indicative appraisal'],
 ]});

 for (const section of bankReportSections(project,model)) {
  const nextLandscape=!!section.landscape;
  const plan=section.title.startsWith('Annexure A.');
  const annexure=section.title.startsWith('Annexure B.');
  const paragraphs=(section.paragraphs??[]).reduce((sum,value)=>sum+wrapped(value,pageWidth-2*margin,11).length*5.5+3,0);
  const tableHeight=(section.tables??[]).reduce((sum,table)=>{
   const widths=columnWidths(table);
   const count=(row:Cell[],bold=false)=>Math.max(...row.map((cell,i)=>wrapped(cell,widths[i]-6,10,bold).length))*4+2;
   return sum+12+count(table.headers,true)+table.rows.reduce((total,row)=>total+count(row),0);
  },0);
  const needsPage=section.title.startsWith('1.')||annexure||nextLandscape!==landscape||y+14+paragraphs+tableHeight+(plan?68:0)>pageHeight-20;
  landscape=nextLandscape;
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
