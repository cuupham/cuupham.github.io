const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const MODE = new Set(['standard', 'assist']);
const GATE = new Set(['entry', 'mid', 'boss']);
const OPERATION = new Set(['save', 'restart', 'replace']);
const EARLY_UPGRADE = new Set(['light_spool', 'heavy_staff']);
const LATE_UPGRADE = new Set(['reserve_cell', 'guard_sole']);
const encoder = new TextEncoder();

class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

function uuid(value) {
  return typeof value === 'string' && UUID.test(value);
}

function integer(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function normalizeSave(body) {
  if (!body || typeof body !== 'object' || !uuid(body.requestId)
      || !integer(body.expectedRevision, 0, 2147483646) || !OPERATION.has(body.op)) {
    throw new HttpError(400, 'invalid_request');
  }
  const s = body.snapshot;
  if (!s || typeof s !== 'object' || !uuid(s.runId) || s.schemaVersion !== 1
      || !integer(s.contentVersion, 1, 2147483647) || !integer(s.stageNo, 1, 3)
      || !GATE.has(s.gate) || typeof s.cleared !== 'boolean'
      || (s.cleared && (s.stageNo !== 3 || s.gate !== 'boss'))
      || (s.stageNo < 2 ? s.upgrade1 !== null : !EARLY_UPGRADE.has(s.upgrade1))
      || (s.stageNo < 3 ? s.upgrade2 !== null : !LATE_UPGRADE.has(s.upgrade2))
      || !integer(s.activeMs, 0, 604800000) || !integer(s.deaths, 0, 10000)
      || !integer(s.bestCombo, 0, 10000)) {
    throw new HttpError(422, 'invalid_snapshot');
  }
  return {
    requestId: body.requestId.toLowerCase(),
    expectedRevision: body.expectedRevision,
    op: body.op,
    snapshot: {
      runId: s.runId.toLowerCase(), schemaVersion: s.schemaVersion, contentVersion: s.contentVersion,
      stageNo: s.stageNo, gate: s.gate, cleared: s.cleared, upgrade1: s.upgrade1, upgrade2: s.upgrade2,
      activeMs: s.activeMs, deaths: s.deaths, bestCombo: s.bestCombo,
    },
  };
}

async function readBody(request) {
  if (!request.body) throw new HttpError(400, 'invalid_request');
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let data = '';
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 4096) {
        await reader.cancel();
        throw new HttpError(413, 'body_too_large');
      }
      data += decoder.decode(value, { stream: true });
    }
    return JSON.parse(data + decoder.decode());
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'invalid_request');
  } finally {
    reader.releaseLock();
  }
}

function campaign(row) {
  return {
    mode: row.mode, revision: row.revision, updatedAt: row.updated_at,
    snapshot: {
      runId: row.run_id, schemaVersion: row.schema_version, contentVersion: row.content_version,
      stageNo: row.stage_no, gate: row.gate, cleared: row.cleared, upgrade1: row.upgrade_1,
      upgrade2: row.upgrade_2, activeMs: row.active_ms, deaths: row.deaths, bestCombo: row.best_combo,
    },
  };
}

function recentOtp(token, now) {
  try {
    const segment = token.split('.')[1].replace(/-/gu, '+').replace(/_/gu, '/');
    const claims = JSON.parse(atob(segment.padEnd(Math.ceil(segment.length / 4) * 4, '=')));
    return Array.isArray(claims.amr) && claims.amr.some(entry =>
      entry?.method === 'otp' && Number.isInteger(entry.timestamp)
      && entry.timestamp * 1000 <= now + 30000 && entry.timestamp * 1000 >= now - 600000);
  } catch {
    return false;
  }
}

