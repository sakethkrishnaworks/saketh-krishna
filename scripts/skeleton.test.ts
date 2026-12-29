import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadRoute } from './test-support/routes';

test('placeholders keep status announcements accessible without visible loading copy', async()=>{
  const {ContentSkeleton}=await loadRoute('src/components/Skeleton.tsx',{});
  for(const layout of ['list','conversation','cards','document','receipt','summary']){
    const markup=renderToStaticMarkup(createElement(ContentSkeleton,{layout,label:'Loading example'}));
    assert.match(markup,/class="skeleton block /);
    assert.match(markup,/role="status" class="sr-only">Loading example/);
    assert.equal(markup.match(/Loading example/g)?.length,1);
  }
});
