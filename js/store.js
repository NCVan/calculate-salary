// Lưu trên máy trước, đồng bộ với Google Sheet sau. Mất mạng vẫn ghi được.
import { cleanSettings, checkShift } from './calc.js';

const KEY = 'lich-lam-v1';
const blank = () => ({ entries: {}, settings: cleanSettings(), conn: null, dirty: {}, settingsDirty: '', lastSync: 0 });
const listeners = new Set();
let state = load();
let running = null, again = false, timerId = 0;
export let status = { kind: 'idle', message: '' };

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    return raw ? { ...blank(), ...raw, settings: cleanSettings(raw.settings) } : blank();
  } catch { return blank(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { status = { kind: 'error', message: 'Trình duyệt không cho lưu dữ liệu trên máy này.' }; }
  emit();
}
const emit = () => listeners.forEach(f => f());
const stamp = () => crypto.randomUUID();

export const subscribe = f => listeners.add(f);
export const get = () => state;
export const entries = () => Object.values(state.entries);
export const pendingCount = () => Object.keys(state.dirty).length + (state.settingsDirty ? 1 : 0);

/** Ghi và xoá trong một lần. */
export function change(put, removeIds = []) {
  for (const e of put) { state.entries[e.id] = e; state.dirty[e.id] = stamp(); }
  for (const id of removeIds) { delete state.entries[id]; state.dirty[id] = stamp(); }
  save(); syncSoon();
}
export function putSettings(s) {
  state.settings = cleanSettings(s); state.settingsDirty = stamp();
  save(); syncSoon();
}

export function validUrl(url) {
  return /^https:\/\/script\.google\.com\/\S+\/exec$/.test(url) || /^http:\/\/localhost(:\d+)?\//.test(url);
}

/** Kết nối tới Sheet. Dữ liệu đang có trên máy được gửi lên, không bị xoá. */
export async function connect(url, key) {
  const conn = { url: url.trim(), key: key.trim() };
  await call(conn, {}); // thử trước, sai thì báo lỗi và giữ nguyên kết nối cũ
  state.conn = conn;
  for (const id of Object.keys(state.entries)) state.dirty[id] = stamp();
  save();
  await sync();
}
export function disconnect() { state.conn = null; status = { kind: 'idle', message: '' }; save(); }

async function call(conn, body) {
  let res, data;
  try {
    // Content-Type mặc định text/plain để Apps Script không phải xử lý preflight.
    res = await fetch(conn.url, { method: 'POST', body: JSON.stringify({ key: conn.key, ...body }), signal: AbortSignal.timeout(45000) });
  } catch {
    throw new Error(navigator.onLine === false ? 'Đang mất mạng.' : 'Không gọi được Google. Kiểm tra mạng, đường dẫn và quyền "Bất kỳ ai".');
  }
  try { data = await res.json(); }
  catch { throw new Error('Google không trả về dữ liệu. Kiểm tra lại quyền truy cập "Bất kỳ ai" khi triển khai.'); }
  if (!data?.ok) throw new Error(data?.error || 'Google báo lỗi không rõ.');
  return data;
}

export function syncSoon() {
  if (!state.conn) return;
  clearTimeout(timerId);
  timerId = setTimeout(sync, 800);
}
export function sync() {
  if (!state.conn) return Promise.resolve();
  if (running) { again = true; return running; }
  running = doSync().finally(() => {
    running = null;
    if (again) { again = false; syncSoon(); }
  });
  return running;
}

async function doSync() {
  const conn = state.conn, sent = { ...state.dirty }, sentSettings = state.settingsDirty;
  const changes = Object.keys(sent).map(id => state.entries[id] ?? { id, deleted: true });
  status = { kind: 'busy', message: '' }; emit();
  try {
    const data = await call(conn, { changes, settings: sentSettings ? state.settings : null });
    if (state.conn !== conn && state.conn?.url !== conn.url) return; // đã đổi kết nối giữa chừng
    for (const id in sent) if (state.dirty[id] === sent[id]) delete state.dirty[id];
    const next = {};
    for (const e of data.entries) if (!(e.id in state.dirty) && !checkShift(e)) next[e.id] = e;
    for (const id in state.dirty) if (state.entries[id]) next[id] = state.entries[id];
    state.entries = next;
    if (state.settingsDirty === sentSettings) {
      state.settingsDirty = '';
      if (data.settings) state.settings = cleanSettings(data.settings);
      else { state.settingsDirty = stamp(); again = true; } // Sheet mới, chưa có cài đặt
    }
    state.lastSync = Date.now();
    status = { kind: 'ok', message: '' };
  } catch (err) {
    status = { kind: 'error', message: err.message };
  }
  save();
}

// Mở hai thẻ cùng lúc: thẻ này ghi thì thẻ kia đọc lại.
addEventListener('storage', e => { if (e.key === KEY) { state = load(); emit(); } });
addEventListener('online', () => sync());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && Date.now() - state.lastSync > 60000) sync();
});
