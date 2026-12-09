/* Simulator Google Apps Script untuk Node (gas-scale-turbo2 §6.1).
 * Menjalankan backend/*.gs apa adanya di vm dengan tiruan layanan GAS
 * yang MENGHITUNG getValues/setValues. Dipakai oleh tests/uji-backend.js
 * dan tests/server-sim.js (uji browser dengan latensi buatan).
 */
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');

function buatSimulator(opsi) {
  opsi = opsi || {};
  const hitung = { baca: 0, tulis: 0, eksekusi: 0 };
  /* ---------- Spreadsheet ---------- */
  const sheets = {};
  function Range(sh, r, c, nr, nc) {
    return {
      getValues() { hitung.baca++; const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (sh.data[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; },
      setValues(vals) { hitung.tulis++; if (vals.length !== nr || vals[0].length !== nc) throw new Error('setValues: ukuran tidak cocok ' + vals.length + 'x' + vals[0].length + ' vs ' + nr + 'x' + nc); vals.forEach((row, i) => { sh.data[r - 1 + i] = sh.data[r - 1 + i] || []; row.forEach((v, j) => { sh.data[r - 1 + i][c - 1 + j] = (typeof v === 'string' && v.charAt(0) === "'") ? v.slice(1) : v; }); }); return this; },
      setNumberFormat() { return this; }, setFontWeight() { return this; }, setBackground() { return this; }, setFontColor() { return this; }
    };
  }
  function Sheet(nama) {
    const sh = { nama, data: [], maxRows: 1000 };
    sh.api = {
      getName: () => nama,
      getLastRow: () => { let n = sh.data.length; while (n > 0 && (!sh.data[n - 1] || sh.data[n - 1].every(v => v === '' || v === undefined))) n--; return n; },
      getLastColumn: () => sh.data.reduce((m, r) => Math.max(m, r ? r.length : 0), 0),
      getMaxRows: () => sh.maxRows,
      insertRowsAfter: (a, n) => { sh.maxRows += n; },
      getRange: (r, c, nr, nc) => Range(sh, r, c, nr || 1, nc || 1),
      getDataRange: () => Range(sh, 1, 1, Math.max(1, sh.api.getLastRow()), Math.max(1, sh.api.getLastColumn())),
      setFrozenRows() { }, _sh: sh
    };
    return sh;
  }
  const ss = {
    getId: () => 'SS-ID', getUrl: () => 'https://docs.google.com/spreadsheets/d/SS-ID',
    getSheetByName: n => sheets[n] ? sheets[n].api : null,
    insertSheet: n => { sheets[n] = Sheet(n); return sheets[n].api; },
    getSheets: () => Object.values(sheets).map(s => s.api),
    deleteSheet: s => { delete sheets[s.getName()]; },
    setSpreadsheetTimeZone() { }
  };
  sheets['Sheet1'] = Sheet('Sheet1');
  /* ---------- Cache (batas 100 KB / nilai) ---------- */
  const cache = {};
  const Cache = {
    get: k => { const e = cache[k]; return e && e.x > Date.now() ? e.v : null; },
    put: (k, v, ttl) => { if (String(v).length > 100000) throw new Error('Argument too large'); cache[k] = { v: String(v), x: Date.now() + (ttl || 600) * 1000 }; },
    putAll: (m, ttl) => Object.keys(m).forEach(k => Cache.put(k, m[k], ttl)),
    getAll: ks => { const o = {}; ks.forEach(k => { const v = Cache.get(k); if (v != null) o[k] = v; }); return o; },
    remove: k => { delete cache[k]; }, removeAll: ks => ks.forEach(k => { delete cache[k]; })
  };
  /* ---------- Properties ---------- */
  const props = {};
  const Props = {
    getProperties: () => Object.assign({}, props), getProperty: k => props[k] === undefined ? null : props[k],
    setProperty: (k, v) => { props[k] = String(v); }, setProperties: o => Object.keys(o).forEach(k => props[k] = String(o[k])), deleteProperty: k => { delete props[k]; }
  };
  /* ---------- Lock (non-reentrant) ---------- */
  let terkunci = false;
  const Lock = { tryLock: () => { if (terkunci) return false; terkunci = true; return true; }, waitLock: () => { terkunci = true; }, releaseLock: () => { terkunci = false; } };
  /* ---------- Drive ---------- */
  let nFile = 0; const files = {};
  function Folder(nama, induk) {
    const f = { id: 'FOLDER-' + (++nFile), nama, induk, anak: {} };
    f.api = {
      getId: () => f.id, getUrl: () => 'https://drive.google.com/drive/folders/' + f.id, getName: () => nama,
      createFolder: n => { const a = Folder(n, f); f.anak[n] = a; return a.api; },
      getFoldersByName: n => { const a = f.anak[n]; let s = false; return { hasNext: () => !!a && !s, next: () => { s = true; return a.api; } }; },
      getParents: () => { let s = false; return { hasNext: () => !!induk && !s, next: () => { s = true; return induk.api; } }; },
      createFile: blob => { const id = 'FILE-' + (++nFile); files[id] = { id, blob, induk: f }; return fileApi(id); },
      getFiles: () => ({ hasNext: () => false })
    };
    folders[f.id] = f; return f;
  }
  const folders = {};
  function fileApi(id) {
    const x = files[id];
    return { getId: () => id, getName: () => x.blob.nama, setSharing() { }, moveTo() { }, getBlob: () => ({ getBytes: () => x.blob.bytes, getContentType: () => x.blob.mime }), getParents: () => { let s = false; return { hasNext: () => !s, next: () => { s = true; return x.induk.api; } }; } };
  }
  const Drive = {
    createFolder: n => Folder(n, null).api,
    getFolderById: id => { if (!folders[id]) throw new Error('no folder'); return folders[id].api; },
    getFileById: id => { if (id === 'SS-ID') return { moveTo() { }, getId: () => 'SS-ID' }; if (!files[id]) throw new Error('no file'); return fileApi(id); },
    Access: { ANYONE_WITH_LINK: 1 }, Permission: { VIEW: 1 }
  };
  /* ---------- Utilities ---------- */
  const toSigned = buf => Array.from(buf).map(b => b > 127 ? b - 256 : b);
  const toBuf = v => Array.isArray(v) ? Buffer.from(v.map(b => b & 0xff)) : Buffer.from(String(v), 'utf8');
  function fmt(d, tz, f) {
    const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(d).forEach(x => p[x.type] = x.value);
    if (p.hour === '24') p.hour = '00';
    return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second);
  }
  const Utilities = {
    getUuid: () => crypto.randomUUID(),
    DigestAlgorithm: { SHA_256: 'sha256', MD5: 'md5' },
    computeDigest: (alg, s) => toSigned(crypto.createHash(alg).update(String(s)).digest()),
    computeHmacSha256Signature: (v, k) => toSigned(crypto.createHmac('sha256', toBuf(k)).update(toBuf(v)).digest()),
    base64Encode: b => toBuf(b).toString('base64'),
    base64EncodeWebSafe: b => toBuf(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
    base64Decode: s => toSigned(Buffer.from(s, 'base64')),
    base64DecodeWebSafe: s => toSigned(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')),
    newBlob: (bytes, mime, nama) => ({ bytes, mime, nama, getDataAsString: () => toBuf(bytes).toString('utf8') }),
    formatDate: fmt, sleep() { }
  };
  const ctx = {
    console: opsi.diam ? { log() { }, warn() { }, error() { } } : console,
    Logger: { log: s => { if (opsi.log) opsi.log(s); } },
    SpreadsheetApp: { openById: () => ss, create: () => ss },
    CacheService: { getScriptCache: () => Cache },
    PropertiesService: { getScriptProperties: () => Props },
    LockService: { getScriptLock: () => Lock },
    DriveApp: Drive, Utilities, Session: { getScriptTimeZone: () => 'Asia/Jakarta' },
    ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; }, getContent() { return this.s; } }), MimeType: { JSON: 'json' } },
    HtmlService: { createHtmlOutput: s => ({ s, html: true, getContent() { return this.s; } }) },
    UrlFetchApp: { fetch: (url, o) => { hitung.fetch = (hitung.fetch || 0) + 1; const h = opsi.fetch || (() => ({ code: 599, body: '{}' })); const r = h(url, o || {}) || { code: 599, body: '{}' };
      const body = typeof r.body === 'string' ? r.body : JSON.stringify(r.body); return { getResponseCode: () => r.code || 200, getContentText: () => body, getBlob: () => ({ getBytes: () => Array.from(Buffer.from(r.bytes || 'FOTO')) }) }; } },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create() { } }), atHour: () => ({ everyDays: () => ({ inTimezone: () => ({ create() { } }) }) }) }) }) }
  };
  vm.createContext(ctx);
  ['backend/Logika.gs', 'backend/Kode.gs', 'backend/Setup.gs', 'backend/AI.gs', 'backend/Integrasi.gs'].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }));

  function eks(fn) { hitung.eksekusi++; vm.runInContext('_DB={};_PEND={};_PROP=null;_PROP_UBAH={};_VERS=null;_SS=null;', ctx); return fn(); }
  return {
    ctx, hitung, sheets, props, cache, files,
    post(action, payload, token) { return eks(() => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action, payload, token }) } }).getContent())); },
    mentah(body) { return eks(() => JSON.parse(ctx.doPost({ postData: { contents: body } }).getContent())); },
    telegram(update, tg) { return eks(() => ctx.doPost({ parameter: { tg }, postData: { contents: JSON.stringify(update) } }).getContent()); },
    get(param) { return eks(() => JSON.parse(ctx.doGet({ parameter: param }).getContent())); },
    jalankan(fn) { return eks(() => ctx[fn]()); },
    ukur(label, fn) { const r0 = hitung.baca, w0 = hitung.tulis, e0 = hitung.eksekusi; const res = fn(); const u = { eksekusi: hitung.eksekusi - e0, baca: hitung.baca - r0, tulis: hitung.tulis - w0, cached: !!(res && res.cached) }; return { res, u }; }
  };
}
module.exports = { buatSimulator };
