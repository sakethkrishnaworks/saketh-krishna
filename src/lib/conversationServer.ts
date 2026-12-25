import {createHmac} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';

// Topics only carry a change hint. Clients must still authenticate to read any data.
export function liveTopic(area:string,recipient:string){
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!key)return '';
  return 'fk-'+createHmac('sha256',key).update('conversation:v1:'+area+':'+recipient).digest('hex');
}
export async function notifyConversation(db:SupabaseClient,area:string,id:string){
  if(!db.channel)return;
  const topics=[liveTopic(area,id),liveTopic(area,'inbox')].filter(Boolean);
  const results=await Promise.allSettled(topics.map(async topic=>{
    const result=await db.channel(topic).httpSend('changed',{changed:true},{timeout:2500});
    if(!result.success)throw Error('Broadcast unavailable');
  }));
  if(results.some(r=>r.status==='rejected'))console.warn('Conversation saved. Live update unavailable.');
}
