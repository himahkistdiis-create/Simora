/* ============================================================================
 * FILE 3: modul-pengajuan.js
 * Halaman: Pengajuan Surat, Proposal, LPJ, Pengajuan Dana, dan Pengajuan Konten
 * Seluruh file diunggah langsung ke folder khusus di Google Drive via Apps Script.
 * ============================================================================ */

window.ModulPengajuan = (function () {
  const C = window.AppCore;

  /* Helper membuat header halaman & tombol refresh */
  function pageHeader(title, subtitle, extraBtnHtml) {
    return (
      '<div class="flex flex-wrap items-start justify-between gap-4 mb-6">' +
        '<div>' +
          '<h1 class="text-2xl font-bold text-[#0B3D52]">' + C.escapeHtml(title) + '</h1>' +
          '<p class="text-sm text-stone-500 mt-1">' + C.escapeHtml(subtitle) + '</p>' +
        '</div>' +
        '<div class="flex items-center gap-2">' + (extraBtnHtml || '') + '</div>' +
      '</div>'
    );
  }

  /* Helper search & filter status */
  function matchesFilter(text, statusVal, searchStr, statusFilter) {
    const q = String(searchStr || '').trim().toLowerCase();
    const sf = String(statusFilter || 'all').toLowerCase();
    const okQ = !q || String(text || '').toLowerCase().indexOf(q) !== -1;
    if (!okQ) return false;
    if (sf === 'all') return true;
    const st = String(statusVal || '').toLowerCase();
    if (sf === 'diajukan') return st === 'pending' || st === 'diajukan';
    if (sf === 'diproses') return st === 'processing' || st === 'diproses';
    if (sf === 'selesai')  return st === 'completed' || st === 'selesai' || st === 'diterima';
    if (sf === 'ditolak')  return st === 'rejected' || st === 'ditolak';
    return true;
  }

  /* ==========================================================================
   * 1. PENGAJUAN SURAT
   * ========================================================================== */

  function renderSurat(root) {
    const isAdmin = C.isSekretaris();
    const canSubmit = C.canSubmitSurat();
    let activeTab = isAdmin ? 'all' : 'mine';
    let currentItems = [];
    let searchQ = '';
    let statusFilter = 'all';

    root.innerHTML =
      pageHeader(
        'Pengajuan Surat',
        isAdmin
          ? 'Kelola pengajuan surat anggota, berikan nomor surat, dan unggah file final ke Google Drive.'
          : 'Ajukan permohonan surat resmi organisasi dan pantau status pemrosesannya.',
        (canSubmit
          ? '<button id="btn-new-surat" class="px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A] shadow-sm transition">+ Ajukan Surat</button>'
          : '') +
        '<button id="btn-ref-surat" class="px-3.5 py-2.5 rounded-xl text-sm font-medium bg-white border border-stone-200 text-stone-700 hover:bg-stone-50 transition">Muat Ulang</button>'
      ) +
      '<div id="tpl-surat"></div>' +
      '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-5">' +
        '<div class="flex flex-wrap items-center justify-between gap-3 mb-4">' +
          '<div class="flex items-center gap-2">' +
            (isAdmin
              ? '<span class="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#0B3D52] text-white">Seluruh Pengajuan Surat (Sekretaris)</span>'
              : '<span class="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#0B3D52] text-white">Riwayat Pengajuan Saya</span>') +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<input id="search-surat" type="text" placeholder="Cari judul / nomor / pemohon..." class="px-3 py-2 rounded-xl border border-stone-200 text-sm w-56 focus:outline-none focus:ring-2 focus:ring-[#0B3D52]" />' +
            '<select id="filter-surat" class="px-3 py-2 rounded-xl border border-stone-200 text-sm bg-white focus:outline-none">' +
              '<option value="all">Semua Status</option>' +
              '<option value="diajukan">Diajukan</option>' +
              '<option value="diproses">Diproses</option>' +
              '<option value="selesai">Selesai</option>' +
              '<option value="ditolak">Ditolak</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div id="list-surat" class="text-sm text-stone-400 py-8 text-center">Memuat data pengajuan surat...</div>' +
      '</div>';

    C.mountTemplateSection('tpl-surat', 'surat');

    function drawList() {
      const box = document.getElementById('list-surat');
      if (!box) return;
      const filtered = currentItems.filter(function (it) {
        const hay = [it.title, it.jenis_surat, it.nomor_surat, it.user && it.user.name, it.user && it.user.nim].join(' ');
        return matchesFilter(hay, it.status, searchQ, statusFilter);
      });
      if (filtered.length === 0) {
        box.innerHTML = '<div class="py-10 text-center text-stone-400">Belum ada pengajuan surat yang cocok.</div>';
        return;
      }
      box.innerHTML = '<div class="space-y-3">' + filtered.map(function (it) {
        return (
          '<div class="p-4 rounded-xl border border-stone-200 hover:border-[#0B3D52]/40 bg-stone-50/40 hover:bg-white transition cursor-pointer" data-open-surat="' + C.escapeHtml(it.id) + '">' +
            '<div class="flex flex-wrap items-start justify-between gap-3">' +
              '<div class="min-w-0 flex-1">' +
                '<div class="flex flex-wrap items-center gap-2 mb-1">' +
                  C.renderStatusBadge(it.status) +
                  (it.jenis_surat ? '<span class="text-xs px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 font-medium">' + C.escapeHtml(it.jenis_surat) + '</span>' : '') +
                  (it.nomor_surat ? '<span class="text-xs px-2 py-0.5 rounded-md bg-[#eef5f9] text-[#0B3D52] font-semibold">No: ' + C.escapeHtml(it.nomor_surat) + '</span>' : '') +
                '</div>' +
                '<h3 class="text-base font-bold text-stone-800">' + C.escapeHtml(it.title) + '</h3>' +
                '<p class="text-xs text-stone-500 mt-1">' +
                  (isAdmin ? 'Pemohon: <b>' + C.escapeHtml((it.user && it.user.name) || '-') + '</b> (' + C.escapeHtml((it.user && it.user.nim) || '-') + ') • ' : '') +
                  'Diajukan: ' + C.formatDateTime(it.created_at) +
                  (it.processed_by ? ' • Diproses oleh: ' + C.escapeHtml(it.processed_by) : '') +
                '</p>' +
              '</div>' +
              '<button type="button" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#eef5f9] text-[#0B3D52]">Lihat Detail</button>' +
            '</div>' +
          '</div>'
        );
      }).join('') + '</div>';

      box.querySelectorAll('[data-open-surat]').forEach(function (card) {
        card.onclick = function () {
          const item = currentItems.find(function (x) { return x.id === card.dataset.openSurat; });
          if (item) openSuratDetail(item);
        };
      });
    }

    async function loadData(force) {
      const action = activeTab === 'all' ? 'list-all' : 'list-mine';
      const cacheKey = 'surat_' + activeTab;
      try {
        const res = await C.apiLoadCached(cacheKey, action, {}, {
          forceRefresh: force,
          onUpdate: function (fresh) { currentItems = fresh.data || []; drawList(); },
        });
        currentItems = res.data || [];
        drawList();
      } catch (err) {
        const box = document.getElementById('list-surat');
        if (box) box.innerHTML = '<div class="py-8 text-center text-red-500">' + C.escapeHtml(err.message) + '</div>';
      }
    }

    function openSuratDetail(item) {
      const adminPanel = isAdmin
        ? (
          '<div class="mt-4 p-4 rounded-xl bg-[#eef5f9]/70 border border-[#cde0ec] space-y-4">' +
            '<h4 class="text-xs font-bold uppercase tracking-wider text-[#0B3D52]">Panel Pengelola (Sekretaris)</h4>' +
            '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' +
              '<div class="flex gap-2">' +
                '<select id="adm-surat-status" class="flex-1 px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm">' +
                  '<option value="pending"' + (item.status === 'pending' ? ' selected' : '') + '>Diajukan</option>' +
                  '<option value="processing"' + (item.status === 'processing' ? ' selected' : '') + '>Diproses</option>' +
                  '<option value="completed"' + (item.status === 'completed' ? ' selected' : '') + '>Selesai</option>' +
                  '<option value="rejected"' + (item.status === 'rejected' ? ' selected' : '') + '>Ditolak</option>' +
                '</select>' +
                '<button id="btn-save-surat-status" class="px-3 py-2 rounded-xl text-xs font-semibold bg-[#0B3D52] text-white">Simpan Status</button>' +
              '</div>' +
              '<div class="flex gap-2">' +
                '<input id="adm-surat-nomor" type="text" value="' + C.escapeHtml(item.nomor_surat || '') + '" placeholder="Isi nomor surat..." class="flex-1 px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm" />' +
                '<button id="btn-save-surat-nomor" class="px-3 py-2 rounded-xl text-xs font-semibold bg-[#b8954a] text-white">Simpan No.</button>' +
              '</div>' +
            '</div>' +
            '<form id="form-surat-final" class="flex flex-wrap items-center gap-2 pt-2 border-t border-[#cde0ec]">' +
              '<input type="file" name="file" required accept=".pdf,.doc,.docx,image/*" class="flex-1 text-xs text-stone-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-white file:text-[#0B3D52] file:font-semibold" />' +
              '<button type="submit" id="btn-up-surat-final" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800">Upload File Final ke Drive</button>' +
            '</form>' +
          '</div>'
        ) : '';

      C.openModal(
        'Detail Pengajuan Surat',
        '<div class="space-y-3 text-sm">' +
          '<div class="flex flex-wrap items-center gap-2">' +
            C.renderStatusBadge(item.status) +
            (item.jenis_surat ? '<span class="px-2.5 py-1 rounded-full text-xs bg-stone-100 text-stone-700 font-medium">' + C.escapeHtml(item.jenis_surat) + '</span>' : '') +
          '</div>' +
          '<h3 class="text-lg font-bold text-[#0B3D52]">' + C.escapeHtml(item.title) + '</h3>' +
          '<div class="grid grid-cols-2 gap-2 text-xs bg-stone-50 p-3 rounded-xl border border-stone-200">' +
            '<div><span class="text-stone-400">Pemohon:</span><br><b>' + C.escapeHtml((item.user && item.user.name) || '-') + ' (' + C.escapeHtml((item.user && item.user.nim) || '-') + ')</b></div>' +
            '<div><span class="text-stone-400">Nomor Surat:</span><br><b>' + C.escapeHtml(item.nomor_surat || 'Belum diterbitkan') + '</b></div>' +
            '<div><span class="text-stone-400">Tanggal Ajuan:</span><br><b>' + C.formatDateTime(item.created_at) + '</b></div>' +
            '<div><span class="text-stone-400">Diproses Oleh:</span><br><b>' + C.escapeHtml(item.processed_by || '-') + '</b></div>' +
          '</div>' +
          '<div>' +
            '<p class="text-xs font-semibold text-stone-500 mb-1">Deskripsi / Keterangan:</p>' +
            '<p class="text-sm text-stone-700 whitespace-pre-wrap bg-stone-50 p-3 rounded-xl border border-stone-200">' + C.escapeHtml(item.description || '-') + '</p>' +
          '</div>' +
          '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' +
            '<div class="p-3 rounded-xl border border-stone-200">' +
              '<p class="text-xs font-bold text-stone-500 mb-1.5">Lampiran Pemohon</p>' +
              C.renderFileActions(item.file_request_path, item.file_request_name, 'Lampiran Surat') +
            '</div>' +
            '<div class="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40">' +
              '<p class="text-xs font-bold text-emerald-800 mb-1.5">File Final Surat</p>' +
              C.renderFileActions(item.file_response_path, item.file_response_name, 'Surat Final') +
            '</div>' +
          '</div>' +
          adminPanel +
          '<div id="notes-surat-box"></div>' +
        '</div>'
      );

      C.mountReviewNotes('notes-surat-box', 'surat', item.id);

      if (isAdmin) {
        document.getElementById('btn-save-surat-status').onclick = async function () {
          const btn = this;
          const status = document.getElementById('adm-surat-status').value;
          try {
            C.setBtnLoading(btn, true, '...');
            await C.apiPost('update-status', { submissionId: item.id, status: status });
            C.clearCache('surat_');
            C.clearCache('dash_');
            C.showToast('Status surat berhasil diperbarui.', 'success');
            C.closeModal();
            loadData(true);
          } catch (err) {
            C.showToast(err.message, 'error');
            C.setBtnLoading(btn, false);
          }
        };

        document.getElementById('btn-save-surat-nomor').onclick = async function () {
          const btn = this;
          const nomorSurat = document.getElementById('adm-surat-nomor').value.trim();
          try {
            C.setBtnLoading(btn, true, '...');
            await C.apiPost('set-nomor', { submissionId: item.id, nomorSurat: nomorSurat });
            C.clearCache('surat_');
            C.showToast('Nomor surat berhasil disimpan.', 'success');
            C.closeModal();
            loadData(true);
          } catch (err) {
            C.showToast(err.message, 'error');
            C.setBtnLoading(btn, false);
          }
        };

        document.getElementById('form-surat-final').onsubmit = async function (e) {
          e.preventDefault();
          const btn = document.getElementById('btn-up-surat-final');
          const file = this.file.files[0];
          try {
            C.setBtnLoading(btn, true, 'Mengunggah...');
            const fp = await C.prepareFilePayload(file);
            await C.apiPost('set-final-file', {
              submissionId: item.id,
              fileData: fp.fileData,
              fileName: fp.fileName,
              mimeType: fp.mimeType,
            }, { timeoutMs: 120000 });
            C.clearCache('surat_');
            C.clearCache('dash_');
            C.showToast('File final surat tersimpan di Google Drive!', 'success');
            C.closeModal();
            loadData(true);
          } catch (err) {
            C.showToast(err.message, 'error');
            C.setBtnLoading(btn, false);
          }
        };
      }
    }

    if (canSubmit) {
      document.getElementById('btn-new-surat').onclick = function () {
        const opts = APP_CONFIG.JENIS_SURAT_OPTIONS.map(function (o) {
          return '<option value="' + C.escapeHtml(o) + '">' + C.escapeHtml(o) + '</option>';
        }).join('');

        C.openModal(
          'Ajukan Surat Baru',
          '<form id="form-new-surat" class="space-y-4">' +
            '<div>' +
              '<label class="block text-xs font-semibold text-stone-700 mb-1">Jenis Surat *</label>' +
              '<select name="jenisSurat" required class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white">' + opts + '</select>' +
            '</div>' +
            '<div>' +
              '<label class="block text-xs font-semibold text-stone-700 mb-1">Judul / Perihal Surat *</label>' +
              '<input type="text" name="judul" required placeholder="Contoh: Surat Undangan Pemateri Seminar" class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm" />' +
            '</div>' +
            '<div>' +
              '<label class="block text-xs font-semibold text-stone-700 mb-1">Deskripsi / Rincian Kebutuhan *</label>' +
              '<textarea name="deskripsi" rows="3" required placeholder="Tuliskan detail tujuan, tanggal, atau penerima surat..." class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"></textarea>' +
            '</div>' +
            '<div>' +
              '<label class="block text-xs font-semibold text-stone-700 mb-1">Lampiran Draft / Berkas (Opsional, Maks. ' + APP_CONFIG.MAX_FILE_SIZE_MB + ' MB)</label>' +
              '<input type="file" name="file" class="w-full text-sm text-stone-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#eef5f9] file:text-[#0B3D52]" />' +
            '</div>' +
            '<div class="flex justify-end gap-2 pt-2">' +
              '<button type="button" onclick="AppCore.closeModal()" class="px-4 py-2 rounded-xl text-sm bg-stone-100 text-stone-700">Batal</button>' +
              '<button type="submit" id="btn-submit-surat" class="px-5 py-2 rounded-xl text-sm font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A]">Kirim Pengajuan</button>' +
            '</div>' +
          '</form>',
          'max-w-lg'
        );

        document.getElementById('form-new-surat').onsubmit = async function (e) {
          e.preventDefault();
          const btn = document.getElementById('btn-submit-surat');
          const file = this.file.files[0];
          const payload = {
            jenisSurat: this.jenisSurat.value,
            judul: this.judul.value.trim(),
            deskripsi: this.deskripsi.value.trim(),
          };
          try {
            C.setBtnLoading(btn, true, file ? 'Mengunggah ke Drive...' : 'Mengirim...');
            if (file) {
              const fp = await C.prepareFilePayload(file);
              payload.fileData = fp.fileData;
              payload.fileName = fp.fileName;
              payload.mimeType = fp.mimeType;
            }
            await C.apiPost('create', payload, { timeoutMs: 120000 });
            C.clearCache('surat_');
            C.clearCache('dash_');
            C.closeModal();
            C.showToast('Pengajuan surat berhasil dikirim!', 'success');
            loadData(true);
          } catch (err) {
            C.showToast(err.message, 'error');
            C.setBtnLoading(btn, false);
          }
        };
      };
    }

    document.getElementById('btn-ref-surat').onclick = function () { loadData(true); };
    document.getElementById('search-surat').oninput = function (e) { searchQ = e.target.value; drawList(); };
    document.getElementById('filter-surat').onchange = function (e) { statusFilter = e.target.value; drawList(); };
    loadData(false);
  }

  /* ==========================================================================
   * 2 & 3. PENGAJUAN PROPOSAL & PENYELESAIAN LPJ (MESIN BERSAMA YANG RAPI)
   * ========================================================================== */

  function renderDokumenModul(root, cfg) {
    const isAdmin = C.isSekretaris();
    let activeTab = isAdmin ? 'all' : 'mine';
    let currentItems = [];
    let searchQ = '';
    let statusFilter = 'all';

    root.innerHTML =
      pageHeader(
        cfg.title,
        cfg.subtitle,
        '<button id="btn-new-' + cfg.key + '" class="px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A] shadow-sm transition">+ ' + cfg.btnLabel + '</button>' +
        '<button id="btn-ref-' + cfg.key + '" class="px-3.5 py-2.5 rounded-xl text-sm font-medium bg-white border border-stone-200 text-stone-700 hover:bg-stone-50 transition">Muat Ulang</button>'
      ) +
      '<div id="tpl-' + cfg.key + '"></div>' +
      '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-5">' +
        '<div class="flex flex-wrap items-center justify-between gap-3 mb-4">' +
          '<div class="flex items-center gap-2">' +
            '<button id="tab-mine-' + cfg.key + '" class="px-3.5 py-1.5 rounded-xl text-xs font-bold transition"></button>' +
            (isAdmin ? '<button id="tab-all-' + cfg.key + '" class="px-3.5 py-1.5 rounded-xl text-xs font-bold transition"></button>' : '') +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<input id="search-' + cfg.key + '" type="text" placeholder="Cari kegiatan / nama..." class="px-3 py-2 rounded-xl border border-stone-200 text-sm w-52 focus:outline-none focus:ring-2 focus:ring-[#0B3D52]" />' +
            '<select id="filter-' + cfg.key + '" class="px-3 py-2 rounded-xl border border-stone-200 text-sm bg-white">' +
              '<option value="all">Semua Status</option>' +
              '<option value="diajukan">Diajukan</option>' +
              '<option value="diproses">Diproses</option>' +
              '<option value="selesai">Diterima</option>' +
              '<option value="ditolak">Ditolak</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div id="list-' + cfg.key + '" class="text-sm text-stone-400 py-8 text-center">Memuat data...</div>' +
      '</div>';

    C.mountTemplateSection('tpl-' + cfg.key, cfg.key);

    function syncTabs() {
      const tMine = document.getElementById('tab-mine-' + cfg.key);
      const tAll = document.getElementById('tab-all-' + cfg.key);
      if (tMine) {
        tMine.textContent = 'Riwayat Saya';
        tMine.className = 'px-3.5 py-1.5 rounded-xl text-xs font-bold transition ' +
          (activeTab === 'mine' ? 'bg-[#0B3D52] text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200');
      }
      if (tAll) {
        tAll.textContent = 'Seluruh ' + cfg.shortLabel + ' (Sekretaris)';
        tAll.className = 'px-3.5 py-1.5 rounded-xl text-xs font-bold transition ' +
          (activeTab === 'all' ? 'bg-[#0B3D52] text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200');
      }
    }

    function drawList() {
      const box = document.getElementById('list-' + cfg.key);
      if (!box) return;
      const filtered = currentItems.filter(function (it) {
        return matchesFilter([it.judulKegiatan, it.nama, it.nim].join(' '), it.status, searchQ, statusFilter);
      });
      if (filtered.length === 0) {
        box.innerHTML = '<div class="py-10 text-center text-stone-400">Belum ada data ' + cfg.shortLabel.toLowerCase() + '.</div>';
        return;
      }
      box.innerHTML = '<div class="space-y-3">' + filtered.map(function (it) {
        return (
          '<div class="p-4 rounded-xl border border-stone-200 hover:border-[#0B3D52]/40 bg-stone-50/40 hover:bg-white transition cursor-pointer" data-open-doc="' + C.escapeHtml(it.id) + '">' +
            '<div class="flex flex-wrap items-start justify-between gap-3">' +
              '<div class="min-w-0 flex-1">' +
                '<div class="flex items-center gap-2 mb-1">' + C.renderStatusBadge(it.status) + '</div>' +
                '<h3 class="text-base font-bold text-stone-800">' + C.escapeHtml(it.judulKegiatan) + '</h3>' +
                '<p class="text-xs text-stone-500 mt-1">' +
                  'Pengaju: <b>' + C.escapeHtml(it.nama || '-') + '</b> (' + C.escapeHtml(it.nim || '-') + ') • ' +
                  'Tanggal: ' + C.formatDateTime(it.tanggalPengajuan) +
                  (it.diprosesOleh ? ' • Diproses: ' + C.escapeHtml(it.diprosesOleh) : '') +
                '</p>' +
              '</div>' +
              '<button type="button" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#eef5f9] text-[#0B3D52]">Lihat Detail</button>' +
            '</div>' +
          '</div>'
        );
      }).join('') + '</div>';

      box.querySelectorAll('[data-open-doc]').forEach(function (card) {
        card.onclick = function () {
          const item = currentItems.find(function (x) { return x.id === card.dataset.openDoc; });
          if (item) openDetail(item);
        };
      });
    }

    async function loadData(force) {
      syncTabs();
      const action = activeTab === 'all' ? cfg.actionAll : cfg.actionMine;
      const cacheKey = cfg.key + '_' + activeTab;
      try {
        const res = await C.apiLoadCached(cacheKey, action, {}, {
          forceRefresh: force,
          onUpdate: function (fresh) { currentItems = fresh.data || []; drawList(); },
        });
        currentItems = res.data || [];
        drawList();
      } catch (err) {
        const box = document.getElementById('list-' + cfg.key);
        if (box) box.innerHTML = '<div class="py-8 text-center text-red-500">' + C.escapeHtml(err.message) + '</div>';
      }
    }

    function openDetail(item) {
      const mainFileUrl = item[cfg.fileField];
      const adminPanel = isAdmin
        ? (
          '<div class="mt-4 p-4 rounded-xl bg-[#eef5f9]/70 border border-[#cde0ec] space-y-3">' +
            '<h4 class="text-xs font-bold uppercase tracking-wider text-[#0B3D52]">Panel Pengelola (Sekretaris)</h4>' +
            '<div class="flex flex-wrap gap-2">' +
              '<select id="adm-doc-status" class="flex-1 px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm">' +
                ['Diajukan', 'Diproses', 'Diterima', 'Ditolak'].map(function (st) {
                  return '<option value="' + st + '"' + (item.status === st ? ' selected' : '') + '>' + st + '</option>';
                }).join('') +
              '</select>' +
              '<button id="btn-save-doc-status" class="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0B3D52] text-white">Simpan Status</button>' +
            '</div>' +
            '<form id="form-doc-final" class="flex flex-wrap items-center gap-2 pt-2 border-t border-[#cde0ec]">' +
              '<input type="file" name="file" required accept=".pdf,.doc,.docx" class="flex-1 text-xs text-stone-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-white file:text-[#0B3D52] file:font-semibold" />' +
              '<button type="submit" id="btn-up-doc-final" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800">Upload ' + cfg.shortLabel + ' Final</button>' +
            '</form>' +
          '</div>'
        ) : '';

      C.openModal(
        'Detail ' + cfg.shortLabel,
        '<div class="space-y-3 text-sm">' +
          '<div>' + C.renderStatusBadge(item.status) + '</div>' +
          '<h3 class="text-lg font-bold text-[#0B3D52]">' + C.escapeHtml(item.judulKegiatan) + '</h3>' +
          '<div class="grid grid-cols-2 gap-2 text-xs bg-stone-50 p-3 rounded-xl border border-stone-200">' +
            '<div><span class="text-stone-400">Pengaju:</span><br><b>' + C.escapeHtml(item.nama) + ' (' + C.escapeHtml(item.nim) + ')</b></div>' +
            '<div><span class="text-stone-400">Tanggal Unggah:</span><br><b>' + C.formatDateTime(item.tanggalPengajuan) + '</b></div>' +
            '<div><span class="text-stone-400">Diproses Oleh:</span><br><b>' + C.escapeHtml(item.diprosesOleh || '-') + '</b></div>' +
            '<div><span class="text-stone-400">' + cfg.doneDateLabel + ':</span><br><b>' + C.formatDateTime(item[cfg.doneDateField]) + '</b></div>' +
          '</div>' +
          '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' +
            '<div class="p-3 rounded-xl border border-stone-200">' +
              '<p class="text-xs font-bold text-stone-500 mb-1.5">File ' + cfg.shortLabel + ' Diajukan</p>' +
              C.renderFileActions(mainFileUrl, item.fileName, cfg.shortLabel) +
            '</div>' +
            '<div class="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40">' +
              '<p class="text-xs font-bold text-emerald-800 mb-1.5">File Final Disahkan</p>' +
              C.renderFileActions(item.fileFinal, item.fileFinalName, cfg.shortLabel + ' Final') +
            '</div>' +
          '</div>' +
          adminPanel +
          '<div id="notes-doc-box"></div>' +
        '</div>'
      );

      C.mountReviewNotes('notes-doc-box', cfg.key, item.id);

      if (isAdmin) {
        document.getElementById('btn-save-doc-status').onclick = async function () {
          const btn = this;
          const status = document.getElementById('adm-doc-status').value;
          try {
            C.setBtnLoading(btn, true, '...');
            const body = { status: status };
            body[cfg.idParam] = item.id;
            await C.apiPost(cfg.actionStatus, body);
            C.clearCache(cfg.key + '_');
            C.clearCache('dash_');
            C.showToast('Status ' + cfg.shortLabel + ' diperbarui.', 'success');
            C.closeModal();
            loadData(true);
          } catch (err) {
            C.showToast(err.message, 'error');
            C.setBtnLoading(btn, false);
          }
        };

        document.getElementById('form-doc-final').onsubmit = async function (e) {
          e.preventDefault();
          const btn = document.getElementById('btn-up-doc-final');
          const file = this.file.files[0];
          try {
            C.setBtnLoading(btn, true, 'Mengunggah...');
            const fp = await C.prepareFilePayload(file);
            const body = { fileData: fp.fileData, fileName: fp.fileName, mimeType: fp.mimeType };
            body[cfg.idParam] = item.id;
            await C.apiPost(cfg.actionFinal, body, { timeoutMs: 120000 });
            C.clearCache(cfg.key + '_');
            C.clearCache('dash_');
            C.showToast('File final berhasil disimpan ke Google Drive!', 'success');
            C.closeModal();
            loadData(true);
          } catch (err) {
            C.showToast(err.message, 'error');
            C.setBtnLoading(btn, false);
          }
        };
      }
    }

    document.getElementById('btn-new-' + cfg.key).onclick = function () {
      C.openModal(
        cfg.btnLabel,
        '<form id="form-new-doc" class="space-y-4">' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">Nama Kegiatan / Judul ' + cfg.shortLabel + ' *</label>' +
            '<input type="text" name="judulKegiatan" required placeholder="Contoh: Seminar Nasional HKI 2026" class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm" />' +
          '</div>' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">File ' + cfg.shortLabel + ' (PDF/DOCX, Maks. ' + APP_CONFIG.MAX_FILE_SIZE_MB + ' MB) *</label>' +
            '<input type="file" name="file" required accept=".pdf,.doc,.docx" class="w-full text-sm text-stone-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#eef5f9] file:text-[#0B3D52]" />' +
          '</div>' +
          '<div class="flex justify-end gap-2 pt-2">' +
            '<button type="button" onclick="AppCore.closeModal()" class="px-4 py-2 rounded-xl text-sm bg-stone-100 text-stone-700">Batal</button>' +
            '<button type="submit" id="btn-submit-doc" class="px-5 py-2 rounded-xl text-sm font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A]">Upload ke Google Drive</button>' +
          '</div>' +
        '</form>',
        'max-w-lg'
      );

      document.getElementById('form-new-doc').onsubmit = async function (e) {
        e.preventDefault();
        const btn = document.getElementById('btn-submit-doc');
        const judulKegiatan = this.judulKegiatan.value.trim();
        const file = this.file.files[0];
        try {
          C.setBtnLoading(btn, true, 'Mengunggah ke Drive...');
          const fp = await C.prepareFilePayload(file);
          await C.apiPost(cfg.actionUpload, {
            judulKegiatan: judulKegiatan,
            fileData: fp.fileData,
            fileName: fp.fileName,
            mimeType: fp.mimeType,
          }, { timeoutMs: 120000 });
          C.clearCache(cfg.key + '_');
          C.clearCache('dash_');
          C.closeModal();
          C.showToast(cfg.shortLabel + ' berhasil diunggah ke Google Drive!', 'success');
          loadData(true);
        } catch (err) {
          C.showToast(err.message, 'error');
          C.setBtnLoading(btn, false);
        }
      };
    };

    document.getElementById('tab-mine-' + cfg.key).onclick = function () { activeTab = 'mine'; loadData(false); };
    const tAllBtn = document.getElementById('tab-all-' + cfg.key);
    if (tAllBtn) tAllBtn.onclick = function () { activeTab = 'all'; loadData(false); };
    document.getElementById('btn-ref-' + cfg.key).onclick = function () { loadData(true); };
    document.getElementById('search-' + cfg.key).oninput = function (e) { searchQ = e.target.value; drawList(); };
    document.getElementById('filter-' + cfg.key).onchange = function (e) { statusFilter = e.target.value; drawList(); };
    loadData(false);
  }

  function renderProposal(root) {
    renderDokumenModul(root, {
      key: 'proposal',
      shortLabel: 'Proposal',
      title: 'Pengajuan Proposal',
      subtitle: 'Unggah draft proposal kegiatan ke Google Drive dan pantau persetujuan Sekretaris.',
      btnLabel: 'Upload Proposal',
      actionMine: 'list-proposal-mine',
      actionAll: 'list-proposal-all',
      actionUpload: 'upload-proposal',
      actionStatus: 'update-proposal-status',
      actionFinal: 'upload-proposal-final',
      idParam: 'proposalId',
      fileField: 'fileProposal',
      doneDateField: 'tanggalDiproses',
      doneDateLabel: 'Tanggal Diproses',
    });
  }

  function renderLPJ(root) {
    renderDokumenModul(root, {
      key: 'lpj',
      shortLabel: 'LPJ',
      title: 'Penyelesaian LPJ',
      subtitle: 'Kumpulkan Laporan Pertanggungjawaban kegiatan dan pantau status pengesahannya.',
      btnLabel: 'Upload LPJ',
      actionMine: 'list-lpj-mine',
      actionAll: 'list-lpj-all',
      actionUpload: 'upload-lpj',
      actionStatus: 'update-lpj-status',
      actionFinal: 'upload-lpj-final',
      idParam: 'lpjId',
      fileField: 'fileLPJ',
      doneDateField: 'tanggalDiterima',
      doneDateLabel: 'Tanggal Diterima',
    });
  }

  /* ==========================================================================
   * 4. PENGAJUAN DANA
   * ========================================================================== */

  function renderDana(root) {
    const isAdmin = C.isBendahara();
    let activeTab = isAdmin ? 'all' : 'mine';
    let currentItems = [];
    let searchQ = '';
    let statusFilter = 'all';

    root.innerHTML =
      pageHeader(
        'Pengajuan Dana',
        isAdmin
          ? 'Tinjau pengajuan anggaran kegiatan anggota dan perbarui status pencairan dana.'
          : 'Ajukan kebutuhan dana kegiatan beserta lampiran RAB yang tersimpan di Google Drive.',
        '<button id="btn-new-dana" class="px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A] shadow-sm transition">+ Ajukan Dana</button>' +
        '<button id="btn-ref-dana" class="px-3.5 py-2.5 rounded-xl text-sm font-medium bg-white border border-stone-200 text-stone-700 hover:bg-stone-50 transition">Muat Ulang</button>'
      ) +
      '<div id="tpl-dana"></div>' +
      '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-5">' +
        '<div class="flex flex-wrap items-center justify-between gap-3 mb-4">' +
          '<div class="flex items-center gap-2">' +
            '<button id="tab-mine-dana" class="px-3.5 py-1.5 rounded-xl text-xs font-bold transition"></button>' +
            (isAdmin ? '<button id="tab-all-dana" class="px-3.5 py-1.5 rounded-xl text-xs font-bold transition"></button>' : '') +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<input id="search-dana" type="text" placeholder="Cari kegiatan / nama..." class="px-3 py-2 rounded-xl border border-stone-200 text-sm w-52 focus:outline-none focus:ring-2 focus:ring-[#0B3D52]" />' +
            '<select id="filter-dana" class="px-3 py-2 rounded-xl border border-stone-200 text-sm bg-white">' +
              '<option value="all">Semua Status</option>' +
              '<option value="diajukan">Diajukan</option>' +
              '<option value="diproses">Diproses</option>' +
              '<option value="selesai">Diterima</option>' +
              '<option value="ditolak">Ditolak</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div id="list-dana" class="text-sm text-stone-400 py-8 text-center">Memuat pengajuan dana...</div>' +
      '</div>';

    C.mountTemplateSection('tpl-dana', 'dana');

    function syncTabs() {
      const tMine = document.getElementById('tab-mine-dana');
      const tAll = document.getElementById('tab-all-dana');
      if (tMine) {
        tMine.textContent = 'Riwayat Saya';
        tMine.className = 'px-3.5 py-1.5 rounded-xl text-xs font-bold transition ' +
          (activeTab === 'mine' ? 'bg-[#0B3D52] text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200');
      }
      if (tAll) {
        tAll.textContent = 'Seluruh Pengajuan Dana (Bendahara)';
        tAll.className = 'px-3.5 py-1.5 rounded-xl text-xs font-bold transition ' +
          (activeTab === 'all' ? 'bg-[#0B3D52] text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200');
      }
    }

    function drawList() {
      const box = document.getElementById('list-dana');
      if (!box) return;
      const filtered = currentItems.filter(function (it) {
        return matchesFilter([it.judul_kegiatan, it.user_name, it.user_nim, it.description].join(' '), it.status, searchQ, statusFilter);
      });
      if (filtered.length === 0) {
        box.innerHTML = '<div class="py-10 text-center text-stone-400">Belum ada pengajuan dana.</div>';
        return;
      }
      box.innerHTML = '<div class="space-y-3">' + filtered.map(function (it) {
        return (
          '<div class="p-4 rounded-xl border border-stone-200 hover:border-[#0B3D52]/40 bg-stone-50/40 hover:bg-white transition cursor-pointer" data-open-dana="' + C.escapeHtml(it.id) + '">' +
            '<div class="flex flex-wrap items-start justify-between gap-3">' +
              '<div class="min-w-0 flex-1">' +
                '<div class="flex flex-wrap items-center gap-2 mb-1">' +
                  C.renderStatusBadge(it.status) +
                  '<span class="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">' + C.formatRupiah(it.amount) + '</span>' +
                '</div>' +
                '<h3 class="text-base font-bold text-stone-800">' + C.escapeHtml(it.judul_kegiatan) + '</h3>' +
                '<p class="text-xs text-stone-500 mt-1">' +
                  'Pengaju: <b>' + C.escapeHtml(it.user_name || '-') + '</b> (' + C.escapeHtml(it.user_nim || '-') + ') • ' +
                  'Tanggal: ' + C.formatDateTime(it.created_at) +
                '</p>' +
              '</div>' +
              '<button type="button" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#eef5f9] text-[#0B3D52]">Lihat Detail</button>' +
            '</div>' +
          '</div>'
        );
      }).join('') + '</div>';

      box.querySelectorAll('[data-open-dana]').forEach(function (card) {
        card.onclick = function () {
          const item = currentItems.find(function (x) { return x.id === card.dataset.openDana; });
          if (item) openDanaDetail(item);
        };
      });
    }

    async function loadData(force) {
      syncTabs();
      const action = activeTab === 'all' ? 'list-dana-all' : 'list-dana-mine';
      const cacheKey = 'dana_' + activeTab;
      try {
        const res = await C.apiLoadCached(cacheKey, action, {}, {
          forceRefresh: force,
          onUpdate: function (fresh) { currentItems = fresh.data || []; drawList(); },
        });
        currentItems = res.data || [];
        drawList();
      } catch (err) {
        const box = document.getElementById('list-dana');
        if (box) box.innerHTML = '<div class="py-8 text-center text-red-500">' + C.escapeHtml(err.message) + '</div>';
      }
    }

    function openDanaDetail(item) {
      const adminPanel = isAdmin
        ? (
          '<div class="mt-4 p-4 rounded-xl bg-[#eef5f9]/70 border border-[#cde0ec] space-y-3">' +
            '<h4 class="text-xs font-bold uppercase tracking-wider text-[#0B3D52]">Panel Pengelola (Bendahara)</h4>' +
            '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' +
              '<select id="adm-dana-status" class="px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm">' +
                ['Diajukan', 'Diproses', 'Diterima', 'Ditolak'].map(function (st) {
                  return '<option value="' + st + '"' + (item.status === st ? ' selected' : '') + '>' + st + '</option>';
                }).join('') +
              '</select>' +
              '<input id="adm-dana-catatan" type="text" value="' + C.escapeHtml(item.catatan || '') + '" placeholder="Catatan Bendahara (opsional)" class="px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm" />' +
            '</div>' +
            '<button id="btn-save-dana-status" class="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0B3D52] text-white">Simpan Status Dana</button>' +
          '</div>'
        ) : '';

      C.openModal(
        'Detail Pengajuan Dana',
        '<div class="space-y-3 text-sm">' +
          '<div class="flex flex-wrap items-center gap-2">' +
            C.renderStatusBadge(item.status) +
            '<span class="text-sm font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-0.5 rounded-full">' + C.formatRupiah(item.amount) + '</span>' +
          '</div>' +
          '<h3 class="text-lg font-bold text-[#0B3D52]">' + C.escapeHtml(item.judul_kegiatan) + '</h3>' +
          '<div class="grid grid-cols-2 gap-2 text-xs bg-stone-50 p-3 rounded-xl border border-stone-200">' +
            '<div><span class="text-stone-400">Pengaju:</span><br><b>' + C.escapeHtml(item.user_name) + ' (' + C.escapeHtml(item.user_nim) + ')</b></div>' +
            '<div><span class="text-stone-400">Tanggal Ajuan:</span><br><b>' + C.formatDateTime(item.created_at) + '</b></div>' +
            '<div><span class="text-stone-400">Diproses Oleh:</span><br><b>' + C.escapeHtml(item.processed_by_name || '-') + '</b></div>' +
            '<div><span class="text-stone-400">Catatan Bendahara:</span><br><b>' + C.escapeHtml(item.catatan || '-') + '</b></div>' +
          '</div>' +
          '<div>' +
            '<p class="text-xs font-semibold text-stone-500 mb-1">Rincian Kebutuhan:</p>' +
            '<p class="text-sm text-stone-700 whitespace-pre-wrap bg-stone-50 p-3 rounded-xl border border-stone-200">' + C.escapeHtml(item.description || '-') + '</p>' +
          '</div>' +
          '<div class="p-3 rounded-xl border border-stone-200">' +
            '<p class="text-xs font-bold text-stone-500 mb-1.5">Lampiran RAB / Dokumen Dana</p>' +
            C.renderFileActions(item.file_path || item.fileUrl, item.file_name, 'Lampiran Dana') +
          '</div>' +
          adminPanel +
          '<div id="notes-dana-box"></div>' +
        '</div>'
      );

      C.mountReviewNotes('notes-dana-box', 'dana', item.id);

      if (isAdmin) {
        document.getElementById('btn-save-dana-status').onclick = async function () {
          const btn = this;
          const status = document.getElementById('adm-dana-status').value;
          const catatan = document.getElementById('adm-dana-catatan').value.trim();
          try {
            C.setBtnLoading(btn, true, 'Menyimpan...');
            await C.apiPost('update-dana-status', { danaId: item.id, status: status, catatan: catatan });
            C.clearCache('dana_');
            C.clearCache('dash_');
            C.showToast('Status pengajuan dana diperbarui.', 'success');
            C.closeModal();
            loadData(true);
          } catch (err) {
            C.showToast(err.message, 'error');
            C.setBtnLoading(btn, false);
          }
        };
      }
    }

    document.getElementById('btn-new-dana').onclick = function () {
      C.openModal(
        'Ajukan Dana Baru',
        '<form id="form-new-dana" class="space-y-4">' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">Judul Kegiatan / Kebutuhan Dana *</label>' +
            '<input type="text" name="judulKegiatan" required placeholder="Contoh: Anggaran Konsumsi Training Series 1" class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm" />' +
          '</div>' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">Nominal Dana (Rp) *</label>' +
            '<input type="number" name="amount" required min="1" placeholder="Contoh: 500000" class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm" />' +
          '</div>' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">Deskripsi / Rincian Penggunaan *</label>' +
            '<textarea name="description" rows="3" required placeholder="Tuliskan rincian anggaran atau rekening tujuan..." class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"></textarea>' +
          '</div>' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">Lampiran RAB / Proposal (Opsional, Maks. ' + APP_CONFIG.MAX_FILE_SIZE_MB + ' MB)</label>' +
            '<input type="file" name="file" class="w-full text-sm text-stone-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#eef5f9] file:text-[#0B3D52]" />' +
          '</div>' +
          '<div class="flex justify-end gap-2 pt-2">' +
            '<button type="button" onclick="AppCore.closeModal()" class="px-4 py-2 rounded-xl text-sm bg-stone-100 text-stone-700">Batal</button>' +
            '<button type="submit" id="btn-submit-dana" class="px-5 py-2 rounded-xl text-sm font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A]">Kirim Pengajuan</button>' +
          '</div>' +
        '</form>',
        'max-w-lg'
      );

      document.getElementById('form-new-dana').onsubmit = async function (e) {
        e.preventDefault();
        const btn = document.getElementById('btn-submit-dana');
        const file = this.file.files[0];
        const payload = {
          judulKegiatan: this.judulKegiatan.value.trim(),
          amount: Number(this.amount.value),
          description: this.description.value.trim(),
        };
        try {
          C.setBtnLoading(btn, true, file ? 'Mengunggah ke Drive...' : 'Mengirim...');
          if (file) {
            const fp = await C.prepareFilePayload(file);
            payload.fileData = fp.fileData;
            payload.fileName = fp.fileName;
            payload.mimeType = fp.mimeType;
          }
          await C.apiPost('create-dana', payload, { timeoutMs: 120000 });
          C.clearCache('dana_');
          C.clearCache('dash_');
          C.closeModal();
          C.showToast('Pengajuan dana berhasil dikirim!', 'success');
          loadData(true);
        } catch (err) {
          C.showToast(err.message, 'error');
          C.setBtnLoading(btn, false);
        }
      };
    };

    document.getElementById('tab-mine-dana').onclick = function () { activeTab = 'mine'; loadData(false); };
    const tAllBtn = document.getElementById('tab-all-dana');
    if (tAllBtn) tAllBtn.onclick = function () { activeTab = 'all'; loadData(false); };
    document.getElementById('btn-ref-dana').onclick = function () { loadData(true); };
    document.getElementById('search-dana').oninput = function (e) { searchQ = e.target.value; drawList(); };
    document.getElementById('filter-dana').onchange = function (e) { statusFilter = e.target.value; drawList(); };
    loadData(false);
  }

  /* ==========================================================================
   * 5. PENGAJUAN KONTEN MEDIA SOSIAL
   * ========================================================================== */

  function renderKonten(root) {
    const isAdmin = C.isMedia();
    let activeTab = isAdmin ? 'all' : 'mine';
    let currentItems = [];
    let searchQ = '';
    let statusFilter = 'all';

    root.innerHTML =
      pageHeader(
        'Pengajuan Konten Media Sosial',
        isAdmin
          ? 'Kelola permintaan desain/konten dari seluruh divisi dan unggah file hasil ke Google Drive.'
          : 'Ajukan pembuatan poster, feeds, reels, atau media publikasi kegiatan kepada Tim Media.',
        '<button id="btn-new-konten" class="px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A] shadow-sm transition">+ Ajukan Konten</button>' +
        '<button id="btn-ref-konten" class="px-3.5 py-2.5 rounded-xl text-sm font-medium bg-white border border-stone-200 text-stone-700 hover:bg-stone-50 transition">Muat Ulang</button>'
      ) +
      '<div id="tpl-konten"></div>' +
      '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-5">' +
        '<div class="flex flex-wrap items-center justify-between gap-3 mb-4">' +
          '<div class="flex items-center gap-2">' +
            '<button id="tab-mine-konten" class="px-3.5 py-1.5 rounded-xl text-xs font-bold transition"></button>' +
            (isAdmin ? '<button id="tab-all-konten" class="px-3.5 py-1.5 rounded-xl text-xs font-bold transition"></button>' : '') +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<input id="search-konten" type="text" placeholder="Cari judul / jenis / pemohon..." class="px-3 py-2 rounded-xl border border-stone-200 text-sm w-52 focus:outline-none focus:ring-2 focus:ring-[#0B3D52]" />' +
            '<select id="filter-konten" class="px-3 py-2 rounded-xl border border-stone-200 text-sm bg-white">' +
              '<option value="all">Semua Status</option>' +
              '<option value="diajukan">Diajukan</option>' +
              '<option value="diproses">Diproses</option>' +
              '<option value="selesai">Diterima</option>' +
              '<option value="ditolak">Ditolak</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div id="list-konten" class="text-sm text-stone-400 py-8 text-center">Memuat pengajuan konten...</div>' +
      '</div>';

    C.mountTemplateSection('tpl-konten', 'konten');

    function syncTabs() {
      const tMine = document.getElementById('tab-mine-konten');
      const tAll = document.getElementById('tab-all-konten');
      if (tMine) {
        tMine.textContent = 'Riwayat Saya';
        tMine.className = 'px-3.5 py-1.5 rounded-xl text-xs font-bold transition ' +
          (activeTab === 'mine' ? 'bg-[#0B3D52] text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200');
      }
      if (tAll) {
        tAll.textContent = 'Seluruh Konten (Admin Media)';
        tAll.className = 'px-3.5 py-1.5 rounded-xl text-xs font-bold transition ' +
          (activeTab === 'all' ? 'bg-[#0B3D52] text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200');
      }
    }

    function drawList() {
      const box = document.getElementById('list-konten');
      if (!box) return;
      const filtered = currentItems.filter(function (it) {
        return matchesFilter([it.title, it.jenis_konten, it.urgensi, it.user && it.user.name].join(' '), it.status, searchQ, statusFilter);
      });
      if (filtered.length === 0) {
        box.innerHTML = '<div class="py-10 text-center text-stone-400">Belum ada pengajuan konten.</div>';
        return;
      }
      box.innerHTML = '<div class="space-y-3">' + filtered.map(function (it) {
        return (
          '<div class="p-4 rounded-xl border border-stone-200 hover:border-[#0B3D52]/40 bg-stone-50/40 hover:bg-white transition cursor-pointer" data-open-konten="' + C.escapeHtml(it.id) + '">' +
            '<div class="flex flex-wrap items-start justify-between gap-3">' +
              '<div class="min-w-0 flex-1">' +
                '<div class="flex flex-wrap items-center gap-2 mb-1">' +
                  C.renderStatusBadge(it.status) +
                  C.renderUrgensiBadge(it.urgensi) +
                  (it.jenis_konten ? '<span class="text-xs px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 font-medium">' + C.escapeHtml(it.jenis_konten) + '</span>' : '') +
                '</div>' +
                '<h3 class="text-base font-bold text-stone-800">' + C.escapeHtml(it.title) + '</h3>' +
                '<p class="text-xs text-stone-500 mt-1">' +
                  'Pemohon: <b>' + C.escapeHtml((it.user && it.user.name) || '-') + '</b> • ' +
                  'Deadline Publikasi: <b>' + C.formatDate(it.deadline_publikasi) + '</b>' +
                '</p>' +
              '</div>' +
              '<button type="button" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#eef5f9] text-[#0B3D52]">Lihat Detail</button>' +
            '</div>' +
          '</div>'
        );
      }).join('') + '</div>';

      box.querySelectorAll('[data-open-konten]').forEach(function (card) {
        card.onclick = function () {
          const item = currentItems.find(function (x) { return x.id === card.dataset.openKonten; });
          if (item) openKontenDetail(item);
        };
      });
    }

    async function loadData(force) {
      syncTabs();
      const action = activeTab === 'all' ? 'list-konten-all' : 'list-konten-mine';
      const cacheKey = 'konten_' + activeTab;
      try {
        const res = await C.apiLoadCached(cacheKey, action, {}, {
          forceRefresh: force,
          onUpdate: function (fresh) { currentItems = fresh.data || []; drawList(); },
        });
        currentItems = res.data || [];
        drawList();
      } catch (err) {
        const box = document.getElementById('list-konten');
        if (box) box.innerHTML = '<div class="py-8 text-center text-red-500">' + C.escapeHtml(err.message) + '</div>';
      }
    }

    function openKontenDetail(item) {
      const adminPanel = isAdmin
        ? (
          '<div class="mt-4 p-4 rounded-xl bg-[#eef5f9]/70 border border-[#cde0ec] space-y-3">' +
            '<h4 class="text-xs font-bold uppercase tracking-wider text-[#0B3D52]">Panel Pengelola (Admin Media)</h4>' +
            '<div class="flex flex-wrap gap-2">' +
              '<select id="adm-konten-status" class="flex-1 px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm">' +
                ['Diajukan', 'Diproses', 'Diterima', 'Ditolak'].map(function (st) {
                  return '<option value="' + st + '"' + (item.status === st ? ' selected' : '') + '>' + st + '</option>';
                }).join('') +
              '</select>' +
              '<button id="btn-save-konten-status" class="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0B3D52] text-white">Simpan Status</button>' +
            '</div>' +
            '<form id="form-konten-result" class="flex flex-wrap items-center gap-2 pt-2 border-t border-[#cde0ec]">' +
              '<input type="file" name="file" required class="flex-1 text-xs text-stone-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-white file:text-[#0B3D52] file:font-semibold" />' +
              '<button type="submit" id="btn-up-konten-result" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800">Upload File Hasil ke Drive</button>' +
            '</form>' +
          '</div>'
        ) : '';

      C.openModal(
        'Detail Pengajuan Konten',
        '<div class="space-y-3 text-sm">' +
          '<div class="flex flex-wrap items-center gap-2">' +
            C.renderStatusBadge(item.status) +
            C.renderUrgensiBadge(item.urgensi) +
            (item.jenis_konten ? '<span class="px-2.5 py-0.5 rounded-md text-xs bg-stone-100 text-stone-700 font-medium">' + C.escapeHtml(item.jenis_konten) + '</span>' : '') +
          '</div>' +
          '<h3 class="text-lg font-bold text-[#0B3D52]">' + C.escapeHtml(item.title) + '</h3>' +
          '<div class="grid grid-cols-2 gap-2 text-xs bg-stone-50 p-3 rounded-xl border border-stone-200">' +
            '<div><span class="text-stone-400">Pemohon:</span><br><b>' + C.escapeHtml((item.user && item.user.name) || '-') + '</b></div>' +
            '<div><span class="text-stone-400">Diproses Oleh:</span><br><b>' + C.escapeHtml(item.processed_by || '-') + '</b></div>' +
            '<div><span class="text-stone-400">Deadline Publikasi:</span><br><b>' + C.formatDate(item.deadline_publikasi) + '</b></div>' +
            '<div><span class="text-stone-400">Tanggal Kegiatan:</span><br><b>' + C.formatDate(item.deadline_kegiatan) + '</b></div>' +
          '</div>' +
          '<div>' +
            '<p class="text-xs font-semibold text-stone-500 mb-1">Brief / Materi Konten:</p>' +
            '<p class="text-sm text-stone-700 whitespace-pre-wrap bg-stone-50 p-3 rounded-xl border border-stone-200">' + C.escapeHtml(item.description || '-') + '</p>' +
          '</div>' +
          '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' +
            '<div class="p-3 rounded-xl border border-stone-200">' +
              '<p class="text-xs font-bold text-stone-500 mb-1.5">File Referensi / Bahan</p>' +
              C.renderFileActions(item.file_request_path, item.file_request_name, 'Referensi') +
            '</div>' +
            '<div class="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40">' +
              '<p class="text-xs font-bold text-emerald-800 mb-1.5">File Hasil Desain</p>' +
              C.renderFileActions(item.file_response_path, item.file_response_name, 'Hasil Konten') +
            '</div>' +
          '</div>' +
          adminPanel +
          '<div id="notes-konten-box"></div>' +
        '</div>'
      );

      C.mountReviewNotes('notes-konten-box', 'konten', item.id);

      if (isAdmin) {
        document.getElementById('btn-save-konten-status').onclick = async function () {
          const btn = this;
          const status = document.getElementById('adm-konten-status').value;
          try {
            C.setBtnLoading(btn, true, '...');
            await C.apiPost('update-konten-status', { submissionId: item.id, status: status });
            C.clearCache('konten_');
            C.clearCache('dash_');
            C.showToast('Status konten berhasil diperbarui.', 'success');
            C.closeModal();
            loadData(true);
          } catch (err) {
            C.showToast(err.message, 'error');
            C.setBtnLoading(btn, false);
          }
        };

        document.getElementById('form-konten-result').onsubmit = async function (e) {
          e.preventDefault();
          const btn = document.getElementById('btn-up-konten-result');
          const file = this.file.files[0];
          try {
            C.setBtnLoading(btn, true, 'Mengunggah...');
            const fp = await C.prepareFilePayload(file);
            await C.apiPost('set-konten-result-file', {
              submissionId: item.id,
              fileData: fp.fileData,
              fileName: fp.fileName,
              mimeType: fp.mimeType,
            }, { timeoutMs: 120000 });
            C.clearCache('konten_');
            C.clearCache('dash_');
            C.showToast('File hasil konten tersimpan di Google Drive!', 'success');
            C.closeModal();
            loadData(true);
          } catch (err) {
            C.showToast(err.message, 'error');
            C.setBtnLoading(btn, false);
          }
        };
      }
    }

    document.getElementById('btn-new-konten').onclick = function () {
      const jenisOpts = APP_CONFIG.JENIS_KONTEN_OPTIONS.map(function (o) {
        return '<option value="' + C.escapeHtml(o) + '">' + C.escapeHtml(o) + '</option>';
      }).join('');
      const urgOpts = APP_CONFIG.URGENSI_OPTIONS.map(function (o) {
        return '<option value="' + C.escapeHtml(o) + '">' + C.escapeHtml(o) + '</option>';
      }).join('');

      C.openModal(
        'Ajukan Konten Baru',
        '<form id="form-new-konten" class="space-y-4">' +
          '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' +
            '<div>' +
              '<label class="block text-xs font-semibold text-stone-700 mb-1">Jenis Konten *</label>' +
              '<select name="jenisKonten" required class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white">' + jenisOpts + '</select>' +
            '</div>' +
            '<div>' +
              '<label class="block text-xs font-semibold text-stone-700 mb-1">Tingkat Urgensi *</label>' +
              '<select name="urgensi" required class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white">' + urgOpts + '</select>' +
            '</div>' +
          '</div>' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">Judul Konten *</label>' +
            '<input type="text" name="judul" required placeholder="Contoh: Poster Pendaftaran Seminar Pra-Nikah" class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm" />' +
          '</div>' +
          '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' +
            '<div>' +
              '<label class="block text-xs font-semibold text-stone-700 mb-1">Deadline Publikasi *</label>' +
              '<input type="date" name="deadlinePublikasi" required class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm" />' +
            '</div>' +
            '<div>' +
              '<label class="block text-xs font-semibold text-stone-700 mb-1">Tanggal Kegiatan (Opsional)</label>' +
              '<input type="date" name="deadlineKegiatan" class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm" />' +
            '</div>' +
          '</div>' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">Brief / Teks yang Dimuat *</label>' +
            '<textarea name="deskripsi" rows="3" required placeholder="Tuliskan teks caption, tanggal, narasumber, atau referensi gaya desain..." class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"></textarea>' +
          '</div>' +
          '<div>' +
            '<label class="block text-xs font-semibold text-stone-700 mb-1">File Referensi / Bahan (Opsional, Maks. ' + APP_CONFIG.MAX_FILE_SIZE_MB + ' MB)</label>' +
            '<input type="file" name="file" class="w-full text-sm text-stone-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#eef5f9] file:text-[#0B3D52]" />' +
          '</div>' +
          '<div class="flex justify-end gap-2 pt-2">' +
            '<button type="button" onclick="AppCore.closeModal()" class="px-4 py-2 rounded-xl text-sm bg-stone-100 text-stone-700">Batal</button>' +
            '<button type="submit" id="btn-submit-konten" class="px-5 py-2 rounded-xl text-sm font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A]">Kirim Pengajuan</button>' +
          '</div>' +
        '</form>',
        'max-w-lg'
      );

      document.getElementById('form-new-konten').onsubmit = async function (e) {
        e.preventDefault();
        const btn = document.getElementById('btn-submit-konten');
        const file = this.file.files[0];
        const payload = {
          jenisKonten: this.jenisKonten.value,
          urgensi: this.urgensi.value,
          judul: this.judul.value.trim(),
          deskripsi: this.deskripsi.value.trim(),
          deadlinePublikasi: this.deadlinePublikasi.value,
          deadlineKegiatan: this.deadlineKegiatan.value,
        };
        try {
          C.setBtnLoading(btn, true, file ? 'Mengunggah ke Drive...' : 'Mengirim...');
          if (file) {
            const fp = await C.prepareFilePayload(file);
            payload.fileData = fp.fileData;
            payload.fileName = fp.fileName;
            payload.mimeType = fp.mimeType;
          }
          await C.apiPost('create-konten', payload, { timeoutMs: 120000 });
          C.clearCache('konten_');
          C.clearCache('dash_');
          C.closeModal();
          C.showToast('Pengajuan konten berhasil dikirim!', 'success');
          loadData(true);
        } catch (err) {
          C.showToast(err.message, 'error');
          C.setBtnLoading(btn, false);
        }
      };
    };

    document.getElementById('tab-mine-konten').onclick = function () { activeTab = 'mine'; loadData(false); };
    const tAllBtn = document.getElementById('tab-all-konten');
    if (tAllBtn) tAllBtn.onclick = function () { activeTab = 'all'; loadData(false); };
    document.getElementById('btn-ref-konten').onclick = function () { loadData(true); };
    document.getElementById('search-konten').oninput = function (e) { searchQ = e.target.value; drawList(); };
    document.getElementById('filter-konten').onchange = function (e) { statusFilter = e.target.value; drawList(); };
    loadData(false);
  }

  return {
    renderSurat: renderSurat,
    renderProposal: renderProposal,
    renderLPJ: renderLPJ,
    renderDana: renderDana,
    renderKonten: renderKonten,
  };
})();