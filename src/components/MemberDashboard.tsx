'use client';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { LifeBuoy, BookOpen, MessageCircle, ChartLine, Activity, CalendarDays, Camera, Check, Clock3, LockKeyhole, Scale, Video } from 'lucide-react';
import { ActiveTab } from '../types';
import { memberRequest } from '../lib/memberApi';
import { formatTrainingDate, formatTrainingTime } from '../lib/training';
import { canLogProgress, MAX_PROGRESS_PHOTO_BYTES, MEMBER_CHECKIN_EVENT, MEMBER_CHECKIN_SAVED_EVENT, MemberConsultation, MemberDashboardData, moodLabel, photoMonth, ProgressPhoto, WeightEntry } from '../lib/memberProgress';
import MemberProgress from './MemberProgress';
import { LoadingLabel, Skeleton } from './Skeleton';

const CONSULTATION_STATUS_LABELS: Record<MemberConsultation['status'], string> = {
  confirmed: 'Confirmed',
  attended: 'Attended',
  no_show: 'No-show',
  cancelled: 'Cancelled',
};

function consultationDateParts(date: string): { day: string; month: string } {
  const parsed = new Date(`${date}T12:00:00+05:30`);
  if (!Number.isFinite(parsed.getTime())) return { day: '—', month: '' };
  return {
    day: parsed.toLocaleDateString('en-IN', { day: 'numeric', timeZone: 'Asia/Kolkata' }),
    month: parsed.toLocaleDateString('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' }),
  };
}

function consultationNote(entry: MemberConsultation): string {
  if (entry.status === 'attended') {
    return entry.refundStatus === 'refunded'
      ? 'Attended · deposit refunded'
      : 'Attended · fee held as membership credit';
  }
  if (entry.status === 'no_show') return 'Marked as a no-show. The deposit was forfeited.';
  if (entry.status === 'cancelled') return 'This consultation was cancelled.';
  return 'This session date has passed. Ask your coach if you need a record.';
}

function ConsultationCard({ entry, today }: { entry: MemberConsultation; today: string }) {
  const { day, month } = consultationDateParts(entry.date);
  const upcoming = entry.status === 'confirmed' && entry.date >= today;
  const canJoin = Boolean(entry.meetingLink) && upcoming;
  return (
    <article className="member-consultation">
      <div className="member-consultation-date" aria-hidden="true">
        <strong>{day}</strong>
        <span>{month}</span>
      </div>
      <div className="member-consultation-body">
        <div className="member-consultation-title">
          <div><p className="text-sm font-semibold text-orange-200">{entry.coachId === 'saketh' ? 'Saketh Krishna' : 'Akash'}</p>
          <h3>{entry.packageTitle}</h3></div>
          <span className={`member-consultation-status status-${entry.status}`}>
            {CONSULTATION_STATUS_LABELS[entry.status]}
          </span>
        </div>
        <p className="member-consultation-when">
          <Clock3 size={14} />
          {formatTrainingTime(entry.time)} IST · {formatTrainingDate(entry.date)}
        </p>
        <p className="member-consultation-note break-all">Reference · {entry.id}</p>
        {canJoin ? (
          <a
            className="coaching-button member-consultation-join"
            href={entry.meetingLink ?? undefined}
            target="_blank"
            rel="noreferrer"
          >
            <Video size={15} />
            Join meeting
          </a>
        ) : upcoming ? (
          <p className="member-consultation-note">
            Your meeting link will appear here once your coach sends it. You will also receive it
            by email.
          </p>
        ) : (
          <p className="member-consultation-note">{consultationNote(entry)}</p>
        )}
      </div>
    </article>
  );
}

