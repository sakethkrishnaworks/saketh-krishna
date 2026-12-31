import {coachingUpdate} from '../../../../src/lib/email';
import {createHash} from 'node:crypto';
import { notifyAdmins } from '../../../../src/lib/adminAlerts';
import {liveTopic, notifyConversation} from '../../../../src/lib/conversationServer';
import { NextResponse } from 'next/server';
import { authenticateMember, memberError, MEMBER_PRIVATE_HEADERS } from '../../../../src/lib/memberServer';
import { requireAdmin } from '../../../../src/lib/serverAuth';
import { memberToday, isCalendarDate, canLogProgress } from '../../../../src/lib/memberProgress';
import { emptyPlan, validPlan, validText, validNumber, type Post, type Plan } from '../../../../src/lib/fitness';
import { fitnessPages } from '../../../../src/lib/pages';

type Context = {params:Promise<{area:string}>};
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const json=(value:unknown)=>NextResponse.json(value,{headers:MEMBER_PRIVATE_HEADERS});
async function handle(req:Request, {params}:Context) {
  const auth=await authenticateMember(req);
  if(auth.ok===false) return auth.error;
  const {db,user}=auth;
  const {area}=await params;
  const query=new URL(req.url).searchParams;
  const target=query.get('member');
  const admin=target!==null || area==='inbox';
  if(admin && !(await requireAdmin(req)).ok) return memberError('Administrator access required.',403);
  const id=target ?? user.id;
  if(!uuid.test(id)) return memberError('Choose a valid member.');
  const bucket=db.storage.from('coaching-private');
  const today=memberToday();
  const month=query.get('month')??today.slice(0,7);
  if(!isCalendarDate(month+'-01')||month>today.slice(0,7)) return memberError('Choose a valid month.');
  async function list(folder:string, limit=100,offset=0){
    const {data,error}=await bucket.list(folder,{limit,offset,sortBy:{column:'name',order:'desc'}});
    if(error) throw error;
    return data.map(f=>f.name);
  }
  async function read<T>(path:string):Promise<T>{
    const {data,error}=await bucket.download(path);
    if(error) throw error;
    return JSON.parse(await data.text());
  }
  async function files<T>(folder:string,limit:number){
    const names=await list(folder,limit);
    const rows:T[]=[];
    for(let i=0;i<names.length;i+=8) rows.push(...await Promise.all(names.slice(i,i+8).map(n=>read<T>(folder+'/'+n))));
    return rows.reverse();
  }
  async function save(path:string,data:unknown,upsert=true){
    const result=await bucket.upload(path,JSON.stringify(data),{contentType:'application/json',cacheControl:'0',upsert});
    if(result.error) throw result.error;
    return json({saved:true});
  }
  if(area==='inbox' && req.method==='GET'){
    const page=Number(query.get('page')||0);
    if(!validNumber(page,100000))return memberError('Invalid page.');
    const channel=query.get('channel')==='messages'?'messages':'tickets';
    const names=await list(channel,21,20*page);
    const threads=await Promise.all(names.slice(0,20).filter(name=>uuid.test(name)).map(async member=>{
      const latest=await files<Post>(channel+'/'+member,1);
      if(channel!=='tickets')return {member,latest:latest[0]};
      const account=(await db.auth.admin.getUserById(member)).data.user;
      const name=account?.user_metadata?.full_name;
      return {member,latest:latest[0],name:typeof name==='string'?name.slice(0,80):'',email:account?.email};
    }));
    threads.sort((a,b)=>(b.latest?.date||'').localeCompare(a.latest?.date||''));
    return json({threads,more:names.length>20,topic:liveTopic(channel,'inbox')});
  }
  if(!fitnessPages.some(p=>p===area)) return memberError('Unknown section.',404);
  const ticket=area==='tickets';
  const conversation=ticket || area==='messages';
  const folder=area+'/'+id;
  const fileId=query.get('file');
  if(ticket && req.method==='GET' && fileId){
    if(!uuid.test(fileId))return memberError('Invalid attachment.');
    const {data,error}=await db.storage.from('support-private').download('support-files/'+id+'/'+fileId);
    if(error||!data)return memberError('Attachment unavailable.',404);
    return new Response(data,{headers:{...MEMBER_PRIVATE_HEADERS,'Content-Disposition':'attachment','Content-Type':'application/octet-stream'}});
  }
  const multipart=ticket && req.method==='POST' && req.headers.get('content-type')?.startsWith('multipart/form-data');
  if(multipart && Number(req.headers.get('content-length'))>3300000)return memberError('Maximum file size is 3 MB.');
  const form=multipart?await req.formData():null;
  const file=form?.get('file');
  const body=form?Object.fromEntries(form):req.method==='POST'?await req.json().catch(()=>null):null;
  if(req.method==='POST' && (!body || JSON.stringify(body).length>100000))return memberError('Invalid submission.');
  if(conversation && req.method==='POST'){
    if(!validText(body.text,2000)||!body.text.trim()) return memberError('Write a message of up to 2,000 characters.');
    // Order successive replies even if requests land within one clock tick.
    const recent=await list(folder,30);
    const last=Number(recent[0]?.split('-')[0] || 0);
    if(recent.length===30 && Number(recent[29].split('-')[0])>Date.now()-60000)
      return memberError('Please wait a minute before sending another message.',429);
    const timestamp=Math.max(Date.now(),last+1);
    const ref=crypto.randomUUID();
    let subject='',status='',ticketId='';
    if(ticket){
      if(body.ticket){
        if(!uuid.test(body.ticket)) return memberError('Invalid ticket.');
        const records=await files<Post>(folder,100);
        const previous=records.reverse().find(p=>p.ticket===body.ticket);
        if(!previous)return memberError('Ticket not found.',404);
        ticketId=previous.ticket;subject=previous.subject;
        status=admin && ['Open','In progress','Resolved'].includes(body.status)?body.status:'Open';
      }else{
        if(!validText(body.subject,100)||!body.subject.trim())return memberError('Add a subject.');
        subject=body.subject.trim();ticketId=ref;status='Open';
      }
    }
    const post:Post={id:ref,date:new Date(timestamp).toISOString(),author:admin?'Team':'Member',text:body.text.trim(),ticket:ticketId,subject,status};
    const path='support-files/'+id+'/'+ref;
    if(file){
      if(typeof file==='string'||!file.size||file.size>3145728)return memberError('Select a file up to 3 MB.');
      const bytes=Buffer.from(await file.arrayBuffer());
      const ext=bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':
        bytes.subarray(0,3).toString('hex')==='ffd8ff'?'jpg':
        bytes.subarray(0,5).toString()==='%PDF-'?'pdf':'';
      if(!ext || !new RegExp(ext==='jpg'?'[.]jpe?g$':'[.]'+ext+'$','i').test(file.name))
        return memberError('Attach a JPG, PNG or PDF.');
      post.attachment={name:file.name.replace(/[^a-zA-Z0-9 ._-]/g,'_').slice(-100),size:file.size};
      const upload=await db.storage.from('support-private').upload(path,bytes,{contentType:ext==='pdf'?'application/pdf':ext==='jpg'?'image/jpeg':'image/png',upsert:false});
      if(upload.error)return memberError('Could not upload the attachment. Please retry.',503);
    }
    const response=await save(folder+'/'+timestamp+'-'+ref+'.json',post,false).catch(async error=>{
      if(file)await db.storage.from('support-private').remove([path]);
      throw error;
    });
    await Promise.all([
      notifyConversation(db,area,id),
      ticket && !admin && notifyAdmins(db,{kind:body.ticket?'reply':'ticket',id:ref,
        summary:subject+' · #'+ticketId.slice(0,8)}),
    ]);
    return response;
  }
  if(conversation){
    const topic=liveTopic(area,id);
    const offset=Number(query.get('offset')||0);
    if(!Number.isSafeInteger(offset)||offset<0||offset>100000)return memberError('Invalid offset.');
    const page=await list(folder,101,offset);
    const names=page.slice(0,100);
    const cursor=query.get('after');
    const index=cursor?names.indexOf(cursor):-1;
    const batch=index<0?names:names.slice(0,index);
    const posts:Post[]=[];
    for(let i=0;i<batch.length;i+=8)posts.push(...await Promise.all(batch.slice(i,i+8).map(n=>read<Post>(folder+'/'+n))));
    return json({topic,more:page.length>100,posts:posts.reverse(),cursor:names[0]||'',incremental:index>=0,today,plan:emptyPlan});
  }
  const {data:member,error}=await db.from('coaching_members').select('*').eq('user_id',id).maybeSingle();
  if(error) throw error;
  if(!member) return memberError('Your coach can activate this space after your consultation.',403);
  const planFolder='plans/'+id;
  const plan=(await list(planFolder)).includes('plan.json')?await read<Plan>(planFolder+'/plan.json'):emptyPlan;
  const active=canLogProgress(member,today) && (!plan.ends || plan.ends>=today);
  if(req.method==='POST'){
    if(body.plan){
      if(!admin)return memberError('Only a coach can assign plans.',403);
      if(!validPlan(body.plan) || (body.plan.ends && body.plan.ends<member.starts_on))return memberError('Check dates, targets and video links. Use HTTPS links to YouTube, Vimeo or Google Drive.');
      const result=await save(planFolder+'/plan.json',body.plan);
      if(member.email&&JSON.stringify(plan)!==JSON.stringify(body.plan)){
        const version=createHash('sha256').update(JSON.stringify(body.plan)).digest('hex');
        await coachingUpdate(member.email,'Your coaching plan has been updated',
          'Review your latest training schedule, nutrition targets and membership dates in your dashboard.',id+'-'+version).catch(()=>null);
      }
      return result;
    }
    if(!active)return memberError('An active membership is required.',403);
    const date=body.date;
    if(!isCalendarDate(date)||date>today||date<member.starts_on)return memberError('Choose a day in your active program up to today.');
    const path=folder+'/'+date.slice(0,7)+'/'+date+'.json';
    if(area==='nutrition' && validText(body.meals,1200) && validNumber(body.calories,30000) && validNumber(body.protein,2000) && validNumber(body.water,30000)){
      return save(path,{date,meals:body.meals.trim(),calories:body.calories,protein:body.protein,water:body.water});
    }
    if(area==='workouts' && typeof body.done==='boolean'){
      const exercises=plan.exercises.filter(e=>e.day===new Date(date).getUTCDay());
      if(!exercises.length)return memberError('No training assigned for this day.');
      return save(path,{date,title:exercises.map(e=>e.title).join(', '),done:body.done});
    }
    return memberError('Check your daily totals and try again.');
  }
  const report=area==='reports';
  const [food,days,weights]=await Promise.all([
    report||area==='nutrition'?files('nutrition/'+id+'/'+month,31):[],
    report||area==='workouts'?files('workouts/'+id+'/'+month,31):[],
    report?db.from('member_weights').select('logged_on,weight_kg').eq('user_id',id).gte('logged_on',month+'-01').lte('logged_on',new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).toISOString().slice(0,10)):{data:[],error:null},
  ]);
  if(weights.error)throw weights.error;
  return json({today,plan,active,name:member.display_name,program:member.program_title,starts:member.starts_on,food,days,weights:weights.data});
}
export async function GET(req:Request,ctx:Context){
  try{return await handle(req,ctx);}catch{return memberError('Could not access coaching records. Please retry.',503);}
}
export const POST=GET;
