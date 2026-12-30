'use client';

import { ContentSkeleton } from './Skeleton';
import {useLiveUpdates} from '../lib/useLiveUpdates';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import type {ActiveTab} from '../types';
import {fitnessPages,type FitnessPage} from '../lib/pages';
import {memberRequest} from '../lib/memberApi';
import {memberToday,type CoachingMember} from '../lib/memberProgress';
import {daysLeft,monthlyStats,week,type Plan,type Post,type FitnessData} from '../lib/fitness';
import {ArrowUpRight,Check,Plus,RefreshCw} from 'lucide-react';

const titles={workouts:'Workout schedule',nutrition:'Nutrition & water',membership:'Membership',messages:'Coach messages',reports:'Monthly progress',tickets:'Support tickets'};
const metrics=[['calories','Calories','kcal'],['protein','Protein','g'],['water','Water','ml']] as const;
type Save=(body:object)=>Promise<boolean>;

function PlanEditor({data,save}:{data:FitnessData;save:Save}){
  const [plan,set]=useState(data.plan);
  function edit(i:number,patch:Partial<Plan['exercises'][number]>){
    set({...plan,exercises:plan.exercises.map((e,n)=>n===i?{...e,...patch}:e)});
  }
  return <form className="fk-panel" onSubmit={e=>{e.preventDefault();void save({plan});}}>
    <h3>Program settings</h3><p>{data.name} · {data.program} · Started {data.starts}</p>
    <div className="fk-grid">
      <label>Coach<input maxLength={80} value={plan.coach} onChange={e=>set({...plan,coach:e.target.value})}/></label>
      <label>Last active day<input type="date" min={data.starts} value={plan.ends} onChange={e=>set({...plan,ends:e.target.value})}/></label>
      <label>Reminder lead time (days)<input type="number" min="0" max="90" value={plan.remind} onChange={e=>set({...plan,remind:Number(e.target.value)})}/></label>
      {metrics.map(([k,label,u])=><label key={k}>Daily {label.toLowerCase()} ({u})<input type="number" min="0" value={plan[k]||''} placeholder="No target" onChange={e=>set({...plan,[k]:Number(e.target.value)})}/></label>)}
    </div>
    <label className="!flex items-center gap-2"><input type="checkbox" checked={plan.emailReminder!==false} onChange={e=>set({...plan,emailReminder:e.target.checked})}/>Email once per renewal date during the reminder window</label>
    <h3>Meal plan & follow-up</h3>
    <label>Personalised meal plan<textarea rows={8} maxLength={6000} placeholder="Meal timings, portions, alternatives and preparation notes" value={plan.mealPlan??''} onChange={e=>set({...plan,mealPlan:e.target.value})}/></label>
    <label>Check-in schedule and coaching instructions<textarea rows={3} maxLength={1000} value={plan.checkinInstructions??''} onChange={e=>set({...plan,checkinInstructions:e.target.value})}/></label>
    <label>Renewal instructions<textarea value={plan.note} maxLength={1000} onChange={e=>set({...plan,note:e.target.value})}/></label>
    <h3>Repeating weekly schedule</h3><p>Assign one or more exercises per day. Use YouTube, Vimeo or Google Drive for optional video links.</p>
    {plan.exercises.map((e,i)=><fieldset key={i} className="fk-grid">
      <label>Day<select value={e.day} onChange={v=>edit(i,{day:Number(v.target.value)})}>{week.map((w,d)=><option key={w} value={d}>{w}</option>)}</select></label>
      <label>Exercise<input required maxLength={100} value={e.title} onChange={v=>edit(i,{title:v.target.value})}/></label>
      <label>Sets, reps or instructions<input maxLength={500} value={e.details} onChange={v=>edit(i,{details:v.target.value})}/></label>
      <label>Video URL<input type="url" maxLength={500} value={e.video} onChange={v=>edit(i,{video:v.target.value})}/></label>
      <button type="button" onClick={()=>set({...plan,exercises:plan.exercises.filter((_,n)=>n!==i)})}>Remove exercise</button>
    </fieldset>)}
    <div className="fk-actions"><button type="button" disabled={plan.exercises.length>=60} onClick={()=>set({...plan,exercises:[...plan.exercises,{day:1,title:'',details:'',video:''}]})}><Plus size={16}/>Add exercise</button>
    <button className="primary">Save program</button></div>
  </form>;
}

