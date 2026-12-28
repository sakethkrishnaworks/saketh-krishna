import type {SupabaseClient} from '@supabase/supabase-js';
import {daysLeft,validPlan,type Plan} from './fitness';
import {memberToday} from './memberProgress';

export function reminderDue(plan:Plan,today:string){
  const remaining=daysLeft(plan.ends,today);
  return validPlan(plan) && plan.emailReminder!==false && remaining!==null && remaining>=0 && remaining<=plan.remind;
}

export interface RenewalDetails {
  name: string;
  program: string;
  starts: string;
  coach: string;
  preview?: boolean;
}
export type Deliver=(address:string,end:string,key:string,details:RenewalDetails)=>Promise<boolean>;
export async function sendRenewals(db:SupabaseClient,page:number,deliver:Deliver,today=memberToday()){
  const size=12;
  const {data,error}=await db.from('coaching_members').select('user_id,starts_on,display_name,program_title')
    .eq('status','active').lte('starts_on',today).order('user_id').range(page*size,page*size+size);
  if(error)throw error;
  const bucket=db.storage.from('coaching-private');
  let sent=0,failed=0;
  for(const {user_id:id,display_name,program_title,starts_on} of data.slice(0,size)){
    try{
      const folder='plans/'+id;
      const listed=await bucket.list(folder);
      if(listed.error)throw listed.error;
      if(!listed.data.some(f=>f.name==='plan.json'))continue;
      const planFile=await bucket.download(folder+'/plan.json');
      if(planFile.error)throw planFile.error;
      const plan:Plan=JSON.parse(await planFile.data.text());
      if(!reminderDue(plan,today))continue;
      const marker=plan.ends+'.json';
      const previous=await bucket.list('renewals/'+id,{search:marker});
      if(previous.error)throw previous.error;
      if(previous.data.some(f=>f.name===marker))continue;
      // Use only the current verified address, never a stale signup snapshot.
      const account=await db.auth.admin.getUserById(id);
      if(account.error)throw account.error;
      const user=account.data.user;
      if(!user?.email_confirmed_at || !user.email)continue;
      const details={name:display_name,program:program_title,starts:starts_on,coach:plan.coach};
      if(!await deliver(user.email,plan.ends,'renewal/'+id+'/'+plan.ends,details)){failed++;continue;}
      const saved=await bucket.upload('renewals/'+id+'/'+marker,JSON.stringify({sentOn:today}),{contentType:'application/json',upsert:false});
      if(saved.error)throw saved.error;
      sent++;
    }catch{failed++;}
  }
  return {sent,failed,more:data.length>size};
}
