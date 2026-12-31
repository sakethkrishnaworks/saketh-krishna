'use client';

import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ArrowDown,ArrowLeft,Download,Headphones,Paperclip,Search,Send,X} from 'lucide-react';
import {memberRequest} from '../lib/memberApi';
import {authedFetch} from '../lib/api';
import {useLiveUpdates} from '../lib/useLiveUpdates';
import type {Post} from '../lib/fitness';
import {ContentSkeleton} from './Skeleton';
import s from './SupportChat.module.css';

type Thread={member:string;name?:string;email?:string;latest:Post};
type Inbox={threads:Thread[];topic:string;more:boolean};
type History={posts:Post[];cursor:string;topic:string;more:boolean;incremental:boolean};
const label=(t:Thread)=>t.name||t.email||'Account '+t.member.slice(0,8);
const stamp=(p:Post)=>new Date(p.date).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
const message=(e:unknown)=>e instanceof Error?e.message:'Connection failed. Please retry.';

export function SupportInbox(){
  const [data,setData]=useState<Inbox>();
  const [selected,select]=useState<Thread>();
  const [query,search]=useState('');
  const [error,fail]=useState('');
  const [version,sync]=useState(0);
  const refresh=()=>sync(v=>v+1);
  useLiveUpdates(data?.topic,refresh);
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    async function load(){
      const threads:Thread[]=[];
      for(let page=0;;page++){
        const result=await memberRequest<Inbox>('/api/fitness/inbox?channel=tickets&page='+page,{signal});
        if(signal.aborted)return;
        threads.push(...result.threads.filter(t=>t.latest));
        if(!result.more){
          threads.sort((a,b)=>b.latest.date.localeCompare(a.latest.date));
          setData({...result,threads});fail('');return;
        }
      }
    }
    load().catch(e=>{if(!signal.aborted)fail(message(e));});
    return ()=>controller.abort();
  },[version]);
  const rows=data?.threads.filter(t=>[label(t),t.email,t.latest.subject,t.latest.text].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <div className={s.wrapper}><div className={s.inbox} data-open={!!selected}>
    <aside className={s.list}>
      <div className={s.search}><Search size={17}/><input aria-label="Search conversations" placeholder="Search conversations" value={query} onChange={e=>search(e.target.value)}/>
        {query&&<button aria-label="Clear search" onClick={()=>search('')}><X size={18}/></button>}
      </div>
      {error && <button onClick={refresh}>{error} · Retry</button>}
      {!data&&!error&&<ContentSkeleton label="Loading conversations"/>}
      {!rows?.length&&data&&<p className={s.empty}>{query?'No matching clients':'No support requests yet'}</p>}
      {rows?.map(t=><button className={s.row} key={t.member} aria-pressed={selected?.member===t.member} onClick={()=>select(t)}>
        <strong>{label(t)}</strong><span>{t.latest.text}</span>
        <small>{t.latest.author==='Member'?'Needs reply':t.latest.status} · {stamp(t.latest)}</small>
      </button>)}
    </aside>
    {selected?<SupportChat key={selected.member} thread={selected} back={()=>select(undefined)} changed={refresh}/>:
      <div className={s.placeholder}><Headphones size={32}/>Select a client to read their conversation</div>}
  </div></div>;
}

