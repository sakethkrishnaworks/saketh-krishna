import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {database,loadRoute,paymentGateway} from './test-support/routes';
import {questions,parseApplication} from '../src/lib/akApplication';

const form={name:'Test',phone:'9999999999',email:'test@example.com',location:'Chennai',
  height:'175',weight:'70.5',age:'26',plan:'pro3',consent:'yes',price:'15999',fee:'299',
  ...Object.fromEntries(Object.entries(questions).map(([key,values])=>[key,values[1]]))};

test('AK application matches brochure prices and validates choices',()=>{
  for(const [plan,price] of Object.entries({strength1:'7999',pro3:'15999',elite6:'24999',premium3:'24999',premium6:'49000'}))
    assert.equal(parseApplication({...form,plan})?.price,price);
  for(const bad of [{time:'10:00 PM'},{consent:''},{goal:''},{weight:'-5'},{plan:'fake'}])
    assert.equal(parseApplication({...form,...bad}),null);
});

for (const signedIn of [true,false]) test(`AK application with admin-only answers (${signedIn?'member':'guest'})`,async()=>{
  process.env.RAZORPAY_TEST_KEY_ID='rzp_test_dummy';
  process.env.RAZORPAY_TEST_KEY_SECRET='mock';
  const day=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
  const db:any=database({site_content:[{key:'site',content:{consultationFee:500}}],
    training_slots:[{id:day+'_0900',slot_date:day,slot_time:'09:00',status:'open',coach_id:'akash'}]});
  const files=new Map<string,string>();
  db.storage={from:()=>({
    upload:async(path:string,value:string)=>{files.set(path,value);return {};},
    download:async(path:string)=>({data:new Blob([files.get(path)!])}),
  })};
  const gateway=paymentGateway();
  const admin={ok:false,status:403,message:'Denied'};
  const fixtures={db,admin,gateway};
  const create=await loadRoute('app/api/training/create-order/route.ts',fixtures);
  const verify=await loadRoute('app/api/training/verify/route.ts',fixtures);
  const {GET,POST}=await loadRoute('app/api/application/route.ts',fixtures);
  const url='https://example.com/api/application';
  const request=(body:unknown)=>new Request(url,{method:'POST',body:JSON.stringify(body),headers:signedIn?{Authorization:'Bearer test-token'}:{}});
  const body={name:form.name,email:form.email,phone:form.phone,application:form,packageId:'ak-pro3',coachId:'akash',time:'09:00',date:day,expectedFee:299};
  assert.equal((await POST(request(form))).status,signedIn?410:401);
  assert.equal((await create.POST(request({...body,application:null}))).status,400);
  assert.equal((await create.POST(request({...body,expectedFee:1}))).status,409);
  assert.equal((await create.POST(request({...body,application:{...form,price:'1'}}))).status,409);
  const response=await create.POST(request(body));
  assert.equal(response.status,200);
  const order=await response.json();
  assert.equal(order.amount,29900);
  const get=()=>GET(new Request(url+'?booking='+order.booking_id));
  assert.equal((await get()).status,403);
  admin.ok=true;
  assert.equal((await get()).status,404);
  const id=gateway.capture(order.order_id);
  const callback={bookingId:order.booking_id,razorpay_order_id:order.order_id,razorpay_payment_id:id,
    razorpay_signature:createHmac('sha256','mock').update(order.order_id+'|'+id).digest('hex')};
  for(let i=0;i<2;i++)assert.equal((await verify.POST(request(callback))).status,200);
  assert.equal(db.tables.training_bookings.length,1);
  assert.equal(db.tables.training_bookings[0].user_id,signedIn?'buyer':null);
  assert.equal(db.tables.training_bookings[0].client_email,form.email.toLowerCase());
  assert.equal(db.tables.training_slots[0].status,'booked');
  assert.equal((await (await get()).json()).answers.weight,form.weight);
});

test('Akash accepts one to three distinct challenges, including the longest choices',()=>{
  const choices=questions.challenge.slice(1).sort((a,b)=>b.length-a.length);
  for(const count of [1,2,3]){
    const challenge=choices.slice(0,count).join(' · ');
    assert.equal(parseApplication({...form,challenge})?.answers.challenge,challenge);
  }
  for(const values of [[],choices.slice(0,4),[choices[0],choices[0]],['invented']])
    assert.equal(parseApplication({...form,challenge:values.join(' · ')}),null);
});
