import {cookbookSource} from '../../../../src/lib/cookbookSource';
import {authenticateMember, memberError, MEMBER_PRIVATE_HEADERS} from '../../../../src/lib/memberServer';
import {planBooks} from '../../../../src/lib/planBooks';

export async function POST(request:Request){
  const auth=await authenticateMember(request);
  if(auth.ok===false)return auth.error;
  const {db,user}=auth;
  const body=await request.json().catch(()=>null);
  if(typeof body?.purchase!=='string'||!planBooks.includes(body.book))return memberError('Choose an eligible cookbook.');
  const plan=db.from('purchases').select('id,cookbook_id,razorpay_payment_id').eq('id',body.purchase)
    .eq('user_id',user.id).eq('status','paid').in('product_kind',['diet','coaching']);
  const {data,error}=await plan.maybeSingle();
  if(error)return memberError('Please retry in a moment.',503);
  if(!data?.razorpay_payment_id)return memberError('A paid plan is required.',403);
  const success=()=>Response.json({book:body.book},{headers:MEMBER_PRIVATE_HEADERS});
  if(data.cookbook_id===body.book)return success();
  if(data.cookbook_id)return memberError('A cookbook has already been selected for this plan.',409);
  const book=await db.from('cookbooks').select('id,pdfurl').eq('id',body.book).maybeSingle();
  if(!cookbookSource(book.data?.pdfurl,body.book))return memberError('This book is unavailable. Please try again later.',503);
  // Only the first selection can succeed, including two tabs submitting different books.
  const saved=await db.from('purchases').update({cookbook_id:body.book}).eq('id',data.id)
    .eq('user_id',user.id).eq('status','paid').in('product_kind',['diet','coaching'])
    .is('cookbook_id',null).select('id').maybeSingle();
  if(saved.error)return memberError('Could not save your choice. Please try again.',503);
  if(!saved.data)return memberError('Your plan changed. Refresh My Library.',409);
  return success();
}
