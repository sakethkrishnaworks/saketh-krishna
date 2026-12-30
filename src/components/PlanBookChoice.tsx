import {useState} from 'react';
import {memberRequest} from '../lib/memberApi';
import {planBooks} from '../lib/planBooks';
import type {Cookbook,PurchaseRecord} from '../types';
import SmartImage from './SmartImage';

export function PlanBookChoice({plan,books,owned,refresh,read}:{
  plan:PurchaseRecord;books:Cookbook[];owned:Set<string>;refresh:()=>Promise<unknown>;read:(id:string,title:string)=>void;
}){
  const [choice,choose]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const available=books.filter(b=>planBooks.includes(b.id));
  const current=plan.cookbook_id;
  if(current)return <div className="p-4"><button className="rounded-lg bg-orange-200 px-3 py-2 font-semibold text-black"
    onClick={()=>read(current,books.find(b=>b.id===current)?.title||'Included cookbook')}>Read {books.find(b=>b.id===current)?.title||'included cookbook'}</button></div>;
  const options=available.filter(b=>!owned.has(b.id));
  async function claim(){
    if(!choice||busy)return;
    setBusy(true);setError('');
    try{
      await memberRequest('/api/member/plan-book',{method:'POST',body:JSON.stringify({purchase:plan.id,book:choice})});
      await refresh();
    }catch(e){setError(e instanceof Error?e.message:'Refresh My Library and try again.');}
    finally{setBusy(false);}
  }
  return <div className="border-t border-white/15 p-4">
    <h3 className="text-base font-semibold text-orange-200">Choose your free cookbook</h3>
    {!options.length?<p>{planBooks.every(id=>owned.has(id))?'You already own both cookbooks.':'Cookbooks are temporarily unavailable. Try again later.'}</p>:<>
      <div className="my-3 grid gap-2">{options.map(b=><label key={b.id} className="flex cursor-pointer items-center gap-3 rounded-lg border border-white/20 p-2 has-[:checked]:border-orange-300">
        <input type="radio" name={'book-'+plan.id} className="accent-orange-400" checked={choice===b.id} disabled={busy} onChange={()=>choose(b.id)}/>
        <SmartImage src={b.image} alt="" className="h-14 w-10 shrink-0 object-contain"/>
        <span className="text-sm text-white">{b.title}</span>
      </label>)}</div>
      <p className="mb-3 text-sm text-white/80">One book per plan. Your choice is final.</p>
      <button disabled={busy||!options.some(b=>b.id===choice)} className="min-h-11 rounded-lg bg-orange-300 px-4 font-bold text-black disabled:opacity-50" onClick={claim}>{busy?'Saving…':'Confirm free book'}</button>
    </>}
    {error&&<p role="alert" className="mt-2 text-orange-200">{error}</p>}
  </div>;
}
