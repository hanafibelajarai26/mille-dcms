/* =====================================================================
 * MILLE DCMS — INBOX WA (v1.6.0)
 * Pesan WhatsApp masuk dari Fonnte (webhook) tercatat di sini.
 *  - Di luar jam shift asisten AI membalas pertanyaan umum dan mengumpulkan
 *    data reservasi → "Menunggu konfirmasi staf".
 *  - Di dalam jam shift pesan hanya diteruskan ke staf (angka merah di menu).
 *  - Staf bisa membalas, mengambil alih (AI berhenti untuk nomor itu), dan
 *    mengonfirmasi reservasi lewat form Jadwal biasa.
 * ===================================================================== */
(function (W) {
  'use strict';
  var M = W.MD, $ = M.$, $$ = M.$$, esc = M.esc, ik = M.ik, F = M.F, D = document;
  var MENUNGGU = 'Menunggu konfirmasi staf';
  aksiBaca('inbox.list inbox.notif inbox.chat');                // tidak mengubah data klinik → cache halaman lain tidak perlu dibuang

  function jam(w) { w = String(w || ''); var t = w.slice(0, 10), j = w.slice(11, 16); return t === F.hariIni() ? j : F.tglPendek(t) + ' ' + j; }
  function badgeStatus(s) {
    s = String(s || '');
    var kls = /^Gagal/.test(s) ? 'merah' : /Terkirim|Dibalas|Dijawab/.test(s) ? 'hijau' : /Antri|Diproses|Menunggu/.test(s) ? 'kuning' : /Diteruskan/.test(s) ? 'biru' : 'lama';
    return s ? '<span class="badge ' + kls + '">' + esc(s) + '</span>' : '';
  }
  function badgeResv(s) { return '<span class="badge ' + (s === MENUNGGU ? 'kuning' : s === 'Dikonfirmasi' ? 'hijau' : 'lama') + '">' + esc(s) + '</span>'; }
  function isTg(n) { return /^tg:/.test(String(n || '')); }                                 // v1.7.0: kontak Telegram
  function labelNomor(n) { return isTg(n) ? 'Telegram' : F.wa(n); }
  function namaKontak(k) { return k.nama || (k.pasien && k.pasien.nama) || labelNomor(k.nomor); }

  function bannerStatus(st) {
    var sh = st.shift || {}, b = [];
    if (st.demo) b.push('<div class="banner biru">' + ik('info') + '<span>Mode Demo: pesan masuk bisa dicoba dengan tombol <b>Simulasi pesan</b>. Balasan "AI" memakai jawaban contoh, tanpa Fonnte/AI sungguhan.</span></div>');
    else if (!st.webhook) b.push('<div class="banner kuning">' + ik('triangle-alert') + '<span>Alamat webhook belum dibuat, jadi pesan WA belum masuk ke sini. ' + (Sesi.me.peran === 'owner' ? '<a href="#/integrasi" style="color:inherit;font-weight:700;text-decoration:underline">Buka Integrasi → WhatsApp</a>.' : 'Minta Owner mengaturnya di Integrasi → WhatsApp.') + '</span></div>');
    var mode = !st.ai_aktif ? 'Asisten AI <b>nonaktif</b>: semua pesan diteruskan ke staf.'
      : sh.dalam ? 'Sekarang <b>' + esc(sh.shift) + '</b> (' + esc(sh.hari) + ' ' + esc(sh.jam) + '): pesan diteruskan ke staf, AI tidak membalas.'
      : 'Sekarang <b>di luar jam shift</b> (' + esc(sh.hari) + ' ' + esc(sh.jam) + '): asisten AI membalas pertanyaan umum & mencatat reservasi.';
    b.push('<div class="banner ' + (st.ai_aktif && !sh.dalam ? 'hijau' : 'biru') + '">' + ik(st.ai_aktif && !sh.dalam ? 'bot' : 'users') + '<span>' + mode + (st.ai_aktif && !st.ai_siap ? ' <b>AI atau token Fonnte belum siap</b>, pasien hanya menerima balasan "akan dibalas staf".' : '') + '</span></div>');
    return b.join('');
  }

  Router.daftar('inbox', {
    judul: 'Pesan Masuk',
    muat: function (q, param) { return param && param[0] ? [] : [['inbox.list', {}]]; },
    render: function (ctx) { return ctx.param[0] ? renderChat(ctx, decodeURIComponent(ctx.param[0])) : renderDaftar(ctx); }
  });

  /* ---------------- Daftar percakapan & reservasi ---------------- */
  function renderDaftar(ctx) {
    var h = ctx.hst(); h.tab = h.tab || 'chat';
    return Q('inbox.list', {}, { ttl: 0 }).then(function (d) {
      if (ctx.basi()) return;
      var menunggu = d.reservasi.filter(function (r) { return r.status === MENUNGGU; }).length;
      var belum = d.kontak.filter(function (k) { return k.belum > 0; }).length;
      var q = String(h.q || '').toLowerCase();
      var kontak = d.kontak.filter(function (k) { return !q || (namaKontak(k) + ' ' + k.nomor + ' ' + k.pesan_terakhir).toLowerCase().indexOf(q) >= 0; });
      var isi = h.tab === 'chat'
        ? (kontak.length ? '<div class="ib-list">' + kontak.map(function (k) {
            return '<a class="ib-item' + (k.belum ? ' baru' : '') + '" href="#/inbox/' + encodeURIComponent(k.nomor) + '">' + M.avatar('', namaKontak(k)) +
              '<div class="grow" style="min-width:0"><div class="baris antara"><b class="trunc">' + esc(namaKontak(k)) + '</b><span class="muted kecil" style="flex:none">' + esc(jam(k.terakhir)) + '</span></div>' +
              '<div class="baris antara" style="gap:8px"><span class="muted kecil trunc">' + esc(k.pesan_terakhir || '') + '</span>' + (k.belum ? '<span class="jml-ib">' + k.belum + '</span>' : '') + '</div>' +
              '<div class="baris wrap" style="gap:6px;margin-top:4px">' + (isTg(k.nomor) ? '<span class="badge biru">' + ik('send', 'k') + 'Telegram</span>' : '') + (k.mode === 'Staf' ? '<span class="badge biru">' + ik('users', 'k') + 'Staf' + (k.diambil_oleh ? ': ' + esc(k.diambil_oleh) : '') + '</span>' : '<span class="badge lama">' + ik('bot', 'k') + 'AI</span>') +
              (k.perlu_staf ? '<span class="badge merah">Perlu staf</span>' : '') + (k.pasien ? '<span class="badge hijau">' + esc(k.pasien.no_rm) + '</span>' : '') + (k.draf ? '<span class="badge kuning">Reservasi diisi</span>' : '') + '</div></div></a>';
          }).join('') + '</div>'
          : '<div class="kartu kosong"><div class="bulat">' + ik('smartphone', 'b') + '</div><b>Belum ada percakapan</b><div class="muted kecil">Pesan WhatsApp pasien ke nomor klinik akan muncul di sini.</div></div>')
        : (d.reservasi.length ? '<div class="tumpuk s">' + d.reservasi.map(kartuResv).join('') + '</div>'
          : '<div class="kartu kosong"><div class="bulat">' + ik('calendar-clock', 'b') + '</div><b>Belum ada reservasi dari WhatsApp</b></div>');
      ctx.el.innerHTML =
        '<div class="hal-head"><div><div class="h1">Pesan Masuk</div><div class="sub">Pesan WhatsApp & Telegram masuk, balasan asisten AI, dan reservasi yang menunggu konfirmasi.</div></div>' +
        '<div class="baris wrap">' + (d.status.demo ? '<button class="btn ghost kecil" id="ibSim">' + ik('send', 'k') + 'Simulasi pesan</button>' : '') + '<button class="btn ghost kecil" id="ibSegar">' + ik('refresh-cw', 'k') + 'Muat ulang</button></div></div>' +
        '<div class="tumpuk">' + bannerStatus(d.status) +
        '<div class="tabs"><button class="' + (h.tab === 'chat' ? 'aktif' : '') + '" data-tab="chat">Percakapan' + (belum ? ' <span class="jml-ib">' + belum + '</span>' : '') + '</button>' +
        '<button class="' + (h.tab === 'resv' ? 'aktif' : '') + '" data-tab="resv">Reservasi' + (menunggu ? ' <span class="jml-ib">' + menunggu + '</span>' : '') + '</button></div>' +
        (h.tab === 'chat' && d.kontak.length > 6 ? '<div class="in-ikon">' + ik('search') + '<input class="in" id="ibCari" placeholder="Cari nama / nomor / isi pesan" value="' + esc(h.q || '') + '"></div>' : '') +
        isi + '</div>';
      ctx.on('click', '[data-tab]', function (e, b) { h.tab = b.getAttribute('data-tab'); Router.tampilkan(true); });
      ctx.on('click', '#ibSegar', function () { Router.muatUlang(); });
      ctx.on('input', '#ibCari', M.debounce(function (e) { h.q = e.target.value; Router.tampilkan(true); setTimeout(function () { var i = $('#ibCari'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 30); }, 300));
      ctx.on('click', '#ibSim', simulasi);
      pasangAksiResv(ctx, d.reservasi);
      InboxWA.badge(belum + menunggu);
    });
  }

  function kartuResv(r, diChat) {
    return '<article class="kartu tumpuk s" data-resv-kartu="' + esc(r.id) + '"><div class="baris antara wrap"><div style="min-width:0"><b>' + esc(r.nama) + '</b><div class="muted kecil">' + esc(labelNomor(r.nomor)) + ' · masuk ' + esc(jam(r.waktu)) + '</div></div>' + badgeResv(r.status) + '</div>' +
      '<div class="ib-resv"><span>' + ik('calendar', 'k') + esc(F.hariPanjang(r.tanggal)) + '</span><span>' + ik('stethoscope', 'k') + esc(r.keluhan) + '</span><span>' + ik('phone', 'k') + 'Kontak/RM: ' + esc(r.kontak) + '</span></div>' +
      (r.status === MENUNGGU ? '<div class="baris wrap" style="justify-content:flex-end">' + (diChat ? '' : '<a class="btn ghost kecil" href="#/inbox/' + encodeURIComponent(r.nomor) + '">' + ik('message-circle', 'k') + 'Buka chat</a>') + '<button class="btn ghost kecil" data-tolak="' + esc(r.id) + '">' + ik('x', 'k') + 'Tolak</button><button class="btn kecil" data-konfirmasi="' + esc(r.id) + '">' + ik('calendar-check', 'k') + 'Konfirmasi & buat jadwal</button></div>'
        : (r.diproses_oleh ? '<div class="muted kecil">Diproses oleh ' + esc(r.diproses_oleh) + (r.jadwal_id ? ' · jadwal ' + esc(r.jadwal_id) : '') + '</div>' : ''));
  }
  function pasangAksiResv(ctx, daftar, cocok) {
    var cari = function (id) { return daftar.filter(function (r) { return r.id === id; })[0]; };
    ctx.on('click', '[data-tolak]', function (e, b) {
      var r = cari(b.getAttribute('data-tolak')); if (!r) return;
      UI.konfirmasi({ judul: 'Tolak reservasi?', pesan: 'Reservasi <b>' + esc(r.nama) + '</b> ditandai Ditolak. Jangan lupa kabari pasien lewat chat.', ok: 'Tolak' }).then(function (y) {
        if (y) T('inbox.reservasi', { id: r.id, status: 'Ditolak' }).then(function () { UI.toast('Reservasi ditolak.'); Router.muatUlang(); }).catch(UI.galat);
      });
    });
    ctx.on('click', '[data-konfirmasi]', function (e, b) {
      var r = cari(b.getAttribute('data-konfirmasi')); if (!r) return;
      if (cocok) return pilihPasien(r, cocok);
      T('inbox.chat', { nomor: r.nomor }).then(function (c) { pilihPasien(r, c.cocok); }).catch(UI.galat);
    });
  }
  /* Konfirmasi = pilih/daftarkan pasien → form Jadwal biasa → tandai Dikonfirmasi */
  function pilihPasien(r, cocok) {
    var api = UI.sheet({
      judul: 'Konfirmasi reservasi',
      isi: '<div class="tumpuk"><div class="banner biru">' + ik('info') + '<span><b>' + esc(r.nama) + '</b> · ' + esc(F.hariPanjang(r.tanggal)) + '<br>Keluhan: ' + esc(r.keluhan) + '<br>Kontak/RM: ' + esc(r.kontak) + '</span></div>' +
        '<div class="lbl">Pilih pasien untuk jadwal ini</div>' +
        (cocok.length ? cocok.map(function (p, i) { return '<button type="button" class="ib-pasien" data-p="' + i + '">' + M.avatar('', p.nama, 'k') + '<span class="grow" style="min-width:0;text-align:left"><b>' + esc(p.nama) + '</b><span class="muted kecil" style="display:block">' + esc(p.no_rm) + ' · cocok: ' + esc(p.alasan) + '</span></span>' + ik('chevron-right', 'k') + '</button>'; }).join('')
          : '<div class="muted kecil">Tidak ada pasien terdaftar yang cocok dengan nomor, No. RM, atau nama ini.</div>') +
        '<div class="baris wrap"><button type="button" class="btn ghost kecil" id="ibCariP">' + ik('search', 'k') + 'Cari pasien lain</button><button type="button" class="btn ghost kecil" id="ibBaruP">' + ik('user-plus', 'k') + 'Daftarkan pasien baru</button></div></div>',
      tombol: [{ label: 'Batal', kelas: 'ghost', aksi: 'tutup' }],
      saatBuka: function (b, a) {
        $$('[data-p]', b).forEach(function (x) { x.onclick = function () { a.tutup(); bukaJadwal(r, cocok[+x.getAttribute('data-p')]); }; });
        $('#ibCariP', b).onclick = function () { a.tutup(); bukaJadwal(r, null); };
        $('#ibBaruP', b).onclick = function () {
          a.tutup();
          var wa = W.CC && CC.normWA(r.kontak) ? CC.normWA(r.kontak) : isTg(r.nomor) ? '' : r.nomor;    // kontak berupa No. HP → pakai itu, selain itu nomor WA pengirim (Telegram: kosong)
          Form.pasien({ nama: r.nama, wa: wa }, function (p) { bukaJadwal(r, p); });
        };
      }
    });
    return api;
  }
  function bukaJadwal(r, p) {
    Form.jadwal({ pasien_id: p ? p.id : '', _pasien: p || null, tanggal: r.tanggal, jenis: 'Konsultasi', catatan: ('Reservasi WA: ' + r.keluhan).slice(0, 120) }, function (res, f) {
      T('inbox.reservasi', { id: r.id, status: 'Dikonfirmasi', jadwal_id: res.id }).then(function () {
        var dk = ((Sesi.boot.master || {}).dokter || []).filter(function (d) { return d.id === f.dokter_id; })[0];
        var teks = 'Halo Kak ' + String(r.nama).split(' ')[0] + ', reservasi Anda di ' + Sesi.boot.klinik.nama + ' sudah kami konfirmasi:\n• ' + F.hariPanjang(f.tanggal) + ', pukul ' + f.jam + (dk ? '\n• Dokter: ' + (dk.gelar ? dk.gelar + ' ' : '') + dk.nama : '') + '\nMohon datang 10 menit lebih awal ya. Terima kasih 🙏';
        try { sessionStorage.setItem('ib_draf_' + r.nomor, teks); } catch (e) { }
        UI.toast('Reservasi dikonfirmasi. Pesan konfirmasi siap dikirim ke pasien.', 'ok', { label: 'Buka chat', fn: function () { Router.ke('#/inbox/' + encodeURIComponent(r.nomor)); } });
        if (Router.saatIni.id === 'inbox') Router.muatUlang();
      }).catch(UI.galat);
    });
  }
  function simulasi() {
    UI.sheet({
      judul: 'Simulasi pesan masuk (demo)',
      isi: '<form class="tumpuk" onsubmit="return false"><div class="field"><label>Saluran</label><select class="in" name="kanal"><option value="wa">WhatsApp</option><option value="telegram">Telegram (bot)</option></select></div><div class="form-grid dua"><div class="field"><label>Nomor / Chat ID pengirim</label><input class="in" name="nomor" inputmode="tel" value="6281299990001"></div><div class="field"><label>Nama WhatsApp</label><input class="in" name="nama" value="Pasien Demo"></div></div>' +
        '<div class="field"><label>Pesan</label><textarea class="in" name="pesan" rows="3" placeholder="mis. Halo, saya mau reservasi besok, nama saya Rani, keluhan gigi berlubang, pakai nomor ini"></textarea></div>' +
        '<div class="muted kecil">Coba juga: "jam buka?", "alamatnya di mana?", "berapa biaya scaling?". Hasilnya mengikuti jam shift & mode di Integrasi → WhatsApp / Telegram. Untuk Telegram, nomor diisi Chat ID (angka).</div></form>',
      tombol: [{ label: 'Tutup', kelas: 'ghost', aksi: 'tutup' }, { label: 'Kirim', ikon: 'send', aksi: function (api, btn) {
        var f = M.ambilForm(api.body); if (!f.pesan) { UI.toast('Tulis pesannya dulu.', 'galat'); return; }
        UI.kirim(btn, api.body, function () { return T('inbox.simulasi', f); }).then(function (r) {
          api.body.querySelector('[name=pesan]').value = '';
          UI.toast(r.aksi === 'ai' ? 'Pesan masuk & dibalas AI (contoh).' : r.aksi === 'fallback' ? 'Pesan masuk, dibalas "akan dibalas staf".' : 'Pesan masuk & diteruskan ke staf (' + r.alasan + ').', 'info');
          Router.muatUlang(); InboxWA.cek();
        }).catch(function () { });
      } }]
    });
  }

  /* ---------------- Satu percakapan ---------------- */
  function renderChat(ctx, nomor) {
    return T('inbox.chat', { nomor: nomor }, { diam: true }).then(function (d) {
      if (ctx.basi()) return;
      var k = d.kontak, staf = k.mode === 'Staf', menunggu = d.reservasi.filter(function (r) { return r.status === MENUNGGU; });
      var oleh = function (m) { return m.arah === 'Masuk' ? '' : m.oleh === 'AI' ? ik('bot', 'k') + 'Asisten AI' : m.oleh === 'Sistem' ? ik('bot', 'k') + 'Balasan otomatis' : ik('users', 'k') + esc(m.oleh); };
      var draf = ''; try { draf = sessionStorage.getItem('ib_draf_' + nomor) || ''; } catch (e) { }
      ctx.el.innerHTML =
        '<div class="ib-chat">' +
        '<div class="ib-head"><a class="ib" href="#/inbox" aria-label="Kembali">' + ik('chevron-left') + '</a>' + M.avatar('', namaKontak(k)) +
        '<div class="grow" style="min-width:0"><b class="trunc" style="display:block">' + esc(namaKontak(k)) + '</b><span class="muted kecil">' + (isTg(k.nomor) ? ik('send', 'k') + ' ' : '') + esc(labelNomor(k.nomor)) + (k.pasien ? ' · <a href="#/pasien/' + esc(k.pasien.id) + '">' + esc(k.pasien.no_rm) + '</a>' : '') + '</span></div>' +
        '<button class="btn ' + (staf ? 'ghost kecil' : 'ib-ambil') + '" id="ibMode">' + ik(staf ? 'bot' : 'users', 'k') + (staf ? 'Kembalikan ke AI' : 'Ambil alih') + '</button></div>' +   // v1.9.0: Ambil alih lebih menonjol
        '<div class="banner ' + (staf ? 'biru' : 'hijau') + '">' + ik(staf ? 'users' : 'bot') + '<span>' + (staf ? 'Diambil alih ' + esc(k.diambil_oleh || 'staf') + ': AI tidak membalas ' + (isTg(k.nomor) ? 'chat' : 'nomor') + ' ini sampai dikembalikan.' : 'AI boleh membalas ' + (isTg(k.nomor) ? 'chat Telegram' : 'nomor') + ' ini sesuai mode di Integrasi. Membalas dari sini otomatis mengambil alih.') + '</span>' + (staf ? '' : '<button class="btn ib-ambil kecil" data-ambil>' + ik('users', 'k') + 'Ambil alih percakapan</button>') + '</div>' +
        (k.perlu_staf ? '<div class="banner merah">' + ik('triangle-alert') + '<span>Pasien ini perlu dibalas staf (minta staf, pertanyaan di luar kemampuan AI, atau AI gagal).</span></div>' : '') +
        (menunggu.length ? '<div class="tumpuk s">' + menunggu.map(function (r) { return kartuResv(r, true); }).join('') + '</div>' : '') +
        (k.draf ? '<div class="banner kuning">' + ik('calendar-clock') + '<span>AI sedang mengumpulkan data reservasi: ' + esc(['nama', 'kontak', 'tanggal', 'keluhan'].map(function (f) { return f + ': ' + (k.draf[f] || '–'); }).join(' · ')) + '</span></div>' : '') +
        '<div class="ib-log" id="ibLog">' + (d.pesan.length ? d.pesan.map(function (m) {
          return '<div class="ib-msg ' + (m.arah === 'Masuk' ? 'masuk' : 'keluar') + (m.oleh === 'AI' || m.oleh === 'Sistem' ? ' ai' : '') + '"><div class="ib-teks">' + esc(m.pesan) + '</div>' +
            '<div class="ib-meta">' + oleh(m) + '<span>' + esc(jam(m.waktu)) + '</span>' + (m.arah === 'Keluar' || /Diteruskan/.test(m.status) ? badgeStatus(m.status) : '') + '</div></div>';
        }).join('') : '<div class="muted kecil" style="text-align:center">Belum ada pesan.</div>') + '</div>' +
        '<form class="ty-form ib-form" id="ibForm" onsubmit="return false"><textarea id="ibIn" rows="1" maxlength="2000" placeholder="Balas sebagai staf…" aria-label="Balasan">' + esc(draf) + '</textarea>' +
        '<button class="btn" id="ibKirim" aria-label="Kirim">' + ik('send') + '</button></form></div>';
      ctx.on('click', '#ibMode, [data-ambil]', function (e, b) {
        UI.kirim(b, null, function () { return T('inbox.mode', { nomor: nomor, mode: staf ? 'AI' : 'Staf' }); }).then(function (r) { UI.toast(r.mode === 'Staf' ? 'Percakapan diambil alih. AI berhenti membalas nomor ini.' : 'Dikembalikan ke asisten AI.'); Router.muatUlang(); }).catch(function () { });
      });
      var kirim = function () {
        var i = $('#ibIn', ctx.el), teks = i.value.trim(), b = $('#ibKirim', ctx.el); if (!teks || b.classList.contains('memuat')) return;
        UI.kirim(b, null, function () { return T('inbox.balas', { nomor: nomor, pesan: teks }); }).then(function (r) {
          try { sessionStorage.removeItem('ib_draf_' + nomor); } catch (e) { }
          if (r.galat) UI.toast(r.galat, 'galat'); else UI.toast(r.terkirim === false ? 'Pesan tercatat.' : 'Pesan terkirim.');
          Router.muatUlang();
        }).catch(function () { });
      };
      ctx.on('click', '#ibKirim', kirim);
      ctx.on('keydown', '#ibIn', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && W.matchMedia('(hover: hover)').matches) { e.preventDefault(); kirim(); } });
      ctx.on('input', '#ibIn', function (e, i) { i.style.height = 'auto'; i.style.height = Math.min(i.scrollHeight, 160) + 'px'; try { sessionStorage.setItem('ib_draf_' + nomor, i.value); } catch (x) { } });
      pasangAksiResv(ctx, d.reservasi, d.cocok);
      ctx.nanti(function () { W.scrollTo(0, D.body.scrollHeight); InboxWA.cek(); });
      clearInterval(W._ibChat);
      W._ibChat = setInterval(function () {                           // segarkan tiap 20 detik selama chat terbuka & tidak sedang mengetik
        var i = $('#ibIn');
        if (!Router.saatIni || Router.saatIni.id !== 'inbox' || Router.saatIni.param[0] !== ctx.param[0]) { clearInterval(W._ibChat); return; }
        if (D.hidden || UI.adaSheet() || (i && (i.value.trim() || D.activeElement === i))) return;
        Router.tampilkan(true);
      }, 20000);
    });
  }

  /* ---------------- Angka merah di menu (pesan belum dibaca + reservasi menunggu) ---------------- */
  var InboxWA = W.InboxWA = {
    _n: null,
    pantau: function () {
      this._n = null;                                              // v2.0.0: denyutnya digabung di Shell.pantau
      this.aktif = !!(Sesi.boot && Sesi.boot.menu.some(function (m) { return m.id === 'inbox'; }));
    },
    cek: function () {
      var self = this;
      if (D.hidden || !Sesi.me || !$('#sb')) return;
      Data._antre('inbox.notif', {}, true).then(function (r) {
        var n = r.belum + r.reservasi, lama = self._n; self._n = n;
        self.badge(n);
        if (lama !== null && n > lama) {
          var diInbox = Router.saatIni && Router.saatIni.id === 'inbox';
          if (diInbox && !UI.adaSheet() && !Router.saatIni.param[0]) Router.muatUlang();
          else if (!diInbox) UI.toast('Ada pesan WhatsApp / reservasi baru.', 'info', { label: 'Buka Inbox', fn: function () { Router.ke('#/inbox'); } });
        }
      }).catch(function () { });
    },
    badge: function (n) {
      $$('#sb .nav-a[data-id="wa"], #bawahnav a[data-id="wa"], .tab-induk a[data-id="inbox"]').forEach(function (a) {
        var lama = $('.jml-inbox, .jml-ib', a); if (lama) a.removeChild(lama);
        if (n > 0) a.insertAdjacentHTML('beforeend', '<span class="jml jml-inbox" title="' + n + ' pesan/reservasi menunggu">' + n + '</span>');
      });
    }
  };
})(window);
