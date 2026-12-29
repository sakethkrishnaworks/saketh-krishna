'use client';

import { ContentSkeleton } from './Skeleton';
import SmartImage from './SmartImage';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, X, ZoomIn, ZoomOut } from 'lucide-react';

import type { Cookbook } from '../types';
import type { SamplePage } from '../lib/cookbookSamples';

// Legacy samples for listings that predate linked PDFs.
const samples: Record<string, SamplePage[]> = {
  'book-1798187232003': [
    { label: 'Contents', src: '/cookbook-samples/sauces-5.webp', alt: 'Contents, page 5. The first 20 sauces include Greek Yogurt Ranch, Spicy Chipotle Protein Sauce, High Protein Peri Peri Sauce and Protein Pesto Sauce.' },
    { label: 'Sample recipe', src: '/cookbook-samples/sauces-7.webp', alt: 'Greek Yogurt Ranch, page 7. Ingredients, preparation, nutrition and serving suggestions for the sauce.' },
  ],
};

export default function CookbookPreview({book,action,onAction}:{
  book:Cookbook; action?:string; onAction?:()=>void;
}) {
  const {id,title}=book;
  const [generated,setGenerated]=useState<SamplePage[] | null>(null);
  const pages=generated ?? (!book.pdfUrl && Object.hasOwn(samples,id) ? samples[id] : []);
  const loading=!!book.pdfUrl && generated===null;
  const overview=!loading && pages.length===0;
  const [open,setOpen] = useState(false);
  const [index,setIndex] = useState(0);
  const [zoom,setZoom] = useState(false);
  const [failed,setFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const start = useRef<{x:number;y:number}|null>(null);
  const heading = useId();

  useEffect(()=>{
    const node=dialog.current;
    if (!open || !node) return;
    node.showModal();
    return ()=>node.close();
  },[open]);

  useEffect(()=>{
    if(!open || !loading) return;
    const controller=new AbortController();
    fetch('/api/cookbook-preview?cookbookId='+encodeURIComponent(id),{signal:controller.signal})
      .then(async response=>{
        if(!response.ok) throw new Error('Unavailable');
        const {pages}=await response.json();
        if(!controller.signal.aborted) setGenerated(pages);
      })
      .catch(()=>{if(!controller.signal.aborted)setGenerated([]);});
    return ()=>controller.abort();
  },[open,loading,id]);
  function select(page:number) {
    setIndex(pages.length ? (page+pages.length)%pages.length : 0);
    setZoom(false);
    setFailed(false);
    frame.current?.scrollTo(0,0);
  }
  const current = pages[index];
  const label=pages.length ? 'Preview '+pages.length+' '+(pages.length===1?'page':'pages') : book.pdfUrl ? 'Preview cookbook' : 'Book overview';
  return <>
    <button className="sample-trigger" aria-haspopup="dialog" aria-label={label+" · "+title}
      onClick={()=>{select(0);setOpen(true);}}>
      <BookOpen size={18} aria-hidden/> {label}
    </button>
    {open && createPortal(
      <dialog ref={dialog} className="sample-reader" aria-labelledby={heading}
        onCancel={()=>setOpen(false)}
        onClick={e=>{if(e.target===e.currentTarget)setOpen(false);}}
        onKeyDown={e=>{
          if(zoom || !current) return;
          if(e.key==='ArrowRight') select(index+1);
          if(e.key==='ArrowLeft') select(index-1);
        }}>
        <div className="sample-layout">
          <header>
            <div><p>Free preview</p><h2 id={heading}>{title}</h2></div>
            <button aria-label="Close preview" onClick={()=>setOpen(false)}><X/></button>
          </header>
          {loading ? <div className="sample-overview"><ContentSkeleton label="Preparing your free sample" layout="document"/></div> :
          overview ? <div className="sample-overview">
            <h3>Inside the book</h3>
            <p>{book.description}</p>
            <ul>{book.features.map(item=><li key={item}>{item}</li>)}</ul>
            {book.macros && <p>{book.macros}</p>}
            {book.pdfUrl && <div role="status">Sample pages are unavailable.
              <button onClick={()=>setGenerated(null)}>Try again</button></div>}
          </div> : <>
          <div className="sample-tools">
            {pages.map((page,i)=><button key={page.src} aria-pressed={i===index} onClick={()=>select(i)}>{page.label}</button>)}
            <button disabled={failed} aria-label={zoom?'Fit page':'Zoom in'} onClick={()=>{setZoom(!zoom);frame.current?.scrollTo(0,0);}}>
              {zoom?<ZoomOut size={20}/>:<ZoomIn size={20}/>}
            </button>
          </div>
          <div ref={frame} className="sample-page" data-zoom={zoom}
            onTouchStart={e=>{const t=e.touches[0]; start.current=e.touches.length===1?{x:t.clientX,y:t.clientY}:null;}}
            onTouchEnd={e=>{
              if(zoom || !start.current) return;
              const dx=e.changedTouches[0].clientX-start.current.x;
              const dy=e.changedTouches[0].clientY-start.current.y;
              start.current=null;
              if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*2) select(index+(dx<0?1:-1));
            }}>
            {failed ? <button onClick={()=>setFailed(false)}>Page unavailable · Retry</button> :
              <SmartImage eager key={current.src} src={current.src} alt={current.alt} width={1361} height={1760} onError={()=>setFailed(true)}/>}
          </div>
          </>}
          <footer>
            <span aria-live="polite">{current ? (index+1)+' of '+pages.length : 'Overview'}</span>
            {onAction && <button onClick={()=>{dialog.current?.close();setOpen(false);onAction();}}>{action}</button>}
          </footer>
        </div>
      </dialog>,document.body)}
  </>;
}
