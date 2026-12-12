import {
  buildQuotePrompt,
  pickCuratedQuote,
  sanitizeQuote,
  type QuoteRequest,
} from './motivation';

export interface GeneratedQuote {
  quote: string;
  source: 'curated' | 'ai';
}

const SYSTEM_PROMPT = [
  'You are the voice of Fit Kaizen, a disciplined but warm strength and nutrition coaching brand.',
  'Write one short, grounded motivational line that meets the client where they are.',
  'Speak directly to the client. Be specific, calm and human.',
  'Avoid clichés, hype, emojis, hashtags, quotation marks and author attributions.',
  'Never give medical advice. Return only the line.',
].join(' ');

function curated(request: QuoteRequest): GeneratedQuote {
  return { quote: pickCuratedQuote(request), source: 'curated' };
}

/**
 * Generates a mood-aware quote with the configured provider, falling back to
 * the curated library when no key exists, the request fails, or the answer is
 * unusable. The check-in must never fail because the AI provider is down.
 */
export async function generateMoodQuote(request: QuoteRequest): Promise<GeneratedQuote> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return curated(request);

  const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(
    /\/+$/,
    ''
  );
  const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.9,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildQuotePrompt(request) },
        ],
      }),
      signal: AbortSignal.timeout(7000),
    });

    if (!response.ok) throw new Error(`AI quote provider returned ${response.status}`);

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const quote = sanitizeQuote(data.choices?.[0]?.message?.content);
    if (!quote) throw new Error('AI quote provider returned no usable line');

    return { quote, source: 'ai' };
  } catch (error) {
    console.warn(
      'AI quote generation failed; using a curated line.',
      error instanceof Error ? error.message : error
    );
    return curated(request);
  }
}
