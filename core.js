/* ============================================================================
 * FILE 2: core.js
 * Mesin Utama: Sesi Login, API Google Apps Script, Cache Anti-Lemot,
 * Kompresi Gambar Otomatis, Modal, Notifikasi Toast, Template & Catatan Review
 * ============================================================================ */

window.AppCore = (function () {
  const SESSION_KEY = 'hima_hki_portal_session_v2';
  const CACHE_PREFIX = 'hima_hki_cache_v2_';

  /* ==========================================================================
   * 1. SESI PENGGUNA & HAK AKSES (RBAC 14 ROLE)
   * ========================================================================== */

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.user && parsed.token ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function saveSession(user, token) {
    const roles = Array.isArray(user.roles)
      ? user.roles
      : String(user.role || '').split(/[,;\n]+/).map(function (r) { return r.trim(); }).filter(Boolean);
    const cleanUser = {
      id: user.id || user.nim,
      nim: String(user.nim || '').trim(),
      name: String(user.name || user.nama || '').trim(),
      email: String(user.email || '').trim(),
      username: String(user.username || '').trim(),
      roles: roles,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify({ user: cleanUser, token: String(token || '') }));
    return cleanUser;
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
    clearCache('');
  }

  function getUser() {
    const s = getSession();
    return s ? s.user : null;
  }

  function getToken() {
    const s = getSession();
    return s ? s.token : '';
  }

  function getRoles() {
    const u = getUser();
    return u && Array.isArray(u.roles) ? u.roles : [];
  }

  function hasAnyRole(allowedList) {
    if (!Array.isArray(allowedList) || allowedList.length === 0) return false;
    const myRoles = getRoles().map(function (r) { return String(r).toLowerCase(); });
    return allowedList.some(function (a) { return myRoles.indexOf(String(a).toLowerCase()) !== -1; });
  }

  function isSekretaris()      { return hasAnyRole(APP_CONFIG.ROLES.SEKRETARIS); }
  function isSekretarisUmum()  { return hasAnyRole(APP_CONFIG.ROLES.SEKRETARIS_UMUM); }
  function isBendahara()       { return hasAnyRole(APP_CONFIG.ROLES.BENDAHARA); }
  function isMedia()           { return hasAnyRole(APP_CONFIG.ROLES.MEDIA); }
  function isPsdm()            { return hasAnyRole(APP_CONFIG.ROLES.PSDM); }
  function canSubmitSurat()    { return !hasAnyRole(APP_CONFIG.ROLES.TIDAK_BOLEH_AJUKAN_SURAT); }
  function canManageTemplate(feature) {
    return hasAnyRole(APP_CONFIG.TEMPLATE_ADMINS[feature] || []);
  }

  /* ==========================================================================
   * 2. CACHE BROWSER (BIAR PINDAH MENU INSTAN & TIDAK LEMOT)
   * ========================================================================== */

  function getCache(key) {
    try {
      const raw = sessionStorage.getItem(CACHE_PREFIX + key);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (obj.exp && Date.now() > obj.exp) {
        sessionStorage.removeItem(CACHE_PREFIX + key);
        return null;
      }
      return obj.data;
    } catch (e) {
      return null;
    }
  }

  function setCache(key, data, ttlMs) {
    try {
      const exp = Date.now() + (ttlMs || 180000); // default 3 menit
      sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ data: data, exp: exp }));
    } catch (e) {}
  }

  function clearCache(prefix) {
    try {
      const target = CACHE_PREFIX + (prefix || '');
      const toRemove = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && k.indexOf(target) === 0) toRemove.push(k);
      }
      toRemove.forEach(function (k) { sessionStorage.removeItem(k); });
    } catch (e) {}
  }

  /* ==========================================================================
   * 3. PENGHUBUNG API GOOGLE APPS SCRIPT
   * ========================================================================== */

  async function apiPost(action, payload, options) {
    const url = String(APP_CONFIG.APPS_SCRIPT_URL || '').trim();
    if (!url || url.indexOf('TEMPEL_LINK') !== -1) {
      throw new Error('Link Web App Google Apps Script belum dipasang di file config.js.');
    }

    const opts = options || {};
    const timeoutMs = opts.timeoutMs || 60000;
    const session = getSession();

    const body = Object.assign({ action: action }, payload || {});
    if (session && !opts.skipAuth) {
      if (!body.token) body.token = session.token;
      if (!body.userNim) body.userNim = session.user.nim;
      if (!body.roles) body.roles = session.user.roles;
    }

    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, timeoutMs);

    try {
      const res = await fetch(url, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error('Server Google Apps Script tidak mengembalikan JSON. Pastikan deploy "Siapa saja / Anyone".');
      }

      if (!res.ok || data.success === false || data.error) {
        throw new Error(data.error || data.message || 'Permintaan gagal diproses.');
      }
      return data;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('Koneksi timeout. Periksa jaringan internet atau coba ukuran file lebih kecil.');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Ambil data dengan dukungan cache instan:
   * - Jika ada di cache & forceRefresh=false, langsung kembalikan data cepat.
   * - Jika onUpdate diberikan, tetap perbarui diam-diam di belakang layar.
   */
  async function apiLoadCached(cacheKey, action, payload, opts) {
    const options = opts || {};
    const ttl = options.ttlMs || 180000;
    const cached = !options.forceRefresh ? getCache(cacheKey) : null;

    if (cached) {
      if (typeof options.onUpdate === 'function') {
        apiPost(action, payload).then(function (fresh) {
          setCache(cacheKey, fresh, ttl);
          options.onUpdate(fresh);
        }).catch(function () {});
      }
      return cached;
    }

    const fresh = await apiPost(action, payload);
    setCache(cacheKey, fresh, ttl);
    return fresh;
  }

  /* ==========================================================================
   * 4. FILE, KOMPRESI GAMBAR OTOMATIS & LINK GOOGLE DRIVE
   * ========================================================================== */

  function validateFile(file) {
    if (!file) throw new Error('File belum dipilih.');
    if (file.size > APP_CONFIG.MAX_FILE_SIZE_BYTES) {
      throw new Error('Ukuran file terlalu besar. Maksimal ' + APP_CONFIG.MAX_FILE_SIZE_MB + ' MB.');
    }
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        const res = String(reader.result || '');
        resolve(res.indexOf(',') !== -1 ? res.split(',')[1] : res);
      };
      reader.onerror = function () { reject(new Error('Gagal membaca file.')); };
      reader.readAsDataURL(blob);
    });
  }

  function compressImageIfLarge(file) {
    return new Promise(function (resolve) {
      // Hanya kompres gambar JPG/PNG/WebP yang ukurannya > 700 KB
      if (!file || !/^image\/(jpeg|jpg|png|webp)$/i.test(file.type) || file.size <= 700 * 1024) {
        resolve(file);
        return;
      }
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(objUrl);
        const maxDim = 1600;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(function (compressed) {
          if (compressed && compressed.size < file.size) {
            resolve(new File([compressed], file.name.replace(/\.png$/i, '.jpg'), { type: 'image/jpeg' }));
          } else {
            resolve(file);
          }
        }, 'image/jpeg', 0.82);
      };
      img.onerror = function () {
        URL.revokeObjectURL(objUrl);
        resolve(file);
      };
      img.src = objUrl;
    });
  }

  async function prepareFilePayload(file) {
    validateFile(file);
    const readyFile = await compressImageIfLarge(file);
    const fileData = await blobToBase64(readyFile);
    return {
      fileData: fileData,
      fileName: readyFile.name,
      mimeType: readyFile.type || 'application/octet-stream',
    };
  }

  function extractDriveId(urlOrId) {
    const s = String(urlOrId || '').trim();
    if (!s) return '';
    const m1 = s.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (m1) return m1[1];
    const m2 = s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (m2) return m2[1];
    if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
    return '';
  }

  function getDriveViewUrl(urlOrId) {
    const id = extractDriveId(urlOrId);
    return id ? 'https://drive.google.com/file/d/' + id + '/view' : String(urlOrId || '');
  }

  function getDriveDownloadUrl(urlOrId) {
    const id = extractDriveId(urlOrId);
    return id ? 'https://drive.google.com/uc?export=download&id=' + id : String(urlOrId || '');
  }

  function renderFileActions(url, fileName, fallbackLabel) {
    if (!url) return '<span class="text-xs text-stone-400 italic">Belum ada file</span>';
    const label = escapeHtml(fileName || fallbackLabel || 'Berkas');
    const viewUrl = escapeHtml(getDriveViewUrl(url));
    const dlUrl = escapeHtml(getDriveDownloadUrl(url));
    return (
      '<div class="flex flex-wrap items-center gap-2">' +
        '<span class="text-xs font-medium text-stone-700 truncate max-w-[200px]" title="' + label + '">' + label + '</span>' +
        '<a href="' + viewUrl + '" target="_blank" rel="noopener" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#eef5f9] text-[#0B3D52] hover:bg-[#dceaf2] transition">Lihat</a>' +
        '<a href="' + dlUrl + '" target="_blank" rel="noopener" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition">Unduh</a>' +
      '</div>'
    );
  }

  /* ==========================================================================
   * 5. FORMATTER, ESCAPE HTML & BADGE STATUS
   * ========================================================================== */

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(val) {
    if (!val) return '-';
    const d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatDateTime(val) {
    if (!val) return '-';
    const d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString('id-ID', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  }

  function formatRupiah(num) {
    if (num === null || num === undefined || num === '' || isNaN(Number(num))) return '-';
    return 'Rp ' + Number(num).toLocaleString('id-ID');
  }

  function renderStatusBadge(status) {
    const raw = String(status || 'Diajukan').trim();
    const low = raw.toLowerCase();
    let label = raw;
    let cls = 'bg-amber-50 text-amber-700 border-amber-200';
    let dot = 'bg-amber-500';

    if (low === 'pending' || low === 'diajukan') {
      label = 'Diajukan';
    } else if (low === 'processing' || low === 'diproses') {
      label = 'Diproses';
      cls = 'bg-sky-50 text-sky-700 border-sky-200';
      dot = 'bg-sky-500';
    } else if (low === 'completed' || low === 'selesai' || low === 'diterima') {
      label = low === 'diterima' ? 'Diterima' : 'Selesai';
      cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
      dot = 'bg-emerald-500';
    } else if (low === 'rejected' || low === 'ditolak') {
      label = 'Ditolak';
      cls = 'bg-red-50 text-red-700 border-red-200';
      dot = 'bg-red-500';
    }

    return (
      '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ' + cls + '">' +
        '<span class="w-1.5 h-1.5 rounded-full ' + dot + '"></span>' +
        escapeHtml(label) +
      '</span>'
    );
  }

  function renderUrgensiBadge(urgensi) {
    const u = String(urgensi || 'Normal').trim();
    let cls = 'bg-stone-100 text-stone-700 border-stone-200';
    if (u === 'Mendesak') cls = 'bg-orange-50 text-orange-700 border-orange-200';
    if (u === 'Sangat Mendesak') cls = 'bg-red-50 text-red-700 border-red-200';
    return '<span class="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ' + cls + '">' + escapeHtml(u) + '</span>';
  }

  /* ==========================================================================
   * 6. UI HELPERS: TOAST, MODAL & LOADING TOMBOL
   * ========================================================================== */

  function showToast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container) { alert(message); return; }
    const tone = type === 'error'
      ? 'bg-red-600 text-white'
      : type === 'success'
      ? 'bg-emerald-700 text-white'
      : 'bg-[#0B3D52] text-white';

    const el = document.createElement('div');
    el.className = 'px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2 transition-all duration-300 ' + tone;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      setTimeout(function () { el.remove(); }, 300);
    }, 3600);
  }

  function openModal(title, bodyHtml, maxWidth) {
    const overlay = document.getElementById('app-modal-overlay');
    const box = document.getElementById('app-modal-box');
    const titleEl = document.getElementById('app-modal-title');
    const bodyEl = document.getElementById('app-modal-body');
    if (!overlay || !box) return;

    box.className = 'bg-white rounded-2xl shadow-2xl w-full overflow-hidden flex flex-col max-h-[90vh] ' + (maxWidth || 'max-w-2xl');
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
  }

  function closeModal() {
    const overlay = document.getElementById('app-modal-overlay');
    if (!overlay) return;
    overlay.classList.add('hidden');
    overlay.classList.remove('flex');
  }

  function setBtnLoading(btn, loading, text) {
    if (!btn) return;
    if (loading) {
      btn.dataset.origText = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span class="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2"></span>' + escapeHtml(text || 'Memproses...');
    } else {
      btn.disabled = false;
      if (btn.dataset.origText) btn.innerHTML = btn.dataset.origText;
    }
  }

  /* ==========================================================================
   * 7. WIDGET BERSAMA: TEMPLATE DOKUMEN (100% GOOGLE DRIVE)
   * ========================================================================== */

  function mountTemplateSection(containerId, feature) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const isAdmin = canManageTemplate(feature);
    const cacheKey = 'templates_' + feature;

    el.innerHTML =
      '<div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-5 mb-6">' +
        '<div class="flex flex-wrap items-center justify-between gap-3 mb-3">' +
          '<div>' +
            '<h3 class="text-sm font-bold text-[#0B3D52] flex items-center gap-2">' +
              '<i data-lucide="file-stack" class="w-4 h-4 text-[#b8954a]"></i> Template Dokumen' +
            '</h3>' +
            '<p class="text-xs text-stone-500 mt-0.5">Unduh format resmi dari Google Drive sebelum mengajukan.</p>' +
          '</div>' +
          (isAdmin
            ? '<button type="button" id="btn-add-tpl-' + feature + '" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A] transition">+ Tambah Template</button>'
            : '') +
        '</div>' +
        '<div id="tpl-list-' + feature + '" class="text-xs text-stone-400">Memuat template...</div>' +
      '</div>';

    if (window.lucide) window.lucide.createIcons();

    function renderItems(items) {
      const listEl = document.getElementById('tpl-list-' + feature);
      if (!listEl) return;
      if (!items || items.length === 0) {
        listEl.innerHTML = '<p class="text-xs text-stone-400 italic py-2">Belum ada template tersedia.</p>';
        return;
      }
      listEl.innerHTML = '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + items.map(function (t) {
        return (
          '<div class="flex items-center justify-between gap-3 p-3 rounded-xl border border-stone-200 bg-stone-50/70">' +
            '<div class="min-w-0">' +
              '<p class="text-sm font-semibold text-stone-800 truncate">' + escapeHtml(t.title) + '</p>' +
              '<p class="text-[11px] text-stone-500 truncate">' + escapeHtml(t.file_name || 'File Template') + ' • ' + formatDate(t.updated_at) + '</p>' +
            '</div>' +
            '<div class="flex items-center gap-1.5 flex-shrink-0">' +
              '<a href="' + escapeHtml(getDriveViewUrl(t.file_url || t.file_path)) + '" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white border border-stone-200 text-[#0B3D52] hover:bg-[#eef5f9]">Lihat</a>' +
              '<a href="' + escapeHtml(getDriveDownloadUrl(t.file_url || t.file_path)) + '" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700">Unduh</a>' +
              (isAdmin
                ? '<button type="button" data-del-tpl="' + escapeHtml(t.id) + '" class="px-2 py-1 rounded-lg text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100">Hapus</button>'
                : '') +
            '</div>' +
          '</div>'
        );
      }).join('') + '</div>';

      if (isAdmin) {
        listEl.querySelectorAll('[data-del-tpl]').forEach(function (btn) {
          btn.onclick = async function () {
            if (!confirm('Hapus template ini dari database & Google Drive?')) return;
            setBtnLoading(btn, true, '...');
            try {
              await apiPost('template-delete', { feature: feature, id: btn.dataset.delTpl });
              clearCache(cacheKey);
              showToast('Template berhasil dihapus.', 'success');
              load(true);
            } catch (err) {
              showToast(err.message, 'error');
              setBtnLoading(btn, false);
            }
          };
        });
      }
    }

    async function load(force) {
      try {
        const res = await apiLoadCached(cacheKey, 'template-list', { feature: feature }, {
          forceRefresh: force,
          onUpdate: function (fresh) { renderItems(fresh.data || []); },
        });
        renderItems(res.data || []);
      } catch (err) {
        const listEl = document.getElementById('tpl-list-' + feature);
        if (listEl) listEl.innerHTML = '<p class="text-xs text-red-500">' + escapeHtml(err.message) + '</p>';
      }
    }

    if (isAdmin) {
      const addBtn = document.getElementById('btn-add-tpl-' + feature);
      if (addBtn) {
        addBtn.onclick = function () {
          openModal(
            'Tambah Template Dokumen',
            '<form id="form-add-tpl" class="space-y-4">' +
              '<div>' +
                '<label class="block text-xs font-semibold text-stone-700 mb-1">Judul Template *</label>' +
                '<input type="text" name="title" required placeholder="Contoh: Format Surat Undangan Resmi" class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B3D52]" />' +
              '</div>' +
              '<div>' +
                '<label class="block text-xs font-semibold text-stone-700 mb-1">Pilih File Template (Maks. ' + APP_CONFIG.MAX_FILE_SIZE_MB + ' MB) *</label>' +
                '<input type="file" name="file" required class="w-full text-sm text-stone-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#eef5f9] file:text-[#0B3D52]" />' +
              '</div>' +
              '<div class="flex justify-end gap-2 pt-2">' +
                '<button type="button" onclick="AppCore.closeModal()" class="px-4 py-2 rounded-xl text-sm font-medium bg-stone-100 text-stone-700">Batal</button>' +
                '<button type="submit" id="btn-submit-tpl" class="px-4 py-2 rounded-xl text-sm font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A]">Upload ke Google Drive</button>' +
              '</div>' +
            '</form>',
            'max-w-lg'
          );

          document.getElementById('form-add-tpl').onsubmit = async function (e) {
            e.preventDefault();
            const btn = document.getElementById('btn-submit-tpl');
            const title = this.title.value.trim();
            const file = this.file.files[0];
            try {
              setBtnLoading(btn, true, 'Mengunggah...');
              const fp = await prepareFilePayload(file);
              await apiPost('template-create', {
                feature: feature,
                title: title,
                fileData: fp.fileData,
                fileName: fp.fileName,
                fileType: fp.mimeType,
              }, { timeoutMs: 120000 });
              clearCache(cacheKey);
              closeModal();
              showToast('Template berhasil diunggah ke Google Drive!', 'success');
              load(true);
            } catch (err) {
              showToast(err.message, 'error');
              setBtnLoading(btn, false);
            }
          };
        };
      }
    }

    load(false);
  }

  /* ==========================================================================
   * 8. WIDGET BERSAMA: CATATAN REVIEW / DISKUSI (GOOGLE SHEETS)
   * ========================================================================== */

  function mountReviewNotes(containerId, submissionType, submissionId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const me = getUser();

    el.innerHTML =
      '<div class="mt-5 pt-4 border-t border-stone-200">' +
        '<h4 class="text-xs font-bold uppercase tracking-wider text-stone-500 mb-3">Catatan Review & Diskusi</h4>' +
        '<div id="notes-list-' + submissionId + '" class="space-y-2 mb-3 max-h-56 overflow-y-auto text-xs text-stone-400">Memuat catatan...</div>' +
        '<form id="notes-form-' + submissionId + '" class="flex gap-2">' +
          '<input type="text" name="note" required placeholder="Tulis catatan revisi atau balasan..." class="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B3D52]" />' +
          '<button type="submit" id="notes-btn-' + submissionId + '" class="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0B3D52] text-white hover:bg-[#10475A]">Kirim</button>' +
        '</form>' +
      '</div>';

    async function loadNotes() {
      const listEl = document.getElementById('notes-list-' + submissionId);
      if (!listEl) return;
      try {
        const res = await apiPost('notes-list', { submissionType: submissionType, submissionId: submissionId });
        const items = res.data || [];
        if (items.length === 0) {
          listEl.innerHTML = '<p class="text-xs text-stone-400 italic">Belum ada catatan.</p>';
          return;
        }
        listEl.innerHTML = items.map(function (n) {
          const isMine = me && String(n.author_nim) === String(me.nim);
          return (
            '<div class="p-3 rounded-xl border ' + (isMine ? 'bg-[#eef5f9] border-[#cde0ec]' : 'bg-stone-50 border-stone-200') + '">' +
              '<div class="flex items-center justify-between gap-2 mb-1">' +
                '<span class="text-xs font-bold text-[#0B3D52]">' + escapeHtml(n.author_name) + ' <span class="font-normal text-stone-500">(' + escapeHtml(n.author_role) + ')</span></span>' +
                '<span class="text-[11px] text-stone-400">' + formatDateTime(n.created_at) + '</span>' +
              '</div>' +
              '<p class="text-sm text-stone-700 whitespace-pre-wrap">' + escapeHtml(n.note) + '</p>' +
            '</div>'
          );
        }).join('');
        listEl.scrollTop = listEl.scrollHeight;
      } catch (err) {
        listEl.innerHTML = '<p class="text-xs text-red-500">' + escapeHtml(err.message) + '</p>';
      }
    }

    const form = document.getElementById('notes-form-' + submissionId);
    if (form) {
      form.onsubmit = async function (e) {
        e.preventDefault();
        const input = form.note;
        const btn = document.getElementById('notes-btn-' + submissionId);
        const text = input.value.trim();
        if (!text) return;
        try {
          setBtnLoading(btn, true, '...');
          await apiPost('notes-create', {
            submissionType: submissionType,
            submissionId: submissionId,
            note: text,
            authorRole: (getRoles()[0] || 'Anggota'),
          });
          input.value = '';
          loadNotes();
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setBtnLoading(btn, false);
        }
      };
    }

    loadNotes();
  }

  return {
    getSession: getSession,
    saveSession: saveSession,
    clearSession: clearSession,
    getUser: getUser,
    getToken: getToken,
    getRoles: getRoles,
    hasAnyRole: hasAnyRole,
    isSekretaris: isSekretaris,
    isSekretarisUmum: isSekretarisUmum,
    isBendahara: isBendahara,
    isMedia: isMedia,
    isPsdm: isPsdm,
    canSubmitSurat: canSubmitSurat,
    canManageTemplate: canManageTemplate,
    getCache: getCache,
    setCache: setCache,
    clearCache: clearCache,
    apiPost: apiPost,
    apiLoadCached: apiLoadCached,
    validateFile: validateFile,
    prepareFilePayload: prepareFilePayload,
    extractDriveId: extractDriveId,
    getDriveViewUrl: getDriveViewUrl,
    getDriveDownloadUrl: getDriveDownloadUrl,
    renderFileActions: renderFileActions,
    escapeHtml: escapeHtml,
    formatDate: formatDate,
    formatDateTime: formatDateTime,
    formatRupiah: formatRupiah,
    renderStatusBadge: renderStatusBadge,
    renderUrgensiBadge: renderUrgensiBadge,
    showToast: showToast,
    openModal: openModal,
    closeModal: closeModal,
    setBtnLoading: setBtnLoading,
    mountTemplateSection: mountTemplateSection,
    mountReviewNotes: mountReviewNotes,
  };
})();