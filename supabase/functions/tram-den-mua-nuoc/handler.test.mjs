import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHandler, normalizeSave } from './handler.mjs';

const userId = '00000000-0000-4000-8000-000000000001';
const requestId = '00000000-0000-4000-8000-000000000002';
const runId = '00000000-0000-4000-8000-000000000003';
const allowed = 'https://tobi.example';
const functionUrl = 'https://project.example/functions/v1/tram-den-mua-nuoc/v1';
const snapshot = {
  runId, schemaVersion: 1, contentVersion: 1, stageNo: 1, gate: 'entry',
  cleared: false, upgrade1: null, upgrade2: null, activeMs: 0, deaths: 0, bestCombo: 0,
};
const save = { requestId, expectedRevision: 0, op: 'save', snapshot };

test('IDs must be strings and campaign checkpoints have bounded fields', () => {
  assert.deepEqual(normalizeSave(save), save);
  assert.throws(() => normalizeSave({ ...save, requestId: [requestId] }), /invalid_request/u);
  assert.throws(() => normalizeSave({ ...save, snapshot: { ...snapshot, runId: [runId] } }), /invalid_snapshot/u);
  assert.throws(() => normalizeSave({ ...save, snapshot: { ...snapshot, stageNo: 2 } }), /invalid_snapshot/u);
});

test('origins and missing tokens are rejected before contacting an upstream service', async () => {
  const handler = createHandler({
    url: 'https://project.example', key: 'service', origins: [allowed],
    fetcher: () => assert.fail('access should be rejected locally'),
  });
  const denied = await handler(new Request(functionUrl + '/campaigns', {
    headers: { Origin: 'https://other.example' },
  }));
  assert.equal(denied.status, 403);
  const preflight = await handler(new Request(functionUrl + '/campaigns', {
    method: 'OPTIONS', headers: { Origin: allowed },
  }));
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), allowed);
  const unauthorized = await handler(new Request(functionUrl + '/campaigns', {
    headers: { Origin: allowed },
  }));
  assert.equal(unauthorized.status, 401);
});

test('save derives the account from Auth and returns the typed revision conflict', async () => {
  const handler = createHandler({
    url: 'https://project.example', key: 'service', origins: [allowed],
    fetcher: (address, request) => {
      const target = new URL(address);
      if (target.pathname === '/auth/v1/user') {
        assert.equal(request.headers.Authorization, 'Bearer valid');
        return Response.json({ id: userId });
      }
      if (target.pathname.endsWith('/td_take_request')) return Response.json(true);
      if (target.pathname.endsWith('/td_apply_campaign_save')) {
        const body = JSON.parse(request.body);
        assert.equal(body.p_user_id, userId);
        assert.equal(body.p_mode, 'assist');
        assert.equal(body.p_request_id, requestId);
        assert.deepEqual(body.p_snapshot, snapshot);
        assert.match(body.p_hash, /^[0-9a-f]{64}$/u);
        return Response.json({ code: 'revision_conflict' });
      }
      assert.equal(target.pathname, '/rest/v1/td_campaign_saves');
      assert.equal(target.searchParams.get('user_id'), 'eq.' + userId);
      assert.equal(target.searchParams.get('mode'), 'eq.assist');
      return Response.json([]);
    },
  });
  const response = await handler(new Request(functionUrl + '/campaigns/assist', {
    method: 'PUT', headers: { Authorization: 'Bearer valid', Origin: allowed },
    body: JSON.stringify({ ...save, snapshot: { ...snapshot, user_id: 'other' } }),
  }));
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), { code: 'revision_conflict', current: null });
});
