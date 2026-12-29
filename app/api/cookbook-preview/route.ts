import { unstable_cache } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '../../../src/lib/serverSupabase';
import { cookbookSource, fetchCookbook } from '../../../src/lib/cookbookSource';
import { renderCookbookSamples } from '../../../src/lib/renderCookbookSamples';

export const runtime='nodejs';
export const maxDuration=60;
const maxBytes=50*1024*1024;

// Cache only the rendered samples. A replacement PDF gets a different key.
const generate = unstable_cache(async(source:NonNullable<ReturnType<typeof cookbookSource>>)=>{
  const response=await fetchCookbook(source,AbortSignal.timeout(35000));
  if(!response.ok || !response.body || response.headers.get('content-type')?.split(';')[0]!=='application/pdf' ||
    Number(response.headers.get('content-length'))>maxBytes){
    await response.body?.cancel();
    throw new Error('Unavailable PDF');
  }
  const reader=response.body.getReader();
  const chunks:Uint8Array[]=[];
  let size=0;
  while(true){
    const {done,value}=await reader.read();
    if(done) break;
    size+=value.length;
    if(size>maxBytes){await reader.cancel(); throw new Error('PDF too large');}
    chunks.push(value);
  }
  return renderCookbookSamples(new Uint8Array(Buffer.concat(chunks)));
},['cookbook-samples-v2'],{revalidate:3600});

export async function GET(request:NextRequest){
  const params=request.nextUrl.searchParams;
  const id=params.get('cookbookId');
  // A visitor may choose a published book, never a file, URL or page number.
  if(!id?.trim() || id.length>200 || params.size!==1) return new NextResponse(null,{status:400});
  try {
    const db=createServerClient();
    if(!db) return new NextResponse(null,{status:503});
    const {data,error}=await db.from('cookbooks').select('pdfurl').eq('id',id).maybeSingle();
    if(error) throw error;
    const source=cookbookSource(data?.pdfurl,id);
    if(!source) return new NextResponse(null,{status:404});
    const pages=await generate(source);
    return NextResponse.json({pages},{headers:{'Cache-Control':'private, no-store'}});
  } catch {
    return NextResponse.json({error:'Preview unavailable'},{status:503});
  }
}
