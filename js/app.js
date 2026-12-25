import * as C from './calc.js';
import * as store from './store.js';
import * as wall from './wallpaper.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const LONG = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const NAME = { plan: 'Dự định', real: 'Thực tế' };
const PAGES = ['lich', 'danh-sach', 'cai-dat'];

const today = () => C.localDate();
const cfg = () => store.get().settings;
let month = today().slice(0, 7);     // tháng đang xem trên lịch
let year = +month.slice(0, 4);       // năm đang xem ở danh sách
const picked = new Set([month]);     // các tháng được chọn ở danh sách
let withPlan = localStorage.getItem('lich-lam-gom-du-dinh') === '1'; // cộng tiền dự định vào tổng
let drawn = '';

// ---------- Định dạng ----------
function money(v) {
  try { return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: cfg().currency, currencyDisplay: 'narrowSymbol' }).format(v); }
  catch { return `${Math.round(v).toLocaleString('vi-VN')} ${cfg().currency}`; }
}
const num = min => (min / 60).toLocaleString('vi-VN', { maximumFractionDigits: 2 });
const hours = min => num(min) + 'h';
const dm = d => `${+d.slice(8)}/${+d.slice(5, 7)}`;
const page = () => PAGES.find(p => '#' + p === location.hash) ?? PAGES[0];

function render() {
  if (iconPage() && !isApp() && location.hash.startsWith('#noi=')) return renderIconGuide();
  const p = page();
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + p) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (p === 'cai-dat') {
    if (drawn !== p) renderSettings(); else { renderJobs(); renderConn(); } // không vẽ lại khi đang gõ dở
  } else {
    const a = document.activeElement, id = $('main').contains(a) ? a.id : '';
    p === 'lich' ? renderCalendar() : renderList();
    if (id) $(id)?.focus({ preventScroll: true });
  }
  drawn = p;
}

/** Chỉ cho ghi khi đã kết nối và đã đọc xong lịch từ Sheet. */
function ready() {
  const { conn, loaded, problem } = store.get();
  if (conn && loaded) return true;
  if (!conn) toast('Cần kết nối Google Sheet để lưu.', 'Kết nối', goConnect);
  else if (problem) toast('Chưa đọc được lịch từ Sheet.', 'Thử lại', store.load);
  else toast('Đang tải lịch từ Sheet…');
  return false;
}
/** Dòng nhắc khi chưa kết nối, đang tải hoặc bị lỗi. */
function notice() {
  const { conn, loaded, problem } = store.get();
  const row = (text, id, act, label) => `<div class="ask"><span>${text}</span>${id ? `<button class="main" type="button" id="${id}" data-act="${act}">${label}</button>` : ''}</div>`;
  if (!conn) return row('Chưa kết nối Google Sheet nên chưa lưu được.', 'connect-now', 'connect', 'Kết nối');
  if (problem) return row(`${loaded ? 'Chưa cập nhật được từ Sheet.' : 'Chưa đọc được lịch từ Sheet.'} ${esc(problem)}`, 'reload', 'sync', 'Thử lại');
  return loaded ? '' : row('Đang tải lịch từ Sheet…');
}
async function saveSettings(edit, done) {
  if (!ready()) return false;
  toast('Đang lưu lên Sheet…');
  try { await store.putSettings(edit); toast(done); return true; }
  catch (err) { toast(`Chưa lưu được. ${err.message}`); return false; }
}
function goConnect() {
  location.hash = 'cai-dat';
  setTimeout(() => $('c-url')?.focus(), 100);
}