function Journal({area,data,save}:{area:FitnessPage;data:FitnessData;save:Save}){
  const [date,setDate]=useState(data.today);
  const day=new Date(date).getUTCDay();
  const entry=data.food.find(row=>row.date===date);
  const done=data.days.some(row=>row.date===date && row.done);
  const exercises=data.plan.exercises.filter(e=>e.day===day);
  return <section className="fk-panel">
    <label>Log date · India time<input type="date" min={data.starts>data.today.slice(0,7)+'-01'?data.starts:data.today.slice(0,7)+'-01'} max={data.today} value={date} onChange={e=>{if(e.target.value)setDate(e.target.value);}}/></label>
    {!data.active && <p>Logging is available during an active program.</p>}
    {area==='workouts'?<>
      <div className="fk-week">{[1,2,3,4,5,6,0].map(d=><div key={d} className={day===d?'selected':''}>{week[d].slice(0,3)}<strong>{data.plan.exercises.filter(e=>e.day===d).length || '–'}</strong></div>)}</div>
      <h3>{week[day]} {done?'· Completed':''}</h3>
      {!exercises.length && <p>No exercises assigned for this day.</p>}
      {exercises.map((e,i)=><article key={i}><strong>{i+1}. {e.title}</strong><p>{e.details}</p>{e.video && <a href={e.video} target="_blank" rel="noopener noreferrer">Watch exercise <ArrowUpRight size={16}/></a>}</article>)}
      {!!exercises.length && <button className="primary" disabled={!data.active} onClick={()=>save({date,done:!done})}><Check size={16}/>{done?'Undo completion':'Complete workout'}</button>}
      <details><summary>Full weekly plan</summary>{week.map((w,d)=><article key={w}><strong>{w}</strong>{data.plan.exercises.filter(e=>e.day===d).map((e,i)=><p key={i}>{e.title} · {e.details} {e.video && <a href={e.video} target="_blank" rel="noopener noreferrer">Video ↗</a>}</p>)}</article>)}</details>
    </>:<form key={date+JSON.stringify(entry)} onSubmit={e=>{
      e.preventDefault(); const f=new FormData(e.currentTarget);
      void save({date,meals:f.get('meals'),calories:Number(f.get('calories')),protein:Number(f.get('protein')),water:Number(f.get('water'))});
    }}>
      <h3>Daily totals</h3><p>Enter the full day’s totals. Saving replaces the entry for this date.</p>
      <div className="fk-grid">{metrics.map(([k,name,u])=><label key={k}>{name} ({u})
        <input required type="number" min="0" name={k} defaultValue={entry?.[k]??0}/>
        {data.plan[k]>0 && <><progress value={entry?.[k]??0} max={data.plan[k]}/>Target {data.plan[k]} {u}</>}</label>)}</div>
      <label>Meals & notes<textarea name="meals" maxLength={1200} defaultValue={entry?.meals}/></label>
      <button disabled={!data.active} className="primary">{entry?'Update':'Save'} daily totals</button>
    </form>}
  </section>;
}

