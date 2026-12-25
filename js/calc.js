// Phần tính giờ và tính tiền. Không đụng tới giao diện nên test được bằng Node.

export const DEFAULTS = {
  currency: 'VND',
  rates: [],            // [{ from: 'YYYY-MM-DD', rate }], lương mỗi giờ kể từ ngày đó
  jobs: ['Thu ngân', 'Làm bếp'], // các lựa chọn của ô "Làm gì"
  nightPct: 0,          // % cộng thêm cho giờ đêm, 0 = không dùng
  nightStart: '22:00',
  nightEnd: '05:00',
};
export const KINDS = ['plan', 'real'];
export const ALL_TIME = '0000-01-01';

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const pad = n => String(n).padStart(2, '0');
export const isTime = s => TIME.test(s);
export const toMin = s => { const m = TIME.exec(s); return m ? m[1] * 60 + +m[2] : NaN; };
export const fromMin = n => { n = ((n % 1440) + 1440) % 1440; return `${pad(Math.floor(n / 60))}:${pad(n % 60)}`; };

// Ngày dạng 'YYYY-MM-DD', tính theo lịch, không dính múi giờ.
const utc = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const fmt = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s) && fmt(utc(s)) === s;
export const addDays = (s, n) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return fmt(d); };
export const weekday = s => utc(s).getUTCDay();
export const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number), i = y * 12 + m - 1 + n; return `${Math.floor(i / 12)}-${pad(i % 12 + 1)}`; };
export function monthDays(ym) {
  const out = [];
  for (let d = ym + '-01'; d.startsWith(ym); d = addDays(d, 1)) out.push(d);
  return out;
}

// Cài đặt trong Sheet có thể bị sửa tay, nên kiểm tra lại trước khi dùng.
export function cleanSettings(raw) {
  const s = { ...DEFAULTS, rates: [], jobs: [...DEFAULTS.jobs] };
  if (/^[A-Z]{3}$/.test(raw?.currency)) s.currency = raw.currency;
  if (+raw?.nightPct > 0 && +raw.nightPct <= 500) s.nightPct = +raw.nightPct;
  if (isTime(raw?.nightStart)) s.nightStart = raw.nightStart;
  if (isTime(raw?.nightEnd)) s.nightEnd = raw.nightEnd;
  if (Array.isArray(raw?.jobs)) s.jobs = [...new Set(raw.jobs.map(j => String(j ?? '').trim().slice(0, 40)).filter(Boolean))].slice(0, 30);
  if (Array.isArray(raw?.rates)) {
    s.rates = raw.rates
      .filter(r => /^\d{4}-\d\d-\d\d$/.test(r?.from) && Number.isFinite(+r.rate) && +r.rate >= 0)
      .map(r => ({ from: r.from, rate: +r.rate }))
      .sort((a, b) => a.from < b.from ? -1 : 1);
  }
  return s;
}

/** Lương mỗi giờ của một ngày. Ngày trước mốc đầu tiên dùng luôn mốc đầu tiên. */
export function rateOn(rates, date) {
  let r = rates[0]?.rate ?? 0;
  for (const x of rates) if (x.from <= date) r = x.rate;
  return r;
}
export function setRate(rates, rate, from) {
  return [...rates.filter(r => r.from < from), { from, rate }];
}

// Giờ ra sớm hơn giờ vào nghĩa là làm qua nửa đêm.
export function span(e) {
  const start = toMin(e.start);
  let end = toMin(e.end);
  if (end <= start) end += 1440;
  return { start, end };
}

export function checkShift(e, others = []) {
  if (!isDate(e.date)) return 'Ngày chưa đúng.';
  if (!isTime(e.start)) return 'Bạn chưa nhập giờ vào.';
  if (!isTime(e.end)) return 'Bạn chưa nhập giờ ra hoặc số tiếng.';
  if (e.start === e.end) return 'Giờ vào và giờ ra đang trùng nhau.';
  const { start, end } = span(e);
  if (!(e.breakMin >= 0) || e.breakMin >= end - start) return 'Giờ nghỉ phải ngắn hơn ca làm.';
  const near = { [addDays(e.date, -1)]: -1440, [e.date]: 0, [addDays(e.date, 1)]: 1440 };
  for (const o of others) {
    if (o.id === e.id || o.kind !== e.kind || !(o.date in near)) continue;
    const s = span(o), off = near[o.date];
    if (start < s.end + off && s.start + off < end) return `Trùng giờ với ca ${o.start}–${o.end} ngày ${+o.date.slice(8)}/${+o.date.slice(5, 7)}.`;
  }
  return '';
}

/** Số phút được tính tiền và tiền của một ca. Giờ nghỉ coi như nằm giữa ca. */
export function calcShift(e, s) {
  const { start, end } = span(e), brk = e.breakMin, b0 = start + Math.floor((end - start - brk) / 2);
  const ns = toMin(s.nightStart), ne = toMin(s.nightEnd);
  let night = 0;
  if (s.nightPct && ns !== ne) {
    for (let t = start; t < end; t++) {
      if (t >= b0 && t < b0 + brk) continue;
      const m = t % 1440;
      if (ns < ne ? m >= ns && m < ne : m >= ns || m < ne) night++;
    }
  }
  const min = end - start - brk;
  return { min, night, pay: (min + night * s.nightPct / 100) / 60 * rateOn(s.rates, e.date) };
}

/**
 * Gom theo ngày. Ngày đã nhập thực tế thì tính tiền theo thực tế, chưa thì theo dự định.
 * @returns {Map<string, {plan, real, use: 'plan'|'real', min, pay}>}
 */
export function byDay(shifts, s) {
  const days = new Map();
  for (const e of [...shifts].sort((a, b) => a.date + a.start < b.date + b.start ? -1 : 1)) {
    if (!days.has(e.date)) days.set(e.date, { plan: { list: [], min: 0, pay: 0 }, real: { list: [], min: 0, pay: 0 } });
    const g = days.get(e.date)[e.kind], r = calcShift(e, s);
    g.list.push(e); g.min += r.min; g.pay += r.pay;
  }
  for (const d of days.values()) {
    d.use = d.real.list.length ? 'real' : 'plan';
    d.min = d[d.use].min; d.pay = d[d.use].pay;
  }
  return days;
}

export function totals(days, months) {
  const t = { days: 0, min: 0, pay: 0, realDays: 0, realMin: 0, realPay: 0, planDays: 0, planMin: 0, planPay: 0 };
  for (const [date, d] of days) {
    if (!months.includes(date.slice(0, 7))) continue;
    t.days++; t.min += d.min; t.pay += d.pay;
    t[d.use + 'Days']++; t[d.use + 'Min'] += d.min; t[d.use + 'Pay'] += d.pay;
  }
  return t;
}
