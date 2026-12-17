const DATABASE = 'tobi-tram-den';
const STORES = ['campaigns', 'pending', 'preferences'];
const CAMPAIGNS = ['standard', 'assist'];
const GATES = ['entry', 'mid', 'boss'];
const MAX_PENDING_AGE = 7 * 24 * 60 * 60 * 1000;

const key = (profile, mode) => [profile, mode];
const failure = code => Object.assign(new Error(code), { code });

export function isCampaign(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return false;
  const { stageNo, gate, cleared } = snapshot;
  return typeof snapshot.runId === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(snapshot.runId)
    && snapshot.schemaVersion === 1 && snapshot.contentVersion === 1
    && Number.isInteger(stageNo) && stageNo >= 1 && stageNo <= 3
    && GATES.includes(gate)
    && typeof cleared === 'boolean' && (!cleared || stageNo === 3 && gate === 'boss')
    && (stageNo >= 2 ? ['light_spool', 'heavy_staff'].includes(snapshot.upgrade1) : snapshot.upgrade1 === null)
    && (stageNo >= 3 ? ['reserve_cell', 'guard_sole'].includes(snapshot.upgrade2) : snapshot.upgrade2 === null)
    && [['activeMs', 604800000], ['deaths', 10000], ['bestCombo', 10000]].every(([name, limit]) =>
      Number.isInteger(snapshot[name]) && snapshot[name] >= 0 && snapshot[name] <= limit);
}

function checkpointOrder(snapshot) {
  return (snapshot.stageNo - 1) * GATES.length + GATES.indexOf(snapshot.gate);
}

function writeOperation(op, snapshot) {
  // The restart was already confirmed locally. Once the new run has advanced,
  // sync the whole replacement snapshot rather than sending it as a fresh entry.
  if (op === 'restart' && (checkpointOrder(snapshot) > 0 || snapshot.activeMs > 0
    || snapshot.deaths > 0 || snapshot.bestCombo > 0 || snapshot.cleared)) return 'replace';
  return op;
}

