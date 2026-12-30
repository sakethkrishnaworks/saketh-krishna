import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {database,loadRoute} from './test-support/routes';
import {sections,photos,validateSection,type Answers} from '../src/lib/dietIntake';

function answers(){
  const values:Answers={};
  for(const {fields} of sections)for(const f of fields)
    values[f.id]=f.options?.[0]??(f.type==='number'?'2':f.type==='time'?'07:30':'Example');
  return values;
}
test('Diet intake enforces conditional questions and exclusive None',()=>{
  const values=answers();
  assert.equal(sections.length,10);
  assert.ok(validateSection(1,{...values,digestion:'None, Gas'}));
  assert.equal(validateSection(1,{...values,digestion:'Acidity, Gas'}),'');
  assert.ok(validateSection(1,{...values,digestion:'Other',digestionDetails:''}));
  assert.ok(validateSection(3,{...values,days:'8'}));
  assert.equal(validateSection(3,{...values,steps:''}),'');
  assert.ok(validateSection(5,{...values,cravings:'Yes',crave:''}));
  assert.equal(validateSection(5,{...values,cravings:'No',crave:''}),'');
});
test('Paid diet intake protects drafts, verifies ownership and shares submitted photos with admins',async()=>{
  const db:any=database({purchases:[{id:'plan',user_id:'buyer',product_kind:'diet',status:'paid'}]});
  const admin={ok:false};
  const files=new Map<string,string|Buffer>();
  db.storage={from:(bucket:string)=>({
    list:async(path:string)=>({data:[...files.keys()].filter(k=>k.startsWith(bucket+'/'+path+'/')).map(k=>({name:k.split('/').pop()}))}),
    download:async(path:string)=>({data:new Blob([String(files.get(bucket+'/'+path))])}),
    upload:async(path:string,data:string|Buffer)=>{files.set(bucket+'/'+path,data);return {};},
    remove:async(paths:string[])=>{paths.forEach(p=>files.delete(bucket+'/'+p));return {};},
    createSignedUrl:async(path:string,ttl:number)=>{
      assert.equal(ttl,300);
      assert.ok(files.has('member-progress/'+path));
      return {data:{signedUrl:'private/'+path}};
    },
  })};
  const {GET,POST}=await loadRoute('app/api/member/diet-intake/route.ts',{db,admin});
  const url='https://example.com/api/member/diet-intake?purchase=plan';
  const headers={Authorization:'Bearer test-token'};
  const get=(review=false)=>GET(new Request(url+(review?'&review=1':''),{headers}));
  const post=(body:FormData)=>POST(new Request(url,{headers,method:'POST',body}));
  assert.equal((await GET(new Request(url))).status,401);
  const order=db.tables.purchases[0];
  for(const [key,value] of [['product_kind','consultation'],['status','pending'],['user_id','someone-else']]){
    const before=order[key];order[key]=value;
    assert.equal((await get()).status,403);
    assert.equal((await post(new FormData())).status,403);
    order[key]=before;
  }
  assert.equal((await get(true)).status,403);
  const form=new FormData();
  for(const [key,value] of Object.entries(answers()))form.set(key,value);
  form.set('step','9');
  assert.equal((await post(form)).status,400);
  form.set('consent','yes');
  assert.equal((await post(form)).status,200);
  assert.equal((await (await get()).json()).step,9);
  admin.ok=true;
  assert.deepEqual((await (await get(true)).json()).answers,{});
  form.set('submit','yes');
  assert.equal((await post(form)).status,400);
  const picture=await sharp({create:{width:4,height:4,channels:3,background:'orange'}}).jpeg().toBuffer();
  for(const name of Object.keys(photos))form.set(name,new Blob([new Uint8Array(picture)],{type:'image/jpeg'}),name+'.jpg');
  const result=await post(form);
  assert.equal(result.status,200);
  assert.equal((await result.json()).submitted,true);
  assert.equal((await post(form)).status,200);
  assert.equal([...files.keys()].filter(k=>k.endsWith('.jpg')).length,3);
  assert.ok([...files.keys()].some(k=>k.includes('admin-alerts/diet-')));
  assert.ok(![...files.keys()].some(k=>k.endsWith('draft.json')));
  const review=await get(true);
  assert.match(review.headers.get('cache-control'),/no-store/);
  const data=await review.json();
  assert.equal(data.answers.name,'Example');
  assert.equal(Object.keys(data.images).length,3);
  assert.deepEqual((await (await get()).json()).images,{});
});

test('Saketh booking unlocks intake without a store purchase, including verified guest recovery',async()=>{
  const db:any=database({training_bookings:[{
    id:'trn_paid',coach_id:'saketh',user_id:'buyer',client_email:'example@example.org',
    status:'confirmed',razorpay_payment_id:'pay_verified',deposit_amount:299,refund_status:'not_due'
  }]});
  const row=db.tables.training_bookings[0];
  const files=new Map<string,string>();
  db.storage={from:()=>({
    list:async(path:string)=>({data:[...files.keys()].filter(k=>k.startsWith(path+'/')).map(k=>({name:k.split('/').pop()}))}),
    upload:async(path:string,data:string)=>{files.set(path,data);return {};},
    download:async(path:string)=>({data:new Blob([files.get(path)!])})
  })};
  const admin={ok:false};
  const {GET,POST}=await loadRoute('app/api/member/diet-intake/route.ts',{db,admin});
  const url='https://example.org/api/member/diet-intake?booking=trn_paid';
  const headers={Authorization:'Bearer test-token'};
  const get=(review=false)=>GET(new Request(url+(review?'&review=1':''),{headers}));
  const form=new FormData();
  form.set('consent','yes');form.set('step','0');form.set('name','Private draft');
  const post=()=>POST(new Request(url,{method:'POST',headers,body:form}));
  assert.equal((await get()).status,200);
  assert.equal((await post()).status,200);
  assert.equal((await (await get()).json()).answers.name,'Private draft');
  assert.equal((await get(true)).status,403);
  admin.ok=true;
  assert.deepEqual((await (await get(true)).json()).answers,{});
  admin.ok=false;
  for(const [key,value] of [['coach_id','akash'],['status','pending_payment'],['status','cancelled'],['refund_status','refunded'],['razorpay_payment_id',null],['user_id','other']]){
    const original=row[key];row[key]=value;
    assert.equal((await get()).status,403);
    assert.equal((await post()).status,403);
    row[key]=original;
  }
  row.status='attended';
  assert.equal((await get()).status,200);
  row.user_id=null;
  const user={id:'guest',email:'example@example.org',email_confirmed_at:''};
  db.auth.getUser=async()=>({data:{user}});
  assert.equal((await get()).status,403);
  user.email_confirmed_at='verified';
  assert.equal((await get()).status,200);
  user.email='other@example.org';
  assert.equal((await get()).status,403);
});
