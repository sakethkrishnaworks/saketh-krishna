import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadRoute} from './test-support/routes';

test('admin guide requires admin access and serves the original PDF without caching',async()=>{
  const admin={ok:false,status:401,message:'Sign in'};
  const route=await loadRoute('app/api/admin/guide/route.ts',{admin});
  const request=new Request('https://example.com/api/admin/guide');
  assert.equal((await route.GET(request)).status,401);
  admin.status=403;
  assert.equal((await route.GET(request)).status,403);
  admin.ok=true;
  const response=await route.GET(request);
  assert.equal(response.status,200);
  assert.match(response.headers.get('cache-control'),/no-store/);
  assert.equal(response.headers.get('content-type'),'application/pdf');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile('private/FitKaizen-Illustrated-Admin-Guide.pdf'));
});