export function SupportChat({thread,back,changed}:{thread?:Thread;back?:()=>void;changed?:()=>void}){
  const url='/api/fitness/tickets?'+(thread?'member='+encodeURIComponent(thread.member):'');
  const [history,setHistory]=useState<History>();
  const [version,sync]=useState(0);
  const refresh=()=>sync(v=>v+1);
  const live=useLiveUpdates(history?.topic,refresh);
  const cursor=useRef('');
  const pane=useRef<HTMLDivElement>(null);
  const bottom=useRef(true);
  const [away,setAway]=useState(false);
  const composer=useRef<HTMLTextAreaElement>(null);
  const [error,fail]=useState('');
  const [loadError,loadFail]=useState('');
  const [busy,sending]=useState(false);
  const [older,loadingOlder]=useState(false);
  const [files,showFiles]=useState(false);
  const [file,attach]=useState<File>();
  const [text,write]=useState('');
  const [status,setStatus]=useState('');
  useEffect(()=>{
    const field=composer.current;
    if(!field)return;
    field.style.height='auto';
    field.style.height=field.scrollHeight+'px';
    if(bottom.current&&pane.current)pane.current.scrollTop=pane.current.scrollHeight;
  },[text,files,file,!!history]);
  useEffect(()=>{
    const viewport=window.visualViewport;
    function keepVisible(){
      const field=composer.current;
      if(!field||document.activeElement!==field||!viewport)return;
      const rect=field.form?.getBoundingClientRect();
      if(!rect)return;
      const overlap=rect.bottom-viewport.offsetTop-viewport.height;
      if(overlap>0)window.scrollBy({top:overlap+6,behavior:'instant'});
    }
    viewport?.addEventListener('resize',keepVisible);
    return ()=>viewport?.removeEventListener('resize',keepVisible);
  },[]);
  const posts=history?.posts??[];
  const latest=posts.at(-1);
  const attachments=posts.filter(p=>p.attachment);
  useEffect(()=>{
    const controller=new AbortController();
    memberRequest<History>(url+'&after='+encodeURIComponent(cursor.current),{signal:controller.signal}).then(result=>{
      if(controller.signal.aborted)return;
      cursor.current=result.cursor;
      loadFail('');
      setHistory(old=>old&&result.incremental?{...result,more:old.more,posts:[...old.posts,...result.posts]}:result);
    }).catch(e=>{if(!controller.signal.aborted)loadFail(message(e));});
    return ()=>controller.abort();
  },[url,version]);
  useEffect(()=>{
    if(!files&&pane.current&&bottom.current)pane.current.scrollTop=pane.current.scrollHeight;
  },[latest?.id,files]);
  async function previous(){
    loadingOlder(true);fail('');
    try{
      const result=await memberRequest<History>(url+'&offset='+posts.length);
      const height=pane.current?.scrollHeight??0;
      setHistory(old=>old&&({...old,more:result.more,posts:[...result.posts.filter(p=>!old.posts.some(q=>p.id===q.id)),...old.posts]}));
      requestAnimationFrame(()=>{if(pane.current)pane.current.scrollTop+=pane.current.scrollHeight-height;});
    }catch(e){fail(message(e));}finally{loadingOlder(false);}
  }
  async function send(e:FormEvent){
    e.preventDefault();
    if(busy||(!text.trim()&&!file))return;
    sending(true);fail('');
    const body=new FormData();
    body.set('text',text.trim()||'Shared an attachment');
    if(file)body.set('file',file);
    if(latest && (thread||latest.status!=='Resolved'))body.set('ticket',latest.ticket);
    else body.set('subject','Support chat');
    if(thread)body.set('status',status||'In progress');
    try{
      await memberRequest(url,{method:'POST',body});
      bottom.current=true;setAway(false);write('');attach(undefined);setStatus('');refresh();changed?.();
    }catch(e){fail(message(e));}finally{sending(false);}
  }
  async function download(p:Post){
    if(!p.attachment)return;
    try{
      const res=await authedFetch(url+'&file='+p.id);
      if(!res.ok)throw Error('Attachment unavailable. Please retry.');
      const a=document.createElement('a');
      a.href=URL.createObjectURL(await res.blob());a.download=p.attachment.name;
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }catch(e){fail(message(e));}
  }
  function attachment(p:Post){
    return p.attachment&&<button className={s.asset} onClick={()=>download(p)}><Download size={16}/>{p.attachment.name} · {Math.ceil(p.attachment.size/1024)} KB</button>;
  }
  return <section className={s.chat} aria-label="Support conversation">
    <header>
      {back?<button className={s.back} onClick={back} aria-label="Back to inbox"><ArrowLeft/></button>:<Headphones/>}
      <div><strong>{thread?label(thread):'FitKaizen support'}</strong>
        <small>{thread?.email && thread.name?thread.email+' · ':''}{live?'Live':'Automatic sync'}{latest?' · '+latest.status:''}</small></div>
      <button aria-pressed={files} onClick={()=>{bottom.current=true;setAway(false);showFiles(!files);}} className={s.toggle}>{files?<X size={17}/>:<Paperclip size={17}/>}{files?'Chat':'Files ('+attachments.length+')'}</button>
    </header>
    <div key={String(files)} ref={pane} className={s.log} role="log" aria-label={files?'Attachments':'Messages'} onScroll={e=>{const el=e.currentTarget;bottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<60;setAway(!bottom.current);}}>
      {!history&&!loadError&&<ContentSkeleton label="Loading support history"/>}
      {history?.more&&<button disabled={older} onClick={previous} className={s.more}>Load earlier messages</button>}
      {files&&<h3>Attachments</h3>}
      {history&&!(files?attachments:posts).length&&<p className={s.empty}>{files?'No attachments yet.':'How can we help? Send a question or report a problem here. Your replies will appear in this chat.'}</p>}
      {(files?attachments:posts).map(p=>{
        const mine=p.author===(thread?'Team':'Member');
        return <article key={p.id} data-mine={!files&&mine}>
          <small>{mine?'You':thread?'Client':'FitKaizen'} · {stamp(p)}</small>
          {!files&&p.subject!=='Support chat'&&p.id===p.ticket&&<strong>{p.subject}</strong>}
          {!files&&<p>{p.text}</p>}{attachment(p)}
        </article>;
      })}
    </div>
    {away&&!files&&<button className={s.jump} onClick={()=>{
      if(pane.current)pane.current.scrollTop=pane.current.scrollHeight;
    }}><ArrowDown size={15}/>Latest messages</button>}
    {loadError&&<button onClick={refresh}>{loadError} · Retry</button>}
    {error&&<p role="alert">{error}</p>}
    {!files&&history&&<form onSubmit={send}>
      {thread&&<label>On reply <select aria-label="Status on reply" value={status||'In progress'} onChange={e=>setStatus(e.target.value)}><option>In progress</option><option>Resolved</option><option>Open</option></select></label>}
      {file&&<button type="button" disabled={busy} onClick={()=>attach(undefined)} className={s.asset} aria-label={"Remove "+file.name}><span>{file.name}</span><X size={16}/></button>}
      <div className={s.compose}>
        <label title="Attach JPG, PNG or PDF up to 3 MB"><Paperclip size={20}/><input aria-label="Attach file" disabled={busy} type="file" accept="image/jpeg,image/png,application/pdf" onChange={e=>{
          const f=e.target.files?.[0];e.target.value='';if(!f)return;
          if(f.size>3145728||!['image/jpeg','image/png','application/pdf'].includes(f.type))return fail('Choose a JPG, PNG or PDF up to 3 MB.');
          fail('');attach(f);
        }}/></label>
        <textarea ref={composer} readOnly={busy} aria-label="Message" rows={1} maxLength={2000} placeholder="Write a message…" value={text} onChange={e=>write(e.target.value)}/>
        <button aria-label="Send message" disabled={busy||(!text.trim()&&!file)}><Send size={19}/></button>
      </div>
      <small>{busy?'Sending…':'JPG, PNG or PDF · 3 MB max'}</small>
    </form>}
  </section>;
}
