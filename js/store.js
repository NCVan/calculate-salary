// Lịch và cài đặt chỉ nằm trong Google Sheet: mở web thì đọc về, lưu thì ghi thẳng lên.
// Trên máy chỉ nhớ đường dẫn và mã kết nối.
import { cleanSettings, checkShift } from './calc.js';

const KEY = 'lich-lam-ket-noi';
const OLD = 'lich-lam-v1'; // bản cũ từng lưu lịch trên máy
const listeners = new Set();
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const emit = () => listeners.forEach(f => f());

let state = fresh(readConn());
let queue = Promise.resolve();
let at = 0; // lần đọc Sheet gần nhất

function fresh(conn) { return { conn, entries: {}, settings: cleanSettings(), loaded: false, loading: false, problem: '' }; }
function readConn() {
  const c = read(KEY) ?? read(OLD)?.conn;
  return c && validUrl(c.url) && c.key ? { url: c.url, key: c.key } : null;
}

export const subscribe = f => listeners.add(f);
export const get = () => state;
export const entries = () => Object.values(state.entries);
export const lastLoad = () => at;

export function validUrl(url) {
  return /^https:\/\/script\.google\.com\/\S+\/exec$/.test(url) || /^http:\/\/localhost(:\d+)?\//.test(url);
}

/** Những ca bản cũ còn giữ trên máy mà chưa lên Sheet. Gửi được rồi mới xoá. */
export function leftovers() {
  const old = read(OLD);
  if (!old) return [];
  return Object.values(old.entries ?? {}).filter(e => (!old.conn || e.id in (old.dirty ?? {})) && !checkShift(e));
}

async function call(conn, body) {
  let res, data;
  try {
    // Content-Type mặc định text/plain để Apps Script không phải xử lý preflight.
    res = await fetch(conn.url, { method: 'POST', body: JSON.stringify({ key: conn.key, ...body }), signal: AbortSignal.timeout(30000) });
  } catch {
    throw new Error(navigator.onLine === false ? 'Đang mất mạng.' : 'Không gọi được Google Sheet.');
  }
  try { data = await res.json(); }
  catch { throw new Error('Google không trả về dữ liệu. Kiểm tra quyền truy cập "Bất kỳ ai" khi triển khai.'); }
  if (!data?.ok) throw new Error(data?.error || 'Google báo lỗi không rõ.');
  return data;
}

/** Gửi lần lượt từng yêu cầu, để kết quả cũ không đè lên kết quả mới. */
function send(makeBody) {
  const run = queue.then(async () => {
    const mine = state;
    if (!mine.conn) throw new Error('Chưa kết nối Google Sheet.');
    const data = await call(mine.conn, makeBody());
    if (state !== mine) throw new Error('Kết nối vừa thay đổi.');
    accept(data);
  });
  queue = run.catch(() => {});
  return run;
}
function accept(data) {
  state.entries = Object.fromEntries(data.entries.filter(e => !checkShift(e)).map(e => [e.id, e]));
  state.settings = cleanSettings(data.settings);
  state.loaded = true; state.problem = ''; at = Date.now();
  emit();
}

/** Đọc lại toàn bộ từ Sheet. Không ném lỗi, lý do nằm ở state.problem. */
export async function load() {
  const mine = state;
  if (!mine.conn || mine.loading) return;
  mine.loading = true; emit();
  try {
    const old = leftovers();
    await send(() => ({ changes: old }));
    localStorage.setItem(KEY, JSON.stringify(mine.conn));
    localStorage.removeItem(OLD);
  } catch (err) { mine.problem = err.message; }
  mine.loading = false; emit();
}

/** Ghi và xoá ca. Xong nghĩa là Sheet đã nhận; không được thì ném lỗi và không đổi gì. */
export const change = (put, removeIds = []) => send(() => ({ changes: [...put, ...removeIds.map(id => ({ id, deleted: true }))] }));

/** Sửa cài đặt. edit nhận cài đặt mới nhất và trả về bản đã sửa. */
export const putSettings = edit => send(() => ({ settings: cleanSettings(edit(state.settings)) }));

/** Thử kết nối. Sai thì ném lỗi và giữ nguyên kết nối cũ. */
export async function connect(url, key) {
  const conn = { url: url.trim(), key: key.trim() }, old = leftovers(), was = read(OLD)?.settings;
  let data = await call(conn, { changes: old });
  if (!data.settings && was) data = await call(conn, { settings: cleanSettings(was) });
  localStorage.setItem(KEY, JSON.stringify(conn));
  localStorage.removeItem(OLD);
  state = fresh(conn);
  accept(data);
}
export function disconnect() {
  localStorage.removeItem(KEY);
  state = fresh(null);
  emit();
}

addEventListener('storage', e => { if (e.key === KEY) { state = fresh(readConn()); emit(); load(); } });
addEventListener('online', load);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - at > 60000) load(); });
