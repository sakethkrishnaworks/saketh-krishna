'use client';

import { FormEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, Loader2, ShieldCheck, X } from 'lucide-react';
import { memberRequest } from '../lib/memberApi';
import {
  MEMBER_CHECKIN_EVENT,
  MEMBER_CHECKIN_MAX_NOTE,
  MEMBER_CHECKIN_SAVED_EVENT,
  MEMBER_MOODS,
  MemberCheckin,
  MemberCheckinStatus,
  MemberMood,
  moodLabel,
} from '../lib/memberProgress';
import BrandMark from './BrandMark';
import { LoadingLabel, Skeleton } from './Skeleton';

const dismissedKey = (userId: string) => `fitkaizen:checkin-dismissed:${userId}`;

function isDismissedToday(userId: string, today: string): boolean {
  try {
    return localStorage.getItem(dismissedKey(userId)) === today;
  } catch {
    return false;
  }
}

function rememberDismissal(userId: string, today: string) {
  try {
    localStorage.setItem(dismissedKey(userId), today);
  } catch {
    // Private browsing can block storage; the popup still closes for this view.
  }
}

function longDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) return value;
  return date.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

/**
 * Once-per-IST-day check-in shown anywhere after a member signs in. The saved
 * quote lives on the server, so a refresh, another tab or a second device shows
 * the same intention instead of generating a new one.
 */
