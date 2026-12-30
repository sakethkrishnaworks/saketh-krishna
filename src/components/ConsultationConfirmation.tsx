'use client';

import { ContentSkeleton } from './Skeleton';
import { useEffect, useState } from 'react';
import { ArrowRight, CircleCheck } from 'lucide-react';
import type { ActiveTab, TrainingBooking } from '../types';
import type { MemberDashboardData, MemberConsultation } from '../lib/memberProgress';
import { memberRequest } from '../lib/memberApi';
import { formatTrainingDate, formatTrainingTime } from '../lib/training';
import {BookingDietIntake} from './DietIntake';
import ConsultationSteps from './ConsultationSteps';

export default function ConsultationConfirmation({booking,navigate,signedIn,login}:{
  booking: TrainingBooking | null;
  navigate: (page:ActiveTab)=>void;
  signedIn: boolean;
  login:()=>void;
}) {
  const [saved,setSaved] = useState<MemberConsultation | null>(null);
  const [checking,setChecking] = useState(!booking && signedIn);
  useEffect(()=>{
    let cancelled=false;
    async function recover(){
      try {
        const reference = sessionStorage.getItem('fitkaizen:last-consultation');
        if (!reference || booking || !signedIn) return;
        const data=await memberRequest<MemberDashboardData>('/api/member');
        const match=data.consultations?.find(entry=>entry.id===reference);
        if (!cancelled && match?.status==='confirmed') setSaved(match);
      } catch { /* The dashboard can retry the authenticated lookup. */ }
      finally { if (!cancelled) setChecking(false); }
    }
    void recover();
    return ()=>{cancelled=true;};
  },[booking,signedIn]);
  const entry=booking ?? saved;
  const demo=entry?.id.startsWith('demo_training_');
  return <div className="consult-flow">
    <section className="consult-frame consult-receipt">
      {checking ? <ContentSkeleton label="Checking your booking" layout="receipt"/> : entry ? <>
        <ConsultationSteps current={6}/>
        <CircleCheck size={50} className="mt-9 text-emerald-300" aria-hidden/>
        <h1>{demo ? 'Demo booking' : 'Coaching call confirmed'}</h1>
        <p>{demo ? 'No payment was taken. This preview is saved only in this browser.' :
          'Your time is reserved. Your meeting link will appear in My training when your coach shares it.'}</p>
        <dl>
          <div><dt>Coach</dt><dd>{entry.coachId==='saketh'?'Saketh Krishna':'Akash'}</dd></div>
          <div><dt>Coaching</dt><dd>{entry.packageTitle}</dd></div>
          <div><dt>Date</dt><dd>{formatTrainingDate(entry.date)}</dd></div>
          <div><dt>Time</dt><dd>{formatTrainingTime(entry.time)} IST</dd></div>
          <div><dt>Registration fee</dt><dd>{demo?'Demo':'Paid'} · ₹{entry.depositAmount}</dd></div>
          <div><dt>Booking reference</dt><dd>{entry.id}</dd></div>
        </dl>
        {!demo && entry.coachId==='saketh' && (signedIn ?
          <BookingDietIntake key={entry.id} id={entry.id} autoOpen/> :
          <div className="my-5">
            <p>Sign in with your booking email to open Saketh’s private diet questionnaire. No additional payment is needed.</p>
            <button type="button" className="coaching-button mt-4" onClick={login}>Sign in to complete questionnaire</button>
          </div>)}
        {!demo && <p>Your fee is credited towards your first coaching membership. Cancellations and missed calls are non-refundable.</p>}
      </> : <>
        <h1>Check your booking</h1>
        <p>Open My training to check your consultation status before making another payment.</p>
      </>}
      {!checking && !demo && <>
        {!signedIn && <p>Sign in with the email you used for your consultation.</p>}
        <button className="coaching-button" onClick={()=>navigate('dashboard')}>View My training <ArrowRight size={18}/></button>
      </>}
      <button className="consult-back" onClick={()=>navigate('training')}>Back to coaching</button>
    </section>
  </div>;
}
