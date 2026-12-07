// All app data lives on the phone: small records in localStorage, pictures and queued
// recordings in IndexedDB. Error statistics are computed from the conversations themselves.

const KEY = 'esc.v1';
const DEFAULT = {
  profile: { goal: 'B2', hardcore: false, stress: false, tts: true, errorSort: 'priority' },
  sessions: [],
  words: [],
  rules: {},
};

let db = load();
const listeners = new Set();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw) return { ...structuredClone(DEFAULT), ...raw, profile: { ...DEFAULT.profile, ...raw.profile } };
  } catch {}
  return structuredClone(DEFAULT);
}
let profileSnap = JSON.stringify(db.profile);
function writeLocal() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { console.warn('save failed', e); }
}
// Every change: write to the phone right away, then send to the server a moment later.
export function save() {
  db.rev = (db.rev || 0) + 1;
  const snap = JSON.stringify(db.profile);
  if (snap !== profileSnap) { db.profileAt = Date.now(); profileSnap = snap; }
  writeLocal();
  listeners.forEach((f) => f());
  schedulePush();
}
export const data = () => db;
export const onChange = (f) => listeners.add(f);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- Settings for the server (kept from the first prototype) ----------
export const server = {
  get url() { let u = ls('apiUrl'); if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u; return u.replace(/\/+$/, ''); },
  get key() { return ls('apiKey'); },
  set(url, key) { lsSet('apiUrl', url.trim()); lsSet('apiKey', key.trim()); },
  get ready() { return !!(this.url && this.key); },
};
function ls(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch {} }

// ---------- Sessions ----------
export const session = (id) => db.sessions.find((s) => s.id === id);
export const activeSession = () => db.sessions.find((s) => s.status === 'active');
export const doneSessions = () => db.sessions.filter((s) => s.status !== 'active').sort((a, b) => b.start - a.start);

export function newSession({ scenario, mode, materialId = null, materialText = '', materialKind = '' }) {
  for (const s of db.sessions) if (s.status === 'active') s.status = s.messages.some((m) => m.who === 'me') ? 'nosummary' : 'discarded';
  db.sessions = db.sessions.filter((s) => s.status !== 'discarded');
  const s = { id: uid(), scenario, mode, status: 'active', start: Date.now(), end: null, materialId, materialText, materialKind, messages: [], summary: null };
  db.sessions.push(s);
  save();
  return s;
}

// Delete a conversation and everything learned only from it. Words already copied to Memoria stay.
export function deleteSession(id) {
  const s = session(id);
  if (!s) return;
  db.sessions = db.sessions.filter((x) => x.id !== id);
  db.deleted = [...new Set([...(db.deleted || []), id])];
  for (const w of db.words) {
    w.sources = w.sources.filter((src) => src.sessionId !== id);
    w.count = w.sources.length;
  }
  const gone = db.words.filter((w) => !(w.count > 0 || w.status === 'memoria')).map((w) => w.id);
  db.deletedWords = [...new Set([...(db.deletedWords || []), ...gone])];
  db.words = db.words.filter((w) => !gone.includes(w.id));
  const fileIds = [s.materialId, ...s.messages.map((m) => m.materialId)].filter(Boolean);
  for (const f of fileIds) { files.del(f).catch(() => {}); remote('/file/del', { id: f }).catch(() => {}); }
  save();
}

export function addMessage(s, m) { const msg = { id: uid(), at: Date.now(), ...m }; s.messages.push(msg); save(); return msg; }

export const answers = (s) => s.messages.filter((m) => m.who === 'me' && m.status === 'ok' && !m.retell);

// ---------- Severity and score (2 Продукт/Итог-сессии.md) ----------
const PENALTY = { minor: 10, notable: 40, major: 80 };
const SEV_RANK = { minor: 1, notable: 2, major: 3 };

