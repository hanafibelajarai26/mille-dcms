/* =====================================================================
 * MILLE DCMS — AI.gs (v1.8.0) — Penyedia AI multi-penyedia + "Isi dengan AI" + Tanya AI + asisten WA & Telegram
 * ---------------------------------------------------------------------
 * Pola skill setup-ai-api, disesuaikan dengan mesin DB aplikasi ini
 * (tabel Pengaturan_AI berkunci kolom `id`, tulis lewat kunci_/CC.handle).
 * - Kunci API HANYA di Script Properties AI_KEY_<id>. Tidak pernah ke Sheets,
 *   log, URL, atau frontend (balasan hanya versi tersamar).
 * - Urutan prioritas + failover; penyedia yang kena kuota dijeda 10 menit.
 * - Model dipilih lewat dropdown: rekomendasi (AI_PRESET) + daftar langsung
 *   dari API penyedia (cache 6 jam).
 * - Hasil AI = SARAN. Formulir/Telegram selalu minta konfirmasi manusia.
 * ===================================================================== */

/** 'gambar': aplikasi bisa mengirim foto (kartu/catatan lama, foto dari Telegram). */
var AI_KEBUTUHAN = 'gambar';
var AI_JEDA_KUOTA_DTK = 600;
var AI_CACHE_MODEL_DTK = 21600;
var AI_TABEL = 'Pengaturan_AI';
var AI_PERAN_ISI = ['owner', 'dokter', 'perawat', 'admin'];

/** Katalog penyedia (dicek 9 Des 2026). model[0] = bawaan saat setup. Perbarui berkala. */
var AI_PRESET = {
  gemini: {
    penyedia: 'Google Gemini', jenis: 'gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta',
    kunciUrl: 'https://aistudio.google.com/apikey', batas: 'Paket gratis AI Studio: cek kuota harian di aistudio.google.com',
    model: [
      { id: 'gemini-flash-latest', ket: 'Flash terbaru (alias, ikut diperbarui Google)', gambar: true },
      { id: 'gemini-flash-lite-latest', ket: 'Flash-Lite terbaru (alias) — paling hemat & cepat', gambar: true },
      { id: 'gemini-3.8-flash', ket: 'Gemini 3.8 Flash (versi tetap, terbaru)', gambar: true },
      { id: 'gemini-3.6-flash', ket: 'Gemini 3.6 Flash (versi tetap)', gambar: true },
      { id: 'gemini-3.5-flash-lite', ket: 'Gemini 3.5 Flash-Lite (versi tetap)', gambar: true }
    ]
  },
  groq: {
    penyedia: 'Groq', jenis: 'openai', endpoint: 'https://api.groq.com/openai/v1',
    kunciUrl: 'https://console.groq.com/keys', batas: 'Cek batas per menit/hari di console.groq.com',
    model: [
      { id: 'qwen/qwen3.8-27b', ket: 'Qwen 3.8 27B — teks + gambar (preview)', gambar: true },
      { id: 'llama-3.3-70b-versatile', ket: 'Llama 3.3 70B — teks saja', gambar: false },
      { id: 'openai/gpt-oss-120b', ket: 'GPT-OSS 120B — teks saja', gambar: false },
      { id: 'openai/gpt-oss-20b', ket: 'GPT-OSS 20B — teks saja, cepat', gambar: false },
      { id: 'llama-3.1-8b-instant', ket: 'Llama 3.1 8B — teks saja, paling cepat', gambar: false }
    ]
  },
  openrouter: {
    penyedia: 'OpenRouter', jenis: 'openai', endpoint: 'https://openrouter.ai/api/v1',
    kunciUrl: 'https://openrouter.ai/settings/keys', batas: 'Model gratis (:free) dibatasi per hari; cek openrouter.ai/models',
    model: [
      { id: 'openrouter/free', ket: 'Router model gratis — teks + gambar', gambar: true, gratis: true },
      { id: 'qwen/qwen2.5-vl-72b-instruct:free', ket: 'Qwen2.5 VL 72B gratis — teks + gambar', gambar: true, gratis: true },
      { id: 'openrouter/auto', ket: 'Router otomatis (berbayar)', gambar: true, gratis: false },
      { id: 'google/gemini-2.5-flash', ket: 'Gemini 2.5 Flash via OpenRouter (berbayar)', gambar: true, gratis: false }
    ]
  },
  mistral: {
    penyedia: 'Mistral', jenis: 'openai', endpoint: 'https://api.mistral.ai/v1',
    kunciUrl: 'https://console.mistral.ai/api-keys', batas: 'Cek batas paket di console.mistral.ai',
    model: [
      { id: 'mistral-small-latest', ket: 'Mistral Small terbaru — teks + gambar, hemat', gambar: true },
      { id: 'mistral-medium-latest', ket: 'Mistral Medium terbaru — teks + gambar', gambar: true },
      { id: 'mistral-large-latest', ket: 'Mistral Large terbaru — teks + gambar', gambar: true },
      { id: 'pixtral-large-latest', ket: 'Pixtral Large — khusus gambar/dokumen', gambar: true },
      { id: 'open-mistral-nemo', ket: 'Mistral Nemo — teks saja', gambar: false }
    ]
  }
};
var AI_URUTAN_PRESET = ['gemini', 'groq', 'openrouter', 'mistral'];
var AI_POLA_GAMBAR = /(vision|[-_/]vl\b|-vl-|qwen3[.-]?vl|qwen3\.[5-9]|llama-4|scout|maverick|pixtral|muse-spark|gemma-3-(4|12|27)b|gemini|gpt-4o|gpt-4\.1|gpt-5|claude)/i;
var AI_POLA_BUKAN_CHAT = /(whisper|orpheus|tts|transcribe|speech|audio|embed|moderation|guard|ocr|imagen|veo|lyria|-image\b|image-|native-audio|-live|realtime|aqa|robotics|rerank|nano-banana|deep-research|antigravity)/i;

