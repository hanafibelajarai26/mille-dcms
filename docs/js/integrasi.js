/* =====================================================================
 * MILLE DCMS — INTEGRASI (v1.3.0)
 * Satu tempat (khusus Owner) untuk menyambungkan:
 *   1. Login Google  (Google Identity Services; cadangan username + sandi tetap ada)
 *   2. WhatsApp      (semi-otomatis wa.me / otomatis Fonnte + pengaturan notifikasi)
 *   3. AI            (Gemini/Groq/OpenRouter/Mistral, failover, pilih model) + bot Telegram
 * Juga: tombol "Masuk dengan Google" di halaman login (LoginGoogle) dan tombol
 * "Isi dengan AI" di formulir Rekam Medis & Pasien (AIIsi). Semua kunci/token
 * disimpan di Script Properties lewat server dan hanya tampil tersamar.
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, $ = M.$, $$ = M.$$, esc = M.esc, ik = M.ik, F = M.F, D = document, CFG = W.CONFIG || {};
  aksiBaca('integrasi.status integrasi.tgInfo ai.list ai.katalog ai.model ai.status auth.googleConfig');

  var GAYA = '.ig-ringkas{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}' +
    '.ig-status{display:flex;gap:12px;align-items:center;padding:14px;border-radius:18px;background:var(--surface);border:1.5px solid transparent;box-shadow:var(--timbul-k);cursor:pointer;text-align:left;color:inherit;font:inherit;width:100%}' +
    '.ig-status:hover{border-color:var(--primary)}.ig-ikon{width:44px;height:44px;border-radius:14px;background:var(--subtle);color:var(--tautan);display:flex;align-items:center;justify-content:center;flex:none}' +
    '.ig-langkah{counter-reset:l;margin:0;padding:0;list-style:none;display:grid;gap:10px}.ig-langkah li{counter-increment:l;display:flex;gap:10px;font-size:13.5px;line-height:1.55}' +
    '.ig-langkah li::before{content:counter(l);flex:none;width:24px;height:24px;border-radius:50%;background:var(--primary);color:var(--on-primary);font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;margin-top:1px}' +
    '.ig-baris{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.ig-baris .in{flex:1;min-width:200px}' +
    '.ig-notif{display:grid;gap:8px}.ig-notif label{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:14px;background:var(--surface);border:1px solid var(--border);cursor:pointer}' +
    '.ig-notif input{width:20px;height:20px;accent-color:var(--primary);flex:none;margin-top:2px}.ig-salin{font-family:"Source Code Pro",monospace;font-size:12.5px;background:var(--subtle);padding:6px 10px;border-radius:10px;word-break:break-all}' +
    '.ai-bar{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:10px 12px;border-radius:16px;background:var(--subtle)}' +
    '.ai-terisi{box-shadow:0 0 0 2px #8B5CF6 !important;transition:box-shadow .3s}.ig-atau{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:12px}.ig-atau::before,.ig-atau::after{content:"";flex:1;height:1px;background:var(--border)}' +
    /* komponen ai-setup memakai warna aplikasi (terang & gelap) */
    '.ais{--card:var(--surface);--subtle:var(--subtle);--ink:var(--text);--ink-2:var(--muted);--line:var(--border);--yellow:var(--primary);--yellow-soft:var(--cincin);--r-card:20px;--sh1:var(--shadow);--ok:var(--bayar);--ok-ink:var(--b-paid-t);--ok-soft:var(--b-paid);--bad-ink:var(--b-over-t);--bad-soft:var(--b-over);--warn-ink:var(--b-pend-t);--warn-soft:var(--b-pend);--blue-ink:var(--b-prog-t);--blue-soft:var(--b-prog);--track:var(--slate-light)}' +
    '.ais .ais-btn,.ais .ais-select,.ais .ais-input{background-color:var(--surface);color:var(--text)}.ais .ais-btn.gelap,.ais .ais-chip.gelap{background:var(--primary);border-color:var(--primary);color:var(--on-primary)}' +
    '.ais .ais-btn.bahaya{background:var(--b-over);color:var(--b-over-t)}.ais-info{background:var(--b-prog);color:var(--b-prog-t)}.ais [hidden]{display:none !important}.ig-langkah a{color:var(--tautan);font-weight:600}';
  function pasangGaya() { if (!$('#ig-css')) { var s = D.createElement('style'); s.id = 'ig-css'; s.textContent = GAYA; D.head.appendChild(s); } }

  function chip(ok, ya, tidak) { return '<span class="badge ' + (ok ? 'hijau' : 'kuning') + '">' + esc(ok ? ya : tidak) + '</span>'; }
  function salin(teks) { try { navigator.clipboard.writeText(teks); UI.toast('Disalin.'); } catch (e) { UI.toast('Salin manual: ' + teks, 'info'); } }
  function tombolSalin(teks) { return '<button type="button" class="btn ghost kecil" data-salin="' + esc(teks) + '">' + ik('copy', 'k') + 'Salin</button>'; }
  function inputRahasia(kunci, ada, samar, ph, jenis) {
    return '<div class="field" data-f="nilai"><div class="ig-baris"><input class="in mono" type="' + (jenis || 'password') + '" data-rahasia="' + kunci + '" autocomplete="off" spellcheck="false" placeholder="' + esc(ada ? samar + ' (isi untuk mengganti)' : ph) + '">' +
      '<button type="button" class="btn kecil" data-simpan-rahasia="' + kunci + '">' + ik('key-round', 'k') + 'Simpan</button>' +
      (ada ? '<button type="button" class="btn ghost kecil" data-hapus-rahasia="' + kunci + '">' + ik('trash-2', 'k') + 'Hapus</button>' : '') + '</div></div>';
  }

  /* =====================================================================
   * HALAMAN INTEGRASI
   * ===================================================================== */
  var TAB = [['ringkas', 'Ringkasan', 'plug'], ['google', 'Login Google', 'log-in'], ['wa', 'WhatsApp', 'message-circle'], ['ai', 'AI', 'sparkles'], ['telegram', 'Telegram', 'bot']];
  var KET_NOTIF = {
    h1: 'Pengingat jadwal kunjungan sebelum hari H.', kontrol: 'Ajakan kontrol rutin (ortho tiap 4 minggu, scaling tiap 6 bulan).',
    pelunasan: 'Pengingat halus untuk pasien yang sudah DP tetapi belum melunasi (maks. sekali sebulan).',
    jadwal_baru: 'Konfirmasi langsung saat Admin membuat jadwal baru (khusus mode otomatis).', bayar: 'Ucapan terima kasih + nomor kwitansi setelah pembayaran (khusus mode otomatis).'
  };

  Router.daftar('integrasi', {
    judul: 'Integrasi',
    muat: function () { return [['integrasi.status', {}]]; },
    render: function (ctx) {
      pasangGaya();
      var h = W.HST.integrasi = W.HST.integrasi || { tab: 'ringkas' };
      return Q('integrasi.status', {}, { ttl: 0 }).then(function (d) {
        if (ctx.basi()) return;
        var head = '<div class="hal-head"><div><div class="h1">Integrasi</div><div class="sub">Sambungkan Login Google, WhatsApp, AI, dan bot Telegram dari satu tempat. Kunci & token disimpan aman di server (Script Properties) dan hanya tampil tersamar.</div></div></div>';
        var tabs = '<div class="tabs" style="margin-bottom:14px">' + TAB.map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (h.tab === t[0] ? 'aktif' : '') + '">' + esc(t[1]) + '</button>'; }).join('') + '</div>';
        var demo = d.demo ? '<div class="banner biru" style="margin-bottom:12px">' + ik('info') + '<span>Mode Demo: kunci hanya disimpan di peramban ini dan tes koneksi disimulasikan. Sambungan sungguhan aktif setelah backend Apps Script dipasang.</span></div>' : '';
        var isi = { ringkas: tabRingkas, google: tabGoogle, wa: tabWA, ai: tabAI, telegram: tabTelegram }[h.tab] || tabRingkas;
        ctx.el.innerHTML = head + tabs + demo + '<div id="igIsi"></div>';
        isi($('#igIsi', ctx.el), d, ctx, h);
        ctx.on('click', '[data-tab]', function (e, b) { h.tab = b.getAttribute('data-tab'); Router.tampilkan(true); });
        ctx.on('click', '[data-ke]', function (e, b) { h.tab = b.getAttribute('data-ke'); Router.tampilkan(true); });
        ctx.on('click', '[data-salin]', function (e, b) { salin(b.getAttribute('data-salin')); });
        ctx.on('click', '[data-simpan-rahasia]', function (e, b) {
          var k = b.getAttribute('data-simpan-rahasia'), inp = $('[data-rahasia="' + k + '"]', ctx.el), v = inp.value.trim();
          if (!v) { UI.toast('Tempel nilainya dulu.', 'galat'); inp.focus(); return; }
          UI.kirim(b, inp.closest('.kartu'), function () { return T('integrasi.simpanRahasia', { kunci: k, nilai: v }); }).then(function (r) { inp.value = ''; UI.toast(r.pesan); Router.muatUlang(); }).catch(function () { });
        });
        ctx.on('click', '[data-hapus-rahasia]', function (e, b) {
          var k = b.getAttribute('data-hapus-rahasia');
          UI.konfirmasi({ judul: 'Hapus dari server?', pesan: 'Sambungan yang memakai nilai ini akan berhenti sampai diisi lagi.', ok: 'Hapus', bahaya: true }).then(function (y) {
            if (y) T('integrasi.simpanRahasia', { kunci: k, nilai: '__HAPUS__' }).then(function (r) { UI.toast(r.pesan); Router.muatUlang(); }).catch(UI.galat);
          });
        });
      });
    }
  });

  function tabRingkas(el, d) {
    var g = d.google, w = d.wa, t = d.telegram;
    var kartu = function (tab, ikon, judul, ok, ket) { return '<button class="ig-status" data-ke="' + tab + '"><span class="ig-ikon">' + ik(ikon) + '</span><span class="grow" style="min-width:0"><b>' + esc(judul) + '</b><span class="muted kecil" style="display:block">' + esc(ket) + '</span></span>' + chip(ok, 'Aktif', 'Belum') + '</button>'; };
    el.innerHTML = '<div class="tumpuk"><div class="ig-ringkas">' +
      kartu('google', 'log-in', 'Login Google', !!g.client_id && g.terdaftar > 0, g.client_id ? g.terdaftar + ' akun punya email Google' : 'Client ID belum diisi') +
      kartu('wa', 'message-circle', 'WhatsApp', w.mode === 'semi' || w.token_ada, w.mode === 'otomatis' ? 'Otomatis (Fonnte)' + (w.token_ada ? '' : ' · token belum ada') : 'Semi-otomatis (wa.me)') +
      kartu('ai', 'sparkles', 'AI', d.ai.aktif > 0, d.ai.aktif ? d.ai.aktif + ' penyedia siap' : 'Kunci API belum diisi') +
      kartu('telegram', 'bot', 'Bot Telegram', t.token_ada && t.webhook && t.chat.length > 0, t.bot ? '@' + t.bot + ' · ' + t.chat.length + ' chat' : 'Belum disambungkan') +
      '</div><section class="kartu tumpuk s"><b>Urutan yang disarankan</b><ol class="ig-langkah">' +
      '<li><span><b>WhatsApp</b> — mulai dengan mode semi-otomatis (tanpa biaya). Pindah ke otomatis setelah punya token Fonnte.</span></li>' +
      '<li><span><b>AI</b> — isi minimal satu kunci API (Gemini gratis cukup). Tombol <b>✨ Isi dengan AI</b> muncul di formulir Rekam Medis & Pasien.</span></li>' +
      '<li><span><b>Telegram</b> — buat bot di @BotFather, sambungkan, lalu daftarkan chat ID tiap anggota tim.</span></li>' +
      '<li><span><b>Login Google</b> — buat OAuth Client ID, lalu isi email Google tiap akun. Username + sandi tetap bisa dipakai.</span></li></ol>' +
      '<div class="muted kecil">Langkah lengkap untuk orang awam ada di Panduan Pasang Mille DCMS, bagian Integrasi.</div></section></div>';
  }

  /* ---------- 1. Login Google ---------- */
  function tabGoogle(el, d) {
    var g = d.google, asal = location.origin;
    el.innerHTML = '<div class="tumpuk">' +
      '<section class="kartu tumpuk"><div class="kartu-head"><h2>' + ik('log-in') + ' Login Google</h2>' + chip(!!g.client_id, 'Aktif', 'Belum aktif') + '</div>' +
      '<ol class="ig-langkah"><li><span>Buka <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">Google Cloud → Google Auth Platform → Clients</a> dengan akun Google klinik, lalu <b>Create client</b> → jenis <b>Web application</b>.</span></li>' +
      '<li><span>Di <b>Authorized JavaScript origins</b> tambahkan alamat aplikasi ini:<div class="ig-baris" style="margin-top:6px"><span class="ig-salin">' + esc(asal) + '</span>' + tombolSalin(asal) + '</div></span></li>' +
      '<li><span>Salin <b>Client ID</b> (berakhiran <span class="mono">.apps.googleusercontent.com</span>), tempel di bawah, tekan Simpan.</span></li>' +
      '<li><span>Isi email Google tiap anggota tim di tabel. Hanya email yang terdaftar & akunnya aktif yang bisa masuk.</span></li></ol>' +
      inputRahasia('GOOGLE_CLIENT_ID', !!g.client_id, g.client_id, 'Tempel Client ID Google', 'text') +
      '<div class="banner biru">' + ik('shield-check') + '<span>Login dengan <b>username + sandi tetap berfungsi</b> sebagai cadangan. Client ID bukan rahasia, tetapi tetap disimpan di Script Properties.</span></div></section>' +
      '<section class="kartu rapat"><div class="kartu-head" style="padding:16px 16px 0"><h2>Email Google tiap akun</h2><span class="muted kecil">' + g.terdaftar + ' akun terdaftar</span></div>' +
      '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>Akun</th><th>Peran</th><th style="min-width:260px">Email Google</th><th></th></tr></thead><tbody>' +
      g.akun.map(function (a) {
        return '<tr' + (a.aktif ? '' : ' style="opacity:.55"') + '><td><b>' + esc(a.nama) + '</b><div class="muted kecil mono">' + esc(a.username) + (a.aktif ? '' : ' · nonaktif') + '</div></td><td>' + esc(a.label_peran) + '</td>' +
          '<td><div class="field" data-f="email"><input class="in" type="email" data-email="' + esc(a.id) + '" value="' + esc(a.email) + '" placeholder="nama@gmail.com" autocomplete="off"></div></td>' +
          '<td><button class="btn ghost kecil" data-simpan-email="' + esc(a.id) + '">' + ik('check', 'k') + 'Simpan</button></td></tr>';
      }).join('') + '</tbody></table></div></section></div>';
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-simpan-email]'); if (!b) return;
      var id = b.getAttribute('data-simpan-email'), inp = $('[data-email="' + id + '"]', el);
      UI.kirim(b, inp.closest('tr'), function () { return T('integrasi.akunEmail', { id: id, email: inp.value.trim() }); }).then(function (r) { UI.toast(r.email ? 'Email Google tersimpan.' : 'Email Google dihapus dari akun.'); }).catch(function () { });
    });
  }

  /* ---------- 2. WhatsApp ---------- */
  function tabWA(el, d, ctx) {
    var w = d.wa, n = w.notif, oto = w.mode === 'otomatis';
    var pilihan = function (nama, dari, sampai, nilai, fmt) { var o = ''; for (var i = dari; i <= sampai; i++) o += '<option value="' + i + '"' + (i === nilai ? ' selected' : '') + '>' + fmt(i) + '</option>'; return '<select class="in" name="' + nama + '">' + o + '</select>'; };
    el.innerHTML = '<div class="tumpuk">' +
      '<section class="kartu tumpuk"><div class="kartu-head"><h2>' + ik('message-circle') + ' Cara kirim WhatsApp</h2>' + chip(!oto || w.token_ada, oto ? 'Otomatis' : 'Semi-otomatis', 'Otomatis · token belum ada') + '</div>' +
      '<div class="seg" id="igMode"><button data-mode="semi" class="' + (oto ? '' : 'aktif') + '">Semi-otomatis (wa.me)</button><button data-mode="otomatis" class="' + (oto ? 'aktif' : '') + '">Otomatis (Fonnte)</button></div>' +
      '<div class="muted kecil">' + (oto ? 'Pesan dikirim sendiri oleh server lewat Fonnte, bertahap tiap 5 menit (jeda 4–8 detik antarpesan). Pastikan pemicu sudah dipasang (fungsi pasangPemicu).' : 'Admin menekan tombol di menu WhatsApp → aplikasi WhatsApp terbuka dengan pesan siap kirim. Gratis, tanpa token.') + '</div></section>' +
      '<section class="kartu tumpuk"><div class="kartu-head"><h2>' + ik('key-round') + ' Token Fonnte</h2>' + chip(w.token_ada, 'Tersimpan', 'Belum ada') + '</div>' +
      '<ol class="ig-langkah"><li><span>Daftar di <a href="https://md.fonnte.com" target="_blank" rel="noopener">md.fonnte.com</a>, menu <b>Device</b> → <b>Add device</b> (nomor WhatsApp klinik).</span></li>' +
      '<li><span>Tekan <b>Connect</b> lalu scan QR dari WhatsApp di HP klinik (Perangkat tertaut).</span></li><li><span>Tekan <b>Token</b> pada perangkat itu, salin, tempel di bawah, Simpan.</span></li></ol>' +
      inputRahasia('FONNTE_TOKEN', w.token_ada, w.token_samar, 'Tempel token perangkat Fonnte') +
      (w.token_ada ? '<div class="ig-baris"><input class="in" id="igNoTes" inputmode="tel" placeholder="No. WA untuk pesan tes (opsional), mis. 0812…"><button class="btn ghost kecil" id="igUjiWA">' + ik('send', 'k') + 'Uji koneksi</button></div><div id="igHasilWA" class="muted kecil"></div>' : '') + '</section>' +
      kartuWaAi(w.ai, d) +                                                            // v1.6.0
      '<form class="kartu tumpuk" id="igNotif" onsubmit="return false"><div class="kartu-head"><h2>' + ik('bell') + ' Notifikasi yang dikirim</h2></div><div class="ig-notif">' +
      Object.keys(KET_NOTIF).map(function (k) { var lbl = (w.template.filter(function (t) { return t.jenis === k; })[0] || {}).label || k; return '<label><input type="checkbox" name="a_' + k + '"' + (n.aktif[k] ? ' checked' : '') + '><span><b>' + esc(lbl) + '</b><span class="muted kecil" style="display:block">' + esc(KET_NOTIF[k]) + '</span></span></label>'; }).join('') + '</div>' +
      '<div class="form-grid dua"><div class="field" data-f="hari_jadwal"><label>Pengingat jadwal dikirim</label>' + pilihan('hari_jadwal', 1, 3, n.hari_jadwal, function (i) { return i === 1 ? 'H-1 (sehari sebelum)' : 'H-' + i + ' (' + i + ' hari sebelum)'; }) + '<div class="bantu">Sesuaikan kata "besok" di template bila memilih H-2/H-3.</div></div>' +
      '<div class="field" data-f="hari_pelunasan"><label>Pengingat pelunasan dikirim</label><select class="in" name="hari_pelunasan">' + [7, 14, 21, 30, 60, 90].concat(n.hari_pelunasan).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort(function (a, b) { return a - b; }).map(function (v) { return '<option value="' + v + '"' + (v === n.hari_pelunasan ? ' selected' : '') + '>' + v + ' hari setelah pembayaran terakhir</option>'; }).join('') + '</select>' + '</div></div>' +
      '<label class="cek"><input type="checkbox" name="kirim_harian"' + (n.kirim_harian ? ' checked' : '') + '> Kirim pengingat otomatis setiap hari tanpa ditekan (mode otomatis)</label>' +
      '<div class="field" data-f="jam_kirim" style="max-width:320px"><label>Mulai kirim pukul</label>' + pilihan('jam_kirim', 6, 20, n.jam_kirim, function (i) { return (i < 10 ? '0' : '') + i + '.00 WIB'; }) + '</div>' +
      '<div class="baris" style="justify-content:flex-end"><button class="btn" id="igSimpanNotif">' + ik('check') + 'Simpan pengaturan notifikasi</button></div></form>' +
      '<section class="kartu tumpuk"><div class="kartu-head"><h2>' + ik('file-text') + ' Template pesan</h2><a class="btn ghost kecil" href="#/wa">' + ik('external-link', 'k') + 'Buka antrean & riwayat</a></div>' +
      '<div class="banner biru">' + ik('info') + '<span>Variabel: ' + w.variabel.map(function (v) { return '<span class="mono">' + esc(v) + '</span>'; }).join(' ') + '</span></div>' +
      w.template.map(function (t) { return '<div class="field"><label>' + esc(t.label) + '</label><textarea class="in" rows="3" data-tpl="' + esc(t.id) + '" data-belum="' + (t.belum ? 1 : '') + '">' + esc(t.isi) + '</textarea><div class="baris" style="justify-content:flex-end;margin-top:6px"><button class="btn ghost kecil" data-simpan-tpl="' + esc(t.id) + '">' + ik('check', 'k') + 'Simpan template</button></div></div>'; }).join('') + '</section></div>';
    /* v1.6.0: webhook WA masuk + asisten AI */
    ctx.on('click', '#igWaWebhook', function (e, b) {
      var lanjut = w.ai.webhook_rahasia ? UI.konfirmasi({ judul: 'Buat alamat webhook baru?', pesan: 'Alamat lama langsung tidak berlaku. Tempel alamat baru di dashboard Fonnte setelah ini.', ok: 'Buat baru' }) : Promise.resolve(true);
      lanjut.then(function (y) { if (y) UI.kirim(b, null, function () { return T('integrasi.waAi', { webhookBaru: true }); }).then(function () { UI.toast('Alamat webhook dibuat. Salin lalu tempel di dashboard Fonnte.'); Router.muatUlang(); }).catch(function () { }); });
    });
    ctx.on('change', '[name="wa_mode"]', function (e, b) { tandaiMode($('#igWaAi', el), b); });
    ctx.on('change', '[name="ai_gaya"]', function (e, b) { tandaiMode($('#igGaya', el), b); });
    ctx.on('input', '#igIns', function (e, i) { var n = $('#igInsJml', el); if (n) n.textContent = i.value.length; });
    ctx.on('click', '#igGayaSimpan', function (e, b) {
      var f = $('#igGaya', el), g = f.querySelector('[name="ai_gaya"]:checked');
      UI.kirim(b, f, function () { return T('integrasi.gaya', { gaya: g ? g.value : 'sopan', instruksi: f.querySelector('[name="ai_instruksi"]').value }); }).then(function (r) { UI.toast('Gaya bahasa AI: ' + r.label + '.'); Router.muatUlang(); }).catch(function () { });
    });
    ctx.on('click', '#igWaAiSimpan', function (e, b) {
      var f = $('#igWaAi', el), hari = [];
      for (var i = 0; i < 7; i++) { var c = f.querySelector('[name="hari_' + i + '"]'); if (c && c.checked) hari.push(i); }
      UI.kirim(b, f, function () { var md = f.querySelector('[name="wa_mode"]:checked'); return T('integrasi.waAi', { mode: md ? md.value : 'notifikasi', hari: hari }); }).then(function (r) {
        UI.toast({ notifikasi: 'Asisten AI WhatsApp dimatikan. Semua pesan diteruskan ke staf.', ai: 'Asisten AI WhatsApp membalas setiap saat.', campuran: 'Asisten AI WhatsApp aktif di luar jam shift.' }[r.mode] || 'Tersimpan.'); Router.muatUlang();
      }).catch(function () { });
    });
    ctx.on('click', '[data-mode]', function (e, b) {
      var m = b.getAttribute('data-mode'); if (m === w.mode) return;
      T('integrasi.waNotif', { mode: m }).then(function (r) { UI.toast(r.peringatan || ('Mode WhatsApp: ' + (m === 'otomatis' ? 'otomatis' : 'semi-otomatis') + '.'), r.peringatan ? 'info' : 'ok'); Router.muatUlang(); }).catch(UI.galat);
    });
    ctx.on('click', '#igUjiWA', function (e, b) {
      var no = $('#igNoTes', el).value.trim(), out = $('#igHasilWA', el);
      UI.kirim(b, null, function () { return T('integrasi.ujiWA', { kirim_ke: no }); }).then(function (r) {
        out.innerHTML = '<div class="banner ' + (r.status === 'connect' ? 'hijau' : 'kuning') + '">' + ik(r.status === 'connect' ? 'circle-check' : 'triangle-alert') + '<span>' + esc(r.pesan) + (r.kuota ? ' Kuota: ' + esc(r.kuota) + '.' : '') + (r.aktif_sampai ? ' Aktif s.d. ' + esc(r.aktif_sampai) + '.' : '') + '</span></div>';
      }).catch(function (er) { out.innerHTML = '<div class="banner merah">' + ik('circle-alert') + '<span>' + esc(er.message) + '</span></div>'; });
    });
    ctx.on('click', '#igSimpanNotif', function (e, b) {
      var f = M.ambilForm($('#igNotif', el)), aktif = {};
      Object.keys(KET_NOTIF).forEach(function (k) { aktif[k] = !!f['a_' + k]; });
      var notif = { aktif: aktif, hari_jadwal: +f.hari_jadwal, hari_pelunasan: +f.hari_pelunasan, kirim_harian: !!f.kirim_harian, jam_kirim: +f.jam_kirim };
      UI.kirim(b, $('#igNotif', el), function () { return T('integrasi.waNotif', { notif: notif }); }).then(function (r) { UI.toast(r.peringatan || 'Pengaturan notifikasi disimpan.', r.peringatan ? 'info' : 'ok'); Router.muatUlang(); }).catch(function () { });
    });
    ctx.on('click', '[data-simpan-tpl]', function (e, b) {
      var id = b.getAttribute('data-simpan-tpl'), t = $('[data-tpl="' + id + '"]', el);
      UI.kirim(b, null, function () { return (t.getAttribute('data-belum') ? T('integrasi.waNotif', {}) : Promise.resolve()).then(function () { return T('wa.template', { id: id, isi: t.value }); }); })
        .then(function () { t.removeAttribute('data-belum'); UI.toast('Template tersimpan.'); }).catch(function () { });
    });
  }

  /* v1.6.0: kartu "Pesan masuk & Asisten AI" di tab WhatsApp */
  /* v1.7.0: pilihan mode (WA & Telegram) */
  function pilihMode(nama, opsi, nilai) {
    return '<div class="ig-mode" role="radiogroup">' + opsi.map(function (o) {
      return '<label class="ig-mode-op' + (o[0] === nilai ? ' on' : '') + '"><input type="radio" name="' + nama + '" value="' + o[0] + '"' + (o[0] === nilai ? ' checked' : '') + '><span><b>' + esc(o[1]) + '</b><span class="muted kecil">' + o[2] + '</span></span></label>';
    }).join('') + '</div>';
  }
  function tandaiMode(form, b) { Array.prototype.forEach.call(form.querySelectorAll('.ig-mode-op'), function (x) { x.classList.toggle('on', x.contains(b)); }); }
  var WA_MODE_OP = [
    ['notifikasi', 'Notifikasi saja (AI mati)', 'Semua pesan masuk ke Inbox WA dan diteruskan ke staf. Tidak ada balasan otomatis.'],
    ['ai', 'Chat dengan AI (selalu)', 'AI membalas setiap saat, termasuk di jam shift. Staf tetap bisa menekan <b>Ambil alih</b>.'],
    ['campuran', 'Campuran (disarankan)', 'Di jam Shift 1 / Shift 2 pesan diteruskan ke staf; di luar jam itu AI yang membalas.']];
  var GAYA_OP = [                                                                   // v1.8.0
    ['sopan', 'Sopan (bawaan)', 'Ramah dan sopan. Contoh: "Halo Kak, klinik buka Senin–Sabtu pukul 09.00–21.00."'],
    ['hangat', 'Santai & hangat', 'Seperti ngobrol dengan teman, boleh emoji. Contoh: "Halo Kak! Kita buka Senin–Sabtu jam 9 pagi sampai 9 malam ya 😊"'],
    ['formal', 'Formal', 'Bahasa baku tanpa emoji. Contoh: "Selamat siang, Bapak/Ibu. Klinik kami buka Senin–Sabtu pukul 09.00–21.00."']];
  var TG_MODE_OP = [
    ['perintah', 'Perintah saja (bawaan)', 'Bot hanya untuk tim klinik yang terdaftar (isi rekam medis / pasien baru). Chat lain hanya dibalas Chat ID-nya.'],
    ['ai', 'Chat dengan AI', 'Pasien bisa chat dengan bot; AI dari tab AI yang membalas setiap saat, termasuk di jam shift.'],
    ['campuran', 'Campuran', 'Di jam Shift 1 / Shift 2 chat pasien diteruskan ke staf; di luar jam itu AI yang membalas.']];

  function kartuWaAi(a, d) {
    a = a || {}; var url = a.webhook_rahasia && CFG.GAS_API_URL ? String(CFG.GAS_API_URL).trim() + '?wa=' + a.webhook_rahasia : '';
    var sh = a.shift || {}, NH = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    var mode = a.mode || (a.aktif ? 'campuran' : 'notifikasi'), siap = a.aktif && !!a.webhook_rahasia && a.siap;
    return '<form class="kartu tumpuk" id="igWaAi" onsubmit="return false"><div class="kartu-head"><h2>' + ik('bot') + ' Pesan masuk & Asisten AI</h2>' + chip(siap, 'Aktif', a.aktif ? 'Belum lengkap' : 'Nonaktif') + '</div>' +
      '<div class="muted kecil">Pesan pasien ke nomor WhatsApp klinik masuk ke menu <a href="#/inbox"><b>Inbox WA</b></a>. Pilih di bawah kapan asisten AI membalas. Asisten AI menjawab pertanyaan umum (jam buka, alamat, biaya) dan mencatat reservasi sebagai <b>Menunggu konfirmasi staf</b>. AI tidak bisa mengubah rekam medis, tagihan, jadwal, atau data pasien.</div>' +
      (!d.ai.aktif ? '<div class="banner kuning">' + ik('triangle-alert') + '<span>Belum ada penyedia AI aktif. Aktifkan di tab <a href="#" data-ke="ai">AI</a>. Tanpa AI, pasien hanya menerima balasan "akan dibalas staf".</span></div>' : '') +
      (!a.token_ada && !d.demo ? '<div class="banner kuning">' + ik('triangle-alert') + '<span>Simpan token Fonnte di atas dulu supaya balasan bisa dikirim.</span></div>' : '') +
      '<div class="lbl">1. Alamat webhook</div>' +
      (a.webhook_rahasia ? (url ? '<div class="ig-baris"><input class="in mono" readonly value="' + esc(url) + '" aria-label="Alamat webhook"><button type="button" class="btn ghost kecil" data-salin="' + esc(url) + '">' + ik('copy', 'k') + 'Salin</button></div>'
          : '<div class="banner kuning">' + ik('info') + '<span>' + (d.demo ? 'Mode Demo: alamat webhook baru bisa dipakai setelah backend Apps Script dipasang dan GAS_API_URL diisi di config.js.' : 'Isi GAS_API_URL di config.js agar alamat lengkap tampil di sini.') + '</span></div>')
        : '<div class="muted kecil">Belum dibuat.</div>') +
      '<div class="baris"><button type="button" class="btn ' + (a.webhook_rahasia ? 'ghost ' : '') + 'kecil" id="igWaWebhook">' + ik('link-2', 'k') + (a.webhook_rahasia ? 'Buat alamat baru' : 'Buat alamat webhook') + '</button></div>' +
      '<ol class="ig-langkah"><li><span>Buka <a href="https://md.fonnte.com" target="_blank" rel="noopener">md.fonnte.com</a> → menu <b>Device</b> → tombol <b>Edit</b> pada perangkat klinik.</span></li>' +
      '<li><span>Tempel alamat di atas ke kolom <b>Webhook</b>, lalu <b>Save</b>. Bila ada pilihan <b>Autoread</b>, nyalakan.</span></li>' +
      '<li><span>Kirim pesan tes dari HP lain ke nomor klinik, lalu cek menu <b>Inbox WA</b>. Catatan: fitur autoreply bawaan Fonnte tidak berjalan selama webhook dipakai.</span></li></ol>' +
      '<div class="lbl">2. Mode balasan WhatsApp</div>' + pilihMode('wa_mode', WA_MODE_OP, mode) +
      '<div class="field"><label>Hari kerja staf (jam shift berlaku di hari ini)</label><div class="baris wrap">' + NH.map(function (n, i) { return '<label class="chip" style="cursor:pointer"><input type="checkbox" name="hari_' + i + '"' + ((a.hari || []).indexOf(i) >= 0 ? ' checked' : '') + '> ' + n + '</label>'; }).join('') + '</div>' +
      '<div class="bantu">Jam shift: Shift 1 ' + esc(sh.shift_1 || '-') + ', Shift 2 ' + esc(sh.shift_2 || '-') + ' (ubah di Profil Klinik). Pada mode Campuran, di hari yang tidak dicentang AI membalas sepanjang hari.</div></div>' +
      '<div class="banner biru">' + ik('clock') + '<span>Sekarang ' + esc((sh.hari || '') + ' ' + (sh.jam || '')) + ' WIB: ' + (mode === 'notifikasi' ? (sh.dalam ? '<b>' + esc(sh.shift) + '</b>' : '<b>di luar jam shift</b>') + ', AI mati: pesan diteruskan ke staf.' : mode === 'ai' ? (sh.dalam ? esc(sh.shift) : 'di luar jam shift') + ', <b>AI membalas</b> (mode selalu).' : sh.dalam ? '<b>' + esc(sh.shift) + '</b>, pesan diteruskan ke staf.' : '<b>di luar jam shift</b>, AI membalas.') + '</span></div>' +
      '<div class="baris" style="justify-content:flex-end"><a class="btn ghost kecil" href="#/inbox">' + ik('smartphone', 'k') + 'Buka Inbox WA</a><button class="btn" id="igWaAiSimpan">' + ik('check') + 'Simpan</button></div></form>' +
      // v1.8.0: gaya bahasa & instruksi tambahan (dipakai WA dan Telegram)
      '<form class="kartu tumpuk" id="igGaya" onsubmit="return false"><div class="kartu-head"><h2>' + ik('sparkles') + ' Gaya bahasa & instruksi AI</h2><span class="muted kecil">Berlaku untuk WhatsApp & Telegram</span></div>' +
      '<div class="muted kecil">Mengatur cara AI menyapa pasien di WhatsApp dan bot Telegram. Instruksi tambahan juga dipakai Tanya AI (di aplikasi dan di Telegram tim). Aturan keamanan tetap berlaku di semua gaya: AI tidak mengarang harga atau jadwal, tidak membuka data pasien, dan mengarahkan keadaan darurat ke IGD.</div>' +
      '<div class="lbl">Gaya bahasa</div>' + pilihMode('ai_gaya', GAYA_OP, a.gaya || 'sopan') +
      '<div class="field"><label for="igIns">Konteks / instruksi tambahan untuk AI</label><textarea class="in ig-instruksi" id="igIns" name="ai_instruksi" maxlength="1000" placeholder="mis. Parkir motor gratis di depan klinik. Promo scaling Rp 150.000 sampai 31 Desember. Akhiri jawaban dengan menawarkan reservasi.">' + esc(a.instruksi || '') + '</textarea>' +
      '<div class="bantu"><span id="igInsJml">' + String(a.instruksi || '').length + '</span>/1000 karakter. Tulis fakta atau kebiasaan klinik yang perlu diketahui AI.</div></div>' +
      '<div class="baris" style="justify-content:flex-end"><button type="button" class="btn" id="igGayaSimpan">' + ik('check') + 'Simpan gaya bahasa</button></div></form>';
  }

  /* ---------- 3a. AI ---------- */
  function tabAI(el, d) {
    el.innerHTML = '<div class="tumpuk"><section class="kartu tumpuk"><div class="kartu-head"><h2>' + ik('sparkles') + ' AI pembantu pengisian data</h2>' + chip(d.ai.aktif > 0, d.ai.aktif + ' penyedia siap', 'Belum aktif') + '</div>' +
      '<ol class="ig-langkah"><li><span>Ambil kunci API gratis, misalnya Google Gemini di <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> → <b>Create API key</b>.</span></li>' +
      '<li><span>Tempel kunci di kartu penyedia di bawah → <b>Simpan</b>. Daftar model termuat otomatis; pilih model lalu aplikasi langsung mengujinya.</span></li>' +
      '<li><span>Atur urutan dengan ↑↓. Bila penyedia teratas gagal/kuota habis, AI pindah ke penyedia berikutnya.</span></li></ol>' +
      '<div class="banner biru">' + ik('info') + '<span>Setelah aktif: tombol <b>✨ Isi dengan AI</b> muncul di formulir Rekam Medis dan Pasien, dan bot Telegram bisa dipakai. <b>Hasil AI hanya saran</b> dan tidak tersimpan sebelum Anda menekan Simpan. Paket gratis penyedia bisa memakai data untuk pelatihan; pertimbangkan paket berbayar untuk data pasien.</span></div></section>' +
      '<div id="igAi"></div></div>';
    var api = function (aksi, data) {
      return API.panggil(aksi, data || {}, { diam: aksi === 'ai.model' }).then(function (r) { return { success: true, data: r, message: r && r.pesan }; }, function (er) { return { success: false, message: er.message }; });
    };
    AiSetup.pasang($('#igAi', el), {
      api: api,
      toast: function (p, j) { UI.toast(p, j === 'bad' ? 'galat' : j === 'warn' ? 'info' : 'ok'); },
      konfirmasi: function (html, op) { return UI.konfirmasi({ judul: 'Konfirmasi', pesan: html, ok: (op && op.ok) || 'Ya', bahaya: op && op.bahaya }); },
      ikon: function (n) { return ik({ naik: 'chevron-up', turun: 'chevron-down', uji: 'refresh-cw', ubah: 'pencil', hapus: 'trash-2', tambah: 'plus', muat: 'rotate-ccw', tautan: 'external-link', info: 'info' }[n] || 'info', 'k'); },
      saatBerubah: function () { AIIsi.reset(); }
    });
  }

  /* ---------- 3b. Telegram ---------- */
  function tabTelegram(el, d, ctx) {
    var t = d.telegram, siapUrl = !!CFG.GAS_API_URL && !d.demo;
    el.innerHTML = '<div class="tumpuk">' + (d.ai.aktif ? '' : '<div class="banner kuning">' + ik('triangle-alert') + '<span>Bot Telegram memakai AI untuk membaca catatan. Aktifkan dulu minimal satu penyedia di tab <a href="#" data-ke="ai">AI</a>.</span></div>') +
      '<section class="kartu tumpuk"><div class="kartu-head"><h2>' + ik('bot') + ' Bot Telegram</h2>' + chip(t.token_ada && t.webhook, t.bot ? '@' + t.bot + ' tersambung' : 'Tersambung', t.token_ada ? 'Token ada · belum disambungkan' : 'Belum ada token') + '</div>' +
      '<ol class="ig-langkah"><li><span>Di Telegram, buka <a href="https://t.me/BotFather" target="_blank" rel="noopener">@BotFather</a> → ketik <span class="mono">/newbot</span> → beri nama, lalu username berakhiran <span class="mono">bot</span>.</span></li>' +
      '<li><span>BotFather mengirim <b>token</b> (mis. <span class="mono">123456789:AA…</span>). Tempel di bawah → Simpan.</span></li>' +
      '<li><span>Tekan <b>Sambungkan bot</b>. Aplikasi memasang webhook ke server Apps Script dengan kode rahasia acak.</span></li>' +
      '<li><span>Tiap anggota tim membuka bot dan mengetik <span class="mono">/chatid</span>. Bot membalas <b>Chat ID</b>; daftarkan di tabel bawah.</span></li></ol>' +
      inputRahasia('TELEGRAM_BOT_TOKEN', t.token_ada, t.token_samar, 'Tempel token bot dari BotFather') +
      (t.token_ada ? '<div class="ig-baris"><button class="btn kecil" id="igTgPasang"' + (siapUrl ? '' : ' disabled') + '>' + ik('link-2', 'k') + (t.webhook ? 'Sambungkan ulang' : 'Sambungkan bot') + '</button><button class="btn ghost kecil" id="igTgInfo">' + ik('refresh-cw', 'k') + 'Cek status</button>' +
        (t.bot ? '<a class="btn ghost kecil" href="https://t.me/' + esc(t.bot) + '" target="_blank" rel="noopener">' + ik('external-link', 'k') + 'Buka @' + esc(t.bot) + '</a>' : '') + '</div>' +
        (siapUrl ? '' : '<div class="muted kecil">Sambungkan bot butuh backend asli (GAS_API_URL di config.js).</div>') + '<div id="igTgHasil"></div>' : '') + '</section>' +
      '<form class="kartu tumpuk" id="igTgMode" onsubmit="return false"><div class="kartu-head"><h2>' + ik('message-circle') + ' Mode bot untuk pasien</h2>' + chip(t.mode && t.mode !== 'perintah', t.mode === 'ai' ? 'Chat AI' : 'Campuran', 'Perintah saja') + '</div>' +
      '<div class="muted kecil">Bot hanya kurir: yang menjawab tetap AI dari tab <a href="#" data-ke="ai">AI</a>. Chat pasien tercatat di menu <a href="#/inbox"><b>Inbox WA</b></a> (label Telegram) dan staf bisa menekan <b>Ambil alih</b> lalu membalas dari aplikasi. AI hanya menjawab pertanyaan umum dan mencatat reservasi <b>Menunggu konfirmasi staf</b>; tidak bisa mengubah rekam medis, tagihan, jadwal, atau data pasien. Chat tim yang terdaftar di bawah tetap memakai alur isi data (simpan setelah ✅).</div>' +
      pilihMode('tg_mode', TG_MODE_OP, t.mode || 'perintah') +
      ((t.shift || {}).shift_1 ? '<div class="bantu">Jam shift: Shift 1 ' + esc(t.shift.shift_1) + ', Shift 2 ' + esc(t.shift.shift_2 || '-') + '; hari kerja mengikuti pengaturan di tab WhatsApp.</div>' : '') +
      '<div class="baris" style="justify-content:flex-end">' + (t.mode && t.mode !== 'perintah' ? '<a class="btn ghost kecil" href="#/inbox">' + ik('smartphone', 'k') + 'Buka Inbox</a>' : '') + '<button class="btn" id="igTgModeSimpan">' + ik('check') + 'Simpan mode</button></div></form>' +
      '<section class="kartu tumpuk"><div class="kartu-head"><h2>' + ik('users') + ' Chat yang boleh mengisi data</h2><span class="muted kecil">' + (t.mode && t.mode !== 'perintah' ? 'Chat lain dilayani sebagai pasien' : 'Chat lain hanya dibalas Chat ID-nya') + '</span></div>' +
      (t.chat.length ? '<div class="list-sederhana">' + t.chat.map(function (c) {
        return '<div>' + M.avatar('', c.nama, 'k') + '<div class="grow" style="min-width:0"><b>' + esc(c.nama) + '</b><div class="muted kecil"><span class="mono">' + esc(c.chat_id) + '</span> · ' + esc(c.peran) + (c.aktif ? '' : ' · akun nonaktif') + '</div></div>' +
          '<button class="btn ghost kecil" data-tg-uji="' + esc(c.chat_id) + '">' + ik('send', 'k') + 'Tes</button><button class="btn ghost kecil" data-tg-hapus="' + esc(c.chat_id) + '" aria-label="Hapus">' + ik('trash-2', 'k') + '</button></div>';
      }).join('') + '</div>' : '<div class="muted kecil">Belum ada chat terdaftar.</div>') +
      '<form class="form-grid dua" id="igTgForm" onsubmit="return false"><div class="field" data-f="chat_id"><label>Chat ID</label><input class="in mono" name="chat_id" inputmode="numeric" placeholder="mis. 123456789"></div>' +
      '<div class="field" data-f="pengguna_id"><label>Akun di aplikasi</label><select class="in" name="pengguna_id"><option value="">Pilih akun</option>' + d.google.akun.filter(function (a) { return a.aktif; }).map(function (a) { return '<option value="' + esc(a.id) + '">' + esc(a.nama + ' — ' + a.label_peran) + '</option>'; }).join('') + '</select></div></form>' +
      '<div class="baris" style="justify-content:flex-end"><button class="btn kecil" id="igTgTambah">' + ik('plus', 'k') + 'Daftarkan chat</button></div>' +
      '<div class="banner biru">' + ik('info') + '<span><b>Apa yang bisa dilakukan lewat bot:</b> dokter mengirim catatan perawatan → tersimpan sebagai Rekam Medis Baru (tagihan & stok ikut seperti di aplikasi). Owner/perawat → Riwayat Lama. Owner/Admin/dokter dapat mendaftarkan pasien baru. Foto catatan juga bisa dikirim. Setiap data tampil dulu dan baru tersimpan setelah tombol <b>✅ Simpan</b> ditekan. Semua tim terdaftar (owner, dokter, perawat, admin, bendahara) juga bisa <b>tanya jawab dengan AI</b>: ketik <span class="mono">/tanya</span> lalu pertanyaannya, atau langsung bertanya.</span></div></section></div>';
    ctx.on('change', '[name="tg_mode"]', function (e, b) { tandaiMode($('#igTgMode', el), b); });
    ctx.on('click', '#igTgModeSimpan', function (e, b) {
      var md = $('#igTgMode', el).querySelector('[name="tg_mode"]:checked');
      UI.kirim(b, null, function () { return T('integrasi.tgMode', { mode: md ? md.value : 'perintah' }); }).then(function (r) { UI.toast('Mode bot: ' + r.label + '.'); Router.muatUlang(); }).catch(function () { });
    });
    ctx.on('click', '#igTgPasang', function (e, b) {
      UI.kirim(b, null, function () { return T('integrasi.tgPasang', { url: CFG.GAS_API_URL }); }).then(function (r) { UI.toast(r.pesan); Router.muatUlang(); }).catch(function () { });
    });
    ctx.on('click', '#igTgInfo', function (e, b) {
      UI.kirim(b, null, function () { return API.panggil('integrasi.tgInfo', {}); }).then(function (r) {
        $('#igTgHasil', el).innerHTML = '<div class="banner ' + (r.webhook && !r.galat ? 'hijau' : 'kuning') + '">' + ik(r.webhook ? 'circle-check' : 'triangle-alert') + '<span>Bot @' + esc(r.bot) + ' · webhook ' + (r.webhook ? 'aktif' : 'belum terpasang (tekan Sambungkan bot)') + ' · pesan tertunda ' + r.tertunda + (r.galat ? '<br>Galat terakhir: ' + esc(r.galat) : '') + '</span></div>';
      }).catch(function () { });
    });
    ctx.on('click', '#igTgTambah', function (e, b) {
      var f = $('#igTgForm', el), v = M.ambilForm(f);
      UI.kirim(b, f, function () { return T('integrasi.tgChat', { chat_id: v.chat_id, pengguna_id: v.pengguna_id }); }).then(function () { UI.toast('Chat didaftarkan. Tekan Tes untuk memastikan.'); Router.muatUlang(); }).catch(function () { });
    });
    ctx.on('click', '[data-tg-uji]', function (e, b) { UI.kirim(b, null, function () { return T('integrasi.tgUji', { chat_id: b.getAttribute('data-tg-uji') }); }).then(function (r) { UI.toast(r.pesan); }).catch(function () { }); });
    ctx.on('click', '[data-tg-hapus]', function (e, b) {
      var id = b.getAttribute('data-tg-hapus');
      UI.konfirmasi({ judul: 'Hapus chat ' + id + '?', pesan: 'Chat ini tidak bisa lagi mengisi data lewat bot.', ok: 'Hapus', bahaya: true }).then(function (y) { if (y) T('integrasi.tgChat', { hapus: id }).then(function () { Router.muatUlang(); }).catch(UI.galat); });
    });
  }

  /* =====================================================================
   * TOMBOL "MASUK DENGAN GOOGLE" (halaman login)
   * ===================================================================== */
  var LoginGoogle = {
    _skrip: null,
    muatSkrip: function () {
      if (this._skrip) return this._skrip;
      this._skrip = new Promise(function (ok, gagal) { var s = D.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = gagal; D.head.appendChild(s); });
      return this._skrip;
    },
    pasang: function (el) {
      if (!el || CFG.DEMO) return;
      var self = this, cid = '';
      try { cid = localStorage.getItem('mdcms_gcid') || ''; } catch (e) { }
      var tampil = function (id) {
        el.innerHTML = '';
        if (!id) return;
        self.muatSkrip().then(function () {
          if (!el.isConnected || !W.google || !google.accounts) return;
          google.accounts.id.initialize({ client_id: id, callback: function (r) { self.masuk(r.credential); }, ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: true });
          el.innerHTML = '<div class="ig-atau" style="margin:4px 0 12px">atau</div><div id="gBtn" style="display:flex;justify-content:center"></div>';
          google.accounts.id.renderButton($('#gBtn', el), { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'id', width: Math.min(360, Math.max(220, el.clientWidth || 320)) });
        }).catch(function () { el.innerHTML = '<div class="muted kecil" style="text-align:center">Tombol Google tidak dapat dimuat. Masuk dengan username dan sandi.</div>'; });
      };
      if (cid) tampil(cid);
      API.panggil('auth.googleConfig', {}, { diam: true }).then(function (d) {
        var baru = (d && d.client_id) || '';
        try { if (baru) localStorage.setItem('mdcms_gcid', baru); else localStorage.removeItem('mdcms_gcid'); } catch (e) { }
        if (baru !== cid) tampil(baru);
      }).catch(function () { });
    },
    masuk: function (credential) {
      Data.hapusSemua();
      var tujuan = Router.urai().id, def = Halaman[tujuan] || Halaman.dashboard, muat = (def.muat || function () { return []; })({}, []);
      return T('auth.google', { credential: credential }, { lengkap: true, sesudah: [['auth.boot', {}]].concat(muat) }).then(function (res) {
        Sesi.simpan(res.data.token, res.data.me);
        var boot = res.sesudah && res.sesudah[0];
        var lanjut = function (b) { Shell.terapkanBoot(b); Shell.gambar(); Router.tampilkan(); };
        if (!boot || !boot.ok) return API.panggil('auth.boot', {}).then(lanjut);
        lanjut(boot.data);
      }).catch(UI.galat);
    }
  };

  /* =====================================================================
   * TOMBOL "ISI DENGAN AI" (formulir Rekam Medis & Pasien)
   * ===================================================================== */
  var AIIsi = {
    _s: null, _t: 0,
    reset: function () { this._s = null; },
    aktif: function () {
      if (!this._s || Date.now() - this._t > 300000) { this._t = Date.now(); this._s = API.panggil('ai.status', {}, { diam: true }).then(function (d) { return !!(d && d.aktif); }, function () { return false; }); }
      return this._s;
    },
    tombol: function (form, judul, jenis, isi) {
      if (!form) return;
      this.aktif().then(function (ok) {
        if (!ok || !form.isConnected || $('.ai-bar', form)) return;
        var bar = D.createElement('div'); bar.className = 'ai-bar';
        bar.innerHTML = '<span class="kecil"><b>' + ik('sparkles', 'k') + ' Isi otomatis</b> <span class="muted">— tempel catatan/dikte atau foto, AI mengisi kolom.</span></span><button type="button" class="btn kecil">' + ik('sparkles', 'k') + 'Isi dengan AI</button>';
        form.insertBefore(bar, form.firstChild);
        $('button', bar).onclick = function () { AIIsi.buka(judul, jenis, form, isi); };
      });
    },
    buka: function (judul, jenis, form, isi) {
      var foto = null;
      UI.sheet({
        judul: judul,
        isi: '<form class="tumpuk" onsubmit="return false"><div class="field"><label>Catatan</label><textarea class="in" name="teks" rows="6" autofocus placeholder="' + (jenis === 'rm' ? 'mis. Keluhan ngilu gigi kiri bawah saat minum dingin. Karies dentin 36, perkusi negatif. Tumpatan komposit 36. Kontrol 1 minggu.' : 'mis. Siti Aminah, perempuan, lahir 12-03-1990, WA 0812 3456 7890, Jl. Melati 5, alergi penisilin.') + '"></textarea><div class="bantu">Boleh pakai fitur dikte (mikrofon) di keyboard HP.</div></div>' +
          '<div class="baris wrap"><button type="button" class="btn ghost kecil" id="aiFoto">' + ik('camera', 'k') + 'Lampirkan foto</button><span class="muted kecil" id="aiFotoNama">Opsional: foto kartu/catatan lama.</span></div>' +
          '<div class="banner kuning">' + ik('info') + '<span>Hasil AI hanya mengisi formulir. Periksa lagi sebelum menekan Simpan.</span></div></form>',
        tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }, { label: 'Proses dengan AI', ikon: 'sparkles', aksi: function (api, btn) {
          var teks = $('[name=teks]', api.body).value.trim();
          if (!teks && !foto) { UI.toast('Tulis catatan atau lampirkan foto dulu.', 'galat'); return; }
          UI.kirim(btn, api.body, function () { return API.panggil('ai.isi', { jenis: jenis, teks: teks, gambar: foto ? foto.data : '', mime: foto ? foto.mime : '' }, { batasMs: 90000 }); }).then(function (r) {
            api.tutup(); var n = isi(form, r);
            UI.toast(n ? n + ' kolom diisi AI (' + r.penyedia + '). Periksa sebelum menyimpan.' : 'AI tidak menemukan data yang bisa diisi.', n ? 'ok' : 'info');
          }).catch(function () { });
        } }],
        saatBuka: function (b) {
          $('#aiFoto', b).onclick = function () {
            M.pilihBerkas({ accept: 'image/*', kamera: true }).then(function (fs) { if (!fs[0]) return; return M.kompres(fs[0], { maks: 1600, batasKB: 900 }); })
              .then(function (k) { if (k) { foto = k; $('#aiFotoNama', b).textContent = '✓ ' + k.nama; } }).catch(UI.galat);
          };
        }
      });
    },
    setel: function (form, nama, nilai) {
      var el = $('[name="' + nama + '"]', form); if (!el || nilai == null || nilai === '') return 0;
      el.value = nilai; el.dispatchEvent(new Event('input', { bubbles: true }));
      el.classList.add('ai-terisi'); setTimeout(function () { el.classList.remove('ai-terisi'); }, 4000); return 1;
    },
    /* Formulir rekam medis (baru / riwayat lama) */
    rm: function (form, o) {
      this.tombol(form, 'Isi rekam medis dengan AI', 'rm', function (f, r) {
        var x = r.rm || {}, n = 0, s = AIIsi.setel;
        n += s(f, 'keluhan', x.keluhan) + s(f, 'objektif', x.objektif) + s(f, 'diagnosa', x.diagnosa) + s(f, 'catatan', x.catatan);
        if (o.lama) n += s(f, 'tindakan', x.tindakan || (x.tindakan_nama || []).join(', '));
        else n += s(f, 'tindakan', x.tindakan);
        if (o.lama && x.tgl_tindakan) { var t = $('#tglL', f), hd = $('[name=tgl_tindakan]', f); if (t && hd) { t.value = t.type === 'month' ? x.tgl_tindakan.slice(0, 7) : x.tgl_tindakan; hd.value = t.value; n++; } }
        if ((x.gigi || []).length && $('#odo', f)) { var lama = ($('[name=gigi]', f) || {}).value || ''; var g = lama.split(/[,\s]+/).filter(Boolean); x.gigi.forEach(function (k) { if (g.indexOf(k) < 0) g.push(k); }); W.Komp.odontogram($('#odo', f), g.join(',')); n++; }
        if (!o.lama && (x.tindakan_kode || []).length && $('#tdk', f)) {
          var kode = (($('[name=tindakan_kode]', f) || {}).value || '').split(',').filter(Boolean), rinci = [];
          try { rinci = JSON.parse(($('[name=rincian_tindakan]', f) || {}).value || '[]'); } catch (e) { }
          x.tindakan_kode.forEach(function (k) { if (kode.indexOf(k) < 0) kode.push(k); });
          W.Komp.tindakan($('#tdk', f), kode, rinci); n++;
        }
        return n;
      });
    },
    /* Formulir pasien baru / ubah */
    pasien: function (form) {
      this.tombol(form, 'Isi data pasien dengan AI', 'pasien', function (f, r) {
        var x = r.pasien_baru || {}, s = AIIsi.setel;
        return s(f, 'nama', x.nama) + s(f, 'wa', x.wa) + s(f, 'jk', x.jk) + s(f, 'tgl_lahir', x.tgl_lahir) + s(f, 'nik', x.nik) + s(f, 'alamat', x.alamat) + s(f, 'alergi', x.alergi);
      });
    }
  };

  /* =====================================================================
   * MODE DEMO: tiruan aksi server-only (tanpa jaringan, tanpa kunci asli)
   * ===================================================================== */
  function pasangDemo() {
    if (!W.CC || !CC.A || CC.A['ai.list']) return;
    var PRE = {
      gemini: { penyedia: 'Google Gemini', jenis: 'gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta', kunciUrl: 'https://aistudio.google.com/apikey', batas: 'Paket gratis AI Studio', model: [{ id: 'gemini-flash-latest', ket: 'Flash terbaru (alias)', gambar: true }, { id: 'gemini-flash-lite-latest', ket: 'Flash-Lite terbaru (alias)', gambar: true }, { id: 'gemini-3.8-flash', ket: 'Gemini 3.8 Flash', gambar: true }] },
      groq: { penyedia: 'Groq', jenis: 'openai', endpoint: 'https://api.groq.com/openai/v1', kunciUrl: 'https://console.groq.com/keys', batas: 'Cek batas di console.groq.com', model: [{ id: 'qwen/qwen3.8-27b', ket: 'Qwen 3.8 27B — teks + gambar', gambar: true }, { id: 'llama-3.3-70b-versatile', ket: 'Llama 3.3 70B — teks saja', gambar: false }] },
      openrouter: { penyedia: 'OpenRouter', jenis: 'openai', endpoint: 'https://openrouter.ai/api/v1', kunciUrl: 'https://openrouter.ai/settings/keys', batas: 'Model :free dibatasi per hari', model: [{ id: 'openrouter/free', ket: 'Router model gratis', gambar: true, gratis: true }] },
      mistral: { penyedia: 'Mistral', jenis: 'openai', endpoint: 'https://api.mistral.ai/v1', kunciUrl: 'https://console.mistral.ai/api-keys', batas: 'Cek batas di console.mistral.ai', model: [{ id: 'mistral-small-latest', ket: 'Mistral Small — teks + gambar', gambar: true }] }
    };
    var URUT = ['gemini', 'groq', 'openrouter', 'mistral'], O = ['owner'];
    var env = function () { return CC.env; }, db = function () { return CC.env.db; };
    var preset = function (ep) { for (var k in PRE) if (PRE[k].endpoint === ep) return k; return 'lain'; };
    var galat = function (m) { var e = new Error(m); e.code = 'VALIDATION'; return e; };
    var daftar = function () {
      if (!db().all('Pengaturan_AI').length) db().insert('Pengaturan_AI', URUT.map(function (k, i) { var p = PRE[k]; return { id: 'AI-00' + (i + 1), penyedia: p.penyedia, model: p.model[0].id, urutan: i + 1, status: 'Aktif', jenis_api: p.jenis, endpoint: p.endpoint, batas: p.batas }; }));
      return db().all('Pengaturan_AI').slice().sort(function (a, b) { return a.urutan - b.urutan; }).map(function (r) {
        var k = env().prop('AI_KEY_' + r.id), pr = preset(r.endpoint);
        return { id: r.id, penyedia: r.penyedia, model: r.model, urutan: +r.urutan, aktif: r.status === 'Aktif', jenis: r.jenis_api, endpoint: r.endpoint, preset: pr, batas: r.batas, punyaKunci: !!k, kunci: env().samarkan(k), hariIni: 0, berhasil: 0, gagal: 0, rataMs: 0, errTerakhir: '', dingin: false, kunciUrl: (PRE[pr] || {}).kunciUrl || '' };
      });
    };
    CC.A['ai.list'] = { roles: O, tulis: true, fn: function () { return daftar(); } };
    CC.A['ai.katalog'] = { roles: O, fn: function () { return { kebutuhan: 'gambar', urutan: URUT, preset: PRE }; } };
    CC.A['ai.model'] = { roles: O, fn: function (c, d) { var p = daftar().filter(function (x) { return x.id === d.id; })[0]; return { id: p.id, penyedia: p.penyedia, model: p.model, kebutuhan: 'gambar', rekomendasi: (PRE[p.preset] || { model: [] }).model, langsung: null, diambil: '', galat: d.muat ? 'Mode Demo: daftar model langsung hanya tersedia di backend asli.' : '' }; } };
    CC.A['ai.simpan'] = { roles: O, tulis: true, fn: function (c, d) {
      if (d.urutanIds) { d.urutanIds.forEach(function (id, i) { db().update('Pengaturan_AI', id, { urutan: i + 1 }); }); return { pesan: 'Urutan prioritas disimpan.' }; }
      if (d.hanyaModel) { db().update('Pengaturan_AI', d.id, { model: d.model }); return { id: d.id, model: d.model, pesan: 'Model disimpan.' }; }
      var pre = PRE[d.preset] || {}, rec = { penyedia: d.penyedia || pre.penyedia, model: d.model || (pre.model && pre.model[0].id), status: d.aktif === false ? 'Nonaktif' : 'Aktif', jenis_api: d.jenis || pre.jenis || 'openai', endpoint: d.endpoint || pre.endpoint, batas: d.batas || '' };
      if (!rec.penyedia || !rec.model) throw galat('Nama penyedia dan model wajib diisi.');
      if (d.id) { db().update('Pengaturan_AI', d.id, rec); return { id: d.id, pesan: 'Penyedia AI diperbarui.' }; }
      rec.id = 'AI-' + ('00' + (db().all('Pengaturan_AI').length + 1)).slice(-3); rec.urutan = db().all('Pengaturan_AI').length + 1; db().insert('Pengaturan_AI', [rec]);
      return { id: rec.id, pesan: 'Penyedia AI ditambahkan. Isi kunci API-nya.' };
    } };
    CC.A['ai.kunci'] = { roles: O, tulis: true, fn: function (c, d) { var v = String(d.nilai || '').trim(), hapus = v === '__HAPUS__'; if (!hapus && (!v || /\s/.test(v))) throw galat('Format kunci API tidak valid.'); env().setProp('AI_KEY_' + d.id, hapus ? '' : v); return { id: d.id, ada: !hapus, samar: env().samarkan(hapus ? '' : v), pesan: hapus ? 'Kunci API dihapus.' : 'Kunci API tersimpan (demo).' }; } };
    CC.A['ai.hapus'] = { roles: O, tulis: true, fn: function (c, d) { db().remove('Pengaturan_AI', d.id); env().setProp('AI_KEY_' + d.id, ''); return { pesan: 'Penyedia dihapus.' }; } };
    CC.A['ai.uji'] = { roles: O, fn: function (c, d) { var p = daftar().filter(function (x) { return x.id === d.id; })[0]; if (!p.punyaKunci) throw galat('Kunci API belum diisi.'); return { ms: 420, model: p.model, pesan: p.penyedia + ' · ' + p.model + ' tersambung (demo, 420 ms).' }; } };
    CC.A['ai.isi'] = { roles: ['owner', 'dokter', 'perawat', 'admin'], fn: function (c, d) { return isiDemo(String(d.teks || ''), d.jenis); } };
    CC.A['ai.templateWA'] = { roles: ['owner', 'admin'], fn: function (c, d) {          // v1.4.0 (demo: tanpa AI sungguhan)
      var tujuan = String(d.tujuan || '').trim(); if (tujuan.length < 5) throw galat('Tulis dulu tujuan pesannya.');
      return { nama: tujuan.slice(0, 40), isi: 'Halo {nama} 😊\n\n' + tujuan.charAt(0).toUpperCase() + tujuan.slice(1) + '.\n\nInfo & reservasi cukup balas pesan ini.\nSalam hangat,\n*{nama_klinik}*', penyedia: 'Demo (tanpa AI)', model: 'contoh' };
    } };
    CC.A['integrasi.ujiWA'] = { roles: O, fn: function (c, d) { return { perangkat: '6281200000000', status: 'connect', kuota: '1000', aktif_sampai: '-', terkirim: !!d.kirim_ke, pesan: 'Mode Demo: koneksi Fonnte disimulasikan' + (d.kirim_ke ? ', pesan tes tidak benar-benar dikirim.' : '.') }; } };
    CC.A['integrasi.tgPasang'] = { roles: O, fn: function () { throw galat('Mode Demo: bot Telegram butuh backend Apps Script asli.'); } };
    CC.A['integrasi.tgInfo'] = { roles: O, fn: function () { return { bot: 'demo_bot', webhook: false, tertunda: 0, galat: 'Mode Demo' }; } };
    CC.A['integrasi.tgUji'] = { roles: O, fn: function () { return { pesan: 'Mode Demo: pesan tes tidak dikirim.' }; } };
  }
  /* Pembaca sederhana tanpa AI untuk Mode Demo (supaya alur formulir bisa dicoba) */
  function isiDemo(t, jenis) {
    var kecil = t.toLowerCase(), ambil = function (re) { var m = t.match(re); return m ? m[1].trim().replace(/[.,;]+$/, '') : ''; };
    var gigi = (t.match(/\b([1-8][1-8])\b/g) || []).filter(function (g, i, a) { return a.indexOf(g) === i; });
    var tdk = ((Sesi.boot && Sesi.boot.master && Sesi.boot.master.tindakan) || []).filter(function (x) { var kata = String(x.nama).toLowerCase().split(/[\s/&]+/)[0]; return kata.length > 3 && kecil.indexOf(kata) >= 0; });
    var tgl = ambil(/(\d{1,2}[-/]\d{1,2}[-/]\d{4})/), iso = tgl ? tgl.split(/[-/]/).reverse().map(function (x) { return ('0' + x).slice(-Math.max(2, x.length)); }).join('-') : '';
    var wa = (t.match(/(\+?62|0)8[\d\s-]{8,14}/) || [''])[0];
    return {
      jenis: jenis || 'rm', penyedia: 'Demo (tanpa AI)', model: 'pembaca-sederhana', ringkas: '',
      pasien: { no_rm: ambil(/(RM-?\d+)/i), nama: '' },
      rm: { tgl_tindakan: '', keluhan: ambil(/keluhan[:\s]+([^.\n]+)/i) || ambil(/^([^.\n]+)/), objektif: ambil(/(?:objektif|pemeriksaan)[:\s]+([^.\n]+)/i), diagnosa: ambil(/(?:diagnosa|dx)[:\s]+([^.\n]+)/i) || ambil(/((?:karies|gingivitis|pulpitis|abses|kalkulus)[^.\n]*)/i),
        tindakan_kode: jenis === 'rm' ? tdk.map(function (x) { return x.id; }) : [], tindakan_nama: tdk.map(function (x) { return x.nama; }), tindakan: '', gigi: gigi, catatan: ambil(/(?:catatan|kontrol)[:\s]+([^.\n]+)/i) },
      pasien_baru: { nama: ambil(/(?:pasien baru|nama)[:\s]+([A-Za-z.' ]+?)(?:,|\.|$)/i) || ambil(/^([A-Za-z.' ]+?)(?:,|\.)/), tgl_lahir: iso, jk: /perempuan|wanita|\bP\b/.test(t) ? 'P' : /laki|pria|\bL\b/.test(t) ? 'L' : '', wa: wa ? (CC.normWA(wa) || '') : '', alamat: ambil(/((?:jl|jalan)\.?[^,\n]+)/i), alergi: ambil(/alergi[:\s]+([^,.\n]+)/i), nik: ambil(/\b(\d{16})\b/) }
    };
  }
  pasangDemo();

  W.Integrasi = { LoginGoogle: LoginGoogle, AIIsi: AIIsi };
  W.LoginGoogle = LoginGoogle; W.AIIsi = AIIsi;
})(window);
