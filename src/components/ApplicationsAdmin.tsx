import {ReceiptActions} from './AdminReceipts';
import {useEffect,useState} from 'react';
import {fields,questions,type Registration} from '../lib/akApplication';
import {memberRequest} from '../lib/memberApi';
import {Skeleton} from './Skeleton';

export default function ApplicationsAdmin(){
  const [page,setPage]=useState(0);
  const [data,setData]=useState<{rows:Registration[];more:boolean}>();
  const [error,setError]=useState(false);
  useEffect(()=>{
    let active=true;
    setData(undefined);
    setError(false);
    memberRequest<{rows:Registration[];more:boolean}>('/api/application?offset='+page*10)
      .then(result=>{if(active)setData(result);}).catch(()=>{if(active)setError(true);});
    return ()=>{active=false;};
  },[page]);
  return <section className="mb-6 rounded-xl border border-white/20 p-5 text-white">
    <h2 className="mb-3 text-xl font-semibold">Train with AK · Paid registrations</h2>
    {error?'Applications unavailable. Please refresh.':!data?<Skeleton className="h-12"/>:!data.rows.length?'No registrations yet.':
      data.rows.map(row=><details key={row.orderId} className="border-t border-white/20 py-3 wrap-anywhere">
        <summary className="cursor-pointer">{row.answers.name} · {row.plan} · {new Date(row.date).toLocaleDateString('en-IN')}</summary>
        <p className="my-3 text-orange-300">Plan ₹{row.price} · Registration paid ₹{row.fee} · {row.paymentId}</p>
        <ReceiptActions payment={row.paymentId} registration={row.orderId}/>
        <dl className="grid gap-3 sm:grid-cols-2">{Object.entries({...fields,...questions}).map(([key,label])=>
          <div key={key}><dt className="text-zinc-400">{Array.isArray(label)?label[0]:label}</dt><dd>{row.answers[key]}</dd></div>)}</dl>
      </details>)}
    {page>0&&<button className="p-2 underline" onClick={()=>setPage(page-1)}>Previous</button>}
    {data?.more&&<button className="p-2 underline" onClick={()=>setPage(page+1)}>Next</button>}
  </section>;
}

export function BookingApplication({booking}:{booking:string}){
  const [data,setData]=useState<Pick<Registration,'answers'>>();
  const [error,setError]=useState(false);
  const [open,setOpen]=useState(false);
  async function toggle(){
    setOpen(!open);
    if(open||data) return;
    setError(false);
    try {
      setData(await memberRequest<Registration>('/api/application?booking='+encodeURIComponent(booking)));
    } catch { setError(true); }
  }
  return <div className="my-3">
    <button type="button" onClick={toggle} aria-expanded={open} className="py-2 font-semibold text-orange-300">
      {open?'Hide application':'Review application'}
    </button>
    {open && (error?<p>Unable to retrieve the application. Close and retry.</p>:!data?<Skeleton className="h-14"/>:
      <dl className="grid gap-4 rounded-xl bg-white/5 p-4 text-base sm:grid-cols-2">
        {Object.entries({...fields,...questions}).map(([key,label])=>
          <div key={key}><dt className="text-white/70">{Array.isArray(label)?label[0]:label}</dt>
          <dd className="wrap-anywhere text-white">{data.answers[key]}</dd></div>)}
      </dl>)}
  </div>;
}
