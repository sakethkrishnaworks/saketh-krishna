import {useRef,useState} from 'react';
import {authedFetch} from '../lib/api';
import {storePayments,hasReceipt,type PaymentRecord} from '../lib/billing';
import type {PurchaseRecord, TrainingBooking} from '../types';

export function ReceiptActions({payment,registration}:{payment:string;registration?:string}){
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const key=useRef('');
  async function act(action:'View'|'Download'|'Resend'){
    if(busy)return;
    const resend=action==='Resend';
    if(resend && !window.confirm('Email a copy of receipt FK-'+payment+' to the customer on file? No new charge will be made.'))return;
    const tab=action==='View'?window.open('about:blank','_blank'):null;
    if(tab)tab.opener=null;
    setBusy(true);
    setStatus('');
    try{
      const query=new URLSearchParams({payment});
      if(registration)query.set('registration',registration);
      if(resend && !key.current)key.current=crypto.randomUUID();
      const response=await authedFetch('/api/admin/receipts?'+query,resend?
        {method:'POST',headers:{'Idempotency-Key':key.current}}:{});
      if(!response.ok)throw new Error((await response.json()).error);
      if(resend){
        if(!(await response.json()).sent)throw new Error('Resend unavailable.');
        key.current='';
        setStatus('Receipt accepted for delivery.');
      }else{
        if(!response.headers.get('content-type')?.includes('application/pdf'))throw new Error('Receipt unavailable.');
        const url=URL.createObjectURL(await response.blob());
        if(tab)tab.location.replace(url);
        else{
          const link=document.createElement('a');
          link.href=url;
          link.download='FitKaizen-'+payment+'.pdf';
          document.body.append(link);link.click();link.remove();
          if(action==='View')setStatus('Pop-up blocked. PDF downloaded instead.');
        }
        setTimeout(()=>URL.revokeObjectURL(url),120000);
      }
    }catch(error){
      tab?.close();
      setStatus(error instanceof Error?error.message:'Action failed. Please retry.');
    }finally{setBusy(false);}
  }
  return <div className="flex flex-wrap items-center gap-2 py-2 text-sm">
    {(['View','Download','Resend'] as const).map(action=><button key={action} type="button" disabled={busy}
      aria-label={action+' receipt '+payment} onClick={()=>act(action)}
      className="min-h-11 rounded-lg border border-white/20 px-3 text-orange-200 hover:bg-white/10 disabled:opacity-50">{action}</button>)}
    <span role="status" className="text-white/80">{busy?'Processing…':status}</span>
  </div>;
}

export function AdminReceipts({purchases,bookings}:{purchases:PurchaseRecord[];bookings:TrainingBooking[]}){
  const [query,setQuery]=useState('');
  const [limit,setLimit]=useState(5);
  const search=query.trim().toLowerCase();
  const calls:PaymentRecord[]=bookings.map(b=>({
    category:'Consultation',date:b.createdAt||b.date,amount:b.depositAmount,currency:b.currency,
    status:b.refundStatus==='refunded'?'refunded':b.refundStatus==='due'?'refund due':'paid',
    payment:b.razorpayPaymentId,order:b.razorpayOrderId||b.id,items:[b.packageTitle,b.clientName],
  }));
  const rows=[...storePayments(purchases),...calls].filter(r=>hasReceipt(r)&&
    [r.payment,r.order,...r.items].join(' ').toLowerCase().includes(search)).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  return <details className="rounded-2xl border border-white/15 bg-[#151515] p-5">
    <summary className="cursor-pointer font-semibold">Payment receipts · View, download or resend</summary>
    <p className="my-3 text-sm text-white/75">All dates. Enter a full payment ID to retrieve older payments. AK registration receipts are under Members.</p>
    <input className="w-full rounded-lg border border-white/20 bg-black p-3 text-white" aria-label="Search payment receipts"
      placeholder="Payment ID, order ID or product" value={query} onChange={e=>{setQuery(e.target.value);setLimit(5);}}/>
    {!rows.length && (/^pay_[a-z0-9]+$/i.test(query.trim())?<ReceiptActions key={query} payment={query.trim()}/>:<p className="mt-4">No matching receipts.</p>)}
    {rows.slice(0,limit).map(r=><article key={r.payment} className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-4">
      <div className="min-w-0 break-words"><strong>{r.items.join(' · ')} · {r.currency} {r.amount}</strong>
        <p className="mt-1 text-sm text-white/75">{new Date(r.date).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})} · {r.payment} · {r.status}</p></div>
      <ReceiptActions payment={r.payment!}/>
    </article>)}
    {rows.length>limit&&<button className="py-3 text-orange-300" onClick={()=>setLimit(limit+10)}>Show more receipts</button>}
  </details>;
}