function Conversation({posts,tickets,admin,save}:{posts:Post[];tickets:boolean;admin:boolean;save:Save}){
  const [selected,select]=useState('');
  const log=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight;},[selected,posts.at(-1)?.id]);
  const threads=[...new Map(posts.map(p=>[p.ticket,p])).values()].sort((a,b)=>b.date.localeCompare(a.date));
  const thread=threads.find(p=>p.ticket===selected);
  async function send(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const form=e.currentTarget;
    const values=Object.fromEntries(new FormData(form));
    if(await save({...values,ticket:selected}))form.reset();
  }
  return <section className="fk-panel">
    {tickets && <><h3>{threads.length} support {threads.length===1?'ticket':'tickets'}</h3>
      <div className="fk-actions">{!admin && <button aria-pressed={!selected} onClick={()=>select('')}>New ticket</button>}
      {threads.map(t=><button key={t.id} aria-pressed={t.ticket===selected} onClick={()=>select(t.ticket)}>{t.subject} · {t.status}</button>)}</div></>}
    <div className="fk-thread" role="log" aria-live="polite" ref={log}>
      {posts.filter(p=>!tickets||p.ticket===selected).map(p=><article className={p.author===(admin?'Team':'Member')?'mine':''} key={p.id}>
        <small>{p.author} · {new Date(p.date).toLocaleString('en-IN')} {p.status && ' · '+p.status}</small><p>{p.text}</p>
      </article>)}
    </div>
    {posts.length>=100 && <small>Showing the latest 100 updates.</small>}
    {!tickets && !posts.length && <p>Start a conversation with the coaching team.</p>}
    {(!tickets||!admin||thread) && <form key={selected} onSubmit={send}>
      {tickets && !selected && <label>Subject<input name="subject" required maxLength={100}/></label>}
      {tickets && admin && <label>Ticket status<select name="status" defaultValue={thread?.status}>{['Open','In progress','Resolved'].map(s=><option key={s}>{s}</option>)}</select></label>}
      <label>{thread?'Reply':'Message'}<textarea name="text" maxLength={2000} required placeholder="Write a message…"/></label>
      <p>Visible to you and the Fit Kaizen team. Never share passwords or payment credentials.</p>
      <button className="primary">{!tickets?'Send message':!selected?'Create ticket':!admin && thread?.status==='Resolved'?'Reopen & reply':'Send reply'}</button>
    </form>}
  </section>;
}

function Report({data}:{data:FitnessData}){
  const stats=monthlyStats(data);
  const dates=[...new Set([...data.food,...data.days].map(d=>d.date).concat(data.weights.map(w=>w.logged_on)))].sort().reverse();
  const values=stats.weights.map(w=>Number(w.weight_kg));
  const low=Math.min(...values),high=Math.max(...values);
  return <section className="fk-panel">
    <h3>{data.name} · {data.program}</h3>
    <div className="fk-grid">{[['Workouts completed',stats.sessions],['Days logged',stats.logged],['Average kcal',stats.avgCalories],['Average water (ml)',stats.avgWater],['Weight change (kg)',stats.change]].map(([name,value])=><article key={name}><small>{name}</small><h3>{value??'—'}</h3></article>)}</div>
    {values.length>1 && <figure><figcaption>Weight · {values[0]} kg to {values.at(-1)} kg</figcaption>
      <svg viewBox="0 0 320 92" role="img" aria-label="Weight by day of month" className="w-full max-w-xl">
        <polyline fill="none" stroke="#ff804c" strokeWidth="2" points={values.map((n,i)=>[Number(stats.weights[i].logged_on.slice(-2))*10,high===low?46:82-72*(n-low)/(high-low)].join(',')).join(' ')}/>
      </svg></figure>}
    {!dates.length && <p>No entries for this month.</p>}
    {dates.map(date=>{
      const f=data.food.find(row=>row.date===date),d=data.days.find(row=>row.date===date),w=data.weights.find(row=>row.logged_on===date);
      return <article key={date}><strong>{date} {w && ' · '+w.weight_kg+' kg'}</strong>{d?.done && <p>✓ {d.title}</p>}{f && <p>{f.calories} kcal · {f.protein} g protein · {f.water} ml water<br/>{f.meals}</p>}</article>;
    })}
  </section>;
}