// ---------- Lịch ----------
function renderCalendar() {
  const days = C.byDay(store.entries(), cfg()), now = today(), [y, m] = month.split('-').map(Number);
  const lead = (C.weekday(month + '-01') + 6) % 7;
  const pill = (g, kind) => {
    if (!g.list.length) return '';
    const [e] = g.list;
    const time = g.list.length > 1 ? `${g.list.length} ca` : `<u>${e.start}</u><s>–</s><u>${e.end}</u>`;
    return `<span class="pill ${kind}"><b>${hours(g.min)}</b><span class="t">${time}</span></span>`;
  };
  const say1 = (g, kind) => g?.list.length ? `, ${NAME[kind].toLowerCase()} ${g.list.map(e => `${e.start} đến ${e.end}`).join(' và ')}, ${hours(g.min)}` : '';
  const cells = C.monthDays(month).map(d => {
    const r = days.get(d);
    const say = `${LONG[C.weekday(d)]} ${dm(d)}${say1(r?.plan, 'plan')}${say1(r?.real, 'real')}`;
    return `<button type="button" id="d-${d}" class="day${d === now ? ' today' : ''}${C.weekday(d) ? '' : ' sun'}" data-act="day" data-date="${d}" aria-label="${say}"><span>${+d.slice(8)}</span>${r ? pill(r.plan, 'plan') + pill(r.real, 'real') : ''}</button>`;
  }).join('');
  $('main').innerHTML = `
  <section class="card fit">
    <div class="month">
      <h1>Tháng ${m} <small>${y}</small></h1>
      ${month === now.slice(0, 7) ? '' : '<button type="button" id="now" data-act="now">Hôm nay</button>'}
      <button class="round" type="button" id="prev" data-act="prev" aria-label="Tháng trước">‹</button>
      <button class="round" type="button" id="next" data-act="next" aria-label="Tháng sau">›</button>
    </div>
    <div class="cal">${[1, 2, 3, 4, 5, 6, 0].map(i => `<b${i ? '' : ' class="sun"'}>${SHORT[i]}</b>`).join('')}${lead ? `<div style="grid-column:span ${lead}"></div>` : ''}${cells}</div>
    ${notice()}
  </section>`;
}

// ---------- Danh sách ----------
function renderList() {
  const s = cfg(), days = C.byDay(store.entries(), s), has = new Set([...days.keys()].map(d => d.slice(0, 7))), now = today();
  const months = [...picked].sort();
  const line = (g, kind) => g.list.map(e => `<span class="l"><i class="${kind}"></i>${hours(C.calcShift(e, s).min)}</span><em>${e.start}–${e.end}${e.note ? `, ${esc(e.note)}` : ''}</em>`).join('');
  const before = g => g.list.length ? `<em>Dự định ${hours(g.min)}</em>` : '';
  const blocks = months.map(ym => {
    const list = [...days].filter(([d]) => d.startsWith(ym)), t = C.totals(days, [ym]);
    return `<section class="card">
      <div class="head"><h2>Tháng ${+ym.slice(5)}/${ym.slice(0, 4)}</h2>${list.length ? `<strong>${t.realDays ? `${t.realDays} ngày, ${hours(t.realMin)}, ${money(t.realPay)}` : 'Chưa có ngày thực tế'}</strong>` : ''}</div>
      ${list.length ? `<ul class="list">${list.map(([d, r]) => `<li><button type="button" id="r-${d}" data-act="day" data-date="${d}">
        <span class="d">${+d.slice(8)}<small>${SHORT[C.weekday(d)]}</small></span>
        <span>${r.use === 'real' ? line(r.real, 'real') + before(r.plan) : line(r.plan, 'plan')}</span>
        <span class="m">${money(r.pay)}<small>${r.use === 'real' ? 'thực tế' : d < now ? 'chưa nhập thực tế' : 'dự định'}</small></span></button></li>`).join('')}</ul>`
      : '<p class="note" style="margin-top:8px">Tháng này chưa ghi ngày nào.</p>'}
    </section>`;
  }).join('');
  const t = C.totals(days, months);
  $('main').innerHTML = `
  <section class="card">
    <div class="month" style="margin:0"><h1>${year}</h1>
      <button class="round" type="button" id="y-prev" data-act="year" data-n="-1" aria-label="Năm trước">‹</button>
      <button class="round" type="button" id="y-next" data-act="year" data-n="1" aria-label="Năm sau">›</button></div>
    <div class="months" role="group" aria-label="Chọn một hoặc nhiều tháng">${Array.from({ length: 12 }, (_, i) => {
      const ym = `${year}-${String(i + 1).padStart(2, '0')}`;
      return `<button type="button" id="m-${ym}" data-act="pick" data-ym="${ym}" class="${has.has(ym) ? 'has' : ''}" aria-pressed="${picked.has(ym)}">Th ${i + 1}</button>`;
    }).join('')}</div>
    <p class="note" style="margin-top:10px">Chọn được nhiều tháng. Viền vàng là tháng đã có ghi.</p>
  </section>
  ${notice() && `<section class="card">${notice()}</section>`}
  ${!store.get().loaded ? '' : blocks || '<section class="card"><p>Chọn ít nhất một tháng ở trên để xem.</p></section>'}
  ${t.days ? `<section class="card total">
    <h3>Tổng tiền công</h3>
    <p class="big">${money(withPlan ? t.pay : t.realPay)}</p>
    <div class="sums">
      <p><span>Thực tế: ${t.realDays} ngày, ${hours(t.realMin)}</span><b>${money(t.realPay)}</b></p>
      <label><input type="checkbox" id="with-plan"${withPlan ? ' checked' : ''}><span>Bao gồm tiền dự định: ${t.planDays} ngày, ${hours(t.planMin)}</span><b>${money(t.planPay)}</b></label>
    </div>
    ${s.rates.length ? '' : '<p class="note">Bạn chưa nhập tiền mỗi giờ. <a href="#cai-dat">Nhập trong Cài đặt</a></p>'}
  </section>` : ''}`;
}

