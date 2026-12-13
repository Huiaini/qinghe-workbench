// SPDX-License-Identifier: MIT
// Copyright (c) 2026 yanyu03
// Keep encoded values private so caller mutations cannot alter earlier snapshots.
export class JsonSnapshot {
  #fields = new Map();

  constructor(record = {}) {
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      throw new TypeError('Expected a JSON record');
    }
    for (const key of Object.keys(record)) {
      const value = JSON.stringify(record[key]);
      if (value !== undefined) this.#fields.set(key, value);
    }
  }

  #encode(entries) {
    const parts = [];
    for (const [key, json] of entries) parts.push(JSON.stringify(key) + ':' + json);
    return '{' + parts.join(',') + '}';
  }

  encode() {
    return this.#encode(this.#fields);
  }

  diff(previous) {
    const updates = [];
    const removed = [];
    for (const pair of this.#fields) {
      if (previous.#fields.get(pair[0]) !== pair[1]) updates.push(pair);
    }
    for (const key of previous.#fields.keys()) {
      if (!this.#fields.has(key)) removed.push(key);
    }
    if (!updates.length && !removed.length) return null;
    return { json: this.#encode(updates), removed };
  }
}
