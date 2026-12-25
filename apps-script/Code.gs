/**
 * Backend của web Lịch làm, chạy trong Google Sheet của bạn.
 * Cách cài: xem README.md. Tóm tắt: dán file này vào Tiện ích mở rộng > Apps Script,
 * chạy hàm setup một lần, rồi Triển khai > Ứng dụng web (Thực thi: Tôi, Truy cập: Bất kỳ ai).
 */
var SHIFT_SHEET = 'LichLam';
var SETTING_SHEET = 'CaiDat';
var HEADERS = ['ID', 'Ngày', 'Loại', 'Vào', 'Ra', 'Nghỉ (phút)', 'Làm gì', 'Số giờ'];
var KINDS = { plan: 'Dự định', real: 'Thực tế' };

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Lịch làm')
    .addItem('Xem mã kết nối', 'showKey')
    .addItem('Đổi mã kết nối', 'resetKey')
    .addToUi();
}

/** Chạy một lần: tạo hai trang tính và mã kết nối. Chạy lại cũng không mất dữ liệu. */
function setup() {
  shiftSheet_();
  settingSheet_();
  Logger.log('MÃ KẾT NỐI (dán vào web, đừng cho ai xem): ' + getKey_(true));
}

function showKey() {
  SpreadsheetApp.getUi().alert('Mã kết nối', getKey_(true), SpreadsheetApp.getUi().ButtonSet.OK);
}

function resetKey() {
  PropertiesService.getScriptProperties().deleteProperty('KEY');
  showKey();
}

function getKey_(create) {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('KEY');
  if (!key && create) {
    key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40);
    props.setProperty('KEY', key);
  }
  return key;
}

function doGet() {
  return json_({ ok: true, app: 'lich-lam' }); // chỉ để kiểm tra đã triển khai, không trả dữ liệu
}

