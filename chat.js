/* =====================================================
   LCU FindMe — Modern Campus Chat System (chat.js)
   Shared reusable chat panel for Student & Staff portals
   ===================================================== */

(function (global) {
  'use strict';

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatChatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function formatShortDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return formatChatTime(iso);
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  function createController(config) {
    const state = {
      rootEl: null,
      mode: config.mode || 'student', // 'student' | 'staff'
      sidebarTab: 'conversations', // 'conversations' | 'directory'
      searchQuery: '',
      conversations: [],
      contactsPrimary: [],
      contactsSecondary: [],
      activePartner: null,
      activeItemContext: null,
      messages: [],
      totalUnread: 0,
      pollTimer: null,
      isSending: false
    };

    const notify = (msg, type = 'info') => {
      if (typeof config.onToast === 'function') config.onToast(msg, type);
    };

    const getAuthHeaders = () => {
      const token = typeof config.getToken === 'function'
        ? config.getToken()
        : localStorage.getItem('lcu_findme_token');
      return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token || ''}`
      };
    };

    const updateUnreadBadges = (count) => {
      state.totalUnread = count || 0;
      (config.badgeSelectors || []).forEach(sel => {
        document.querySelectorAll(sel).forEach(el => {
          el.textContent = count > 99 ? '99+' : String(count || 0);
          el.style.display = count > 0 ? (el.classList.contains('db-mob-badge') ? 'flex' : 'inline-flex') : 'none';
        });
      });
    };

    const getPartnerSubtitle = (p) => {
      if (!p) return '';
      if (p.role === 'staff') {
        return [p.department && p.department !== 'Staff' ? p.department : 'Staff & Faculty', p.faculty && p.faculty !== 'Staff & Faculty' && p.faculty !== 'Staff' ? p.faculty : '']
          .filter(Boolean)
          .join(' • ');
      }
      if (p.role === 'admin') return 'SAT Leadership / Security Desk';
      const parts = [];
      if (p.matricNumber && p.matricNumber !== 'n/a') parts.push(p.matricNumber.toUpperCase());
      if (p.department && p.department !== 'N/A') parts.push(p.department);
      return parts.join(' • ') || 'Verified Student';
    };

    const getRoleBadge = (p) => {
      if (!p) return '';
      if (p.role === 'staff') return `<span class="chat-role-pill staff">Staff / Lecturer</span>`;
      if (p.role === 'admin') return `<span class="chat-role-pill admin">SAT Admin</span>`;
      return p.isActivated
        ? `<span class="chat-role-pill student">Activated Student</span>`
        : `<span class="chat-role-pill">Student</span>`;
    };

    function buildShellMarkup() {
      const dirLabel = state.mode === 'staff' ? 'Activated Students' : 'Staff & Lecturers';
      const dirBannerTitle = state.mode === 'staff'
        ? 'Registered & Activated Students'
        : 'Chat with Your Staff & Lecturers';
      const dirBannerSub = state.mode === 'staff'
        ? 'Verified students who have completed institutional clearance and can send/receive items.'
        : 'Connect directly with LCU lecturers & department staff overseeing your faculty or unit.';

      state.rootEl.innerHTML = `
        <div class="chat-app-shell" id="lcu-chat-app-shell">
          <!-- Left Sidebar: Conversations + Role Directory -->
          <aside class="chat-sidebar">
            <div class="chat-sidebar-head">
              <div>
                <h2 class="chat-sidebar-title">Campus Messages</h2>
                <p class="chat-sidebar-sub" id="chat-sidebar-subtext">Direct coordination &amp; instant chat</p>
              </div>
              <button type="button" class="chat-icon-btn" id="chat-btn-refresh" title="Refresh messages" aria-label="Refresh messages">
                <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
              </button>
            </div>

            <div class="chat-dir-tabs" role="tablist">
              <button type="button" class="chat-dir-tab active" data-chat-tab="conversations" id="chat-tab-convos">
                <span>Conversations</span>
                <span class="chat-tab-pill" id="chat-convo-count" style="display:none;">0</span>
              </button>
              <button type="button" class="chat-dir-tab" data-chat-tab="directory" id="chat-tab-directory">
                <span>${esc(dirLabel)}</span>
              </button>
            </div>

            <div class="chat-search-wrap">
              <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35"/></svg>
              <input type="text" id="chat-search-input" placeholder="${state.mode === 'staff' ? 'Search student name, matric, dept...' : 'Search name, department, lecturer...'}" autocomplete="off">
            </div>

            <div class="chat-dir-banner" id="chat-dir-banner" style="display:none;">
              <strong>${esc(dirBannerTitle)}</strong>
              <span>${esc(dirBannerSub)}</span>
            </div>

            <div class="chat-list-scroll" id="chat-list-body">
              <div class="chat-empty-mini">Loading campus chats...</div>
            </div>
          </aside>

          <!-- Right Thread Panel -->
          <section class="chat-main" id="chat-main-pane">
            <div class="chat-empty-state" id="chat-thread-empty">
              <div class="chat-empty-illustration">💬</div>
              <h3>Start a Campus Conversation</h3>
              <p>${state.mode === 'staff'
                ? 'Select a conversation, click "Chat with Poster" on any listing, or browse registered & activated students.'
                : 'Select a conversation, click "Chat with Poster" on any lost/found item, or message your department staff & lecturers.'}</p>
              <button type="button" class="btn btn-primary" id="chat-btn-open-dir" style="margin-top:0.35rem;">
                ${state.mode === 'staff' ? 'Browse Activated Students' : 'Chat with Your Staff & Lecturers'}
              </button>
            </div>

            <div class="chat-thread-wrap" id="chat-thread-active" style="display:none;">
              <div class="chat-thread-header">
                <button type="button" class="chat-back-btn" id="chat-btn-back" aria-label="Back to chat list">
                  <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>
                </button>
                <div class="chat-avatar lg" id="chat-partner-avatar">U</div>
                <div class="chat-partner-meta">
                  <div class="chat-partner-top">
                    <strong id="chat-partner-name">User</strong>
                    <span id="chat-partner-role-slot"></span>
                  </div>
                  <div class="chat-partner-sub" id="chat-partner-sub">Lead City University</div>
                </div>
                <button type="button" class="chat-icon-btn" id="chat-btn-sync-thread" title="Sync thread" aria-label="Sync thread">
                  <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                </button>
              </div>

              <div class="chat-item-context" id="chat-item-context" style="display:none;">
                <div class="chat-item-ctx-info">
                  <span class="chat-item-ctx-tag" id="chat-item-ctx-type">ITEM</span>
                  <span class="chat-item-ctx-title" id="chat-item-ctx-title">Item</span>
                </div>
                <a href="#" class="chat-item-ctx-link" id="chat-item-ctx-link">View Item →</a>
              </div>

              <div class="chat-messages" id="chat-messages-scroll"></div>

              <form class="chat-composer" id="chat-composer-form">
                <textarea id="chat-input-text" rows="1" maxlength="1500" placeholder="Write a message..." required></textarea>
                <button type="submit" class="chat-send-btn" id="chat-btn-send" aria-label="Send message">
                  <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>
                </button>
              </form>
            </div>
          </section>
        </div>
      `;

      bindShellEvents();
    }

    function bindShellEvents() {
      state.rootEl.querySelectorAll('.chat-dir-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          state.sidebarTab = btn.dataset.chatTab;
          syncSidebarTabUI();
          renderSidebarList();
        });
      });

      const searchInput = state.rootEl.querySelector('#chat-search-input');
      if (searchInput) {
        searchInput.addEventListener('input', () => {
          state.searchQuery = searchInput.value.trim().toLowerCase();
          renderSidebarList();
        });
      }

      state.rootEl.querySelector('#chat-btn-refresh')?.addEventListener('click', () => refresh(false));
      state.rootEl.querySelector('#chat-btn-sync-thread')?.addEventListener('click', () => {
        if (state.activePartner) loadThread(state.activePartner.id, state.activeItemContext, false);
      });
      state.rootEl.querySelector('#chat-btn-open-dir')?.addEventListener('click', () => {
        state.sidebarTab = 'directory';
        syncSidebarTabUI();
        renderSidebarList();
      });

      state.rootEl.querySelector('#chat-btn-back')?.addEventListener('click', () => {
        const shell = state.rootEl.querySelector('#lcu-chat-app-shell');
        if (shell) shell.classList.remove('thread-open');
      });

      const form = state.rootEl.querySelector('#chat-composer-form');
      const input = state.rootEl.querySelector('#chat-input-text');

      if (input) {
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            form?.requestSubmit();
          }
        });
        input.addEventListener('input', () => {
          input.style.height = 'auto';
          input.style.height = Math.min(input.scrollHeight, 110) + 'px';
        });
      }

      if (form) {
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          await sendMessage();
        });
      }
    }

    function syncSidebarTabUI() {
      if (!state.rootEl) return;
      state.rootEl.querySelectorAll('.chat-dir-tab').forEach(b => {
        b.classList.toggle('active', b.dataset.chatTab === state.sidebarTab);
      });
      const banner = state.rootEl.querySelector('#chat-dir-banner');
      if (banner) {
        banner.style.display = state.sidebarTab === 'directory' ? 'flex' : 'none';
      }
    }

    function renderSidebarList() {
      const listEl = state.rootEl?.querySelector('#chat-list-body');
      if (!listEl) return;

      const convoBadge = state.rootEl.querySelector('#chat-convo-count');
      if (convoBadge) {
        convoBadge.textContent = String(state.conversations.length);
        convoBadge.style.display = state.conversations.length > 0 ? 'inline-flex' : 'none';
      }

      const q = state.searchQuery;
      const activeId = state.activePartner ? String(state.activePartner.id) : '';

      if (state.sidebarTab === 'conversations') {
        const filtered = state.conversations.filter(c => {
          if (!q) return true;
          const hay = `${c.partner.name} ${c.partner.department} ${c.partner.matricNumber} ${c.lastMessage} ${c.itemTitle}`.toLowerCase();
          return hay.includes(q);
        });

        if (!filtered.length) {
          listEl.innerHTML = `
            <div class="chat-empty-mini">
              <div style="font-size:1.75rem;margin-bottom:0.4rem;">💬</div>
              <strong>${q ? 'No matching chats' : 'No conversations yet'}</strong>
              <p>${q ? 'Try a different search term.' : (state.mode === 'staff'
                ? 'Switch to Activated Students or tap "Chat with Poster" on an item.'
                : 'Switch to Staff & Lecturers or tap "Chat with Poster" on an item.')}</p>
            </div>`;
          return;
        }

        listEl.innerHTML = filtered.map(c => {
          const p = c.partner;
          const isActive = String(p.id) === activeId;
          const initial = (p.name || 'U').charAt(0).toUpperCase();
          return `
            <button type="button" class="chat-list-item ${isActive ? 'active' : ''}" data-partner-id="${esc(p.id)}">
              <div class="chat-avatar ${p.role === 'staff' ? 'staff' : ''}">${esc(initial)}</div>
              <div class="chat-list-item-body">
                <div class="chat-list-row-top">
                  <strong>${esc(p.name)}</strong>
                  <span>${esc(formatShortDate(c.lastAt))}</span>
                </div>
                <div class="chat-list-sub">${esc(getPartnerSubtitle(p))}</div>
                <div class="chat-list-row-bottom">
                  <span class="chat-last-preview">${c.itemTitle ? `📦 ${esc(c.itemTitle)}: ` : ''}${esc(c.lastMessage)}</span>
                  ${c.unreadCount > 0 ? `<span class="chat-unread-pill">${c.unreadCount}</span>` : ''}
                </div>
              </div>
            </button>`;
        }).join('');

        listEl.querySelectorAll('.chat-list-item').forEach(btn => {
          btn.addEventListener('click', () => {
            const c = state.conversations.find(x => String(x.partnerId) === String(btn.dataset.partnerId));
            if (c) {
              const ctx = c.itemId ? { id: c.itemId, title: c.itemTitle, type: c.itemType } : null;
              openChatWithUser(c.partner, ctx);
            }
          });
        });
        return;
      }

      // Directory Tab
      const filteredPrimary = state.contactsPrimary.filter(u => {
        if (!q) return true;
        return `${u.name} ${u.department} ${u.faculty} ${u.matricNumber}`.toLowerCase().includes(q);
      });
      const filteredSecondary = state.contactsSecondary.filter(u => {
        if (!q) return true;
        return `${u.name} ${u.department} ${u.faculty} ${u.matricNumber}`.toLowerCase().includes(q);
      });

      if (!filteredPrimary.length && !filteredSecondary.length) {
        listEl.innerHTML = `
          <div class="chat-empty-mini">
            <div style="font-size:1.75rem;margin-bottom:0.4rem;">👥</div>
            <strong>${state.mode === 'staff' ? 'No activated students found' : 'No staff members found'}</strong>
            <p>${q ? 'Try a different name or department.' : 'Contacts appear here once verified on campus.'}</p>
          </div>`;
        return;
      }

      const renderContactGroup = (title, items) => {
        if (!items.length) return '';
        return `
          <div class="chat-group-label">${esc(title)} (${items.length})</div>
          ${items.map(u => {
            const isActive = String(u.id) === activeId;
            const initial = (u.name || 'U').charAt(0).toUpperCase();
            return `
              <button type="button" class="chat-list-item ${isActive ? 'active' : ''}" data-contact-id="${esc(u.id)}">
                <div class="chat-avatar ${u.role === 'staff' ? 'staff' : ''}">${esc(initial)}</div>
                <div class="chat-list-item-body">
                  <div class="chat-list-row-top">
                    <strong>${esc(u.name)}</strong>
                    ${getRoleBadge(u)}
                  </div>
                  <div class="chat-list-sub">${esc(getPartnerSubtitle(u))}</div>
                </div>
              </button>`;
          }).join('')}`;
      };

      const primaryTitle = state.mode === 'staff' ? 'Registered & Activated Students' : 'LCU Staff & Lecturers';
      const secondaryTitle = 'Fellow Staff & Lecturers';
      listEl.innerHTML =
        renderContactGroup(primaryTitle, filteredPrimary) +
        (state.mode === 'staff' ? renderContactGroup(secondaryTitle, filteredSecondary) : '');

      const allContacts = [...state.contactsPrimary, ...state.contactsSecondary];
      listEl.querySelectorAll('.chat-list-item').forEach(btn => {
        btn.addEventListener('click', () => {
          const contact = allContacts.find(u => String(u.id) === String(btn.dataset.contactId));
          if (contact) openChatWithUser(contact, null);
        });
      });
    }

    function renderThreadHeader() {
      const p = state.activePartner;
      if (!p || !state.rootEl) return;

      const emptyEl = state.rootEl.querySelector('#chat-thread-empty');
      const activeEl = state.rootEl.querySelector('#chat-thread-active');
      if (emptyEl) emptyEl.style.display = 'none';
      if (activeEl) activeEl.style.display = 'flex';

      const avatar = state.rootEl.querySelector('#chat-partner-avatar');
      const nameEl = state.rootEl.querySelector('#chat-partner-name');
      const roleSlot = state.rootEl.querySelector('#chat-partner-role-slot');
      const subEl = state.rootEl.querySelector('#chat-partner-sub');

      if (avatar) {
        avatar.textContent = (p.name || 'U').charAt(0).toUpperCase();
        avatar.className = `chat-avatar lg ${p.role === 'staff' ? 'staff' : ''}`;
      }
      if (nameEl) nameEl.textContent = p.name || 'LCU Member';
      if (roleSlot) roleSlot.innerHTML = getRoleBadge(p);
      if (subEl) subEl.textContent = getPartnerSubtitle(p) || 'Lead City University';

      const ctxEl = state.rootEl.querySelector('#chat-item-context');
      const ctx = state.activeItemContext;
      if (ctxEl && ctx && ctx.id) {
        ctxEl.style.display = 'flex';
        const typeEl = state.rootEl.querySelector('#chat-item-ctx-type');
        const titleEl = state.rootEl.querySelector('#chat-item-ctx-title');
        const linkEl = state.rootEl.querySelector('#chat-item-ctx-link');
        if (typeEl) {
          typeEl.textContent = (ctx.type || 'ITEM').toUpperCase();
          typeEl.className = `chat-item-ctx-tag ${ctx.type === 'found' ? 'found' : 'lost'}`;
        }
        if (titleEl) titleEl.textContent = ctx.title || 'Item Listing';
        if (linkEl) linkEl.href = `item.html?id=${encodeURIComponent(ctx.id)}&from=chat`;
      } else if (ctxEl) {
        ctxEl.style.display = 'none';
      }
    }

    function renderMessages(scrollToBottom = true) {
      const box = state.rootEl?.querySelector('#chat-messages-scroll');
      if (!box) return;
      const currentUser = typeof config.getUser === 'function' ? config.getUser() : null;
      const myId = currentUser ? String(currentUser.id || currentUser._id || '') : '';

      if (!state.messages.length) {
        const pName = state.activePartner ? state.activePartner.name : 'this user';
        box.innerHTML = `
          <div class="chat-thread-intro">
            <span>👋</span>
            <strong>Say hello to ${esc(pName)}</strong>
            <p>${state.activeItemContext
              ? `Ask or share details regarding "${esc(state.activeItemContext.title)}".`
              : 'Your messages are private between you and this LCU member.'}</p>
          </div>`;
        return;
      }

      box.innerHTML = state.messages.map(m => {
        const mine = String(m.senderId) === myId;
        const itemPill = m.itemTitle
          ? `<div class="chat-msg-item-ref">📦 Re: ${esc(m.itemTitle)}</div>`
          : '';
        return `
          <div class="chat-bubble-row ${mine ? 'mine' : 'theirs'}">
            <div class="chat-bubble ${mine ? 'mine' : 'theirs'}">
              ${itemPill}
              <div class="chat-bubble-text">${esc(m.text)}</div>
              <div class="chat-bubble-meta">
                <span>${esc(formatChatTime(m.createdAt))}</span>
                ${mine ? `<span>${m.readAt ? '✓✓' : '✓'}</span>` : ''}
              </div>
            </div>
          </div>`;
      }).join('');

      if (scrollToBottom) {
        box.scrollTop = box.scrollHeight;
      }
    }

    async function loadThread(partnerId, itemContext = null, quiet = false) {
      if (!partnerId) return;
      try {
        const res = await fetch(`${config.apiUrl}/chat/thread/${encodeURIComponent(partnerId)}`, {
          headers: getAuthHeaders()
        });
        if (!res.ok) {
          if (!quiet) notify('Unable to load conversation.', 'error');
          return;
        }
        const data = await res.json();
        const prevLen = state.messages.length;
        const prevLastId = prevLen ? state.messages[prevLen - 1].id : '';

        state.activePartner = data.partner;
        state.messages = data.messages || [];

        if (itemContext && itemContext.id) {
          state.activeItemContext = itemContext;
        } else {
          const latestLinked = [...state.messages].reverse().find(m => m.itemId && m.itemTitle);
          state.activeItemContext = latestLinked
            ? { id: latestLinked.itemId, title: latestLinked.itemTitle, type: latestLinked.itemType }
            : state.activeItemContext;
        }

        renderThreadHeader();
        const newLastId = state.messages.length ? state.messages[state.messages.length - 1].id : '';
        renderMessages(!quiet || newLastId !== prevLastId);
        renderSidebarList();
        await fetchConversationsOnly();
      } catch (err) {
        if (!quiet) notify('Network error loading chat.', 'error');
      }
    }

    async function sendMessage() {
      if (state.isSending || !state.activePartner) return;
      const input = state.rootEl?.querySelector('#chat-input-text');
      const sendBtn = state.rootEl?.querySelector('#chat-btn-send');
      const text = input ? input.value.trim() : '';
      if (!text) return;

      state.isSending = true;
      if (sendBtn) sendBtn.disabled = true;

      try {
        const payload = {
          recipientId: state.activePartner.id,
          text,
          itemId: state.activeItemContext ? state.activeItemContext.id : null,
          itemTitle: state.activeItemContext ? state.activeItemContext.title : '',
          itemType: state.activeItemContext ? state.activeItemContext.type : ''
        };

        const res = await fetch(`${config.apiUrl}/chat/messages`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (res.ok) {
          if (input) {
            input.value = '';
            input.style.height = 'auto';
          }
          state.messages.push(data);
          renderMessages(true);
          await fetchConversationsOnly();
          renderSidebarList();
        } else {
          notify(data.message || 'Failed to send message.', 'error');
        }
      } catch {
        notify('Network error sending message.', 'error');
      } finally {
        state.isSending = false;
        if (sendBtn) sendBtn.disabled = false;
        input?.focus();
      }
    }

    async function fetchConversationsOnly() {
      try {
        const res = await fetch(`${config.apiUrl}/chat/conversations`, {
          headers: getAuthHeaders()
        });
        if (!res.ok) return;
        const data = await res.json();
        state.conversations = data.conversations || [];
        updateUnreadBadges(data.totalUnread || 0);
      } catch {}
    }

    async function fetchContactsOnly() {
      try {
        const res = await fetch(`${config.apiUrl}/chat/contacts`, {
          headers: getAuthHeaders()
        });
        if (!res.ok) return;
        const data = await res.json();
        state.contactsPrimary = data.primaryContacts || [];
        state.contactsSecondary = data.secondaryContacts || [];
      } catch {}
    }

    async function refresh(quiet = true) {
      await Promise.all([fetchConversationsOnly(), fetchContactsOnly()]);
      renderSidebarList();
      if (state.activePartner && !document.hidden) {
        await loadThread(state.activePartner.id, null, true);
      }
      if (!quiet) notify('Messages refreshed.', 'success');
    }

    async function openChatWithUser(partner, itemContext = null) {
      if (!partner || !partner.id) return;
      if (typeof config.onOpenView === 'function') config.onOpenView();

      state.activePartner = partner;
      state.activeItemContext = itemContext && itemContext.id ? itemContext : null;
      state.messages = [];

      const shell = state.rootEl?.querySelector('#lcu-chat-app-shell');
      if (shell) shell.classList.add('thread-open');

      renderThreadHeader();
      renderSidebarList();
      await loadThread(partner.id, itemContext, false);
      state.rootEl?.querySelector('#chat-input-text')?.focus();
    }

    async function openChatForItem(itemId) {
      if (!itemId) return;
      try {
        const res = await fetch(`${config.apiUrl}/chat/resolve-item-poster/${encodeURIComponent(itemId)}`, {
          headers: getAuthHeaders()
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.message || 'Cannot open chat for this item.', 'warning');
          return;
        }
        await openChatWithUser(data.partner, data.item);
      } catch {
        notify('Network error opening poster chat.', 'error');
      }
    }

    function ensureDirectoryLoader() {
      let loader = document.getElementById('chat-directory-logo-loader');
      if (loader) return loader;
      loader = document.createElement('div');
      loader.id = 'chat-directory-logo-loader';
      loader.className = 'login-logo-loader';
      loader.setAttribute('role', 'status');
      loader.setAttribute('aria-live', 'polite');
      loader.setAttribute('aria-label', 'Opening directory');
      loader.innerHTML = `
        <div class="login-loader-crest">
          <div class="login-loader-ring"></div>
          <div class="login-loader-logo-bg">
            <img src="logo.png?v=3" alt="LCU FindMe Official Logo">
          </div>
        </div>
        <div class="login-loader-title">LCU FindMe</div>
        <div class="login-loader-sub" id="chat-dir-loader-sub">Opening Staff Directory</div>
        <div class="login-loader-track">
          <div class="login-loader-fill" id="chat-dir-loader-fill"></div>
        </div>
      `;
      document.body.appendChild(loader);
      return loader;
    }

    function openDirectoryTab(withLoader = true) {
      if (!withLoader) {
        if (typeof config.onOpenView === 'function') config.onOpenView();
        state.sidebarTab = 'directory';
        syncSidebarTabUI();
        renderSidebarList();
        return;
      }

      if (state.isOpeningDirectory) return;
      state.isOpeningDirectory = true;

      const loader = ensureDirectoryLoader();
      const subEl = document.getElementById('chat-dir-loader-sub');
      if (subEl) {
        subEl.textContent = config.mode === 'staff'
          ? 'Opening Activated Students Directory'
          : 'Opening Staff Directory';
      }
      const fillEl = document.getElementById('chat-dir-loader-fill');
      if (fillEl) {
        fillEl.style.animation = 'none';
        void fillEl.offsetWidth;
        fillEl.style.animation = '';
      }

      loader.classList.add('active');
      refresh(true);

      setTimeout(() => {
        if (typeof config.onOpenView === 'function') config.onOpenView();
        state.sidebarTab = 'directory';
        syncSidebarTabUI();
        renderSidebarList();
        loader.classList.remove('active');
        state.isOpeningDirectory = false;
      }, 1500);
    }

    function startPolling() {
      if (state.pollTimer) clearInterval(state.pollTimer);
      state.pollTimer = setInterval(async () => {
        if (document.hidden) return;
        const chatSection = state.rootEl?.closest('.db-view, .staff-view');
        const isChatActive = chatSection ? chatSection.classList.contains('active') : false;
        if (isChatActive) {
          await fetchConversationsOnly();
          renderSidebarList();
          if (state.activePartner) {
            await loadThread(state.activePartner.id, null, true);
          }
        } else {
          try {
            const res = await fetch(`${config.apiUrl}/chat/unread-count`, { headers: getAuthHeaders() });
            if (res.ok) {
              const d = await res.json();
              updateUnreadBadges(d.unreadCount || 0);
            }
          } catch {}
        }
      }, 6000);
    }

    function mount() {
      state.rootEl = document.getElementById(config.rootId);
      if (!state.rootEl) return null;
      buildShellMarkup();
      refresh(true);
      startPolling();
      return api;
    }

    const api = {
      refresh,
      openChatWithUser,
      openChatForItem,
      openDirectoryTab
    };

    mount();
    return api;
  }

  global.LCUChat = {
    init: createController
  };
})(window);
