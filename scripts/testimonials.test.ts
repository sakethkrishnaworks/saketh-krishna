import test from 'node:test';
import assert from 'node:assert/strict';
import { clientStories, publishedFeedback, storyPhotos, upgradeStories } from '../src/lib/clientStories';

test('hidden stories never contribute text, coachedMinimum or photos', () => {
  assert.deepEqual(publishedFeedback([{name:'Hidden',quote:'Private',id:1,visible:false}],[]),
    {entries:[],coachedMinimum:0,photos:0});
});

test('count distinct names and photos separately from feedback entries', () => {
  const result = publishedFeedback([
    {name:'Sam',quote:'First',id:1,visible:true},
    {name:'Lee',quote:'Second',id:19,visible:true,photos:['a','a']},
  ],[{name:' sam ',quote:'Follow-up'},{name:'Reader',quote:'Cookbook'}]);
  assert.equal(result.entries.length,4);
  assert.equal(result.coachedMinimum,2);
  assert.equal(result.photos,3);
});

test('full client statements follow the supplied order and retain their photo sets', () => {
  assert.deepEqual(clientStories.map(item => item.id), [2,4,14,15,1,6,11,10,5,12,13,7,3,8,9]);
  assert.ok(clientStories.every(item => item.quote.length > 250));
  assert.equal(clientStories[2].name, "Pavan");
  assert.deepEqual(storyPhotos(clientStories[2]), ['/testimonials/pavan.webp']);
  assert.equal(storyPhotos(clientStories[3]).length, 2);
});

test('older CMS snapshots retain edits, added stories and visibility during upgrade', () => {
  const old = clientStories.filter(item => item.id <= 13).map(item => ({...item}));
  old[0].quote = 'Edited by admin';
  old[1].quote = 'Today, I wear what I love and feel confident in my own skin.';
  old[1].visible = false;
  const custom = {id:100,name:'New',quote:'Custom',visible:true};
  const updated = upgradeStories([custom,...old]);
  assert.deepEqual(updated.slice(0,2), [custom, old[0]]);
  assert.equal(updated[2].visible, false);
  assert.equal(updated[2].quote, clientStories[1].quote);
  assert.deepEqual(upgradeStories(updated), updated);
});

test('Rishika’s before photo appears on the left', () => {
  const story = clientStories.find(item => item.name === 'Rishika')!;
  assert.deepEqual(storyPhotos(story), ['/testimonials/4-1.webp', '/testimonials/4-0.webp']);
});
