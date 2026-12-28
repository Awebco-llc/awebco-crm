import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import type { Firestore } from 'firebase-admin/firestore';
import { createSupportHandlers } from '../lib/supportHandlers';

test('service feed authenticates, reads only requested company flags and never touches tasks', async t => {
  const previous = process.env.PORTAL_SUPPORT_API_TOKEN;
  const token = 'test-only-portal-support-credential-0123456789';
  process.env.PORTAL_SUPPORT_API_TOKEN = token;
  t.after(() => {
    if (previous === undefined) delete process.env.PORTAL_SUPPORT_API_TOKEN;
    else process.env.PORTAL_SUPPORT_API_TOKEN = previous;
  });
  let reads = 0;
  const db = {
    collection(name: string) {
      assert.equal(name, 'companies');
      return { doc: (id: string) => id };
    },
    async getAll(...args: unknown[]) {
      reads++;
      assert.deepEqual(args, ['alpha', 'gone', {
        fieldMask: ['web','seo','ll','ppc','smm','sma','em','dp','support','status'],
      }]);
      return [
        {id: 'gone', exists: false},
        {id: 'alpha', exists: true, data: () => ({
          web: true, seo: false, sma: true, smm: false, ll: 'false', status: 'Cancelled',
          email: 'private@example.com', seoNotes: 'internal', updatedAt: 1,
        })},
      ];
    },
  } as unknown as Firestore;
  const handler = createSupportHandlers(() => db).servicePlans;
  const call = (companyIds: string[], key = token) => handler(new NextRequest('https://example.com/api/portal/service-plans', {
    method: 'POST', headers: {Authorization: 'Bearer ' + key, 'Content-Type': 'application/json'},
    body: JSON.stringify({companyIds}),
  }));
  assert.equal((await call(['alpha'], 'wrong')).status, 401);
  for (const ids of [[], ['a/b'], Array(101).fill('alpha')])
    assert.equal((await call(ids)).status, 400);
  assert.equal(reads, 0);
  const response = await call(['alpha','gone','alpha']);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {version: 1, companies: [{
    id: 'alpha', cancelled: true,
    services: {web:true, seo:false, ll:null, ppc:null, smm:false, sma:true, em:null, dp:null, support:null},
  }]});
  assert.equal(reads, 1);
});
