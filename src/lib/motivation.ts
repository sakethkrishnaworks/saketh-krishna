import type { MemberMood } from './memberProgress';

export interface QuoteRequest {
  name: string;
  mood: MemberMood;
  note?: string | null;
  date: string;
}

/**
 * Original Fit Kaizen lines, grouped by the check-in mood. They are used
 * directly when no AI key is configured and as the safety net when a provider
 * call fails, so the member always leaves with something considered.
 */
const QUOTES: Record<MemberMood, readonly string[]> = {
  motivated: [
    'Momentum is a gift. Spend it on the work that compounds.',
    "You don't need a perfect day. You need a deliberate one.",
    'Turn the fire you feel into one promise you keep.',
    'Energy is temporary. Direction is what makes it count.',
    'Let your discipline run ahead of your mood today.',
    'The strongest version of you is built in ordinary decisions.',
    'Take the lift you feel and put it into one honest effort.',
    'Progress loves the person who shows up while the feeling is fresh.',
    "Let today's enthusiasm pay for tomorrow's consistency.",
    'You are allowed to be proud and still hungry.',
    'A good day is a brick. Lay it carefully.',
    "Use the momentum. The routine will carry you when motivation won't.",
  ],
  steady: [
    'Steady is not slow. Steady is how things last.',
    'Nothing dramatic today. Just the next right thing.',
    'Consistency is quiet until you look back.',
    'Keep the promise small enough to keep.',
    'The middle of the work is where character is built.',
    "You don't have to feel exceptional to do exceptional work.",
    'Same routine, sharper attention.',
    'A plain day handled well is still a win.',
    'Let the habit do the heavy lifting today.',
    "Build a life that doesn't depend on a good mood.",
    'Show up at the standard you chose, not the one you feel.',
    "The work is unglamorous. The result won't be.",
  ],
  unmotivated: [
    'Low energy is information, not a verdict.',
    'Rest is part of the program, not a break from it.',
    'Do the smallest honest thing. Then decide.',
    "You don't have to earn recovery.",
    "Protect the routine even when you can't protect the intensity.",
    'A gentle day can still be a disciplined one.',
    "Put down what you're carrying for a moment. It will wait.",
    "Recovery is not quitting. It's how you come back stronger.",
    'Today, consistency can look like stopping.',
    'Be as patient with yourself as you are with the process.',
    'One small kindness to your body counts.',
    'You are not behind. You are human.',
  ],
};

const MOOD_BRIEF: Record<MemberMood, string> = {
  motivated: 'energised and ready to push',
  steady: 'keeping the routine, neither high nor low',
  unmotivated: 'running low and needs something gentle but honest',
};

/** Stable 32-bit hash so the same member gets the same line all day. */
function hash(value: string): number {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

export function pickCuratedQuote({ name, mood, date }: QuoteRequest): string {
  const pool = QUOTES[mood];
  const index = hash(`${date}|${name.trim().toLowerCase()}|${mood}`) % pool.length;
  return pool[index];
}

export function buildQuotePrompt({ name, mood, note, date }: QuoteRequest): string {
  const firstName = name.trim().split(/\s+/)[0] || 'the client';
  return [
    `Client first name: ${firstName}`,
    `Mood today: ${mood} (${MOOD_BRIEF[mood]})`,
    note ? `What they shared: ${note}` : 'They did not add a note.',
    `Date (IST): ${date}`,
    'Write one original line for them. Maximum 22 words. No quotation marks, emojis, hashtags, or author names. No medical claims and no promises of rapid results.',
  ].join('\n');
}

/**
 * Cleans provider output before it reaches the member. Rejects empty or
 * suspiciously long responses and strips wrapping quotes and labels.
 */
export function sanitizeQuote(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  let quote = value
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["'“”‘’*_]+|["'“”‘’*_]+$/g, '')
    .trim()
    .replace(/^(quote|affirmation|intention)\s*[:\-—]\s*/i, '')
    .replace(/^["'“”‘’*_]+|["'“”‘’*_]+$/g, '')
    .trim();

  if (quote.length < 8) return null;

  if (quote.length > 220) {
    const clipped = quote.slice(0, 217).trim();
    const lastStop = Math.max(
      clipped.lastIndexOf('. '),
      clipped.lastIndexOf('! '),
      clipped.lastIndexOf('? ')
    );
    quote =
      lastStop > 80
        ? clipped.slice(0, lastStop + 1)
        : `${clipped.replace(/[,\s;:]+$/, '')}…`;
  }

  return quote;
}
