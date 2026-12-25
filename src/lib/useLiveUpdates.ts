'use client';
import {useEffect,useRef,useState} from 'react';
import {supabase} from './supabase';

export function useLiveUpdates(topic:string|undefined,update:()=>void){
  const current=useRef(update);
  current.current=update;
  const [connected,setConnected]=useState(false);
  useEffect(()=>{
    setConnected(false);
    if(!topic)return;
    let closed=false,online=false,pending:ReturnType<typeof setTimeout>|undefined;
    function sync(){
      if(closed || document.hidden || pending)return;
      pending=setTimeout(()=>{pending=undefined;if(!closed)current.current();},180);
    }
    const channel=supabase.channel(topic).on('broadcast',{event:'changed'},sync).subscribe(status=>{
      if(closed)return;
      online=status==='SUBSCRIBED';
      setConnected(online);
      if(online)sync();
    });
    // Recover from missed changes during sleep or a lost network connection.
    let ticks=0;
    const timer=setInterval(()=>{if(!online || ++ticks%12===0)sync();},5000);
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('online',sync);
    return ()=>{
      closed=true;
      clearInterval(timer);clearTimeout(pending);
      document.removeEventListener('visibilitychange',sync);
      window.removeEventListener('online',sync);
      void supabase.removeChannel(channel);
    };
  },[topic]);
  return connected;
}
