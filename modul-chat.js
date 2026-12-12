/* ============================================================================
 * FILE TAMBAHAN: modul-chat.js
 * Fitur Pesan / Chat per Bidang (Anggota <-> Sekretaris, Bendahara, Media, PSDM)
 * Dilengkapi auto-cek pesan baru tiap 6 detik saat ruang chat terbuka.
 * ============================================================================ */

window.ModulChat = (function () {
  const C = window.AppCore;
  let pollTimer = null;

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function formatShortTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    if (sameDay) {
      return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }) + ' ' +
      d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  }

  async function refreshSidebarBadge() {
    const badge = document.getElementById('nav-chat-badge');
    if (!badge) return;
    try {
      const res = await C.apiPost('chat-summary', {});
      const total = Number((res.data && res.data.total_unread) || 0);
      if (total > 0) {
        badge.textContent = total > 99 ? '99+' : String(total);
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    } catch (e) {}
  }

  function renderChat(root) {
    stopPolling();

    let adminBidangs = [];
    let memberRooms = [];
    let adminRooms = [];
    let activeMode = 'member'; // 'member' | 'admin'
    let activeBidangFilter = 'ALL';
    let selectedRoom = null;
    let currentMessages = [];
    let isLoadingRoom = false;

    const quickRepliesMember = [
      'Assalamu\'alaikum, saya baru saja mengajukan berkas, mohon dicek ya.',
      'Assalamu\'alaikum, izin menanyakan perkembangan pengajuan saya.',
      'Terima kasih banyak atas bantuannya!',
    ];

    root.innerHTML =
      '<div class="flex flex-wrap items-start justify-between gap-3 mb-5">' +
        '<div>' +
          '<h1 class="text-2xl font-bold text-[#0B3D52]">Pesan & Chat Pengelola</h1>' +
          '<p class="text-sm text-stone-500 mt-1">Hubungi Sekretaris, Bendahara, Admin Media, atau Admin PSDM langsung dari portal.</p>' +
        '</div>' +
        '<button id="btn-ref-chat" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-stone-200 text-stone-700 hover:bg-stone-50 transition">Segarkan Chat</button>' +
      '</div>' +

      '<div class="bg-white rounded-2xl border border-stone-200/90 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[560px] max-h-[75vh]">' +
        /* PANEL KIRI: DAFTAR BIDANG / INBOX */
        '<div id="chat-left-panel" class="md:col-span-4 border-r border-stone-200 flex flex-col bg-stone-50/50 min-h-0">' +
          '<div id="chat-mode-tabs" class="p-3 border-b border-stone-200 bg-white"></div>' +
          '<div id="chat-bidang-filter" class="hidden px-3 py-2 border-b border-stone-200 bg-stone-50 flex flex-wrap gap-1.5"></div>' +
          '<div id="chat-room-list" class="flex-1 overflow-y-auto divide-y divide-stone-100 text-sm text-stone-400 p-2">' +
            '<div class="py-10 text-center text-xs">Memuat ruang obrolan...</div>' +
          '</div>' +
        '</div>' +

        /* PANEL KANAN: RUANG OBROLAN */
        '<div id="chat-right-panel" class="hidden md:flex md:col-span-8 flex-col bg-[#f5f8fb] min-h-0">' +
          '<div id="chat-empty-state" class="flex-1 flex flex-col items-center justify-center p-8 text-center text-stone-400">' +
            '<div class="w-14 h-14 rounded-2xl bg-[#eef5f9] text-[#0B3D52] flex items-center justify-center mb-3">' +
              '<i data-lucide="message-square" class="w-6 h-6"></i>' +
            '</div>' +
            '<p class="text-sm font-bold text-stone-700">Pilih Bidang atau Pesan di Sebelah Kiri</p>' +
            '<p class="text-xs text-stone-400 mt-1 max-w-xs">Setelah mengajukan surat, proposal, LPJ, dana, atau konten, Anda bisa langsung berkoordinasi di sini.</p>' +
          '</div>' +

          '<div id="chat-active-wrap" class="hidden flex-1 flex flex-col min-h-0">' +
            /* Header Ruang Chat */
            '<div class="px-4 py-3 bg-white border-b border-stone-200 flex items-center justify-between gap-3">' +
              '<div class="flex items-center gap-2.5 min-w-0">' +
                '<button type="button" id="btn-chat-back" class="md:hidden px-2.5 py-1.5 rounded-lg bg-stone-100 text-stone-700 text-xs font-bold">←</button>' +
                '<div id="chat-hdr-avatar" class="w-9 h-9 rounded-xl bg-[#0B3D52] text-[#e5c98a] font-bold text-xs flex items-center justify-center flex-shrink-0">S</div>' +
                '<div class="min-w-0">' +
                  '<h3 id="chat-hdr-title" class="text-sm font-bold text-[#0B3D52] truncate">-</h3>' +
                  '<p id="chat-hdr-sub" class="text-[11px] text-stone-500 truncate">-</p>' +
                '</div>' +
              '</div>' +
              '<span class="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex-shrink-0">Auto-cek 6 dtk</span>' +
            '</div>' +

            /* Daftar Gelembung Pesan */
            '<div id="chat-messages-box" class="flex-1 overflow-y-auto p-4 space-y-3"></div>' +

            /* Tombol Pesan Cepat (khusus mode anggota) */
            '<div id="chat-quick-bar" class="hidden px-4 py-2 bg-white/80 border-t border-stone-200/70 flex flex-wrap gap-1.5"></div>' +

            /* Form Kirim Pesan */
            '<form id="chat-send-form" class="p-3 bg-white border-t border-stone-200 flex items-end gap-2">' +
              '<textarea id="chat-input" rows="1" required placeholder="Tulis pesan di sini... (Enter untuk kirim)" ' +
                'class="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm resize-none max-h-28 focus:outline-none focus:ring-2 focus:ring-[#0B3D52]"></textarea>' +
              '<button type="submit" id="btn-chat-send" class="px-4 py-2.5 rounded-xl text-xs font-bold bg-[#0B3D52] text-white hover:bg-[#10475A] transition flex-shrink-0">Kirim</button>' +
            '</form>' +
          '</div>' +
        '</div>' +
      '</div>';

    if (window.lucide) window.lucide.createIcons();

    function showMobileChatPane(showRight) {
      const left = document.getElementById('chat-left-panel');
      const right = document.getElementById('chat-right-panel');
      if (!left || !right) return;
      if (showRight) {
        left.classList.add('hidden', 'md:flex');
        right.classList.remove('hidden');
        right.classList.add('flex');
      } else {
        left.classList.remove('hidden');
        right.classList.add('hidden', 'md:flex');
      }
    }

    function renderModeTabs() {
      const box = document.getElementById('chat-mode-tabs');
      if (!box) return;
      const unreadMem = memberRooms.reduce(function (s, r) { return s + (r.unread_count || 0); }, 0);
      const unreadAdm = adminRooms.reduce(function (s, r) { return s + (r.unread_count || 0); }, 0);

      if (adminBidangs.length === 0) {
        box.innerHTML = '<p class="text-xs font-bold text-[#0B3D52] px-1">Pilih Bidang Tujuan Chat</p>';
        return;
      }

      box.innerHTML =
        '<div class="grid grid-cols-2 gap-1.5 bg-stone-100 p-1 rounded-xl">' +
          '<button type="button" id="chat-tab-admin" class="py-2 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ' +
            (activeMode === 'admin' ? 'bg-[#0B3D52] text-white shadow-sm' : 'text-stone-600 hover:text-stone-800') + '">' +
            'Inbox Masuk' +
            (unreadAdm > 0 ? '<span class="px-1.5 py-0.5 rounded-full text-[10px] bg-red-500 text-white">' + unreadAdm + '</span>' : '') +
          '</button>' +
          '<button type="button" id="chat-tab-member" class="py-2 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ' +
            (activeMode === 'member' ? 'bg-[#0B3D52] text-white shadow-sm' : 'text-stone-600 hover:text-stone-800') + '">' +
            'Chat Bidang' +
            (unreadMem > 0 ? '<span class="px-1.5 py-0.5 rounded-full text-[10px] bg-red-500 text-white">' + unreadMem + '</span>' : '') +
          '</button>' +
        '</div>';

      document.getElementById('chat-tab-admin').onclick = function () {
        activeMode = 'admin';
        selectedRoom = null;
        renderModeTabs();
        renderBidangFilter();
        renderRoomList();
        renderActiveRoomHeader();
      };
      document.getElementById('chat-tab-member').onclick = function () {
        activeMode = 'member';
        selectedRoom = null;
        renderModeTabs();
        renderBidangFilter();
        renderRoomList();
        renderActiveRoomHeader();
      };
    }

    function renderBidangFilter() {
      const box = document.getElementById('chat-bidang-filter');
      if (!box) return;
      if (activeMode !== 'admin' || adminBidangs.length <= 1) {
        box.classList.add('hidden');
        return;
      }
      box.classList.remove('hidden');
      const chips = ['ALL'].concat(adminBidangs);
      box.innerHTML = chips.map(function (k) {
        const active = activeBidangFilter === k;
        return '<button type="button" data-bf="' + k + '" class="px-2.5 py-1 rounded-lg text-[11px] font-bold transition ' +
          (active ? 'bg-[#0B3D52] text-white' : 'bg-white border border-stone-200 text-stone-600') + '">' +
          (k === 'ALL' ? 'Semua' : k) + '</button>';
      }).join('');

      box.querySelectorAll('[data-bf]').forEach(function (btn) {
        btn.onclick = function () {
          activeBidangFilter = btn.dataset.bf;
          renderBidangFilter();
          renderRoomList();
        };
      });
    }

    function renderRoomList() {
      const box = document.getElementById('chat-room-list');
      if (!box) return;

      const list = activeMode === 'admin'
        ? adminRooms.filter(function (r) { return activeBidangFilter === 'ALL' || r.bidang === activeBidangFilter; })
        : memberRooms;

      if (list.length === 0) {
        box.innerHTML = '<div class="py-10 px-4 text-center text-xs text-stone-400">' +
          (activeMode === 'admin' ? 'Belum ada pesan masuk dari anggota untuk bidang Anda.' : 'Ruang chat belum tersedia.') +
        '</div>';
        return;
      }

      box.innerHTML = list.map(function (r) {
        const isSel = selectedRoom && selectedRoom.room_id === r.room_id && selectedRoom.mode === activeMode;
        const title = activeMode === 'admin' ? r.member_name : ('Chat ' + r.label);
        const sub = activeMode === 'admin'
          ? (r.label + ' • ' + r.member_nim)
          : (r.desc || '');
        const preview = r.last_message
          ? C.escapeHtml(r.last_message)
          : '<span class="italic text-stone-400">Belum ada pesan — klik untuk mulai</span>';

        return (
          '<button type="button" data-room-id="' + C.escapeHtml(r.room_id) + '" ' +
            'class="w-full text-left p-3 rounded-xl transition mb-1 ' +
            (isSel ? 'bg-[#eef5f9] border border-[#0B3D52]/30' : 'hover:bg-white border border-transparent') + '">' +
            '<div class="flex items-start justify-between gap-2">' +
              '<div class="min-w-0 flex-1">' +
                '<div class="flex items-center gap-1.5">' +
                  '<p class="text-xs font-bold text-[#0B3D52] truncate">' + C.escapeHtml(title) + '</p>' +
                  (r.unread_count > 0
                    ? '<span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-red-500 text-white">' + r.unread_count + '</span>'
                    : '') +
                '</div>' +
                '<p class="text-[10px] font-semibold text-[#b8954a] truncate">' + C.escapeHtml(sub) + '</p>' +
                '<p class="text-xs text-stone-500 truncate mt-1">' + preview + '</p>' +
              '</div>' +
              '<span class="text-[10px] text-stone-400 flex-shrink-0">' + formatShortTime(r.last_at) + '</span>' +
            '</div>' +
          '</button>'
        );
      }).join('');

      box.querySelectorAll('[data-room-id]').forEach(function (btn) {
        btn.onclick = function () {
          const found = list.find(function (x) { return x.room_id === btn.dataset.roomId; });
          if (found) selectRoom(found, activeMode);
        };
      });
    }

    function renderActiveRoomHeader() {
      const emptyEl = document.getElementById('chat-empty-state');
      const wrapEl = document.getElementById('chat-active-wrap');
      if (!emptyEl || !wrapEl) return;

      if (!selectedRoom) {
        emptyEl.classList.remove('hidden');
        wrapEl.classList.add('hidden');
        return;
      }

      emptyEl.classList.add('hidden');
      wrapEl.classList.remove('hidden');

      const title = selectedRoom.mode === 'admin'
        ? selectedRoom.member_name
        : ('Chat ' + selectedRoom.label);
      const sub = selectedRoom.mode === 'admin'
        ? ('NIM ' + selectedRoom.member_nim + ' • Bidang ' + selectedRoom.label)
        : (selectedRoom.desc || 'Pengelola HIMA HKI');

      document.getElementById('chat-hdr-avatar').textContent = title.charAt(0).toUpperCase();
      document.getElementById('chat-hdr-title').textContent = title;
      document.getElementById('chat-hdr-sub').textContent = sub;

      const quickBar = document.getElementById('chat-quick-bar');
      if (quickBar) {
        if (selectedRoom.mode === 'member') {
          quickBar.classList.remove('hidden');
          quickBar.innerHTML = quickRepliesMember.map(function (txt, i) {
            return '<button type="button" data-qr="' + i + '" class="px-2.5 py-1 rounded-full text-[11px] bg-[#eef5f9] text-[#0B3D52] hover:bg-[#dceaf2] transition truncate max-w-[260px]">' + C.escapeHtml(txt) + '</button>';
          }).join('');
          quickBar.querySelectorAll('[data-qr]').forEach(function (b) {
            b.onclick = function () {
              const inp = document.getElementById('chat-input');
              if (inp) { inp.value = quickRepliesMember[Number(b.dataset.qr)]; inp.focus(); }
            };
          });
        } else {
          quickBar.classList.add('hidden');
        }
      }
    }

    function renderMessages(scrollToBottom) {
      const box = document.getElementById('chat-messages-box');
      if (!box) return;

      if (!currentMessages || currentMessages.length === 0) {
        box.innerHTML =
          '<div class="py-12 text-center text-xs text-stone-400">' +
            'Belum ada percakapan di ruang ini. Ketik pesan pertama Anda di bawah.' +
          '</div>';
        return;
      }

      const viewMode = selectedRoom ? selectedRoom.mode : 'member';
      const wasNearBottom = (box.scrollHeight - box.scrollTop - box.clientHeight) < 80;

      box.innerHTML = currentMessages.map(function (m) {
        // Jika sedang di mode anggota, pesan 'member' ada di kanan; jika mode admin, pesan 'admin' ada di kanan
        const isMineBubble = (viewMode === 'member' && m.sender_type === 'member') ||
          (viewMode === 'admin' && m.sender_type === 'admin');

        const bubbleCls = isMineBubble
          ? 'bg-[#0B3D52] text-white rounded-2xl rounded-tr-sm ml-auto'
          : 'bg-white text-stone-800 border border-stone-200 rounded-2xl rounded-tl-sm mr-auto';

        const metaCls = isMineBubble ? 'text-sky-100/80' : 'text-stone-400';

        return (
          '<div class="flex flex-col ' + (isMineBubble ? 'items-end' : 'items-start') + '">' +
            '<div class="max-w-[85%] sm:max-w-[75%] px-4 py-2.5 shadow-sm ' + bubbleCls + '">' +
              '<p class="text-[11px] font-bold mb-0.5 ' + (isMineBubble ? 'text-[#e5c98a]' : 'text-[#0B3D52]') + '">' +
                C.escapeHtml(m.sender_name) + ' <span class="font-normal opacity-80">(' + C.escapeHtml(m.sender_role) + ')</span>' +
              '</p>' +
              '<p class="text-sm whitespace-pre-wrap break-words leading-relaxed">' + C.escapeHtml(m.message) + '</p>' +
              '<p class="text-[10px] text-right mt-1 ' + metaCls + '">' + formatShortTime(m.created_at) + '</p>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      if (scrollToBottom || wasNearBottom) {
        box.scrollTop = box.scrollHeight;
      }
    }

    async function selectRoom(roomObj, mode) {
      selectedRoom = Object.assign({}, roomObj, { mode: mode });
      renderRoomList();
      renderActiveRoomHeader();
      showMobileChatPane(true);

      const box = document.getElementById('chat-messages-box');
      if (box) box.innerHTML = '<div class="py-10 text-center text-xs text-stone-400">Memuat percakapan...</div>';

      await loadActiveMessages(true);
      startPolling();
    }

    async function loadActiveMessages(scrollBottom) {
      if (!selectedRoom || isLoadingRoom) return;
      isLoadingRoom = true;
      try {
        const res = await C.apiPost('chat-messages', {
          roomId: selectedRoom.room_id,
          viewAs: selectedRoom.mode,
        });
        currentMessages = (res.data && res.data.messages) || [];
        renderMessages(scrollBottom);

        // Reset unread lokal untuk room yang sedang dibuka
        const arr = selectedRoom.mode === 'admin' ? adminRooms : memberRooms;
        const target = arr.find(function (x) { return x.room_id === selectedRoom.room_id; });
        if (target && target.unread_count > 0) {
          target.unread_count = 0;
          renderModeTabs();
          renderRoomList();
          refreshSidebarBadge();
        }
      } catch (err) {
        if (scrollBottom) C.showToast(err.message, 'error');
      } finally {
        isLoadingRoom = false;
      }
    }

    async function loadRooms(keepSelection) {
      try {
        const res = await C.apiPost('chat-rooms', {});
        const d = res.data || {};
        adminBidangs = d.admin_bidangs || [];
        memberRooms = d.member_rooms || [];
        adminRooms = d.admin_rooms || [];

        if (!keepSelection && adminBidangs.length > 0 && adminRooms.length > 0) {
          activeMode = 'admin';
        }
        renderModeTabs();
        renderBidangFilter();
        renderRoomList();
        refreshSidebarBadge();
      } catch (err) {
        const box = document.getElementById('chat-room-list');
        if (box) box.innerHTML = '<div class="p-4 text-xs text-red-500">' + C.escapeHtml(err.message) + '</div>';
      }
    }

    function startPolling() {
      stopPolling();
      pollTimer = setInterval(function () {
        if (!document.getElementById('chat-messages-box')) {
          stopPolling();
          return;
        }
        if (selectedRoom) {
          loadActiveMessages(false);
        }
      }, 6000);
    }

    /* Kirim Pesan */
    const form = document.getElementById('chat-send-form');
    const input = document.getElementById('chat-input');

    input.onkeydown = function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        form.requestSubmit();
      }
    };

    form.onsubmit = async function (e) {
      e.preventDefault();
      if (!selectedRoom) return;
      const text = input.value.trim();
      if (!text) return;

      const btn = document.getElementById('btn-chat-send');
      try {
        C.setBtnLoading(btn, true, '...');
        const res = await C.apiPost('chat-send', {
          roomId: selectedRoom.room_id,
          bidang: selectedRoom.bidang,
          memberNim: selectedRoom.member_nim,
          viewAs: selectedRoom.mode,
          message: text,
        });
        input.value = '';
        if (res.data) {
          currentMessages.push(res.data);
          renderMessages(true);
        }
        loadRooms(true);
      } catch (err) {
        C.showToast(err.message, 'error');
      } finally {
        C.setBtnLoading(btn, false);
        input.focus();
      }
    };

    document.getElementById('btn-chat-back').onclick = function () {
      showMobileChatPane(false);
    };

    document.getElementById('btn-ref-chat').onclick = function () {
      loadRooms(true);
      if (selectedRoom) loadActiveMessages(true);
    };

    loadRooms(false);
  }

  return {
    renderChat: renderChat,
    stopPolling: stopPolling,
    refreshSidebarBadge: refreshSidebarBadge,
  };
})();