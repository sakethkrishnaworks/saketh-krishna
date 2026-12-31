import test from 'node:test';
import assert from 'node:assert/strict';
import {loadRoute} from './test-support/routes';

const file='app/api/admin/users/route.ts';
const request=new Request('https://example.com/api/admin/users');
test('directory refuses signed-out and non-admin requests',async()=>{
  for(const status of [401,403]){
    const route=await loadRoute(file,{admin:{ok:false,status,message:'Denied'}});
    assert.equal((await route.GET(request)).status,status);
  }
});
test('directory includes all signup pages and excludes anonymous sessions and private metadata',async()=>{
  const db={auth:{admin:{listUsers:async({page}:{page:number})=>({data:{
    nextPage:page===1?2:null,
    users:[{id:String(page),created_at:'2026-01-0'+page,email:'test@example.com',user_metadata:{name:'Example',other:'hidden'},identities:['hidden']},{id:'guest',is_anonymous:true}]
  }})}}};
  const route=await loadRoute(file,{admin:{ok:true},db});
  const result=await route.GET(request);
  assert.match(result.headers.get('cache-control'),/no-store/);
  const {users}=await result.json();
  assert.deepEqual(users.map((u:{id:string})=>u.id),['2','1']);
  assert.equal(users[0].name,'Example');
  assert.ok(!JSON.stringify(users).includes('hidden'));
});
