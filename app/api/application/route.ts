import Razorpay from 'razorpay';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { authenticateMember, memberError, MEMBER_PRIVATE_HEADERS as headers } from '../../../src/lib/memberServer';
import { requireAdmin } from '../../../src/lib/serverAuth';
import { createServerClient } from '../../../src/lib/serverSupabase';
import { paymentKeys } from '../../../src/lib/razorpayServer';
import { fulfillApplication } from '../../../src/lib/fulfillApplication';

export async function POST(req:Request) {
  const auth=await authenticateMember(req);
  if(auth.ok===false) return auth.error;
  const body=await req.json().catch(()=>null);
  if(!body || typeof body!=='object') return memberError('Invalid request.');
  const {keyId:key_id,keySecret:key_secret}=paymentKeys();
  if(!key_id||!key_secret) return memberError('Registration payments are unavailable.',503);
  const gateway=new Razorpay({key_id,key_secret});
  const {db,user}=auth;
  try {
    if(body.razorpay_order_id) {
      const {razorpay_order_id:id,razorpay_payment_id:pid,razorpay_signature:sig}=body;
      if(!/^order_[a-z0-9]+$/i.test(id)||!/^pay_[a-z0-9]+$/i.test(pid)||!/^[a-f0-9]{64}$/.test(sig) ||
        !timingSafeEqual(Buffer.from(createHmac('sha256',key_secret).update(id+'|'+pid).digest('hex')),Buffer.from(sig))) return memberError('Invalid payment.',403);
      const result=await fulfillApplication(db,gateway,id,pid,user.id);
      return result.ok ? Response.json(result,{headers}) : memberError('Payment confirmation pending.',result.status);
    }
    return memberError('Start your application at /coaching.',410);
  } catch {
    return memberError('Registration service unavailable. Please retry later.',503);
  }
}

export async function GET(req:Request) {
  const auth=await requireAdmin(req);
  if(!auth.ok) return memberError(auth.message,auth.status);
  try {
    const db=createServerClient(true)!;
    const bucket=db.storage.from('coaching-private');
    const booking=new URL(req.url).searchParams.get('booking');
    if(booking){
      if(!/^trn_[a-f0-9-]{36}$/i.test(booking)) return memberError('Invalid booking.');
      const {data,error}=await db.from('training_bookings').select('status,coach_id').eq('id',booking).maybeSingle();
      if(error||data?.coach_id!=='akash'||!['confirmed','attended'].includes(data.status))
        return memberError('No confirmed application.',404);
      const file=await bucket.download('coaching-applications/'+booking+'.json');
      if(!file.data) return memberError('Application unavailable.',404);
      return Response.json(JSON.parse(await file.data.text()),{headers});
    }
    const offset=Math.max(0,Number(new URL(req.url).searchParams.get('offset'))||0);
    const {data,error}=await bucket.list('ak-paid',{offset,limit:11,sortBy:{column:'created_at',order:'desc'}});
    if(error) throw error;
    const rows=await Promise.all(data.slice(0,10).map(async row=>{
      const file=await bucket.download('ak-paid/'+row.name);
      if(!file.data) throw file.error;
      return JSON.parse(await file.data.text());
    }));
    return Response.json({rows,more:data.length>10},{headers});
  } catch {return memberError('Applications unavailable.',503);}
}
