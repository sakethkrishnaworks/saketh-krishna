'use client';

import { useEffect, useRef, useState } from 'react';
import { X, ArrowLeft, ArrowRight, ArrowUpRight, MessageSquareQuote } from 'lucide-react';
import { publishedFeedback } from '../lib/clientStories';
import { useSiteContent } from './SiteContentProvider';
import SmartImage from './SmartImage';

function useFeedback(){
  const {content,loading}=useSiteContent();
  const feedback=publishedFeedback(content.clientStories,content.testimonials);
  const total=String(content.home.clientsCoached ?? '').trim();
  const minimum = feedback.coachedMinimum;
  const coached = /^[1-9]\d{0,8}\+?$/.test(total) && parseInt(total,10) >= minimum
    ? total : minimum ? minimum+'+' : '';
  return {...feedback, loading, coached};
}

function Count({value}:{value:string}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display,setDisplay] = useState(value);
  useEffect(()=>{
    const node = ref.current;
    setDisplay(value);
    if (!node || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const observer = new IntersectionObserver(([entry])=>{
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const target = parseInt(value,10);
      const tick = (now:number)=>{
        const t = Math.max(0, Math.min(1,(now-start)/1200));
        setDisplay(t===1 ? value : String(Math.floor(target*t*(2-t))) + (value.endsWith('+')?'+':''));
        if (t<1) frame=requestAnimationFrame(tick);
      };
      frame=requestAnimationFrame(tick);
    },{threshold:0.5});
    observer.observe(node);
    return ()=>{observer.disconnect();cancelAnimationFrame(frame);};
  },[value]);
  return <dd><span className="sr-only">{value}</span><span aria-hidden ref={ref}>{display}</span></dd>;
}

function Stats({coached,count}:{coached:string;count:number}) {
  return <dl className="client-counts">
    {coached && <div><dt>Clients coached</dt><Count value={coached}/></div>}
    <div><dt>{count===1?'Testimonial':'Testimonials'}</dt><Count value={String(count)}/></div>
  </dl>;
}

let dismissed = false;
function Welcome({coached,count,open}:{coached:string;count:number;open:()=>void}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog = ref.current;
    if (!dialog || dismissed) return;
    const timer = window.setTimeout(() => {
      if (!dismissed && dialog.isConnected && !document.querySelector('dialog[open]')) dialog.showModal();
    }, 5000);
    return () => {
      window.clearTimeout(timer);
      dialog.close();
    };
  },[]);
  function close() {
    dismissed = true;
    ref.current?.close();
  }
  return <dialog className="client-welcome" ref={ref} aria-labelledby="welcome-title"
    onCancel={close} onClick={event=>{if(event.target===event.currentTarget) close();}}>
    <div>
      <button className="welcome-close" aria-label="Close welcome" onClick={close}><X/></button>
      <p className="coaching-eyebrow">FitKaizen</p>
      <h2 id="welcome-title">Meet our <span>clients.</span></h2>
      <Stats coached={coached} count={count}/>
      <button className="coaching-button" onClick={()=>{close();open();}}>Read testimonials <ArrowRight size={18}/></button>
      <button className="welcome-skip" onClick={close}>Continue to homepage</button>
    </div>
  </dialog>;
}

export function TestimonialLink({open}:{open:()=>void}){
  const {entries,loading,coached}=useFeedback();
  if(loading || !entries.length)return null;
  return <>
    <Welcome coached={coached} count={entries.length} open={open}/>
    <button className="story-invite" onClick={open}>
    <MessageSquareQuote size={22} aria-hidden/>
    <span>Read <strong>{entries.length}</strong> client {entries.length===1?'testimonial':'testimonials'}</span>
    <ArrowUpRight size={22} aria-hidden/>
  </button></>;
}

export function HomeTestimonials({open}:{open:()=>void}){
  const {entries,coached,loading}=useFeedback();
  const [position,setPosition]=useState(0);
  if(loading || !entries.length)return null;
  const index=position%entries.length;
  const current=entries[index];
  return <section className="story-band" aria-label="Client testimonials">
    <div className="story-wrap">
      <div className="story-summary">
        <p className="coaching-eyebrow">Client testimonials</p>
        <h2>In their <span>own words.</span></h2>
        <Stats coached={coached} count={entries.length}/>
        <button className="coaching-button" onClick={open}>Read {entries.length>1?'all '+entries.length+' testimonials':'the testimonial'} <ArrowRight size={18} aria-hidden/></button>
      </div>
      <div className="story-card">
        <figure aria-live="polite" aria-atomic="true">
          {current.images.length>0 && <div className="story-images">
            {current.images.map((src,i)=><SmartImage key={src+i} src={src} alt={current.name+' progress photo '+(i+1)}/>)}
          </div>}
          <figcaption>
            <blockquote>“{current.quote}”</blockquote>
            <strong>{current.name}</strong>
          </figcaption>
        </figure>
        {entries.length>1 && <div className="story-controls">
          <span>{index+1} of {entries.length}</span>
          <button aria-label="Previous testimonial" onClick={()=>setPosition((index+entries.length-1)%entries.length)}><ArrowLeft size={19}/></button>
          <button aria-label="Next testimonial" onClick={()=>setPosition((index+1)%entries.length)}><ArrowRight size={19}/></button>
        </div>}
      </div>
    </div>
  </section>;
}
