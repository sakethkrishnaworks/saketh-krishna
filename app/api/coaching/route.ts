import {planOffer,seasonalPrice} from '../../../src/lib/promo';
import {DEFAULT_DIET_PLANS} from '../../../src/lib/defaultDietPlans';
import Razorpay from 'razorpay';
import {createHash} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import {authenticateMember,memberError,MEMBER_PRIVATE_HEADERS as headers} from '../../../src/lib/memberServer';
import {requireAdmin} from '../../../src/lib/serverAuth';
import {memberToday} from '../../../src/lib/memberProgress';
import {plans,prices} from '../../../src/lib/akApplication';
import {coachingUpdate} from '../../../src/lib/email';
import {paymentKeys} from '../../../src/lib/razorpayServer';
import {cartNotes} from '../../../src/lib/orderNotes';
import type {Choice,Journey,Offer} from '../../../src/lib/coachingJourney';
import type {Plan} from '../../../src/lib/fitness';
import {validFee} from '../../../src/lib/consultation';

const json=(data:unknown)=>Response.json(data,{headers});
const unavailable=()=>memberError('Coaching details are unavailable. Refresh to retry.',503);
type Booking={id:string;client_name:string;user_id:string|null;client_email:string;session_date:string;package_title:string;
  coach_id:string;package_id:string;deposit_amount:number;refund_status:string;razorpay_payment_id:string};
type Order={id:string;buyer:string;key:string;amount:number};
const coach=(b:Booking)=>b.coach_id==='saketh'||(!b.coach_id&&b.package_id==='saketh-consultation')?'saketh':'akash';
const credit=(b:Booking)=>b.razorpay_payment_id&&b.refund_status==='not_due'&&validFee(Number(b.deposit_amount))?Number(b.deposit_amount):0;

async function catalog(db:SupabaseClient):Promise<Choice[]>{
  const [diet,site]=await Promise.all([db.from('dietplans').select('id,title,price,period,description'),
    db.from('site_content').select('content').eq('key','site').maybeSingle()]);
  if(diet.error||site.error)throw Error();
  const dietPlans = diet.data.length ? diet.data : DEFAULT_DIET_PLANS;
  const campaign=planOffer(site.data?.content?.festivals ?? []);
  const rates=prices(site.data?.content?.pages?.Application);
  return [
    ...dietPlans.filter(p=>Number(p.price)>0&&p.title).map(p=>({id:p.id,title:p.title,coach:'saketh' as const,
      description:p.description||'',duration:p.period||'',...seasonalPrice(Number(p.price),campaign)})),
    ...(Object.keys(plans) as (keyof typeof plans)[]).map(k=>({id:'ak-'+k,coach:'akash' as const,
      title:plans[k][0],duration:plans[k][0].split(' · ')[1],description:plans[k][1],...seasonalPrice(Number(rates[k]),campaign)}))
  ];
}
function store(db:SupabaseClient){
  const bucket=db.storage.from('coaching-private');
  async function read<T>(folder:string,name:string):Promise<T|undefined>{
    const list=await bucket.list(folder,{search:name});
    if(list.error)throw list.error;
    if(!list.data.some(f=>f.name===name))return;
    const file=await bucket.download(folder+'/'+name);
    if(!file.data)throw Error();
    return JSON.parse(await file.data.text());
  }
  return {read,write:(path:string,value:unknown)=>bucket.upload(path,JSON.stringify(value),
    {contentType:'application/json',cacheControl:'0',upsert:false})};
}
async function details(db:SupabaseClient,b:Booking,admin:boolean,viewer:string):Promise<Journey>{
  const {read}=store(db);
  const folder='followup/'+b.id;
  const offer=await read<Offer>(folder,'offer.json');
  const order=offer?await read<Order>(folder,'order.json'):undefined;
  if(order&&!admin&&order.buyer!==viewer)throw Error();
  const row:Journey={id:b.id,client:b.client_name,coach:coach(b),date:b.session_date,
    interest:b.package_title,credit:credit(b),offer,order:order?.id};
  if(order){
    const paid=await db.from('purchases').select('id,purchased_at').eq('razorpay_order_id',order.id)
      .eq('user_id',order.buyer).eq('status','paid').maybeSingle();
    if(paid.error)throw paid.error;
    if(paid.data){
      row.purchase=paid.data.id;row.paid=paid.data.purchased_at;
      if(row.coach==='saketh'){
        const key=createHash('sha256').update(paid.data.id).digest('hex');
        const result=await db.storage.from('coaching-private').list('diet-intakes/'+key);
        if(result.error)throw result.error;
        if(result.data.some(f=>f.name==='submitted.json'))row.submitted='received';
      }
    }
  }
  const members=db.from('coaching_members').select('*');
  const linked=await (row.paid&&order?members.eq('user_id',order.buyer):members.eq('consultation_id',b.id)).maybeSingle();
  if(linked.error)throw linked.error;
  const m=linked.data;
  if(m&&(admin||m.user_id===viewer)){
    row.member=m.user_id;row.program=m.program_title;row.start=m.starts_on;row.state=m.status;
    const plan=await read<Plan>('plans/'+m.user_id,'plan.json');
    row.end=plan?.ends;
    row.assigned=!!plan&&(row.coach==='akash'?plan.exercises.length>0:!!plan.mealPlan?.trim());
  }
  return row;
}

