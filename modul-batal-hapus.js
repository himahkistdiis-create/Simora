/* ============================================================================
 * FILE TAMBAHAN: modul-batal-hapus.js
 * Menambahkan fitur Batalkan / Hapus Ajuan di SEMUA modul (Surat, Proposal,
 * LPJ, Dana, Konten, serta Sertifikat & Kepanitiaan) TANPA mengubah file lama.
 * ============================================================================ */

(function () {
  const C = window.AppCore;
  if (!C) return;

  const MODULE_DELETE_CONFIG = {
    surat:    { action: 'delete-surat',    idKey: 'submissionId', label: 'Pengajuan Surat',    isAdmin: function () { return C.isSekretaris(); } },
    proposal: { action: 'delete-proposal', idKey: 'proposalId',   label: 'Pengajuan Proposal', isAdmin: function () { return C.isSekretaris(); } },
    lpj:      { action: 'delete-lpj',      idKey: 'lpjId',        label: 'Penyelesaian LPJ',   isAdmin: function () { return C.isSekretaris(); } },
    dana:     { action: 'delete-dana',     idKey: 'danaId',       label: 'Pengajuan Dana',     isAdmin: function () { return C.isBendahara(); } },
    konten:   { action: 'delete-konten',   idKey: 'submissionId', label: 'Pengajuan Konten',   isAdmin: function () { return C.isMedia(); } },
  };

  function isFinalStatus(statusVal) {
    const v = String(statusVal || '').trim().toLowerCase();
    return v === 'selesai' || v === 'completed' || v === 'diterima';
  }

  function normNim(v) {
    return String(v || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
  }

  function findCachedSubmission(type, id) {
    const keys = [type + '_all', type + '_mine'];
    for (let i = 0; i < keys.length; i++) {
      const cached = C.getCache(keys[i]);
      const arr = cached && Array.isArray(cached.data) ? cached.data : [];
      const found = arr.find(function (x) { return String(x.id) === String(id); });
      if (found) return found;
    }
    return null;
  }

  /* ==========================================================================
   * 1. OTOMATIS PASANG TOMBOL BATALKAN/HAPUS DI MODAL SURAT, PROPOSAL, LPJ,
   *    DANA, DAN KONTEN (LEWAT WRAPPER mountReviewNotes)
   * ========================================================================== */

  const origMountReviewNotes = C.mountReviewNotes;

  C.mountReviewNotes = function (containerId, submissionType, submissionId) {
    origMountReviewNotes(containerId, submissionType, submissionId);

    const cfg = MODULE_DELETE_CONFIG[String(submissionType || '').toLowerCase()];
    const notesContainer = document.getElementById(containerId);
    if (!cfg || !notesContainer || !notesContainer.parentNode) return;

    const existingBox = document.getElementById('batal-ajuan-box-' + submissionId);
    if (existingBox) existingBox.remove();

    const item = findCachedSubmission(submissionType, submissionId);
    const currentUser = C.getUser();
    const isAdmin = cfg.isAdmin();
    const ownerNim = item ? (item.nim || item.NIM || '') : '';
    const isOwner = ownerNim && currentUser && currentUser.nim
      ? normNim(ownerNim) === normNim(currentUser.nim)
      : true;

    // Jika bukan pemilik dan bukan pengelola bidang, jangan tampilkan kotak batal/hapus
    if (!isAdmin && !isOwner) return;

    const isFinal = item ? isFinalStatus(item.status) : false;
    const canDelete = isAdmin || !isFinal;

    const box = document.createElement('div');
    box.id = 'batal-ajuan-box-' + submissionId;
    box.className = 'mt-4 p-4 rounded-xl border ' + (canDelete ? 'bg-red-50/70 border-red-200' : 'bg-stone-50 border-stone-200');

    if (canDelete) {
      box.innerHTML =
        '<div class="flex flex-wrap items-center justify-between gap-3">' +
          '<div class="min-w-0 flex-1">' +
            '<p class="text-xs font-bold text-red-800">Batalkan / Hapus ' + C.escapeHtml(cfg.label) + '</p>' +
            '<p class="text-[11px] text-red-700/80 mt-0.5">Salah unggah file atau batal mengajukan? Data dan file di Google Drive akan dihapus permanen.</p>' +
          '</div>' +
          '<button type="button" id="btn-batal-ajuan-' + C.escapeHtml(submissionId) + '" ' +
            'class="px-3.5 py-2 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition flex-shrink-0">' +
            'Batalkan & Hapus' +
          '</button>' +
        '</div>';
    } else {
      box.innerHTML =
        '<p class="text-xs text-stone-500">' +
          '<b>Info Pembatalan:</b> Pengajuan yang sudah berstatus <b>Selesai/Diterima</b> tidak dapat dibatalkan sendiri. Hubungi pengelola bidang jika perlu dihapus.' +
        '</p>';
    }

    notesContainer.parentNode.insertBefore(box, notesContainer);

    if (canDelete) {
      const btn = document.getElementById('btn-batal-ajuan-' + submissionId);
      if (btn) {
        btn.onclick = async function () {
          const ok = confirm(
            'Yakin ingin membatalkan dan menghapus ' + cfg.label + ' ini?\n\n' +
            'Data di database, catatan review, dan file yang terunggah di Google Drive akan ikut dihapus.'
          );
          if (!ok) return;

          try {
            C.setBtnLoading(btn, true, 'Menghapus...');
            const payload = {};
            payload[cfg.idKey] = submissionId;
            payload.id = submissionId;
            await C.apiPost(cfg.action, payload);

            C.clearCache(submissionType + '_');
            C.clearCache('dash_');
            C.closeModal();
            C.showToast(cfg.label + ' berhasil dibatalkan dan dihapus.', 'success');

            if (window.AppNav && typeof window.AppNav.goTo === 'function') {
              window.AppNav.goTo(submissionType);
            }
          } catch (err) {
            C.showToast(err.message, 'error');
            C.setBtnLoading(btn, false);
          }
        };
      }
    }
  };

  /* ==========================================================================
   * 2. OTOMATIS PASANG TOMBOL HAPUS FILE SERTIFIKAT & HAPUS PANITIA
   *    DI TABEL ADMIN PSDM (SERTIFIKAT & KEPANITIAAN)
   * ========================================================================== */

  function normText(v) {
    return String(v || '').trim().toLowerCase();
  }

  function enhanceAdminSertifikatTable() {
    if (!C.isPsdm()) return;
    const sertBox = document.getElementById('sert-content');
    if (!sertBox) return;

    const uploadButtons = sertBox.querySelectorAll('button[data-up-sert]');
    if (!uploadButtons.length) return;

    const cached = C.getCache('sert_all');
    const allItems = cached && Array.isArray(cached.data) ? cached.data : [];

    uploadButtons.forEach(function (upBtn) {
      if (upBtn.dataset.hapusBound === '1') return;
      upBtn.dataset.hapusBound = '1';

      const tr = upBtn.closest('tr');
      const td = upBtn.closest('td');
      if (!tr || !td) return;

      const nimEl = tr.querySelector('td:nth-child(1) span');
      const kegEl = tr.querySelector('td:nth-child(2) b');
      const nimText = nimEl ? nimEl.textContent.trim() : '';
      const kegText = kegEl ? kegEl.textContent.trim() : '';

      const target = allItems.find(function (x) {
        return normText(x.nim) === normText(nimText) && normText(x.kepanitiaan) === normText(kegText);
      });
      if (!target) return;

      const wrap = document.createElement('div');
      wrap.className = 'inline-flex flex-wrap items-center justify-end gap-1.5';
      td.insertBefore(wrap, upBtn);
      wrap.appendChild(upBtn);

      if (target.sertifikat) {
        const delPdfBtn = document.createElement('button');
        delPdfBtn.type = 'button';
        delPdfBtn.className = 'px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 transition';
        delPdfBtn.textContent = 'Hapus File';
        delPdfBtn.onclick = async function () {
          if (!confirm('Hapus file sertifikat milik ' + target.nama + ' (' + target.kepanitiaan + ') dari Google Drive?\n\nData kepanitiaan tetap tersimpan, hanya file PDF-nya yang dihapus.')) return;
          try {
            C.setBtnLoading(delPdfBtn, true, '...');
            await C.apiPost('delete-sertifikat-file', {
              nim: target.nim,
              idKegiatan: target.id_kegiatan,
            });
            C.clearCache('sert_');
            C.showToast('File sertifikat berhasil dihapus dari Google Drive.', 'success');
            if (window.AppNav && typeof window.AppNav.goTo === 'function') {
              window.AppNav.goTo('sertifikat');
            }
          } catch (err) {
            C.showToast(err.message, 'error');
            C.setBtnLoading(delPdfBtn, false);
          }
        };
        wrap.appendChild(delPdfBtn);
      }

      const delPanBtn = document.createElement('button');
      delPanBtn.type = 'button';
      delPanBtn.className = 'px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 transition';
      delPanBtn.textContent = 'Hapus Panitia';
      delPanBtn.onclick = async function () {
        if (!confirm('Hapus data kepanitiaan ' + target.nama + ' pada kegiatan "' + target.kepanitiaan + '"?\n\nFile sertifikat yang sudah diunggah (jika ada) juga akan ikut dihapus.')) return;
        try {
          C.setBtnLoading(delPanBtn, true, '...');
          await C.apiPost('delete-panitia', {
            nim: target.nim,
            idKegiatan: target.id_kegiatan,
          });
          C.clearCache('sert_');
          C.showToast('Data panitia berhasil dihapus.', 'success');
          if (window.AppNav && typeof window.AppNav.goTo === 'function') {
            window.AppNav.goTo('sertifikat');
          }
        } catch (err) {
          C.showToast(err.message, 'error');
          C.setBtnLoading(delPanBtn, false);
        }
      };
      wrap.appendChild(delPanBtn);
    });
  }

  // Pantau perubahan konten halaman agar tabel Admin Sertifikat selalu otomatis dapat tombol hapus
  const pageRoot = document.getElementById('page-root');
  if (pageRoot && typeof MutationObserver !== 'undefined') {
    const observer = new MutationObserver(function () {
      enhanceAdminSertifikatTable();
    });
    observer.observe(pageRoot, { childList: true, subtree: true });
  }
})();