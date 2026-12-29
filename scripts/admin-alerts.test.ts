import test from 'node:test';
import assert from 'node:assert/strict';
import { database, loadRoute } from './test-support/routes';

test('registered admins get branded alerts, inbox requires admin, replay is idempotent',async()=>{
  process.env.RESEND_API_KEY='test-only';
  process.env.ADMIN_NOTIFICATION_EMAIL='one@example.com';
  const db:any=database({admins:[{email:'ONE@example.com'},{email:'two@example.com'}]});
  const files=new Map<string,string>();
  db.storage={from:()=>({
    upload:async(path:string,value:string)=>{
      if(files.has(path))return {error:{statusCode:'409'}};
      files.set(path,value);return {};
    },
    list:async()=>({data:Array.from(files.keys(),path=>({name:path.split('/')[1],created_at:new Date().toISOString()}))}),
    download:async(path:string)=>({data:new Blob([files.get(path)!])}),
  })};
  const deliveries=new Map<string,any>();
  const admin={ok:false,status:403,message:'Denied'};
  const fixtures={db,admin,send:async(message:any,options:any)=>{
    deliveries.set(options.idempotencyKey,message);return {error:null};
  }};
  const {notifyAdmins}=await loadRoute('src/lib/adminAlerts.ts',fixtures);
  for(const kind of ['cookbook','cookbook','ticket','reply','consultation']){
    await notifyAdmins(db,{kind,id:'test',summary:'<example>',booking:{
      id:'test',clientName:'Test',date:'2026-12-18',time:'10:00',packageTitle:'Test',depositAmount:500,phone:'123'
    }});
  }
  assert.equal(deliveries.size,4);
  for(const email of deliveries.values()){
    assert.deepEqual(email.to,['one@example.com','two@example.com']);
    assert.match(email.html,/brand\/icon-192.png/);
    assert.ok(!email.html.includes('<example>'));
  }
  const {GET}=await loadRoute('app/api/admin/notifications/route.ts',fixtures);
  const req=new Request('https://example.com/api/admin/notifications?details=1');
  assert.equal((await GET(req)).status,403);
  admin.ok=true;
  const response=await GET(req);
  assert.match(response.headers.get('Cache-Control'),/no-store/);
  const {alerts}=await response.json();
  assert.equal(alerts.length,4);
  assert.ok(alerts.every((item:any)=>item.summary==='<example>'));
});
