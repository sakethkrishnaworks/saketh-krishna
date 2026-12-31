import {useState,useEffect} from 'react';
import {RefreshCw,Search} from 'lucide-react';
import {memberRequest} from '../lib/memberApi';
import {Skeleton} from './Skeleton';

type Account = {id:string; name:string; email:string; joined:string; lastSignIn:string|null};
const format = new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});
const pageSize = 20;

export default function AdminUsers(){
  const [users,setUsers]=useState<Account[]>();
  const [attempt,reload]=useState(0);
  const [error,setError]=useState(false);
  const [query,setQuery]=useState('');
  const [page,setPage]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setError(false);
    setUsers(undefined);
    memberRequest<{users:Account[]}>('/api/admin/users',{signal:controller.signal})
      .then(data=>{if(!controller.signal.aborted)setUsers(data.users);})
      .catch(()=>{if(!controller.signal.aborted)setError(true);});
    return ()=>controller.abort();
  },[attempt]);
  function refresh(){setPage(0);reload(n=>n+1);}
  const search=query.trim().toLowerCase();
  const matches=(users||[]).filter(u=>[u.name,u.email].some(s=>s.toLowerCase().includes(search)));
  const start=page*pageSize;
  const button='inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/20 px-4 text-sm font-semibold hover:bg-white/10 disabled:opacity-40';
  return <section className="rounded-2xl border border-white/15 bg-[#141414] p-4 text-white md:p-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h2 className="text-xl font-semibold">Registered accounts <span className="text-orange-300">{users?.length}</span></h2>
      <button className={button} onClick={refresh} disabled={!users&&!error}><RefreshCw size={16}/>Refresh</button>
    </div>
    <label className="my-5 flex items-center gap-3 rounded-xl border border-white/25 bg-black px-4 focus-within:border-orange-300">
      <Search size={18} aria-hidden/>
      <input type="search" aria-label="Search users by name or email" placeholder="Search by name or email" value={query}
        onChange={e=>{setQuery(e.target.value);setPage(0);}} className="min-w-0 grow bg-transparent py-3 text-base outline-none"/>
    </label>
    {error?<p role="alert">Couldn’t load accounts. Use Refresh to try again.</p>:!users?<Skeleton className="h-48"/>:
      !matches.length?<p role="status">{search?'No users match your search.':'No registered accounts yet.'}</p>:<>
      <p className="mb-3 text-sm text-white/75" role="status">{start+1}–{Math.min(start+pageSize,matches.length)} of {matches.length} · Newest first · IST</p>
      <ul>{matches.slice(start,start+pageSize).map(u=><li key={u.id} className="grid grid-cols-2 gap-4 border-t border-white/15 py-4 lg:grid-cols-[2fr_1fr_1fr] lg:items-center">
        <div className="col-span-2 min-w-0 wrap-anywhere lg:col-span-1">
          <div className="font-semibold">{u.name || 'Name unavailable'}</div>
          <div className="mt-1 text-sm text-orange-200">{u.email || 'Email unavailable'}</div>
        </div>
        <div className="text-sm"><span className="mb-1 block text-white/70">Signed up</span>{format.format(new Date(u.joined))}</div>
        <div className="text-sm"><span className="mb-1 block text-white/70">Last sign-in</span>{u.lastSignIn?format.format(new Date(u.lastSignIn)):'Never'}</div>
      </li>)}</ul>
      {matches.length>pageSize&&<div className="flex justify-between gap-3 pt-4">
        <button className={button} disabled={!page} onClick={()=>{setPage(page-1);window.scrollTo(0,0);}}>Previous</button>
        <button className={button} disabled={start+pageSize>=matches.length} onClick={()=>{setPage(page+1);window.scrollTo(0,0);}}>Next</button>
      </div>}
    </>}
  </section>;
}
