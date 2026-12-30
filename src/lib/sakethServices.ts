import {foodServices} from './defaultDietPlans';

export const serviceTitles = {
  'custom-diet-plan':'Custom Diet Plan',
  'student-budget':'Student Diet Plan',
  'meal-prep':foodServices[0].title,
  recipes:foodServices[1].title,
  restaurant:foodServices[2].title,
  diet: 'Diet plans',
  coaching: 'Ongoing nutrition coaching',
  sessions: 'Individual nutrition and cooking sessions',
  learn: 'Video courses and cookbooks',
  business: 'Restaurant and recipe consulting',
};

export type ServiceId = keyof typeof serviceTitles | `plan:${string}`;
export function dietInterest(plan:{id:string;title:string}):ServiceId{
  if(plan.id==='custom-diet-plan'||plan.id==='student-budget')return plan.id;
  return `plan:${plan.title.trim()}`;
}
export const serviceIds = Object.keys(serviceTitles) as ServiceId[];

export function parseServices(value: unknown, plans:ServiceId[]=[]): ServiceId[] | null {
  if (value === undefined) return [];
  const allowed = [...new Set([...serviceIds,...plans])];
  if (!Array.isArray(value) || value.length > allowed.length) return null;
  const selected = allowed.filter(id => value.includes(id));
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
    if(id.startsWith('plan:'))return id.slice(5);
    if (!(id in keys)) return serviceTitles[id as keyof typeof serviceTitles];
    const label = copy?.[keys[id as keyof typeof keys]];
    return typeof label === 'string' && label.trim() ? label.trim() : serviceTitles[id as keyof typeof serviceTitles];
  });
}

export function consultationTitle(title: string, services: ServiceId[], copy?: Record<string, unknown>) {
  return services.length ? title + ' · Interested in ' + serviceNames(services, copy).join(', ') : title;
}
