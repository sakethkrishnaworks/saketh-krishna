'use client';
import SmartImage from './SmartImage';
import {LoadingLabel, Skeleton} from './Skeleton';
import { useEffect, useRef, useState } from 'react';
import { LockKeyhole, Trash2 } from 'lucide-react';
import { authedFetch } from '../lib/api';
import { ProgressPhoto, WeightEntry } from '../lib/memberProgress';

export function WeightTrend({ entries }: { entries: WeightEntry[] }) {
  if (entries.length < 2) return <div className="member-empty">Log at least two days to see your weight trend. Daily changes are normal; focus on the longer view.</div>;
  const low = Math.min(...entries.map(entry => entry.weight_kg)) - 0.5;
  const high = Math.max(...entries.map(entry => entry.weight_kg)) + 0.5;
  const first = Date.parse(entries[0].logged_on), last = Date.parse(entries[entries.length - 1].logged_on);
  const points = entries.map(entry => `${52 + (Date.parse(entry.logged_on) - first) / Math.max(last - first, 1) * 564},${170 - (entry.weight_kg - low) / (high - low) * 140}`).join(' ');
  return <figure className="member-trend"><svg viewBox="0 0 640 210" role="img" aria-label={`Weight trend from ${entries[0].weight_kg} to ${entries[entries.length - 1].weight_kg} kilograms`}>
    {[0, 0.5, 1].map(fraction => <g key={fraction}><line x1="52" x2="616" y1={170 - fraction * 140} y2={170 - fraction * 140} stroke="#353535" /><text x="2" y={175 - fraction * 140} fill="#aaa" fontSize="13">{(low + (high - low) * fraction).toFixed(1)}</text></g>)}
    <polyline points={points} fill="none" stroke="#ff8b52" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
    <text x="52" y="202" fill="#aaa" fontSize="13">{entries[0].logged_on}</text><text x="616" y="202" fill="#aaa" fontSize="13" textAnchor="end">{entries[entries.length - 1].logged_on}</text>
  </svg><figcaption>Weight in kg · logged days · no target or pace is assumed</figcaption></figure>;
}

export function PrivateProgressPhoto({ photo }: { photo: ProgressPhoto }) {
  const target=useRef<HTMLDivElement>(null);
  const [near,setNear]=useState(false);
  useEffect(()=>{
    if(!target.current || typeof IntersectionObserver==='undefined'){setNear(true);return;}
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){setNear(true);observer.disconnect();}
    },{rootMargin:'400px'});
    observer.observe(target.current);
    return ()=>observer.disconnect();
  },[]);
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if(!near)return;
    let active = true, objectUrl = '';
    const controller = new AbortController();
    setUrl(''); setFailed(false);
    (async () => {
      try {
        const response = await authedFetch(`/api/member/photos/${photo.id}`, { signal: controller.signal });
        if (!response.ok) throw new Error('Photo unavailable');
        objectUrl = URL.createObjectURL(await response.blob());
        if (active) setUrl(objectUrl); else URL.revokeObjectURL(objectUrl);
      } catch { if (active) setFailed(true); }
    })();
    return () => { active = false; controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [photo.id, retry, near]);
  return url ? <SmartImage src={url} alt={`Private progress photo for ${photo.month.slice(0, 7)}`} className="member-photo" /> : <div ref={target} className="member-photo member-photo-placeholder">{failed ? <button onClick={() => setRetry(value => value + 1)}>Photo unavailable. Retry</button> : <><LoadingLabel label="Loading private photo"/><Skeleton className="h-full w-full"/></>}</div>;
}

export default function MemberProgress({ weights, photos, onEdit, onDelete, busy }: {
  weights: WeightEntry[]; photos: ProgressPhoto[]; onEdit?: (entry: WeightEntry) => void;
  onDelete?: (photo: ProgressPhoto) => void; busy?: boolean;
}) {
  return <>
    <section className="member-panel"><div className="member-panel-heading"><div><p className="coaching-eyebrow">The longer view</p><h2>Your weight trend</h2></div><span className="member-muted">Latest {weights.length} logged days</span></div><WeightTrend entries={weights} />
      {weights.length > 0 && <div className="member-table-wrap"><table className="member-table"><caption className="sr-only">Recent weight entries</caption><thead><tr><th scope="col">Date</th><th scope="col">Weight</th>{onEdit && <th scope="col">Update</th>}</tr></thead><tbody>{weights.slice(-14).reverse().map(entry => <tr key={entry.id}><td>{entry.logged_on}</td><td>{entry.weight_kg.toFixed(2)} kg</td>{onEdit && <td><button onClick={() => onEdit(entry)}>Edit<span className="sr-only"> weight for {entry.logged_on}</span></button></td>}</tr>)}</tbody></table></div>}
    </section>
    <section className="member-panel"><div className="member-panel-heading"><div><p className="coaching-eyebrow">One photo each month</p><h2>Your transformation journal</h2></div><span className="member-private"><LockKeyhole size={16} /> Private</span></div>
      <p className="member-muted">Visible only to you and the coaching admins. Your photos never appear in public client stories. Keep lighting, distance and posture consistent.</p>
      {photos.length === 0 ? <div className="member-empty">Your monthly photos will appear here after your first upload.</div> : <div className="member-photo-grid">{photos.map(photo => <figure key={photo.id}><PrivateProgressPhoto photo={photo} /><figcaption><span>{new Date(`${photo.month}T12:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span>{onDelete && <button disabled={busy} onClick={() => onDelete(photo)} aria-label={`Remove photo for ${photo.month.slice(0, 7)}`}><Trash2 size={17} /> Remove</button>}</figcaption></figure>)}</div>}
    </section>
  </>;
}