// A frequent minor mistake (5+ times overall) is raised to "notable" and always shown.
export function severityOf(c) {
  if (c.severity !== 'minor') return c.severity;
  return topicCount(c.topic) >= 5 ? 'notable' : 'minor';
}
let countCache = null;
onChange(() => { countCache = null; });
function topicCount(topic) {
  if (!countCache) {
    countCache = {};
    for (const s of db.sessions) for (const m of answers(s)) for (const c of m.corrections || []) countCache[c.topic] = (countCache[c.topic] || 0) + 1;
  }
  return countCache[topic] || 0;
}
export const visible = (c) => db.profile.hardcore || severityOf(c) !== 'minor';

export function score(s) {
  const list = answers(s);
  let total = 0, n = 0;
  for (const m of list) {
    const k = Math.max(1, m.sentences || 1);
    const per = new Array(k).fill(100);
    for (const c of m.corrections || []) {
      if (!visible(c)) continue;
      const i = Math.min(k - 1, Math.max(0, c.sentence | 0));
      per[i] = Math.max(0, per[i] - PENALTY[severityOf(c)]);
    }
    total += per.reduce((a, b) => a + b, 0); n += k;
  }
  return n ? Math.round(total / n) : null;
}

export function speechStats(s) {
  const list = answers(s);
  const secs = list.reduce((a, m) => a + (m.metrics?.seconds || 0), 0);
  const words = list.reduce((a, m) => a + (m.metrics?.words || 0), 0);
  return { answers: list.length, minutes: Math.max(1, Math.round((s.end || Date.now()) - s.start) / 60000 | 0), wpm: secs > 2 ? Math.round(words / secs * 60) : 0, speech: secs };
}

// ---------- Error patterns ----------
const DAY = 86400000;
export function patterns() {
  const map = new Map();
  const sessions = db.sessions.filter((s) => s.status !== 'discarded').sort((a, b) => a.start - b.start);
  for (const s of sessions) {
    for (const m of answers(s)) {
      const used = new Set([...(m.used_topics || []), ...(m.corrections || []).map((c) => c.topic)]);
      const wrong = new Set((m.corrections || []).filter(visible).map((c) => c.topic));
      for (const t of used) {
        const p = map.get(t) || { topic: t, category: 'grammar', uses: [], cases: [], worst: 'minor', bySession: new Map() };
        p.uses.push({ at: m.at, wrong: wrong.has(t) });
        const prev = p.bySession.get(s.id) || false;
        p.bySession.set(s.id, prev || wrong.has(t));
        map.set(t, p);
      }
      for (const c of (m.corrections || []).filter(visible)) {
        const p = map.get(c.topic);
        p.category = c.category || p.category;
        const sev = severityOf(c);
        if (SEV_RANK[sev] > SEV_RANK[p.worst]) p.worst = sev;
        p.cases.push({ ...c, severity: sev, at: m.at, sessionId: s.id, marked: m.marked, text: m.text, all: [...(m.corrections || []), ...(m.cleanups || [])], title: s.scenario.title || s.scenario.ru });
      }
    }
  }
  const now = Date.now();
  const out = [];
  for (const p of map.values()) {
    if (!p.cases.length) continue;
    const share = (from, to) => { const u = p.uses.filter((x) => x.at >= from && x.at < to); return u.length ? Math.round(100 * u.filter((x) => x.wrong).length / u.length) : null; };
    const flags = [...p.bySession.values()];
    let streak = 0;
    for (let i = flags.length - 1; i >= 0 && !flags[i]; i--) streak++;
    const last = p.cases[p.cases.length - 1].at;
    out.push({
      topic: p.topic, category: p.category, severity: p.worst,
      count: p.cases.length, uses: p.uses.length,
      now: share(now - 30 * DAY, now + 1) ?? share(0, now + 1),
      before: share(now - 60 * DAY, now - 30 * DAY),
      last, streak: Math.min(streak, 3), closed: streak >= 3,
      cases: p.cases.slice().reverse(),
      weekly: Array.from({ length: 6 }, (_, i) => share(now - (6 - i) * 7 * DAY, now - (5 - i) * 7 * DAY)),
      priority: p.cases.length * ((share(0, now + 1) || 0) / 100) * (now - last < 7 * DAY ? 1.5 : 1),
    });
  }
  return out;
}

