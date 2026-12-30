import {useEffect,useState} from 'react';
import {memberRequest} from '../lib/memberApi';
import {daysLeft,type FitnessData} from '../lib/fitness';
import type {MemberDashboardData} from '../lib/memberProgress';
import s from './CoachingJourney.module.css';

export function Metrics({items}:{items:[string,string|number][]}){
  return <div className={s.metrics}>{items.map(([name,value])=><div key={name}><small>{name}</small><strong>{value}</strong></div>)}</div>;
}
const palette=['#ff985f','#70d4bd','#a397ff','#e3cb70','#84bffa','#ed94b4'];
export function Donut({title,items}:{title:string;items:[string,number][]}){
  const total=items.reduce((sum,item)=>sum+item[1],0);
  let cursor=0;
  const slices=items.map(([,count],i)=>{
    const from=cursor;
    cursor+=total?count/total*100:0;
    return palette[i]+' '+from+'% '+cursor+'%';
  });
  return <div><h3>{title}</h3><div className={s.chart}>
    <div className={s.ring} style={{background:total?'conic-gradient('+slices.join(',')+')':'#353535'}} aria-hidden><b>{total}</b></div>
    <div className={s.legend}>{items.map(([label,count],i)=><div key={label} className={s.row}>
      <span><i style={{background:palette[i]}}/>{label}</span><b>{count}{total?' · '+Math.round(count/total*100)+'%':''}</b>
    </div>)}</div>
  </div></div>;
}
export function Bars({title,items}:{title:string;items:[string,number,number][]}){
  return <div><h3>{title}</h3><div className="mt-4">{items.map(([name,value,total])=><div key={name}>
    <div className={s.row}><span>{name}</span><b>{value} / {total}</b></div>
    <div className={s.track}><i style={{width:(total?Math.min(100,value/total*100):0)+'%'}}/></div>
  </div>)}</div></div>;
}

export function ClientCharts({data,admin=false}:{data:MemberDashboardData;admin?:boolean}){
  const [report,set]=useState<FitnessData>();
  const [failed,fail]=useState(false);
  const id=data.member?.user_id;
  useEffect(()=>{
    if(!id)return;
    const c=new AbortController();
    set(undefined);fail(false);
    memberRequest<FitnessData>('/api/fitness/reports'+(admin?'?member='+encodeURIComponent(id):''),{signal:c.signal})
      .then(r=>{if(!c.signal.aborted)set(r);}).catch(()=>{if(!c.signal.aborted)fail(true);});
    return ()=>c.abort();
  },[id,admin,data.today]);
  if(!data.member)return null;
  const month=data.today.slice(0,7);
  const moods=data.checkins.filter(c=>c.checkin_on.startsWith(month));
  const weights=data.weights.filter(w=>w.logged_on.startsWith(month));
  const count=(m:string)=>moods.filter(c=>c.mood===m).length;
  const plan=report?.plan;
  const left=plan?.ends?daysLeft(plan.ends,data.today):null;
  const days=Number(data.today.slice(-2));
  return <section className={s.wrap}><div className={s.card}>
    <div className={s.row}><div><p className={s.over}>Programme · {month}</p><h2>{data.member.program_title}</h2></div>
      <span className={s.tag}>{left!==null&&left<0?'Ended':data.member.status==='paused'?'Paused':data.member.starts_on>data.today?'Scheduled':'Active'}</span></div>
    <p>{plan?.coach||'Fit Kaizen'} · Started {data.member.starts_on}{plan?.ends&&' · Ends '+plan.ends}{left!==null&&left>=0&&' · '+left+' days left'}</p>
    {failed&&<p role="alert">Unable to load training and nutrition data.</p>}
    <Metrics items={[[ 'Workout days',report?report.days.filter(d=>d.done).length:'—'],['Food logs',report?.food.length??'—'],['Weight logs',weights.length],['Check-ins',moods.length]]}/>
    <div className={s.grid}>
      <Donut title="How check-ins felt" items={[['Motivated',count('motivated')],['Steady',count('steady')],['Unmotivated',count('unmotivated')]]}/>
      <Bars title="Days logged this month" items={[[ 'Check-ins',moods.length,days],['Weight',weights.length,days],...(report?[[ 'Nutrition',report.food.length,days] as [string,number,number]]:[])]}/>
    </div>
    {plan&&<><h3>Daily targets</h3><Metrics items={[[ 'Energy',plan.calories?plan.calories+' kcal':'Unset'],['Protein',plan.protein?plan.protein+' g':'Unset'],['Water',plan.water?plan.water+' ml':'Unset'],['Exercises per week',plan.exercises.length]]}/>
    {plan.checkinInstructions&&<p className={s.notice}>Check-ins · {plan.checkinInstructions}</p>}
    {plan.note&&<p className={s.notice}>{plan.note}</p>}</>}
    {!admin&&<div className={s.actions}>{['workouts','nutrition','reports','membership','messages'].map(tab=><a key={tab} className={s.link+' capitalize'} href={'/account/'+tab}>{tab}</a>)}</div>}
  </div></section>;
}

export function CallAnalytics({bookings}:{bookings:import('../types').TrainingBooking[]}){
  const [filter,setFilter]=useState('all');
  const selected=bookings.filter(b=>filter==='all'||b.coachId===filter);
  const count=(status:string)=>selected.filter(b=>b.status===status).length;
  const attended=count('attended'), missed=count('no_show');
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
  const week=Array.from({length:7},(_,i)=>new Date(Date.parse(today)-(6-i)*86400000).toISOString().slice(0,10));
  const trend=week.map(d=>selected.filter(b=>b.date===d&&b.status==='attended').length);
  const peak=Math.max(1,...trend);
  return <section className={s.wrap}>
    <div className={s.card}>
      <div className={s.row}><div><p className={s.over}>Consultations</p><h2>Attendance and outcomes</h2></div>
        <div className={s.actions}>{['all','saketh','akash'].map(c=><button className={s.btn+' capitalize'} key={c} aria-pressed={filter===c} onClick={()=>setFilter(c)}>{c}</button>)}</div></div>
      <div className={s.grid}>
        <Donut title="Booking status" items={[[ 'Confirmed',count('confirmed')],['Attended',attended],['Missed',missed],['Cancelled',count('cancelled')],['Payment pending',count('pending_payment')]]}/>
        <div><h3>Completed calls · last 7 days</h3>
          <div className={s.columns}>{week.map((day,i)=><div key={day} title={day+' · '+trend[i]}>
            <b>{trend[i]}</b><i style={{height:Math.max(2,trend[i]/peak*86)+'px'}}/><small>{day.slice(-2)}</small>
          </div>)}</div>
        </div>
      </div>
      <small>Attendance {attended+missed?Math.round(attended/(attended+missed)*100)+'%':'—'} · Based on attended and missed calls only. Chart dates use IST.</small>
    </div>
  </section>;
}