export default function Fitness({area,member,navigate}:{area:FitnessPage;member?:string;navigate?:(tab:ActiveTab)=>void}){
  const [data,setData]=useState<FitnessData>();
  const [month,setMonth]=useState(memberToday().slice(0,7));
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [version,refresh]=useState(0);
  const cursor=useRef('');
  const conversation=area==='tickets'||area==='messages';
  const online=useLiveUpdates(data?.topic,()=>refresh(n=>n+1));
  const url='/api/fitness/'+area+'?month='+month+(member?'&member='+encodeURIComponent(member):'');
  useEffect(()=>{
    const controller=new AbortController();
    setError('');
    const after=conversation && cursor.current?'&after='+encodeURIComponent(cursor.current):'';
    memberRequest<FitnessData>(url+after,{signal:controller.signal}).then(result=>{
      if(controller.signal.aborted)return;
      cursor.current=result.cursor||'';
      setData(previous=>result.incremental && previous ?
        {...result,posts:[...previous.posts,...result.posts].slice(-100)} : result);
    }).catch(e=>{if(!controller.signal.aborted)setError(e.message);});
    return ()=>controller.abort();
  },[url,version]);
  async function save(body:object){
    setBusy(true);setNotice('');setError('');
    try{
      await memberRequest(url,{method:'POST',body:JSON.stringify(body)});
      setNotice('Saved.');refresh(n=>n+1);return true;
    }catch(e){setError((e as Error).message);return false;}
    finally{setBusy(false);}
  }
  const left=data?daysLeft(data.plan.ends,data.today):null;
  return <div className="fk-space">
    <div className="fk-actions"><h2 className="mr-auto">{titles[area]}</h2>
      {area==='reports' && <input aria-label="Report month" type="month" value={month} max={memberToday().slice(0,7)} onChange={e=>{if(e.target.value && e.target.value!==month){setMonth(e.target.value);setData(undefined);}}}/>}
      {conversation && data?<small className={online?'text-green-300':''}>{online?'● Live':'Connecting · automatic sync'}</small>:<button disabled={busy} onClick={()=>refresh(n=>n+1)}><RefreshCw size={16}/>Refresh</button>}
    </div>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {data && ['workouts','nutrition'].includes(area) && <p>{data.program} · {data.name} {data.plan.coach && ' · Coach '+data.plan.coach}</p>}
    {data&&area==='nutrition'&&data.plan.mealPlan&&<section className="fk-panel"><h3>Your meal plan</h3><p className="whitespace-pre-wrap wrap-anywhere">{data.plan.mealPlan}</p></section>}
    {data&&['membership','workouts','nutrition'].includes(area)&&data.plan.checkinInstructions&&<section className="fk-panel"><h3>Coach check-ins</h3><p className="whitespace-pre-wrap wrap-anywhere">{data.plan.checkinInstructions}</p></section>}
    {!data && !error && <ContentSkeleton label={'Loading '+titles[area]} rows={4}
      layout={conversation?'conversation':area==='membership'?'summary':area==='workouts'?'list':'cards'}/>}
    {data && <fieldset disabled={busy}>
      {area==='membership' && (member?<PlanEditor data={data} save={save}/>:<div className="fk-panel">
        <h3>{data.program} · {data.active?'Active':left!==null&&left<0?'Expired':'Inactive'}</h3>
        <p>{data.plan.coach && 'Coach · '+data.plan.coach+' · '}Started {data.starts}</p>
        <h3>{left===null?'No end date set':left<0?'Ended '+data.plan.ends:left===0?'Ends today':left+' days remaining · '+data.plan.ends}</h3>
        <p>{data.plan.note}</p><button className="primary" onClick={()=>navigate?.('messages')}>Discuss renewal with coach</button>
      </div>)}
      {(area==='nutrition'||area==='workouts') && <Journal data={data} area={area} save={save}/>}
      {(area==='messages'||area==='tickets') && <Conversation admin={!!member} tickets={area==='tickets'} posts={data.posts} save={save}/>}
      {area==='reports' && <Report data={data}/>}
    </fieldset>}
    {!!error && !member && <button onClick={()=>navigate?.('support')}>Get help</button>}
  </div>;
}

export function Renewal({navigate}:{navigate:(tab:ActiveTab)=>void}){
  const [label,set]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    memberRequest<FitnessData>('/api/fitness/membership',{signal:controller.signal}).then(data=>{
      const left=daysLeft(data.plan.ends,data.today);
      if(!controller.signal.aborted && left!==null && left<=data.plan.remind)
        set(left<0?'Your program has ended':left===0?'Your program ends today':'Your program ends in '+left+' days');
    }).catch(()=>{});
    return ()=>controller.abort();
  },[]);
  return label?<button className="mt-3 w-full rounded-xl bg-[#ff804c] p-3 text-sm font-bold text-black" onClick={()=>navigate('membership')}>{label} · Review renewal →</button>:null;
}

