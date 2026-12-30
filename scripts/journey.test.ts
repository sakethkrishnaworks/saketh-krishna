import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash,createHmac} from 'node:crypto';
import {database,loadRoute,paymentGateway} from './test-support/routes';
import {phase,journeyTotals} from '../src/lib/coachingJourney';
import {emptyPlan} from '../src/lib/fitness';

process.env.RAZORPAY_TEST_KEY_ID='rzp_test_isolated';
process.env.RAZORPAY_TEST_KEY_SECRET='isolated';
process.env.RESEND_API_KEY='test-only';
process.env.ADMIN_NOTIFICATION_EMAIL='staff@example.org';
for(const coach of ['saketh','akash']){
  test(coach+' follow-up • attendance → quote → verified payment → intake where needed → activation → programme',async()=>{
    const id='trn_examplebooking';
    const email='buyer@example.org';
    const db:any=database({training_bookings:[{id,client_name:'Example',client_email:email,session_date:'2026-01-01',
      coach_id:coach,user_id:'buyer',status:'confirmed',deposit_amount:299,refund_status:'not_due',razorpay_payment_id:'pay_call'}],
      dietplans:[{id:'diet123',price:5000,title:'Custom diet',period:'3 months'}]});
    db.auth.admin={getUserById:async()=>({data:{user:{id:'buyer',email}}})};
    const files=new Map<string,string>();
    db.storage={from:()=>({
      list:async(folder:string)=>({data:[...files.keys()].filter(k=>k.startsWith(folder+'/')).map(k=>({name:k.split('/').pop()}))}),
      download:async(path:string)=>({data:new Blob([files.get(path)!])}),
      upload:async(path:string,value:string)=>{
        if(files.has(path))return {error:{statusCode:'409'}};
        files.set(path,value);return {};
      }
    })};
    const admin={ok:false,userId:'staff'};
    const deliveries=new Set<string>();
    const gateway=paymentGateway();
    const fixtures={db,gateway,admin,send:async(_message:any,opts:any)=>{deliveries.add(opts.idempotencyKey);return {error:null};}};
    const route=await loadRoute('app/api/coaching/route.ts',fixtures);
    const verify=await loadRoute('app/api/verify-payment/route.ts',fixtures);
    const activate=await loadRoute('app/api/admin/members/route.ts',fixtures);
    const url='https://example.org/api/coaching';
    const headers={Authorization:'Bearer test-token'};
    const post=(body:object)=>new Request(url,{method:'POST',headers,body:JSON.stringify(body)});
    const rows=async()=> (await (await route.GET(new Request(url,{headers}))).json()).rows;
    const diet=coach==='saketh';
    const plan=diet?'diet123':'ak-pro3',price=diet?5000:15999;
    const send=(changes={})=>route.POST(post({action:'recommend',id,plan,price,credit:true,applied:299,message:'Welcome',...changes}));
    assert.equal((await route.GET(new Request(url+'?admin=1',{headers}))).status,403);
    assert.equal((await send()).status,403);
    admin.ok=true;
    assert.equal((await send()).status,403);
    db.tables.training_bookings[0].status='attended';
    const choices=async()=> (await (await route.GET(new Request(url+'?admin=1',{headers}))).json()).choices.filter((p:any)=>p.coach==='saketh');
    assert.deepEqual((await choices()).map((p:any)=>p.id),['diet123']);
    if(diet){
      db.tables.dietplans=[];
      const defaults=await choices();
      assert.equal(defaults.length,14);
      assert.equal(defaults.find((p:any)=>p.id==='custom-diet-plan').price,3999);
      assert.equal((await send({plan:'custom-diet-plan',price:1})).status,409);
      db.tables.dietplans=[{id:'diet123',price:5000,title:'Custom diet',period:'3 months'}];
    }
    assert.equal((await send({price:1})).status,409);
    assert.equal((await send({plan:diet?'ak-pro3':'diet123'})).status,400);
    assert.equal((await send()).status,200);
    assert.equal((await send()).status,409);
    const today='2026-01-03';
    const [row]=await rows();
    assert.equal(phase(row,today),'offer');
    const setup=()=>activate.POST(post({consultationId:id,email,startsOn:today,programTitle:'Coaching'}));
    assert.equal((await setup()).status,409);
    const checkout=()=>route.POST(post({action:'checkout',id,sent:row.offer.sent,amount:1}));
    db.tables.training_bookings[0].user_id='someone-else';
    assert.equal((await checkout()).status,403);
    db.tables.training_bookings[0].user_id='buyer';
    const order=await (await checkout()).json();
    assert.equal(order.amount,(price-299)*100);
    assert.equal((await (await checkout()).json()).order_id,order.order_id);
    const payment=gateway.capture(order.order_id);
    const signature=createHmac('sha256','isolated').update(order.order_id+'|'+payment).digest('hex');
    const callback=()=>verify.POST(post({razorpay_order_id:order.order_id,razorpay_payment_id:payment,razorpay_signature:signature}));
    assert.equal((await callback()).status,200);
    assert.equal((await callback()).status,200);
    assert.equal((await checkout()).status,409);
    assert.equal(db.tables.purchases.length,1);
    assert.equal(db.tables.purchases[0].title,row.offer.title);
    assert.equal(journeyTotals(await rows(),today).net,price-299);
    if(diet){
      assert.equal(phase((await rows())[0],today),'intake');
      assert.equal((await setup()).status,409);
      const key=createHash('sha256').update(db.tables.purchases[0].id).digest('hex');
      files.set('diet-intakes/'+key+'/submitted.json','{}');
    }
    assert.equal(phase((await rows())[0],today),'setup');
    assert.equal((await setup()).status,201);
    assert.equal(phase((await rows())[0],today),'build');
    files.set('plans/buyer/plan.json',JSON.stringify({...emptyPlan,ends:'2026-04-02',mealPlan:diet?'Meal schedule':'',exercises:diet?[]:[{day:2,title:'Example'}]}));
    const [active]=await rows();
    assert.equal(phase(active,today),'active');
    assert.equal(phase(active,'2026-04-03'),'expired');
    db.tables.coaching_members[0].consultation_id='trn_previouscoach';
    files.set('plans/buyer/plan.json',JSON.stringify({...emptyPlan,ends:'2026-04-02',mealPlan:diet?'':'Existing meals',exercises:diet?[{day:2,title:'Existing training'}]:[]}));
    const [shared]=await rows();
    assert.equal(shared.member,'buyer');
    assert.equal(phase(shared,today),'build');
    assert.equal(db.tables.coaching_members.length,1);
    assert.ok(deliveries.size>=3);
    assert.ok(files.has('admin-alerts/journey-'+order.order_id+'.json'));
  });
}
