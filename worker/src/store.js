// Alina's data on the server: one Durable Object with SQLite storage (free plan, created on deploy).
// The app keeps a copy on the phone and syncs the whole state; pictures are stored separately.
import { DurableObject } from 'cloudflare:workers';

const CHUNK = 900_000; // stay under the 2 MB per-value limit

export class Store extends DurableObject {
  async #putBig(key, text) {
    const n = Math.ceil(text.length / CHUNK) || 1;
    const entries = { [key + ':n']: n };
    for (let i = 0; i < n; i++) entries[`${key}:${i}`] = text.slice(i * CHUNK, (i + 1) * CHUNK);
    const old = (await this.ctx.storage.get(key + ':n')) || 0;
    await this.ctx.storage.put(entries);
    for (let i = n; i < old; i++) await this.ctx.storage.delete(`${key}:${i}`);
  }
  async #getBig(key) {
    const n = await this.ctx.storage.get(key + ':n');
    if (!n) return null;
    const parts = await this.ctx.storage.get(Array.from({ length: n }, (_, i) => `${key}:${i}`));
    return Array.from({ length: n }, (_, i) => parts.get(`${key}:${i}`) || '').join('');
  }
  async #delBig(key) {
    const n = (await this.ctx.storage.get(key + ':n')) || 0;
    await this.ctx.storage.delete([key + ':n', ...Array.from({ length: n }, (_, i) => `${key}:${i}`)]);
  }

  async getState() {
    const rev = (await this.ctx.storage.get('rev')) || 0;
    const text = await this.#getBig('state');
    return { rev, data: text ? JSON.parse(text) : null };
  }
  // Optimistic concurrency: the phone sends the revision it started from.
  async putState(baseRev, data) {
    const rev = (await this.ctx.storage.get('rev')) || 0;
    if (baseRev !== rev) return { conflict: true, ...(await this.getState()) };
    await this.#putBig('state', JSON.stringify(data));
    await this.ctx.storage.put('rev', rev + 1);
    return { rev: rev + 1 };
  }
  async putFile(id, dataUrl) { await this.#putBig('file:' + id, dataUrl); return { ok: true }; }
  async getFile(id) { return { dataUrl: await this.#getBig('file:' + id) }; }
  async delFile(id) { await this.#delBig('file:' + id); return { ok: true }; }
}
