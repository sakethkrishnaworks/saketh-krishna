export type Coach='saketh'|'akash';
export type Choice={id:string;coach:Coach;title:string;duration:string;description:string;price:number;season?:{label:string;percent:number;original:number}};
export type Offer=Choice & {credit:number;message:string;sent:string};
export type Journey={
  id:string;client:string;coach:Coach;date:string;interest:string;credit:number;offer?:Offer;
  order?:string;purchase?:string;paid?:string;submitted?:string;member?:string;
  state?:string;program?:string;start?:string;end?:string;assigned?:boolean;
};
export type JourneyData={rows:Journey[];choices:Choice[];today:string;more:boolean};
export const labels={
  review:'Call completed',offer:'Plan ready',intake:'Questionnaire due',setup:'Ready for onboarding',
  build:'Plan setup',scheduled:'Scheduled',active:'Active',paused:'Paused',expired:'Ended'
};
export function phase(row:Journey,today:string):keyof typeof labels{
  if(row.offer&&!row.paid)return 'offer';
  if(row.paid&&row.coach==='saketh'&&!row.submitted)return 'intake';
  if(!row.member)return row.paid?'setup':'review';
  if(row.state==='paused')return 'paused';
  if(row.end&&row.end<today)return 'expired';
  if(!row.assigned)return 'build';
  return row.start&&row.start>today?'scheduled':'active';
}
export const money=(amount:number)=>'₹'+amount.toLocaleString('en-IN');
export function journeyTotals(rows:Journey[],today:string){
  const paid=rows.filter(r=>r.paid&&r.offer);
  return {
    paid:paid.length,net:paid.reduce((n,r)=>n+r.offer!.price-r.offer!.credit,0),
    active:rows.filter(r=>phase(r,today)==='active').length,
    awaiting:rows.filter(r=>phase(r,today)==='offer').length,
    credits:paid.reduce((n,r)=>n+r.offer!.credit,0)
  };
}