async function hashBody(value) {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify(value)));
  return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export function createHandler({ url, key, origins, fetcher = fetch, now = Date.now }) {
  async function service(path, { token = key, body, method = 'GET' } = {}) {
    try {
      return await fetcher(url + path, {
        method,
        headers: { apikey: key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new HttpError(503, 'service_unavailable');
    }
  }

  async function rpc(name, body) {
    const response = await service('/rest/v1/rpc/' + name, { method: 'POST', body });
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      if (['23514', '22P02', '22023'].includes(error?.code)) throw new HttpError(422, 'invalid_snapshot');
      if (error?.code === '23503') throw new HttpError(401, 'account_unavailable');
      throw new HttpError(503, 'service_unavailable');
    }
    return await response.json();
  }

  async function list(userId, mode) {
    const params = new URLSearchParams({ user_id: 'eq.' + userId, select: '*' });
    if (mode) params.set('mode', 'eq.' + mode);
    const response = await service('/rest/v1/td_campaign_saves?' + params);
    if (!response.ok) throw new HttpError(503, 'service_unavailable');
    return (await response.json()).map(campaign);
  }

  return async request => {
    const origin = request.headers.get('Origin');
    const headers = {
      Vary: 'Origin',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    };
    const respond = (status, body) => Response.json(body, { status, headers });
    if (origin && !origins.includes(origin)) return respond(403, { code: 'origin_denied' });
    if (origin) headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Headers'] = 'authorization, apikey, content-type';
    headers['Access-Control-Allow-Methods'] = 'GET, PUT, DELETE, OPTIONS';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });

    try {
      if (!key || !url) throw new HttpError(503, 'service_unavailable');
      const match = /^Bearer ([\w.-]+)$/iu.exec(request.headers.get('Authorization') ?? '');
      if (!match) throw new HttpError(401, 'invalid_session');
      const token = match[1];
      const response = await service('/auth/v1/user', { token });
      if (response.status >= 500) throw new HttpError(503, 'service_unavailable');
      if (!response.ok) throw new HttpError(401, 'invalid_session');
      const user = await response.json();
      if (!uuid(user?.id)) throw new HttpError(401, 'invalid_session');

      const path = new URL(request.url).pathname
        .replace(/^\/(?:functions\/v1\/)?tram-den-mua-nuoc(?=\/|$)/u, '');
      const read = path === '/v1/campaigns' && request.method === 'GET';
      const remove = path === '/v1/account' && request.method === 'DELETE';
      const mode = request.method === 'PUT' && path.startsWith('/v1/campaigns/') ? path.slice(14) : null;
      if (!read && !remove && !MODE.has(mode)) throw new HttpError(404, 'not_found');
      const action = read ? 'read' : remove ? 'delete' : 'write';
      if (!await rpc('td_take_request', { p_user_id: user.id, p_action: action })) {
        headers['Retry-After'] = '60';
        throw new HttpError(429, 'rate_limited');
      }
      if (read) return respond(200, { campaigns: await list(user.id) });
      if (remove) {
        if (!recentOtp(token, now())) throw new HttpError(401, 'recent_otp_required');
        const deleted = await service('/auth/v1/admin/users/' + user.id, { method: 'DELETE' });
        if (!deleted.ok && deleted.status !== 404) throw new HttpError(503, 'service_unavailable');
        return respond(200, { code: 'ok' });
      }
      const input = normalizeSave(await readBody(request));
      const digest = await hashBody([mode, input.expectedRevision, input.op, input.snapshot]);
      const result = await rpc('td_apply_campaign_save', {
        p_user_id: user.id, p_mode: mode, p_request_id: input.requestId,
        p_expected_revision: input.expectedRevision, p_op: input.op,
        p_snapshot: input.snapshot, p_hash: digest,
      });
      if (result.code === 'ok') return respond(200, result);
      if (result.code === 'revision_conflict') {
        const [current] = await list(user.id, mode);
        return respond(409, { code: result.code, current: current ?? null });
      }
      return respond(result.code === 'request_id_conflict' ? 409 : 422, { code: result.code });
    } catch (error) {
      return error instanceof HttpError
        ? respond(error.status, { code: error.message })
        : respond(503, { code: 'service_unavailable' });
    }
  };
}
