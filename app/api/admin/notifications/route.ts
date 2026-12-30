import { requireAdmin } from '../../../../src/lib/serverAuth';
import { createServerClient } from '../../../../src/lib/serverSupabase';
import { memberError, MEMBER_PRIVATE_HEADERS } from '../../../../src/lib/memberServer';

export async function GET(req:Request){
  const auth=await requireAdmin(req);
  if(!auth.ok) return memberError(auth.message,auth.status);
  const bucket=createServerClient(true)?.storage.from('coaching-private');
  if(!bucket) return memberError('Notifications unavailable',503);
  const details=new URL(req.url).searchParams.has('details');
  try {
    const {data,error}=await bucket.list('admin-alerts',{limit:20,sortBy:{column:'created_at',order:'desc'}});
    if(error) throw error;
    const alerts=await Promise.all(data.filter(row=>/^(journey|nutrition|diet|application|consultation|cookbook|ticket|reply)-[\w-]+\.json$/.test(row.name)).map(async row=>{
      let summary='';
      if(details){
        const file=await bucket.download('admin-alerts/'+row.name);
        if(file.data) summary=JSON.parse(await file.data.text()).summary;
      }
      return {id:row.name,kind:row.name.split('-')[0],date:row.created_at,summary};
    }));
    return Response.json({alerts},{headers:MEMBER_PRIVATE_HEADERS});
  } catch {return memberError('Notifications unavailable. Please retry.',503);}
}
