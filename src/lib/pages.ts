import type { ActiveTab } from '../types';

export const paths: Record<ActiveTab,string> = {
  home:'/', calculator:'/health-calculator', cookbooks:'/cookbooks', training:'/coaching', confirmation:'/coaching/confirmation', about:'/coaches',
  testimonials:'/testimonials', coaching:'/programs', services:'/services', resources:'/resources',
  dashboard:'/account/training', library:'/account/library', billing:'/account/billing', support:'/support',
  workouts:'/account/workouts', nutrition:'/account/nutrition', messages:'/account/messages',
  membership:'/account/membership', reports:'/account/reports', tickets:'/account/tickets', admin:'/admin',
};
export const adminPages = ['overview','users','members','inbox','fitness','content','cookbooks','training','dietPlans','schedules','services','subscribers','settings','preview'];
export const fitnessPages = ['workouts','nutrition','messages','membership','reports','tickets'] as const;
export type FitnessPage = typeof fitnessPages[number];
export function pageAt(path: string): ActiveTab {
  if(path.startsWith('/admin/')) return 'admin';
  return (Object.keys(paths) as ActiveTab[]).find(key=>paths[key]===path) ?? 'home';
}
export function changePath(path:string,replace=false) {
  if (location.pathname===path && !new URLSearchParams(location.search).has('account')) return;
  const url=new URL(location.href);
  url.pathname=path;
  url.searchParams.delete('account');
  url.searchParams.delete('coach');
  url.searchParams.delete('service');
  url.hash='';
  if(replace) history.replaceState(null,'',url);
  else history.pushState(null,'',url);
}
