'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, X, ZoomIn, ZoomOut } from 'lucide-react';

// Only explicitly approved sample pages belong here. Never pass the library PDF to this viewer.
const samples: Record<string, { label:string; src:string; alt:string }[]> = {
  'book-1798187232003': [
    { label: 'Contents', src: '/cookbook-samples/sauces-5.webp', alt: 'Contents, page 5. The first 20 sauces include Greek Yogurt Ranch, Spicy Chipotle Protein Sauce, High Protein Peri Peri Sauce and Protein Pesto Sauce.' },
    { label: 'Sample recipe', src: '/cookbook-samples/sauces-7.webp', alt: 'Greek Yogurt Ranch, page 7. Ingredients, preparation, nutrition and serving suggestions for the sauce.' },
  ],
};

export default function CookbookPreview({id,title,action,onAction}:{
  id:string; title:string; action?:string; onAction?:()=>void;
}) {
  const pages = samples[id];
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

  if (!Array.isArray(pages) || !pages.length) return null;
  function select(page:number) {
    setIndex((page+pages.length)%pages.length);
    setZoom(false);
    setFailed(false);
    frame.current?.scrollTo(0,0);
  }
  const current = pages[index];
  return <>
    <button className="sample-trigger" aria-haspopup="dialog" aria-label={`Preview ${pages.length} pages of ${title}`}
      onClick={()=>{select(0);setOpen(true);}}>
      <BookOpen size={18} aria-hidden/> Preview {pages.length} pages
    </button>
    {open && createPortal(
      <dialog ref={dialog} className="sample-reader" aria-labelledby={heading}
        onCancel={()=>setOpen(false)}
        onClick={e=>{if(e.target===e.currentTarget)setOpen(false);}}
        onKeyDown={e=>{
          if(zoom) return;
          if(e.key==='ArrowRight') select(index+1);
          if(e.key==='ArrowLeft') select(index-1);
        }}>
        <div className="sample-layout">
          <header>
            <div><p>Free preview</p><h2 id={heading}>{title}</h2></div>
            <button aria-label="Close preview" onClick={()=>setOpen(false)}><X/></button>
          </header>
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
              <img key={current.src} src={current.src} alt={current.alt} width={1361} height={1760} onError={()=>setFailed(true)}/>}
          </div>
          <footer>
            <span aria-live="polite">{index+1} of {pages.length}</span>
            {onAction && <button onClick={()=>{dialog.current?.close();setOpen(false);onAction();}}>{action}</button>}
          </footer>
        </div>
      </dialog>,document.body)}
  </>;
}