type Inbox={topic:string;threads:{member:string;latest:Post}[];more:boolean};
export function FitnessAdmin(){
  const [setup,setSetup]=useState<{ready:boolean;issue?:string}>();
  useEffect(()=>{void memberRequest<{ready:boolean;issue?:string}>('/api/renewals').then(setSetup).catch(()=>setSetup({ready:false,issue:'Unable to check email service'}));},[]);
  const [members,setMembers]=useState<CoachingMember[]>([]);
  const [member,choose]=useState(()=>typeof window==='undefined'?'':new URLSearchParams(location.search).get('member')||'');
  const [area,open]=useState<FitnessPage>(()=>typeof window!=='undefined' && new URLSearchParams(location.search).get('view')==='tickets'?'tickets':'membership');
  const [page,setPage]=useState(0);
  const [version,refresh]=useState(0);
  const [inbox,setInbox]=useState<Inbox>();
  const [error,setError]=useState('');
  const messages=area==='messages'||area==='tickets';
  const live=useLiveUpdates(messages?inbox?.topic:undefined,()=>refresh(n=>n+1));
  useEffect(()=>{
    const controller=new AbortController();
    const signal=controller.signal;
    setError('');
    memberRequest<{members:CoachingMember[]}>('/api/admin/members',{signal}).then(d=>{if(!signal.aborted)setMembers(d.members);}).catch(e=>{if(!signal.aborted)setError(e.message);});
    return ()=>controller.abort();
  },[]);
  useEffect(()=>{setInbox(undefined);},[page,area]);
  useEffect(()=>{
    const controller=new AbortController();
    const signal=controller.signal;
    if(messages)memberRequest<Inbox>('/api/fitness/inbox?page='+page+'&channel='+area,{signal}).then(d=>{if(!signal.aborted){setInbox(d);setError('');}}).catch(e=>{if(!signal.aborted)setError(e.message);});
    return ()=>controller.abort();
  },[version,page,area]);
  return <div className="fk-space">
    <div className="fk-actions">{fitnessPages.map(tab=><button key={tab} aria-pressed={tab===area} onClick={()=>{open(tab);setPage(0);}}>{tab==='membership'?'Edit program & renewal':titles[tab]}</button>)}</div>
    {area==='membership' && setup && <p>Renewal email · {setup.ready?'Configured · daily check at 9:47 am IST':setup.issue}</p>}
    <label>Member<select value={member} onChange={e=>choose(e.target.value)}><option value="">Choose a member</option>
      {members.map(m=><option key={m.user_id} value={m.user_id}>{m.display_name} · {m.email}</option>)}
      {member&&!members.some(m=>m.user_id===member)&&<option value={member}>Account {member.slice(0,8)}</option>}
    </select></label>
    {error && <p role="alert">{error}</p>}
    {messages && <div className="fk-panel"><div className="fk-actions"><h3>Inbox</h3>{inbox?<small>{live?'● Live':'Connecting · automatic sync'}</small>:error && <button onClick={()=>refresh(n=>n+1)}>Retry</button>}</div>
      {!inbox && !error && <ContentSkeleton label="Loading inbox"/>}
      {inbox?.threads.length===0&&<p>No conversations yet.</p>}
      {inbox?.threads.map(({member:id,latest})=><button key={id} className="w-full" aria-pressed={member===id} onClick={()=>choose(id)}>
        {members.find(m=>m.user_id===id)?.display_name || 'Account '+id.slice(0,8)} · {latest?.subject||latest?.text.slice(0,55)} · {latest?.status||latest?.author}
      </button>)}
      <div className="fk-actions">{page>0 && <button onClick={()=>setPage(page-1)}>Previous</button>}{inbox?.more && <button onClick={()=>setPage(page+1)}>Next</button>}</div>
    </div>}
    {member && <Fitness key={member+area} member={member} area={area}/>}
  </div>;
}
