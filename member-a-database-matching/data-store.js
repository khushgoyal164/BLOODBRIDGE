// Member A: Data_Store. The only module that touches browser storage.
// State = { donors: [], requests: [], inventory: [], alerts: [] }, dates as ISO strings.

import { buildSampleData } from './sample-data.js';

/** localStorage key for all BLOODBRIDGE data. */
export const STORAGE_KEY = 'bloodbridge.v1';

const STATE_KEYS = ['donors', 'requests', 'inventory', 'alerts'];

/** @returns {{donors: [], requests: [], inventory: [], alerts: []}} */
export function emptyState() {
  return { donors: [], requests: [], inventory: [], alerts: [] };
}

/**
 * Convert a State to a JSON string. Date objects become ISO strings.
 * @param {object} state
 * @returns {string}
 */
export function serialize(state) {
  return JSON.stringify(state);
}

/**
 * Parse a JSON string into a State. Throws if the text is not valid JSON
 * or any of the four arrays is missing.
 * @param {string} text
 * @returns {object}
 */
export function deserialize(text) {
  const state = JSON.parse(text);
  if (state === null || typeof state !== 'object' || Array.isArray(state)) {
    throw new Error('Invalid BLOODBRIDGE state: not an object');
  }
  for (const key of STATE_KEYS) {
    if (!Array.isArray(state[key])) {
      throw new Error(`Invalid BLOODBRIDGE state: "${key}" is not an array`);
    }
  }
  return state;
}

/**
 * Next ID for a prefix: one more than the highest numeric suffix among
 * items with that prefix, zero-padded to 4 digits (e.g. "D-0021").
 * @param {string} prefix e.g. "D", "R", "U", "AL"
 * @param {{id?: string}[]} items
 * @returns {string}
 */
export function nextId(prefix, items) {
  const pattern = new RegExp(`^${prefix}-(\\d+)$`);
  let max = 0;
  for (const item of items || []) {
    const match = typeof item?.id === 'string' ? item.id.match(pattern) : null;
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}-${String(max + 1).padStart(4, '0')}`;
}

/**
 * In-memory storage with the localStorage API, backed by a Map.
 * Used in tests and as a fallback when localStorage is unavailable.
 */
export function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
    clear: () => { map.clear(); },
  };
}

/** Returns globalThis.localStorage if it exists and accepts writes, else null. */
function probeLocalStorage() {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return null;
    const probe = '__bloodbridge_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return null;
  }
}

/**
 * Create a Data_Store.
 *
 * `buildSeed(now)` returns the State used when storage is empty, corrupt, or
 * reset. It defaults to buildSampleData from sample-data.js (Req 2.1–2.3, 2.5).
 * Pass `emptyState` (or any builder) to override, e.g. in tests.
 *
 * @param {Storage} [storage] defaults to localStorage, or memory if unavailable
 * @param {Date} [now]
 * @param {(now: Date) => object} [buildSeed]
 */
export function createStore(storage, now = new Date(), buildSeed = buildSampleData) {
  let persistent = true;
  if (!storage) {
    storage = probeLocalStorage();
    if (!storage) {
      storage = createMemoryStorage();
      persistent = false;
    }
  }

  function save(state) {
    storage.setItem(STORAGE_KEY, serialize(state));
  }

  function seed(seedNow) {
    // Round-trip so stored and returned state match (Dates become ISO strings).
    const state = deserialize(serialize(buildSeed(seedNow)));
    save(state);
    return state;
  }

  function load() {
    const text = storage.getItem(STORAGE_KEY);
    if (text === null || text === undefined) return seed(now);
    try {
      return deserialize(text);
    } catch (err) {
      console.warn('BLOODBRIDGE: stored data is corrupt, re-seeding sample data.', err);
      return seed(now);
    }
  }

  function reset(resetNow = new Date()) {
    return seed(resetNow);
  }

  /** Load, apply `fn(state)`, save, and return fn's result. */
  function mutate(fn) {
    const state = load();
    const result = fn(state);
    save(state);
    return result;
  }

  function addDonor(donor) {
    return mutate((state) => {
      const saved = { ...donor, id: nextId('D', state.donors) };
      state.donors.push(saved);
      return { ...saved };
    });
  }

  function addRequest(request) {
    return mutate((state) => {
      const saved = { ...request, id: nextId('R', state.requests) };
      state.requests.push(saved);
      return { ...saved };
    });
  }

  /** Adds alerts, assigning IDs to any without one. Returns the saved alerts. */
  function addAlerts(alerts) {
    return mutate((state) => {
      const saved = [];
      for (const alert of alerts) {
        const copy = { ...alert };
        if (!copy.id) copy.id = nextId('AL', state.alerts);
        state.alerts.push(copy);
        saved.push({ ...copy });
      }
      return saved;
    });
  }

  function updateIn(listKey, id, patch) {
    return mutate((state) => {
      const index = state[listKey].findIndex((item) => item.id === id);
      if (index === -1) return null;
      const updated = { ...state[listKey][index], ...patch, id };
      state[listKey][index] = updated;
      return { ...updated };
    });
  }

  function updateAlert(id, patch) {
    return updateIn('alerts', id, patch);
  }

  function updateRequest(id, patch) {
    return updateIn('requests', id, patch);
  }

  /** Returns the donor whose trimmed phone equals the trimmed input, or null. */
  function findDonorByPhone(phone) {
    const target = String(phone ?? '').trim();
    const donor = load().donors.find((d) => String(d.phone ?? '').trim() === target);
    return donor || null;
  }

  return {
    persistent,
    load,
    save,
    reset,
    addDonor,
    addRequest,
    addAlerts,
    updateAlert,
    updateRequest,
    findDonorByPhone,
  };
}