async function copyText(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); }
  catch { prompt('Sao chép nội dung này:', text); }
}

// ---------- Bảng nhập của một ngày ----------
let day = '', kind = 'plan', idx = 0;
let drafts = { plan: [], real: [] };

const toDraft = (e, saved) => ({ id: e.id, start: e.start, end: e.end, breakMin: e.breakMin, note: e.note, saved, touched: false, byHours: false });
const empty = () => toDraft({ id: crypto.randomUUID(), start: '', end: '', breakMin: 0, note: '' }, false);
const cur = () => drafts[kind][idx];

function openDay(d) {
  if (!ready()) return;
  day = d;
  const all = store.entries(), of = k => all.filter(e => e.date === d && e.kind === k).sort((a, b) => a.start < b.start ? -1 : 1);
  const plan = of('plan'), real = of('real');
  // Gợi ý giờ của ca gần nhất trước đó, đỡ phải gõ lại.
  const last = all.filter(e => e.date < d).sort((a, b) => a.date + a.start < b.date + b.start ? 1 : -1)[0];
  const guess = () => last ? [toDraft({ ...last, id: crypto.randomUUID() }, false)] : [empty()];
  drafts = {
    plan: plan.length ? plan.map(e => toDraft(e, true)) : guess(),
    real: real.length ? real.map(e => toDraft(e, true))
      : plan.length ? plan.map(e => ({ ...toDraft({ ...e, id: crypto.randomUUID() }, false), fromPlan: true })) : guess(),
  };
  kind = d > today() ? 'plan' : 'real'; idx = 0;
  $('dlg-title').textContent = `${LONG[C.weekday(d)]}, ${dm(d)}`;
  $('err').textContent = '';
  drawForm();
  $('dlg').showModal();
  $('dlg').scrollTop = 0;
}

