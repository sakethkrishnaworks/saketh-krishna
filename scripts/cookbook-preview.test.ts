import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server';
import { chooseSamples } from '../src/lib/cookbookSamples';
import { database, loadRoute } from './test-support/routes';

test('prefers recipe pages and contents to introductory text',()=>{
  const text=['Cover','Copyright · Ingredients and instructions','About the author','How to use this book. Ingredients and servings','TABLE OF CONTENTS','Other sauces','Instructions. Greek Yogurt Ranch. Ingredients','Ingredients and method'];
  assert.deepEqual(chooseSamples(text,38),[{page:5,label:'Contents'},{page:7,label:'Sample recipe'}]);
});
test('scanned, short and single-page books never reveal the entire PDF',()=>{
  assert.deepEqual(chooseSamples([''],1),[]);
  assert.deepEqual(chooseSamples(['',''],2),[{page:2,label:'Page 2'}]);
  assert.deepEqual(chooseSamples(['','','','',''],5).map(item=>item.page),[2,3]);
  assert.equal(chooseSamples(['','Contents','Ingredients and method'],3).length,1);
});
test('preview accepts only a catalog ID, never custom pages, files or external URLs', async ()=>{
  const route=await loadRoute('app/api/cookbook-preview/route.ts',{db:database({cookbooks:[
    {id:'missing',pdfurl:null},{id:'other',pdfurl:'https://example.org/book.pdf'},
  ]}),drive:{}});
  for(const [query,status] of [['',400],['cookbookId=book&page=8',400],['cookbookId=book&cookbookId=b',400],['cookbookId=missing',404],['cookbookId=other',404]] as const){
    const response=await route.GET(new NextRequest('http://localhost/api/cookbook-preview?'+query));
    assert.equal(response.status,status,query);
  }
});

import { cookbookSource } from '../src/lib/cookbookSource';

test('private sources are scoped to the exact book and never accept arbitrary paths',()=>{
  const file='a'.repeat(64)+'.pdf';
  const ref='private-cookbook://book-1/'+file;
  assert.deepEqual(cookbookSource(ref,'book-1'),{kind:'storage',key:'book-1/'+file});
  assert.equal(cookbookSource(ref,'book-2'),null);
  assert.equal(cookbookSource(ref+'?other','book-1'),null);
  assert.equal(cookbookSource('private-cookbook://book-1/../'+file,'book-1'),null);
  assert.deepEqual(cookbookSource('https://drive.google.com/file/d/exampleFile123/view','book-1'),{kind:'drive',key:'exampleFile123'});
});

test('skips recipe layout guides before the first actual recipe',()=>{
  const text=['Cover','Contents','Recipe name Directions Ingredients HOW TO READ A RECIPE','Classic Lemon Herb Marinade Directions Ingredients'];
  assert.deepEqual(chooseSamples(text,42).map(sample=>sample.page),[2,4]);
});
