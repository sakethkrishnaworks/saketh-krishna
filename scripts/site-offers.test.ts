import assert from 'node:assert/strict';
import test from 'node:test';
import { bestOffer, indiaDay, validFestival, offerAmounts } from '../src/lib/promo';
import { clientStories, storyPhotos } from '../src/lib/clientStories';
import { loadRoute } from './test-support/routes';

const offer = { name: 'Christmas', percent: 15, enabled: true, start: '2026-12-24', end: '2026-12-25' };

test('offers start and finish at midnight in India', () => {
  const rate = (time: string) => bestOffer([offer], undefined, indiaDay(Date.parse(time))).rate;
  assert.equal(rate('2026-12-23T18:29:59Z'), 0);
  assert.equal(rate('2026-12-23T18:30:00Z'), 0.15);
  assert.equal(rate('2026-12-25T18:29:59Z'), 0.15);
  assert.equal(rate('2026-12-25T18:30:00Z'), 0);
});

test('best valid discount wins, without stacking', () => {
  const offers = [offer, { ...offer, percent: 30, enabled: false }, { ...offer, percent: 100 }, { ...offer, percent: 18 }];
  assert.equal(bestOffer(offers, 'SAKETH20', offer.start).rate, 0.2);
  assert.equal(bestOffer(offers, 'HEALTHY10', offer.end).rate, 0.18);
  assert.equal(validFestival({ ...offer, start: '2026-02-30' }), false);
  assert.equal(validFestival({ ...offer, start: '2027-01-01' }), false);
  assert.deepEqual(offerAmounts(199, 0.15), { discount: 29.85, total: 169.15 });
  assert.equal(offerAmounts(5, 0.99).total, 1);
});

test('testimonial galleries support bundled pairs and one or two published images', () => {
  assert.equal(storyPhotos(clientStories[0]).length, 2);
  const story = { ...clientStories[0], id: 12345 };
  assert.deepEqual(storyPhotos(story), []);
  assert.deepEqual(storyPhotos({ ...story, photos: ['', 'second'] }), ['second']);
  assert.deepEqual(storyPhotos({ ...story, photos: ['first', 'second'] }), ['first', 'second']);
});

test('testimonial upload requires admin access and returns a Drive image', async () => {
  const published: string[] = [];
  const admin = { ok: false, status: 403, message: 'Forbidden' };
  const route = await loadRoute('app/api/image-upload/route.ts', { admin, drive: {
    uploadFileToDrive: async ({ appProperties }: any) => {
      assert.equal(appProperties.folder, 'testimonials');
      return { id: 'example' };
    },
    makeDriveFilePublic: async (id: string) => published.push(id),
    getDriveAccessToken: async () => 'test',
  } });
  const body = new FormData();
  body.set('folder', 'testimonials');
  body.set('file', new File(['sample'], 'photo.jpg', { type: 'image/jpeg' }));
  const send = () => route.POST(new Request('http://localhost/api/image-upload', { method: 'POST', body }));
  assert.equal((await send()).status, 403);
  assert.deepEqual(published, []);
  admin.ok = true;
  const response = await send();
  assert.equal(response.status, 200);
  assert.match((await response.json()).imageUrl, /thumbnail\?id=example/);
  assert.deepEqual(published, ['example']);
});
