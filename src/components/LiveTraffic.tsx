import {useEffect,useState} from 'react';
import {supabase} from '../lib/supabase';

const topic='site-visible-v1';

export function useVisitorPresence(enabled:boolean) {
  useEffect(()=>{
    if (!enabled || !process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    let joined=false;
    const channel=supabase.channel(topic,{config:{presence:{key:crypto.randomUUID()}}});
    const update=()=>{
      if (joined) void (document.hidden ? channel.untrack() : channel.track({visible:true}));
    };
    channel.on('presence',{event:'sync'},()=>{}).subscribe((status:string)=>{
      joined=status==='SUBSCRIBED';
      update();
    });
    document.addEventListener('visibilitychange',update);
    return ()=>{
      document.removeEventListener('visibilitychange',update);
      joined=false;
      void supabase.removeChannel(channel);
    };
  },[enabled]);
}

export function LiveTraffic(){
  const [count,setCount]=useState<number>();
  const [peak,setPeak]=useState(0);
  const [offline,setOffline]=useState(false);
  useEffect(()=>{
    let active=true;
    const channel=supabase.channel(topic);
    channel.on('presence',{event:'sync'},()=>{
      if(!active)return;
      const n=Object.values(channel.presenceState() as Record<string,{visible:boolean}[]>).filter(group=>group.some(v=>v.visible===true)).length;
      setCount(n);
      setPeak(old=>Math.max(old,n));
      setOffline(false);
    }).subscribe((status:string)=>{
      if(active && status!=='SUBSCRIBED'){setOffline(true);setCount(undefined);}
    });
    return ()=>{active=false;void supabase.removeChannel(channel);};
  },[]);
  return <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/15 bg-[#151515] p-5">
    <div className="grow"><h2 className="flex items-center gap-2 font-semibold">
      <span className={'h-2 w-2 rounded-full '+(count===undefined?'bg-orange-300':'bg-emerald-400')}/>Live website traffic</h2>
      <p className="mt-1 text-sm text-white/75">Visible tabs only. Admins and hidden tabs are excluded.</p></div>
    {count===undefined?<span role="status">{offline?'Live count unavailable':'Connecting…'}</span>:
      <div className="flex gap-6 text-sm"><div>Active now<strong className="block text-3xl text-orange-300">{count}</strong></div>
      <div>Peak since opening<strong className="block text-3xl">{peak}</strong></div></div>}
  </section>;
}
