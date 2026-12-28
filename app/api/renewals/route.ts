import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { createServerClient } from '../../../src/lib/serverSupabase';
import { previewDetails, renewalSetup, sendRenewalEmail } from '../../../src/lib/email';
import { sendRenewals } from '../../../src/lib/renewals';
import { memberToday } from '../../../src/lib/memberProgress';
import { requireAdmin } from '../../../src/lib/serverAuth';

export const maxDuration=120;
const issuer='https://token.actions.githubusercontent.com';
const keys=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'));
const repo='sakethkrishnaworks/saketh-krishna';
function allowed(claims:JWTPayload){
  return claims.repository_id==='1253150430' && claims.repository===repo && claims.ref==='refs/heads/main'
    && claims.workflow_ref===repo+'/.github/workflows/renewals.yml@refs/heads/main'
    && ['workflow_dispatch','schedule'].includes(String(claims.event_name));
}
const json=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(req:Request){
  if(!(await requireAdmin(req)).ok)return json({error:'Admin access required.'},403);
  return json({ready:!renewalSetup(),issue:renewalSetup()});
}
export async function POST(req:Request){
  try {
    const {payload}=await jwtVerify(req.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1]||'',keys,
      {issuer,audience:'fitkaizen-renewals',algorithms:['RS256'],maxTokenAge:'5m'});
    if(!allowed(payload))return json({issue:'Unauthorized job'},403);
  } catch {return json({issue:'Authorization required'},401);}
  const query=new URL(req.url).searchParams;
  const mode=query.get('mode'),page=Number(query.get('page')||0);
  if(renewalSetup())return json({ready:false,issue:renewalSetup()},503);
  if(mode==='check')return json({ready:true});
  if(mode==='test'){
    const end=memberToday(new Date(Date.now()+7*86400000));
    const ok=await sendRenewalEmail('delivered@resend.dev',end,'renewal-test/'+crypto.randomUUID(),previewDetails(end));
    return json({ready:ok,issue:ok?null:'Provider rejected test email'});
  }
  if(mode!=='send'||!Number.isSafeInteger(page)||page<0)return json({issue:'Invalid job'},400);
  const db=createServerClient(true);
  if(!db)return json({issue:'Member service unavailable'},503);
  try{return json({ready:true,...await sendRenewals(db,page,sendRenewalEmail)});}
  catch{return json({issue:'Reminder scan failed'},503);}
}
