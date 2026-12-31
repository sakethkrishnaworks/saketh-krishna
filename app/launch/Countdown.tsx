'use client';
import {useEffect,useState} from 'react';
import {clockParts} from '../../src/lib/launch';
import s from './launch.module.css';

export default function Countdown({remaining}:{remaining:number}) {
  const [left,setLeft]=useState(remaining);
  useEffect(()=>{
    // Google sign-in returns to the root with a Supabase session fragment.
    if (location.hash.includes('access_token=')) {
      location.replace('/admin'+location.hash);
      return;
    }
    const end=performance.now()+remaining;
    const tick=()=>{
      const ms=end-performance.now();
      if(ms<=0) location.reload();
      else setLeft(ms);
    };
    const timer=setInterval(tick,250);
    const resume=()=>{if(!document.hidden)location.reload();};
    document.addEventListener('visibilitychange',resume);
    return ()=>{
      clearInterval(timer);
      document.removeEventListener('visibilitychange',resume);
    };
  },[remaining]);
  return <main className={s.launch}>
    <div className={s.brand}><img src="/brand/logo-128.png" alt="" width="54" height="54"/>Fit Kaizen</div>
    <section>
      <p className={s.eyebrow}>31 December 2026 · 6 PM IST</p>
      <h1>We open in</h1>
      <div className={s.clock} role="timer" aria-label="Time until launch">
        {clockParts(left).map((value,i)=><div key={i}>
          <strong>{value}</strong><span>{['Hours','Minutes','Seconds'][i]}</span>
        </div>)}
      </div>
      <p className={s.note}>This page will open automatically at 6 PM IST.</p>
    </section>
    <footer>Online coaching <span>✦</span> Cookbooks</footer>
  </main>;
}
