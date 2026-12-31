'use client';

import {useEffect, useRef, useState} from 'react';
import {BookOpen, Download, ExternalLink, X} from 'lucide-react';
import {authedFetch} from '../lib/api';

export default function AdminGuide() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [attempt, retry] = useState(0);
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let objectUrl = '';
    async function load() {
      try {
        const response = await authedFetch('/api/admin/guide', {signal: controller.signal});
        if (!response.ok || !response.headers.get('content-type')?.startsWith('application/pdf')) {
          throw new Error('Guide unavailable');
        }
        const file = await response.blob();
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(file);
        setUrl(objectUrl);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, attempt]);

  return <>
    <button onClick={() => {dialog.current?.showModal(); setOpen(true);}} aria-haspopup="dialog">
      <BookOpen size={16}/>Admin guide
    </button>
    <dialog ref={dialog} className="workspace-tour" aria-labelledby="guide-heading"
      onClose={() => {setOpen(false); setUrl(''); setFailed(false);}}>
      <div className="flex items-center justify-between">
        <h2 id="guide-heading" className="text-xl font-semibold">Admin guide</h2>
        <button aria-label="Close guide" onClick={() => dialog.current?.close()}><X size={20}/></button>
      </div>
      <p className="mb-5 text-sm text-white/75">Illustrated walkthrough · 18 pages · PDF</p>
      {url ? <div className="grid gap-3">
        <a className="flex items-center justify-center gap-2 rounded-xl bg-orange-300 px-4 py-3 font-semibold text-black"
          href={url} target="_blank" rel="noopener noreferrer"><ExternalLink size={18}/>View PDF</a>
        <a className="flex items-center justify-center gap-2 rounded-xl border border-white/30 px-4 py-3 font-semibold text-white"
          href={url} download="FitKaizen-Illustrated-Admin-Guide.pdf"><Download size={18}/>Download PDF</a>
      </div> : failed ? <div role="alert">Couldn’t open the guide. Check your connection and admin sign-in.
        <button onClick={() => {setFailed(false); retry(n => n+1);}}>Try again</button>
      </div> : <div role="status" aria-label="Preparing PDF" className="h-24 animate-pulse rounded-xl bg-white/10"/>}
    </dialog>
  </>;
}
