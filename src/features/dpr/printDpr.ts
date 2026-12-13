import { jsPDF } from 'jspdf';
import type { Dpr } from './model';
import { bankReportSections, type Cell, type Model, type Table } from './report';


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
 return `${slug(project.company)||'AKBS'}_${slug(project.bank)||'Bank-Pending'}_DPR_${date}.pdf`;
}

export function generateDpr(project: Dpr, model: Model, options: { version: string; date: string; crossSection?: Uint8Array }) {
 const doc = new jsPDF({compress:true, format:'a4', unit:'mm'});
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
  const bandHeight=19+heading.length*7;
  doc.setFillColor(navy).rect(0,0,pageWidth,bandHeight,'F');
  doc.setFillColor(gold).rect(0,bandHeight,pageWidth,1,'F');
  heading.forEach((line,i)=>write(line,margin,12+7*i,16,true,'#ffffff'));
  write('Bank appraisal annexure  |  Figures in INR lakh unless stated otherwise',margin,bandHeight-6,8,false,'#e3edf5');
  y=bandHeight+8;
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
  const lineHeight=4, padding=table.headers[0]==='Month'?1.5:2;
  const fontSize=table.headers.length>=10?8.1:table.headers.length>=7?8.5:9.5;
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

 // The cover follows the reference's portrait format; the appraisal schedules are landscape.
 doc.setFillColor(navy).rect(0,0,pageWidth,pageHeight,'F');
 doc.setFillColor('#24587f').circle(pageWidth,14,45,'F');
 doc.setFillColor(gold).rect(margin,34,42,2,'F');
 write('FINANCIAL PROJECTIONS',margin,50,22,true,'#ffffff');
 const proposal=project.bank?project.bank+' Term Loan Proposal':'Term Loan Proposal for Bank Appraisal';
 write(proposal,margin,61,11,false,'#dceaf5');
 y=77;
 for(const line of wrapped(project.company,pageWidth-2*margin,17,true)){
  write(line,margin,y,17,true,'#ffffff');y+=7;
 }
 for(const line of wrapped(project.capacity.toLocaleString('en-IN')+'-bird environment-controlled broiler farm',pageWidth-2*margin,9)){
  write(line,margin,y,9,false,'#dceaf5');y+=5;
 }
 y+=4;
 const cover:Cell[][]=[
  ['Applicant',project.company],...(project.cin.trim()?[['CIN',project.cin]]:[]),
  ['Location',project.location],['Proposed integrator',project.integrator],
  ['Project cost (INR lakh)',model.cost],['Term loan requested (INR lakh)',model.loan],
  ['Promoter contribution (INR lakh)',model.equity],['Report date / version',options.date+' / '+options.version],
 ];
 for(const [label,value] of cover){
  const left=wrapped(label,54,9,true),right=wrapped(value,pageWidth-2*margin-64,9);
  const height=Math.max(left.length,right.length)*4.3+4;
  if(y+height>220)break; // Keep the credit summary and footer on the cover.
  doc.setFillColor('#214666').setDrawColor('#648099').setLineWidth(.2).rect(margin,y,pageWidth-2*margin,height,'FD');
  doc.line(margin+58,y,margin+58,y+height);
  left.forEach((line,i)=>write(line,margin+3,y+5+4.3*i,9,true,'#e3edf5'));
  right.forEach((line,i)=>write(line,margin+61,y+5+4.3*i,9,false,'#ffffff'));
  y+=height;
 }
 doc.setFillColor('#fcf4dc').roundedRect(margin,228,pageWidth-2*margin,25,2,2,'F');
 write('BASE CASE CREDIT SUMMARY',margin+5,236,9,true,navy);
 const coverMetric=(value:number|null)=>value===null?'Not applicable':value.toFixed(2)+'x';
 write('Aggregate DSCR: '+coverMetric(model.aggregate),margin+5,246,9,true,navy);
 write('Minimum DSCR: '+coverMetric(model.minimum),margin+88,246,9,true,navy);
 write(wrapped('Prepared by '+project.prepared,pageWidth-2*margin,8)[0],margin,269,8,false,'#e3edf5');

 for (const section of bankReportSections(project,model)) {
  sectionTitle=section.title;
  newPage();
  section.paragraphs?.forEach(paragraph);
  if(sectionTitle.startsWith('Annexure A.'))planDiagram();
  section.tables?.forEach(grid);
 }

 const pages = doc.getNumberOfPages();
 for (let page=1;page<=pages;page++) {
  doc.setPage(page);
  const width = doc.internal.pageSize.getWidth(), height = doc.internal.pageSize.getHeight();
  doc.setDrawColor(page===1?'#648099':'#c6d4df').line(margin,height-13,width-margin,height-13);
  const footer = wrapped(project.prepared+'  |  Indicative appraisal',width-2*margin-30,8)[0];
  const color=page===1?'#e3edf5':ink;
  write(footer,margin,height-8,8,false,color);
  write(page+' / '+pages,width-margin-15,height-8,8,false,color);
 }
 return doc;
}
