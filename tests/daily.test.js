import { test } from 'node:test';
import assert from 'node:assert/strict';
import { teachingWeek, waitingHomework } from '../src/stores/daily.js';
import { replaceState } from '../src/stores/session.js';
import { defaultState } from '../src/stores/schema.js';

test('从周日开始的七天按时间排序，并应用调课和停课', () => {
  const state = defaultState();
  state.settings.periods = [{ id:'b', start:'11:00' }, { id:'a', start:'8:00' }];
  state.tt = { '1|b':{cid:'b'}, '1|a':{cid:'a'}, '2|a':{cid:'a'} };
  state.changes = [
    {date:'2026-12-14',pid:'a',cid:'c',act:'change'},
    {date:'2026-12-15',pid:'*',act:'cancel'},
  ];
  replaceState(state);
  const days = teachingWeek('2026-12-13');
  assert.equal(days.length,7);
  assert.equal(days[0].lessons.length,0);
  assert.deepEqual(days[1].lessons.map(l=>l.slot.cid),['c','b']);
  assert.equal(days[2].lessons.length,0);
  assert.equal(days[6].date,'2026-12-19');
});

test('已标记未交不计入待登记，跳过已删除的班级，按截止日排序', () => {
  const state = defaultState();
  state.classes=[{id:'a',students:[{id:'s'}]}];
  state.hw=[
    {id:'missing',cid:'a',st:{s:'miss'}},
    {id:'later',cid:'a',due:'2026-12-16',st:{}},
    {id:'orphan',cid:'b',st:{}},
    {id:'soon',cid:'a',due:'2026-12-14',st:{}},
  ];
  replaceState(state);
  assert.deepEqual(waitingHomework().map(row=>row.item.id),['soon','later']);
});
