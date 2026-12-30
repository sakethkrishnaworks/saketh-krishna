'use client';
import {PlanOffer} from './PlanOffer';
import {useEffect,useState} from 'react';
import {ArrowRight,RefreshCw,LockKeyhole} from 'lucide-react';
import {memberRequest} from '../lib/memberApi';
import {journeyTotals,labels,money,phase,type Journey,type JourneyData,type Choice} from '../lib/coachingJourney';
import {Bars,Donut,Metrics} from './CoachingCharts';
import {Skeleton} from './Skeleton';
import type {RazorpayPaymentSuccess} from '../razorpay';
import s from './CoachingJourney.module.css';

type Props={admin?:boolean;onPaid?:(id:string,diet:boolean)=>void;onSetup?:(row:Journey)=>void};
const primary=s.btn+' '+s.primary;
const post=<T,>(url:string,body:unknown)=>memberRequest<T>(url,{method:'POST',body:JSON.stringify(body)});
const coachName=(row:Journey)=>row.coach==='saketh'?'Saketh':'Akash';
const date=(value:string)=>new Date(value.length===10?value+'T00:00:00Z':value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});

function Summary({rows,today}:{rows:Journey[];today:string}){
  const totals=journeyTotals(rows,today);
  const n=rows.length;
  const counts=(...keys:string[])=>rows.filter(r=>keys.includes(phase(r,today))).length;
  return <div className={s.card}>
    <Metrics items={[[ 'Attended calls',n],['Awaiting payment',totals.awaiting],['Active programmes',totals.active],['Plan payments',money(totals.net)],['Credit applied',money(totals.credits)]]}/>
    <div className={s.grid}>
      <Donut title="Current stage" items={[[ 'Review',counts('review')],['Payment',counts('offer')],['Intake',counts('intake')],['Setup',counts('setup','build','scheduled')],['Active',counts('active')],['Paused / ended',counts('paused','expired')]]}/>
      <Bars title="Milestones per attended call" items={[[ 'Recommendation sent',rows.filter(r=>r.offer).length,n],['Plan paid',totals.paid,n],['Dashboard activated',rows.filter(r=>r.member).length,n],['Programme assigned',rows.filter(r=>r.assigned).length,n]]}/>
    </div>
    <small>Current page and filters only. Payments include verified recommendations after credit. Separate shop purchases remain in sales reports.</small>
  </div>;
}

function Recommend({row,choices,refresh}:{row:Journey;choices:Choice[];refresh:()=>void}){
  const [selected,choose]=useState('');
  const [message,setMessage]=useState('');
  const [apply,toggle]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,fail]=useState('');
  const options=choices.filter(p=>p.coach===row.coach);
  if(!options.length)return <p role="status">No priced plans available. <a className="underline" href="/admin/dietPlans">Manage coaching plans</a> or <button type="button" className="underline" onClick={refresh}>refresh</button>.</p>;
  const plan=options.find(p=>p.id===selected);
  const applied=apply?row.credit:0;
  return <form className={s.wrap} onSubmit={async e=>{
    e.preventDefault();if(!plan||busy)return;
    setBusy(true);fail('');
    try{
      const result=await post<{email:boolean}>('/api/coaching',{action:'recommend',id:row.id,plan:selected,message,credit:apply,applied,price:plan.price,season:plan.season?.label});
      if(!result.email)fail('Published in the dashboard. Email delivery could not be confirmed.');
      else refresh();
    }catch(err){fail((err as Error).message);setBusy(false);}
  }}>
    <label>Recommended plan<select required value={selected} onChange={e=>choose(e.target.value)}>
      <option value="">Choose a plan for {row.client} ({options.length} available)</option>
      {options.map(p=><option key={p.id} value={p.id}>{p.title} · {money(p.price)}</option>)}
    </select></label>
    {plan&&<>
      <PlanOffer season={plan.season}/>
      <p>{plan.duration} · {plan.description}</p>
      <label>Note for the client<textarea maxLength={600} placeholder="Explain why this plan fits their routine and what happens next." value={message} onChange={e=>setMessage(e.target.value)}/></label>
      {row.credit>0&&<label className={s.check}><input type="checkbox" checked={apply} onChange={e=>toggle(e.target.checked)}/> Apply {money(row.credit)} consultation credit. I’ve checked it hasn’t already been used.</label>}
      <p>Due now <strong>{money(plan.price-applied)}</strong> · Check the plan and credit before sending. This quote is fixed once published.</p>
      <button className={primary} disabled={busy||plan.price-applied<1}>Send recommendation <ArrowRight size={16}/></button>
    </>}
    {error&&<p role="alert">{error} <button type="button" className="underline" onClick={refresh}>Refresh</button></p>}
  </form>;
}

