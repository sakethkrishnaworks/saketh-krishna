'use client';

import { ReactNode, useMemo } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { TrainingCalendarDay, monthGridDates, monthLabel } from '../lib/training';
import { LoadingLabel, Skeleton } from './Skeleton';

interface TrainingCalendarProps {
  month: Date;
  onMonthChange: (month: Date) => void;
  eyebrow?: string;
  title?: string;
  description?: string;
  toolbar?: ReactNode;
  footer?: ReactNode;
  renderDay: (day: TrainingCalendarDay) => ReactNode;
  isLoading?: boolean;
  canGoPrev?: boolean;
  canGoNext?: boolean;
  minWidthClass?: string;
  hint: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Shared Sunday-first month grid used by the public booking flow and the admin
 * availability desk. Cells are intentionally square and monochrome so both
 * views read as the same object at a glance.
 */
export default function TrainingCalendar({
  month,
  onMonthChange,
  eyebrow = 'Availability',
  title = 'Consultation calendar',
  description,
  toolbar,
  footer,
  renderDay,
  isLoading = false,
  canGoPrev = true,
  canGoNext = true,
  minWidthClass = 'min-w-[620px]',
  hint,
}: TrainingCalendarProps) {
  const days = useMemo(() => monthGridDates(month), [month]);

  return (
    <section className="min-w-0 border border-white/10 bg-[#0b0b0b]" aria-busy={isLoading}>
      <div className="flex flex-wrap flex-col gap-5 border-b border-white/10 p-5 md:flex-row md:items-end md:justify-between md:p-6">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
            {eyebrow}
          </p>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="font-serif text-2xl md:text-3xl">{monthLabel(month)}</h3>
            {isLoading && <Loader2 className="h-4 w-4 animate-spin text-white/80" />}
          </div>
          {description && (
            <p className="mt-2 max-w-md text-sm leading-relaxed text-white/80">{description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {toolbar}
          <div className="flex border border-white/15">
            <button
              type="button"
              onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() - 1, 1, 12))}
              disabled={!canGoPrev}
              className="flex h-10 w-10 items-center justify-center text-white/80 transition-colors hover:bg-white hover:text-[#080808] disabled:cursor-not-allowed disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-white/80"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() + 1, 1, 12))}
              disabled={!canGoNext}
              className="flex h-10 w-10 items-center justify-center border-l border-white/15 text-white/80 transition-colors hover:bg-white hover:text-[#080808] disabled:cursor-not-allowed disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-white/80"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto" role="region" aria-label="Monthly calendar" tabIndex={0}>
        <div className={minWidthClass}>
          <div className="grid grid-cols-7 border-b border-white/10 bg-[#080808]">
            {WEEKDAYS.map((weekday) => (
              <div
                key={weekday}
                className="border-r border-white/5 px-2 py-2.5 text-center text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80 last:border-r-0"
              >
                {weekday}
              </div>
            ))}
          </div>

          {isLoading ? (
            <div className="grid grid-cols-7 gap-px bg-white/10" aria-busy="true">
              <LoadingLabel label="Loading availability" />
              {Array.from({ length: 35 }).map((_, index) => (
                <div
                  key={`calendar-skeleton-${index}`}
                  className="min-h-[96px] bg-[#080808] p-1.5 md:min-h-[118px] md:p-2"
                  aria-hidden="true"
                >
                  <Skeleton className="h-16 w-full md:h-20" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-px bg-white/10">
              {days.map((day) => (
                <div
                  key={day.date}
                  className={`min-h-[96px] bg-[#080808] p-1.5 md:min-h-[118px] md:p-2 ${
                    day.inMonth ? '' : 'bg-[#050505]'
                  }`}
                >
                  {renderDay(day)}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {footer && <div className="border-t border-white/10">{footer}</div>}

      <div className="flex items-center gap-2 border-t border-white/10 px-4 py-2.5 text-[13px] uppercase tracking-[0.04em] text-white/80">
        <CalendarDays className="h-3 w-3" />
        {hint}
      </div>
    </section>
  );
}
