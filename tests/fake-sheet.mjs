// Giả lập phần Google Sheet mà Code.gs dùng, để chạy thử trên máy.
import fs from 'node:fs';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';

class Range {
  constructor(sh, r, c, h, w) {
    if (r < 1 || c < 1 || h < 1 || w < 1 || r + h - 1 > sh.max) throw new Error('Range ngoài phạm vi');
    Object.assign(this, { sh, r, c, h, w });
  }
  getValues() {
    return Array.from({ length: this.h }, (_, i) => Array.from({ length: this.w }, (_, j) => this.sh.cells[this.r + i]?.[this.c + j] ?? ''));
  }
  setValues(v) {
    if (v.length !== this.h || v.some(row => row.length !== this.w)) throw new Error('Sai kích thước');
    v.forEach((row, i) => row.forEach((x, j) => {
      if (typeof x === 'string' && x[0] === '=') x = '#FORMULA!';
      if (typeof x === 'string' && x[0] === "'") x = x.slice(1);
      (this.sh.cells[this.r + i] ??= [])[this.c + j] = x;
    }));
    return this;
  }
  clearContent() { for (let i = 0; i < this.h; i++) for (let j = 0; j < this.w; j++) if (this.sh.cells[this.r + i]) this.sh.cells[this.r + i][this.c + j] = ''; return this; }
  setNumberFormat() { return this; }
  setFontWeight() { return this; }
}
class Sheet {
  cells = []; max = 1000;
  getRange(r, c, h = 1, w = 1) { return new Range(this, r, c, h, w); }
  getLastRow() { let n = 0; this.cells.forEach((row, i) => { if (row?.some(x => x !== '' && x != null)) n = i; }); return n; }
  getMaxRows() { return this.max; }
  insertRowsAfter(_, n) { this.max += n; }
  setFrozenRows() {} hideColumns() {}
}

export function loadBackend() {
  const sheets = {}, props = {};
  const ss = {
    getSheetByName: n => sheets[n] ?? null, insertSheet: n => sheets[n] = new Sheet(),
    getSpreadsheetTimeZone: () => 'UTC',
  };
  const ctx = vm.createContext({
    Date, // để instanceof Date khớp với dữ liệu test
    Logger: { log() {} },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: {
      getUuid: randomUUID,
      formatDate: (d, _, f) => f === 'HH:mm' ? d.toISOString().slice(11, 16) : d.toISOString().slice(0, 10),
    },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ text: t, setMimeType() { return this; } }) },
  });
  vm.runInContext(fs.readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8'), ctx);
  return {
    sheets, props, setup: () => ctx.setup(),
    postRaw: body => ctx.doPost({ postData: { contents: body } }).text,
    post: req => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ key: props.KEY, ...req }) } }).text),
  };
}
