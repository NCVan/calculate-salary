import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/calc.js';

let n = 0;
const E = (date, kind, start, end, breakMin = 0) => ({ id: 'e' + ++n, date, kind, start, end, breakMin, note: '' });
const S = C.cleanSettings({ rates: [{ from: C.ALL_TIME, rate: 1000 }] });

test('giờ, tiền, nghỉ giữa ca, qua nửa đêm', () => {
  assert.deepEqual(C.calcShift(E('2026-12-21', 'real', '17:00', '22:30'), S), { min: 330, night: 0, pay: 5500 });
  assert.equal(C.calcShift(E('2026-12-21', 'real', '09:00', '18:00', 60), S).min, 480);
  assert.equal(C.calcShift(E('2026-12-21', 'real', '22:00', '03:00'), S).min, 300);
});
test('phụ thu đêm', () => {
  const r = C.calcShift(E('2026-12-21', 'real', '20:00', '00:00'), { ...S, nightPct: 25 });
  assert.equal(r.night, 120); assert.equal(r.pay, 4500);
});
test('đổi phút sang giờ, quay vòng qua nửa đêm', () => {
  assert.equal(C.fromMin(22 * 60 + 330), '03:30'); assert.equal(C.fromMin(-30), '23:30');
});
test('tăng lương chỉ tính từ ngày áp dụng', () => {
  const r = C.setRate(S.rates, 1200, '2026-12-10');
  assert.equal(C.rateOn(r, '2026-12-09'), 1000); assert.equal(C.rateOn(r, '2026-12-10'), 1200);
  assert.deepEqual(C.setRate(r, 1500, C.ALL_TIME), [{ from: C.ALL_TIME, rate: 1500 }]);
  assert.equal(C.rateOn([{ from: '2026-12-10', rate: 9 }], '2026-01-01'), 9);
  assert.equal(C.rateOn([], '2026-01-01'), 0);
});
test('có thực tế thì dùng thực tế, không cộng hai lần', () => {
  const days = C.byDay([
    E('2026-12-01', 'plan', '17:00', '22:00'), E('2026-12-01', 'real', '17:00', '23:00'),
    E('2026-12-02', 'plan', '17:00', '22:00'),
    E('2026-11-30', 'real', '08:00', '10:00'), E('2026-11-30', 'real', '12:00', '13:00'),
  ], S);
  const t = C.totals(days, ['2026-12']);
  assert.deepEqual([t.realPay, t.planPay, t.pay, t.days], [6000, 5000, 11000, 2]);
  assert.equal(C.totals(days, ['2026-11', '2026-12']).pay, 14000);
  assert.equal(C.totals(days, []).pay, 0);
});
test('kiểm tra ca: dự định và thực tế được trùng giờ, cùng loại thì không', () => {
  const a = E('2026-12-21', 'plan', '22:00', '06:00');
  assert.equal(C.checkShift(E('2026-12-21', 'real', '22:00', '06:00'), [a]), '');
  assert.match(C.checkShift(E('2026-12-22', 'plan', '05:00', '09:00'), [a]), /Trùng/);
  assert.equal(C.checkShift(E('2026-12-22', 'plan', '06:00', '09:00'), [a]), '');
  for (const bad of [['', '09:00'], ['08:00', ''], ['08:00', '08:00'], ['08:00', '09:00', 60]]) assert.notEqual(C.checkShift(E('2026-12-21', 'plan', ...bad)), '');
  assert.notEqual(C.checkShift(E('2026-02-30', 'plan', '08:00', '09:00')), '');
});
test('tháng', () => {
  assert.equal(C.monthDays('2028-02').length, 29);
  assert.equal(C.addMonths('2026-12', 1), '2027-01'); assert.equal(C.addMonths('2026-01', -1), '2025-12');
});
test('cài đặt hỏng được làm sạch', () => {
  const s = C.cleanSettings({ currency: '<b>', nightPct: 'x', nightStart: '99:00', rates: [{ from: 'a', rate: 1 }, null, { from: '2026-01-01', rate: '5' }] });
  assert.deepEqual(s, { ...C.DEFAULTS, rates: [{ from: '2026-01-01', rate: 5 }] });
});
test('danh sách việc: mặc định, bỏ trùng và ô trống, cho phép xoá hết', () => {
  assert.deepEqual(C.cleanSettings().jobs, ['Thu ngân', 'Làm bếp']);
  assert.deepEqual(C.cleanSettings({ jobs: [' Rửa bát ', 'Rửa bát', '', null] }).jobs, ['Rửa bát']);
  assert.deepEqual(C.cleanSettings({ jobs: [] }).jobs, []);
});
