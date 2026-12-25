import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBackend } from './fake-sheet.mjs';

const shift = (id, date, more = {}) => ({ id, date, kind: 'plan', start: '08:00', end: '17:00', breakMin: 60, note: '', ...more });
const ready = () => { const b = loadBackend(); b.setup(); return b; };

test('từ chối khi chưa setup hoặc sai mã', () => {
  const b = loadBackend();
  assert.equal(b.post({}).code, 'setup');
  b.setup();
  assert.equal(b.post({ key: 'sai' }).code, 'key');
  assert.equal(b.post({ key: undefined }).code, 'key');
  assert.equal(JSON.parse(b.postRaw('rác')).ok, false);
});
test('thêm, sửa, xoá', () => {
  const b = ready();
  let r = b.post({ changes: [shift('b', '2026-12-22'), shift('a', '2026-12-21')] });
  assert.deepEqual(r.entries.map(e => e.id), ['a', 'b']);
  r = b.post({ changes: [shift('a', '2026-12-21', { end: '18:00' }), { id: 'b', deleted: true }] });
  assert.equal(r.entries.length, 1); assert.equal(r.entries[0].end, '18:00');
  assert.equal(b.sheets.LichLam.getLastRow(), 2);
  assert.equal(b.post({}).entries.length, 1);
});
test('ghi chú giống công thức vẫn là chữ và đọc lại nguyên vẹn', () => {
  const b = ready();
  for (const note of ['=1+1', "'a", '-x', '@b']) {
    b.post({ changes: [shift('a', '2026-12-21', { note })] });
    assert.equal(b.post({}).entries[0].note, note);
  }
});
test('dòng nhập tay: tự gán ID, hiểu Date của Sheet, giữ dòng sai', () => {
  const b = ready();
  b.sheets.LichLam.getRange(2, 1, 3, 8).setValues([
    ['', new Date('2026-12-21T00:00:00Z'), 'Thực tế', new Date('1899-12-30T08:00:00Z'), '17:30', 60, '', ''],
    ['', '5/12/2026', 'dự định', '8:00', '12:00', '', 'thu ngân', ''],
    ['', 'hôm qua', 'Thực tế', '8:00', '12:00', '', 'chưa rõ', ''],
  ]);
  const r = b.post({});
  assert.deepEqual(r.entries.map(e => [e.date, e.start, e.end, e.kind]), [['2026-12-05', '08:00', '12:00', 'plan'], ['2026-12-21', '08:00', '17:30', 'real']]);
  assert.ok(r.entries.every(e => e.id));
  assert.equal(b.sheets.LichLam.cells[4][2], 'hôm qua');
  assert.deepEqual(b.post({}).entries, r.entries);
});
test('cài đặt lưu và đọc lại', () => {
  const b = ready();
  assert.equal(b.post({}).settings, null);
  const s = { rates: [{ from: '2026-12-01', rate: 1100 }], nightStart: '22:00' };
  b.post({ settings: s });
  assert.deepEqual(b.post({}).settings, s);
});
