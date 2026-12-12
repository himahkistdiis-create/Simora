/* ============================================================================
 * FILE 4: modul-lainnya.js
 * Halaman: Dashboard, Profil & Aspirasi, Sertifikat & Kepanitiaan,
 * Kelola Kegiatan (Admin PSDM), dan Jadwal Kegiatan (Kalender Bulanan)
 * ============================================================================ */

window.ModulLainnya = (function () {
  const C = window.AppCore;

  function goTo(pageKey) {
    if (window.AppNav && typeof window.AppNav.goTo === 'function') {
      window.AppNav.goTo(pageKey);
    }
  }

  function isPendingStatus(s) {
    const v = String(s || '').toLowerCase();
    return v === 'pending' || v === 'diajukan' || v === 'processing' || v === 'diproses';
  }

  function isDoneStatus(s) {
    const v = String(s || '').toLowerCase();
    return v === 'completed' || v === 'selesai' || v === 'diterima';
  }

  function isActionNeededStatus(s) {
    const v = String(s || '').toLowerCase();
    return v === 'pending' || v === 'diajukan';
  }

  /* ==========================================================================
   * 1. DASHBOARD UTAMA
   * ========================================================================== */

  function renderDashboard(root) {
    const user = C.getUser();
    const roles = C.getRoles();
    const isAdminAny = C.isSekretaris() || C.isBendahara() || C.isMedia() || C.isPsdm();

    root.innerHTML =
      '<div class="mb-6 rounded-2xl bg-gradient-to-br from-[#0B3D52] via-[#10475A] to-[#082E3E] text-white p-6 shadow-md relative overflow-hidden">' +
        '<div class="relative z-10 flex flex-wrap items-center justify-between gap-4">' +
          '<div>' +
            '<p class="text-xs uppercase tracking-widest text-[#e5c98a] font-semibold mb-1">' + C.escapeHtml(APP_CONFIG.CABINET_NAME) + '</p>' +
            '<h1 class="text-2xl md:text-3xl font-bold">Assalamu\'alaikum, ' + C.escapeHtml(user ? user.name : 'Anggota') + '</h1>' +
            '<p class="text-sm text-sky-100/90 mt-1">NIM ' + C.escapeHtml(user ? user.nim : '-') + ' • ' + C.escapeHtml(roles.join(', ') || 'Anggota') + '</p>' +
          '</div>' +
          '<button id="btn-ref-dash" class="px-4 py-2 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 border border-white/20 text-white transition">Perbarui Ringkasan</button>' +
        '</div>' +
      '</div>' +

      '<div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">' +
        '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-4">' +
          '<p class="text-xs font-semibold text-stone-500">Sedang Diproses</p>' +
          '<p id="stat-proses" class="text-3xl font-bold text-[#0B3D52] mt-2">...</p>' +
          '<p class="text-[11px] text-stone-400 mt-1">Pengajuan aktif berjalan</p>' +
        '</div>' +
        '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-4">' +
          '<p class="text-xs font-semibold text-stone-500">Selesai / Diterima</p>' +
          '<p id="stat-selesai" class="text-3xl font-bold text-emerald-700 mt-2">...</p>' +
          '<p class="text-[11px] text-stone-400 mt-1">Total dokumen tuntas</p>' +
        '</div>' +
        '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-4 cursor-pointer hover:border-[#b8954a] transition" id="card-h3">' +
          '<p class="text-xs font-semibold text-stone-500">Agenda H-3</p>' +
          '<p id="stat-h3" class="text-3xl font-bold text-[#b8954a] mt-2">...</p>' +
          '<p class="text-[11px] text-stone-400 mt-1">Kegiatan dalam 3 hari</p>' +
        '</div>' +
        '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-4">' +
          '<p class="text-xs font-semibold text-stone-500">' + (isAdminAny ? 'Perlu Tindak Lanjut' : 'Menunggu Review') + '</p>' +
          '<p id="stat-antri" class="text-3xl font-bold text-amber-600 mt-2">...</p>' +
          '<p class="text-[11px] text-stone-400 mt-1">Status baru diajukan</p>' +
        '</div>' +
      '</div>' +

      '<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">' +
        '<div class="lg:col-span-2 bg-white rounded-2xl border border-stone-200/80 shadow-sm p-5">' +
          '<h2 class="text-sm font-bold text-[#0B3D52] mb-4">Akses Cepat Layanan Portal</h2>' +
          '<div class="grid grid-cols-2 sm:grid-cols-3 gap-3">' +
            quickTile('surat', 'Pengajuan Surat', 'Persuratan resmi', 'file-text') +
            quickTile('proposal', 'Pengajuan Proposal', 'Upload & verifikasi', 'file-check') +
            quickTile('lpj', 'Penyelesaian LPJ', 'Laporan kegiatan', 'clipboard-check') +
            quickTile('dana', 'Pengajuan Dana', 'Anggaran & RAB', 'wallet') +
            quickTile('konten', 'Pengajuan Konten', 'Desain & publikasi', 'palette') +
            quickTile('sertifikat', 'Sertifikat & Panitia', 'Poin & sertifikat', 'award') +
          '</div>' +
        '</div>' +

        '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-5 flex flex-col justify-between">' +
          '<div>' +
            '<h2 class="text-sm font-bold text-[#0B3D52] mb-3">Ringkasan Per Modul</h2>' +
            '<div id="dash-breakdown" class="space-y-2.5 text-sm text-stone-500">Memuat rincian...</div>' +
          '</div>' +
          '<div class="mt-4 pt-3 border-t border-stone-100 text-xs text-stone-400">' +
            'Seluruh berkas tersimpan otomatis di folder Google Drive organisasi.' +
          '</div>' +
        '</div>' +
      '</div>';

    if (window.lucide) window.lucide.createIcons();

    root.querySelectorAll('[data-quick-go]').forEach(function (el) {
      el.onclick = function () { goTo(el.dataset.quickGo); };
    });
    const cardH3 = document.getElementById('card-h3');
    if (cardH3) cardH3.onclick = function () { goTo('jadwal'); };

    async function loadSummary(force) {
      const tugas = [
        { key: 'Surat',    action: C.isSekretaris() ? 'list-all' : 'list-mine',               ck: 'dash_surat' },
        { key: 'Proposal', action: C.isSekretaris() ? 'list-proposal-all' : 'list-proposal-mine', ck: 'dash_prop' },
        { key: 'LPJ',      action: C.isSekretaris() ? 'list-lpj-all' : 'list-lpj-mine',       ck: 'dash_lpj' },
        { key: 'Dana',     action: C.isBendahara()  ? 'list-dana-all' : 'list-dana-mine',     ck: 'dash_dana' },
        { key: 'Konten',   action: C.isMedia()      ? 'list-konten-all' : 'list-konten-mine', ck: 'dash_konten' },
      ];

      const results = await Promise.allSettled(
        tugas.map(function (t) {
          return C.apiLoadCached(t.ck, t.action, {}, { forceRefresh: force, ttlMs: 120000 });
        }).concat([
          C.apiLoadCached('dash_h3', 'jadwal-count-upcoming', {}, { forceRefresh: force, ttlMs: 120000 }),
        ])
      );

      let totalProses = 0;
      let totalSelesai = 0;
      let totalAntri = 0;
      const breakdownHtml = [];

      tugas.forEach(function (t, idx) {
        const r = results[idx];
        const items = (r.status === 'fulfilled' && r.value && Array.isArray(r.value.data)) ? r.value.data : [];
        let p = 0;
        items.forEach(function (it) {
          if (isPendingStatus(it.status)) { totalProses++; p++; }
          if (isDoneStatus(it.status)) totalSelesai++;
          if (isActionNeededStatus(it.status)) totalAntri++;
        });
        breakdownHtml.push(
          '<div class="flex items-center justify-between py-1.5 border-b border-stone-100 last:border-0">' +
            '<span class="font-medium text-stone-700">' + t.key + '</span>' +
            '<span class="text-xs"><b class="text-[#0B3D52]">' + items.length + '</b> total' +
              (p > 0 ? ' • <span class="text-amber-600 font-semibold">' + p + ' aktif</span>' : '') +
            '</span>' +
          '</div>'
        );
      });

      const h3Res = results[tugas.length];
      const h3Count = (h3Res.status === 'fulfilled' && h3Res.value) ? Number(h3Res.value.count || 0) : 0;

      const elProses = document.getElementById('stat-proses');
      const elSelesai = document.getElementById('stat-selesai');
      const elH3 = document.getElementById('stat-h3');
      const elAntri = document.getElementById('stat-antri');
      const elBreak = document.getElementById('dash-breakdown');

      if (elProses) elProses.textContent = String(totalProses);
      if (elSelesai) elSelesai.textContent = String(totalSelesai);
      if (elH3) elH3.textContent = String(h3Count);
      if (elAntri) elAntri.textContent = String(totalAntri);
      if (elBreak) elBreak.innerHTML = breakdownHtml.join('');
    }

    document.getElementById('btn-ref-dash').onclick = function () { loadSummary(true); };
    loadSummary(false);
  }

  function quickTile(key, title, desc, icon) {
    return (
      '<button type="button" data-quick-go="' + key + '" class="text-left p-4 rounded-xl border border-stone-200 hover:border-[#0B3D52] hover:bg-[#eef5f9]/50 transition group">' +
        '<div class="w-9 h-9 rounded-xl bg-[#eef5f9] text-[#0B3D52] group-hover:bg-[#0B3D52] group-hover:text-white flex items-center justify-center mb-3 transition">' +
          '<i data-lucide="' + icon + '" class="w-4 h-4"></i>' +
        '</div>' +
        '<p class="text-sm font-bold text-stone-800">' + title + '</p>' +
        '<p class="text-[11px] text-stone-500 mt-0.5">' + desc + '</p>' +
      '</button>'
    );
  }

  /* ==========================================================================
   * 2. PROFIL & PENYAMPAIAN ASPIRASI
   * ========================================================================== */

  function renderProfil(root) {
    const user = C.getUser();
    const roles = C.getRoles();
    const isPsdm = C.isPsdm();

    const filledCount = [user && user.nim, user && user.name, user && user.email, user && user.username, roles.length > 0].filter(Boolean).length;
    const pct = Math.round((filledCount / 5) * 100);

    root.innerHTML =
      '<div class="mb-6">' +
        '<h1 class="text-2xl font-bold text-[#0B3D52]">Profil Anggota & Aspirasi</h1>' +
        '<p class="text-sm text-stone-500 mt-1">Informasi identitas keanggotaan, peran jabatan, serta saluran aspirasi HIMA HKI.</p>' +
      '</div>' +

      '<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">' +
        '<div class="lg:col-span-2 bg-white rounded-2xl border border-stone-200/80 shadow-sm p-6">' +
          '<div class="flex items-center gap-4 pb-5 border-b border-stone-100">' +
            '<div class="w-14 h-14 rounded-2xl bg-[#0B3D52] text-[#e5c98a] flex items-center justify-center text-xl font-bold">' +
              C.escapeHtml((user && user.name ? user.name.charAt(0) : 'A').toUpperCase()) +
            '</div>' +
            '<div>' +
              '<h2 class="text-lg font-bold text-stone-800">' + C.escapeHtml(user ? user.name : '-') + '</h2>' +
              '<p class="text-xs text-stone-500">Username: <b>@' + C.escapeHtml(user ? user.username : '-') + '</b></p>' +
            '</div>' +
          '</div>' +

          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4 py-5 text-sm">' +
            infoRow('Nomor Induk Mahasiswa (NIM)', user ? user.nim : '-') +
            infoRow('Email Terdaftar', user ? user.email : '-') +
            infoRow('Status Keanggotaan', 'Aktif') +
            infoRow('Kelengkapan Profil', pct + '% Lengkap') +
          '</div>' +

          '<div class="w-full bg-stone-100 rounded-full h-2 mb-5 overflow-hidden">' +
            '<div class="bg-emerald-600 h-2 rounded-full" style="width:' + pct + '%"></div>' +
          '</div>' +

          '<div>' +
            '<p class="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2">Role / Jabatan Aktif di Portal</p>' +
            '<div class="flex flex-wrap gap-2">' +
              (roles.length
                ? roles.map(function (r) {
                    return '<span class="px-3 py-1 rounded-full text-xs font-semibold bg-[#eef5f9] text-[#0B3D52] border border-[#cde0ec]">' + C.escapeHtml(r) + '</span>';
                  }).join('')
                : '<span class="text-xs text-stone-400">Anggota</span>') +
            '</div>' +
          '</div>' +

          '<div class="mt-6 p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900">' +
            '<b>Catatan Keamanan Akun:</b> Jika Anda ingin mengganti password atau mengalami kendala login, silakan hubungi langsung Admin Pengelola Web / Departemen PSDM.' +
          '</div>' +
        '</div>' +

        '<div class="space-y-4">' +
          '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-5">' +
            '<h3 class="text-sm font-bold text-[#0B3D52] flex items-center gap-2 mb-2">' +
              '<i data-lucide="message-square-heart" class="w-4 h-4 text-[#b8954a]"></i> Penyampaian Aspirasi' +
            '</h3>' +
            '<p class="text-xs text-stone-500 mb-4">Sampaikan saran, masukan, atau aspirasi demi kemajuan HIMA HKI Kabinet Al-Hikam.</p>' +
            '<div id="aspirasi-box" class="text-xs text-stone-400">Memuat tautan aspirasi...</div>' +
          '</div>' +

          '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-5">' +
            '<h3 class="text-sm font-bold text-[#0B3D52] mb-2">Pintasan Cepat Profil</h3>' +
            '<div class="space-y-2">' +
              '<button type="button" id="prof-go-sert" class="w-full text-left px-3.5 py-2.5 rounded-xl bg-stone-50 hover:bg-[#eef5f9] text-xs font-semibold text-[#0B3D52] transition">Sertifikat & Riwayat Kepanitiaan →</button>' +
              '<button type="button" id="prof-go-jdw" class="w-full text-left px-3.5 py-2.5 rounded-xl bg-stone-50 hover:bg-[#eef5f9] text-xs font-semibold text-[#0B3D52] transition">Jadwal Kegiatan HIMA →</button>' +
              (isPsdm
                ? '<button type="button" id="prof-go-keg" class="w-full text-left px-3.5 py-2.5 rounded-xl bg-[#eef5f9] hover:bg-[#dceaf2] text-xs font-semibold text-[#0B3D52] transition">Kelola Kegiatan Sertifikat (Admin PSDM) →</button>'
                : '') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    if (window.lucide) window.lucide.createIcons();

    document.getElementById('prof-go-sert').onclick = function () { goTo('sertifikat'); };
    document.getElementById('prof-go-jdw').onclick = function () { goTo('jadwal'); };
    const btnKeg = document.getElementById('prof-go-keg');
    if (btnKeg) btnKeg.onclick = function () { goTo('kelola-kegiatan'); };

    async function loadAspirasi() {
      const box = document.getElementById('aspirasi-box');
      if (!box) return;
      try {
        const res = await C.apiPost('get-aspirasi-url', {});
        const url = String((res.data && res.data.url) || res.url || '').trim();
        let html = '';
        if (url) {
          html += '<a href="' + C.escapeHtml(url) + '" target="_blank" rel="noopener" class="block w-full text-center px-4 py-2.5 rounded-xl text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition mb-3">Buka Formulir Aspirasi</a>';
        } else {
          html += '<p class="text-xs text-stone-400 italic mb-3">Tautan formulir aspirasi belum diatur oleh Admin PSDM.</p>';
        }
        if (isPsdm) {
          html +=
            '<form id="form-aspirasi" class="pt-3 border-t border-stone-100 space-y-2">' +
              '<label class="block text-[11px] font-bold text-[#0B3D52]">Atur Link Form Aspirasi (Admin PSDM)</label>' +
              '<input type="url" name="url" value="' + C.escapeHtml(url) + '" placeholder="https://docs.google.com/forms/..." class="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs" />' +
              '<div class="flex gap-2">' +
                '<button type="submit" id="btn-save-asp" class="flex-1 px-3 py-2 rounded-xl text-xs font-semibold bg-[#0B3D52] text-white">Simpan Link</button>' +
                (url ? '<button type="button" id="btn-del-asp" class="px-3 py-2 rounded-xl text-xs font-semibold bg-red-50 text-red-600">Hapus</button>' : '') +
              '</div>' +
            '</form>';
        }
        box.innerHTML = html;

        if (isPsdm) {
          document.getElementById('form-aspirasi').onsubmit = async function (e) {
            e.preventDefault();
            const btn = document.getElementById('btn-save-asp');
            try {
              C.setBtnLoading(btn, true, 'Menyimpan...');
              await C.apiPost('save-aspirasi-url', { url: this.url.value.trim() });
              C.showToast('Tautan Form Aspirasi disimpan.', 'success');
              loadAspirasi();
            } catch (err) {
              C.showToast(err.message, 'error');
              C.setBtnLoading(btn, false);
            }
          };
          const delBtn = document.getElementById('btn-del-asp');
          if (delBtn) {
            delBtn.onclick = async function () {
              if (!confirm('Hapus tautan Form Aspirasi?')) return;
              try {
                await C.apiPost('delete-aspirasi-url', {});
                C.showToast('Tautan Aspirasi dihapus.', 'success');
                loadAspirasi();
              } catch (err) { C.showToast(err.message, 'error'); }
            };
          }
        }
      } catch (err) {
        box.innerHTML = '<p class="text-xs text-red-500">' + C.escapeHtml(err.message) + '</p>';
      }
    }

    loadAspirasi();
  }

  function infoRow(label, val) {
    return (
      '<div class="p-3 rounded-xl bg-stone-50 border border-stone-200/70">' +
        '<p class="text-[11px] font-semibold text-stone-400">' + C.escapeHtml(label) + '</p>' +
        '<p class="text-sm font-bold text-stone-800 mt-0.5 break-all">' + C.escapeHtml(val || '-') + '</p>' +
      '</div>'
    );
  }

  /* ==========================================================================
   * 3. SERTIFIKAT & KEPANITIAAN (ANGGOTA + PANEL ADMIN PSDM)
   * ========================================================================== */

  function renderSertifikat(root) {
    const isPsdm = C.isPsdm();
    let mode = isPsdm ? 'admin' : 'mine';
    let myItems = [];
    let mySummary = { jumlah_kepanitiaan: 0, total_poin: 0 };
    let allItems = [];
    let searchQ = '';

    root.innerHTML =
      '<div class="flex flex-wrap items-start justify-between gap-4 mb-6">' +
        '<div>' +
          '<h1 class="text-2xl font-bold text-[#0B3D52]">Sertifikat & Kepanitiaan</h1>' +
          '<p class="text-sm text-stone-500 mt-1">Pantau poin kepanitiaan, penuhi 2 syarat Google Form, dan unduh sertifikat resmi dari Google Drive.</p>' +
        '</div>' +
        '<div class="flex flex-wrap items-center gap-2">' +
          (isPsdm
            ? '<button id="btn-go-kegiatan" class="px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[#b8954a] text-white hover:bg-[#9a7a3a] transition">Kelola Kegiatan & Form</button>' +
              '<button id="btn-add-panitia" class="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A] transition">+ Tambah Panitia</button>'
            : '') +
          '<button id="btn-ref-sert" class="px-3.5 py-2.5 rounded-xl text-xs font-medium bg-white border border-stone-200 text-stone-700 hover:bg-stone-50 transition">Muat Ulang</button>' +
        '</div>' +
      '</div>' +

      (isPsdm
        ? '<div class="flex items-center gap-2 mb-5">' +
            '<button id="tab-sert-admin" class="px-4 py-2 rounded-xl text-xs font-bold transition"></button>' +
            '<button id="tab-sert-mine" class="px-4 py-2 rounded-xl text-xs font-bold transition"></button>' +
          '</div>'
        : '') +

      '<div id="sert-content" class="text-sm text-stone-400 py-10 text-center">Memuat data kepanitiaan...</div>';

    function syncTabs() {
      const tAdm = document.getElementById('tab-sert-admin');
      const tMine = document.getElementById('tab-sert-mine');
      if (tAdm) {
        tAdm.textContent = 'Panel Admin PSDM (Semua Panitia)';
        tAdm.className = 'px-4 py-2 rounded-xl text-xs font-bold transition ' +
          (mode === 'admin' ? 'bg-[#0B3D52] text-white' : 'bg-white border border-stone-200 text-stone-600');
      }
      if (tMine) {
        tMine.textContent = 'Kepanitiaan Saya';
        tMine.className = 'px-4 py-2 rounded-xl text-xs font-bold transition ' +
          (mode === 'mine' ? 'bg-[#0B3D52] text-white' : 'bg-white border border-stone-200 text-stone-600');
      }
    }

    function drawMine() {
      const box = document.getElementById('sert-content');
      if (!box) return;

      const headerCards =
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 text-left">' +
          '<div class="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">' +
            '<p class="text-xs font-semibold text-stone-500">Total Kepanitiaan Diikuti</p>' +
            '<p class="text-3xl font-bold text-[#0B3D52] mt-1">' + mySummary.jumlah_kepanitiaan + '</p>' +
          '</div>' +
          '<div class="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">' +
            '<p class="text-xs font-semibold text-stone-500">Akumulasi Poin Kepanitiaan</p>' +
            '<p class="text-3xl font-bold text-emerald-700 mt-1">' + mySummary.total_poin + ' <span class="text-sm font-medium text-stone-400">Poin</span></p>' +
          '</div>' +
        '</div>';

      if (myItems.length === 0) {
        box.innerHTML = headerCards + '<div class="bg-white rounded-2xl border border-stone-200 p-10 text-center text-stone-400">Belum ada riwayat kepanitiaan tercatat atas NIM Anda.</div>';
        return;
      }

      const cards = myItems.map(function (it) {
        const reqs = Array.isArray(it.persyaratan) ? it.persyaratan : [];
        const reqHtml = reqs.map(function (r) {
          const done = r.status === 'selesai';
          return (
            '<div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border ' + (done ? 'bg-emerald-50/70 border-emerald-200' : 'bg-amber-50/60 border-amber-200') + '">' +
              '<div class="flex items-center gap-2">' +
                '<span class="w-2 h-2 rounded-full ' + (done ? 'bg-emerald-600' : 'bg-amber-500') + '"></span>' +
                '<span class="text-xs font-semibold ' + (done ? 'text-emerald-800' : 'text-amber-900') + '">' + C.escapeHtml(r.label) + '</span>' +
              '</div>' +
              '<div class="flex items-center gap-2">' +
                '<span class="text-[11px] font-bold ' + (done ? 'text-emerald-700' : 'text-amber-700') + '">' + (done ? 'Selesai' : 'Belum Diisi') + '</span>' +
                (!done && r.formUrl
                  ? '<a href="' + C.escapeHtml(r.formUrl) + '" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A]">Isi Form</a>'
                  : '') +
              '</div>' +
            '</div>'
          );
        }).join('');

        let sertBtn = '';
        if (!it.sertifikat) {
          sertBtn = '<span class="text-xs text-stone-400 italic">Sertifikat belum diunggah oleh Admin PSDM.</span>';
        } else if (it.sertifikat_terbuka) {
          sertBtn =
            '<div class="flex flex-wrap gap-2">' +
              '<a href="' + C.escapeHtml(C.getDriveViewUrl(it.sertifikat)) + '" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#eef5f9] text-[#0B3D52] hover:bg-[#dceaf2]">Lihat Sertifikat</a>' +
              '<a href="' + C.escapeHtml(C.getDriveDownloadUrl(it.sertifikat)) + '" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800">Unduh PDF</a>' +
            '</div>';
        } else {
          sertBtn = '<span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-stone-100 text-stone-600">Terkunci — Selesaikan 2 persyaratan di atas lalu klik Muat Ulang</span>';
        }

        return (
          '<div class="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm text-left">' +
            '<div class="flex flex-wrap items-start justify-between gap-3 mb-3">' +
              '<div>' +
                '<span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#eef5f9] text-[#0B3D52]">' + C.escapeHtml(it.tahun || '-') + '</span>' +
                '<h3 class="text-base font-bold text-stone-800 mt-1.5">' + C.escapeHtml(it.kepanitiaan) + '</h3>' +
                '<p class="text-xs text-stone-500 mt-0.5">Divisi: <b>' + C.escapeHtml(it.divisi) + '</b> • Jabatan: <b>' + C.escapeHtml(it.jabatan) + '</b></p>' +
              '</div>' +
              '<div class="text-right">' +
                '<span class="text-xs text-stone-400 block">Poin</span>' +
                '<span class="text-xl font-bold text-emerald-700">' + C.escapeHtml(it.poin) + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="space-y-2 mb-4">' + reqHtml + '</div>' +
            '<div class="pt-3 border-t border-stone-100 flex items-center justify-between">' + sertBtn + '</div>' +
          '</div>'
        );
      }).join('');

      box.innerHTML = headerCards + '<div class="grid grid-cols-1 md:grid-cols-2 gap-4">' + cards + '</div>';
    }

    function drawAdmin() {
      const box = document.getElementById('sert-content');
      if (!box) return;

      const filtered = allItems.filter(function (it) {
        const q = searchQ.trim().toLowerCase();
        if (!q) return true;
        return [it.nim, it.nama, it.kepanitiaan, it.divisi, it.jabatan, it.tahun].join(' ').toLowerCase().indexOf(q) !== -1;
      });

      box.innerHTML =
        '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-5 text-left">' +
          '<div class="flex flex-wrap items-center justify-between gap-3 mb-4">' +
            '<p class="text-xs font-semibold text-stone-500">Menampilkan <b>' + filtered.length + '</b> dari ' + allItems.length + ' data kepanitiaan</p>' +
            '<input id="search-adm-sert" type="text" value="' + C.escapeHtml(searchQ) + '" placeholder="Cari NIM, nama, kegiatan, divisi..." class="px-3.5 py-2 rounded-xl border border-stone-200 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-[#0B3D52]" />' +
          '</div>' +
          (filtered.length === 0
            ? '<p class="text-center text-stone-400 py-8">Belum ada data panitia.</p>'
            : '<div class="overflow-x-auto"><table class="w-full text-left text-xs">' +
                '<thead><tr class="border-b border-stone-200 text-stone-500 uppercase">' +
                  '<th class="py-2.5 pr-3">Anggota</th>' +
                  '<th class="py-2.5 pr-3">Kegiatan</th>' +
                  '<th class="py-2.5 pr-3">Divisi / Jabatan</th>' +
                  '<th class="py-2.5 pr-3">Poin</th>' +
                  '<th class="py-2.5 pr-3">Sertifikat</th>' +
                  '<th class="py-2.5 text-right">Aksi</th>' +
                '</tr></thead>' +
                '<tbody class="divide-y divide-stone-100">' +
                filtered.map(function (it, idx) {
                  return (
                    '<tr class="hover:bg-stone-50">' +
                      '<td class="py-3 pr-3"><b class="text-stone-800 block">' + C.escapeHtml(it.nama) + '</b><span class="text-stone-400">' + C.escapeHtml(it.nim) + '</span></td>' +
                      '<td class="py-3 pr-3"><b class="text-stone-700 block">' + C.escapeHtml(it.kepanitiaan) + '</b><span class="text-stone-400">' + C.escapeHtml(it.tahun) + '</span></td>' +
                      '<td class="py-3 pr-3">' + C.escapeHtml(it.divisi) + '<br><span class="text-stone-500">' + C.escapeHtml(it.jabatan) + '</span></td>' +
                      '<td class="py-3 pr-3 font-bold text-emerald-700">' + C.escapeHtml(it.poin) + '</td>' +
                      '<td class="py-3 pr-3">' +
                        (it.sertifikat
                          ? '<a href="' + C.escapeHtml(C.getDriveViewUrl(it.sertifikat)) + '" target="_blank" rel="noopener" class="text-emerald-700 font-semibold underline">Sudah Ada</a>'
                          : '<span class="text-amber-600 font-medium">Belum diunggah</span>') +
                      '</td>' +
                      '<td class="py-3 text-right">' +
                        '<button type="button" data-up-sert="' + idx + '" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A]">' +
                          (it.sertifikat ? 'Ganti PDF' : 'Upload PDF') +
                        '</button>' +
                      '</td>' +
                    '</tr>'
                  );
                }).join('') +
                '</tbody></table></div>') +
        '</div>';

      const sInput = document.getElementById('search-adm-sert');
      if (sInput) {
        sInput.oninput = function (e) { searchQ = e.target.value; drawAdmin(); };
        sInput.focus();
        sInput.setSelectionRange(sInput.value.length, sInput.value.length);
      }

      box.querySelectorAll('[data-up-sert]').forEach(function (btn) {
        btn.onclick = function () {
          const target = filtered[Number(btn.dataset.upSert)];
          if (target) openUploadSertModal(target);
        };
      });
    }

    function openUploadSertModal(target) {
      C.openModal(
        'Upload Sertifikat ke Google Drive',
        '<form id="form-up-sert" class="space-y-4">' +
          '<div class="p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs">' +
            '<p><b>Penerima:</b> ' + C.escapeHtml(target.nama) + ' (' + C.escapeHtml(target.nim) + ')</p>' +
            '<p class="mt-1"><b>Kegiatan:</b> ' + C.escapeHtml(target.kepanitiaan) + '</p>' +
          '</div>' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">File Sertifikat (PDF/Gambar, Maks. ' + APP_CONFIG.MAX_FILE_SIZE_MB + ' MB) *</label>' +
            '<input type="file" name="file" required accept=".pdf,image/*" class="w-full text-sm text-stone-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#eef5f9] file:text-[#0B3D52]" />' +
          '</div>' +
          '<div class="flex justify-end gap-2 pt-2">' +
            '<button type="button" onclick="AppCore.closeModal()" class="px-4 py-2 rounded-xl text-sm bg-stone-100">Batal</button>' +
            '<button type="submit" id="btn-submit-sert" class="px-5 py-2 rounded-xl text-sm font-semibold bg-emerald-700 text-white">Upload & Kirim Notifikasi</button>' +
          '</div>' +
        '</form>',
        'max-w-md'
      );

      document.getElementById('form-up-sert').onsubmit = async function (e) {
        e.preventDefault();
        const btn = document.getElementById('btn-submit-sert');
        const file = this.file.files[0];
        try {
          C.setBtnLoading(btn, true, 'Mengunggah...');
          const fp = await C.prepareFilePayload(file);
          await C.apiPost('upload-sertifikat', {
            nim: target.nim,
            idKegiatan: target.id_kegiatan,
            fileData: fp.fileData,
            fileName: fp.fileName,
            mimeType: fp.mimeType,
          }, { timeoutMs: 120000 });
          C.clearCache('sert_');
          C.closeModal();
          C.showToast('Sertifikat berhasil diunggah & email notifikasi dikirim!', 'success');
          loadData(true);
        } catch (err) {
          C.showToast(err.message, 'error');
          C.setBtnLoading(btn, false);
        }
      };
    }

    async function openTambahPanitiaModal() {
      let kegiatanList = [];
      try {
        const res = await C.apiLoadCached('kegiatan_list', 'list-kegiatan', {});
        kegiatanList = res.data || [];
      } catch (err) {
        C.showToast('Gagal memuat daftar kegiatan: ' + err.message, 'error');
        return;
      }

      if (kegiatanList.length === 0) {
        C.showToast('Belum ada kegiatan. Tambahkan dulu di menu Kelola Kegiatan.', 'error');
        return;
      }

      const kegOpts = kegiatanList.map(function (k) {
        return '<option value="' + C.escapeHtml(k.id_kegiatan) + '">' + C.escapeHtml(k.kepanitiaan) + '</option>';
      }).join('');

      C.openModal(
        'Tambah Anggota Panitia',
        '<form id="form-add-panitia" class="space-y-4">' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">NIM Anggota *</label>' +
            '<div class="flex gap-2">' +
              '<input type="text" name="nim" id="inp-pan-nim" required placeholder="Contoh: 2024.03.3446" class="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm" />' +
              '<button type="button" id="btn-cek-pan" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#eef5f9] text-[#0B3D52]">Cek NIM</button>' +
            '</div>' +
            '<p id="pan-cek-info" class="text-xs mt-1 text-stone-400"></p>' +
          '</div>' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">Pilih Kegiatan *</label>' +
            '<select name="idKegiatan" required class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white">' + kegOpts + '</select>' +
          '</div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
            '<div>' +
              '<label class="block text-xs font-semibold text-stone-700 mb-1">Divisi *</label>' +
              '<input type="text" name="divisi" required placeholder="Misal: Acara" class="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm" />' +
            '</div>' +
            '<div>' +
              '<label class="block text-xs font-semibold text-stone-700 mb-1">Jabatan *</label>' +
              '<input type="text" name="jabatan" required placeholder="Misal: Koordinator" class="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm" />' +
            '</div>' +
            '<div>' +
              '<label class="block text-xs font-semibold text-stone-700 mb-1">Tahun *</label>' +
              '<input type="text" name="tahun" required value="' + new Date().getFullYear() + '" class="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm" />' +
            '</div>' +
          '</div>' +
          '<div class="flex justify-end gap-2 pt-2">' +
            '<button type="button" onclick="AppCore.closeModal()" class="px-4 py-2 rounded-xl text-sm bg-stone-100">Batal</button>' +
            '<button type="submit" id="btn-submit-pan" class="px-5 py-2 rounded-xl text-sm font-semibold bg-[#0B3D52] text-white">Simpan Panitia</button>' +
          '</div>' +
        '</form>',
        'max-w-lg'
      );

      document.getElementById('btn-cek-pan').onclick = async function () {
        const nim = document.getElementById('inp-pan-nim').value.trim();
        const info = document.getElementById('pan-cek-info');
        if (!nim) return;
        info.textContent = 'Memeriksa NIM...';
        info.className = 'text-xs mt-1 text-stone-500';
        try {
          const res = await C.apiPost('cek-anggota-panitia', { nim: nim });
          info.textContent = 'Ditemukan: ' + res.data.nama + ' (Status: ' + res.data.status + ')';
          info.className = 'text-xs mt-1 text-emerald-700 font-semibold';
        } catch (err) {
          info.textContent = err.message;
          info.className = 'text-xs mt-1 text-red-600 font-semibold';
        }
      };

      document.getElementById('form-add-panitia').onsubmit = async function (e) {
        e.preventDefault();
        const btn = document.getElementById('btn-submit-pan');
        try {
          C.setBtnLoading(btn, true, 'Menyimpan...');
          await C.apiPost('add-panitia', {
            nim: this.nim.value.trim(),
            idKegiatan: this.idKegiatan.value,
            divisi: this.divisi.value.trim(),
            jabatan: this.jabatan.value.trim(),
            tahun: this.tahun.value.trim(),
          });
          C.clearCache('sert_');
          C.closeModal();
          C.showToast('Anggota panitia berhasil ditambahkan!', 'success');
          loadData(true);
        } catch (err) {
          C.showToast(err.message, 'error');
          C.setBtnLoading(btn, false);
        }
      };
    }

    async function loadData(force) {
      syncTabs();
      const box = document.getElementById('sert-content');
      if (box && force) box.innerHTML = '<div class="py-10 text-center text-stone-400">Memuat ulang data...</div>';
      try {
        if (mode === 'admin' && isPsdm) {
          const res = await C.apiLoadCached('sert_all', 'list-kepanitiaan-all', {}, { forceRefresh: force });
          allItems = res.data || [];
          drawAdmin();
        } else {
          const res = await C.apiLoadCached('sert_mine', 'list-kepanitiaan-mine', {}, { forceRefresh: force });
          myItems = res.data || [];
          mySummary = res.summary || { jumlah_kepanitiaan: myItems.length, total_poin: 0 };
          drawMine();
        }
      } catch (err) {
        if (box) box.innerHTML = '<div class="py-8 text-center text-red-500">' + C.escapeHtml(err.message) + '</div>';
      }
    }

    if (isPsdm) {
      document.getElementById('tab-sert-admin').onclick = function () { mode = 'admin'; loadData(false); };
      document.getElementById('tab-sert-mine').onclick = function () { mode = 'mine'; loadData(false); };
      document.getElementById('btn-go-kegiatan').onclick = function () { goTo('kelola-kegiatan'); };
      document.getElementById('btn-add-panitia').onclick = openTambahPanitiaModal;
    }
    document.getElementById('btn-ref-sert').onclick = function () { loadData(true); };
    loadData(false);
  }

  /* ==========================================================================
   * 4. KELOLA KEGIATAN & SYARAT GOOGLE FORM (KHUSUS ADMIN PSDM)
   * ========================================================================== */

  function extractFormIdIfUrl(val) {
    const s = String(val || '').trim();
    const m = s.match(/\/forms\/d\/([a-zA-Z0-9_-]+)/);
    return (m && m[1] !== 'e') ? m[1] : s;
  }

  function renderKelolaKegiatan(root) {
    if (!C.isPsdm()) {
      root.innerHTML = '<div class="bg-white rounded-2xl border border-red-200 p-8 text-center text-red-600 font-semibold">Halaman ini khusus untuk Admin PSDM.</div>';
      return;
    }

    let items = [];

    root.innerHTML =
      '<div class="flex flex-wrap items-start justify-between gap-4 mb-6">' +
        '<div>' +
          '<button id="btn-back-sert" class="text-xs font-semibold text-[#0B3D52] hover:underline mb-1">← Kembali ke Sertifikat & Kepanitiaan</button>' +
          '<h1 class="text-2xl font-bold text-[#0B3D52]">Kelola Kegiatan & Persyaratan Form</h1>' +
          '<p class="text-sm text-stone-500 mt-1">Atur daftar kepanitiaan dan 2 Google Form syarat pembuka kunci sertifikat.</p>' +
        '</div>' +
        '<button id="btn-new-keg" class="px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A]">+ Tambah Kegiatan</button>' +
      '</div>' +
      '<div id="list-kegiatan" class="text-sm text-stone-400 py-10 text-center">Memuat daftar kegiatan...</div>';

    function draw() {
      const box = document.getElementById('list-kegiatan');
      if (!box) return;
      if (items.length === 0) {
        box.innerHTML = '<div class="bg-white rounded-2xl border border-stone-200 p-10 text-center text-stone-400">Belum ada kegiatan terdaftar.</div>';
        return;
      }
      box.innerHTML = '<div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">' + items.map(function (k) {
        return (
          '<div class="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm flex flex-col justify-between">' +
            '<div>' +
              '<span class="text-[11px] font-mono text-stone-400">' + C.escapeHtml(k.id_kegiatan) + '</span>' +
              '<h3 class="text-base font-bold text-[#0B3D52] mt-0.5">' + C.escapeHtml(k.kepanitiaan) + '</h3>' +
              '<div class="mt-3 space-y-2 text-xs">' +
                '<div class="p-2.5 rounded-xl bg-stone-50 border border-stone-200">' +
                  '<p class="font-bold text-stone-700">1. ' + C.escapeHtml(k.persyaratan_1 || 'Persyaratan 1') + '</p>' +
                  '<p class="text-stone-500 truncate mt-0.5">ID Form: <code>' + C.escapeHtml(k.internal_form_id_1 || '-') + '</code></p>' +
                '</div>' +
                '<div class="p-2.5 rounded-xl bg-stone-50 border border-stone-200">' +
                  '<p class="font-bold text-stone-700">2. ' + C.escapeHtml(k.persyaratan_2 || 'Persyaratan 2') + '</p>' +
                  '<p class="text-stone-500 truncate mt-0.5">ID Form: <code>' + C.escapeHtml(k.internal_form_id_2 || '-') + '</code></p>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="flex justify-end gap-2 mt-4 pt-3 border-t border-stone-100">' +
              '<button type="button" data-edit-keg="' + C.escapeHtml(k.id_kegiatan) + '" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#eef5f9] text-[#0B3D52]">Edit</button>' +
              '<button type="button" data-del-keg="' + C.escapeHtml(k.id_kegiatan) + '" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-50 text-red-600">Hapus</button>' +
            '</div>' +
          '</div>'
        );
      }).join('') + '</div>';

      box.querySelectorAll('[data-edit-keg]').forEach(function (btn) {
        btn.onclick = function () {
          const k = items.find(function (x) { return x.id_kegiatan === btn.dataset.editKeg; });
          if (k) openFormModal(k);
        };
      });

      box.querySelectorAll('[data-del-keg]').forEach(function (btn) {
        btn.onclick = async function () {
          if (!confirm('Hapus kegiatan ini dari daftar?')) return;
          try {
            await C.apiPost('delete-kegiatan', { idKegiatan: btn.dataset.delKeg });
            C.clearCache('kegiatan_list');
            C.showToast('Kegiatan dihapus.', 'success');
            load(true);
          } catch (err) { C.showToast(err.message, 'error'); }
        };
      });
    }

    function openFormModal(existing) {
      const isEdit = Boolean(existing);
      const k = existing || {};
      C.openModal(
        isEdit ? 'Edit Kegiatan' : 'Tambah Kegiatan Baru',
        '<form id="form-keg" class="space-y-4">' +
          '<div class="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900">' +
            '<b>Tips ID Form Internal:</b> Buka Google Form sebagai editor, salin kode di antara <code>/forms/d/</code> dan <code>/edit</code> (bukan link pendek <code>forms.gle</code>). Akun Google pemilik Apps Script harus punya akses edit ke Form tersebut.' +
          '</div>' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">Nama Kegiatan / Kepanitiaan *</label>' +
            '<input type="text" name="kepanitiaan" required value="' + C.escapeHtml(k.kepanitiaan || '') + '" placeholder="Contoh: Seminar Before I Say Qobul" class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm" />' +
          '</div>' +
          '<div class="p-3 rounded-xl border border-stone-200 space-y-2.5">' +
            '<p class="text-xs font-bold text-[#0B3D52]">Persyaratan 1</p>' +
            '<input type="text" name="persyaratan1" value="' + C.escapeHtml(k.persyaratan_1 || '') + '" placeholder="Nama syarat (Misal: Form Evaluasi Panitia)" class="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs" />' +
            '<input type="url" name="linkForm1" value="' + C.escapeHtml(k.link_form_1 || '') + '" placeholder="Link publik Form 1 (untuk diisi anggota)" class="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs" />' +
            '<input type="text" name="internalFormId1" value="' + C.escapeHtml(k.internal_form_id_1 || '') + '" placeholder="ID Form Internal 1 (atau paste link editor)" class="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs" />' +
          '</div>' +
          '<div class="p-3 rounded-xl border border-stone-200 space-y-2.5">' +
            '<p class="text-xs font-bold text-[#0B3D52]">Persyaratan 2</p>' +
            '<input type="text" name="persyaratan2" value="' + C.escapeHtml(k.persyaratan_2 || '') + '" placeholder="Nama syarat (Misal: Form Kehadiran / Penilaian)" class="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs" />' +
            '<input type="url" name="linkForm2" value="' + C.escapeHtml(k.link_form_2 || '') + '" placeholder="Link publik Form 2 (untuk diisi anggota)" class="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs" />' +
            '<input type="text" name="internalFormId2" value="' + C.escapeHtml(k.internal_form_id_2 || '') + '" placeholder="ID Form Internal 2 (atau paste link editor)" class="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs" />' +
          '</div>' +
          '<div class="flex justify-end gap-2 pt-2">' +
            '<button type="button" onclick="AppCore.closeModal()" class="px-4 py-2 rounded-xl text-sm bg-stone-100">Batal</button>' +
            '<button type="submit" id="btn-save-keg" class="px-5 py-2 rounded-xl text-sm font-semibold bg-[#0B3D52] text-white">Simpan Kegiatan</button>' +
          '</div>' +
        '</form>',
        'max-w-lg'
      );

      document.getElementById('form-keg').onsubmit = async function (e) {
        e.preventDefault();
        const btn = document.getElementById('btn-save-keg');
        const payload = {
          kepanitiaan: this.kepanitiaan.value.trim(),
          persyaratan1: this.persyaratan1.value.trim(),
          linkForm1: this.linkForm1.value.trim(),
          internalFormId1: extractFormIdIfUrl(this.internalFormId1.value),
          persyaratan2: this.persyaratan2.value.trim(),
          linkForm2: this.linkForm2.value.trim(),
          internalFormId2: extractFormIdIfUrl(this.internalFormId2.value),
        };
        if (isEdit) payload.idKegiatan = k.id_kegiatan;
        try {
          C.setBtnLoading(btn, true, 'Menyimpan...');
          await C.apiPost(isEdit ? 'update-kegiatan' : 'create-kegiatan', payload);
          C.clearCache('kegiatan_list');
          C.clearCache('sert_');
          C.closeModal();
          C.showToast('Data kegiatan berhasil disimpan!', 'success');
          load(true);
        } catch (err) {
          C.showToast(err.message, 'error');
          C.setBtnLoading(btn, false);
        }
      };
    }

    async function load(force) {
      try {
        const res = await C.apiLoadCached('kegiatan_list', 'list-kegiatan', {}, { forceRefresh: force });
        items = res.data || [];
        draw();
      } catch (err) {
        const box = document.getElementById('list-kegiatan');
        if (box) box.innerHTML = '<div class="py-8 text-center text-red-500">' + C.escapeHtml(err.message) + '</div>';
      }
    }

    document.getElementById('btn-back-sert').onclick = function () { goTo('sertifikat'); };
    document.getElementById('btn-new-keg').onclick = function () { openFormModal(null); };
    load(false);
  }

  /* ==========================================================================
   * 5. JADWAL KEGIATAN (KALENDER BULANAN — 100% GOOGLE SHEETS)
   * ========================================================================== */

  function renderJadwal(root) {
    const canEdit = C.isSekretarisUmum();
    const today = new Date();
    let viewYear = today.getFullYear();
    let viewMonth = today.getMonth(); // 0..11
    let selectedDate = toYmd(today);
    let monthEvents = [];

    function toYmd(d) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return y + '-' + m + '-' + day;
    }

    function monthKey() {
      return viewYear + '-' + String(viewMonth + 1).padStart(2, '0');
    }

    root.innerHTML =
      '<div class="flex flex-wrap items-start justify-between gap-4 mb-6">' +
        '<div>' +
          '<h1 class="text-2xl font-bold text-[#0B3D52]">Jadwal Kegiatan HIMA HKI</h1>' +
          '<p class="text-sm text-stone-500 mt-1">Kalender agenda resmi organisasi dengan pengingat email otomatis H-3.</p>' +
        '</div>' +
        (canEdit
          ? '<button id="btn-new-jdw" class="px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A]">+ Tambah Jadwal</button>'
          : '') +
      '</div>' +

      '<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">' +
        '<div class="lg:col-span-2 bg-white rounded-2xl border border-stone-200/80 shadow-sm p-5">' +
          '<div class="flex items-center justify-between mb-4">' +
            '<button id="btn-prev-m" class="px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-semibold hover:bg-stone-50">← Sebelumnya</button>' +
            '<h2 id="cal-month-label" class="text-base font-bold text-[#0B3D52]"></h2>' +
            '<button id="btn-next-m" class="px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-semibold hover:bg-stone-50">Berikutnya →</button>' +
          '</div>' +
          '<div class="grid grid-cols-7 text-center text-[11px] font-bold text-stone-400 uppercase mb-2">' +
            '<div>Min</div><div>Sen</div><div>Sel</div><div>Rab</div><div>Kam</div><div>Jum</div><div>Sab</div>' +
          '</div>' +
          '<div id="cal-grid" class="grid grid-cols-7 gap-1.5"></div>' +
        '</div>' +

        '<div class="space-y-4">' +
          '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-5">' +
            '<h3 class="text-sm font-bold text-[#0B3D52] mb-1">Agenda Tanggal Terpilih</h3>' +
            '<p id="sel-date-label" class="text-xs text-stone-500 mb-3"></p>' +
            '<div id="day-events" class="space-y-2 text-xs text-stone-400">Memuat...</div>' +
          '</div>' +

          '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-5">' +
            '<h3 class="text-sm font-bold text-[#0B3D52] mb-3">Seluruh Agenda Bulan Ini</h3>' +
            '<div id="month-events-list" class="space-y-2 max-h-64 overflow-y-auto text-xs text-stone-400">Memuat...</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    function drawCalendar() {
      const monthNames = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
      const lbl = document.getElementById('cal-month-label');
      if (lbl) lbl.textContent = monthNames[viewMonth] + ' ' + viewYear;

      const grid = document.getElementById('cal-grid');
      if (!grid) return;

      const firstDay = new Date(viewYear, viewMonth, 1).getDay();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      const todayYmd = toYmd(new Date());

      const eventDates = {};
      monthEvents.forEach(function (ev) {
        eventDates[ev.tanggal] = (eventDates[ev.tanggal] || 0) + 1;
      });

      let html = '';
      for (let i = 0; i < firstDay; i++) {
        html += '<div class="h-12"></div>';
      }
      for (let d = 1; d <= daysInMonth; d++) {
        const ymd = viewYear + '-' + String(viewMonth + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        const isSel = ymd === selectedDate;
        const isToday = ymd === todayYmd;
        const count = eventDates[ymd] || 0;

        let cls = 'h-12 rounded-xl border flex flex-col items-center justify-center text-xs font-semibold transition cursor-pointer ';
        if (isSel) cls += 'bg-[#0B3D52] text-white border-[#0B3D52] shadow-sm';
        else if (isToday) cls += 'bg-[#eef5f9] text-[#0B3D52] border-[#0B3D52]/40';
        else cls += 'bg-white text-stone-700 border-stone-100 hover:bg-stone-50';

        html +=
          '<button type="button" data-pick-date="' + ymd + '" class="' + cls + '">' +
            '<span>' + d + '</span>' +
            (count > 0
              ? '<span class="w-1.5 h-1.5 rounded-full mt-0.5 ' + (isSel ? 'bg-[#e5c98a]' : 'bg-emerald-600') + '"></span>'
              : '<span class="h-1.5 mt-0.5"></span>') +
          '</button>';
      }
      grid.innerHTML = html;

      grid.querySelectorAll('[data-pick-date]').forEach(function (btn) {
        btn.onclick = function () {
          selectedDate = btn.dataset.pickDate;
          drawCalendar();
          drawEventLists();
        };
      });
    }

    function drawEventLists() {
      const selLbl = document.getElementById('sel-date-label');
      const dayBox = document.getElementById('day-events');
      const monthBox = document.getElementById('month-events-list');
      if (selLbl) selLbl.textContent = C.formatDate(selectedDate);

      const dayEvs = monthEvents.filter(function (ev) { return ev.tanggal === selectedDate; });
      if (dayBox) {
        dayBox.innerHTML = dayEvs.length === 0
          ? '<p class="text-xs text-stone-400 italic py-2">Tidak ada kegiatan pada tanggal ini.</p>'
          : dayEvs.map(renderEventCard).join('');
      }
      if (monthBox) {
        monthBox.innerHTML = monthEvents.length === 0
          ? '<p class="text-xs text-stone-400 italic py-2">Belum ada agenda di bulan ini.</p>'
          : monthEvents.map(renderEventCard).join('');
      }

      if (canEdit) {
        root.querySelectorAll('[data-edit-jdw]').forEach(function (btn) {
          btn.onclick = function () {
            const ev = monthEvents.find(function (x) { return x.id === btn.dataset.editJdw; });
            if (ev) openJadwalModal(ev);
          };
        });
        root.querySelectorAll('[data-del-jdw]').forEach(function (btn) {
          btn.onclick = async function () {
            if (!confirm('Hapus agenda kegiatan ini?')) return;
            try {
              await C.apiPost('jadwal-delete', { id: btn.dataset.delJdw });
              C.clearCache('jadwal_');
              C.clearCache('dash_h3');
              C.showToast('Jadwal berhasil dihapus.', 'success');
              loadMonth(true);
            } catch (err) { C.showToast(err.message, 'error'); }
          };
        });
      }
    }

    function renderEventCard(ev) {
      return (
        '<div class="p-3 rounded-xl bg-stone-50 border border-stone-200">' +
          '<div class="flex items-start justify-between gap-2">' +
            '<div class="min-w-0">' +
              '<p class="text-[11px] font-semibold text-emerald-700">' + C.formatDate(ev.tanggal) + '</p>' +
              '<p class="text-sm font-bold text-stone-800 mt-0.5">' + C.escapeHtml(ev.judul) + '</p>' +
              (ev.created_by_name ? '<p class="text-[10px] text-stone-400 mt-0.5">Oleh: ' + C.escapeHtml(ev.created_by_name) + '</p>' : '') +
            '</div>' +
            (canEdit
              ? '<div class="flex gap-1 flex-shrink-0">' +
                  '<button type="button" data-edit-jdw="' + C.escapeHtml(ev.id) + '" class="px-2 py-1 rounded-lg text-[11px] font-semibold bg-white border border-stone-200 text-[#0B3D52]">Edit</button>' +
                  '<button type="button" data-del-jdw="' + C.escapeHtml(ev.id) + '" class="px-2 py-1 rounded-lg text-[11px] font-semibold bg-red-50 text-red-600">Hapus</button>' +
                '</div>'
              : '') +
          '</div>' +
        '</div>'
      );
    }

    function openJadwalModal(existing) {
      const isEdit = Boolean(existing);
      C.openModal(
        isEdit ? 'Edit Jadwal Kegiatan' : 'Tambah Jadwal Kegiatan',
        '<form id="form-jdw" class="space-y-4">' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">Tanggal Kegiatan *</label>' +
            '<input type="date" name="tanggal" required value="' + C.escapeHtml(isEdit ? existing.tanggal : selectedDate) + '" class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm" />' +
          '</div>' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">Nama / Judul Kegiatan *</label>' +
            '<input type="text" name="judul" required value="' + C.escapeHtml(isEdit ? existing.judul : '') + '" placeholder="Contoh: Rapat Kerja Kabinet Al-Hikam" class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm" />' +
          '</div>' +
          '<div class="flex justify-end gap-2 pt-2">' +
            '<button type="button" onclick="AppCore.closeModal()" class="px-4 py-2 rounded-xl text-sm bg-stone-100">Batal</button>' +
            '<button type="submit" id="btn-save-jdw" class="px-5 py-2 rounded-xl text-sm font-semibold bg-[#0B3D52] text-white">Simpan Jadwal</button>' +
          '</div>' +
        '</form>',
        'max-w-md'
      );

      document.getElementById('form-jdw').onsubmit = async function (e) {
        e.preventDefault();
        const btn = document.getElementById('btn-save-jdw');
        const payload = { tanggal: this.tanggal.value, judul: this.judul.value.trim() };
        if (isEdit) payload.id = existing.id;
        try {
          C.setBtnLoading(btn, true, 'Menyimpan...');
          await C.apiPost(isEdit ? 'jadwal-update' : 'jadwal-create', payload);
          C.clearCache('jadwal_');
          C.clearCache('dash_h3');
          C.closeModal();
          C.showToast('Jadwal kegiatan berhasil disimpan!', 'success');
          loadMonth(true);
        } catch (err) {
          C.showToast(err.message, 'error');
          C.setBtnLoading(btn, false);
        }
      };
    }

    async function loadMonth(force) {
      const mk = monthKey();
      drawCalendar();
      try {
        const res = await C.apiLoadCached('jadwal_' + mk, 'jadwal-list-by-month', { month: mk }, {
          forceRefresh: force,
          onUpdate: function (fresh) { monthEvents = fresh.data || []; drawCalendar(); drawEventLists(); },
        });
        monthEvents = res.data || [];
        drawCalendar();
        drawEventLists();
      } catch (err) {
        C.showToast(err.message, 'error');
      }
    }

    document.getElementById('btn-prev-m').onclick = function () {
      viewMonth--;
      if (viewMonth < 0) { viewMonth = 11; viewYear--; }
      loadMonth(false);
    };
    document.getElementById('btn-next-m').onclick = function () {
      viewMonth++;
      if (viewMonth > 11) { viewMonth = 0; viewYear++; }
      loadMonth(false);
    };
    if (canEdit) {
      document.getElementById('btn-new-jdw').onclick = function () { openJadwalModal(null); };
    }
    loadMonth(false);
  }

  return {
    renderDashboard: renderDashboard,
    renderProfil: renderProfil,
    renderSertifikat: renderSertifikat,
    renderKelolaKegiatan: renderKelolaKegiatan,
    renderJadwal: renderJadwal,
  };
})();