function Pay({row,onPaid,refresh}:{row:Journey;onPaid?:Props['onPaid'];refresh:()=>void}){
  const [busy,setBusy]=useState(false);
  const [error,fail]=useState('');
  const [pending,remember]=useState<RazorpayPaymentSuccess>();
  async function verify(response:RazorpayPaymentSuccess){
    remember(response);fail('');setBusy(true);
    try{
      const result=await post<{verified:boolean;recorded:boolean;order_id:string;items:{id:string}[]}>('/api/verify-payment',response);
      if(!result.verified||!result.recorded)throw Error();
      refresh();
      onPaid?.(result.order_id,row.coach==='saketh');
    }catch{fail('Confirmation pending. Retry verification without paying again. Payment ID '+response.razorpay_payment_id);}
    finally{setBusy(false);}
  }
  async function checkout(){
    if(!row.offer||busy)return;
    if(pending)return verify(pending);
    fail('');setBusy(true);
    try{
      if(!window.Razorpay)throw Error('Razorpay did not load. Refresh and retry.');
      const order=await post<{key:string;order_id:string;amount:number;currency:string}>('/api/coaching',{id:row.id,action:'checkout',sent:row.offer.sent});
      if(order.amount!==Math.round((row.offer.price-row.offer.credit)*100))throw Error('Refresh to review the updated price.');
      new window.Razorpay({...order,name:'Fit Kaizen',description:row.offer.title,theme:{color:'#ff985f'},
        handler:verify,modal:{ondismiss:()=>setBusy(false)}}).open();
    }catch(err){setBusy(false);fail((err as Error).message);}
  }
  return <div><button className={primary} disabled={busy} onClick={checkout}><LockKeyhole size={16}/>{busy?'Please wait…':pending?'Verify payment':'Pay '+money(row.offer!.price-row.offer!.credit)}</button>
    {error&&<p role="alert">{error}</p>}</div>;
}

function JourneyRow({row,today,choices,refresh,admin,onSetup,onPaid}:Props&{row:Journey;today:string;choices:Choice[];refresh:()=>void}){
  const stage=phase(row,today),diet=row.coach==='saketh',offer=row.offer;
  const next={
    review:admin?'Review the call and recommend a plan.':'Your coach will send a recommendation here. No payment is due yet.',
    offer:admin?'Waiting for the client to pay.':'Review the plan and the exact amount due before paying.',
    intake:admin?'Waiting for the private diet questionnaire.':'Complete the diet questionnaire so Saketh can prepare your plan.',
    setup:admin?diet?'Review the submitted questionnaire, then activate the programme.':'Review Akash’s consultation application and activate the programme.':'Your coach is reviewing your details and setting up your programme.',
    build:admin?'Assign the programme, targets and end date in Coaching desk.':'Your coach is preparing your personalised schedule.',
    scheduled:'Programme starts '+row.start+'.',active:admin?'Review recent check-ins and follow up with the client.':diet?'Follow your nutrition targets and log meals each day.':'Follow your weekly schedule and mark workouts complete.',
    paused:'Programme paused. Contact the coaching team about resuming.',expired:'Programme ended. Discuss renewal with the coaching team.'
  }[stage];
  const steps:[string,boolean][]=[['Call',true],['Plan',!!offer],['Payment',!!row.paid]];
  if(diet)steps.push(['Intake',!!row.submitted]);
  steps.push(['Access',!!row.member],['Programme',!!row.assigned]);
  return <details className={s.card} open={!admin}>
    <summary className={s.row}><div><p className={s.over}>{coachName(row)} · {date(row.date)}</p>
      <h3>{admin?row.client:offer?.title||row.program||row.interest}</h3>
      {admin&&<small>{offer?.title||row.program||row.interest}</small>}</div><span className={s.tag}>{labels[stage]}</span></summary>
    <div className={s.detail}>
      <p>Discussed · {row.interest}</p>
      <ol aria-label="Programme milestones"  className={s.flow}>{steps.map(([label,done])=><li key={label} data-done={done}>{done?'✓ ':'○ '}{label}</li>)}</ol>
      <div className={s.notice} role="status">{next}</div>
      {offer&&<>
        <PlanOffer season={offer.season}/>
        <div><h3>{offer.title}</h3><p>{offer.duration&&!offer.title.includes(offer.duration)?offer.duration+' · ':''}{offer.description}</p>{offer.message&&<p className="mt-3 whitespace-pre-wrap">{offer.message}</p>}</div>
        <p>Includes your choice of one free cookbook in My Library after payment.</p>
        <Metrics items={[[ 'Plan fee',money(offer.price)],['Credit applied',money(offer.credit)],[row.paid?'Paid':'Amount due',money(offer.price-offer.credit)]]}/>
        <small>Recommended {date(offer.sent)}{row.paid&&' · Paid '+date(row.paid)}{row.order&&' · '+row.order}</small>
      </>}
      {row.member&&<p>{row.program} · {row.start} to {row.end||'end date pending'}</p>}
      {admin&&stage==='review'&&<Recommend row={row} choices={choices} refresh={refresh}/>}
      {!admin&&stage==='offer'&&<Pay row={row} refresh={refresh} onPaid={onPaid}/>}
      <div className={s.actions}>
        {admin?<>
          {row.submitted&&<a className={s.link} href="/admin/dietPlans">Review intake</a>}
          {stage==='setup'&&<button className={primary} onClick={()=>onSetup?.(row)}>Set up membership</button>}
          {row.member&&<a className={s.link} href={'/admin/fitness?member='+encodeURIComponent(row.member)}>Manage programme</a>}
        </>:<>
          {stage==='intake'&&<button className={primary} onClick={()=>onPaid?.(row.order!,true)}>Open questionnaire</button>}
          {row.member&&<a className={s.link} href={diet?'/account/nutrition':'/account/workouts'}>{diet?'Nutrition':'Workouts'}</a>}
          <a className={s.link} href="/account/messages">Message coach</a>
          {row.paid&&<a className={s.link} href="/account/library">Free cookbook · My Library</a>}
          {row.paid&&<a className={s.link} href="/account/billing">Payment history</a>}
        </>}
      </div>
      <small>Booking · {row.id}</small>
    </div>
  </details>;
}

