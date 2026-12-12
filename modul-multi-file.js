/* ============================================================================
 * FILE TAMBAHAN: modul-multi-file.js
 * Mengaktifkan upload BANYAK FILE SEKALIGUS di seluruh form pengajuan
 * (Surat, Proposal, LPJ, Dana, Konten — baik lampiran maupun file final)
 * serta menampilkan & mengelola lampiran tambahan di jendela detail
 * TANPA mengubah file-file fitur lama.
 * ============================================================================ */

(function () {
  const C = window.AppCore;
  if (!C) return;

  const MAX_FILES_PER_UPLOAD = 10;

  const MODULE_META = {
    surat:    { label: 'Pengajuan Surat',    isAdmin: function () { return C.isSekretaris(); } },
    proposal: { label: 'Pengajuan Proposal', isAdmin: function () { return C.isSekretaris(); } },
    lpj:      { label: 'Penyelesaian LPJ',   isAdmin: function () { return C.isSekretaris(); } },
    dana:     { label: 'Pengajuan Dana',     isAdmin: function () { return C.isBendahara(); } },
    konten:   { label: 'Pengajuan Konten',   isAdmin: function () { return C.isMedia(); } },
  };

  const DELETE_ACTION_MAP = {
    'delete-surat':    { type: 'surat',    idKeys: ['submissionId', 'id'] },
    'delete-proposal': { type: 'proposal', idKeys: ['proposalId', 'submissionId', 'id'] },
    'delete-lpj':      { type: 'lpj',      idKeys: ['lpjId', 'submissionId', 'id'] },
    'delete-dana':     { type: 'dana',     idKeys: ['danaId', 'submissionId', 'id'] },
    'delete-konten':   { type: 'konten',   idKeys: ['submissionId', 'id'] },
  };

  let activeUploadQueue = null;

  function formatBytes(bytes) {
    const n = Number(bytes || 0);
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / (1024 * 1024)).toFixed(2) + ' MB';
  }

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

  function detectFormTarget(formEl) {
    if (!formEl || !formEl.id) return null;
    const modalTitleEl = document.getElementById('app-modal-title');
    const modalTitle = modalTitleEl ? String(modalTitleEl.textContent || '').toLowerCase() : '';

    switch (formEl.id) {
      case 'form-new-surat':
        return { type: 'surat', slot: 'request', action: 'create' };
      case 'form-surat-final':
        return { type: 'surat', slot: 'final', action: 'set-final-file' };
      case 'form-new-doc':
        return modalTitle.indexOf('lpj') !== -1
          ? { type: 'lpj', slot: 'request', action: 'upload-lpj' }
          : { type: 'proposal', slot: 'request', action: 'upload-proposal' };
      case 'form-doc-final':
        return modalTitle.indexOf('lpj') !== -1
          ? { type: 'lpj', slot: 'final', action: 'upload-lpj-final' }
          : { type: 'proposal', slot: 'final', action: 'upload-proposal-final' };
      case 'form-new-dana':
        return { type: 'dana', slot: 'request', action: 'create-dana' };
      case 'form-new-konten':
        return { type: 'konten', slot: 'request', action: 'create-konten' };
      case 'form-konten-result':
        return { type: 'konten', slot: 'final', action: 'set-konten-result-file' };
      default:
        return null;
    }
  }

  function extractSubmissionId(action, payload, res) {
    if (res && res.data && res.data.id) return String(res.data.id);
    if (res && res.id) return String(res.id);
    if (payload) {
      if (payload.submissionId) return String(payload.submissionId);
      if (payload.proposalId) return String(payload.proposalId);
      if (payload.lpjId) return String(payload.lpjId);
      if (payload.danaId) return String(payload.danaId);
      if (payload.id) return String(payload.id);
    }
    return '';
  }

  /* ==========================================================================
   * 1. AKTIFKAN MULTI-FILE DI SEMUA FORM PENGAJUAN & FILE FINAL
   * ========================================================================== */

  function enhanceSubmissionForms() {
    const modalBody = document.getElementById('app-modal-body');
    if (!modalBody) return;

    const forms = modalBody.querySelectorAll('form');
    forms.forEach(function (formEl) {
      if (formEl.dataset.mfBound === '1') return;
      const target = detectFormTarget(formEl);
      if (!target) return;

      const fileInput = formEl.querySelector('input[type="file"][name="file"]');
      if (!fileInput) return;

      formEl.dataset.mfBound = '1';
      fileInput.multiple = true;

      let chosenFiles = [];

      // Kotak preview daftar file & tombol "+ Tambah File Lagi"
      const uiWrap = document.createElement('div');
      uiWrap.className = 'w-full mt-2 space-y-2';
      uiWrap.innerHTML =
        '<p class="text-[11px] text-[#0B3D52] font-medium">Bisa pilih beberapa file sekaligus (maks. ' + MAX_FILES_PER_UPLOAD + ' file, masing-masing maks. ' + APP_CONFIG.MAX_FILE_SIZE_MB + ' MB).</p>' +
        '<div data-mf-list class="hidden space-y-1.5"></div>' +
        '<div data-mf-actions class="hidden flex items-center justify-between gap-2 pt-0.5">' +
          '<button type="button" data-mf-add-more class="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#eef5f9] text-[#0B3D52] hover:bg-[#dceaf2] border border-[#cde0ec] transition">+ Tambah File Lagi</button>' +
          '<span data-mf-count class="text-[11px] font-semibold text-stone-500"></span>' +
        '</div>' +
        '<div data-mf-progress class="hidden p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs font-semibold text-[#0B3D52]"></div>';

      // Hidden input untuk menambah file secara bertahap (sangat membantu di HP)
      const addMoreInput = document.createElement('input');
      addMoreInput.type = 'file';
      addMoreInput.multiple = true;
      if (fileInput.accept) addMoreInput.accept = fileInput.accept;
      addMoreInput.className = 'hidden';
      uiWrap.appendChild(addMoreInput);

      if (fileInput.parentNode) {
        fileInput.parentNode.insertBefore(uiWrap, fileInput.nextSibling);
      }

      const listEl = uiWrap.querySelector('[data-mf-list]');
      const actionsEl = uiWrap.querySelector('[data-mf-actions]');
      const addMoreBtn = uiWrap.querySelector('[data-mf-add-more]');
      const countEl = uiWrap.querySelector('[data-mf-count]');
      const progressEl = uiWrap.querySelector('[data-mf-progress]');

      function syncNativeInput() {
        try {
          const dt = new DataTransfer();
          chosenFiles.forEach(function (f) { dt.items.add(f); });
          fileInput.files = dt.files;
        } catch (e) {}
      }

      function renderChosenList() {
        if (chosenFiles.length === 0) {
          listEl.classList.add('hidden');
          actionsEl.classList.add('hidden');
          listEl.innerHTML = '';
          return;
        }

        listEl.classList.remove('hidden');
        actionsEl.classList.remove('hidden');
        countEl.textContent = chosenFiles.length + ' file dipilih';

        listEl.innerHTML = chosenFiles.map(function (f, idx) {
          return (
            '<div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs">' +
              '<div class="min-w-0 flex-1">' +
                '<span class="inline-block px-1.5 py-0.5 rounded bg-[#0B3D52] text-white text-[10px] font-bold mr-1.5">' + (idx + 1) + '</span>' +
                '<span class="font-semibold text-stone-700 break-all">' + C.escapeHtml(f.name) + '</span>' +
                '<span class="text-stone-400 ml-1.5">(' + formatBytes(f.size) + ')</span>' +
              '</div>' +
              '<button type="button" data-mf-rm="' + idx + '" class="px-2 py-0.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 font-bold flex-shrink-0" title="Hapus dari daftar">×</button>' +
            '</div>'
          );
        }).join('');

        listEl.querySelectorAll('[data-mf-rm]').forEach(function (btn) {
          btn.onclick = function () {
            const idx = Number(btn.dataset.mfRm);
            chosenFiles.splice(idx, 1);
            syncNativeInput();
            renderChosenList();
          };
        });
      }

      function addFiles(newFileList, replaceAll) {
        const incoming = Array.from(newFileList || []);
        if (replaceAll) chosenFiles = [];

        let rejectedLarge = 0;
        let rejectedLimit = 0;

        incoming.forEach(function (f) {
          if (f.size > APP_CONFIG.MAX_FILE_SIZE_BYTES) {
            rejectedLarge++;
            return;
          }
          if (chosenFiles.length >= MAX_FILES_PER_UPLOAD) {
            rejectedLimit++;
            return;
          }
          const dup = chosenFiles.some(function (x) {
            return x.name === f.name && x.size === f.size && x.lastModified === f.lastModified;
          });
          if (!dup) chosenFiles.push(f);
        });

        if (rejectedLarge > 0) {
          C.showToast(rejectedLarge + ' file dilewati karena ukurannya melebihi ' + APP_CONFIG.MAX_FILE_SIZE_MB + ' MB.', 'error');
        }
        if (rejectedLimit > 0) {
          C.showToast('Maksimal ' + MAX_FILES_PER_UPLOAD + ' file dalam satu kali unggah.', 'error');
        }

        syncNativeInput();
        renderChosenList();
      }

      fileInput.addEventListener('change', function () {
        addFiles(fileInput.files, true);
      });

      addMoreBtn.onclick = function () {
        addMoreInput.value = '';
        addMoreInput.click();
      };

      addMoreInput.addEventListener('change', function () {
        addFiles(addMoreInput.files, false);
      });

      // Daftarkan antrean file ke-2, ke-3, dst. tepat sebelum form disubmit
      formEl.addEventListener('submit', function () {
        activeUploadQueue = {
          formEl: formEl,
          action: target.action,
          type: target.type,
          slot: target.slot,
          extraFiles: chosenFiles.slice(1),
          setProgress: function (msg) {
            if (!progressEl) return;
            if (msg) {
              progressEl.textContent = msg;
              progressEl.classList.remove('hidden');
            } else {
              progressEl.classList.add('hidden');
            }
          },
        };
      }, true);
    });
  }

  /* ==========================================================================
   * 2. INTERSEP C.apiPost: UNGGAH OTOMATIS FILE KE-2, KE-3, DST. & BERSIHKAN
   *    FILE TAMBAHAN SAAT PENGAJUAN DIHAPUS
   * ========================================================================== */

  const origApiPost = C.apiPost;

  C.apiPost = async function (action, payload, options) {
    const res = await origApiPost(action, payload, options);

    // A. Jika ada antrean file tambahan (file ke-2, ke-3, dst.), unggah satu per satu ke Drive
    if (
      activeUploadQueue &&
      activeUploadQueue.action === action &&
      activeUploadQueue.formEl &&
      document.body.contains(activeUploadQueue.formEl) &&
      activeUploadQueue.extraFiles &&
      activeUploadQueue.extraFiles.length > 0
    ) {
      const queue = activeUploadQueue;
      activeUploadQueue = null;

      const subId = extractSubmissionId(action, payload, res);
      if (subId) {
        const totalAll = queue.extraFiles.length + 1;
        let gagal = [];

        for (let i = 0; i < queue.extraFiles.length; i++) {
          const f = queue.extraFiles[i];
          queue.setProgress('Mengunggah file ' + (i + 2) + ' dari ' + totalAll + ': ' + f.name + '...');
          try {
            const fp = await C.prepareFilePayload(f);
            await origApiPost('multi-file-upload', {
              submissionType: queue.type,
              submissionId: subId,
              slot: queue.slot,
              fileData: fp.fileData,
              fileName: fp.fileName,
              mimeType: fp.mimeType,
            }, { timeoutMs: 120000 });
          } catch (err) {
            gagal.push(f.name);
          }
        }

        queue.setProgress('');
        C.clearCache('mf_' + queue.type + '_' + subId);

        if (gagal.length > 0) {
          C.showToast(
            'Pengajuan utama tersimpan, tetapi ' + gagal.length + ' file tambahan gagal diunggah (' + gagal.join(', ') + '). Bisa diunggah ulang lewat Detail.',
            'error'
          );
        } else {
          C.showToast('Semua ' + totalAll + ' file berhasil disimpan ke Google Drive!', 'success');
        }
      }
    }

    // B. Jika aksi adalah hapus pengajuan, bersihkan juga file tambahannya di Drive & Sheet
    const delMeta = DELETE_ACTION_MAP[action];
    if (delMeta && payload) {
      let delId = '';
      for (let i = 0; i < delMeta.idKeys.length; i++) {
        if (payload[delMeta.idKeys[i]]) {
          delId = String(payload[delMeta.idKeys[i]]);
          break;
        }
      }
      if (delId) {
        try {
          await origApiPost('multi-file-delete-by-submission', {
            submissionType: delMeta.type,
            submissionId: delId,
          });
          C.clearCache('mf_' + delMeta.type + '_' + delId);
        } catch (e) {}
      }
    }

    return res;
  };

  /* ==========================================================================
   * 3. TAMPILKAN & KELOLA DAFTAR FILE TAMBAHAN DI JENDELA DETAIL PENGAJUAN
   * ========================================================================== */

  const origMountReviewNotes = C.mountReviewNotes;

  C.mountReviewNotes = function (containerId, submissionType, submissionId) {
    origMountReviewNotes(containerId, submissionType, submissionId);

    const type = String(submissionType || '').trim().toLowerCase();
    const meta = MODULE_META[type];
    const notesContainer = document.getElementById(containerId);
    if (!meta || !notesContainer || !notesContainer.parentNode) return;

    const existing = document.getElementById('multi-files-card-' + submissionId);
    if (existing) existing.remove();

    const item = findCachedSubmission(type, submissionId);
    const currentUser = C.getUser();
    const isAdmin = meta.isAdmin();
    const ownerNim = item ? (item.nim || item.user_nim || (item.user && item.user.nim) || '') : '';
    const isOwner = ownerNim && currentUser && currentUser.nim
      ? normNim(ownerNim) === normNim(currentUser.nim)
      : true;
    const isFinal = item ? isFinalStatus(item.status) : false;
    const canModify = isAdmin || (isOwner && !isFinal);

    const card = document.createElement('div');
    card.id = 'multi-files-card-' + submissionId;
    card.className = 'mt-4 p-4 rounded-xl border border-stone-200 bg-stone-50/70';

    const addControls = canModify
      ? (
        '<div class="flex flex-wrap items-center gap-2">' +
          (isAdmin
            ? '<select id="mf-slot-' + C.escapeHtml(submissionId) + '" class="px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-[11px] font-semibold text-stone-700">' +
                '<option value="request">Lampiran Tambahan</option>' +
                '<option value="final">File Final/Hasil Tambahan</option>' +
              '</select>'
            : '') +
          '<button type="button" id="mf-add-btn-' + C.escapeHtml(submissionId) + '" class="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#0B3D52] text-white hover:bg-[#10475A] transition">+ Tambah File</button>' +
          '<input type="file" multiple id="mf-add-input-' + C.escapeHtml(submissionId) + '" class="hidden" />' +
        '</div>'
      ) : '';

    card.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">' +
        '<div>' +
          '<p class="text-xs font-bold text-[#0B3D52]">Lampiran Tambahan (Multi-File)</p>' +
          '<p class="text-[11px] text-stone-500">Berkas ke-2, ke-3, dan seterusnya yang tersimpan di Google Drive.</p>' +
        '</div>' +
        addControls +
      '</div>' +
      '<div id="mf-upload-status-' + C.escapeHtml(submissionId) + '" class="hidden mb-2 p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-xs font-semibold text-[#0B3D52]"></div>' +
      '<div id="mf-items-' + C.escapeHtml(submissionId) + '" class="text-xs text-stone-400">Memeriksa lampiran tambahan...</div>';

    // Letakkan rapi di atas kotak "Batalkan & Hapus" (jika ada) atau di atas Catatan Review
    const batalBox = document.getElementById('batal-ajuan-box-' + submissionId);
    const anchor = (batalBox && batalBox.parentNode === notesContainer.parentNode) ? batalBox : notesContainer;
    notesContainer.parentNode.insertBefore(card, anchor);

    async function loadExtraFiles() {
      const listBox = document.getElementById('mf-items-' + submissionId);
      if (!listBox) return;
      try {
        const res = await origApiPost('multi-file-list', {
          submissionType: type,
          submissionId: submissionId,
        });
        const files = (res && Array.isArray(res.data)) ? res.data : [];
        if (files.length === 0) {
          listBox.innerHTML = '<p class="text-xs text-stone-400 italic py-1">Tidak ada lampiran tambahan.</p>';
          return;
        }

        listBox.innerHTML = '<div class="space-y-2">' + files.map(function (f) {
          const isFinalSlot = f.slot === 'final';
          const badge = isFinalSlot
            ? '<span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800">File Final</span>'
            : '<span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#eef5f9] text-[#0B3D52]">Lampiran</span>';
          const canDelThis = isAdmin || (canModify && (!isFinalSlot) && currentUser && normNim(f.uploaded_by_nim) === normNim(currentUser.nim));

          return (
            '<div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-stone-200">' +
              '<div class="min-w-0 flex-1">' +
                '<div class="flex items-center gap-1.5 flex-wrap">' +
                  badge +
                  '<span class="text-xs font-semibold text-stone-800 break-all">' + C.escapeHtml(f.file_name || 'Berkas') + '</span>' +
                '</div>' +
                '<p class="text-[10px] text-stone-400 mt-0.5">Oleh: ' + C.escapeHtml(f.uploaded_by_name || '-') + ' • ' + C.formatDateTime(f.created_at) + '</p>' +
              '</div>' +
              '<div class="flex items-center gap-1.5 flex-shrink-0">' +
                '<a href="' + C.escapeHtml(C.getDriveViewUrl(f.file_url || f.file_id)) + '" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#eef5f9] text-[#0B3D52] hover:bg-[#dceaf2]">Lihat</a>' +
                '<a href="' + C.escapeHtml(C.getDriveDownloadUrl(f.file_url || f.file_id)) + '" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100">Unduh</a>' +
                (canDelThis
                  ? '<button type="button" data-mf-del="' + C.escapeHtml(f.id) + '" class="px-2 py-1 rounded-lg text-[11px] font-semibold bg-red-50 text-red-600 hover:bg-red-100">Hapus</button>'
                  : '') +
              '</div>' +
            '</div>'
          );
        }).join('') + '</div>';

        listBox.querySelectorAll('[data-mf-del]').forEach(function (btn) {
          btn.onclick = async function () {
            if (!confirm('Hapus file tambahan ini dari Google Drive?')) return;
            try {
              C.setBtnLoading(btn, true, '...');
              await origApiPost('multi-file-delete', { id: btn.dataset.mfDel });
              C.showToast('File tambahan dihapus dari Google Drive.', 'success');
              loadExtraFiles();
            } catch (err) {
              C.showToast(err.message, 'error');
              C.setBtnLoading(btn, false);
            }
          };
        });
      } catch (err) {
        listBox.innerHTML = '<p class="text-xs text-red-500">' + C.escapeHtml(err.message) + '</p>';
      }
    }

    if (canModify) {
      const addBtn = document.getElementById('mf-add-btn-' + submissionId);
      const addInp = document.getElementById('mf-add-input-' + submissionId);
      const statusBox = document.getElementById('mf-upload-status-' + submissionId);

      if (addBtn && addInp) {
        addBtn.onclick = function () {
          addInp.value = '';
          addInp.click();
        };

        addInp.onchange = async function () {
          const picked = Array.from(addInp.files || []);
          if (picked.length === 0) return;

          const slotEl = document.getElementById('mf-slot-' + submissionId);
          const slot = slotEl ? slotEl.value : 'request';

          const valid = [];
          picked.slice(0, MAX_FILES_PER_UPLOAD).forEach(function (f) {
            if (f.size <= APP_CONFIG.MAX_FILE_SIZE_BYTES) valid.push(f);
            else C.showToast(f.name + ' melebihi batas ' + APP_CONFIG.MAX_FILE_SIZE_MB + ' MB.', 'error');
          });
          if (valid.length === 0) return;

          C.setBtnLoading(addBtn, true, 'Mengunggah...');
          let okCount = 0;

          for (let i = 0; i < valid.length; i++) {
            if (statusBox) {
              statusBox.textContent = 'Mengunggah file ' + (i + 1) + ' dari ' + valid.length + ': ' + valid[i].name + '...';
              statusBox.classList.remove('hidden');
            }
            try {
              const fp = await C.prepareFilePayload(valid[i]);
              await origApiPost('multi-file-upload', {
                submissionType: type,
                submissionId: submissionId,
                slot: slot,
                fileData: fp.fileData,
                fileName: fp.fileName,
                mimeType: fp.mimeType,
              }, { timeoutMs: 120000 });
              okCount++;
            } catch (err) {
              C.showToast('Gagal mengunggah ' + valid[i].name + ': ' + err.message, 'error');
            }
          }

          if (statusBox) statusBox.classList.add('hidden');
          C.setBtnLoading(addBtn, false);
          if (okCount > 0) {
            C.showToast(okCount + ' file tambahan berhasil diunggah ke Google Drive!', 'success');
            loadExtraFiles();
          }
        };
      }
    }

    loadExtraFiles();
  };

  // Pantau modal agar semua form pengajuan otomatis mendukung pilih banyak file
  const modalBody = document.getElementById('app-modal-body');
  if (modalBody && typeof MutationObserver !== 'undefined') {
    const observer = new MutationObserver(function () {
      enhanceSubmissionForms();
    });
    observer.observe(modalBody, { childList: true, subtree: true });
  }
})();