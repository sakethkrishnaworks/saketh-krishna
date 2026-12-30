'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { CoachingMember, MemberDashboardData, memberToday, moodLabel } from '../lib/memberProgress';
import { memberRequest } from '../lib/memberApi';
import {ClientCharts} from './CoachingCharts';
import type {Journey} from '../lib/coachingJourney';
import MemberProgress from './MemberProgress';
import { LoadingLabel, SkeletonRows } from './Skeleton';

type AttendedConsultation = { id: string; client_name: string; package_title: string; session_date: string; user_id: string | null };
export default function MembersAdmin({initial}:{initial?:Journey}) {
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
  const activate = async (event: FormEvent) => {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await memberRequest('/api/admin/members', { method: 'POST', body: JSON.stringify({ consultationId, email, programTitle: title, startsOn }) });
      setNotice('Dashboard activated. The client can sign in with their registered Google account.');
      setEmail(''); setConsultationId(''); setTitle(''); await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Activation failed.'); }
    finally { setBusy(false); }
  };
  const setStatus = async (member: CoachingMember) => {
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
    <section className="member-panel"><div className="member-panel-heading"><div><h2>Activate a client dashboard</h2><p className="member-muted">After the consultation, confirm the program and activate the client’s registered Google account. Access is a coach decision; a consultation payment alone does not activate a dashboard.</p></div></div>
      <form className="member-admin-form" onSubmit={activate}>
        <label>Attended consultation<select value={consultationId} onChange={event => { setConsultationId(event.target.value); const selected = consultations.find(item => item.id === event.target.value); setTitle(selected?.package_title ?? ''); }} required disabled={loading || busy}><option value="">Select a completed consultation</option>{eligible.map(consultation => <option key={consultation.id} value={consultation.id}>{consultation.client_name} · {consultation.session_date} · {consultation.package_title}</option>)}</select></label>
        <label>Client’s registered email<input type="email" value={email} onChange={event => setEmail(event.target.value)} required placeholder="client@example.com" disabled={busy} /></label>
        <label>Program / session name<input value={title} onChange={event => setTitle(event.target.value)} required maxLength={120} disabled={busy} /></label>
        <label>Start date<input type="date" value={startsOn} onChange={event => setStartsOn(event.target.value)} required disabled={busy} /></label>
        <button className="coaching-button" disabled={busy || loading || !eligible.length}>{busy ? 'Saving…' : 'Activate dashboard'}</button>
      </form>
      {!loading && !eligible.length && <p className="member-muted mt-4">No eligible consultations. Mark the client’s consultation attended under Training first, then refresh this page.</p>}
    </section>
    <section className="member-panel"><div className="member-panel-heading"><h2>Coaching members</h2><button className="member-link" onClick={() => void refresh()} disabled={loading}>Refresh</button></div>
      {loading ? <div aria-busy="true"><LoadingLabel label="Loading members" /><SkeletonRows rows={4} rowClassName="h-14" /></div> : members.length === 0 ? <p className="member-empty">No client dashboards activated yet.</p> : <div className="member-table-wrap"><table className="member-table"><thead><tr><th>Client</th><th>Program</th><th>Start</th><th>Access</th><th>Actions</th></tr></thead><tbody>{members.map(member => <tr key={member.user_id}><td>{member.display_name}<span className="block member-muted">{member.email}</span></td><td>{member.program_title}</td><td>{member.starts_on}</td><td>{member.status}</td><td><div className="flex flex-wrap gap-3"><button disabled={busy} onClick={() => void viewProgress(member)}>View progress</button><button disabled={busy} onClick={() => void setStatus(member)}>{member.status === 'active' ? 'Pause logging' : 'Resume logging'}</button></div></td></tr>)}</tbody></table></div>}
    </section>
    {progress?.member && <section aria-label="Selected client progress">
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
