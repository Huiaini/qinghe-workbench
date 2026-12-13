// SPDX-License-Identifier: MIT
// Copyright (c) 2026 yanyu03
import test from 'node:test';
import assert from 'node:assert/strict';
import { JsonSnapshot } from './index.js';

test('captures nested mutation, additions and deletion without serializing a second time', () => {
  let calls = 0;
  const input = { qty: [1], old: false, stable: { toJSON: () => ++calls && 1 } };
  const before = new JsonSnapshot(input);
  input.qty.push(2);
  input.old = undefined;
  input.new = null;
  const after = new JsonSnapshot(input);
  assert.deepEqual(after.diff(before), { json: '{"qty":[1,2],"new":null}', removed: ['old'] });
  assert.equal(after.diff(after), null);
  assert.deepEqual(JSON.parse(before.encode()).qty, [1]);
  assert.equal(calls, 2);
});

test('handles special keys, escaped text and deletion-only changes', () => {
  const record = { ['__proto__']: 2, 'a"b': '一\n二' };
  const saved = new JsonSnapshot(record);
  assert.deepEqual(JSON.parse(saved.diff(new JsonSnapshot()).json), record);
  assert.deepEqual(new JsonSnapshot().diff(saved), { json: '{}', removed: Object.keys(record) });
});

test('rejects invalid roots and cyclic input', () => {
  const cyclic = {};
  cyclic.self = cyclic;
  for (const value of [null, [], true, cyclic]) assert.throws(() => new JsonSnapshot(value), TypeError);
});
