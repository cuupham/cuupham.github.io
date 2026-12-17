import { cloudConfig } from './cloud-config.js';

export class CloudSaveError extends Error {
  constructor(status, code, current = null, retryAfter = null) {
    super(code);
    this.name = 'CloudSaveError';
    this.status = status;
    this.code = code;
    this.current = current;
    this.retryAfter = retryAfter;
  }
}

export function createCloudSave({
  url = cloudConfig.url,
  publicKey = cloudConfig.publicKey,
  fetcher = globalThis.fetch,
} = {}) {
  const base = url.replace(/\/+$/u, '');
  const enabled = /^https:\/\/[^\s/]+$/u.test(base) && Boolean(publicKey && fetcher);
  const storageKey = 'tobi-tram-den-cloud:' + base;
  let session = null;
  let pendingRefresh = null;
  let generation = 0;
  try {
    const restored = enabled && JSON.parse(sessionStorage.getItem(storageKey));
    if (restored?.user?.id && typeof restored.accessToken === 'string'
        && typeof restored.refreshToken === 'string' && Number.isFinite(restored.expiresAt)) {
      session = restored;
    }
  } catch {
    // Cloud can remain signed in in memory when browser storage is blocked.
  }

  function persist(value) {
    session = value;
    try {
      if (session) sessionStorage.setItem(storageKey, JSON.stringify(session));
      else sessionStorage.removeItem(storageKey);
    } catch {
      // Browser storage is optional for the authenticated session.
    }
  }

  function consume(payload) {
    if (typeof payload?.access_token !== 'string' || typeof payload.refresh_token !== 'string'
        || !payload.user?.id || !Number.isFinite(payload.expires_in)) {
      throw new CloudSaveError(502, 'invalid_auth_response');
    }
    const { id, email } = payload.user;
    persist({
      accessToken: payload.access_token, refreshToken: payload.refresh_token,
      expiresAt: Date.now() + payload.expires_in * 1000, user: { id, email },
    });
    return session.user;
  }

  async function request(path, { method = 'GET', token, body } = {}) {
    if (!enabled) throw new CloudSaveError(503, 'cloud_not_configured');
    let response;
    try {
      response = await fetcher(base + path, {
        method,
        headers: {
          apikey: publicKey,
          ...(token ? { Authorization: 'Bearer ' + token } : {}),
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw new CloudSaveError(503, 'network_error');
    }
    const result = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      const retryHeader = response.headers.get('Retry-After');
      const retryAfter = retryHeader && /^\d+$/u.test(retryHeader) ? Number(retryHeader) : null;
      throw new CloudSaveError(response.status, result?.error_code ?? result?.code ?? 'cloud_error', result?.current ?? null, retryAfter);
    }
    return result;
  }

  async function getToken() {
    if (!session) throw new CloudSaveError(401, 'invalid_session');
    if (session.expiresAt > Date.now() + 30000) return session.accessToken;
    if (!pendingRefresh) {
      const current = generation;
      const working = request('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', body: { refresh_token: session.refreshToken },
      }).then(response => {
        if (current !== generation) throw new CloudSaveError(401, 'invalid_session');
        consume(response);
        return session.accessToken;
      }).catch(error => {
        if ((error.status === 400 || error.status === 401) && current === generation) persist(null);
        throw error;
      }).finally(() => {
        if (pendingRefresh === working) pendingRefresh = null;
      });
      pendingRefresh = working;
    }
    return pendingRefresh;
  }

  async function api(path, options, signOutOnSuccess) {
    const current = generation;
    const token = await getToken();
    if (current !== generation) throw new CloudSaveError(401, 'invalid_session');
    const result = await request('/functions/v1/tram-den-mua-nuoc/v1' + path, { ...options, token });
    if (current !== generation) throw new CloudSaveError(401, 'invalid_session');
    if (signOutOnSuccess) {
      generation++;
      pendingRefresh = null;
      persist(null);
    }
    return result;
  }

  return {
    enabled,
    get user() {
      return session?.user ?? null;
    },
    requestCode(email) {
      return request('/auth/v1/otp', { method: 'POST', body: { email: email.trim(), create_user: true } });
    },
    async verifyCode(email, code) {
      const current = ++generation;
      pendingRefresh = null;
      const response = await request('/auth/v1/verify', {
        method: 'POST',
        body: { email: email.trim(), token: code.trim(), type: 'email' },
      });
      if (current !== generation) throw new CloudSaveError(401, 'invalid_session');
      return consume(response);
    },
    list() {
      return api('/campaigns');
    },
    save(mode, input) {
      if (mode !== 'standard' && mode !== 'assist') throw new CloudSaveError(400, 'invalid_mode');
      return api('/campaigns/' + mode, { method: 'PUT', body: input });
    },
    async signOut() {
      const token = session?.accessToken;
      generation++;
      pendingRefresh = null;
      persist(null);
      if (token) {
        await request('/auth/v1/logout?scope=local', { method: 'POST', token }).catch(() => {});
      }
    },
    deleteAccount() {
      return api('/account', { method: 'DELETE' }, true);
    },
  };
}
