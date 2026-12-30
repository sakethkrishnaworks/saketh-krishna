import {coachingUpdate} from '../../../../src/lib/email';
import {randomUUID,createHash} from 'node:crypto';
import sharp from 'sharp';
import {authenticateMember,memberError,MEMBER_PRIVATE_HEADERS as headers} from '../../../../src/lib/memberServer';
import {requireAdmin} from '../../../../src/lib/serverAuth';
import {PROGRESS_BUCKET} from '../../../../src/lib/memberProgress';
import {notifyAdmins} from '../../../../src/lib/adminAlerts';
import {paidSakethBooking,sections,photos,visible,validateSection,type Answers} from '../../../../src/lib/dietIntake';

const json=(data:unknown)=>Response.json(data,{headers});
const unavailable=()=>memberError('Private intake storage is unavailable. Please retry.',503);

async function access(req:Request){
  const auth=await authenticateMember(req);
  if(auth.ok===false) return auth.error;
  const {db,user}=auth;
  const params=new URL(req.url).searchParams;
  const booking=params.get('booking');
  const purchase=params.get('purchase');
  if(params.has('booking')&&params.has('purchase'))return memberError('Select only one record.');
  if(Boolean(booking)===Boolean(purchase)||(booking||purchase||'').length>512)
    return memberError('Select a paid booking or diet plan.');
  const review=params.has('review');
  if(review && (req.method!=='GET'||!(await requireAdmin(req)).ok))return memberError('Administrator access required.',403);
  let order:string|null=null;
  if(booking){
    // Retain read-only admin access to previously submitted booking forms.
    if(!review)return memberError('A paid diet plan is required.',403);
    const {data,error}=await db.from('training_bookings').select('*').eq('id',booking).maybeSingle();
    if(error)return unavailable();
    if(!data||!paidSakethBooking(data))return memberError('Booking unavailable.',403);
  }else{
    let query=db.from('purchases').select('id,razorpay_order_id').eq('id',purchase!).eq('product_kind','diet').eq('status','paid');
    if(!review) query=query.eq('user_id',user.id);
    const {data,error}=await query.maybeSingle();
    if(error)return unavailable();
    if(!data)return memberError('A paid diet plan is required.',403);
    order=data.razorpay_order_id;
  }
  const key=createHash('sha256').update(booking?'booking:'+booking:purchase!).digest('hex');
  const path='diet-intakes/'+key;
  const bucket=db.storage.from('coaching-private');
  const list=await bucket.list(path);
  if(list.error)return unavailable();
  const exists=(file:string)=>list.data.some(row=>row.name===file+'.json');
  return {db,bucket,path,key,review,exists,order,email:user.email};
}

export async function GET(req:Request){
  try{
    const ctx=await access(req);
    if(ctx instanceof Response)return ctx;
    const {db,bucket,path,review,exists}=ctx;
    const submitted=exists('submitted');
    if(!submitted&&(review||!exists('draft')))return json({submitted:false,answers:{},step:0});
    const file=await bucket.download(path+(submitted?'/submitted.json':'/draft.json'));
    if(!file.data)return unavailable();
    const record=JSON.parse(await file.data.text());
    const images:Record<string,string>={};
    if(review&&submitted){
      for(const key of Object.keys(photos)){
        const link=await db.storage.from(PROGRESS_BUCKET).createSignedUrl(record.images[key],300);
        if(!link.data)return unavailable();
        images[key]=link.data.signedUrl;
      }
    }
    return json({submitted,answers:record.answers,step:record.step,date:record.date,images});
  }catch{return unavailable();}
}

export async function POST(req:Request){
  try{
    const ctx=await access(req);
    if(ctx instanceof Response)return ctx;
    const {db,bucket,path,key,exists}=ctx;
    if(exists('submitted'))return json({submitted:true});
    if(Number(req.headers.get('content-length'))>4200000)return memberError('Choose smaller photos.',413);
    const form=await req.formData().catch(()=>null);
    if(!form||form.get('consent')!=='yes')return memberError('Please confirm private storage consent.');
    const final=form.get('submit')==='yes';
    const step=Number(form.get('step'));
    if(!Number.isInteger(step)||!sections[step])return memberError('Invalid section.');
    const answers:Answers={};
    for(const section of sections)for(const field of section.fields){
      const value=form.get(field.id);
      if(typeof value==='string'&&visible(field,answers)){
        if(value.length>600)return memberError('Please shorten your answer.');
        answers[field.id]=value.trim();
      }
    }
    for(let i=0;i<(final?sections.length:step);i++){
      const error=validateSection(i,answers);
      if(error)return memberError(error);
    }
    const date=new Date().toISOString();
    const options={contentType:'application/json',cacheControl:'0'};
    if(!final){
      const saved=await bucket.upload(path+'/draft.json',JSON.stringify({answers,step,date}),{...options,upsert:true});
      return saved.error?unavailable():json({submitted:false});
    }
    const buffers:Record<string,Buffer>={};
    for(const name of Object.keys(photos)){
      const photo=form.get(name);
      if(!(photo instanceof File)||!photo.size||photo.size>1300000)return memberError('Upload all three photos.');
      try{
        const image=sharp(Buffer.from(await photo.arrayBuffer()),{limitInputPixels:20000000});
        const meta=await image.metadata();
        if(meta.format!=='jpeg'||(meta.pages??1)>1)throw Error();
        buffers[name]=await image.rotate().resize(1600,1600,{fit:'inside',withoutEnlargement:true}).jpeg({quality:88}).toBuffer();
      }catch{return memberError('Please select a valid photo for '+name+'.');}
    }
    const storage=db.storage.from(PROGRESS_BUCKET);
    const images:Record<string,string>={};
    const folder=path+'/'+randomUUID();
    for(const [name,buffer] of Object.entries(buffers)){
      const file=folder+'/'+name+'.jpg';
      const uploaded=await storage.upload(file,buffer,{contentType:'image/jpeg',cacheControl:'0',upsert:false});
      if(uploaded.error){
        if(Object.keys(images).length)await storage.remove(Object.values(images));
        return unavailable();
      }
      images[name]=file;
    }
    const result=await bucket.upload(path+'/submitted.json',JSON.stringify({answers,date,images,consent:true}),{...options,upsert:false});
    if(result.error){
      await storage.remove(Object.values(images));
      return String(result.error.statusCode)==='409'?json({submitted:true}):unavailable();
    }
    await Promise.allSettled([
      bucket.remove([path+'/draft.json']),
      coachingUpdate(ctx.email||'','Diet questionnaire received',
        'Your answers and photos have been submitted privately. Saketh’s team will review them before preparing your plan.',key+'-intake'),
      notifyAdmins(db,{kind:'diet',id:key,summary:'A diet questionnaire is ready in Coaching plans.'+(ctx.order?' Order '+ctx.order:'')})
    ]);
    return json({submitted:true});
  }catch{return unavailable();}
}