export async function GET(req:Request){
  try{
    const auth=await authenticateMember(req);
    if(auth.ok===false)return auth.error;
    const {db,user}=auth;
    const params=new URL(req.url).searchParams;
    const admin=params.has('admin');
    if(admin&&!(await requireAdmin(req)).ok)return memberError('Administrator access required.',403);
    const offset=Number(params.get('offset')||0);
    if(!Number.isSafeInteger(offset)||offset<0)return memberError('Invalid page.');
    const query=()=>db.from('training_bookings').select('*').eq('status','attended')
      .order('session_date',{ascending:false}).order('id',{ascending:false});
    const [linked,guest,choices]=await Promise.all([
      admin?query().range(offset,offset+20):query().eq('user_id',user.id).limit(30),
      !admin&&user.email_confirmed_at&&user.email?query().is('user_id',null).eq('client_email',user.email.trim().toLowerCase()).limit(30):null,
      admin?catalog(db):[]]);
    if(linked.error||guest?.error)throw Error();
    const bookings:Booking[]=[...linked.data,...(guest?.data||[])].sort((a,b)=>b.session_date.localeCompare(a.session_date));
    const more=admin&&bookings.length>20;
    if(more)bookings.pop();
    const rows:Journey[]=[];
    for(let i=0;i<bookings.length;i+=6)
      rows.push(...await Promise.all(bookings.slice(i,i+6).map(b=>details(db,b,admin,user.id))));
    return json({rows,choices,more,today:memberToday()});
  }catch{return unavailable();}
}

export async function POST(req:Request){
  try{
    const auth=await authenticateMember(req);
    if(auth.ok===false)return auth.error;
    const {db,user}=auth;
    const body=await req.json().catch(()=>null);
    if(!/^trn_[a-z0-9-]+$/i.test(body?.id))return memberError('Select an attended consultation.');
    const admin=body.action==='recommend';
    if(admin&&!(await requireAdmin(req)).ok)return memberError('Administrator access required.',403);
    const {data:b,error}=await db.from('training_bookings').select('*').eq('id',body.id).eq('status','attended').maybeSingle();
    if(error)return unavailable();
    if(!b||(!admin&&b.user_id!==user.id&&!(b.user_id===null&&user.email_confirmed_at&&user.email&&
      user.email.trim().toLowerCase()===b.client_email?.trim().toLowerCase())))return memberError('Attended consultation required.',403);
    const folder='followup/'+b.id;
    const {read,write}=store(db);
    if(admin){
      const member=await db.from('coaching_members').select('user_id').eq('consultation_id',b.id).maybeSingle();
      if(member.error)return unavailable();
      if(member.data)return memberError('This consultation already has a programme.',409);
      const choice=(await catalog(db)).find(p=>p.id===body.plan&&p.coach===coach(b));
      if(!choice||typeof body.message!=='string'||body.message.length>600)return memberError('Check the selected plan and note.');
      const applied=body.credit===true?credit(b):0;
      if(choice.season?.label!==body.season || choice.price!==body.price||body.applied!==applied||choice.price-applied<1)
        return memberError('Check the current price and consultation credit.',409);
      const offer:Offer={...choice,credit:applied,message:body.message.trim(),sent:new Date().toISOString()};
      const saved=await write(folder+'/offer.json',offer);
      if(saved.error)return String(saved.error.statusCode)==='409'?memberError('A recommendation already exists. Refresh the list.',409):unavailable();
      const email=await coachingUpdate(b.client_email||'','Your coaching recommendation is ready',
        'Review your plan, consultation credit and payment details in My training.',b.id+'-offer').catch(()=>({sent:false}));
      return json({saved:true,email:email.sent});
    }
    if(body.action!=='checkout')return memberError('Unknown action.');
    const offer=await read<Offer>(folder,'offer.json');
    if(!offer||offer.sent!==body.sent||offer.coach!==coach(b)||offer.credit>credit(b))
      return memberError('Refresh to review the latest recommendation.',409);
    const {keyId:key_id,keySecret:key_secret}=paymentKeys();
    if(!key_id||!key_secret)return memberError('Payments are unavailable.',503);
    const gateway=new Razorpay({key_id,key_secret});
    let order=await read<Order>(folder,'order.json');
    if(!order){
      const prior=await db.from('purchases').select('id').eq('user_id',user.id).eq('product_id',offer.id)
        .eq('product_kind',offer.coach==='saketh'?'diet':'coaching').eq('status','paid').gte('purchased_at',b.session_date).limit(1);
      if(prior.error)return unavailable();
      if(prior.data?.length)return memberError('This plan is already in your library. Share your order reference with your coach.',409);
      const amount=Math.round((offer.price-offer.credit)*100);
      const lines=cartNotes([{kind:offer.coach==='saketh'?'diet':'coaching',id:offer.id,price:offer.price,quantity:1}]);
      if(!lines||amount<100)return memberError('Invalid plan.');
      const created=await gateway.orders.create({amount,currency:'INR',notes:{
        ...lines,user_id:user.id,followup:b.id,plan_title:offer.title.slice(0,120),
        discount:String(offer.credit),total:String(amount/100),subtotal:String(offer.price)}});
      order={id:created.id,buyer:user.id,key:key_id,amount};
      // Only the winning order can reach checkout, including concurrent tabs.
      const saved=await write(folder+'/order.json',order);
      if(saved.error)return memberError('Checkout already started or unavailable. Refresh before retrying.',409);
    }else{
      if(order.buyer!==user.id||order.key!==key_id)return memberError('Contact support about this order.',409);
      const current=await gateway.orders.fetch(order.id);
      if(current.status==='paid'||Number(current.amount_paid)>0)return memberError('Payment received. Refresh your dashboard instead of paying again.',409);
    }
    return json({key:key_id,amount:order.amount,order_id:order.id,currency:'INR'});
  }catch{return unavailable();}
}
