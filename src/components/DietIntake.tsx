import {createPortal} from 'react-dom';
import {useEffect,useRef,useState} from 'react';
import {CheckCircle,LockKeyhole,X} from 'lucide-react';
import {sections,photos,visible,validateSection,type Field,type Answers} from '../lib/dietIntake';
import {memberRequest} from '../lib/memberApi';
import type {PurchaseRecord} from '../types';
import {Skeleton} from './Skeleton';

type RecordData={answers:Answers;step:number;submitted:boolean;date?:string;images?:Record<string,string>};
const button='rounded-xl bg-orange-400 px-5 py-3 font-semibold text-black disabled:opacity-50';
const input='mt-2 block w-full min-w-0 rounded-lg border border-white/25 bg-black p-3 text-base text-white focus:border-orange-400';
const endpoint=(id:string,admin:boolean,booking:boolean)=>'/api/member/diet-intake?'+(booking?'booking':'purchase')+'='+encodeURIComponent(id)+(admin?'&review=1':'');

// Keep all three files within the serverless request limit, retaining the full frame.
async function prepare(file:File){
  const url=URL.createObjectURL(file);
  try{
    const image=new Image();
    image.src=url;
    await image.decode();
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,1600/Math.max(image.naturalHeight,image.naturalWidth));
    canvas.width=Math.round(image.naturalWidth*scale);
    canvas.height=Math.round(image.naturalHeight*scale);
    canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height);
    for(const quality of [0.88,0.75,0.6]){
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
      if(blob&&blob.size<=1250000)return blob;
    }
  }catch{/* Display a consistent recovery message for unsupported phone formats. */}
  finally{URL.revokeObjectURL(url);}
  throw Error('Unable to prepare a photo. Choose a smaller JPG, PNG or WebP.');
}

function Question({field:f,value,set}:{field:Field;value:string;set:(v:string)=>void}){
  if(!f.options)return <label className="block min-w-0">{f.label}
    {f.hint&&<span className="mt-1 block text-sm text-zinc-300">{f.hint}</span>}
    <input className={input} required={!f.optional} type={f.type||'text'} min={f.min} max={f.max}
      step={f.type==='number'?f.integer?1:0.01:undefined} maxLength={600} value={value} onChange={e=>set(e.target.value)}/>
  </label>;
  const multi=f.type==='multi';
  const choices=value?value.split(', '):[];
  return <fieldset className="min-w-0">
    <legend className="mb-2">{f.label}{multi?' · Select all that apply':''}</legend>
    <div className={'grid gap-2 '+(f.id==='structure'?'':'sm:grid-cols-2')}>
      {f.options.map(option=><label key={option} className="flex cursor-pointer items-center gap-3 rounded-lg border border-white/20 p-3 has-checked:border-orange-400 has-checked:bg-orange-400/10">
        <input className="size-5 shrink-0 accent-orange-500" name={f.id} type={multi?'checkbox':'radio'}
          checked={choices.includes(option)} onChange={e=>{
            if(!multi)return set(option);
            if(!e.target.checked)return set(choices.filter(v=>v!==option).join(', '));
            set(option==='None'?option:[...choices.filter(v=>v!=='None'),option].join(', '));
          }}/>{option}
      </label>)}
    </div>
  </fieldset>;
}

function Review({record}:{record:RecordData}){
  return <div className="space-y-4">
    <h3 className="text-xl font-semibold">Submitted · {new Date(record.date!).toLocaleDateString('en-IN')}</h3>
    {sections.map(section=><details className="rounded-lg border border-white/20 p-4" key={section.title}>
      <summary className="cursor-pointer font-semibold text-orange-200">{section.title}</summary>
      <dl className="mt-4 space-y-3">{section.fields.filter(f=>visible(f,record.answers)).map(f=>
        <div key={f.id}><dt className="text-sm text-zinc-300">{f.label}</dt><dd className="wrap-anywhere">{record.answers[f.id]||'—'}</dd></div>)}</dl>
    </details>)}
    <p>Private photos · Reopen the questionnaire to refresh expired images.</p>
    {Object.entries(photos).map(([key,label])=><figure key={key}><figcaption>{label}</figcaption>
      <img className="mt-2 max-h-[65vh] w-full object-contain" referrerPolicy="no-referrer" alt={label} src={record.images?.[key]}/></figure>)}
  </div>;
}

