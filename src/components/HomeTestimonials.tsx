'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, MessageSquareQuote } from 'lucide-react';
import { publishedFeedback } from '../lib/clientStories';
import { useSiteContent } from './SiteContentProvider';
import SmartImage from './SmartImage';

function useFeedback(){
  const {content,loading}=useSiteContent();
  const feedback=publishedFeedback(content.clientStories,content.testimonials);
  const total=String(content.home.clientsCoached ?? '').trim();
  return {...feedback, loading, total:/^[1-9]\d{0,8}\+?$/.test(total)?total:''};
}

export function TestimonialLink({open}:{open:()=>void}){
  const {entries,loading}=useFeedback();
  if(loading || !entries.length)return null;
  return <button className="story-invite" onClick={open}>
    <MessageSquareQuote size={22} aria-hidden/>
    <span>Read <strong>{entries.length}</strong> client {entries.length===1?'testimonial':'testimonials'}</span>
    <ArrowUpRight size={22} aria-hidden/>
  </button>;
}

export function HomeTestimonials({open}:{open:()=>void}){
  const {entries,people,photos,total,loading}=useFeedback();
  const [position,setPosition]=useState(0);
  if(loading || !entries.length)return null;
  const index=position%entries.length;
  const current=entries[index];
  return <section className="story-band" aria-label="Client testimonials">
    <div className="story-wrap">
      <div className="story-summary">
        <p className="coaching-eyebrow">Client testimonials</p>
        <h2>In their <span>own words.</span></h2>
        <dl>
          {(total || people>0) && <div><dt>{total?'Clients coached':people===1?'Client featured':'Clients featured'}</dt><dd>{total||people}</dd></div>}
          {photos>0 && <div><dt>{photos===1?'Progress photo':'Progress photos'}</dt><dd>{photos}</dd></div>}
        </dl>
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