export default function DailyCheckin({ userId }: { userId?: string }) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<MemberCheckinStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [mood, setMood] = useState<MemberMood | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [saved, setSaved] = useState<MemberCheckin | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const successHeadingRef = useRef<HTMLHeadingElement>(null);
  const generation = useRef(0);
  const titleId = useId();

  const displayed = saved ?? status?.checkin ?? null;

  const loadStatus = useCallback(async () => {
    if (!userId) return;
    const current = ++generation.current;
    setStatusLoading(true);
    setLoadError('');
    try {
      const result = await memberRequest<MemberCheckinStatus>('/api/member/checkin');
      if (current !== generation.current) return;
      setStatus(result);
      if (result.eligible && !result.checkin && !isDismissedToday(userId, result.today)) {
        setOpen(true);
      }
    } catch (err) {
      if (current === generation.current) {
        setLoadError(err instanceof Error ? err.message : 'Daily check-in is unavailable right now.');
      }
    } finally {
      if (current === generation.current) setStatusLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Reset on account change and ask the server whether today's check-in exists.
  useEffect(() => {
    generation.current++;
    setOpen(false);
    setStatus(null);
    setStatusLoading(false);
    setLoadError('');
    setMood(null);
    setNote('');
    setSubmitError('');
    setSaved(null);
    if (!userId) return;
    void loadStatus();
    return () => {
      generation.current++;
    };
  }, [userId, loadStatus]);

  // The dashboard card can ask for the check-in even after the automatic prompt
  // was dismissed for the day.
  useEffect(() => {
    const openCheckin = () => {
      if (!userId) return;
      setOpen(true);
      if (!status) void loadStatus();
    };
    window.addEventListener(MEMBER_CHECKIN_EVENT, openCheckin);
    return () => window.removeEventListener(MEMBER_CHECKIN_EVENT, openCheckin);
  }, [userId, status, loadStatus]);

  const close = useCallback(() => {
    if (submitting) return;
    if (!displayed && userId && status?.today) rememberDismissal(userId, status.today);
    setOpen(false);
    setSubmitError('');
  }, [submitting, displayed, userId, status?.today]);

  // Lock the page and move focus into the dialog while it is open.
  useEffect(() => {
    if (!mounted || !open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus({ preventScroll: true });

    return () => {
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [mounted, open]);

  // Escape works even if focus escaped the panel.
  useEffect(() => {
    if (!mounted || !open) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || submitting) return;
      close();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [mounted, open, submitting, close]);

  // Keep keyboard focus inside the check-in while it is open.
  useEffect(() => {
    if (!mounted || !open) return;
    const keepFocus = (event: FocusEvent) => {
      const panel = panelRef.current;
      if (!panel) return;
      if (!(event.target instanceof Node) || !panel.contains(event.target)) {
        closeRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('focusin', keepFocus);
    return () => document.removeEventListener('focusin', keepFocus);
  }, [mounted, open]);

  // Announce the saved intention rather than leaving focus on a vanished form.
  useEffect(() => {
    if (!displayed || !open) return;
    const timer = window.setTimeout(() => successHeadingRef.current?.focus({ preventScroll: true }), 30);
    return () => window.clearTimeout(timer);
  }, [displayed, open]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!mood || submitting) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const result = await memberRequest<{ checkin: MemberCheckin; created: boolean }>(
        '/api/member/checkin',
        { method: 'POST', body: JSON.stringify({ mood, note: note.trim() || undefined }) }
      );
      setSaved(result.checkin);
      setStatus((current) =>
        current
          ? { ...current, checkin: result.checkin }
          : { eligible: true, today: result.checkin.checkin_on, checkin: result.checkin }
      );
      window.dispatchEvent(new Event(MEMBER_CHECKIN_SAVED_EVENT));
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Your check-in could not be saved. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[210] flex items-end justify-center bg-black/80 backdrop-blur-sm md:items-center md:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[100dvh] w-full flex-col overflow-hidden bg-[#0b0b0b] text-white shadow-2xl md:max-h-[92dvh] md:max-w-[640px] md:border md:border-white/15"
      >
        <div className="flex flex-none items-start justify-between gap-4 border-b border-white/10 px-5 py-5 md:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark size={38} />
            <div className="min-w-0">
              <p className="text-[8px] font-semibold uppercase tracking-[0.26em] text-white/40">
                Fit Kaizen · Daily check-in
              </p>
              <p className="mt-1 font-serif text-lg leading-tight text-white/80">
                {displayed ? 'Your intention is saved' : 'A small pause before the day'}
              </p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            disabled={submitting}
            aria-label="Close daily check-in"
            className="flex h-10 w-10 flex-none items-center justify-center border border-white/20 text-white/70 transition-colors hover:border-white hover:bg-white hover:text-[#080808] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!status ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-8 md:px-7" aria-busy={statusLoading}>
            {loadError ? (
              <div>
                <h2 id={titleId} tabIndex={-1} className="font-serif text-2xl outline-none">
                  Daily check-in is unavailable.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-white/55">{loadError}</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => void loadStatus()}
                    className="min-h-11 border border-white/20 px-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/75 transition-colors hover:border-white hover:text-white"
                  >
                    Try again
                  </button>
                  <button
                    type="button"
                    onClick={close}
                    className="min-h-11 px-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45 hover:text-white"
                  >
                    Not now
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <h2 id={titleId} className="sr-only">Daily check-in</h2>
                <LoadingLabel label="Loading today’s check-in" />
                <Skeleton className="h-3 w-36" />
                <Skeleton className="h-9 w-3/4" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            )}
          </div>
        ) : displayed ? (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-7 md:px-7 md:py-9">
              <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-[#ff9768]">
                {saved ? 'Check-in saved' : 'Today’s intention'}
              </p>
              <h2
                ref={successHeadingRef}
                id={titleId}
                tabIndex={-1}
                className="mt-2 font-serif text-3xl leading-tight outline-none md:text-4xl"
              >
                A line for today<span className="text-[#ff6b2c]">.</span>
              </h2>
              <blockquote className="mt-6 border-l-2 border-[#ff6b2c] pl-5 font-serif text-2xl leading-snug text-white md:text-3xl">
                “{displayed.quote}”
              </blockquote>
              <div className="mt-6 flex flex-wrap items-center gap-2">
                <span className="border border-[#ff8c59]/50 bg-[#ff6b2c]/10 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#ffc2a5]">
                  {moodLabel(displayed.mood)}
                </span>
                <span className="border border-white/15 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-white/45">
                  {longDate(displayed.checkin_on)}
                </span>
              </div>
              {displayed.note && (
                <p className="mt-6 border-t border-white/10 pt-4 text-sm leading-relaxed text-white/55">
                  <span className="font-semibold text-white/70">Your note:</span> {displayed.note}
                </p>
              )}
              <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-white/40">
                <ShieldCheck className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
                Saved privately. Your coach can see this check-in to support you. A new check-in opens
                tomorrow.
              </p>
            </div>
            <div className="flex flex-none items-center justify-end border-t border-white/10 px-5 py-4 md:px-7">
              <button
                type="button"
                onClick={close}
                className="inline-flex min-h-12 items-center gap-2 bg-[#ff6b2c] px-6 text-[10px] font-bold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#ff8c59]"
              >
                Done
                <Check className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 md:px-7 md:py-8">
              <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-[#ff9768]">
                Daily check-in
              </p>
              <h2
                id={titleId}
                tabIndex={-1}
                className="mt-2 font-serif text-3xl leading-tight outline-none md:text-4xl"
              >
                How was your day?
              </h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-white/55">
                A ten-second check-in. Be honest — your coach sees the pattern, not a performance.
              </p>

              <fieldset className="mt-6" disabled={submitting}>
                <legend className="sr-only">Choose how your day felt</legend>
                <div className="grid gap-3">
                  {MEMBER_MOODS.map((option, index) => {
                    const selected = mood === option.id;
                    return (
                      <label
                        key={option.id}
                        className={`flex cursor-pointer items-center gap-4 border p-4 transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#ff996c] ${
                          selected
                            ? 'border-[#ff8c59] bg-[#ff6b2c]/10'
                            : 'border-white/15 bg-white/[0.03] hover:border-white/40'
                        }`}
                      >
                        <input
                          type="radio"
                          name="mood"
                          value={option.id}
                          checked={selected}
                          onChange={() => setMood(option.id)}
                          className="sr-only"
                        />
                        <span
                          className={`text-[10px] font-semibold tracking-[0.18em] ${
                            selected ? 'text-[#ff9768]' : 'text-white/35'
                          }`}
                        >
                          0{index + 1}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-serif text-xl leading-tight">{option.label}</span>
                          <span className="mt-0.5 block text-xs text-white/45">{option.hint}</span>
                        </span>
                        <span
                          aria-hidden="true"
                          className={`flex h-6 w-6 flex-none items-center justify-center border ${
                            selected
                              ? 'border-[#ff6b2c] bg-[#ff6b2c] text-[#080808]'
                              : 'border-white/25 text-transparent'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <label className="mt-6 block text-xs font-semibold uppercase tracking-[0.16em] text-white/45">
                Add a note <span className="font-normal normal-case tracking-normal text-white/30">(optional)</span>
                <textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  maxLength={MEMBER_CHECKIN_MAX_NOTE}
                  rows={3}
                  disabled={submitting}
                  placeholder="Anything you want your coach to know about today…"
                  className="mt-2 w-full resize-none border border-white/15 bg-[#101010] px-3 py-3 text-sm font-normal normal-case tracking-normal text-white placeholder:text-white/25 focus:border-[#ff8c59] focus:outline-none disabled:opacity-50"
                />
                <span className="mt-1 block text-right text-[10px] font-normal tracking-normal text-white/30">
                  {note.length}/{MEMBER_CHECKIN_MAX_NOTE}
                </span>
              </label>

              {submitError && (
                <p role="alert" className="mt-4 border border-[#805438] bg-[#272018] px-4 py-3 text-sm leading-relaxed text-[#ffc2a5]">
                  {submitError}
                </p>
              )}
            </div>
            <div className="flex flex-none flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-4 md:px-7">
              <button
                type="button"
                onClick={close}
                disabled={submitting}
                className="min-h-11 px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45 transition-colors hover:text-white disabled:opacity-40"
              >
                Not now
              </button>
              <button
                type="submit"
                disabled={!mood || submitting}
                className="inline-flex min-h-12 items-center gap-2 bg-[#ff6b2c] px-6 text-[10px] font-bold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#ff8c59] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Finding the words…
                  </>
                ) : (
                  <>
                    Continue
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
