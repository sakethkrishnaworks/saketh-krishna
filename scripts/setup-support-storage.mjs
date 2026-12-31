// Run with node --env-file=.env scripts/setup-support-storage.mjs
import {createClient} from '@supabase/supabase-js';
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY);
const name='support-private';
const types=['image/jpeg','image/png','application/pdf'];
const {data,error}=await db.storage.listBuckets();
if(error)throw error;
if(!data.some(b=>b.name===name)){
  const setup=await db.storage.createBucket(name,{public:false,fileSizeLimit:3145728,allowedMimeTypes:types});
  if(setup.error)throw setup.error;
}
const result=await db.storage.getBucket(name);
const bucket=result.data;
if(!bucket||bucket.public||bucket.file_size_limit!==3145728||!types.every(t=>bucket.allowed_mime_types?.includes(t)))throw Error('Check support-private bucket settings');
console.log('Verified private support storage, 3 MB limit, JPEG, PNG and PDF.');