function connect(factory) {
  return new Promise((resolve, reject) => {
    if (!factory) { reject(failure('storage_unavailable')); return; }
    const request = factory.open(DATABASE, 1);
    let expired = false;
    const timeout = setTimeout(() => { expired = true; reject(failure('storage_timeout')); }, 1800);
    request.onupgradeneeded = () => {
      for (const name of STORES) request.result.createObjectStore(name);
    };
    request.onsuccess = () => {
      clearTimeout(timeout);
      if (expired) { request.result.close(); return; }
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => { clearTimeout(timeout); reject(request.error); };
  });
}

export function createStorage(factory = globalThis.indexedDB) {
  const memory = Object.fromEntries(STORES.map(name => [name, new Map()]));
  const database = connect(factory).catch(() => null);
  let persistent = true;

  async function transact(names, mode, operation) {
    const db = persistent ? await database : null;
    if (!db) {
      persistent = false;
      const get = (name, id, fn) => fn(memory[name].get(JSON.stringify(id)));
      const set = (name, id, data) => memory[name].set(JSON.stringify(id), structuredClone(data));
      const remove = (name, id) => memory[name].delete(JSON.stringify(id));
      return operation(get, set, remove);
    }
    try {
      const result = await new Promise((resolve, reject) => {
        const tx = db.transaction(names, mode);
        let output;
        let reason;
        tx.oncomplete = () => resolve(output);
        tx.onerror = () => reject(reason ?? tx.error);
        tx.onabort = () => reject(reason ?? tx.error);
        const get = (name, id, fn) => {
          const request = tx.objectStore(name).get(id);
          request.onsuccess = () => {
            try { output = fn(request.result); } catch (error) { reason = error; tx.abort(); }
          };
        };
        const set = (name, id, data) => tx.objectStore(name).put(data, id);
        const remove = (name, id) => tx.objectStore(name).delete(id);
        try { output = operation(get, set, remove); } catch (error) { reason = error; tx.abort(); }
      });
      return result;
    } catch (error) {
      if (error?.code === 'local_conflict' || error?.code === 'pending_expired') throw error;
      persistent = false;
      return transact(names, mode, operation);
    }
  }

  const read = (name, id) => transact([name], 'readonly', get => get(name, id, data => data));
  const write = (name, id, data) => transact([name], 'readwrite', (_, set) => set(name, id, data));
  const campaigns = profile => Promise.all(CAMPAIGNS.map(mode => read('campaigns', key(profile, mode))))
    .then(records => Object.fromEntries(CAMPAIGNS.map((mode, index) => [
      mode, isCampaign(records[index]?.snapshot) ? records[index] : null,
    ])));

  return {
    get persistent() { return persistent; },
    campaigns,
    preferences: () => read('preferences', 'controls'),
    setPreferences: settings => write('preferences', 'controls', settings),
    commit(profile, mode, snapshot, { op = 'save', cloudRevision, recoverySnapshot } = {}) {
      if (!isCampaign(snapshot)) return Promise.reject(failure('invalid_snapshot'));
      const id = key(profile, mode);
      return transact(STORES, 'readwrite', (get, set, remove) =>
        get('campaigns', id, previous => {
          const previousSnapshot = previous?.snapshot;
          if (op === 'save' && previousSnapshot && (
            previousSnapshot.runId !== snapshot.runId
            || previousSnapshot.activeMs > snapshot.activeMs
            || previousSnapshot.deaths > snapshot.deaths
            || previousSnapshot.bestCombo > snapshot.bestCombo
            || checkpointOrder(previousSnapshot) > checkpointOrder(snapshot)
            || (previousSnapshot.cleared && !snapshot.cleared)
            || (previousSnapshot.upgrade1 && previousSnapshot.upgrade1 !== snapshot.upgrade1)
            || (previousSnapshot.upgrade2 && previousSnapshot.upgrade2 !== snapshot.upgrade2)
          )) throw failure('local_conflict');
          const result = {
            snapshot, cloudRevision: cloudRevision ?? previous?.cloudRevision ?? 0,
            updatedAt: new Date().toISOString(), dirty: profile !== 'guest',
            op: writeOperation(op === 'save' && previous?.dirty ? previous.op : op, snapshot),
          };
          if (op === 'replace') {
            remove('pending', id);
            if (isCampaign(recoverySnapshot)) set('preferences', ['recovery', ...id], {
              snapshot: recoverySnapshot, expiresAt: Date.now() + MAX_PENDING_AGE,
            });
          }
          set('campaigns', id, result);
          return result;
        }));
    },
    useRemote(profile, mode, remote) {
      if (!remote || !isCampaign(remote.snapshot)) return Promise.reject(failure('invalid_snapshot'));
      const id = key(profile, mode);
      return transact(STORES, 'readwrite', (get, set, remove) => get('campaigns', id, previous => {
        if (previous?.dirty) set('preferences', ['recovery', ...id], {
          snapshot: previous.snapshot, expiresAt: Date.now() + MAX_PENDING_AGE,
        });
        const result = {
          snapshot: remote.snapshot, cloudRevision: remote.revision,
          updatedAt: remote.updatedAt, dirty: false, op: 'save',
        };
        remove('pending', id);
        set('campaigns', id, result);
        return result;
      }));
    },
    async recovery(profile, mode) {
      const id = ['recovery', ...key(profile, mode)];
      const stored = await read('preferences', id);
      if (stored?.expiresAt > Date.now() && isCampaign(stored.snapshot)) return stored.snapshot;
      if (stored) await transact(['preferences'], 'readwrite', (_, __, remove) => remove('preferences', id));
      return null;
    },
    prepare(profile, mode) {
      const id = key(profile, mode);
      return transact(['pending', 'campaigns'], 'readwrite', (get, set) => get('pending', id, pending => {
        if (pending) {
          if (Date.now() - pending.createdAt > MAX_PENDING_AGE) throw failure('pending_expired');
          return pending;
        }
        return get('campaigns', id, record => {
          if (!record?.dirty) return null;
          const pending = {
            requestId: globalThis.crypto.randomUUID(), expectedRevision: record.cloudRevision,
            op: writeOperation(record.op, record.snapshot), snapshot: record.snapshot, createdAt: Date.now(),
          };
          set('pending', id, pending);
          return pending;
        });
      }));
    },
    acknowledge(profile, mode, requestId, remote) {
      const id = key(profile, mode);
      return transact(['pending', 'campaigns'], 'readwrite', (get, set, remove) =>
        get('pending', id, pending => {
          if (pending?.requestId !== requestId) return;
          return get('campaigns', id, local => {
            remove('pending', id);
            if (!local) return;
            const outOfDate = JSON.stringify(local.snapshot) !== JSON.stringify(pending.snapshot);
            set('campaigns', id, {
              ...local, cloudRevision: remote.revision, dirty: outOfDate,
              op: outOfDate && local.snapshot.runId !== pending.snapshot.runId ? local.op : 'save',
            });
            return outOfDate;
          });
        }));
    },
    clearProfile(profile) {
      return transact(STORES, 'readwrite', (_, __, remove) => {
        for (const mode of CAMPAIGNS) {
          const id = key(profile, mode);
          remove('campaigns', id);
          remove('pending', id);
          remove('preferences', ['recovery', ...id]);
        }
      });
    },
  };
}
