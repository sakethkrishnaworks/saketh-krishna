import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { readFile } from 'node:fs/promises';
import type { PaymentRecord } from './billing';

export async function receiptPdf(p: PaymentRecord, email: string, sample = false) {
  const doc = await PDFDocument.create();
  // Keep the attachment identical when checkout and webhook race.
  doc.setCreationDate(new Date(p.date));
  doc.setModificationDate(new Date(p.date));
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const logo = await doc.embedPng(await readFile(process.cwd()+'/public/brand/logo-128.png'));
  const ink = rgb(.09,.09,.1), orange = rgb(1,.48,.19), white = rgb(1,1,1);
  const muted = rgb(.32,.34,.37), paper = rgb(.96,.96,.97);
  const supported = new Set(regular.getCharacterSet());
  const clean = (s:string) => Array.from(s.replaceAll('₹','INR ').replace(/\s+/g,' '),
    c=>supported.has(c.codePointAt(0)!)?c:'?').join('');
  doc.setTitle('Fit Kaizen receipt FK-'+p.payment);
  let page = doc.addPage([595,842]);
  const box = (y:number,height:number,color=paper)=>page.drawRectangle({x:0,y,width:595,height,color});
  const text = (s:string,x:number,y:number,size=11,font=regular,color=ink)=>
    page.drawText(clean(s),{x,y,size,font,color});
  const header = () => {
    box(742,100,ink);
    page.drawImage(logo,{x:36,y:766,width:52,height:52});
    text('Fit Kaizen',101,785,22,bold,white);
    text(sample?'SAMPLE RECEIPT':'PAYMENT RECEIPT',410,798,13,bold,orange);
    text('FK-'+p.payment,410,776,10,regular,white);
    text('Fit Kaizen   /   www.fitkaizen.in/support',40,40,10,bold);
    text('Payment receipt only. No GST tax invoice issued here.',40,23,9,regular,muted);
    text('Page '+doc.getPageCount(),512,40,10);
  };
  header();
  let y=708;
  function room(h:number){
    if(y-h<68){page=doc.addPage([595,842]);header();y=708;}
  }
  function line(s:string){
    let current='';
    for(const c of clean(s)){
      if(regular.widthOfTextAtSize(current+c,12)>505){
        room(18); text(current,40,y,12);y-=18;current='';
      }
      current+=c;
    }
    room(18);text(current,40,y,12);y-=18;
  }
  text('ACCOUNT',40,y,10,bold,muted);y-=22;
  line(email);y-=12;
  text(p.category==='Consultation'?'BOOKING DATE':'PURCHASE DATE',40,y,10,bold,muted);
  text('PAYMENT STATUS',345,y,10,bold,muted);y-=21;
  text(new Date(p.date).toLocaleDateString('en-IN',{dateStyle:'long',timeZone:'Asia/Kolkata'})+' IST',40,y,12);
  text(sample?'TEST - NO CHARGE':p.status.toUpperCase(),345,y,12,bold);y-=38;
  text('ORDER DETAILS',40,y,10,bold,muted);y-=25;
  for(const item of p.items){line(item);y-=10;}
  room(160);y-=14;
  box(y-35,56);
  text('Original amount paid',40,y-12,14,bold);
  text(p.currency+' '+Number(p.amount).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}),345,y-13,17,bold);
  y-=68;line('Razorpay payment ID   '+p.payment);line('Order ID   '+p.order);
  return doc.save();
}