export default function CoachingJourney(props:Props){
  const {admin=false}=props;
  const [data,setData]=useState<JourneyData>();
  const [error,fail]=useState('');
  const [version,bump]=useState(0);
  const [coach,filter]=useState('all');
  const [offset,page]=useState(0);
  const [search,find]=useState('');
  const refresh=()=>bump(n=>n+1);
  useEffect(()=>{
    const c=new AbortController();
    memberRequest<JourneyData>('/api/coaching'+(admin?'?admin=1&offset='+offset:''),{signal:c.signal})
      .then(d=>{if(!c.signal.aborted){setData(d);fail('');}}).catch(e=>{if(!c.signal.aborted)fail(e.message);});
    return ()=>c.abort();
  },[admin,offset,version]);
  useEffect(()=>{
    const focus=()=>{if(document.visibilityState==='visible')refresh();};
    window.addEventListener('focus',focus);
    return ()=>window.removeEventListener('focus',focus);
  },[]);
  if(!admin&&data&&!data.rows.length&&!error)return null;
  const rows=data?.rows.filter(r=>(coach==='all'||coach===r.coach)&&[r.id,r.client,r.offer?.title,r.order,labels[phase(r,data.today)]].join(' ').toLowerCase().includes(search.trim().toLowerCase()))||[];
  return <section className={s.wrap}>
    <div className={s.row}><div><p className={s.over}>{admin?'Coaching management':'After your consultation'}</p>
      <h2>{admin?'Client follow-up':'Your coaching journey'}</h2></div>
      <button type="button" className={s.btn} onClick={refresh}><RefreshCw size={15}/> Refresh</button></div>
    {error&&<p role="alert">{error}</p>}
    {!data&&!error&&<Skeleton className="h-44"/>}
    {admin&&data&&<>
      <div className={s.actions}>{['all','saketh','akash'].map(name=><button key={name} className={s.btn+' capitalize'} aria-pressed={coach===name} onClick={()=>filter(name)}>{name}</button>)}</div>
      <input aria-label="Search follow-ups on this page" placeholder="Search this page by name, order, plan or stage" value={search} onChange={e=>find(e.target.value)}/>
      <Summary rows={rows} today={data.today}/>
      {!rows.length&&<p>No matching attended calls on this page.</p>}
    </>}
    {data&&rows.map(row=><JourneyRow key={row.id} row={row} today={data.today} choices={data.choices} refresh={refresh} {...props}/>)}
    {admin&&data&&<div className={s.row}><small>Page {offset/20+1} · 20 calls per page</small><div className={s.actions}>
      {offset>0&&<button className={s.btn} onClick={()=>{setData(undefined);page(offset-20);}}>Previous</button>}
      {data.more&&<button className={s.btn} onClick={()=>{setData(undefined);page(offset+20);}}>Next</button>}
    </div></div>}
  </section>;
}