export function BookingDietIntake({id,admin=false,autoOpen=false}:{id:string;admin?:boolean;autoOpen?:boolean}){
  const [open,setOpen]=useState(autoOpen);
  return <div className="my-4">
    <button type="button" className={button} onClick={()=>setOpen(true)}>{admin?'Review diet questionnaire':'Open diet questionnaire'}</button>
    {open&&<IntakeDialog booking plan={{id,title:'Nutrition coaching'}} admin={admin} close={()=>setOpen(false)}/>}
  </div>;
}

function IntakeDialog({plan,admin,close,booking=false}:{booking?:boolean;plan:Pick<PurchaseRecord,'id'|'title'>;admin:boolean;close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const errorRef=useRef<HTMLParagraphElement>(null);
  const [record,load]=useState<RecordData>();
  const [answers,update]=useState<Answers>({});
  const [step,move]=useState(0);
  const [busy,setBusy]=useState(false);
  const [error,fail]=useState('');
  const [consent,agree]=useState(false);
  const [files,choose]=useState<Record<string,File>>({});
  const url=endpoint(plan.id,admin,booking);
  const last=step===sections.length-1;
  const section=sections[step];
  useEffect(()=>{
    const modal=ref.current!;
    modal.showModal();
    const previous=document.body.style.overflow;
    document.body.style.overflow='hidden';
    let active=true;
    memberRequest<RecordData>(url).then(data=>{
      if(!active)return;
      load(data);update(data.answers);move(data.step||0);agree(Boolean(data.date));
    }).catch(e=>{if(active)fail(e.message);});
    return ()=>{active=false;modal.close();document.body.style.overflow=previous;};
  },[url]);
  useEffect(()=>{ref.current?.scrollTo({top:0,behavior:'instant'});},[step,record?.submitted]);
  useEffect(()=>{if(error)errorRef.current?.scrollIntoView({block:'nearest'});},[error]);
  async function save(action:'next'|'later'|'submit'){
    fail('');
    if(!consent)return fail('Please confirm your consent before saving.');
    if(action!=='later'){
      const invalid=validateSection(step,answers);
      if(invalid)return fail(invalid);
    }
    setBusy(true);
    try{
      const form=new FormData();
      for(const [key,value] of Object.entries(answers))form.set(key,value);
      form.set('consent','yes');
      form.set('step',String(action==='next'?step+1:step));
      if(action==='submit'){
        form.set('submit','yes');
        for(const [key,label] of Object.entries(photos)){
          if(!files[key])throw Error('Choose a file for '+label+'.');
          form.set(key,await prepare(files[key]),key+'.jpg');
        }
      }
      const saved=await memberRequest<{submitted:boolean}>(url,{method:'POST',body:form});
      if(saved.submitted)load({...record!,submitted:true});
      else if(action==='later')close();
      else move(step+1);
    }catch(e){fail(e instanceof Error?e.message:'Unable to save. Please retry.');}
    finally{setBusy(false);}
  }
  return createPortal(<dialog ref={ref} aria-labelledby="diet-title" onCancel={e=>{e.preventDefault();if(!busy)close();}}
    className="m-auto max-h-[92dvh] w-[min(94vw,42rem)] overflow-y-auto overscroll-contain rounded-2xl border border-white/15 bg-[#141414] font-sans text-base text-white backdrop:bg-black/85">
    <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/15 bg-[#141414] p-5">
      <div><p className="text-sm font-semibold text-orange-300">Saketh · {plan.title}</p>
        <h2 className="text-xl font-semibold" id="diet-title">Diet plan questionnaire</h2></div>
      <button type="button" disabled={busy} aria-label="Close questionnaire" onClick={close} className="p-2"><X/></button>
    </header>
    <div className="space-y-5 p-5 sm:p-7">
      {!record?(!error&&<Skeleton className="h-44"/>):admin?record.submitted?<Review record={record}/>:<p>Awaiting submission. Client drafts are private.</p>:
      record.submitted?<div role="status" className="space-y-4"><CheckCircle className="text-orange-300" size={36}/>
        <h3 className="text-2xl">Questionnaire received</h3><p>Saketh’s team can now review your answers and photos for your diet plan.</p>
        <button className={button} onClick={close}>Done</button></div>:
      <form key={step} className="space-y-5" onSubmit={e=>{e.preventDefault();void save(last?'submit':'next');}}>
        <div><p className="text-sm text-orange-300">Section {step+1} of 10</p>
          <progress aria-label="Questionnaire progress" className="my-2 h-2 w-full accent-orange-400" value={step+1} max={10}/>
          <h3 className="text-2xl font-semibold">{section.title}</h3></div>
        {step===0&&<div className="rounded-xl bg-white/5 p-4 text-sm leading-6">
          <p className="flex items-center gap-2 font-semibold text-orange-200"><LockKeyhole size={16}/> Payment confirmed</p>
          <p>Each completed section saves privately. Return through {booking?'My training':'My Library'}. Enter “None” where a question doesn’t apply.</p>
          <label className="mt-3 flex gap-3"><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)} className="mt-1 size-5 shrink-0 accent-orange-500"/>
          I agree to Fit Kaizen saving my health and lifestyle details privately and sharing my submitted answers and photos with the coaching team for diet planning and progress assessment.</label>
        </div>}
        {section.fields.filter(f=>visible(f,answers)).map(f=><Question key={f.id} field={f} value={answers[f.id]||''} set={v=>update({...answers,[f.id]:v})}/>)}
        {last&&<><p className="text-zinc-300">Use clear, recent photos in good lighting. Photos are only uploaded on submission and are used solely for coaching and progress assessment under our privacy policy. If you leave, reselect your photos when you return.</p>
          {Object.entries(photos).map(([key,label])=><label className="block" key={key}>{label}
            <input className={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>choose({...files,[key]:e.target.files?.[0]!})}/>
            {files[key]&&<span className="block wrap-anywhere text-sm text-orange-200">{files[key].name}</span>}
          </label>)}</>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4">
          {step>0&&<button type="button" disabled={busy} onClick={()=>{fail('');move(step-1);}} className="py-3">Back</button>}
          <button type="button" className="py-3 underline" disabled={busy} onClick={()=>save('later')}>Save & exit</button>
          <button className={button} disabled={busy}>{busy?'Saving…':last?'Submit to Saketh':'Save & continue'}</button>
        </div>
      </form>}
      {error&&<p ref={errorRef} role="alert" className="text-orange-200">{error}</p>}
    </div>
  </dialog>,document.body);
}

export default function DietIntake({purchases,admin=false,initialId,onClose}:{purchases:PurchaseRecord[];admin?:boolean;initialId?:string;onClose?:()=>void}){
  const [selected,select]=useState('');
  const plans=purchases.filter(p=>p.product_kind==='diet'&&p.status==='paid');
  const [search,setSearch]=useState('');
  const shown=admin&&search.trim()?plans.filter(p=>(p.title+' '+p.razorpay_order_id).toLowerCase().includes(search.trim().toLowerCase())):plans;
  const active=plans.find(p=>p.id===(initialId||selected));
  if(!plans.length)return null;
  return <section className="mb-6 space-y-4 rounded-xl border border-orange-300/30 bg-[#181512] p-5 font-sans text-white">
    <h2 className="text-xl font-semibold">Saketh · Diet questionnaires</h2>
    {admin&&<input type="search" aria-label="Find diet questionnaire" placeholder="Search by order ID or plan" className={input} value={search} onChange={e=>setSearch(e.target.value)}/>}
    {!shown.length&&<p>No matching diet orders.</p>}
    <div className="max-h-80 space-y-3 overflow-y-auto">{shown.map(p=><div key={p.id} className="flex flex-wrap items-center justify-between gap-3">
      <div><p>{p.title}</p><p className="text-sm text-zinc-300">{new Date(p.purchased_at).toLocaleDateString('en-IN')} {admin&&p.razorpay_order_id}</p></div>
      <button className={button} onClick={()=>select(p.id)}>{admin?'Review':'Open questionnaire'}</button>
    </div>)}</div>
    {active&&<IntakeDialog key={active.id} plan={active} admin={admin} close={()=>{select('');onClose?.();}}/>}
  </section>;
}
