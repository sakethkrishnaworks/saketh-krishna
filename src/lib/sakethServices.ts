export const serviceTitles = {
  diet: 'Diet plans',
  coaching: 'Ongoing nutrition coaching',
  sessions: 'Individual nutrition and cooking sessions',
  learn: 'Video courses and cookbooks',
  business: 'Restaurant and recipe consulting',
};

export type ServiceId = keyof typeof serviceTitles;
export const serviceIds = Object.keys(serviceTitles) as ServiceId[];

export function parseServices(value: unknown): ServiceId[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > serviceIds.length) return null;
  const selected = serviceIds.filter(id => value.includes(id));
  return selected.length === value.length ? selected : null;
}

// The booking's title snapshot travels to the dashboard, exports and emails.
// Keep package_id and the payment gateway description independent of interests.
const keys = {
  diet: 'dietPlans', coaching: 'coachingTitle', sessions: 'sessionTitle',
  learn: 'learningTitle', business: 'businessTitle',
} as const;

export function serviceNames(services: ServiceId[], copy?: Record<string, unknown>) {
  return services.map(id => {
    const label = copy?.[keys[id]];
    return typeof label === 'string' && label.trim() ? label.trim() : serviceTitles[id];
  });
}

export function consultationTitle(title: string, services: ServiceId[], copy?: Record<string, unknown>) {
  return services.length ? title + ' · Interested in ' + serviceNames(services, copy).join(', ') : title;
}
