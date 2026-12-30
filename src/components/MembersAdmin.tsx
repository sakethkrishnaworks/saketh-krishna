'use client';
import './adminClients.css';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { CoachingMember, MemberDashboardData, memberToday, moodLabel } from '../lib/memberProgress';
import { useToast } from './ToastProvider';
import { memberRequest } from '../lib/memberApi';
import {ClientCharts} from './CoachingCharts';
import type {Journey} from '../lib/coachingJourney';
import MemberProgress from './MemberProgress';
import { LoadingLabel, SkeletonRows } from './Skeleton';

type AttendedConsultation = { id: string; client_name: string; package_title: string; session_date: string; user_id: string | null };
export default function MembersAdmin({initial}:{initial?:Journey}) {
  const {confirm} = useToast();
  const [query,setQuery] = useState('');
  const [access,setAccess] = useState<'all'|'active'|'paused'>('all');
  const [members, setMembers] = useState<CoachingMember[]>([]);
  const [consultations, setConsultations] = useState<AttendedConsultation[]>([]);
  const [consultationId, setConsultationId] = useState(initial?.id||'');
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState(initial?.offer?.title||'');
  const [startsOn, setStartsOn] = useState(memberToday());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [progress, setProgress] = useState<MemberDashboardData | null>(null);
  const refresh = useCallback(async () => {
    setLoading(true);
    try { const data = await memberRequest<{ members: CoachingMember[]; consultations: AttendedConsultation[] }>('/api/admin/members'); setMembers(data.members); setConsultations(data.consultations); setError(''); }
    catch (err) { setError(err instanceof Error ? err.message : 'Members could not be loaded.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  const eligible = consultations.filter(consultation => !members.some(member => member.consultation_id === consultation.id));
  const visible = members.filter(member =>
    (access==='all' || member.status===access) &&
    [member.display_name,member.email,member.program_title].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  );
  useEffect(()=>{
    if(progress?.member) document.getElementById('client-progress')?.focus();
  },[progress]);
  const activate = async (event: FormEvent) => {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await memberRequest('/api/admin/members', { method: 'POST', body: JSON.stringify({ consultationId, email, programTitle: title, startsOn }) });
      setNotice('Dashboard activated. The client can sign in with their registered Google account.');
      setQuery(''); setAccess('all'); setEmail(''); setConsultationId(''); setTitle(''); await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Activation failed.'); }
    finally { setBusy(false); }
  };
  const setStatus = async (member: CoachingMember) => {
    if (busy || !(await confirm((member.status==='active'?'Pause':'Resume')+' progress logging for '+member.display_name+' ('+member.email+')?'))) return;
    setBusy(true); setError(''); setNotice('');
    try { await memberRequest('/api/admin/members', { method: 'PATCH', body: JSON.stringify({ userId: member.user_id, status: member.status === 'active' ? 'paused' : 'active' }) }); await refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Access could not be updated.'); }
    finally { setBusy(false); }
  };
  const viewProgress = async (member: CoachingMember) => {
    setProgress(null); setBusy(true); setError('');
    try { setProgress(await memberRequest<MemberDashboardData>(`/api/member?userId=${encodeURIComponent(member.user_id)}`)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Progress could not be loaded.'); }
    finally { setBusy(false); }
  };
  return <div className="member-admin">
    {error && <div className="member-alert" role="alert">{error}<button onClick={() => void refresh()} disabled={loading}>Retry</button></div>}
    {notice && <p className="member-success" role="status">{notice}</p>}
    <details className="member-panel" open={!!initial}>
      <summary className="cursor-pointer font-semibold text-orange-300">Activate a client dashboard {loading?'':'· '+eligible.length+' eligible'}</summary>
      <div className="member-panel-heading mt-4"><div><p className="member-muted">After the consultation, confirm the program and activate the client’s registered Google account. Access is a coach decision; a consultation payment alone does not activate a dashboard.</p></div></div>
      <form className="member-admin-form" onSubmit={activate}>
        <label>Attended consultation<select value={consultationId} onChange={event => { setConsultationId(event.target.value); const selected = consultations.find(item => item.id === event.target.value); setTitle(selected?.package_title ?? ''); }} required disabled={loading || busy}><option value="">Select a completed consultation</option>{eligible.map(consultation => <option key={consultation.id} value={consultation.id}>{consultation.client_name} · {consultation.session_date} · {consultation.package_title}</option>)}</select></label>
        <label>Client’s registered email<input type="email" value={email} onChange={event => setEmail(event.target.value)} required placeholder="client@example.com" disabled={busy} /></label>
        <label>Program / session name<input value={title} onChange={event => setTitle(event.target.value)} required maxLength={120} disabled={busy} /></label>
        <label>Start date<input type="date" value={startsOn} onChange={event => setStartsOn(event.target.value)} required disabled={busy} /></label>
        <button className="coaching-button" disabled={busy || loading || !eligible.length}>{busy ? 'Saving…' : 'Activate dashboard'}</button>
      </form>
      {!loading && !eligible.length && <p className="member-muted mt-4">No eligible consultations. Mark the client’s consultation attended under Training first, then refresh this page.</p>}
    </details>
    <section className="member-panel client-directory">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>Coaching clients</h2>
        <button onClick={()=>void refresh()} disabled={loading||busy}>Refresh</button>
      </div>
      <label>Find a client
        <input type="search" className="rounded-xl" placeholder="Search by name, email or program" value={query} onChange={e=>setQuery(e.target.value)}/>
      </label>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by access">
        {(['all','active','paused'] as const).map(status=>
          <button key={status} aria-pressed={status===access} className="capitalize" onClick={()=>setAccess(status)}>
            {status} · {status==='all'?members.length:members.filter(m=>m.status===status).length}
          </button>)}
      </div>
      {loading ? <div aria-busy="true"><LoadingLabel label="Loading members"/><SkeletonRows rows={4} rowClassName="h-14"/></div> :
        !members.length ? <p className="member-empty">No client dashboards activated yet.</p> :
        !visible.length ? <div className="my-5">No matching clients. <button onClick={()=>{setQuery('');setAccess('all');}}>Clear filters</button></div> :
        <>
          <p role="status" className="my-4 text-sm text-zinc-300">Showing {visible.length} of {members.length} clients</p>
          {visible.map(member=><article key={member.user_id}>
            <div><strong>{member.display_name}</strong><small>{member.email}</small></div>
            <div><span className={member.status==='active'?'text-emerald-300':'text-amber-300'}>{member.status==='active'?'Active':'Paused'}</span> · {member.program_title}
              <small>Started {new Date(member.starts_on+'T12:00:00').toLocaleDateString('en-IN',{dateStyle:'medium'})}</small>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="view-client" disabled={busy} onClick={()=>void viewProgress(member)}>View progress</button>
              <button disabled={busy} onClick={()=>void setStatus(member)}>{member.status==='active'?'Pause logging':'Resume logging'}</button>
            </div>
          </article>)}
        </>}
    </section>
    {progress?.member && <section id="client-progress" tabIndex={-1} className="scroll-mt-28" aria-label="Selected client progress">
      <div className="member-panel-heading"><h2 className="text-2xl">{progress.member.display_name} · Progress</h2><button onClick={() => setProgress(null)} className="member-link">Close progress</button></div>
      <ClientCharts data={progress} admin/>
      <MemberProgress weights={progress.weights} photos={progress.photos} />
      {progress.checkinsReady && <div className="member-panel member-checkin-log">
        <div className="member-panel-heading"><div><h3>Daily check-ins</h3><p className="member-muted">Mood, notes and the intention saved for each IST day.</p></div></div>
        {progress.checkins.length === 0 ? <p className="member-empty">No daily check-ins yet. The prompt appears after the client signs in on an active program.</p> : <div className="member-table-wrap"><table className="member-table"><thead><tr><th>Date</th><th>Mood</th><th>Note</th><th>Intention</th></tr></thead><tbody>{progress.checkins.map(entry => <tr key={entry.id}><td>{entry.checkin_on}</td><td>{moodLabel(entry.mood)}</td><td>{entry.note || '—'}</td><td>{entry.quote}</td></tr>)}</tbody></table></div>}
      </div>}
    </section>}
  </div>;
}
