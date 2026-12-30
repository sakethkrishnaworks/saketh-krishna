// Shared promo-code logic. Imported by BOTH the server (create-order) and the
// client (CartDrawer) so the rules can never drift. The server result is
// authoritative — the client preview only mirrors it.

export interface PromoResult {
  valid: boolean;
  rate: number; // 0..1
  label: string;
}

const PROMO_CODES: Record<string, PromoResult> = {
  SAKETH20: { valid: true, rate: 0.2, label: '20% Off' },
  WELCOME20: { valid: true, rate: 0.2, label: '20% Off' },
  HEALTHY10: { valid: true, rate: 0.1, label: '10% Off' },
};

export function evaluatePromo(code?: string | null): PromoResult {
  if (!code) return { valid: false, rate: 0, label: '' };
  const normalized = code.trim().toUpperCase();
  return PROMO_CODES[normalized] ?? { valid: false, rate: 0, label: '' };
}

// Razorpay expects amounts in the smallest currency unit (paise for INR).
export const rupeesToPaise = (rupees: number): number => Math.round(rupees * 100);
export const paiseToRupees = (paise: number): number => Math.round(paise) / 100;

// Razorpay minimum for INR is 100 paise (₹1).
export const MIN_PAISE = 100;

export const CURRENCY = 'INR';

export interface Festival {
  includePlans?: boolean;
  preset?: string;
  days?: number;
  name: string;
  percent: number;
  start: string;
  end: string;
  enabled: boolean;
}

export function indiaDay(now = Date.now()) {
  return new Date(now + 330 * 60000).toISOString().slice(0, 10);
}

function validDay(day: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day))
    && new Date(day).toISOString().slice(0, 10) === day;
}

export function validFestival(f: Festival) {
  return f && typeof f.name === 'string' && f.name.trim().length > 0 && f.name.length <= 60
    && Number.isInteger(f.percent) && f.percent >= 1 && f.percent <= 99
    && validDay(f.start) && validDay(f.end) && f.start <= f.end;
}

export function bestOffer(festivals: Festival[], code?: string, day = indiaDay()) {
  let best = { ...evaluatePromo(code), festival: '' };
  if (Array.isArray(festivals)) for (const f of festivals) {
    if (validFestival(f) && f.enabled === true && f.start <= day && day <= f.end && f.percent / 100 > best.rate) {
      best = { valid: true, festival: f.name, label: f.name + ' · ' + f.percent + '% off', rate: f.percent / 100 };
    }
  }
  return best;
}

export function offerAmounts(subtotal: number, rate: number) {
  const base = rupeesToPaise(subtotal);
  const saving = Math.min(Math.round(base * Math.round(rate * 100) / 100), Math.max(0, base - MIN_PAISE));
  return { discount: paiseToRupees(saving), total: paiseToRupees(base - saving) };
}

// Registration fees stay separate. Only newly issued quotes use this campaign.
export function planOffer(festivals: Festival[], day = indiaDay()) {
  return bestOffer(Array.isArray(festivals) ? festivals.filter(f => f?.includePlans === true) : [], undefined, day);
}

export function seasonalPrice(price: number, offer: ReturnType<typeof bestOffer>) {
  const {total, discount} = offerAmounts(price, offer.rate);
  if (!offer.festival || discount <= 0) return {price, season: undefined};
  const name = offer.festival.trim();
  const label = /\boffer\b/i.test(name) ? name : name + ' Offer';
  return {price: total, season: {label, percent: Math.round(offer.rate * 100), original: price}};
}
