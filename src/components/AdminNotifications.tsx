import { ContentSkeleton, Skeleton } from './Skeleton';
import {useEffect,useState} from 'react';
import {Bell} from 'lucide-react';
import {memberRequest} from '../lib/memberApi';

const labels={journey:'Coaching update',nutrition:'Saketh booking questionnaire',diet:'Diet questionnaire',application:'Train with AK',consultation:'Consultation booked',cookbook:'Cookbook purchased',ticket:'New support ticket',reply:'Support reply'};
const destinations={journey:'training?view=followup',nutrition:'training',diet:'dietPlans',application:'members',consultation:'training',cookbook:'overview',ticket:'fitness?view=tickets',reply:'fitness?view=tickets'};
type Alert={kind:keyof typeof labels;id:string;date:string;summary:string};

export default function AdminNotifications({userId}:{userId:string}){
  const key='fitkaizen:notifications:'+userId;
  const [seen,setSeen]=useState('');
  const [open,setOpen]=useState(false);
  const [failed,setFailed]=useState(false);
  const [alerts,setAlerts]=useState<Alert[]>();
  useEffect(()=>{
    try {setSeen(localStorage.getItem(key)||'');} catch { /* session only */ }
  },[key]);
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    let pending=false;
    let lastList='';

    async function refresh(){
      if(pending || document.hidden) return;
      pending=true;
      try {
        const path='/api/admin/notifications';
        const {alerts:list}=await memberRequest<{alerts:Alert[]}>(path,{signal});
        const ids=list.map(item=>item.id).join(',');
        if(signal.aborted)return;
        if(!open || !list.length)setAlerts(list);
        else if(ids!==lastList){
          const details=await memberRequest<{alerts:Alert[]}>(path+'?details=1',{signal});
          if(signal.aborted)return;
          setAlerts(details.alerts);
          lastList=ids;
        }
        setFailed(false);
      }catch{if(!signal.aborted)setFailed(true);}
      finally{pending=false;}
    }
    void refresh();
    const timer=setInterval(refresh,30000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
  },[open]);
  const count=alerts?.filter(item=>item.date>seen).length || 0;
  function markRead(){
    const date=alerts?.[0]?.date;
    if(!date)return;
    setSeen(date);
    try{localStorage.setItem(key,date);}catch{ /* session only */ }
  }
  return <section className="min-w-0 flex-1 rounded-xl border border-white/20 bg-[#141414] text-white">
    <button className="flex w-full items-center gap-3 p-4 text-left font-semibold" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <Bell size={19}/> Notifications
      <span aria-live="polite" className="text-[#ffab7d]">{failed?'Unavailable':count?count+' new':''}</span>
      <span className="ml-auto">{open?'−':'+'}</span>
    </button>
    {open && <div className="max-h-96 overflow-auto px-4 pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <span>Latest 20 updates</span>
        {count>0 && <button className="underline" onClick={markRead}>Mark all read</button>}
      </div>
      {failed ? <p>Couldn’t refresh. Retrying automatically.</p> : !alerts ? <ContentSkeleton label="Loading notifications"/> : !alerts.length && <p>No notifications yet.</p>}
      {alerts?.map(item=><a className="block break-words border-t border-white/15 py-3 hover:underline" key={item.id} href={'/admin/'+destinations[item.kind]}>
        <strong>{item.date>seen?'● ':''}{labels[item.kind]} →</strong>
        {item.summary ? <p>{item.summary}</p> : !failed && <Skeleton className="my-2 h-4 w-2/3"/>}
        <time className="text-sm text-white/75" dateTime={item.date}>{new Date(item.date).toLocaleString('en-IN')}</time>
      </a>)}
    </div>}
  </section>;
}