function aiPotong_(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function aiHariIni_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

/* ============================ DAFTAR PENYEDIA ============================ */
function aiPresetDari_(endpoint) {
  var e = String(endpoint || '');
  if (/generativelanguage\.googleapis\.com/.test(e)) return 'gemini';
  if (/api\.groq\.com/.test(e)) return 'groq';
  if (/openrouter\.ai/.test(e)) return 'openrouter';
  if (/api\.mistral\.ai/.test(e)) return 'mistral';
  return 'lain';
}
function aiDaftar_() {
  return DB.all(AI_TABEL).map(function (r) {
    var ep = String(r.endpoint || '').replace(/\/+$/, '');
    return { id: r.id, penyedia: r.penyedia, model: r.model, urutan: Number(r.urutan) || 99, aktif: r.status === 'Aktif',
      jenis: r.jenis_api === 'gemini' ? 'gemini' : 'openai', endpoint: ep, preset: aiPresetDari_(ep), batas: r.batas || '',
      punyaKunci: !!prop_('AI_KEY_' + r.id) };
  }).sort(function (a, b) { return a.urutan - b.urutan; });
}
function aiCari_(id) { return aiDaftar_().filter(function (x) { return x.id === id; })[0] || null; }
/** Isi 4 penyedia bawaan bila tabel masih kosong (aman diulang). Dipanggil di dalam kunci. */
function aiSeed_() {
  if (DB.all(AI_TABEL).length) return 0;
  var rows = AI_URUTAN_PRESET.map(function (k, i) {
    var p = AI_PRESET[k];
    return { id: 'AI-' + ('00' + (i + 1)).slice(-3), penyedia: p.penyedia, model: p.model[0].id, urutan: i + 1, status: 'Aktif', jenis_api: p.jenis, endpoint: p.endpoint, batas: p.batas,
      pemakaian_hari_ini: 0, tanggal_pemakaian: '', total_berhasil: 0, total_gagal: 0, rata_ms: 0, terakhir_error: '', diperbarui: CC.env.nowStr() };
  });
  DB.insert(AI_TABEL, rows);
  return rows.length;
}
function aiIdBaru_() {
  var m = 0; DB.all(AI_TABEL).forEach(function (r) { var n = Number(String(r.id).replace(/\D/g, '')) || 0; if (n > m) m = n; });
  return 'AI-' + ('00' + (m + 1)).slice(-3);
}
function aiAudit_(ctx, aksi, dataId, ringkas) {
  DB.insert('Audit_Log', [{ id: 'LOG-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10).toUpperCase(), waktu: CC.env.nowStr(), pengguna: ctx.u ? ctx.u.n + ' (' + ctx.u.r + ')' : '-', aksi: aksi, sheet: AI_TABEL, data_id: dataId || '', ringkas: aiPotong_(ringkas, 300) }]);
}

/* =========================== PEMAKAIAN HARIAN =========================== */
function aiPakai_(id) {
  var u = {}; try { u = JSON.parse(prop_('AIU_' + id) || '{}'); } catch (e) { }
  if (u.tgl !== aiHariIni_()) u = { tgl: aiHariIni_(), n: 0, ok: u.ok || 0, gagal: u.gagal || 0, ms: u.ms || 0, err: u.err || '' };
  return u;
}
function aiCatat_(id, ok, ms, err) {
  try {
    var u = aiPakai_(id); u.n++;
    if (ok) { u.ok++; u.ms = Math.round(u.ms ? u.ms * 0.7 + ms * 0.3 : ms); u.err = ''; }
    else { u.gagal++; u.err = aiPotong_(err, 160) + ' @' + Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm'); }
    setProp_('AIU_' + id, JSON.stringify(u));
  } catch (e) { }
}

/* =========================== PEMANGGIL PENYEDIA =========================== */
function parseJsonAi_(t) {
  var s = String(t || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```json|```/gi, '').trim();
  var a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('Jawaban AI bukan JSON.');
  return JSON.parse(s.slice(a, b + 1));
}
function galatAi_(code, txt) {
  var m = ''; try { var j = JSON.parse(txt); j = j.error || (j[0] && j[0].error) || j; m = j.message || j.msg || j.detail || ''; if (typeof m !== 'string') m = JSON.stringify(m); } catch (e) { m = String(txt).slice(0, 160); }
  var e = new Error('HTTP ' + code + (m ? ': ' + aiPotong_(m, 140) : ''));
  e.kuota = code === 429 || /quota|rate.?limit|exhausted|too many/i.test(m);
  e.kunci = code === 401 || code === 403;
  e.model = code === 404 || /model.*(not found|does not exist|decommission|deprecat|not supported)|unknown model|invalid model/i.test(m);
  return e;
}
/** Satu panggilan ke satu penyedia. opsi: { gambar: base64 tanpa prefix, mime, json, maxToken } */
function panggilAi_(p, prompt, opsi) {
  opsi = opsi || {};
  var key = prop_('AI_KEY_' + p.id);
  if (!key) throw new Error('Kunci API belum diisi.');
  var t0 = Date.now(), r, code, txt, json = opsi.json !== false, b64 = opsi.gambar || '', mime = opsi.mime || 'image/jpeg';
  if (p.jenis === 'gemini') {
    var parts = [{ text: prompt }]; if (b64) parts.push({ inline_data: { mime_type: mime, data: b64 } });
    var cfg = {}; if (json) cfg.responseMimeType = 'application/json';
    r = UrlFetchApp.fetch((p.endpoint || AI_PRESET.gemini.endpoint) + '/models/' + encodeURIComponent(p.model) + ':generateContent', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
      payload: JSON.stringify({ contents: [{ role: 'user', parts: parts }], generationConfig: cfg })
    });
    code = r.getResponseCode(); txt = r.getContentText();
    if (code !== 200) throw galatAi_(code, txt);
    var j = JSON.parse(txt), c = j.candidates && j.candidates[0];
    if (!c || !c.content) throw new Error('AI tidak memberi jawaban (' + ((j.promptFeedback && j.promptFeedback.blockReason) || (c && c.finishReason) || 'kosong') + ').');
    return { text: (c.content.parts || []).map(function (x) { return x.thought ? '' : (x.text || ''); }).join(''), ms: Date.now() - t0 };
  }
  var content = b64 ? [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: 'data:' + mime + ';base64,' + b64 } }] : prompt;
  var headers = { Authorization: 'Bearer ' + key };
  if (p.preset === 'openrouter') { headers['HTTP-Referer'] = 'https://github.io'; headers['X-Title'] = 'Mille DCMS'; }
  function kirim(denganFormat) {
    var body = { model: p.model, messages: [{ role: 'user', content: content }], max_tokens: opsi.maxToken || 2500, temperature: 0 };
    if (denganFormat) body.response_format = { type: 'json_object' };
    return UrlFetchApp.fetch(p.endpoint + '/chat/completions', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: headers, payload: JSON.stringify(body) });
  }
  r = kirim(json); code = r.getResponseCode(); txt = r.getContentText();
  if (json && code === 400 && /response_format|json_object|temperature/i.test(txt)) { r = kirim(false); code = r.getResponseCode(); txt = r.getContentText(); }
  if (code !== 200) throw galatAi_(code, txt);
  var o = JSON.parse(txt), ch = o.choices && o.choices[0];
  if (!ch || !ch.message) throw new Error('AI tidak memberi jawaban.');
  var isi = ch.message.content;
  if (Array.isArray(isi)) isi = isi.map(function (x) { return x.text || ''; }).join('');
  return { text: String(isi || ''), ms: Date.now() - t0 };
}
/** Satu pintu AI untuk semua fitur: penyedia aktif sesuai prioritas, gagal → berikutnya. */
function aiJalankan_(prompt, opsi) {
  opsi = opsi || {};
  var daftar = aiDaftar_().filter(function (p) { return p.aktif && p.punyaKunci; });
  if (!daftar.length) { var e0 = new Error('Belum ada penyedia AI aktif dengan kunci API. Owner dapat mengisinya di menu Integrasi → AI.'); e0.percobaan = []; throw e0; }
  var c = CacheService.getScriptCache(), dingin = c.getAll(daftar.map(function (p) { return 'aicool_' + p.id; }));
  var urut = daftar.filter(function (p) { return !dingin['aicool_' + p.id]; }).concat(daftar.filter(function (p) { return dingin['aicool_' + p.id]; }));
  var percobaan = [];
  for (var i = 0; i < urut.length; i++) {
    var p = urut[i], t0 = Date.now();
    try {
      var r = panggilAi_(p, prompt, opsi);
      var data = opsi.json === false ? null : parseJsonAi_(r.text);
      aiCatat_(p.id, true, r.ms);
      percobaan.push({ penyedia: p.penyedia, model: p.model, ok: true, ms: r.ms });
      return { data: data, teks: r.text, penyedia: p.penyedia, model: p.model, ms: r.ms, percobaan: percobaan };
    } catch (e) {
      var ms = Date.now() - t0;
      aiCatat_(p.id, false, ms, e.message);
      if (e.kuota) c.put('aicool_' + p.id, '1', AI_JEDA_KUOTA_DTK);
      percobaan.push({ penyedia: p.penyedia, model: p.model, ok: false, ms: ms, pesan: aiPotong_(e.message, 160) });
    }
  }
  var err = new Error('Semua penyedia AI gagal. Silakan isi secara manual.');
  err.percobaan = percobaan; throw err;
}

/* ======================= DAFTAR MODEL DARI PENYEDIA ======================= */
function aiAmbilModel_(p) {
  var key = prop_('AI_KEY_' + p.id), out = [];
  if (!key && p.preset !== 'openrouter') throw new Error('Simpan kunci API dulu, lalu muat daftar model.');
  if (p.jenis === 'gemini') {
    var token = '', hal = 0;
    do {
      var r = UrlFetchApp.fetch(p.endpoint + '/models?pageSize=1000' + (token ? '&pageToken=' + encodeURIComponent(token) : ''), { method: 'get', headers: { 'x-goog-api-key': key }, muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) throw galatAi_(r.getResponseCode(), r.getContentText());
      var j = JSON.parse(r.getContentText());
      (j.models || []).forEach(function (m) {
        var id = String(m.name || '').replace(/^models\//, '');
        if ((m.supportedGenerationMethods || []).indexOf('generateContent') < 0 || AI_POLA_BUKAN_CHAT.test(id)) return;
        var g = /^gemini/i.test(id) || /gemma-3-(4|12|27)b/i.test(id);
        out.push({ id: id, nama: m.displayName || id, gambar: g ? true : null, konteks: m.inputTokenLimit || 0 });
      });
      token = j.nextPageToken || ''; hal++;
    } while (token && hal < 5);
  } else {
    var h = key ? { Authorization: 'Bearer ' + key } : {};
    var r2 = UrlFetchApp.fetch(p.endpoint + '/models', { method: 'get', headers: h, muteHttpExceptions: true });
    if (r2.getResponseCode() !== 200) throw galatAi_(r2.getResponseCode(), r2.getContentText());
    var d = JSON.parse(r2.getContentText()), arr = Array.isArray(d) ? d : (d.data || d.models || []), kini = Date.now();
    arr.forEach(function (m) {
      var id = String(m.id || m.name || ''); if (!id || AI_POLA_BUKAN_CHAT.test(id) || m.active === false) return;
      var gambar = null, tebak = false, gratis = null, cap = m.capabilities;
      if (m.architecture) {
        if ((m.architecture.output_modalities || ['text']).indexOf('text') < 0) return;
        gambar = (m.architecture.input_modalities || []).indexOf('image') > -1;
      }
      if (cap && typeof cap === 'object' && !Array.isArray(cap)) {
        if (cap.completion_chat === false) return;
        if ('vision' in cap) gambar = !!cap.vision;
      }
      if (m.deprecation && Date.parse(m.deprecation) < kini) return;
      if (m.pricing) gratis = Number(m.pricing.prompt) === 0 && Number(m.pricing.completion) === 0;
      if (/:free$/.test(id)) gratis = true;
      if (gambar === null && AI_POLA_GAMBAR.test(id)) { gambar = true; tebak = true; }
      out.push({ id: id, nama: aiPotong_(m.name && m.name !== id ? m.name : '', 70), gambar: gambar, tebak: tebak, gratis: gratis,
        konteks: m.context_length || m.context_window || m.max_context_length || 0, usang: !!m.deprecation });
    });
  }
  var lihat = {};
  out = out.filter(function (m) { if (lihat[m.id]) return false; lihat[m.id] = 1; return true; })
    .sort(function (a, b) { return (b.gambar === true) - (a.gambar === true) || (b.gratis === true) - (a.gratis === true) || (a.id < b.id ? -1 : 1); });
  return out.slice(0, 600);
}

/* ============================== API ai.* (khusus Owner) ============================== */
function apiAiList_() {
  if (!DB.all(AI_TABEL).length) kunci_(function () { aiSeed_(); });
  var c = CacheService.getScriptCache();
  return aiDaftar_().map(function (p) {
    var u = aiPakai_(p.id);
    return Object.assign({}, p, { kunci: samarkan_(prop_('AI_KEY_' + p.id)), hariIni: u.n, berhasil: u.ok, gagal: u.gagal, rataMs: u.ms, errTerakhir: u.err || '',
      dingin: !!c.get('aicool_' + p.id), kunciUrl: (AI_PRESET[p.preset] || {}).kunciUrl || '' });
  });
}
function apiAiKatalog_() { return { kebutuhan: AI_KEBUTUHAN, urutan: AI_URUTAN_PRESET, preset: AI_PRESET }; }
function apiAiModel_(ctx, d) {
  var p = aiCari_(d.id); if (!p) throw galat_('NOT_FOUND', 'Penyedia tidak ditemukan.');
  var rek = (AI_PRESET[p.preset] || { model: [] }).model, c = CacheService.getScriptCache(), k = 'aimodel_' + p.id, langsung = null, galat = '', diambil = '';
  if (!d.segar) { try { var x = JSON.parse(c.get(k) || 'null'); if (x) { langsung = x.m; diambil = x.t; } } catch (e) { } }
  if (!langsung && (d.segar || d.muat)) {
    try {
      langsung = aiAmbilModel_(p); diambil = new Date().toISOString();
      try { c.put(k, JSON.stringify({ m: langsung, t: diambil }), AI_CACHE_MODEL_DTK); } catch (e) { }
    } catch (e) { galat = e.message + (e.kunci ? ' — periksa kunci API.' : ''); }
  }
  return { id: p.id, penyedia: p.penyedia, model: p.model, kebutuhan: AI_KEBUTUHAN, rekomendasi: rek, langsung: langsung, diambil: diambil, galat: galat };
}
function apiAiSimpan_(ctx, d) {                         // dipanggil di dalam kunci (aksi tulis)
  if (d.urutanIds) {
    var ada = {}; DB.all(AI_TABEL).forEach(function (r) { ada[r.id] = 1; });
    d.urutanIds.slice(0, 30).forEach(function (id, i) { if (ada[id]) DB.update(AI_TABEL, id, { urutan: i + 1, diperbarui: CC.env.nowStr() }); });
    aiAudit_(ctx, 'AI_URUTAN', '', d.urutanIds.join(' > '));
    return { pesan: 'Urutan prioritas disimpan.' };
  }
  if (d.id && d.hanyaModel) {
    var model = String(d.model || '').trim();
    if (!/^[\w.:\/@+~-]{2,120}$/.test(model)) throw galat_('VALIDATION', 'ID model tidak valid.');
    var lama = DB.get(AI_TABEL, d.id); if (!lama) throw galat_('NOT_FOUND', 'Penyedia tidak ditemukan.');
    DB.update(AI_TABEL, d.id, { model: model, terakhir_error: '', diperbarui: CC.env.nowStr() });
    CacheService.getScriptCache().remove('aicool_' + d.id);
    aiAudit_(ctx, 'AI_MODEL', d.id, lama.model + ' → ' + model);
    return { id: d.id, model: model, pesan: lama.penyedia + ' sekarang memakai ' + model + '. Tekan Uji untuk memastikan.' };
  }
  var pre = AI_PRESET[d.preset] || null;
  var nama = String(d.penyedia || (pre && pre.penyedia) || '').trim(), model2 = String(d.model || (pre && pre.model[0].id) || '').trim();
  var ep = String(d.endpoint || (pre && pre.endpoint) || '').trim().replace(/\/+$/, '');
  if (!nama || !model2) throw galat_('VALIDATION', 'Nama penyedia dan model wajib diisi.');
  if (!/^https:\/\/[^\s]+$/.test(ep)) throw galat_('VALIDATION', 'Endpoint harus diawali https:// (mis. https://api.groq.com/openai/v1).');
  var jenis = (d.jenis || (pre && pre.jenis)) === 'gemini' ? 'gemini' : 'openai';
  var rec = { penyedia: nama.slice(0, 60), model: model2, status: d.aktif === false || d.aktif === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
    batas: String(d.batas || (pre && pre.batas) || '').trim().slice(0, 200), jenis_api: jenis, endpoint: ep, diperbarui: CC.env.nowStr() };
  if (d.id) {
    if (!DB.get(AI_TABEL, d.id)) throw galat_('NOT_FOUND', 'Penyedia tidak ditemukan.');
    DB.update(AI_TABEL, d.id, rec);
    aiAudit_(ctx, 'AI_UBAH', d.id, nama + ' · ' + model2 + ' · ' + rec.status);
    return { id: d.id, pesan: 'Penyedia AI diperbarui.' };
  }
  rec.id = aiIdBaru_(); rec.urutan = DB.all(AI_TABEL).length + 1; rec.pemakaian_hari_ini = 0;
  DB.insert(AI_TABEL, [rec]);
  aiAudit_(ctx, 'AI_TAMBAH', rec.id, nama + ' · ' + model2);
  return { id: rec.id, pesan: 'Penyedia AI ditambahkan. Isi kunci API-nya.' };
}
function apiAiHapus_(ctx, d) {
  if (!DB.get(AI_TABEL, d.id)) throw galat_('NOT_FOUND', 'Penyedia tidak ditemukan.');
  DB.remove(AI_TABEL, d.id);
  setRahasia_('AI_KEY_' + d.id, ''); setRahasia_('AIU_' + d.id, '');
  CacheService.getScriptCache().removeAll(['aicool_' + d.id, 'aimodel_' + d.id]);
  aiAudit_(ctx, 'AI_HAPUS', d.id, 'kunci API ikut dihapus');
  return { pesan: 'Penyedia dihapus beserta kunci API-nya.' };
}
/** Simpan / hapus kunci API → Script Properties AI_KEY_<id>. Nilai tidak pernah dicatat. */
function apiAiKunci_(ctx, d) {
  var p = aiCari_(d.id); if (!p) throw galat_('NOT_FOUND', 'Penyedia tidak ditemukan.');
  var k = 'AI_KEY_' + p.id, v = String(d.nilai || '').trim(), hapus = v === '__HAPUS__';
  if (!hapus) {
    if (!v) throw galat_('VALIDATION', 'Tempel kunci API dulu.');
    if (v.length > 400 || /\s/.test(v)) throw galat_('VALIDATION', 'Format kunci API tidak valid (tanpa spasi, maks. 400 karakter).');
  }
  setRahasia_(k, hapus ? '' : v);
  CacheService.getScriptCache().removeAll(['aicool_' + p.id, 'aimodel_' + p.id]);
  aiAudit_(ctx, 'AI_KUNCI', p.id, hapus ? 'dihapus' : 'diperbarui');
  return { id: p.id, ada: !hapus, samar: samarkan_(hapus ? '' : v), pesan: hapus ? 'Kunci API ' + p.penyedia + ' dihapus.' : 'Kunci API ' + p.penyedia + ' tersimpan.' };
}
function apiAiUji_(ctx, d) {
  var p = aiCari_(d.id); if (!p) throw galat_('NOT_FOUND', 'Penyedia tidak ditemukan.');
  if (!p.punyaKunci) throw galat_('VALIDATION', 'Kunci API belum diisi.');
  if (d.model) p = Object.assign({}, p, { model: String(d.model).trim() });
  try {
    var r = panggilAi_(p, 'Balas hanya dengan JSON {"ok":true,"pesan":"siap"} tanpa teks lain.', { json: true, maxToken: 300 });
    parseJsonAi_(r.text);
    aiCatat_(p.id, true, r.ms);
    return { ms: r.ms, model: p.model, pesan: p.penyedia + ' · ' + p.model + ' tersambung (' + r.ms + ' ms).' };
  } catch (e) {
    aiCatat_(p.id, false, 0, e.message);
    throw galat_('AI_GAGAL', p.penyedia + ' · ' + p.model + ' gagal: ' + e.message + (e.kunci ? ' — periksa kunci API.' : e.kuota ? ' — kuota/limit habis.' : e.model ? ' — model tidak tersedia, pilih model lain.' : ''));
  }
}

/* ======================= ISI DATA DENGAN AI (formulir & Telegram) ======================= */
function aiTglValid_(s) { s = String(s || '').trim(); return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00Z').getTime()) ? s : ''; }
function aiTeks_(v, n) { return aiPotong_(String(v == null ? '' : v).trim(), n || 1000); }
/**
 * Ubah catatan bebas (teks dan/atau foto) menjadi data terstruktur.
 * opsi: { teks, gambar (base64 tanpa prefix), mime, jenis: 'rm'|'pasien'|'auto' }
 * Hasil: { jenis, pasien:{no_rm,nama}, rm:{…}, pasien_baru:{…}, ringkas, penyedia, model }
 */
function aiIsiData_(opsi) {
  opsi = opsi || {};
  var teks = String(opsi.teks || '').slice(0, 6000), today = aiHariIni_();
  if (!teks.trim() && !opsi.gambar) throw galat_('VALIDATION', 'Tulis catatan atau lampirkan foto dulu.');
  var tindakan = DB.all('Master_Tindakan').filter(function (t) { return t.id && (t.aktif === '' || t.aktif === undefined || CC.util.ya(t.aktif)); });
  var klinik = ''; DB.all('Pengaturan').forEach(function (r) { if (r.id === 'nama_klinik') klinik = r.nilai; });
  var arah = opsi.jenis === 'rm' ? 'Data ini adalah catatan PERAWATAN/rekam medis pasien (jenis = "rm").'
    : opsi.jenis === 'pasien' ? 'Data ini adalah data diri PASIEN BARU (jenis = "pasien").'
    : 'Tentukan jenis: "rm" bila catatan perawatan/pemeriksaan/tindakan pada pasien, "pasien" bila pendaftaran pasien baru, "lain" bila bukan keduanya.';
  var prompt = 'Anda asisten input data klinik gigi "' + (klinik || 'Mille Dental Care') + '" di Indonesia. Ubah catatan (teks dan/atau foto) menjadi JSON.\n' +
    'ATURAN: jangan mengarang; isi "" atau [] bila tidak disebut. Bahasa Indonesia baku dan ringkas. Tanggal format YYYY-MM-DD (hari ini ' + today + '; "kemarin" = sehari sebelumnya). ' +
    'Nomor gigi memakai notasi FDI (11–48 dewasa, 51–85 anak). WhatsApp hanya angka.\n' + arah + '\n' +
    'Daftar tindakan klinik (isi tindakan_kode dengan id PERSIS dari daftar ini bila cocok; selain itu tulis di "tindakan"):\n' +
    tindakan.slice(0, 120).map(function (t) { return t.id + ' = ' + t.nama; }).join('\n') + '\n' +
    'Balas HANYA JSON dengan bentuk:\n' +
    '{"jenis":"rm|pasien|lain","pasien":{"no_rm":"","nama":""},' +
    '"rm":{"tgl_tindakan":"","keluhan":"","objektif":"","diagnosa":"","tindakan_kode":[],"tindakan":"","gigi":[],"catatan":""},' +
    '"pasien_baru":{"nama":"","tgl_lahir":"","jk":"L|P|","wa":"","alamat":"","alergi":"","nik":""},"ringkas":"satu kalimat ringkasan"}\n' +
    'CATATAN:\n"""\n' + (teks.trim() || '(lihat foto)') + '\n"""';
  var h;
  try { h = aiJalankan_(prompt, { gambar: opsi.gambar || '', mime: opsi.mime || 'image/jpeg', json: true, maxToken: 1500 }); }
  catch (e) { var g = galat_('AI_GAGAL', e.message); g.percobaan = e.percobaan; throw g; }
  var d = h.data || {}, rm = d.rm || {}, pb = d.pasien_baru || {}, ps = d.pasien || {}, ada = {};
  tindakan.forEach(function (t) { ada[t.id] = t; });
  var kode = (Array.isArray(rm.tindakan_kode) ? rm.tindakan_kode : String(rm.tindakan_kode || '').split(',')).map(function (k) { return String(k).trim(); }).filter(function (k) { return ada[k]; });
  var gigi = (Array.isArray(rm.gigi) ? rm.gigi : String(rm.gigi || '').split(/[,\s]+/)).map(function (x) { return String(x).trim(); }).filter(function (x) { return /^[1-8][1-8]$/.test(x); });
  var tgl = aiTglValid_(rm.tgl_tindakan); if (tgl > today) tgl = '';
  var lahir = aiTglValid_(pb.tgl_lahir); if (lahir > today) lahir = '';
  var nik = String(pb.nik || '').replace(/\D/g, ''); if (nik.length !== 16) nik = '';
  var wa = CC.normWA(pb.wa) || '';
  var jenis = ['rm', 'pasien'].indexOf(d.jenis) >= 0 ? d.jenis : (opsi.jenis === 'rm' || opsi.jenis === 'pasien' ? opsi.jenis : 'lain');
  return {
    jenis: jenis,
    pasien: { no_rm: aiTeks_(ps.no_rm, 30), nama: aiTeks_(ps.nama, 80) },
    rm: { tgl_tindakan: tgl, keluhan: aiTeks_(rm.keluhan), objektif: aiTeks_(rm.objektif), diagnosa: aiTeks_(rm.diagnosa), tindakan_kode: kode.filter(function (k, i) { return kode.indexOf(k) === i; }),
      tindakan_nama: kode.map(function (k) { return ada[k].nama; }), tindakan: aiTeks_(rm.tindakan), gigi: gigi.filter(function (x, i) { return gigi.indexOf(x) === i; }), catatan: aiTeks_(rm.catatan) },
    pasien_baru: { nama: aiTeks_(pb.nama, 80), tgl_lahir: lahir, jk: pb.jk === 'L' || pb.jk === 'P' ? pb.jk : '', wa: wa, alamat: aiTeks_(pb.alamat, 300), alergi: aiTeks_(pb.alergi, 200), nik: nik },
    ringkas: aiTeks_(d.ringkas, 200), penyedia: h.penyedia, model: h.model
  };
}
function apiAiIsi_(ctx, d) {
  var gambar = String(d.gambar || ''); if (gambar.indexOf(',') > 0) gambar = gambar.split(',')[1];
  if (gambar.length > 6 * 1024 * 1024) throw galat_('VALIDATION', 'Foto terlalu besar. Maksimal sekitar 4 MB.');
  return aiIsiData_({ teks: d.teks, gambar: gambar, mime: d.mime, jenis: d.jenis });
}

/* ======================= v1.4.0: BUAT TEMPLATE WHATSAPP DENGAN AI ======================= */
/** d: { tujuan, nada } → { nama, isi, penyedia, model }. Hasil hanya mengisi editor; disimpan lewat wa.templateSimpan. */
function apiAiTemplateWA_(ctx, d) {
  var tujuan = aiTeks_(d.tujuan, 600), nada = aiTeks_(d.nada, 40) || 'ramah dan sopan';
  if (tujuan.length < 5) throw galat_('VALIDATION', 'Tulis dulu tujuan pesannya, mis. "ucapan selamat ulang tahun dan promo scaling".');
  var klinik = ''; DB.all('Pengaturan').forEach(function (r) { if (r.id === 'nama_klinik') klinik = r.nilai; });
  var prompt = 'Anda copywriter klinik gigi "' + (klinik || 'Mille Dental Care') + '" di Indonesia. Buat SATU template pesan WhatsApp untuk pasien.\n' +
    'Tujuan pesan: ' + tujuan + '\nNada: ' + nada + '.\n' +
    'ATURAN: Bahasa Indonesia yang baik, singkat (maks. 600 karakter), tanpa janji medis berlebihan, tanpa tautan palsu. ' +
    'Pakai variabel persis seperti ini bila perlu: {nama} (nama depan pasien), {nama_klinik}. Jangan mengarang variabel lain. Boleh pakai *tebal* ala WhatsApp dan 1–2 emoji.\n' +
    'Balas HANYA JSON: {"nama":"judul template singkat (maks 40 karakter)","isi":"teks pesan"}';
  var h;
  try { h = aiJalankan_(prompt, { json: true, maxToken: 800 }); }
  catch (e) { var g = galat_('AI_GAGAL', e.message); g.percobaan = e.percobaan; throw g; }
  var x = h.data || {}, isi = aiTeks_(x.isi, 1000);
  if (isi.length < 10) throw galat_('AI_GAGAL', 'AI tidak menghasilkan pesan. Coba ulangi dengan tujuan yang lebih jelas.');
  return { nama: aiTeks_(x.nama, 60) || aiPotong_(tujuan, 40), isi: isi, penyedia: h.penyedia, model: h.model };
}

/* ======================= v1.5.0: TANYA AI (asisten operator) ======================= */
/** d: { pesan, riwayat: [{ r: 'u'|'a', t }] } → { jawab, penyedia, model, ms }.
 *  Pengetahuan aplikasi + ringkasan data hari ini dibangun CC.tanyaPrompt (Logika.gs, sesuai peran).
 *  Batas 30 pertanyaan / 10 menit per akun supaya kuota penyedia tidak habis. */
function apiAiTanya_(ctx, d) {
  var pesan = aiTeks_(d.pesan, 2000);
  if (pesan.length < 2) throw galat_('VALIDATION', 'Tulis pertanyaannya dulu.');
  var riwayat = (Array.isArray(d.riwayat) ? d.riwayat : []).slice(-8).map(function (m) { return { r: m && m.r === 'a' ? 'a' : 'u', t: aiTeks_(m && m.t, 1500) }; });
  var c = CacheService.getScriptCache(), kunciBatas = 'aitanya_' + ctx.u.u, n = +(c.get(kunciBatas) || 0);
  if (n >= 30) throw galat_('BATAS', 'Terlalu banyak pertanyaan dalam 10 menit. Tunggu sebentar lalu coba lagi.');
  c.put(kunciBatas, String(n + 1), 600);
  var h;
  try { h = aiJalankan_(CC.tanyaPrompt(ctx.u, pesan, riwayat), { json: false, maxToken: 1500 }); }
  catch (e) { var g = galat_('AI_GAGAL', e.message); g.percobaan = e.percobaan; throw g; }
  var jawab = String(h.teks || '').trim();
  if (!jawab) throw galat_('AI_GAGAL', 'AI tidak memberi jawaban. Coba ulangi pertanyaannya.');
  return { jawab: aiPotong_(jawab, 8000), penyedia: h.penyedia, model: h.model, ms: h.ms };
}

/* ======================= v1.6.0: ASISTEN AI WHATSAPP (+ v1.7.0 Telegram) ======================= */
/** Prompt dibangun CC.waAiPrompt (Logika.gs) dari data publik klinik + percakapan nomor ini saja.
 *  Hasil = JSON { balas, niat, reservasi } — diterapkan CC.waAiTerapkan (hanya tab WA). Gagal → null. */
function aiBalasWA_(nomor) {
  var h = aiJalankan_(CC.waAiPrompt(nomor), { json: true, maxToken: 700 });
  var d = h.data || {};
  if (!d || typeof d.balas !== 'string' || !d.balas.trim()) throw new Error('Jawaban AI kosong.');
  return { balas: aiPotong_(d.balas.trim(), 1000), niat: aiTeks_(d.niat, 20), reservasi: d.reservasi && typeof d.reservasi === 'object' ? d.reservasi : {} };
}

/** Daftarkan aksi ai.* ke registry CC.A (dipanggil dari daftarAksiIntegrasi_). */
function aiDaftarAksi_() {
  var O = ['owner'];
  CC.A['ai.list'] = { roles: O, fn: apiAiList_ };
  CC.A['ai.katalog'] = { roles: O, fn: apiAiKatalog_ };
  CC.A['ai.model'] = { roles: O, fn: apiAiModel_ };
  CC.A['ai.simpan'] = { roles: O, tulis: true, fn: apiAiSimpan_ };
  CC.A['ai.kunci'] = { roles: O, tulis: true, fn: apiAiKunci_ };
  CC.A['ai.hapus'] = { roles: O, tulis: true, fn: apiAiHapus_ };
  CC.A['ai.uji'] = { roles: O, fn: apiAiUji_ };
  CC.A['ai.isi'] = { roles: AI_PERAN_ISI, fn: apiAiIsi_ };
  CC.A['ai.templateWA'] = { roles: ['owner', 'admin'], fn: apiAiTemplateWA_ };
  CC.A['ai.tanya'] = { roles: ['owner', 'dokter', 'perawat', 'admin', 'bendahara'], fn: apiAiTanya_ };   // v1.5.0, bendahara v1.8.0
}
/** Pemicu berkala (opsional): salin statistik pemakaian dari Properties ke sheet. */
function aiFlushPemakaian_() {
  pasangEnv_();
  kunci_(function () {
    DB.all(AI_TABEL).forEach(function (r) { var u = aiPakai_(r.id);
      DB.update(AI_TABEL, r.id, { pemakaian_hari_ini: u.n, tanggal_pemakaian: u.tgl, total_berhasil: u.ok, total_gagal: u.gagal, rata_ms: u.ms, terakhir_error: u.err || '' }); });
  });
}