function drawForm() {
  const f = cur(), list = drafts[kind];
  $('shift').dataset.kind = kind;
  for (const k of C.KINDS) $('k-' + k).setAttribute('aria-pressed', k === kind);
  $('which').hidden = list.length < 2;
  $('which').innerHTML = list.map((_, i) => `<option value="${i}"${i === idx ? ' selected' : ''}>Ca ${i + 1}</option>`).join('');
  $('hint').textContent = f.saved || !f.start ? '' : f.fromPlan ? 'Điền sẵn theo dự định, chưa lưu.' : 'Điền sẵn theo ca gần nhất, chưa lưu.';
  $('f-start').value = f.start; $('f-end').value = f.end;
  // Việc đã xoá khỏi danh sách vẫn hiện ở những ca cũ đang dùng nó.
  $('f-note').innerHTML = ['', ...new Set(f.note ? [...cfg().jobs, f.note] : cfg().jobs)].map(j => `<option value="${esc(j)}"${j === f.note ? ' selected' : ''}>${j ? esc(j) : 'Chưa chọn'}</option>`).join('');
  $('save').textContent = `Lưu ${NAME[kind].toLowerCase()}`;
  $('del').hidden = !f.saved && list.length < 2;
  drawChoices();
}
function drawChoices() {
  const f = cur(), ok = C.isTime(f.start) && C.isTime(f.end) && f.start !== f.end;
  const s = ok && C.span(f), h = ok ? (s.end - s.start) / 60 : 0;
  // Số lẻ (ví dụ 5,5 tiếng do tự nhập giờ ra) được thêm vào danh sách để hiện đúng.
  const opts = (set, v, unit) => [...new Set(v ? [...set, v] : set)].sort((a, b) => a - b)
    .map(x => `<option value="${x}"${x === v ? ' selected' : ''}>${x.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}${unit}</option>`).join('');
  $('f-hours').innerHTML = (h ? '' : '<option value="" selected>Chọn</option>') + opts([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], h, 'h');
  $('f-break').innerHTML = opts([0, 15, 30, 45, 60, 90], f.breakMin, ' phút');
  const e = { ...f, date: day, kind };
  if (C.checkShift(e)) { $('sum').textContent = ''; return; }
  const r = C.calcShift(e, cfg());
  $('sum').textContent = `${hours(r.min)}${cfg().rates.length ? `, ${money(r.pay)}` : ''}${s.end >= 1440 ? ' (tan ca hôm sau)' : ''}`;
}
function edit(patch) {
  const f = cur();
  const keep = f.byHours && 'start' in patch && C.isTime(f.start) && C.isTime(f.end) ? C.span(f) : null;
  Object.assign(f, patch, { touched: true });
  if (keep && C.isTime(f.start)) { f.end = C.fromMin(C.toMin(f.start) + keep.end - keep.start); $('f-end').value = f.end; }
  $('err').textContent = ''; $('hint').textContent = '';
  drawChoices();
}
function setHours(h) {
  if (!C.isTime(cur().start)) { $('err').textContent = 'Nhập giờ vào trước, rồi chọn số tiếng.'; $('f-hours').value = ''; $('f-start').focus(); return; }
  const end = C.fromMin(C.toMin(cur().start) + Math.round(h * 60));
  $('f-end').value = end;
  edit({ end, byHours: true });
}

async function saveDay(ev) {
  ev.preventDefault();
  if (saving) return;
  const all = store.entries(), put = [];
  for (const k of C.KINDS) {
    for (const [i, f] of drafts[k].entries()) {
      // Loại đang mở: lưu hết các ca. Loại kia: chỉ lưu nếu bạn đã sửa.
      if (k !== kind && !f.touched) continue;
      if (!f.start && !f.end && !f.note && drafts[k].length > 1) continue;
      const e = { id: f.id, date: day, kind: k, start: f.start, end: f.end, breakMin: f.breakMin, note: f.note.trim() };
      // Bản cũ của các ca trong ngày này đang được thay, nên so với bản nháp chứ không so với bản đã lưu.
      const others = all.filter(x => x.date !== day).concat(put, drafts[k].filter(x => x.saved && x !== f && !put.some(p => p.id === x.id) && C.isTime(x.start) && C.isTime(x.end)).map(x => ({ ...x, date: day, kind: k })));
      const err = C.checkShift(e, others);
      if (err) { kind = k; idx = i; drawForm(); $('err').textContent = err; return; }
      put.push(e);
    }
  }
  const what = `${put.length && new Set(put.map(e => e.kind)).size > 1 ? 'dự định và thực tế' : NAME[kind].toLowerCase()} ngày ${dm(day)}`;
  if (await sendForm(() => store.change(put), 'Đang lưu…')) toast(`Đã lưu ${what}.`);
}
async function deleteDraft() {
  const f = cur(), old = store.get().entries[f.id];
  if (!f.saved) { drafts[kind].splice(idx, 1); idx = 0; return drawForm(); }
  if (!await sendForm(() => store.change([], [f.id]), 'Đang xoá…')) return;
  if (old) toast(`Đã xoá ${NAME[old.kind].toLowerCase()} ngày ${dm(old.date)}.`, 'Hoàn tác', () => restore(old));
}
async function restore(old) {
  toast('Đang hoàn tác…');
  try { await store.change([old]); toast('Đã hoàn tác.'); }
  catch (err) { toast(`Chưa hoàn tác được. ${err.message}`, 'Thử lại', () => restore(old)); }
}
/** Khoá bảng nhập trong lúc gửi. Được thì đóng, không được thì giữ nguyên để bấm lại. */
let saving = false;
async function sendForm(work, label) {
  const btn = $('save'), text = btn.textContent;
  saving = true; $('shift').inert = true; btn.textContent = label; $('err').textContent = '';
  try { await work(); $('dlg').close(); return true; }
  catch (err) { $('err').textContent = `Chưa lưu được. ${err.message} Bấm lại để thử.`; return false; }
  finally { saving = false; $('shift').inert = false; btn.textContent = text; }
}

