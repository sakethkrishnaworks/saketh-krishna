import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyPlan} from '../src/lib/fitness';
import {reminderDue,sendRenewals} from '../src/lib/renewals';
import {POST} from '../app/api/renewals/route';
import {database} from './test-support/routes';

test('scheduled endpoint rejects an unauthenticated caller',async()=>{
  assert.equal((await POST(new Request('https://example.com/api/renewals?mode=send',{method:'POST'}))).status,401);
});
test('renewal window handles lead time, expiry, disabled reminders and missing dates',()=>{
  const p={...emptyPlan,ends:'2027-01-03',remind:3};
  assert.equal(reminderDue(p,'2026-12-30'),false);
  assert.equal(reminderDue(p,'2026-12-31'),true);
  assert.equal(reminderDue(p,'2027-01-03'),true);
  assert.equal(reminderDue(p,'2027-01-04'),false);
  assert.equal(reminderDue({...p,emailReminder:false},p.ends),false);
  assert.equal(reminderDue(emptyPlan,p.ends),false);
});
test('only active verified members receive email, retry succeeds, renewal resets deduplication',async()=>{
  const today='2027-01-01';
  const plan={...emptyPlan,ends:'2027-01-04'};
  const db:any=database({coaching_members:['active','paused','unverified','future'].map(user_id=>({
    user_id,display_name:'QA client',program_title:'Strength',status:user_id==='paused'?'paused':'active',starts_on:user_id==='future'?'2028-01-01':today
  }))});
  db.auth.admin={getUserById:async(id:string)=>({data:{user:{email:id+'@example.com',email_confirmed_at:id==='unverified'?null:today}}})};
  const sent=new Set<string>();
  db.storage={from:()=>({
    list:async(folder:string,{search=''}={})=>({data:folder.startsWith('plans/')?[{name:'plan.json'}]:sent.has(folder+'/'+search)?[{name:search}]:[]}),
    download:async()=>({data:new Blob([JSON.stringify(plan)])}),
    upload:async(path:string)=>{sent.add(path);return {};},
  })};
  const calls:string[]=[];
  const run=()=>sendRenewals(db,0,async(address,date,key,details)=>{
    assert.equal(details.name,'QA client');
    assert.equal(details.program,'Strength');
    assert.equal(details.starts,today);
    assert.equal(address,'active@example.com');assert.ok(key.endsWith(date));calls.push(key);return calls.length>1;
  },today);
  assert.equal((await run()).failed,1);
  assert.equal((await run()).sent,1);
  assert.equal((await run()).sent,0);
  plan.ends='2027-01-05';
  assert.equal((await run()).sent,1);
  assert.equal(calls.length,3);
  assert.equal(calls[0],calls[1]);assert.notEqual(calls[0],calls[2]);
});

import {previewDetails,renewalMessage} from '../src/lib/email';
test('preview uses branded plan details, sample disclosure and web links',()=>{
  const end='2027-01-01';
  const message=renewalMessage(end,previewDetails(end));
  assert.match(message.subject,/^\[Preview\]/);
  assert.match(message.html,/brand\/logo-128.png/);
  assert.match(message.html,/Sample plan/);
  assert.match(message.text,/Coach: Akash/);
  assert.match(message.text,/Hi Saketh,/);
  assert.match(message.html,/https:\/\/www.fitkaizen.in\/account\/membership/);
});
test('live reminders escape names and show only the supplied membership',()=>{
  const message=renewalMessage('2027-01-01',{name:'A & B',program:'<sample>',coach:'Saketh',starts:'2026-12-01'});
  assert.match(message.html,/Hi A &amp; B,/);
  assert.match(message.html,/&lt;sample&gt;/);
  assert.doesNotMatch(message.html,/\[Preview\]|Sample plan|<sample>|Akash/);
  assert.match(message.text,/1 December 2026/);
});