function MemberConsultations({ consultations, today }: { consultations: MemberConsultation[]; today: string }) {
  if (!consultations.length) return null;
  const sortByTime = (a: MemberConsultation, b: MemberConsultation) =>
    a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
  const upcoming = consultations
    .filter((entry) => entry.status === 'confirmed' && entry.date >= today)
    .sort(sortByTime);
  const past = consultations.filter(
    (entry) => !(entry.status === 'confirmed' && entry.date >= today)
  );

  return (
    <section className="member-panel member-consultations" aria-labelledby="member-consultations-title">
      <div className="member-panel-heading">
        <div>
          <p className="coaching-eyebrow">Consultations</p>
          <h2 id="member-consultations-title">Your sessions<span>.</span></h2>
        </div>
        <span className="member-private"><CalendarDays size={16} /> Times in IST</span>
      </div>
      {upcoming.length > 0 ? (
        <div className="member-consultation-list">
          {upcoming.map((entry) => (
            <ConsultationCard key={entry.id} entry={entry} today={today} />
          ))}
        </div>
      ) : (
        <p className="member-muted">No upcoming consultation.</p>
      )}
      {past.length > 0 && (
        <details className="member-consultation-history">
          <summary>Past consultations ({past.length})</summary>
          <div className="member-consultation-list">
            {past.map((entry) => (
              <ConsultationCard key={entry.id} entry={entry} today={today} />
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

function checkinDayLabel(value: string, long = false): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) return value;
  return date.toLocaleDateString('en-IN', long
    ? { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }
    : { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export default function MemberDashboard({ userId, onLogin, onNavigate }: { userId?: string; onLogin: () => void; onNavigate: (tab: ActiveTab) => void }) {
  const [data, setData] = useState<MemberDashboardData | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [date, setDate] = useState('');
  const [weight, setWeight] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [removePhoto, setRemovePhoto] = useState<ProgressPhoto | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    setLoading(true); setError('');
    try {
      const result = await memberRequest<MemberDashboardData>('/api/member');
      if (current === generation.current) { setData(result); setDate(value => value || result.today); }
    } catch (err) { if (current === generation.current) setError(err instanceof Error ? err.message : 'Progress could not be loaded.'); }
    finally { if (current === generation.current) setLoading(false); }
  }, []);
  useEffect(() => {
    setData(null); setDate(''); setWeight(''); setFile(null); setConsent(false); setNotice(''); setError('');
    if (!userId) return;
    void refresh();
    const updateStatus = () => { void refresh(); };
    window.addEventListener('focus',updateStatus);
    return () => { generation.current++; window.removeEventListener('focus',updateStatus); };
  }, [userId, refresh]);
  useEffect(() => {
    const onCheckinSaved = () => { void refresh(); };
    window.addEventListener(MEMBER_CHECKIN_SAVED_EVENT, onCheckinSaved);
    return () => window.removeEventListener(MEMBER_CHECKIN_SAVED_EVENT, onCheckinSaved);
  }, [refresh]);
  const member = data?.member;
  const writable = Boolean(member && canLogProgress(member, data.today));
  const currentPhoto = data?.photos.find(photo => photo.month === photoMonth(data.today));
  const todayCheckin = data ? data.checkins.find(entry => entry.checkin_on === data.today) ?? null : null;
  const recentCheckins = data?.checkins.slice(0, 7) ?? [];
  const saveWeight = async (event: FormEvent) => {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await memberRequest('/api/member/weights', { method: 'POST', body: JSON.stringify({ date, weight: Number(weight) }) });
      setNotice('Weight saved. You can update the same day without adding a duplicate.'); setWeight(''); await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Your weight could not be saved.'); }
    finally { setBusy(false); }
  };
  const uploadPhoto = async (event: FormEvent) => {
    event.preventDefault(); if (!file || !consent || busy) return;
    if (file.size > MAX_PROGRESS_PHOTO_BYTES) { setError('Choose a photo smaller than 5 MB.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      const form = new FormData(); form.set('photo', file); form.set('consent', 'yes');
      await memberRequest('/api/member/photos', { method: 'POST', body: form });
      setFile(null); setConsent(false); if (fileInput.current) fileInput.current.value = '';
      setNotice('Your private monthly photo has been saved.'); await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Your photo could not be saved.'); }
    finally { setBusy(false); }
  };
  const deletePhoto = async () => {
    if (!removePhoto || busy) return;
    setBusy(true); setError('');
    try { await memberRequest(`/api/member/photos/${removePhoto.id}`, { method: 'DELETE' }); setRemovePhoto(null); setNotice('Photo removed. You can upload a replacement for this month.'); await refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Your photo could not be removed.'); }
    finally { setBusy(false); }
  };
  const editWeight = (entry: WeightEntry) => { setDate(entry.logged_on); setWeight(String(entry.weight_kg)); document.getElementById('daily-weight')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  return <div className="member-dashboard coaching-public"><div className="member-container">
    <header className="member-heading"><div><p className="coaching-eyebrow">Your coaching space</p><h1>My dashboard<span>.</span></h1><p className="member-muted">Manage your consultations, training and daily check-ins.</p></div><span className="member-private"><LockKeyhole size={16} /> Your private journal</span></header>
    {error && <div role="alert" className="member-alert">{error}<button onClick={() => void refresh()} disabled={loading || !userId}>Retry</button></div>}
    {notice && <p role="status" className="member-success"><Check size={18} />{notice}</p>}
    {!userId ? <section className="member-panel member-welcome"><LockKeyhole size={30} /><h2>Sign in to your personal dashboard.</h2><p>Sign in with the email used for your booking to see your consultation status and meeting link. After your consultation, your coach activates access to daily weight logging and private monthly photos.</p><button className="coaching-button" onClick={onLogin}>Sign in with Google</button></section>
      : loading && !data ? <div className="space-y-4" aria-busy="true">
        <LoadingLabel label="Loading your coaching space" />
        <Skeleton className="h-28 w-full" />
        <div className="member-stats">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index}>
              <Skeleton className="h-3 w-16" />
              <Skeleton className="mt-4 h-6 w-24" />
            </div>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
      : data ? <>
        <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-4">
          {([{tab:'library',label:'My library',Icon:BookOpen},{tab:'messages',label:'Messages',Icon:MessageCircle},
            member ? {tab:'reports' as const,label:'Progress',Icon:ChartLine} : {tab:'support' as const,label:'Support',Icon:LifeBuoy}] as const).map(({tab,label,Icon})=>
            <button key={tab} onClick={()=>onNavigate(tab)} className="flex flex-col items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-1 py-4 text-sm font-semibold hover:border-orange-400 sm:flex-row sm:gap-3 sm:px-5">
              <Icon size={20} className="shrink-0 text-orange-300"/>{label}
            </button>)}
        </div>
        {data.consultations?.some(c=>c.coachId==='saketh'&&c.status==='attended')&&
          <section className="member-panel mb-6">
            <h2 className="text-xl font-semibold">Diet plans with Saketh</h2>
            <p className="my-3">Choose the plan you discussed with Saketh. Your questionnaire opens after payment. Already purchased? Open your questionnaire in My library.</p>
            <button className="coaching-button" onClick={()=>onNavigate('coaching')}>Explore diet plans</button>
          </section>}
        <MemberConsultations consultations={data.consultations ?? []} today={data.today} />
        {!member ? <section className="member-panel member-welcome"><CalendarDays size={30} /><h2>Coaching access</h2><p>Your coach activates daily check-ins and monthly progress photos after your consultation. You can use your library and contact support anytime.</p><div className="coaching-actions"><button className="coaching-button" onClick={() => onNavigate('training')}>Book a consultation</button><button className="coaching-button secondary" onClick={() => void refresh()} disabled={loading}>Check access again</button></div></section>
      : member.user_id === userId ? <>
        <div className="member-program"><div><span className="coaching-eyebrow">{member.status === 'active' ? 'Your program' : 'Program paused'}</span><h2>{member.program_title}</h2><p>{member.display_name} · Started {member.starts_on}</p></div><Activity size={30} /></div>
        {!writable && <p className="member-alert">{member.status === 'paused' ? 'Your program is paused. Your history remains available; ask your coach to resume logging.' : 'Your program starts soon. Logging opens on your start date.'}</p>}
        {data.checkinsReady && writable && <section className="member-panel member-intention" aria-labelledby="member-intention-title">
          <div className="member-intention-head">
            <div>
              <p className="coaching-eyebrow">Daily check-in · {checkinDayLabel(data.today, true)}</p>
              <h2 id="member-intention-title">{todayCheckin ? 'Today’s intention' : 'How was your day?'}</h2>
            </div>
            {todayCheckin && <span className={`member-mood-pill mood-${todayCheckin.mood}`}>{moodLabel(todayCheckin.mood)}</span>}
          </div>
          {todayCheckin ? <>
            <blockquote className="member-intention-quote">“{todayCheckin.quote}”</blockquote>
            {todayCheckin.note && <p className="member-intention-note"><span>Your note</span>{todayCheckin.note}</p>}
            <div className="member-intention-foot">
              <span>Saved privately. A new check-in opens tomorrow.</span>
              <span className="member-intention-saved"><Check size={16} /> Shared with your coach</span>
            </div>
          </> : <>
            <p className="member-muted">A ten-second pause before the day. Tell us how you’re arriving, and you’ll get a short intention for today. Your coach can see the pattern over time.</p>
            <div className="member-intention-foot">
              <span>One check-in per day, in India Standard Time.</span>
              <button onClick={() => window.dispatchEvent(new Event(MEMBER_CHECKIN_EVENT))}>Check in now</button>
            </div>
          </>}
          {recentCheckins.length > 0 && <div className="member-intention-history">
            <p>Recent check-ins</p>
            <ol>{recentCheckins.map(entry => <li key={entry.id}><span className={`member-mood-dot mood-${entry.mood}`} aria-hidden="true" /><span>{checkinDayLabel(entry.checkin_on)}</span><span>{moodLabel(entry.mood)}</span></li>)}</ol>
          </div>}
        </section>}
        <div className="member-stats">{[
          ['Latest weight', data.weights.length ? `${data.weights.at(-1)!.weight_kg.toFixed(2)} kg` : 'Not logged yet'],
          ['First shown weight', data.weights.length ? `${data.weights[0].weight_kg.toFixed(2)} kg` : 'Your first entry'],
          ['Change over logged days', data.weights.length > 1 ? `${(data.weights.at(-1)!.weight_kg - data.weights[0].weight_kg).toFixed(2)} kg` : 'Keep showing up'],
          ['This month’s photo', currentPhoto ? 'Saved privately' : 'Ready when you are'],
        ].map(([label, value]) => <div key={label}><p>{label}</p><strong>{value}</strong></div>)}</div>
        <div className="member-entry-grid">
          <form className="member-panel" id="daily-weight" onSubmit={saveWeight}><Scale className="member-accent" size={26} /><h2>Log your daily weight</h2><p className="member-muted">One entry per day. Saving again updates that day. Dates use India Standard Time.</p><label>Date<input type="date" min={member.starts_on} max={data.today} value={date} onChange={event => setDate(event.target.value)} required disabled={!writable || busy} /></label><label>Weight (kg)<input type="number" inputMode="decimal" min="20" max="500" step="0.01" placeholder="e.g. 72.5" value={weight} onChange={event => setWeight(event.target.value)} required disabled={!writable || busy} /></label><button className="coaching-button" disabled={!writable || busy}>{busy ? 'Saving…' : 'Save weight'}</button></form>
          <form className="member-panel" onSubmit={uploadPhoto}><Camera className="member-accent" size={26} /><h2>Monthly progress photo</h2><p className="member-muted">{currentPhoto ? 'This month’s photo is saved. Your next check-in opens next month. Remove the current photo below if you need to retake it.' : 'Add one photo for this calendar month. JPG, PNG or WebP, up to 5 MB. We keep the whole frame and remove location metadata.'}</p><label>Choose this month’s photo<input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setFile(event.target.files?.[0] ?? null)} disabled={!writable || busy || Boolean(currentPhoto)} /></label><label className="member-consent"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} disabled={!writable || busy || Boolean(currentPhoto)} /><span>I agree to private storage of this photo for my coaching progress. Only I and the coaching admins can view it; I can remove it from this journal.</span></label><button className="coaching-button" disabled={!writable || busy || !file || !consent || Boolean(currentPhoto)}>{busy ? 'Uploading…' : 'Save monthly photo'}</button></form>
        </div>
        {removePhoto && <div className="member-alert" role="alert"><span>Remove the photo for {removePhoto.month.slice(0, 7)} from your private journal?</span><button onClick={() => void deletePhoto()} disabled={busy}>Remove photo</button><button onClick={() => setRemovePhoto(null)} disabled={busy}>Keep photo</button></div>}
        <MemberProgress weights={data.weights} photos={data.photos} onEdit={writable ? editWeight : undefined} onDelete={setRemovePhoto} busy={busy} />
      </> : null}
      </> : null}
  </div></div>;
}
