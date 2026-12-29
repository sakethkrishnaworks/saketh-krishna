import { driveFileId } from './driveFileId';
import { getDriveAccessToken } from './driveUpload';

type Source = { kind:'storage' | 'drive'; key:string };

// The public catalog contains only a reference. Never use it as a fetch URL.
export function cookbookSource(value:unknown,bookId:string):Source|null {
  if(typeof value!=='string') return null;
  const match=/^private-cookbook:\/\/([A-Za-z0-9_-]{1,200})\/([a-f0-9]{64}\.pdf)$/.exec(value);
  if(match && match[1]===bookId) return {kind:'storage',key:bookId+'/'+match[2]};
  const fileId=driveFileId(value);
  return fileId ? {kind:'drive',key:fileId} : null;
}

export async function fetchCookbook(source:Source,signal:AbortSignal) {
  const options={signal,cache:'no-store',redirect:'error'} as const;
  if(source.kind==='storage'){
    const token=process.env.SUPABASE_SERVICE_ROLE_KEY;
    const base=process.env.NEXT_PUBLIC_SUPABASE_URL;
    if(!token || !base) throw new Error('Storage unavailable');
    const url=new URL('/storage/v1/object/authenticated/fitkaizen-cookbooks/'+source.key,base);
    return fetch(url,{...options,headers:{apikey:token,Authorization:'Bearer '+token,Accept:'application/pdf'}});
  }
  const token=await getDriveAccessToken();
  return fetch('https://www.googleapis.com/drive/v3/files/'+source.key+'?alt=media&supportsAllDrives=true',{
    ...options,headers:{Authorization:'Bearer '+token,Accept:'application/pdf'},
  });
}