/** Nhận các thay đổi từ web, ghi vào Sheet, rồi trả về toàn bộ dữ liệu hiện có. */
function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents);
    var key = getKey_(false);
    if (!key) return json_({ ok: false, code: 'setup', error: 'Chưa chạy hàm setup trong Apps Script.' });
    if (req.key !== key) return json_({ ok: false, code: 'key', error: 'Mã kết nối không đúng.' });

    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var entries = syncShifts_(req.changes || []);
      var settings = syncSettings_(req.settings || null);
      SpreadsheetApp.flush();
      return json_({ ok: true, entries: entries, settings: settings });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ ok: false, code: 'server', error: String(err && err.message || err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- Ca làm ----------

function syncShifts_(changes) {
  var sheet = shiftSheet_();
  var last = sheet.getLastRow();
  var rows = last > 1 ? sheet.getRange(2, 1, last - 1, HEADERS.length).getValues() : [];
  var tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  var dirty = false;

  // Mỗi dòng: { e: ca hợp lệ hoặc null, row: giá trị gốc }. Dòng nhập tay bị sai được giữ nguyên.
  var items = [];
  var index = {};
  rows.forEach(function (row) {
    if (row.join('') === '') { dirty = true; return; }
    var e = readRow_(row, tz);
    if (e && (!e.id || index[e.id])) { e.id = Utilities.getUuid(); }
    if (e) {
      index[e.id] = true;
      if (String(row[0]) !== e.id || Number(row[7]) !== hours_(e)) dirty = true;
    }
    items.push({ e: e, row: row });
  });

  changes.forEach(function (c) {
    dirty = true;
    if (c.deleted) {
      items = items.filter(function (it) { return !it.e || it.e.id !== c.id; });
      return;
    }
    var e = cleanEntry_(c);
    if (!e || !e.id) throw new Error('Ca làm gửi lên không hợp lệ: ' + (c.date || '?'));
    var found = items.filter(function (it) { return it.e && it.e.id === e.id; })[0];
    if (found) found.e = e; else items.push({ e: e, row: null });
  });

  if (dirty) {
    items.sort(function (a, b) {
      var x = a.e ? a.e.date + a.e.start : '9999', y = b.e ? b.e.date + b.e.start : '9999';
      return x < y ? -1 : x > y ? 1 : 0;
    });
    var out = items.map(function (it) { return it.e ? writeRow_(it.e) : rawRow_(it.row, tz); });
    // Ghi đè trước, xoá dòng thừa sau: nếu lỗi giữa chừng cũng không mất dữ liệu.
    if (out.length) {
      textFormat_(sheet, out.length);
      sheet.getRange(2, 1, out.length, HEADERS.length).setValues(out);
    }
    if (rows.length > out.length) {
      sheet.getRange(2 + out.length, 1, rows.length - out.length, HEADERS.length).clearContent();
    }
  }
  return items.filter(function (it) { return it.e; }).map(function (it) { return it.e; });
}

function readRow_(row, tz) {
  var label = String(row[2]).trim().toLowerCase();
  var kind = label === 'dự định' || label === 'plan' ? 'plan' : label === 'thực tế' || label === 'real' ? 'real' : '';
  return cleanEntry_({
    id: row[0], date: dateText_(row[1], tz), kind: kind, start: timeText_(row[3], tz), end: timeText_(row[4], tz),
    breakMin: row[5], note: row[6]
  });
}

function writeRow_(e) {
  return [e.id, e.date, KINDS[e.kind], e.start, e.end, e.breakMin, safeText_(e.note), hours_(e)];
}

function rawRow_(row, tz) {
  return row.map(function (v, i) {
    if (v instanceof Date) return i === 1 ? dateText_(v, tz) : timeText_(v, tz);
    return typeof v === 'string' ? safeText_(v) : v;
  });
}

function cleanEntry_(c) {
  var date = String(c.date || ''), start = timeText_(c.start), end = timeText_(c.end);
  var brk = Math.round(Number(c.breakMin || 0));
  if (!KINDS[c.kind] || !/^\d{4}-\d\d-\d\d$/.test(date) || !start || !end || start === end || !(brk >= 0)) return null;
  var e = {
    id: String(c.id || '').slice(0, 64), date: date, kind: c.kind, start: start, end: end,
    breakMin: brk, note: String(c.note || '').slice(0, 300)
  };
  return hours_(e) > 0 ? e : null;
}

function dateText_(v, tz) {
  if (v instanceof Date) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  var s = String(v || '').trim();
  var m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(s); // ngày/tháng/năm gõ tay
  return m ? m[3] + '-' + two_(m[2]) + '-' + two_(m[1]) : s;
}

function timeText_(v, tz) {
  if (v instanceof Date) return Utilities.formatDate(v, tz, 'HH:mm');
  var m = /^(\d{1,2}):(\d\d)(:\d\d)?$/.exec(String(v || '').trim());
  return m && +m[1] < 24 && +m[2] < 60 ? two_(m[1]) + ':' + m[2] : '';
}

function two_(n) { return ('0' + n).slice(-2); }

function hours_(e) {
  var a = e.start.split(':'), b = e.end.split(':');
  var min = (b[0] * 60 + +b[1]) - (a[0] * 60 + +a[1]);
  if (min <= 0) min += 1440;
  return Math.round((min - e.breakMin) / 60 * 100) / 100;
}

/** Chặn ghi chú bắt đầu bằng = + - @ bị Sheet hiểu thành công thức. */
function safeText_(s) { return /^[=+\-@']/.test(s) ? "'" + s : s; }

function shiftSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHIFT_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(SHIFT_SHEET);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.hideColumns(1);
    textFormat_(sheet, sheet.getMaxRows() - 1);
  }
  return sheet;
}

/** Ngày và giờ để dạng chữ, tránh Sheet tự đổi theo vùng. */
function textFormat_(sheet, count) {
  if (count < 1) return;
  if (sheet.getMaxRows() < count + 1) sheet.insertRowsAfter(sheet.getMaxRows(), count + 1 - sheet.getMaxRows());
  sheet.getRange(2, 1, count, 5).setNumberFormat('@');
}

// ---------- Cài đặt ----------

function settingSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SETTING_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(SETTING_SHEET);
    sheet.getRange(1, 1, 1, 2).setValues([['Tên', 'Giá trị (JSON)']]).setFontWeight('bold');
    sheet.getRange(2, 1, sheet.getMaxRows() - 1, 2).setNumberFormat('@');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function syncSettings_(incoming) {
  var sheet = settingSheet_();
  if (incoming) {
    var rows = Object.keys(incoming).slice(0, 100).map(function (k) { return [safeText_(k), JSON.stringify(incoming[k])]; });
    if (rows.length) {
      var old = sheet.getLastRow() - 1;
      sheet.getRange(2, 1, rows.length, 2).setNumberFormat('@').setValues(rows);
      if (old > rows.length) sheet.getRange(2 + rows.length, 1, old - rows.length, 2).clearContent();
    }
    return incoming;
  }
  var last = sheet.getLastRow();
  if (last < 2) return null;
  var out = {};
  sheet.getRange(2, 1, last - 1, 2).getValues().forEach(function (r) {
    if (r[0] === '') return;
    try { out[r[0]] = JSON.parse(r[1]); } catch (err) { out[r[0]] = r[1]; }
  });
  return out;
}