export const CATEGORY = { grammar: 'Грамматика', vocabulary: 'Лексика', word_order: 'Порядок слов' };
export const SEVERITY = { major: 'грубая', notable: 'заметная', minor: 'мелкая' };

export const SORTS = {
  priority: { label: 'Сначала важные', fn: (a, b) => b.priority - a.priority },
  frequent: { label: 'Сначала частые', fn: (a, b) => b.count - a.count },
  share: { label: 'Больше всего ошибок', fn: (a, b) => (b.now || 0) - (a.now || 0) },
  recent: { label: 'Сначала недавние', fn: (a, b) => b.last - a.last },
};

export function topTopics(n = 3) {
  return patterns().filter((p) => !p.closed).sort(SORTS.priority.fn).slice(0, n).map((p) => p.topic);
}

// ---------- Words ----------
const norm = (s) => s.toLowerCase().replace(/\b(sth|smb|sb|something|somebody|the|a|an|to)\b/g, '').replace(/[^a-z]+/g, ' ').trim();
export function addWords(s, words) {
  for (const w of words) {
    if (!w.en) continue;
    const found = db.words.find((x) => norm(x.en) === norm(w.en));
    const source = { sessionId: s.id, at: Date.now(), instead: w.instead || '' };
    if (found) { found.count += 1; found.sources.push(source); continue; }
    db.words.push({ id: uid(), en: w.en, ru: w.ru, instead: w.instead || '', status: 'new', count: 1, sources: [source], added: Date.now(), exported: null });
  }
  save();
}
export function practiceWords() {
  return db.words.filter((w) => w.status === 'new').slice(-6).map((w) => w.en);
}

// ---------- Level ----------
export const CEFR = ['A2', 'A2+', 'B1', 'B1+', 'B2', 'B2+', 'C1'];
const lvNum = (l) => Math.max(0, CEFR.indexOf(String(l || '').trim().toUpperCase()));
export function levels() {
  const list = doneSessions().filter((s) => s.summary?.levels).slice(0, 10);
  if (list.length < 3) return { enough: false, count: list.length };
  const avg = (k) => CEFR[Math.round(list.reduce((a, s) => a + lvNum(s.summary.levels[k]), 0) / list.length)];
  const skills = { grammar: avg('grammar'), vocabulary: avg('vocabulary'), coherence: avg('coherence'), fluency: avg('fluency') };
  const overall = CEFR[Math.round(Object.values(skills).reduce((a, l) => a + lvNum(l), 0) / 4)];
  return { enough: true, overall, skills, pos: (l) => lvNum(l) / (CEFR.length - 1) };
}
export function currentLevel() {
  const l = levels();
  if (l.enough) return l.overall;
  const last = answers(activeSession() || { messages: [] }).at(-1)?.levels;
  return last?.grammar || 'B1+';
}

export function weeklyScores() {
  const now = Date.now();
  return Array.from({ length: 6 }, (_, i) => {
    const from = now - (6 - i) * 7 * DAY, to = now - (5 - i) * 7 * DAY;
    const xs = doneSessions().filter((s) => s.start >= from && s.start < to).map(score).filter((x) => x != null);
    return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
  });
}

