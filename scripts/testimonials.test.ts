import test from 'node:test';
import assert from 'node:assert/strict';
import { publishedFeedback } from '../src/lib/clientStories';

test('hidden stories never contribute text, people or photos', () => {
  assert.deepEqual(publishedFeedback([{name:'Hidden',quote:'Private',id:1,visible:false}],[]),
    {entries:[],people:0,photos:0});
});

test('count distinct names and photos separately from feedback entries', () => {
  const result = publishedFeedback([
    {name:'Sam',quote:'First',id:1,visible:true},
    {name:'Lee',quote:'Second',id:19,visible:true,photos:['a','a']},
  ],[{name:' sam ',quote:'Follow-up'}]);
  assert.equal(result.entries.length,3);
  assert.equal(result.people,2);
  assert.equal(result.photos,3);
});
