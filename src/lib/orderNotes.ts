export const KIND_TABLES: Record<string, string> = {
  cookbook: 'cookbooks',
  diet: 'dietplans',
  coaching: 'coaching_plans',
  consultation: 'consultations',
  course: 'courses',
};

type Line = { id: string; kind: string; price: number; quantity: number };

// Razorpay supports 15 notes of 256 characters. Seven are reserved for order metadata.
export function cartNotes(items: Line[]) {
  const lines = items.map(({ id, kind, price, quantity }) => [id, kind, price, quantity]);
  const parts = Buffer.from(JSON.stringify(lines)).toString('base64url').match(/.{1,256}/g)!;
  if (parts.length > 8) return null;
  return Object.fromEntries(parts.map((part, i) => ['lines' + i, part]));
}

export function readCart(notes: Record<string, unknown>) {
  // In-flight orders created before the compact format retain their full snapshot.
  if (typeof notes.cart === 'string') return JSON.parse(notes.cart);
  let encoded = '';
  for (let i = 0; i < 8 && typeof notes['lines' + i] === 'string'; i++) encoded += notes['lines' + i];
  const lines = JSON.parse(Buffer.from(encoded, 'base64url').toString());
  return lines.map(([id, kind, price, quantity]: unknown[]) => ({
    id, kind, price, quantity, title: id, image: null, pdf_url: null,
  }));
}