// ---------- IndexedDB for pictures and the offline queue ----------
let idbp = null;
function idb() {
  if (!idbp) idbp = new Promise((res, rej) => {
    const r = indexedDB.open('esc', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('files'); r.result.createObjectStore('queue'); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return idbp;
}
async function tx(store, mode, fn) {
  const d = await idb();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => res(req?.result);
    t.onerror = () => rej(t.error);
  });
}
export const files = {
  put: (id, v) => tx('files', 'readwrite', (s) => s.put(v, id)),
  get: (id) => tx('files', 'readonly', (s) => s.get(id)),
  del: (id) => tx('files', 'readwrite', (s) => s.delete(id)),
};
export const queue = {
  put: (id, v) => tx('queue', 'readwrite', (s) => s.put(v, id)),
  del: (id) => tx('queue', 'readwrite', (s) => s.delete(id)),
  all: () => tx('queue', 'readonly', (s) => s.getAll()),
};


// ---------- Sync with the server (a Durable Object behind our worker) ----------
// The phone keeps a full copy. The server keeps the master copy, so data survives
// deleting the home-screen icon or switching browsers.
const sync = { status: 'idle', at: 0, timer: null, running: null, pulled: false };
const syncListeners = new Set();
export const syncState = () => ({ status: server.ready ? sync.status : 'off', at: sync.at, pulled: sync.pulled });
export const onSync = (f) => syncListeners.add(f);
const setSync = (status) => { sync.status = status; if (status === 'ok') sync.at = Date.now(); syncListeners.forEach((f) => f()); };

async function remote(path, body) {
  if (!server.ready) throw new Error('no_server');
  const res = await fetch(server.url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-App-Key': server.key }, body: JSON.stringify(body) });
  const out = await res.json().catch(() => ({}));
  if (res.status === 409) return { ...out, conflict: true };
  if (!res.ok) throw new Error(out.error || 'http_' + res.status);
  return out;
}

function schedulePush() {
  clearTimeout(sync.timer);
  sync.timer = setTimeout(() => syncNow(), 1500);
}

const LOCAL_ONLY = ['syncedRev', 'pendingFiles'];
function forServer(d) {
  const out = {};
  for (const [k, v] of Object.entries(d)) if (!LOCAL_ONLY.includes(k)) out[k] = v;
  out.sessions = d.sessions.map(({ building, ...s }) => s);
  return out;
}

// ---------- Export: one JSON file with everything, plus ready-made statistics ----------
// For reading by Claude or a person: raw conversations and words, and the same numbers the app shows.
export function exportData() {
  const iso = (t) => (t ? new Date(t).toISOString() : null);
  const sessions = db.sessions.filter((s) => s.status !== 'discarded').sort((a, b) => a.start - b.start);
  const stats = {
    level: levels(),
    weeklyScores: weeklyScores(),
    topTopics: topTopics(5),
    errors: patterns().sort(SORTS.priority.fn).map(({ cases, ...p }) => ({
      ...p, last: iso(p.last),
      examples: cases.slice(0, 5).map((c) => ({ said: c.original, better: c.fixed, why: c.why || '', severity: c.severity, at: iso(c.at), conversation: c.title })),
    })),
    conversations: sessions.map((s) => ({ id: s.id, title: s.scenario?.title || s.scenario?.ru || '', start: iso(s.start), end: iso(s.end), status: s.status, score: score(s), speech: speechStats(s), levels: s.summary?.levels || null })),
    words: { total: db.words.length, new: db.words.filter((w) => w.status === 'new').length, inMemoria: db.words.filter((w) => w.status === 'memoria').length },
  };
  return { app: 'Speaking Coach', exportedAt: new Date().toISOString(), stats, data: forServer(db) };
}

// Merge two copies: union of conversations and words, deletions win, newer profile wins.
function merge(a, b) {
  if (!b) return a;
  const deleted = new Set([...(a.deleted || []), ...(b.deleted || [])]);
  const deletedWords = new Set([...(a.deletedWords || []), ...(b.deletedWords || [])]);
  const weight = (s) => s.messages.length * 10 + (s.summary ? 5 : 0) + (s.status !== 'active' ? 1 : 0);
  const sessions = new Map();
  for (const s of [...b.sessions || [], ...a.sessions || []]) {
    if (deleted.has(s.id)) continue;
    const cur = sessions.get(s.id);
    if (!cur || weight(s) >= weight(cur)) sessions.set(s.id, s);
  }
  const words = new Map();
  for (const w of [...b.words || [], ...a.words || []]) {
    if (deletedWords.has(w.id)) continue;
    const key = norm(w.en);
    const cur = words.get(key);
    if (!cur) { words.set(key, w); continue; }
    const srcs = [...cur.sources];
    for (const x of w.sources) if (!srcs.some((y) => y.sessionId === x.sessionId && y.at === x.at)) srcs.push(x);
    const keep = w.status === 'memoria' || cur.status !== 'memoria' && (w.exported || 0) >= (cur.exported || 0) ? w : cur;
    // Update the phone's own object in place, so open screens keep working with it.
    words.set(key, Object.assign(w, { ...keep, sources: srcs, count: srcs.length }));
  }
  const newer = (a.profileAt || 0) >= (b.profileAt || 0) ? a : b;
  return {
    ...b, ...a,
    profile: { ...DEFAULT.profile, ...newer.profile }, profileAt: newer.profileAt || 0,
    sessions: [...sessions.values()].sort((x, y) => x.start - y.start),
    words: [...words.values()],
    rules: { ...(b.rules || {}), ...(a.rules || {}) },
    deleted: [...deleted], deletedWords: [...deletedWords],
  };
}

export function syncNow() {
  if (!server.ready) { setSync('off'); return Promise.resolve(); }
  if (sync.running) { schedulePush(); return sync.running; }
  sync.running = (async () => {
    setSync('syncing');
    try {
      let remoteState = await remote('/state/get', {});
      const startRev = db.rev || 0;
      let next = db;
      const changedRemotely = remoteState.rev !== (db.syncedRev || 0);
      const changedHere = startRev !== (db.pushedRev || 0);
      sync.pulled = !!(changedRemotely && remoteState.data);
      if (sync.pulled) next = merge(db, remoteState.data);
      if (changedHere || changedRemotely) {
        for (let i = 0; i < 4; i++) {
          const r = await remote('/state/put', { baseRev: remoteState.rev, data: forServer(next) });
          if (!r.conflict) { remoteState = { rev: r.rev }; break; }
          remoteState = r;
          next = merge(next, r.data);
        }
      }
      // Keep changes made on the phone while we were talking to the server.
      if ((db.rev || 0) !== startRev) next = merge(db, next);
      const localRev = db.rev || 0;
      db = { ...next, rev: localRev, syncedRev: remoteState.rev, pushedRev: localRev === startRev ? localRev : startRev, pendingFiles: db.pendingFiles || [] };
      profileSnap = JSON.stringify(db.profile);
      writeLocal();
      await pushPendingFiles();
      setSync('ok');
      listeners.forEach((f) => f());
      if ((db.rev || 0) !== (db.pushedRev || 0)) schedulePush();
    } catch (e) {
      setSync(navigator.onLine ? 'error' : 'offline');
    } finally {
      sync.running = null;
    }
  })();
  return sync.running;
}

// Pictures: kept on the phone, uploaded to the server, downloaded when missing.
export async function uploadFile(id) {
  try {
    const f = await files.get(id);
    if (f) await remote('/file/put', { id, dataUrl: JSON.stringify(f) });
    db.pendingFiles = (db.pendingFiles || []).filter((x) => x !== id);
  } catch {
    db.pendingFiles = [...new Set([...(db.pendingFiles || []), id])];
  }
  writeLocal();
}
async function pushPendingFiles() {
  for (const id of [...(db.pendingFiles || [])]) await uploadFile(id);
}
export async function getFile(id) {
  const local = await files.get(id).catch(() => null);
  if (local) return local;
  try {
    const r = await remote('/file/get', { id });
    if (!r.dataUrl) return null;
    const f = JSON.parse(r.dataUrl);
    await files.put(id, f).catch(() => {});
    return f;
  } catch { return null; }
}
