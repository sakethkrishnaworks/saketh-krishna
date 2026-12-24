import type { Festival } from './promo';

const campaigns: [string, number, number][] = [
  ['New Year Fitness Challenge', 30, 10],
  ['Pongal & Sankranti', 20, 5],
  ['Republic Day', 15, 3],
  ["International Women's Day", 25, 3],
  ['Ugadi', 20, 3],
  ['Tamil New Year & Vishu', 20, 5],
  ['Ramadan & Eid', 20, 7],
  ['International Yoga Day', 25, 3],
  ['Independence Day', 20, 5],
  ['Onam', 25, 7],
  ['Ganesh Chaturthi', 15, 3],
  ['Navaratri & Dussehra', 20, 10],
  ['Deepavali', 30, 7],
  ['Black Friday', 35, 4],
  ['Christmas', 25, 5],
];

const additional = [
  'Bhogi', 'Thai Poosam', 'Maha Shivaratri', 'Holi', 'Ram Navami', 'Easter',
  'Aadi Perukku', 'Varalakshmi Vratham', 'Krishna Janmashtami', 'Bathukamma',
  'Mysuru Dasara', 'Ayudha Pooja', 'Vijayadashami', 'Karthigai Deepam',
  'Bakrid (Eid al-Adha)', 'Lunar New Year', 'Valentine’s Day', 'Thanksgiving', 'Cyber Monday',
];

export function withPresets(saved: Festival[]) {
  const offers = [...saved];
  function add(name: string, percent = 15, days = 3) {
    if (saved.some(f => f.preset === name || f.name.trim().toLowerCase() === name.toLowerCase())) return;
    offers.push({ name, preset: name, percent, days, enabled: false, start: '', end: '' });
  }
  campaigns.forEach(([name, percent, days]) => add(name, percent, days));
  additional.forEach(name => add(name));
  return offers;
}

export function duration(f: Festival) {
  if (f.days !== undefined) return f.days;
  return Math.max(1, (Date.parse(f.end) - Date.parse(f.start)) / 86400000 + 1 || 1);
}

export function schedule(start: string, days: number) {
  const last = new Date(Date.parse(start) + (days - 1) * 86400000);
  const end = Number.isInteger(days) && days > 0 && Number.isFinite(last.getTime())
    ? last.toISOString().slice(0, 10) : '';
  return { start, days, end };
}