// ---------- Cài đặt ----------
function renderSettings() {
  const s = cfg(), rate = C.rateOn(s.rates, today());
  const curs = [...new Set(['VND', 'JPY', 'KRW', 'TWD', 'USD', 'EUR', 'AUD', s.currency])];
  $('main').innerHTML = `
  <h1 class="card" style="order:-2">Cài đặt</h1>
  <section class="card set">
    <h2>Tiền mỗi giờ</h2>
    <form id="rate" class="set" novalidate>
      <div class="fields">
        <label>Nhận được mỗi giờ<input id="s-rate" type="number" min="0" step="any" inputmode="decimal" value="${rate || ''}"></label>
        <label>Loại tiền<select id="s-currency">${curs.map(c => `<option${c === s.currency ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        <label ${s.rates.length ? '' : 'hidden'}>Áp dụng cho<select id="s-from"><option value="all">Tất cả các ngày</option><option value="today"${s.rates.length > 1 ? ' selected' : ''}>Từ hôm nay trở đi</option><option value="month">Từ đầu tháng này</option></select></label>
      </div>
      ${s.rates.length > 1 ? `<p class="note">Đã lưu: ${s.rates.map(r => `${money(r.rate)}${r.from === C.ALL_TIME ? '' : ` từ ${r.from.split('-').reverse().join('/')}`}`).join('; ')}.</p>` : ''}
      <p id="s-err" class="error" role="alert"></p>
      <div><button class="main" type="submit">Lưu</button></div>
    </form>
    <details ${s.nightPct ? 'open' : ''}><summary>Phụ thu làm đêm (không bắt buộc)</summary>
      <div class="fields">
        <label>Cộng thêm (%)<input id="s-nightPct" data-auto type="number" min="0" max="500" step="any" inputmode="decimal" value="${s.nightPct}"></label>
        <label>Từ<input id="s-nightStart" data-auto type="time" value="${s.nightStart}"></label>
        <label>Đến<input id="s-nightEnd" data-auto type="time" value="${s.nightEnd}"></label>
      </div>
      <p class="note" style="margin-top:8px">Để 0 nếu cửa hàng không trả thêm. Phần này tự lưu khi bạn sửa.</p>
    </details>
  </section>
  <section class="card set">
    <h2>Danh sách việc</h2>
    <div class="chips" id="jobs"></div>
    <form id="job" class="add" novalidate><input id="s-job" type="text" maxlength="40" autocomplete="off" aria-label="Tên việc mới" placeholder="Ví dụ: Rửa bát"><button class="main" type="submit">Thêm</button></form>
  </section>
  <section class="card set">
    <h2>Hình nền</h2>
    <div class="walls" id="walls"></div>
    <label>Độ đậm của khung trắng<input id="solid" type="range" min="75" max="100" value="${wall.current.solid}"></label>
  </section>
  <section class="card set" id="conn"></section>`;
  renderJobs();
  renderWalls();
  renderConn();
}
function renderJobs() {
  if (!$('jobs')) return;
  $('jobs').innerHTML = cfg().jobs.map((j, i) => `<span class="tag">${esc(j)}<button type="button" data-act="unjob" data-i="${i}" aria-label="Bỏ ${esc(j)}">✕</button></span>`).join('');
}
async function addJob() {
  const name = $('s-job').value.trim();
  if (!name) return $('s-job').focus();
  if (cfg().jobs.some(j => j.toLowerCase() === name.toLowerCase())) return toast('Việc này đã có rồi.');
  if (await saveSettings(s => ({ ...s, jobs: [...s.jobs, name] }), `Đã thêm “${name}”.`) && $('s-job')?.value.trim() === name) $('s-job').value = '';
}
function renderWalls() {
  const { scene, photo } = wall.current;
  $('walls').innerHTML = Object.entries(wall.SCENES).map(([k, w]) => `<button type="button" id="wall-${k}" data-act="wall" data-scene="${k}" aria-pressed="${scene === k}"><span></span>${w.name}</button>`).join('')
    + (photo ? `<button type="button" id="wall-photo" data-act="wall" data-scene="photo" aria-pressed="${scene === 'photo'}"><span></span>Ảnh của bạn</button>` : '')
    + `<label><input type="file" id="photo" accept="image/*"><span>+</span>${photo ? 'Đổi ảnh' : 'Chọn ảnh'}</label>`;
  for (const [k, w] of Object.entries(wall.SCENES)) $('wall-' + k).firstChild.style.backgroundImage = w.css;
  if (photo) $('wall-photo').firstChild.style.backgroundImage = `url("${photo}")`;
}
function renderConn() {
  const el = $('conn'), c = store.get().conn;
  if (!el) return;
  const want = c ? 'yes' : 'no';
  if (el.dataset.on !== want) {
    el.dataset.on = want;
    el.style.order = c ? '' : -1; // chưa kết nối thì đưa lên đầu
    el.innerHTML = c ? `
      <h2>Kết nối Google Sheet</h2><p id="conn-state"></p>
      <div class="row"><button type="button" data-act="sync">Tải lại từ Sheet</button><button type="button" data-act="share">Chép liên kết cho máy khác</button>${onIphone() ? '<button type="button" data-act="icon">Thêm vào màn hình chính</button>' : ''}<button class="danger" type="button" data-act="disconnect">Ngắt kết nối</button></div>
      <p class="note">Liên kết chứa mã kết nối của bạn, chỉ gửi cho chính mình.</p>` : `
      <h2>Kết nối Google Sheet</h2>
      <p class="note">Cần kết nối thì mới lưu được lịch và cài đặt. Cách lấy đường dẫn và mã có trong <a href="https://github.com/NCVan/calculate-salary#readme" target="_blank" rel="noopener">hướng dẫn</a>.${store.leftovers().length ? ` ${store.leftovers().length} ca đã ghi trước đây trên máy này sẽ được gửi lên Sheet.` : ''}</p>
      <form id="connect" class="set" novalidate>
        <div class="fields">
          <label>Đường dẫn (kết thúc bằng /exec)<input id="c-url" type="url" autocomplete="off" placeholder="https://script.google.com/…/exec"></label>
          <label>Mã kết nối<input id="c-key" type="password" autocomplete="off"></label>
        </div>
        <p id="c-error" class="error" role="alert"></p>
        <div><button class="main" type="submit">Kết nối</button></div>
      </form>`;
  }
  if (c) {
    const { loading, problem } = store.get(), t = store.lastLoad();
    $('conn-state').textContent = loading ? 'Đang tải từ Sheet…' : problem || (t ? `Đọc từ Sheet lúc ${new Date(t).toLocaleString('vi-VN', { timeStyle: 'short', dateStyle: 'short' })}.` : '');
  }
}
async function saveRate() {
  const v = +$('s-rate').value, s = cfg(), pick = $('s-from').value;
  if ($('s-rate').validity.badInput || !(v > 0)) { $('s-err').textContent = 'Nhập số tiền mỗi giờ lớn hơn 0.'; $('s-rate').focus(); return; }
  const from = !s.rates.length || pick === 'all' ? C.ALL_TIME : pick === 'today' ? today() : today().slice(0, 7) + '-01';
  const currency = $('s-currency').value;
  if (await saveSettings(c => ({ ...c, currency, rates: C.setRate(c.rates, v, from) }), 'Đã lưu tiền mỗi giờ.') && $('s-rate')) renderSettings();
}
async function tryConnect(url, key) {
  try {
    await store.connect(url, key);
    drawn = ''; render(); // lấy cài đặt từ Sheet lên
    toast('Đã kết nối với Google Sheet.');
  } catch (err) {
    if ($('c-error')) $('c-error').textContent = err.message; else toast(err.message);
  }
}

let toastTimer, toastNo = 0;
function toast(text, label, fn) {
  const t = $('toast'), span = document.createElement('span');
  span.textContent = text;
  t.replaceChildren(span);
  if (label) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.onclick = () => { t.textContent = ''; fn(); };
    t.append(b);
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.textContent = ''; }, 3000);
  return ++toastNo;
}

// ---------- Sự kiện ----------
const actions = {
  day: el => openDay(el.dataset.date),
  prev() { month = C.addMonths(month, -1); render(); },
  next() { month = C.addMonths(month, 1); render(); },
  now() { month = today().slice(0, 7); render(); },
  year(el) { year += +el.dataset.n; render(); },
  pick(el) { const m = el.dataset.ym; picked.has(m) ? picked.delete(m) : picked.add(m); render(); },
  connect: goConnect,
  async unjob(el) {
    const name = cfg().jobs[+el.dataset.i], i = +el.dataset.i;
    if (await saveSettings(s => ({ ...s, jobs: s.jobs.filter(j => j !== name) }), '')) {
      toast(`Đã bỏ “${name}”.`, 'Hoàn tác', () => saveSettings(s => ({ ...s, jobs: s.jobs.toSpliced(i, 0, name) }), 'Đã hoàn tác.'));
    }
  },
  wall(el) { wall.set({ scene: el.dataset.scene }); renderWalls(); $(el.id)?.focus(); },
  sync() { store.load(); },
  disconnect() {
    if (confirm('Ngắt kết nối? Dữ liệu trong Sheet vẫn còn.')) { store.disconnect(); localStorage.setItem(OFF, '1'); }
  },
  icon() { location.href = location.pathname + '?icon' + linkHash(); },
  share() { copyText(location.origin + location.pathname + linkHash(), 'Đã chép. Mở liên kết này trên máy kia.'); },
};
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]');
  if (el) actions[el.dataset.act]?.(el);
});
$('main').addEventListener('submit', async ev => {
  ev.preventDefault();
  if (ev.target.id === 'rate') saveRate();
  if (ev.target.id === 'job') addJob();
  if (ev.target.id === 'connect') {
    const url = $('c-url').value.trim(), key = $('c-key').value.trim(), btn = ev.target.querySelector('button');
    if (!store.validUrl(url)) { $('c-error').textContent = 'Đường dẫn phải bắt đầu bằng https://script.google.com và kết thúc bằng /exec.'; return; }
    if (!key) { $('c-error').textContent = 'Nhập mã kết nối.'; return; }
    btn.disabled = true; btn.textContent = 'Đang kết nối…'; $('c-error').textContent = '';
    await tryConnect(url, key);
    if (btn.isConnected) { btn.disabled = false; btn.textContent = 'Kết nối'; }
  }
});
$('main').addEventListener('input', ev => { if (ev.target.id === 'solid') wall.set({ solid: +ev.target.value }); });
$('main').addEventListener('change', async ev => {
  const el = ev.target;
  if (el.id === 'with-plan') {
    withPlan = el.checked;
    localStorage.setItem('lich-lam-gom-du-dinh', withPlan ? '1' : '0');
    render();
  }
  if ('auto' in el.dataset) {
    const night = { nightPct: +$('s-nightPct').value || 0, nightStart: $('s-nightStart').value, nightEnd: $('s-nightEnd').value };
    if (!await saveSettings(c => ({ ...c, ...night }), 'Đã lưu phụ thu đêm.') && $('s-nightPct')) renderSettings();
  }
  if (el.id === 'photo' && el.files[0]) {
    try { await wall.usePhoto(el.files[0]); toast('Đã đổi hình nền.'); } catch (err) { toast(err.message); }
    if ($('walls')) renderWalls();
  }
});

$('shift').addEventListener('submit', saveDay);
$('shift').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.kind) { kind = d.kind; idx = 0; $('err').textContent = ''; drawForm(); }
});
$('f-start').addEventListener('input', () => edit({ start: $('f-start').value }));
$('f-end').addEventListener('input', () => edit({ end: $('f-end').value, byHours: false }));
$('f-hours').addEventListener('change', () => { if ($('f-hours').value) setHours(+$('f-hours').value); });
$('f-break').addEventListener('change', () => edit({ breakMin: +$('f-break').value }));
$('f-note').addEventListener('change', () => edit({ note: $('f-note').value }));
$('which').addEventListener('change', () => { idx = +$('which').value; $('err').textContent = ''; drawForm(); });
$('more').addEventListener('click', () => { drafts[kind].push(empty()); idx = drafts[kind].length - 1; $('err').textContent = ''; drawForm(); $('f-start').focus(); });
$('del').addEventListener('click', deleteDraft);
$('close').addEventListener('click', () => $('dlg').close());
$('dlg').addEventListener('click', ev => { if (ev.target === $('dlg') && !saving) $('dlg').close(); });
$('dlg').addEventListener('cancel', ev => { if (saving) ev.preventDefault(); });

// ---------- Biểu tượng trên iPhone ----------
// iPhone tách dữ liệu của biểu tượng khỏi Safari, nên biểu tượng phải mang sẵn kết nối trong địa chỉ.
// Phần sau dấu # không được gửi lên máy chủ GitHub.
const OFF = 'lich-lam-da-ngat';
const iconPage = () => /^\?icon\b/.test(location.search);
const isApp = () => navigator.standalone === true;
const onIphone = () => navigator.standalone === false && navigator.maxTouchPoints > 1;
const linkHash = () => store.get().conn ? '#noi=' + btoa(JSON.stringify(store.get().conn)) : '';
function renderIconGuide() {
  drawn = '';
  $('main').innerHTML = `<section class="card"><h1>Thêm vào màn hình chính</h1>
    <ol class="steps"><li>Bấm nút <b>Chia sẻ</b> của Safari (hình vuông có mũi tên lên).</li><li>Chọn <b>Thêm vào MH chính</b>.</li><li>Bấm <b>Thêm</b>. Mở biểu tượng mới là tự kết nối.</li></ol>
    <p class="note">Nếu đã có biểu tượng cũ thì xoá đi. Địa chỉ trang này chứa mã kết nối, đừng gửi hay chụp cho người khác.</p>
    <div class="row"><a class="button" href="#cai-dat">Xong</a></div></section>`;
}

/** Mở từ liên kết cho máy khác. Hỏi trước, vì liên kết lạ có thể trỏ dữ liệu sang Sheet của người khác. */
function takeLink() {
  if (iconPage() && !isApp() && !location.hash.startsWith('#noi=')) { // rời trang hướng dẫn thì về địa chỉ thường
    location.replace(location.pathname + location.hash);
    return;
  }
  const m = /^#noi=(.+)$/.exec(location.hash);
  if (!m) return;
  const app = iconPage() && isApp();
  if (iconPage() && !app && location.hash === linkHash()) return; // đang ở trang hướng dẫn thêm biểu tượng
  history.replaceState(null, '', app ? '#lich' : location.pathname + '#cai-dat');
  // Biểu tượng luôn mở kèm liên kết: chỉ dùng cho lần đầu, không đè kết nối đang có hay nối lại sau khi đã ngắt.
  if (app && (store.get().conn || localStorage.getItem(OFF))) return;
  try {
    const { url, key } = JSON.parse(atob(decodeURIComponent(m[1])));
    if (!store.validUrl(url) || typeof key !== 'string') throw 0;
    if (app) { toast('Đang kết nối với Google Sheet…'); tryConnect(url, key); }
    else if (confirm('Kết nối trình duyệt này với Google Sheet trong liên kết? Chỉ đồng ý nếu chính bạn đã tạo liên kết. ')) tryConnect(url, key);
  } catch { toast('Liên kết kết nối không đúng.'); }
}
addEventListener('hashchange', () => { takeLink(); render(); scrollTo(0, 0); });
let lastDay = today();
document.addEventListener('visibilitychange', () => { if (today() !== lastDay) { lastDay = today(); render(); } });

wall.apply();
let shown = null;
store.subscribe(() => {
  const s = store.get(), now = `${s.conn?.url} ${s.loaded}`;
  if (now !== shown) { shown = now; drawn = ''; } // vừa kết nối hoặc vừa đọc xong: vẽ lại cả trang cài đặt
  render();
});
takeLink();
render();
store.load();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
