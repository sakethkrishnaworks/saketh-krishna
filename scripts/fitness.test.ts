import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {database,loadRoute} from './test-support/routes';
import {emptyPlan,monthlyStats,daysLeft} from '../src/lib/fitness';
import {memberToday} from '../src/lib/memberProgress';
import {paths,pageAt} from '../src/lib/pages';

test('every page has a unique path',()=>{
  for(const [page,path] of Object.entries(paths))assert.equal(pageAt(path),page);
});
test('coach assignment → member logs → report → conversation and ticket resolution',async()=>{
  const id=randomUUID(),today=memberToday();
  const db:any=database({coaching_members:[{user_id:id,status:'active',starts_on:'2020-01-01',program_title:'QA'}],member_weights:[]});
  db.auth.getUser=async()=>({data:{user:{id}}});
  const objects=new Map<string,string>();
  const bucket={
    async list(folder:string,{limit}:any){return {data:[...objects.keys()].filter(f=>f.startsWith(folder+'/')).sort().reverse().slice(0,limit).map(f=>({name:f.slice(folder.length+1)}))};},
    async upload(path:string,text:string){objects.set(path,text);return {};},
    async download(path:string){return {data:new Blob([objects.get(path)!])};},
  };
  const live=process.env.FK_STORAGE_QA==='true';
  const storage=live?createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!).storage.from('coaching-private'):null;
  const uploaded=new Set<string>();
  db.storage={from:()=>storage?{
    list:storage.list.bind(storage),download:storage.download.bind(storage),
    upload:(path:string,value:string,options:any)=>{assert.ok(path.includes('/'+id+'/'));uploaded.add(path);return storage.upload(path,value,options);}
  }:bucket};
  const admin={ok:false};
  const route=await loadRoute('app/api/fitness/[area]/route.ts',{db,admin});
  const run=async(area:string,body?:object,coach=false,expected=200)=>{
    const response=await route[body?'POST':'GET'](new Request('https://example.com/api/fitness/'+area+(coach?'?member='+id:''),{
      headers:{authorization:'Bearer test-token'},method:body?'POST':'GET',body:JSON.stringify(body)
    }),{params:Promise.resolve({area})});
    const result=await response.json();
    assert.equal(response.status,expected,area+' '+(result.error||''));
    return result;
  };
  try{
    const plan={...emptyPlan,ends:today,calories:2200,exercises:[{title:'Example',day:new Date(today).getUTCDay(),details:'QA',video:'https://youtu.be/example'}]};
    await run('membership',{plan},false,403);
    await run('membership',undefined,true,403);
    admin.ok=true;
    await run('membership',{plan:{...plan,exercises:[{...plan.exercises[0],video:'javascript:alert(1)'}]}},true,400);
    await run('membership',{plan},true);
    assert.equal((await run('membership')).plan.calories,2200);
    assert.equal(daysLeft(plan.ends,today),0);
    await run('workouts',{date:today,done:true});
    const entry={date:today,meals:'QA',calories:1500,protein:90,water:1600};
    await run('nutrition',{...entry,water:-1},false,400);
    await run('nutrition',entry);
    await run('nutrition',{...entry,water:2000});
    const stats=monthlyStats(await run('reports',undefined,true));
    assert.equal(stats.avgWater,2000);assert.equal(stats.sessions,1);assert.equal(stats.logged,1);
    await run('messages',{text:'QA question',author:'Team'});
    const before=await run('messages');
    await run('messages',{text:'QA reply'},true);
    const delta=await route.GET(new Request('https://example.com/api/fitness/messages?after='+encodeURIComponent(before.cursor),{headers:{authorization:'Bearer test-token'}}),{params:Promise.resolve({area:'messages'})});
    const update=await delta.json();
    assert.equal(update.incremental,true);
    assert.deepEqual(update.posts.map((p:any)=>p.text),['QA reply']);
    assert.deepEqual((await run('messages')).posts.map((p:any)=>p.author),['Member','Team']);
    await run('tickets',{subject:'QA',text:'Help'});
    const ticket=(await run('tickets',undefined,true)).posts[0].ticket;
    await run('tickets',{ticket,text:'Done',status:'Resolved'},true);
    assert.equal((await run('tickets')).posts.at(-1).status,'Resolved');
    await run('tickets',{ticket,text:'More help',status:'Resolved'});
    assert.equal((await run('tickets')).posts.at(-1).status,'Open');
    await run('membership',{plan:{...plan,ends:'2020-01-02'}},true);
    await run('nutrition',entry,false,403);
  }finally{
    if(storage && uploaded.size)assert.equal((await storage.remove([...uploaded])).error,null);
  }
});

test('support files are private to the client and admins, and invalid formats are rejected',async()=>{
  const db:any=database({});
  const owner=randomUUID();
  let viewer=owner;
  db.auth.getUser=async()=>({data:{user:{id:viewer}}});
  const objects=new Map<string,Blob>();
  db.storage={from:(bucket:string)=>({
    list:async(folder:string)=>({data:[...objects.keys()].filter(k=>k.startsWith(bucket+'/'+folder+'/')).map(k=>({name:k.split('/').at(-1)}))}),
    upload:async(key:string,data:string)=>{objects.set(bucket+'/'+key,new Blob([data]));return {};},
    download:async(key:string)=>({data:objects.get(bucket+'/'+key)}),
  })};
  const admin={ok:false};
  const route=await loadRoute('app/api/fitness/[area]/route.ts',{db,admin});
  const request=(query:string,body?:FormData)=>route[body?'POST':'GET'](new Request('https://example.com/api/fitness/tickets?'+query,{
    headers:{authorization:'Bearer fake'},method:body?'POST':'GET',body
  }),{params:Promise.resolve({area:'tickets'})});
  const form=new FormData();
  form.set('subject','Support chat');form.set('text','Receipt');
  form.set('file',new Blob(['fake']),'receipt.pdf');
  assert.equal((await request('',form)).status,400);
  assert.equal(objects.size,0);
  form.set('file',new Blob(['%PDF-sample']),'receipt.pdf');
  admin.ok=true;
  assert.equal((await request('member='+owner,form)).status,200);
  admin.ok=false;
  const post=(await (await request('')).json()).posts[0];
  assert.equal(post.attachment.name,'receipt.pdf');
  const query='file='+post.id;
  assert.equal(await (await request(query)).text(),'%PDF-sample');
  viewer=randomUUID();
  assert.equal((await request(query)).status,404);
  assert.equal((await request(query+'&member='+owner)).status,403);
  admin.ok=true;
  const download=await request(query+'&member='+owner);
  assert.equal(download.headers.get('Content-Disposition'),'attachment');
  assert.equal(await download.text(),'%PDF-sample');
});
