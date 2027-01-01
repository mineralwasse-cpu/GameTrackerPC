(() => {
  'use strict';

  const STANDARD_LAUNCHERS = ['Steam', 'Epic Games', 'GOG', 'Blizzard', 'EA', 'Ubisoft', 'Riot Games', 'Rockstar', 'Amazon Games', 'itch.io', 'Nintendo', 'PlayStation', 'Xbox', 'Unknown'];
  const PIE_COLORS = ['#4f8cff', '#2ecc71', '#f59e0b', '#e74c3c', '#a855f7', '#06b6d4', '#ec4899', '#84cc16', '#f97316', '#64748b'];

  const GT = {
    state: {
      games: [], rawgKey: '', theme: 'rado', lang: 'en',
      soundEnabled: true, customLaunchers: [], goty: {}, gotyUpdatedAt: 0,
      sessions: [], desktopSettings: {}
    },
    trackerStatus: null,
    demoMode: false,
    activeView: 'library',
    selectedGameId: null,
    statusFilter: 'all',
    activeTagFilter: '',
    multiSelectMode: false,
    selectedIds: new Set(),
    editGenres: [],
    lastSearchResults: [],
    batchRunning: false,
    gotyPickCtx: { year: null, rankIdx: 0 },
    PIE_COLORS,
    STANDARD_LAUNCHERS
  };
  window.GT = GT;

  const t = (key, vars = {}) => (window.GT_I18N ? window.GT_I18N.t(key, vars) : key);
  GT.t = t;
  GT.isDe = () => (GT.state.lang === 'de');
  GT.currency = () => (GT.state.desktopSettings?.currencySymbol || '€');
  GT.fmtHours = (h) => {
    const val = Math.max(0, Number(h) || 0);
    if (GT.state.desktopSettings?.playtimeFormat === 'hm') {
      const totalMin = Math.round(val * 60);
      const hrs = Math.floor(totalMin / 60);
      const mins = totalMin % 60;
      if (hrs === 0) return `${mins}m`;
      return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
    }
    return `${val.toFixed(1)} h`;
  };
  GT.getLiveGameId = () => GT.trackerStatus?.manualTimer?.gameId || (GT.trackerStatus?.activeSession && !GT.trackerStatus.activeSession.inGrace ? GT.trackerStatus.activeSession.gameId : null) || null;
  GT.pendingHltbData = null;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  GT.esc = esc;
  GT.debounce = debounce;
  GT.cssUrl = (u) => {
    const s = String(u ?? '').trim();
    if (!/^(https?:|file:|data:image\/)/i.test(s)) return '';
    return s
      .replaceAll('\\', '\\\\')
      .replaceAll("'", "\\'")
      .replaceAll('"', '&quot;')
      .replaceAll('<', '%3C')
      .replaceAll('>', '%3E')
      .replaceAll('(', '\\(')
      .replaceAll(')', '\\)');
  };

  const parseNum = (v) => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    let s = String(v ?? '').trim();
    if (!s) return 0;
    if (s.includes(',') && s.includes('.')) {
      s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else {
      s = s.replace(',', '.');
    }
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : 0;
  };
  GT.parseNum = parseNum;

  const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  GT.todayISO = todayISO;

  const fmtDurationHMS = (sec) => {
    const total = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  };
  GT.fmtDurationHMS = fmtDurationHMS;

  const statusLabel = (st) => t(`status_${st}`) || st;
  GT.statusLabel = statusLabel;

  const gameTotalPrice = (g) => (g.copies || []).reduce((s, c) => s + Math.max(0, parseNum(c.price)), 0);
  GT.gameTotalPrice = gameTotalPrice;

  const gameEurPerHour = (g) => {
    const p = gameTotalPrice(g);
    if (p <= 0) return null;
    const h = Number(g.hours) || 0;
    if (h <= 0) return Infinity;
    return p / h;
  };
  GT.gameEurPerHour = gameEurPerHour;

  const gameLaunchersUnique = (g) => [...new Set((g.copies || []).map((c) => c.platform || 'Unknown'))];
  GT.gameLaunchersUnique = gameLaunchersUnique;

  const gameCoverSrc = (g) => g.localCoverUri || g.cover || '';
  GT.gameCoverSrc = gameCoverSrc;

  const gameReleaseYear = (g) => g.releaseYear || (g.releaseDate ? parseInt(String(g.releaseDate).slice(0, 4), 10) : null);
  GT.gameReleaseYear = gameReleaseYear;

  const extractTags = (notes) => {
    const m = String(notes || '').match(/#[A-Za-z0-9ÄÖÜäöüß_%-]+/g) || [];
    return [...new Set(m)];
  };
  GT.extractTags = extractTags;

  const getAllLaunchers = () => {
    const set = new Set([...STANDARD_LAUNCHERS, ...(GT.state.customLaunchers || [])]);
    for (const g of GT.state.games || []) {
      for (const c of g.copies || []) if (c.platform) set.add(c.platform);
    }
    const std = STANDARD_LAUNCHERS.filter((x) => x !== 'Unknown');
    const custom = [...set].filter((x) => !STANDARD_LAUNCHERS.includes(x)).sort((a, b) => a.localeCompare(b));
    return [...std, ...custom, 'Unknown'];
  };
  GT.getAllLaunchers = getAllLaunchers;

  let _gotyCacheRef = null;
  let _gotyCacheMap = new Map();
  function rebuildGotyIndex() {
    _gotyCacheRef = GT.state.goty;
    const map = new Map();
    for (const [yr, arr] of Object.entries(GT.state.goty || {})) {
      if (!Array.isArray(arr)) continue;
      arr.forEach((id, idx) => {
        if (!id) return;
        if (!map.has(id)) map.set(id, []);
        map.get(id).push({ year: yr, rank: idx + 1 });
      });
    }
    map.forEach((list) => list.sort((a, b) => Number(b.year) - Number(a.year) || a.rank - b.rank));
    _gotyCacheMap = map;
  }
  const getGameGotyEntries = (gameId) => {
    if (_gotyCacheRef !== GT.state.goty) rebuildGotyIndex();
    return _gotyCacheMap.get(gameId) || [];
  };
  GT.getGameGotyEntries = getGameGotyEntries;

  /* ============================================================================
     Reusable Searchable Combobox (Type-to-Filter, Esc-Safe, Optgroup-Aware)
     ============================================================================ */
  const comboMap = new WeakMap();
  let activeCombo = null;

  function closeActiveCombo() {
    if (!activeCombo) return false;
    activeCombo.panel.classList.remove('open');
    activeCombo = null;
    return true;
  }
  GT.closeActiveCombo = closeActiveCombo;
  window.addEventListener('resize', () => closeActiveCombo());
  window.addEventListener('scroll', (e) => {
    if (activeCombo && !e.target?.closest?.('.gt-combo-panel')) closeActiveCombo();
  }, { capture: true, passive: true });

  function buildComboItemsFromSelect(sel) {
    const out = [];
    for (const child of sel.children) {
      if (child.tagName === 'OPTGROUP') {
        const grpLabel = child.label || '';
        const grpItems = [];
        for (const opt of child.children) {
          if (opt.tagName === 'OPTION') grpItems.push({ value: opt.value, text: opt.textContent || '' });
        }
        if (grpItems.length) out.push({ group: grpLabel, items: grpItems });
      } else if (child.tagName === 'OPTION') {
        out.push({ value: child.value, text: child.textContent || '' });
      }
    }
    return out;
  }

  function renderComboOptions(entry, query = '') {
    const q = query.trim().toLowerCase();
    const selVal = entry.select.value;
    const raw = buildComboItemsFromSelect(entry.select);
    const flatVisible = [];
    let html = '';

    for (const node of raw) {
      if (node.group !== undefined) {
        const matched = node.items.filter((it) => !q || it.text.toLowerCase().includes(q));
        if (!matched.length) continue;
        html += `<div class="gt-combo-grp">${esc(node.group)}</div>`;
        for (const it of matched) {
          const idx = flatVisible.length;
          flatVisible.push(it);
          const cls = `gt-combo-opt${it.value === selVal ? ' selected' : ''}${idx === entry.hiIdx ? ' hi' : ''}`;
          html += `<div class="${cls}" data-cidx="${idx}" title="${esc(it.text)}">${esc(it.text)}</div>`;
        }
      } else {
        if (q && !node.text.toLowerCase().includes(q)) continue;
        const idx = flatVisible.length;
        flatVisible.push(node);
        const cls = `gt-combo-opt${node.value === selVal ? ' selected' : ''}${idx === entry.hiIdx ? ' hi' : ''}`;
        html += `<div class="${cls}" data-cidx="${idx}" title="${esc(node.text)}">${esc(node.text)}</div>`;
      }
    }

    entry.flatVisible = flatVisible;
    if (!flatVisible.length) {
      html = `<div class="gt-combo-empty">${esc(GT.isDe() ? 'Keine Treffer' : 'No matches')}</div>`;
    }
    entry.listEl.innerHTML = html;
  }

  function syncCombo(sel) {
    if (!sel) return;
    const entry = comboMap.get(sel);
    if (!entry) return;
    const opt = sel.options[sel.selectedIndex];
    entry.valSpan.textContent = opt ? opt.textContent : (sel.options[0]?.textContent || '—');
    entry.searchInp.placeholder = t('ph_combo_search');
    if (activeCombo === entry) renderComboOptions(entry, entry.searchInp.value);
  }
  GT.syncCombo = syncCombo;

  function syncAllCombos() {
    document.querySelectorAll('select[data-searchable="1"]').forEach((s) => syncCombo(s));
  }
  GT.syncAllCombos = syncAllCombos;

  function openCombo(entry) {
    if (activeCombo && activeCombo !== entry) closeActiveCombo();
    activeCombo = entry;
    entry.hiIdx = 0;
    entry.searchInp.value = '';
    entry.searchInp.placeholder = t('ph_combo_search');
    renderComboOptions(entry, '');

    const rect = entry.trigger.getBoundingClientRect();
    const panelW = Math.max(rect.width, 240);
    const left = Math.min(rect.left, window.innerWidth - panelW - 12);
    const spaceBelow = window.innerHeight - rect.bottom - 16;
    entry.panel.style.width = `${panelW}px`;
    entry.panel.style.left = `${Math.max(8, left)}px`;
    if (spaceBelow < 240 && rect.top > 260) {
      entry.panel.style.top = '';
      entry.panel.style.bottom = `${window.innerHeight - rect.top + 4}px`;
    } else {
      entry.panel.style.bottom = '';
      entry.panel.style.top = `${rect.bottom + 4}px`;
    }
    entry.panel.classList.add('open');
    setTimeout(() => entry.searchInp.focus(), 15);
  }

  function enhanceSelect(sel) {
    if (!sel || comboMap.has(sel)) return;
    const wrap = document.createElement('div');
    wrap.className = 'gt-combo';
    if (sel.style.flex === '1' || sel.closest('.field-row')) wrap.classList.add('full-w');
    if (sel.style.minWidth) wrap.style.minWidth = sel.style.minWidth;

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'gt-combo-trigger';
    const valSpan = document.createElement('span');
    valSpan.className = 'gt-combo-val';
    const caret = document.createElement('span');
    caret.className = 'gt-combo-caret';
    caret.textContent = '▾';
    trigger.append(valSpan, caret);

    const panel = document.createElement('div');
    panel.className = 'gt-combo-panel';
    const searchInp = document.createElement('input');
    searchInp.type = 'search';
    searchInp.className = 'gt-combo-search';
    searchInp.placeholder = t('ph_combo_search');
    const listEl = document.createElement('div');
    listEl.className = 'gt-combo-list';
    panel.append(searchInp, listEl);
    document.body.appendChild(panel);

    sel.style.display = 'none';
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(trigger);
    wrap.appendChild(sel);

    const entry = { select: sel, wrap, trigger, valSpan, panel, searchInp, listEl, flatVisible: [], hiIdx: 0 };
    comboMap.set(sel, entry);
    syncCombo(sel);

    const pickIdx = (idx) => {
      const it = entry.flatVisible[idx];
      if (!it) return;
      sel.value = it.value;
      syncCombo(sel);
      closeActiveCombo();
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    };

    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (activeCombo === entry) closeActiveCombo();
      else openCombo(entry);
    });

    searchInp.addEventListener('input', () => {
      entry.hiIdx = 0;
      renderComboOptions(entry, searchInp.value);
    });

    searchInp.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeActiveCombo();
        trigger.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (entry.flatVisible.length) {
          entry.hiIdx = (entry.hiIdx + 1) % entry.flatVisible.length;
          renderComboOptions(entry, searchInp.value);
          listEl.querySelector('.gt-combo-opt.hi')?.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (entry.flatVisible.length) {
          entry.hiIdx = (entry.hiIdx - 1 + entry.flatVisible.length) % entry.flatVisible.length;
          renderComboOptions(entry, searchInp.value);
          listEl.querySelector('.gt-combo-opt.hi')?.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (entry.flatVisible.length) pickIdx(entry.hiIdx);
      }
    });

    listEl.addEventListener('click', (e) => {
      const optEl = e.target.closest('[data-cidx]');
      if (!optEl) return;
      e.stopPropagation();
      pickIdx(Number(optEl.getAttribute('data-cidx')));
    });

    sel.addEventListener('change', () => syncCombo(sel));
  }

  function initSearchableSelects() {
    document.querySelectorAll('select[data-searchable="1"]').forEach(enhanceSelect);
  }
  GT.initSearchableSelects = initSearchableSelects;

  /* ---------- Toast with Optional 5-Second Undo ---------- */
  let toastTimer = null;
  let activeUndoToken = null;

  let activeUndoExpiresAt = 0;

  function showToast(msg, undoToken = null) {
    const el = document.getElementById('toast');
    const txt = document.getElementById('toastText');
    const undoBtn = document.getElementById('toastUndoBtn');
    if (!el || !txt) return;
    txt.textContent = msg;
    const now = Date.now();
    if (undoToken) {
      activeUndoToken = undoToken;
      activeUndoExpiresAt = now + 5500;
    } else if (activeUndoToken && now >= activeUndoExpiresAt) {
      activeUndoToken = null;
      activeUndoExpiresAt = 0;
    }
    const keepUndo = Boolean(activeUndoToken && now < activeUndoExpiresAt);
    undoBtn.textContent = GT.isDe() ? '↩️ Rückgängig' : '↩️ Undo';
    undoBtn.style.display = keepUndo ? '' : 'none';
    el.classList.add('show');
    clearTimeout(toastTimer);
    const dur = keepUndo ? Math.max(2500, activeUndoExpiresAt - now) : 3000;
    toastTimer = setTimeout(() => {
      el.classList.remove('show');
      activeUndoToken = null;
      activeUndoExpiresAt = 0;
    }, dur);
  }
  GT.showToast = showToast;

  document.getElementById('toastUndoBtn').addEventListener('click', async () => {
    if (GT.demoMode || !activeUndoToken || !window.pywebview?.api?.restore_undo) return;
    const tok = activeUndoToken;
    activeUndoToken = null;
    activeUndoExpiresAt = 0;
    document.getElementById('toast').classList.remove('show');
    const res = await window.pywebview.api.restore_undo(tok);
    if (res?.ok) {
      await GT.reloadState();
      showToast(t('toast_undo_done'));
    } else {
      showToast(res?.error || 'Undo failed');
    }
  });

  /* ---------- Native Midnight Confirm & Prompt (Escape-safe & Re-entrancy-safe) ---------- */
  let activeDialogCancel = null;
  function openNativeDialog({ title, message, mode = 'confirm', defaultValue = '', okLabel = 'OK', altLabel = null, danger = false }) {
    if (activeDialogCancel) {
      const prevCancel = activeDialogCancel;
      activeDialogCancel = null;
      prevCancel();
    }
    return new Promise((resolve) => {
      const bd = document.getElementById('nativeDialogBackdrop');
      const tEl = document.getElementById('ndTitle');
      const mEl = document.getElementById('ndMessage');
      const inp = document.getElementById('ndInput');
      const okBtn = document.getElementById('ndOkBtn');
      const altBtn = document.getElementById('ndAltBtn');
      const cancelBtn = document.getElementById('ndCancelBtn');

      tEl.textContent = title || (GT.isDe() ? 'Bestätigung' : 'Confirm');
      mEl.textContent = message || '';
      okBtn.textContent = okLabel;
      okBtn.className = danger ? 'danger small' : 'primary small';
      cancelBtn.textContent = t('btn_cancel');

      if (altBtn) {
        if (altLabel) {
          altBtn.textContent = altLabel;
          altBtn.style.display = '';
        } else {
          altBtn.style.display = 'none';
        }
      }

      if (mode === 'prompt') {
        inp.style.display = '';
        inp.value = defaultValue || '';
      } else {
        inp.style.display = 'none';
      }

      let settled = false;
      const cleanup = (val) => {
        if (settled) return;
        settled = true;
        if (activeDialogCancel === cancelHandler) activeDialogCancel = null;
        bd.classList.remove('open');
        okBtn.onclick = null;
        if (altBtn) altBtn.onclick = null;
        cancelBtn.onclick = null;
        inp.onkeydown = null;
        document.removeEventListener('keydown', docKeyHandler, true);
        resolve(val);
      };
      const cancelHandler = () => cleanup(mode === 'prompt' ? null : (mode === 'choice' ? 'cancel' : false));
      const docKeyHandler = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          cancelHandler();
        } else if (e.key === 'Enter' && mode === 'prompt' && document.activeElement === inp) {
          e.preventDefault();
          e.stopPropagation();
          cleanup(inp.value);
        }
      };

      activeDialogCancel = cancelHandler;
      okBtn.onclick = () => cleanup(mode === 'prompt' ? inp.value : (mode === 'choice' ? 'ok' : true));
      if (altBtn) altBtn.onclick = () => cleanup('alt');
      cancelBtn.onclick = cancelHandler;
      document.addEventListener('keydown', docKeyHandler, true);

      bd.classList.add('open');
      setTimeout(() => (mode === 'prompt' ? inp.focus() : okBtn.focus()), 30);
    });
  }
  GT.confirm = (message, title = null, danger = false) =>
    openNativeDialog({
      title: title || (GT.isDe() ? 'Bestätigung' : 'Confirm'),
      message,
      mode: 'confirm',
      okLabel: danger ? t('btn_delete') : (GT.isDe() ? 'Bestätigen' : 'Confirm'),
      danger
    });
  GT.choice = (message, title, okLabel, altLabel) =>
    openNativeDialog({
      title: title || (GT.isDe() ? 'Auswahl' : 'Choose Action'),
      message,
      mode: 'choice',
      okLabel,
      altLabel
    });
  GT.prompt = (message, defaultValue = '', title = null) =>
    openNativeDialog({
      title: title || (GT.isDe() ? 'Eingabe' : 'Input'),
      message,
      mode: 'prompt',
      defaultValue,
      okLabel: t('btn_apply')
    });

  function openModal(id) {
    closeActiveCombo();
    const el = document.getElementById(id);
    if (el) el.classList.add('open');
  }
  function closeModal(id) {
    closeActiveCombo();
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
    if (id === 'lanSyncModal') window.pywebview?.api?.stop_lan_sync?.();
  }
  GT.openModal = openModal;
  GT.closeModal = closeModal;

  /* ---------- Shared Web Audio API (Casino Synth SFX) ---------- */
  let audioCtx = null;
  function ensureAudio() {
    if (!GT.state.soundEnabled) return null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (_) { return null; }
  }
  GT.audio = {
    ensure: ensureAudio,
    tick(pitch = 920) {
      const ctx = ensureAudio(); if (!ctx) return;
      try {
        const now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(pitch, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.03);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.034);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.038);
      } catch (_) {}
    },
    reelLock(step = 0) {
      const ctx = ensureAudio(); if (!ctx) return;
      try {
        const now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'sine';
        const base = 320 + step * 110;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.4, now + 0.06);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.09);
      } catch (_) {}
    },
    cardFlip() {
      const ctx = ensureAudio(); if (!ctx) return;
      try {
        const now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.08);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.1);
      } catch (_) {}
    },
    elimBuzz() {
      const ctx = ensureAudio(); if (!ctx) return;
      try {
        const now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.22);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.25);
      } catch (_) {}
    },
    diceClack(intensity = 1) {
      const ctx = ensureAudio(); if (!ctx) return;
      try {
        const now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(260 + Math.random() * 240, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.045);
        gain.gain.setValueAtTime(0.08 * Math.max(0.3, intensity), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.055);
      } catch (_) {}
    },
    jackpot() {
      const ctx = ensureAudio(); if (!ctx) return;
      try {
        const now = ctx.currentTime + 0.02;
        [
          { f: 523.25, t: 0, d: 0.11, v: 0.11 },
          { f: 659.25, t: 0.10, d: 0.11, v: 0.11 },
          { f: 783.99, t: 0.20, d: 0.11, v: 0.12 },
          { f: 1046.5, t: 0.30, d: 0.38, v: 0.13 },
          { f: 1318.5, t: 0.42, d: 0.32, v: 0.09 },
        ].forEach((n) => {
          const osc = ctx.createOscillator(), gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(n.f, now + n.t);
          gain.gain.setValueAtTime(0.001, now + n.t);
          gain.gain.linearRampToValueAtTime(n.v, now + n.t + 0.016);
          gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
          osc.connect(gain); gain.connect(ctx.destination);
          osc.start(now + n.t); osc.stop(now + n.t + n.d + 0.02);
        });
      } catch (_) {}
    }
  };

  /* ---------- Visual Settings & View Routing ---------- */
  function applyGlassIntensity(pct) {
    const v = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    const root = document.documentElement;
    if (v <= 0) {
      root.setAttribute('data-bg-glass', '0');
      [
        '--glass-alpha', '--glass-sel-alpha', '--glass-dp-alpha', '--glass-chrome-alpha',
        '--glass-sub-alpha', '--glass-ctrl-alpha', '--glass-modal-alpha',
        '--glass-blur', '--glass-dp-blur', '--glass-chrome-blur', '--glass-sat',
      ].forEach((p) => root.style.removeProperty(p));
      return;
    }
    const tNorm = v / 100;
    const cardAlpha = Math.round(88 - tNorm * 42);      // 88% -> 46% (40% => 71%)
    const selAlpha = Math.round(91 - tNorm * 33);       // 91% -> 58%
    const dpAlpha = Math.round(86 - tNorm * 38);        // 86% -> 48% (40% => 71%)
    const chromeAlpha = Math.round(84 - tNorm * 38);    // 84% -> 46% (40% => 69%)
    const subAlpha = Math.round(78 - tNorm * 44);       // 78% -> 34% (40% => 60%)
    const ctrlAlpha = Math.round(82 - tNorm * 40);      // 82% -> 42% (40% => 66%)
    const modalAlpha = Math.round(92 - tNorm * 20);     // 92% -> 72% (40% => 84%)
    const blurPx = (6 + tNorm * 16).toFixed(1);         // 6px -> 22px
    const dpBlurPx = (8 + tNorm * 16).toFixed(1);       // 8px -> 24px
    const chromeBlurPx = (10 + tNorm * 16).toFixed(1);  // 10px -> 26px
    const satPct = Math.round(135 + tNorm * 75);        // 135% -> 210% Acrylic saturation boost
    root.setAttribute('data-bg-glass', '1');
    root.style.setProperty('--glass-alpha', `${cardAlpha}%`);
    root.style.setProperty('--glass-sel-alpha', `${selAlpha}%`);
    root.style.setProperty('--glass-dp-alpha', `${dpAlpha}%`);
    root.style.setProperty('--glass-chrome-alpha', `${chromeAlpha}%`);
    root.style.setProperty('--glass-sub-alpha', `${subAlpha}%`);
    root.style.setProperty('--glass-ctrl-alpha', `${ctrlAlpha}%`);
    root.style.setProperty('--glass-modal-alpha', `${modalAlpha}%`);
    root.style.setProperty('--glass-blur', `${blurPx}px`);
    root.style.setProperty('--glass-dp-blur', `${dpBlurPx}px`);
    root.style.setProperty('--glass-chrome-blur', `${chromeBlurPx}px`);
    root.style.setProperty('--glass-sat', `${satPct}%`);
  }
  GT.applyGlassIntensity = applyGlassIntensity;

  function applyBgLogoVisuals(dsOverride = null) {
    const ds = dsOverride || GT.state.desktopSettings || {};
    const root = document.documentElement;
    const mode = ds.bgLogoMode === 'off' ? 'off' : 'center';
    const op = Math.max(0, Math.min(40, Math.round(Number(ds.bgLogoOpacity ?? 12))));
    const size = Math.max(40, Math.min(140, Math.round(Number(ds.bgLogoSize ?? 85))));
    const spread = Math.max(0, Math.min(100, Math.round(Number(ds.bgLogoSpread ?? 55))));
    const glow = Math.max(0, Math.min(100, Math.round(Number(ds.bgLogoGlow ?? 55))));

    root.setAttribute('data-bg-logo', mode);
    root.setAttribute('data-bg-spread', spread > 0 ? '1' : '0');
    root.style.setProperty('--bg-logo-opacity', (op / 100).toFixed(2));
    // Size scales seamlessly from compact (~380px) up to full-window (~1350px)
    const sizeVw = Math.round(28 + (size / 100) * 42);    // 40% -> 45vw, 85% -> 64vw, 140% -> 87vw
    const sizePx = Math.round(260 + (size / 100) * 760); // 40% -> 564px, 85% -> 906px, 140% -> 1324px
    root.style.setProperty('--bg-logo-size-vw', `${sizeVw}vw`);
    root.style.setProperty('--bg-logo-size-px', `${sizePx}px`);

    // Background Ambilight Color Spread (radiates logo colors behind header, rail, center & detail panel)
    const spNorm = spread / 100;
    root.style.setProperty('--bg-spread-opacity', (spNorm * 0.72).toFixed(3));
    root.style.setProperty('--bg-spread-blur', `${Math.round(68 - spNorm * 22)}px`);
    root.style.setProperty('--bg-spread-sat', (1.5 + spNorm * 1.35).toFixed(2));
    root.style.setProperty('--bg-spread-bright', (0.85 + spNorm * 0.38).toFixed(2));

    // Logo Glow & Radiance
    const glNorm = glow / 100;
    root.style.setProperty('--bg-logo-glow-px', `${Math.round(glNorm * 64)}px`);
    root.style.setProperty('--bg-logo-glow-pct', `${Math.round(glNorm * 82)}%`);
    root.style.setProperty('--bg-logo-bright', (0.95 + glNorm * 0.32).toFixed(2));
    root.style.setProperty('--bg-logo-sat', (1.0 + glNorm * 0.48).toFixed(2));
  }
  GT.applyBgLogoVisuals = applyBgLogoVisuals;

  function applyVisualSettings() {
    const ds = GT.state.desktopSettings || {};
    const theme = GT.state.theme || 'rado';
    const density = ds.uiDensity || 'normal';
    const accent = ds.accentOverride || 'auto';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-density', density);
    if (accent && accent !== 'auto') document.documentElement.setAttribute('data-accent', accent);
    else document.documentElement.removeAttribute('data-accent');

    const dpW = Math.max(300, Math.min(620, Number(ds.detailPanelWidth) || 370));
    document.documentElement.style.setProperty('--detail-w', `${dpW}px`);

    if (window.GT_I18N) window.GT_I18N.applyToDOM();
    if (typeof syncWindowControlLabels === 'function') syncWindowControlLabels();
    if (typeof syncDemoPillUI === 'function') syncDemoPillUI();

    document.querySelectorAll('[data-theme-pick]').forEach((c) => {
      c.classList.toggle('active', c.getAttribute('data-theme-pick') === theme);
    });
    document.querySelectorAll('[data-accent-pick]').forEach((c) => {
      c.classList.toggle('active', c.getAttribute('data-accent-pick') === accent);
    });
    const densSel = document.getElementById('setUiDensity');
    if (densSel) densSel.value = density;
    const langSel = document.getElementById('setLang');
    if (langSel) langSel.value = GT.state.lang === 'de' ? 'de' : 'en';

    if (typeof renderSidebarIcons === 'function') renderSidebarIcons();

    const dp = document.getElementById('detailPanel');
    const splitter = document.getElementById('detailSplitter');
    const dpHidden = GT.activeView !== 'library' || ds.detailPanelOpen === false;
    dp.classList.toggle('collapsed', dpHidden);
    if (splitter) splitter.classList.toggle('hidden', dpHidden);

    const viewMode = ds.viewMode || 'list';
    const listEl = document.getElementById('libraryList');
    if (listEl) listEl.classList.toggle('grid-mode', viewMode === 'grid');
    const vmBtn = document.getElementById('btnViewModeToggle');
    if (vmBtn) vmBtn.textContent = viewMode === 'grid' ? '☰' : '⊞';

    // v8.2 Full-Window 2-Layer Logo Stage, Floating vs. Flush Acrylic Glass, Grid Zoom, Card Toggles, Font & Motion
    const glassLayout = ds.bgGlassLayout === 'flush' ? 'flush' : 'floating';
    document.documentElement.setAttribute('data-glass-layout', glassLayout);
    const rawGlass = ds.bgGlassIntensity !== undefined && ds.bgGlassIntensity !== null
      ? Number(ds.bgGlassIntensity)
      : (ds.bgGlassCards === false ? 0 : 40);
    const glassPct = Math.max(0, Math.min(100, Number.isFinite(rawGlass) ? Math.round(rawGlass) : 40));
    applyGlassIntensity(glassPct);
    applyBgLogoVisuals(ds);
    document.documentElement.setAttribute('data-font', ds.displayFont === 'tech' ? 'tech' : 'default');
    document.documentElement.setAttribute('data-reduce-motion', ds.reduceAnimations ? '1' : '0');
    document.documentElement.setAttribute('data-hide-hltb', ds.cardShowHltb === false ? '1' : '0');
    document.documentElement.setAttribute('data-hide-eph', ds.cardShowEph === false ? '1' : '0');
    document.documentElement.setAttribute('data-hide-genres', ds.cardShowGenres === false ? '1' : '0');
    document.documentElement.setAttribute('data-hide-year', ds.cardShowYear === false ? '1' : '0');

    const gz = ds.gridZoom || 'medium';
    const gzMap = { compact: '165px', medium: '210px', large: '275px' };
    document.documentElement.style.setProperty('--grid-card-min', gzMap[gz] || '210px');
    const gzWrap = document.getElementById('gridZoomWrap');
    if (gzWrap) gzWrap.classList.toggle('hidden', viewMode !== 'grid' || GT.activeView !== 'library');
    const gzSlider = document.getElementById('gridZoomSlider');
    if (gzSlider) gzSlider.value = gz === 'compact' ? '1' : (gz === 'large' ? '3' : '2');
  }
  GT.applyVisualSettings = applyVisualSettings;

  async function switchView(viewName, subTab = null, opts = {}) {
    closeActiveCombo();
    const forceSwitch = Boolean(opts?.force);
    const sameView = GT.activeView === viewName;
    if (sameView && !subTab && !forceSwitch) {
      const mc = document.getElementById('mainContent');
      if (mc && mc.scrollTop > 0) mc.scrollTop = 0;
      return;
    }
    if (GT.activeView === 'library' && viewName !== 'library' && dpNotesDirty) {
      await confirmDiscardOrSaveDirtyNotes(null);
    }
    if (GT.activeView === 'casino' && viewName !== 'casino' && GT.cancelCasinoAnims) {
      GT.cancelCasinoAnims();
    }
    GT.activeView = viewName;
    if (!sameView || forceSwitch) {
      document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
      const target = document.getElementById(`view-${viewName}`);
      if (target) target.classList.add('active');
      const mc = document.getElementById('mainContent');
      if (mc) mc.scrollTop = 0;
    }
    document.querySelectorAll('#sidebar .nav-btn').forEach((b) => {
      const dv = b.getAttribute('data-view');
      if (dv) b.classList.toggle('active', dv === viewName);
      else if (b.id === 'btnRailHelp') b.classList.toggle('active', viewName === 'settings' && subTab === 'help');
    });
    const topSetBtn = document.getElementById('btnSettingsTop');
    if (topSetBtn) topSetBtn.classList.toggle('settings-active', viewName === 'settings');
    applyVisualSettings();

    if (viewName === 'library') renderLibrary();
    else if (viewName === 'backlog') renderBacklog();
    else if (viewName === 'casino' && GT.renderCasinoView) GT.renderCasinoView();
    else if (viewName === 'stats' && GT.renderStats) GT.renderStats();
    else if (viewName === 'analytics' && GT.renderAnalyticsView) GT.renderAnalyticsView(subTab);
    else if (viewName === 'gallery' && GT.renderGalleryView) GT.renderGalleryView();
    else if (viewName === 'goty') renderGotyView();
    else if (viewName === 'settings' && GT.renderSettingsView) GT.renderSettingsView(subTab);
  }
  GT.switchView = switchView;

  async function waitForPyAPI(timeoutMs = 4000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      if (window.pywebview?.api?.get_state) return window.pywebview.api;
      await new Promise((r) => setTimeout(r, 60));
    }
    return null;
  }
  GT.waitForPyAPI = waitForPyAPI;

  let dpNotesDirty = false;
  let dpNotesDirtyGameId = null;
  let lastDropdownSig = '';

  function debounce(fn, waitMs = 120) {
    let tid = null;
    return (...args) => {
      clearTimeout(tid);
      tid = setTimeout(() => fn(...args), waitMs);
    };
  }

  let reloadSeq = 0;
  async function reloadState(opts = {}) {
    if (GT.demoMode && !opts?.forceReal) return;
    const mySeq = ++reloadSeq;
    const api = await waitForPyAPI();
    if (!api) return;
    const st = await api.get_state();
    if (mySeq !== reloadSeq) return;
    if (GT.demoMode && !opts?.forceReal) return;
    if (st && typeof st === 'object') {
      GT.state = st;
      if (!GT.selectedGameId && st.games?.length) {
        GT.selectedGameId = st.games[0].id;
      } else if (GT.selectedGameId && !(st.games || []).some((g) => g.id === GT.selectedGameId)) {
        GT.selectedGameId = st.games?.[0]?.id || null;
      }
      if (dpNotesDirtyGameId && !(st.games || []).some((g) => g.id === dpNotesDirtyGameId)) {
        dpNotesDirty = false;
        dpNotesDirtyGameId = null;
      }
      if (!GT._sortRestored) {
        GT._sortRestored = true;
        const ls = st.desktopSettings?.librarySort;
        const bs = st.desktopSettings?.backlogSort;
        const libSel = document.getElementById('libSortSelect');
        const blSel = document.getElementById('blSortSelect');
        if (libSel && ls && [...libSel.options].some((o) => o.value === ls)) libSel.value = ls;
        if (blSel && bs && [...blSel.options].some((o) => o.value === bs)) blSel.value = bs;
      }
      rebuildGotyIndex();
      const bgReason = opts?.backgroundReason || null;
      const isQuietBg = bgReason === 'autosave' || bgReason === 'hltb_auto' || bgReason === 'cover_cached' || bgReason === 'session_start' || bgReason === 'tracker_paused' || bgReason === 'tracker_grace' || bgReason === 'media_updated';
      if (isQuietBg) {
        updateSidebarCounters();
        if (GT.activeView === 'settings' || GT.activeView === 'stats' || GT.activeView === 'analytics') return;
        if (GT.activeView === 'casino' && GT.isCasinoSpinning && GT.isCasinoSpinning()) return;
        if (GT.activeView === 'library') {
          const dpEl = document.getElementById('detailPanel');
          const dpFocusedControl = Boolean(dpEl && document.activeElement && dpEl.contains(document.activeElement) && ['SELECT', 'INPUT', 'TEXTAREA'].includes(document.activeElement.tagName));
          renderLibrary({ skipDropdowns: true, skipDetail: dpNotesDirty || dpFocusedControl });
          return;
        }
      }
      applyVisualSettings();
      if (!opts?.skipRender) renderAll();
    }
  }
  GT.reloadState = reloadState;

  window.__gtOnBackendStateChanged = async function (reason) {
    if (GT.demoMode) return;
    await reloadState({ backgroundReason: reason || null });
    if (GT.refreshStatusBar) GT.refreshStatusBar();
    if (reason === 'lan_imported') showToast(GT.isDe() ? 'WLAN-Sync: Datenbank aktualisiert!' : 'Wi-Fi Sync: Database updated!');
  };

  window.__gtOnMediaUpdated = async function () {
    if (GT.demoMode) return;
    await reloadState({ backgroundReason: 'media_updated' });
    if (GT.refreshStatusBar) GT.refreshStatusBar();
    if (GT.activeView === 'gallery' && GT.renderGalleryView) GT.renderGalleryView();
  };

  /* ---------- Library & Backlog Shared Sorting Helper ---------- */
  function sortGamesBySpec(list, spec) {
    const [key, dir] = String(spec || 'lastPlayed:desc').split(':');
    const mul = dir === 'asc' ? 1 : -1;
    const decorated = list.map((g) => ({
      g,
      t: String(g.title || ''),
      p: (key === 'price' || key === 'eurPerHour') ? gameTotalPrice(g) : 0,
      e: key === 'eurPerHour' ? gameEurPerHour(g) : null,
      r: key === 'releaseYear' ? (g.releaseDate || (g.releaseYear ? `${g.releaseYear}-00-00` : '')) : '',
    }));
    decorated.sort((A, B) => {
      const a = A.g, b = B.g;
      if (key === 'lastPlayed') {
        const da = a.lastPlayed || '', db = b.lastPlayed || '';
        if (!da && !db) return A.t.localeCompare(B.t);
        if (!da) return 1;
        if (!db) return -1;
        return da === db ? A.t.localeCompare(B.t) : (da < db ? -1 : 1) * mul;
      }
      if (key === 'title') return A.t.localeCompare(B.t) * mul;
      if (key === 'hours') return ((a.hours || 0) - (b.hours || 0)) * mul || A.t.localeCompare(B.t);
      if (key === 'estimatedHours') {
        const ea = a.estimatedHours ?? null, eb = b.estimatedHours ?? null;
        if (ea === null && eb === null) return A.t.localeCompare(B.t);
        if (ea === null) return 1;
        if (eb === null) return -1;
        return (ea - eb) * mul || A.t.localeCompare(B.t);
      }
      if (key === 'rating') {
        const ra = a.rating ?? -1, rb = b.rating ?? -1;
        if (ra === -1 && rb === -1) return A.t.localeCompare(B.t);
        if (ra === -1) return 1;
        if (rb === -1) return -1;
        return (ra - rb) * mul || A.t.localeCompare(B.t);
      }
      if (key === 'price') return (A.p - B.p) * mul || A.t.localeCompare(B.t);
      if (key === 'eurPerHour') {
        if (A.e === null && B.e === null) return A.t.localeCompare(B.t);
        if (A.e === null) return 1;
        if (B.e === null) return -1;
        if (A.e === Infinity && B.e === Infinity) return B.p - A.p;
        return (A.e - B.e) * mul;
      }
      if (key === 'releaseYear') {
        if (!A.r && !B.r) return A.t.localeCompare(B.t);
        if (!A.r) return 1;
        if (!B.r) return -1;
        return A.r === B.r ? A.t.localeCompare(B.t) : (A.r < B.r ? -1 : 1) * mul;
      }
      return 0;
    });
    return decorated.map((x) => x.g);
  }
  GT.sortGamesBySpec = sortGamesBySpec;

  function updateSidebarCounters() {
    // v8.1 Discord Icon Rail stays clean without numeric counter badges
  }

  function populateLibraryDropdowns(force = false) {
    const launchers = getAllLaunchers();
    const allGenres = [...new Set((GT.state.games || []).flatMap((g) => g.genres || []))].sort((a, b) => a.localeCompare(b));
    const allTags = [...new Set((GT.state.games || []).flatMap((g) => extractTags(g.notes)))].sort((a, b) => a.localeCompare(b));
    const tagBar = document.getElementById('libTagBar');
    if (tagBar) {
      if (allTags.length) {
        if (GT.activeTagFilter && !allTags.includes(GT.activeTagFilter)) GT.activeTagFilter = '';
        tagBar.style.display = 'flex';
        tagBar.innerHTML = `<span class="small-text muted">#Tags:</span>` +
          allTags.map((tg) => `<span class="tag-chip ${GT.activeTagFilter === tg ? 'active' : ''}" data-tag-filter="${esc(tg)}">${esc(tg)}</span>`).join('') +
          (GT.activeTagFilter ? `<button class="small ghost" data-tag-filter="" type="button">✕</button>` : '');
      } else {
        tagBar.style.display = 'none';
        GT.activeTagFilter = '';
      }
    }

    const sig = `${GT.state.lang}|${launchers.join(',')}|${allGenres.join(',')}`;
    if (!force && sig === lastDropdownSig) return;
    lastDropdownSig = sig;

    const fillSelect = (id, allLabel, items) => {
      const sel = document.getElementById(id);
      if (!sel) return;
      const prev = sel.value || 'all';
      sel.innerHTML = `<option value="all">${esc(allLabel)}</option>` +
        items.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
      if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
      syncCombo(sel);
    };

    fillSelect('libFilterLauncher', t('opt_all_launchers'), launchers);
    fillSelect('libFilterGenre', t('opt_all_genres'), allGenres);
    fillSelect('blFilterLauncher', t('opt_all_launchers'), launchers);
    fillSelect('blFilterGenre', t('opt_all_genres'), allGenres);

    const bLSel = document.getElementById('batchLauncherSel');
    if (bLSel) {
      bLSel.innerHTML = `<option value="">${esc(t('batch_set_launcher'))}</option>` +
        launchers.map((l) => `<option value="${esc(l)}">${esc(l)}</option>`).join('');
    }
    const dl = document.getElementById('genreDatalist');
    if (dl) dl.innerHTML = allGenres.map((gn) => `<option value="${esc(gn)}">`).join('');
  }

  function getFilteredGames() {
    const q = (document.getElementById('libSearch')?.value || '').trim().toLowerCase();
    const lFilter = document.getElementById('libFilterLauncher')?.value || 'all';
    const gFilter = document.getElementById('libFilterGenre')?.value || 'all';
    const pFilter = document.getElementById('libFilterPrice')?.value || 'all';
    const only100 = document.getElementById('libOnly100')?.checked;
    const onlyEndless = document.getElementById('libOnlyEndless')?.checked;
    const onlyGoty = document.getElementById('libOnlyGoty')?.checked;
    const onlyUnrated = document.getElementById('libOnlyUnrated')?.checked;
    const onlyMissing = document.getElementById('libOnlyMissing')?.checked;

    return (GT.state.games || []).filter((g) => {
      if (GT.statusFilter !== 'all' && g.status !== GT.statusFilter) return false;
      if (lFilter !== 'all' && !gameLaunchersUnique(g).includes(lFilter)) return false;
      if (gFilter !== 'all' && !(g.genres || []).includes(gFilter)) return false;
      const price = gameTotalPrice(g);
      if (pFilter === 'paid' && price <= 0) return false;
      if (pFilter === 'free' && price > 0) return false;
      if (only100 && !g.is100Percent) return false;
      if (onlyEndless && !g.isEndless) return false;
      if (onlyGoty && getGameGotyEntries(g.id).length === 0) return false;
      if (onlyUnrated && g.rating !== null && g.rating !== undefined) return false;
      if (onlyMissing && g.cover && g.genres?.length && (g.releaseDate || g.releaseYear)) return false;
      if (GT.activeTagFilter && !extractTags(g.notes).includes(GT.activeTagFilter)) return false;
      if (q) {
        const hay = [
          g.title, g.notes, ...(g.genres || []), ...gameLaunchersUnique(g),
          ...(g.exeNames || []), g.releaseDate || '', g.releaseYear ? String(g.releaseYear) : ''
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }
  GT.getFilteredGames = getFilteredGames;

  /* ---------- KPIs (Overall Playtime: Years on top -> Days -> smaller Hours!) ---------- */
  function renderKPIs(filtered) {
    let totalHours = 0, totalSpent = 0, paidSpent = 0, paidHours = 0, paidCount = 0, ratingSum = 0, ratingCount = 0;
    for (let i = 0; i < filtered.length; i++) {
      const g = filtered[i];
      const h = Number(g.hours) || 0;
      const p = gameTotalPrice(g);
      totalHours += h;
      totalSpent += p;
      if (p > 0) { paidCount++; paidSpent += p; paidHours += h; }
      if (g.rating !== null && g.rating !== undefined) { ratingSum += Number(g.rating) || 0; ratingCount++; }
    }
    const totalDays = totalHours / 24;
    const totalYears = totalDays / 365;
    const cur = esc(GT.currency());
    const avgEurH = paidHours > 0 ? `${(paidSpent / paidHours).toFixed(2)} ${cur}/h` : '—';
    const avgRating = ratingCount ? `${(ratingSum / ratingCount).toFixed(2)} / 10` : '—';
    const paidGames = { length: paidCount };
    const rated = { length: ratingCount };

    document.getElementById('kpiGrid').innerHTML = `
      <div class="kpi">
        <div class="kpi-label">${esc(t('kpi_playtime'))}</div>
        <div class="kpi-value">${totalYears.toFixed(2)} ${esc(t('unit_y'))}</div>
        <div class="kpi-sub"><strong>${totalDays.toFixed(1)} ${esc(t('unit_d'))}</strong> · <span style="opacity:.82;font-size:.71rem;">${esc(GT.fmtHours(totalHours))}</span></div>
      </div>
      <div class="kpi">
        <div class="kpi-label">${esc(t('kpi_games'))}</div>
        <div class="kpi-value">${filtered.length}</div>
        <div class="kpi-sub">${paidGames.length} ${esc(t('lbl_paid'))} · ${filtered.length - paidGames.length} ${esc(t('lbl_free'))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">${esc(t('kpi_spent'))}</div>
        <div class="kpi-value">${totalSpent.toFixed(2)} ${cur}</div>
        <div class="kpi-sub">${paidGames.length ? `${(totalSpent / paidGames.length).toFixed(2)} ${cur} ${esc(t('kpi_avg_paid'))}` : '—'}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">${esc(t('kpi_eur_h'))}</div>
        <div class="kpi-value">${avgEurH}</div>
        <div class="kpi-sub">${paidHours.toFixed(0)} ${esc(t('kpi_h_paid'))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">${esc(t('kpi_rating'))}</div>
        <div class="kpi-value">${avgRating}</div>
        <div class="kpi-sub">${rated.length} / ${filtered.length} ${esc(t('lbl_rated'))}</div>
      </div>
    `;
  }

  /* ---------- Game Card (with Golden Disc 📀 Release Year in both List & Grid!) ---------- */
  function renderGameCardHTML(g, isGrid = false) {
    const price = gameTotalPrice(g);
    const eph = gameEurPerHour(g);
    const launchers = gameLaunchersUnique(g).join(', ');
    const gotyList = getGameGotyEntries(g.id);
    const coverSrc = gameCoverSrc(g);
    const relYr = gameReleaseYear(g);
    const isSel = g.id === GT.selectedGameId && GT.activeView === 'library';
    const isLive = GT.getLiveGameId() === g.id;
    const isChecked = GT.selectedIds.has(g.id);

    const coverHTML = coverSrc
      ? `<img class="game-cover" src="${esc(coverSrc)}" alt="" loading="lazy" decoding="async" onerror="this.outerHTML='<div class=\\'game-cover\\'>🎮</div>'" />`
      : `<div class="game-cover">🎮</div>`;

    const chkHTML = GT.multiSelectMode && GT.activeView === 'library'
      ? `<input type="checkbox" class="multi-chk" data-multi-id="${esc(g.id)}" ${isChecked ? 'checked' : ''} />`
      : '';

    const flag100 = g.is100Percent ? `<span class="badge-flag-100">🏆 100%</span>` : '';
    const flagEnd = g.isEndless ? `<span class="badge-flag-endless">${esc(t('chk_endless'))}</span>` : '';
    const liveBadge = isLive ? `<span class="live-card-pill">LIVE</span>` : '';
    const statusBadge = `<span class="badge-status status-${esc(g.status)}">${esc(statusLabel(g.status))}</span>`;
    const ratingStr = g.rating !== null && g.rating !== undefined ? `<span class="val-strong">${g.rating}/10</span>` : `<span>${esc(t('lbl_unrated'))}</span>`;
    const cur = esc(GT.currency());
    const priceStr = price > 0 ? `<span class="val-strong">${price.toFixed(2)} ${cur}</span>` : `<span class="val-free">${esc(t('lbl_free'))}</span>`;
    const ephStr = price <= 0 ? `<span class="val-free card-meta-eph">${esc(t('lbl_free'))}</span>` : (eph === Infinity ? `<span class="card-meta-eph">∞ ${cur}/h</span>` : `<span class="card-meta-eph">${eph.toFixed(2)} ${cur}/h</span>`);
    const relDiscHTML = relYr ? `<span class="card-meta-year" title="${esc(g.releaseDate || relYr)}">📀 ${esc(relYr)}</span>` : '';

    let hltbBarHTML = '';
    if (!g.isEndless && g.estimatedHours && g.estimatedHours > 0) {
      const playedH = Number(g.hours) || 0;
      const rawPct = Math.max(0, Math.round((playedH / g.estimatedHours) * 100));
      const barPct = playedH > 0 ? Math.min(100, Math.max(2, rawPct)) : 0;
      const goldCls = (g.is100Percent || rawPct >= 100) ? ' is-gold' : '';
      hltbBarHTML = `<div class="card-hltb-bar" title="HLTB: ${rawPct}% (${esc(GT.fmtHours(playedH))} / ~${g.estimatedHours} h)"><div class="card-hltb-fill${goldCls}" style="width:${barPct}%"></div></div>`;
    }

    const cardClasses = `game-card${isSel ? ' selected' : ''}${isLive ? ' is-live' : ''}`;

    if (isGrid) {
      const gridRatingHTML = g.rating !== null && g.rating !== undefined
        ? `<div class="grid-rating-badge ${g.rating >= 8 ? 'high' : ''}">⭐ ${g.rating}</div>`
        : '';
      return `
        <article class="${cardClasses}" data-game-card="${esc(g.id)}">
          ${chkHTML}
          <div class="grid-cover-wrap">
            <div class="grid-top-badges">${liveBadge}${flag100}${flagEnd}</div>
            ${gridRatingHTML}
            ${coverHTML}
          </div>
          <div class="game-body">
            <div class="game-title" style="font-size:.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(g.title)}">${esc(g.title)}</div>
            <div class="inline-row" style="justify-content:space-between;gap:4px;">
              ${statusBadge}
              <span class="small-text val-strong">${esc(GT.fmtHours(g.hours))}</span>
            </div>
            <div class="game-info-row" style="font-size:.75rem;justify-content:space-between;">
              <span>${relYr && GT.state.desktopSettings?.cardShowYear !== false ? `<span class="card-meta-year">📀 ${esc(relYr)}</span>` : ratingStr}</span>
              <span>${esc(launchers)}</span>
            </div>
          </div>
          ${hltbBarHTML}
        </article>`;
    }

    const genreBadges = (g.genres || []).slice(0, 3).map((gn, i) =>
      `<span class="badge-genre card-meta-genres ${i === 0 ? 'primary-genre' : ''}">${i === 0 ? '★ ' : ''}${esc(gn)}</span>`
    ).join('');
    const gotyHTML = gotyList.length
      ? `<span class="sep">·</span>` + gotyList.map((x) => `<span class="goty-tag">🏆 ${esc(x.year)} #${x.rank}</span>`).join(' ')
      : '';
    const exeDot = g.exeNames?.length ? `<span class="pill" title="Auto-Tracker: ${esc(g.exeNames.join(', '))}">🎯 ${g.exeNames.length}</span>` : '';

    return `
      <article class="${cardClasses}" data-game-card="${esc(g.id)}">
        ${chkHTML}
        ${coverHTML}
        <div class="game-body">
          <div class="game-title-row">
            <span class="game-title">${esc(g.title)}</span>
            ${liveBadge}
            ${statusBadge}
            ${flag100}
            ${flagEnd}
            ${genreBadges}
            ${exeDot}
          </div>
          <div class="game-info-row">
            <span class="val-strong">${esc(GT.fmtHours(g.hours))}</span>
            ${g.estimatedHours ? `<span class="small-text muted">/ ~${g.estimatedHours} h</span>` : ''}
            <span class="sep">·</span>${ratingStr}
            <span class="sep">·</span>${priceStr}
            ${GT.state.desktopSettings?.cardShowEph === false ? '' : `<span class="sep">·</span>${ephStr}`}
            <span class="sep">·</span><span>${esc(launchers)}</span>
            ${gotyHTML}
            ${relDiscHTML && GT.state.desktopSettings?.cardShowYear !== false ? `<span class="sep">·</span>${relDiscHTML}` : ''}
            ${g.lastPlayed ? `<span class="sep">·</span><span>📅 ${esc(g.lastPlayed)}</span>` : ''}
          </div>
        </div>
        ${hltbBarHTML}
      </article>`;
  }
  GT.renderGameCardHTML = renderGameCardHTML;

  function updateBatchBarUI() {
    const bar = document.getElementById('batchBar');
    bar.classList.toggle('show', GT.multiSelectMode);
    document.getElementById('batchCountLbl').textContent = t('batch_selected', { n: GT.selectedIds.size });
    document.getElementById('btnMultiSelectToggle').classList.toggle('active-chip', GT.multiSelectMode);
  }

  const LIST_CHUNK_SIZE = 150;
  let _libRenderedItems = [];
  let _libRenderedCount = 0;
  let _libRenderIsGrid = false;
  let _blRenderedItems = [];
  let _blRenderedCount = 0;

  function _buildLoadMoreRow(btnId, shown, total) {
    const lbl = GT.isDe() ? `Mehr Spiele laden (${shown} / ${total})` : `Load more games (${shown} / ${total})`;
    return `<div class="list-load-more-wrap" style="grid-column:1/-1;display:flex;justify-content:center;padding:10px 0;"><button class="small" id="${btnId}" type="button">${esc(lbl)}</button></div>`;
  }

  function appendLibraryChunk(targetMinCount = 0) {
    const listEl = document.getElementById('libraryList');
    if (!listEl || _libRenderedCount >= _libRenderedItems.length) return;
    const nextEnd = Math.min(
      _libRenderedItems.length,
      Math.max(_libRenderedCount + LIST_CHUNK_SIZE, targetMinCount)
    );
    const oldMore = listEl.querySelector('.list-load-more-wrap');
    if (oldMore) oldMore.remove();
    const htmlChunk = _libRenderedItems.slice(_libRenderedCount, nextEnd).map((g) => renderGameCardHTML(g, _libRenderIsGrid)).join('');
    if (htmlChunk) listEl.insertAdjacentHTML('beforeend', htmlChunk);
    _libRenderedCount = nextEnd;
    if (_libRenderedCount < _libRenderedItems.length) {
      listEl.insertAdjacentHTML('beforeend', _buildLoadMoreRow('btnLibLoadMore', _libRenderedCount, _libRenderedItems.length));
    }
  }

  function appendBacklogChunk() {
    const listEl = document.getElementById('backlogList');
    if (!listEl || _blRenderedCount >= _blRenderedItems.length) return;
    const nextEnd = Math.min(_blRenderedItems.length, _blRenderedCount + LIST_CHUNK_SIZE);
    const oldMore = listEl.querySelector('.list-load-more-wrap');
    if (oldMore) oldMore.remove();
    const htmlChunk = _blRenderedItems.slice(_blRenderedCount, nextEnd).map((g) => renderGameCardHTML(g, false)).join('');
    if (htmlChunk) listEl.insertAdjacentHTML('beforeend', htmlChunk);
    _blRenderedCount = nextEnd;
    if (_blRenderedCount < _blRenderedItems.length) {
      listEl.insertAdjacentHTML('beforeend', _buildLoadMoreRow('btnBlLoadMore', _blRenderedCount, _blRenderedItems.length));
    }
  }

  function renderLibrary(opts = {}) {
    updateSidebarCounters();
    if (!opts.skipDropdowns) populateLibraryDropdowns();
    const filtered = getFilteredGames();
    if (GT.multiSelectMode && GT.selectedIds.size) {
      const visIds = new Set(filtered.map((g) => g.id));
      let pruned = false;
      GT.selectedIds.forEach((id) => { if (!visIds.has(id)) { GT.selectedIds.delete(id); pruned = true; } });
      if (pruned) updateBatchBarUI();
    }
    updateBatchBarUI();
    const sorted = sortGamesBySpec(filtered, document.getElementById('libSortSelect')?.value || 'lastPlayed:desc');
    renderKPIs(filtered);

    const isGrid = (GT.state.desktopSettings?.viewMode || 'list') === 'grid';
    const listEl = document.getElementById('libraryList');
    listEl.classList.toggle('grid-mode', isGrid);
    _libRenderedItems = sorted;
    _libRenderIsGrid = isGrid;
    _libRenderedCount = 0;
    if (!sorted.length) {
      listEl.innerHTML = `<div class="panel muted" style="text-align:center;padding:28px;grid-column:1/-1;">${esc(t('msg_no_games_filter'))}</div>`;
    } else {
      const selIdx = GT.selectedGameId ? sorted.findIndex((g) => g.id === GT.selectedGameId) : -1;
      const initialLimit = Math.min(
        sorted.length,
        Math.max(LIST_CHUNK_SIZE, Number(opts.minRenderCount) || 0, selIdx >= 0 ? selIdx + 1 : 0)
      );
      const sliceHTML = sorted.slice(0, initialLimit).map((g) => renderGameCardHTML(g, isGrid)).join('');
      const moreHTML = sorted.length > initialLimit ? _buildLoadMoreRow('btnLibLoadMore', initialLimit, sorted.length) : '';
      listEl.innerHTML = sliceHTML + moreHTML;
      _libRenderedCount = initialLimit;
    }
    if (!opts.skipDetail) renderDetailPanel();
  }
  GT.renderLibrary = renderLibrary;

  /* ---------- Dedicated Backlog View (Independent Sort & Filters) ---------- */
  function renderBacklog() {
    updateSidebarCounters();
    populateLibraryDropdowns();
    const q = (document.getElementById('blSearch')?.value || '').trim().toLowerCase();
    const lFilter = document.getElementById('blFilterLauncher')?.value || 'all';
    const gFilter = document.getElementById('blFilterGenre')?.value || 'all';
    const sortSpec = document.getElementById('blSortSelect')?.value || 'price:desc';

    const blAll = (GT.state.games || []).filter((g) => g.status === 'Backlog');
    const filtered = blAll.filter((g) => {
      if (lFilter !== 'all' && !gameLaunchersUnique(g).includes(lFilter)) return false;
      if (gFilter !== 'all' && !(g.genres || []).includes(gFilter)) return false;
      if (q) {
        const hay = [g.title, g.notes, ...(g.genres || []), ...gameLaunchersUnique(g)].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const sorted = sortGamesBySpec(filtered, sortSpec);

    document.getElementById('backlogCountPill').textContent = filtered.length === blAll.length
      ? `${blAll.length}`
      : `${filtered.length} / ${blAll.length}`;
    const totalVal = filtered.reduce((s, g) => s + gameTotalPrice(g), 0);
    document.getElementById('backlogValueSummary').textContent = `${GT.isDe() ? 'Backlog-Wert:' : 'Backlog Value:'} ${totalVal.toFixed(2)} ${GT.currency()}`;
    const blEl = document.getElementById('backlogList');
    _blRenderedItems = sorted;
    _blRenderedCount = 0;
    if (!sorted.length) {
      blEl.innerHTML = `<div class="panel muted" style="text-align:center;padding:28px;">${esc(t('msg_no_backlog'))}</div>`;
    } else {
      const initialLimit = Math.min(sorted.length, LIST_CHUNK_SIZE);
      const sliceHTML = sorted.slice(0, initialLimit).map((g) => renderGameCardHTML(g, false)).join('');
      const moreHTML = sorted.length > initialLimit ? _buildLoadMoreRow('btnBlLoadMore', initialLimit, sorted.length) : '';
      blEl.innerHTML = sliceHTML + moreHTML;
      _blRenderedCount = initialLimit;
    }
  }
  GT.renderBacklog = renderBacklog;

  (() => {
    const mc = document.getElementById('mainContent');
    if (!mc) return;
    let scrollTicking = false;
    mc.addEventListener('scroll', () => {
      if (scrollTicking) return;
      scrollTicking = true;
      requestAnimationFrame(() => {
        scrollTicking = false;
        const nearBottom = (mc.scrollHeight - mc.scrollTop - mc.clientHeight) < 380;
        if (!nearBottom) return;
        if (GT.activeView === 'library' && _libRenderedCount < _libRenderedItems.length) {
          appendLibraryChunk();
        } else if (GT.activeView === 'backlog' && _blRenderedCount < _blRenderedItems.length) {
          appendBacklogChunk();
        }
      });
    }, { passive: true });
  })();

  /* ---------- Right Integrated Detail Panel (with Golden Disc Release Date!) ---------- */
  let dpRenderSeq = 0;
  let lastDpGameId = null;
  async function renderDetailPanel() {
    const renderSeq = ++dpRenderSeq;
    const box = document.getElementById('detailPanelContent');
    const prevNotesEl = document.getElementById('dpNotesArea');
    const preserveNotes = (
      prevNotesEl
      && dpNotesDirtyGameId === GT.selectedGameId
      && (dpNotesDirty || document.activeElement === prevNotesEl)
    ) ? {
      val: prevNotesEl.value,
      focused: document.activeElement === prevNotesEl,
      selStart: prevNotesEl.selectionStart,
      selEnd: prevNotesEl.selectionEnd,
    } : null;
    const g = (GT.state.games || []).find((x) => x.id === GT.selectedGameId);
    if (!g) {
      const dpAsideEmpty = document.getElementById('detailPanel');
      if (dpAsideEmpty) { dpAsideEmpty.classList.remove('has-dyn-color'); dpAsideEmpty.style.removeProperty('--dp-dyn-color'); }
      box.innerHTML = `<div class="muted small-text" style="padding:32px 10px;text-align:center;">${esc(t('dp_empty'))}</div>`;
      return;
    }

    const price = gameTotalPrice(g);
    const eph = gameEurPerHour(g);
    const coverSrc = gameCoverSrc(g);
    const gotyList = getGameGotyEntries(g.id);
    const sessions = (GT.state.sessions || []).filter((s) => s.gameId === g.id).sort((a, b) => (b.start || '').localeCompare(a.start || ''));
    const lastWithNote = sessions.find((s) => s.note && s.note.trim());
    const mt = GT.trackerStatus?.manualTimer;
    const isTimerOnThis = mt && mt.gameId === g.id;

    let mediaItems = [];
    if (GT.demoMode) {
      mediaItems = (g.media || []).map((m) => ({
        ...m,
        gameId: g.id,
        gameTitle: g.title,
        isBanner: g.bannerMediaId === m.id,
      }));
    } else if (Array.isArray(g.media) && g.media.length > 0 && window.pywebview?.api?.get_media_list) {
      try { mediaItems = await window.pywebview.api.get_media_list(g.id); } catch (_) {}
    }
    if (renderSeq !== dpRenderSeq || GT.selectedGameId !== g.id) return;
    const bannerItem = g.bannerMediaId ? mediaItems.find((m) => m.id === g.bannerMediaId) : null;
    const bannerHTML = bannerItem ? `
      <div class="dp-banner">
        <img src="${esc(bannerItem.url)}" alt="" />
        <button class="dp-banner-clear small" id="btnDpClearBanner" type="button">${esc(t('dp_clear_banner'))}</button>
      </div>` : '';

    const coverHTML = coverSrc
      ? `<img class="dp-cover" src="${esc(coverSrc)}" alt="" onerror="this.outerHTML='<div class=\\'dp-cover\\'>🎮</div>'" />`
      : `<div class="dp-cover">🎮</div>`;

    const hltbUrl = `https://howlongtobeat.com/?q=${encodeURIComponent(g.title)}`;
    const estProgress = g.estimatedHours && g.estimatedHours > 0
      ? ` (${Math.min(999, Math.round(((g.hours || 0) / g.estimatedHours) * 100))}%)`
      : '';

    const ratingOpts = `<option value="">${esc(t('lbl_unrated'))}</option>` +
      Array.from({ length: 10 }, (_, i) => i + 1)
        .map((n) => `<option value="${n}" ${g.rating === n ? 'selected' : ''}>${n} / 10</option>`).join('');

    const exeChipsHTML = (g.exeNames || []).length
      ? g.exeNames.map((exe) => `<span class="exe-chip">🎯 ${esc(exe)} <span class="rm" data-dp-rm-exe="${esc(exe)}">×</span></span>`).join('')
      : `<span class="small-text muted">${esc(t('dp_no_exe'))}</span>`;

    const shotsHTML = mediaItems.length
      ? `<div class="dp-shots-grid">${mediaItems.slice(0, 4).map((m) => `
          <div class="dp-shot-thumb" data-dp-open-shot="${esc(m.id)}" title="${esc(m.note || m.createdAt)}">
            <img src="${esc(m.url)}" alt="" loading="lazy" />
          </div>`).join('')}</div>`
      : `<span class="small-text muted">${esc(t('dp_no_shots'))}</span>`;

    const sessHTML = sessions.length
      ? sessions.slice(0, 4).map((s) => `
          <div class="dp-sess-item">
            <div class="dp-sess-top">
              <span class="muted">${esc((s.start || '').slice(0, 10))} · ${esc((s.start || '').slice(11, 16))}</span>
              <strong style="color:var(--accent);">${s.durationMin} ${esc(t('unit_min'))}</strong>
            </div>
            ${s.note ? `<div class="dp-sess-note">“${esc(s.note)}”</div>` : ''}
          </div>`).join('')
      : `<span class="small-text muted">${esc(t('dp_no_sessions'))}</span>`;

    const noteLines = String(g.notes || '').replace(/\r\n?/g, '\n').split('\n');
    const checklistItems = [];
    noteLines.forEach((line, idx) => {
      const m = line.match(/^\s*-\s*\[([ xX])\]\s*(.+)$/);
      if (m) checklistItems.push({ lineIdx: idx, checked: m[1].toLowerCase() === 'x', text: m[2] });
    });
    const checklistHTML = checklistItems.length
      ? `<div class="dp-checklist">${checklistItems.map((it) => `
          <label class="dp-chk-row ${it.checked ? 'done' : ''}">
            <input type="checkbox" data-dp-chk-line="${it.lineIdx}" ${it.checked ? 'checked' : ''} />
            <span>${esc(it.text)}</span>
          </label>`).join('')}</div>`
      : '';

    const tags = extractTags(g.notes);
    const tagsHTML = tags.length
      ? `<div class="inline-row" style="gap:4px;">${tags.map((tg) => `<span class="tag-chip" data-tag-filter="${esc(tg)}">${esc(tg)}</span>`).join('')}</div>`
      : '';
    const yearOnlyBadge = !g.releaseDate && g.releaseYear ? `<span class="pill" style="margin-bottom:3px;">📀 ${esc(g.releaseYear)}</span>` : '';

    box.innerHTML = `
      ${bannerHTML}
      <div class="dp-head ${!bannerItem && coverSrc ? 'has-backdrop' : ''}">
        ${!bannerItem && coverSrc ? `<div class="dp-backdrop-bg" style="background-image:url('${GT.cssUrl(coverSrc)}')"></div>` : ''}
        ${coverHTML}
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px;">
          <div class="dp-title">${esc(g.title)}</div>
          <div class="inline-row" style="gap:4px;">
            ${(g.genres || []).slice(0, 3).map((gn, i) => `<span class="badge-genre ${i === 0 ? 'primary-genre' : ''}">${i === 0 ? '★ ' : ''}${esc(gn)}</span>`).join('')}
          </div>
          <div class="inline-row" style="gap:5px;">
            <select id="dpStatusSel" class="small" style="flex:1;">
              <option value="Active" ${g.status === 'Active' ? 'selected' : ''}>${esc(t('status_Active'))}</option>
              <option value="Backlog" ${g.status === 'Backlog' ? 'selected' : ''}>${esc(t('status_Backlog'))}</option>
              <option value="Completed" ${g.status === 'Completed' ? 'selected' : ''}>${esc(t('status_Completed'))}</option>
              <option value="Dropped" ${g.status === 'Dropped' ? 'selected' : ''}>${esc(t('status_Dropped'))}</option>
            </select>
            <select id="dpRatingSel" class="small" style="width:96px;">${ratingOpts}</select>
          </div>
          <div class="inline-row" style="gap:10px;">
            <label class="checkline small-text"><input type="checkbox" id="dpChk100" ${g.is100Percent ? 'checked' : ''} /> <span>${esc(t('chk_100'))}</span></label>
            <label class="checkline small-text"><input type="checkbox" id="dpChkEndless" ${g.isEndless ? 'checked' : ''} /> <span>${esc(t('chk_endless'))}</span></label>
          </div>
        </div>
      </div>

      ${lastWithNote ? `<div class="dp-section" style="border-color:color-mix(in srgb,var(--accent) 45%,var(--border));">
        <div class="dp-sec-head"><span>📌 ${esc(t('dp_left_off'))}</span></div>
        <div class="small-text">“${esc(lastWithNote.note)}” <span class="muted">(${esc((lastWithNote.start || '').slice(0, 10))})</span></div>
      </div>` : ''}

      <div class="dp-stat-grid">
        <div class="dp-stat">
          <div class="k">${esc(t('dp_playtime'))} ${g.estimatedHours ? `(${esc(t('dp_est'))}: ~${g.estimatedHours} h)` : ''}</div>
          <div class="v">${esc(GT.fmtHours(g.hours))}<span class="small-text muted">${estProgress}</span></div>
        </div>
        <div class="dp-stat">
          <div class="k">${esc(t('dp_price_value'))}</div>
          <div class="v">${price > 0 ? `${price.toFixed(2)} ${esc(GT.currency())}` : esc(t('lbl_free'))} <span class="small-text muted">${price > 0 ? (eph === Infinity ? '(∞)' : `(${eph.toFixed(2)} ${esc(GT.currency())}/h)`) : ''}</span></div>
        </div>
        <div class="dp-stat">
          <div class="k">📀 ${esc(t('dp_release_date'))}</div>
          <div class="v">${yearOnlyBadge}<input type="date" id="dpReleaseDate" class="small" value="${esc(g.releaseDate || '')}" style="width:100%;padding:2px 4px;font-size:.77rem;" /></div>
        </div>
        <div class="dp-stat">
          <div class="k">📅 ${esc(t('dp_last_played'))}</div>
          <div class="v inline-row" style="justify-content:space-between;">
            <span style="font-size:.82rem;">${esc(g.lastPlayed || '—')}</span>
            <button class="small ghost" id="btnDpToday" style="padding:1px 6px;font-size:.72rem;" type="button">${esc(t('btn_today'))}</button>
          </div>
        </div>
      </div>

      ${g.status === 'Completed' ? `
      <div class="dp-section" style="padding:7px 11px;">
        <div class="inline-row" style="justify-content:space-between;">
          <span class="small-text muted" style="font-weight:700;">✅ ${esc(t('dp_completed_date'))}</span>
          <div class="inline-row" style="gap:4px;flex-wrap:nowrap;">
            <input type="date" id="dpCompletedAt" class="small" value="${esc(g.completedAt || '')}" style="padding:2px 6px;font-size:.78rem;" />
            ${g.completedAt ? `<button class="small ghost" id="btnDpClearCompletedAt" style="padding:1px 6px;font-size:.72rem;" type="button" title="${esc(GT.isDe() ? 'Abschlussdatum leeren' : 'Clear completed date')}">✕</button>` : ''}
          </div>
        </div>
      </div>` : ''}

      <div class="dp-section">
        <div class="dp-sec-head">
          <span>🎯 ${esc(t('dp_tracker_timer'))}</span>
          <div class="inline-row" style="gap:4px;">
            <button class="small ghost" id="btnDpFetchHltb" style="padding:1px 6px;font-size:.72rem;" type="button" title="Auto-fetch Main+Extras length">⏱️ Auto</button>
            <button class="small ghost" id="btnDpOpenHltb" style="padding:1px 6px;font-size:.72rem;" type="button" title="Open on HowLongToBeat.com">🌐 HLTB</button>
          </div>
        </div>
        <div class="inline-row" style="gap:5px;">${exeChipsHTML}</div>
        <div class="inline-row" style="justify-content:space-between;margin-top:2px;">
          <button class="small" id="btnDpAssignExe" type="button">${esc(t('dp_link_exe'))}</button>
          ${isTimerOnThis
            ? `<button class="danger small" id="btnDpStopTimer" type="button">${esc(t('dp_stop_timer'))} (${fmtDurationHMS(mt.elapsedSec)})</button>`
            : `<button class="good small" id="btnDpStartTimer" ${mt ? 'disabled' : ''} type="button">${esc(t('dp_console_timer'))}</button>`
          }
        </div>
      </div>

      <div class="dp-section">
        <div class="dp-sec-head">
          <span>📸 ${esc(t('dp_screenshots'))} (${mediaItems.length})</span>
          <div class="inline-row" style="gap:4px;">
            <button class="small ghost" id="btnDpAddShots" style="padding:1px 6px;font-size:.72rem;" type="button" title="${esc(GT.isDe() ? 'Screenshots vom PC hinzufügen' : 'Add screenshots from PC')}">➕</button>
            ${mediaItems.length ? `<button class="small ghost" id="btnDpAllShots" style="padding:1px 6px;font-size:.72rem;" type="button">${esc(t('dp_all_link'))}</button>` : ''}
          </div>
        </div>
        ${shotsHTML}
      </div>

      <div class="dp-section">
        <div class="dp-sec-head">
          <span>🕒 ${esc(t('dp_recent_sessions'))} (${sessions.length})</span>
          <button class="small ghost" id="btnDpAddSession" style="padding:1px 6px;font-size:.72rem;" type="button">${esc(t('dp_add_manual'))}</button>
        </div>
        ${sessHTML}
      </div>

      <div class="dp-section">
        <div class="dp-sec-head">
          <span>📝 ${esc(t('dp_notes_checklist'))}</span>
          <button class="primary small" id="btnDpSaveNotes" style="padding:2px 8px;font-size:.73rem;" type="button">${esc(t('btn_save'))}</button>
        </div>
        ${tagsHTML}
        ${checklistHTML}
        <textarea id="dpNotesArea" rows="3" placeholder="- [ ] Task&#10;#Coop Notes...">${esc(g.notes || '')}</textarea>
      </div>

      <div class="dp-goty-box">
        <div class="inline-row" style="justify-content:space-between;align-items:center;">
          <span class="small-text muted" style="font-weight:700;">🏆 Personal GOTY Hall of Fame</span>
          <button class="small ghost" id="btnDpOpenGotyTab" type="button" style="padding:2px 6px;font-size:.73rem;">${GT.isDe() ? 'Alle Jahre →' : 'All Years →'}</button>
        </div>
        ${gotyList.length ? `<div class="dp-goty-chips">${gotyList.map((x) => `
          <span class="dp-goty-chip">🏆 ${esc(x.year)} #${x.rank}<button type="button" data-dp-goty-rm-y="${esc(x.year)}" data-dp-goty-rm-i="${x.rank - 1}" title="${GT.isDe() ? 'GOTY-Platz entfernen' : 'Remove GOTY rank'}">✕</button></span>`).join('')}</div>` : ''}
        <div class="dp-goty-form">
          <input type="number" id="dpGotyYear" min="1970" max="2100" value="${esc(String(gameReleaseYear(g) || new Date().getFullYear()))}" title="${GT.isDe() ? 'GOTY-Jahr' : 'GOTY Year'}" />
          <select id="dpGotyRank" title="${GT.isDe() ? 'Platzierung' : 'Rank'}">
            <option value="0">👑 #1</option>
            <option value="1">#2</option>
            <option value="2">#3</option>
            <option value="3">#4</option>
            <option value="4">#5</option>
          </select>
          <button class="small primary" id="btnDpAssignGoty" type="button">${GT.isDe() ? '🏆 Vergeben' : '🏆 Assign'}</button>
        </div>
      </div>

      <div class="inline-row" style="justify-content:flex-end;gap:6px;">
        <button class="small" id="btnDpEdit" type="button">✏️ ${esc(t('btn_edit'))}</button>
        <button class="danger small" id="btnDpDelete" type="button">🗑️</button>
      </div>
    `;

    if (lastDpGameId !== g.id) { box.scrollTop = 0; lastDpGameId = g.id; }
    const quickSave = async (patch) => {
      const cleanPatch = { ...patch };
      if (cleanPatch.status && cleanPatch.status !== 'Completed') {
        cleanPatch.completedAt = '';
      }
      if (GT.guardDemoWrite && GT.guardDemoWrite()) {
        renderDetailPanel();
        return false;
      }
      const res = window.pywebview?.api?.patch_game
        ? await window.pywebview.api.patch_game(g.id, { ...cleanPatch, updatedAt: Date.now() })
        : await window.pywebview.api.upsert_game({ ...((GT.state.games || []).find((x) => x.id === g.id) || g), ...cleanPatch, updatedAt: Date.now() });
      if (res?.ok) {
        await reloadState();
        return true;
      }
      return false;
    };

    const notesEl = document.getElementById('dpNotesArea');
    const saveNotesBtn = document.getElementById('btnDpSaveNotes');
    const updateNotesDirtyUI = (isDirty) => {
      if (!saveNotesBtn) return;
      saveNotesBtn.classList.toggle('has-unsaved', isDirty);
      saveNotesBtn.textContent = isDirty ? `● ${t('btn_save')}` : t('btn_save');
    };
    if (notesEl) {
      if (preserveNotes) {
        notesEl.value = preserveNotes.val;
        updateNotesDirtyUI(dpNotesDirty);
        if (preserveNotes.focused) {
          notesEl.focus();
          try { notesEl.setSelectionRange(preserveNotes.selStart, preserveNotes.selEnd); } catch (_) {}
        }
      } else {
        dpNotesDirty = false;
        dpNotesDirtyGameId = g.id;
        updateNotesDirtyUI(false);
      }
      notesEl.addEventListener('input', () => {
        dpNotesDirty = notesEl.value !== (g.notes || '');
        dpNotesDirtyGameId = g.id;
        updateNotesDirtyUI(dpNotesDirty);
      });
    }

    document.getElementById('dpStatusSel').onchange = (e) => quickSave({ status: e.target.value });
    document.getElementById('dpRatingSel').onchange = (e) => quickSave({ rating: e.target.value ? Number(e.target.value) : null });
    document.getElementById('dpChk100').onchange = (e) => quickSave({ is100Percent: e.target.checked });
    document.getElementById('dpChkEndless').onchange = (e) => quickSave({ isEndless: e.target.checked });
    document.getElementById('dpReleaseDate').onchange = (e) => {
      const v = e.target.value;
      quickSave({ releaseDate: v, releaseYear: v ? parseInt(v.slice(0, 4), 10) : null });
    };
    const dpCaEl = document.getElementById('dpCompletedAt');
    if (dpCaEl) dpCaEl.onchange = (e) => quickSave({ completedAt: e.target.value });
    const dpCaClr = document.getElementById('btnDpClearCompletedAt');
    if (dpCaClr) dpCaClr.onclick = () => quickSave({ completedAt: '' });
    document.getElementById('btnDpToday').onclick = () => quickSave({ lastPlayed: todayISO() });
    document.getElementById('btnDpOpenHltb').onclick = () => window.pywebview.api.open_external_url(hltbUrl);
    document.getElementById('btnDpFetchHltb').onclick = async (ev) => {
      if (GT.guardDemoWrite()) return;
      const btn = ev.currentTarget;
      if (btn.disabled) return;
      btn.disabled = true;
      try {
        showToast(GT.isDe() ? 'Frage HLTB / RAWG ab...' : 'Fetching HLTB / RAWG...');
        const res = await window.pywebview.api.fetch_hltb_single(g.title);
        if (res?.ok && res.hours) {
          await quickSave({ estimatedHours: res.hours, hltbData: res.hltbData || null, estimatedManual: false });
          showToast(t('toast_hltb_found', { h: res.hours, src: res.source }));
        } else {
          showToast(t('toast_hltb_none'));
        }
      } finally {
        btn.disabled = false;
      }
    };
    document.getElementById('btnDpSaveNotes').onclick = async () => {
      if (GT.guardDemoWrite()) return;
      dpNotesDirty = false;
      const ok = await quickSave({ notes: document.getElementById('dpNotesArea').value });
      if (ok) showToast(t('toast_note_saved'));
    };
    const openGotyTabBtn = document.getElementById('btnDpOpenGotyTab');
    if (openGotyTabBtn) openGotyTabBtn.onclick = () => switchView('goty');
    const assignGotyBtn = document.getElementById('btnDpAssignGoty');
    if (assignGotyBtn) assignGotyBtn.onclick = async () => {
      const yrNum = parseInt(document.getElementById('dpGotyYear')?.value, 10);
      const rIdx = parseInt(document.getElementById('dpGotyRank')?.value, 10);
      if (!Number.isFinite(yrNum) || yrNum < 1970 || yrNum > 2100) {
        showToast(GT.isDe() ? 'Bitte ein gültiges Jahr (1970–2100) eingeben.' : 'Please enter a valid year (1970–2100).');
        return;
      }
      await setGotySlot(String(yrNum), Math.max(0, Math.min(4, rIdx || 0)), g.id);
    };
    box.querySelectorAll('[data-dp-goty-rm-y]').forEach((rb) => {
      rb.onclick = async () => {
        if (GT.guardDemoWrite()) return;
        const yr = rb.getAttribute('data-dp-goty-rm-y');
        const idx = Number(rb.getAttribute('data-dp-goty-rm-i'));
        if (GT.state.goty?.[yr]) {
          GT.state.goty[yr][idx] = null;
          await saveGoty();
          showToast(GT.isDe() ? `GOTY ${yr} #${idx + 1} entfernt` : `Removed GOTY ${yr} #${idx + 1}`);
        }
      };
    });
    document.getElementById('btnDpEdit').onclick = () => openEditModal(g);
    document.getElementById('btnDpDelete').onclick = () => deleteGameIdsWithUndo([g.id], g.title);
    document.getElementById('btnDpAssignExe').onclick = () => GT.openExeModal && GT.openExeModal(g.id);
    document.getElementById('btnDpAddSession').onclick = () => GT.openSessionEditor && GT.openSessionEditor(null, g.id);

    const clrBan = document.getElementById('btnDpClearBanner');
    if (clrBan) clrBan.onclick = async () => { if (GT.guardDemoWrite()) return; await window.pywebview.api.set_game_banner_media(g.id, ''); await reloadState(); };
    const addShotsBtn = document.getElementById('btnDpAddShots');
    if (addShotsBtn) addShotsBtn.onclick = async () => {
      if (GT.guardDemoWrite()) return;
      const res = await window.pywebview?.api?.pick_media_files_dialog?.(g.id);
      if (res?.ok && res.added > 0) {
        showToast(t('toast_shots_dropped').replace('{n}', String(res.added)));
        await reloadState();
      } else if (res && !res.cancelled && res.error) {
        showToast(res.error);
      }
    };
    const allShotsBtn = document.getElementById('btnDpAllShots');
    if (allShotsBtn) allShotsBtn.onclick = async () => {
      await switchView('gallery');
      const sel = document.getElementById('galGameFilter');
      if (sel) { sel.value = g.id; syncCombo(sel); GT.loadGalleryGrid && GT.loadGalleryGrid(); }
    };

    const startTimerBtn = document.getElementById('btnDpStartTimer');
    if (startTimerBtn) startTimerBtn.onclick = async () => {
      if (GT.guardDemoWrite()) return;
      const res = await window.pywebview.api.start_manual_timer(g.id);
      if (res?.ok) { showToast(`${GT.isDe() ? 'Stoppuhr gestartet' : 'Stopwatch started'}: ${g.title}`); GT.refreshStatusBar && GT.refreshStatusBar(); renderDetailPanel(); }
      else showToast(res?.error || 'Error');
    };
    const stopTimerBtn = document.getElementById('btnDpStopTimer');
    if (stopTimerBtn) stopTimerBtn.onclick = () => GT.stopConsoleTimerWithPrompt();

    box.querySelectorAll('[data-dp-rm-exe]').forEach((el) => {
      el.onclick = async () => {
        const exe = el.getAttribute('data-dp-rm-exe');
        if (GT.guardDemoWrite()) return;
        await window.pywebview.api.set_game_exes(g.id, (g.exeNames || []).filter((x) => x !== exe));
        await reloadState();
      };
    });
    box.querySelectorAll('[data-dp-open-shot]').forEach((el) => {
      el.onclick = () => {
        const item = mediaItems.find((m) => m.id === el.getAttribute('data-dp-open-shot'));
        if (item && GT.openLightbox) GT.openLightbox(item);
      };
    });
    box.querySelectorAll('[data-dp-chk-line]').forEach((chk) => {
      chk.onchange = async () => {
        if (GT.guardDemoWrite()) { chk.checked = !chk.checked; return; }
        const idx = Number(chk.getAttribute('data-dp-chk-line'));
        const liveNotesEl = document.getElementById('dpNotesArea');
        const baseNotes = liveNotesEl ? liveNotesEl.value : String(g.notes || '');
        const lines = baseNotes.replace(/\r\n?/g, '\n').split('\n');
        if (lines[idx] !== undefined) {
          lines[idx] = chk.checked
            ? lines[idx].replace(/^(\s*-\s*\[)\s(\])/, '$1x$2')
            : lines[idx].replace(/^(\s*-\s*\[)[xX](\])/, '$1 $2');
          dpNotesDirty = false;
          await quickSave({ notes: lines.join('\n') });
        }
      };
    });

    // v7.0 Dynamic dominant cover color tint for Detail Panel
    const dpAside = document.getElementById('detailPanel');
    if (dpAside) {
      if (GT.demoMode && GT.state.desktopSettings?.dynamicCoverColor !== false) {
        if (g._demoAccentColor) {
          dpAside.style.setProperty('--dp-dyn-color', g._demoAccentColor);
          dpAside.classList.add('has-dyn-color');
        } else {
          dpAside.classList.remove('has-dyn-color');
          dpAside.style.removeProperty('--dp-dyn-color');
        }
      } else if (
        GT.state.desktopSettings?.dynamicCoverColor !== false
        && (g.localCover || g.localCoverUri || (typeof g.cover === 'string' && g.cover.startsWith('local://')))
        && window.pywebview?.api?.get_cover_dominant_color
      ) {
        const reqGid = g.id;
        window.pywebview.api.get_cover_dominant_color(reqGid).then((res) => {
          if (GT.selectedGameId !== reqGid) return;
          if (res?.ok && res.hex) {
            dpAside.style.setProperty('--dp-dyn-color', res.hex);
            dpAside.classList.add('has-dyn-color');
          } else {
            dpAside.classList.remove('has-dyn-color');
            dpAside.style.removeProperty('--dp-dyn-color');
          }
        }).catch(() => {});
      } else {
        dpAside.classList.remove('has-dyn-color');
        dpAside.style.removeProperty('--dp-dyn-color');
      }
    }
  }
  GT.renderDetailPanel = renderDetailPanel;

  async function stopConsoleTimerWithPrompt() {
    if (GT.guardDemoWrite()) return;
    const mt = GT.trackerStatus?.manualTimer;
    if (!mt) return;
    const msg = GT.isDe()
      ? `Stoppuhr für „${mt.gameTitle}“ (${fmtDurationHMS(mt.elapsedSec)}) beenden.\n\nOptionale Session-Notiz („Wo war ich stehen geblieben?“):`
      : `Stop console timer for "${mt.gameTitle}" (${fmtDurationHMS(mt.elapsedSec)}).\n\nOptional session note ("Where did I leave off?"):`;
    const note = await GT.prompt(msg, '', GT.isDe() ? '⏱️ Konsolen-Session speichern' : '⏱️ Save Console Session');
    if (note === null) return;
    if (GT.guardDemoWrite()) return;
    const res = await window.pywebview.api.stop_manual_timer(true, note);
    if (res?.ok) {
      showToast(`${GT.isDe() ? 'Session gespeichert' : 'Session saved'} (+${res.session?.durationMin || 1} ${t('unit_min')})`);
      await reloadState();
      GT.refreshStatusBar && GT.refreshStatusBar();
    }
  }
  GT.stopConsoleTimerWithPrompt = stopConsoleTimerWithPrompt;

  async function deleteGameIdsWithUndo(ids, label = '') {
    if (GT.guardDemoWrite()) return;
    const msg = GT.isDe()
      ? (ids.length === 1 ? `Spiel „${label}“ wirklich entfernen? (5 Sekunden lang rückgängig machbar.)` : `${ids.length} ausgewählte Spiele wirklich entfernen?`)
      : (ids.length === 1 ? `Delete "${label}"? (You can undo this for 5 seconds.)` : `Delete ${ids.length} selected games?`);
    const ok = await GT.confirm(msg, GT.isDe() ? 'Spiel löschen' : 'Delete Game', true);
    if (!ok) return;
    if (GT.guardDemoWrite()) return;
    const res = await window.pywebview.api.delete_games(ids);
    if (res?.ok) {
      if (dpNotesDirtyGameId && ids.includes(dpNotesDirtyGameId)) {
        dpNotesDirty = false;
        dpNotesDirtyGameId = null;
      }
      GT.selectedIds.clear();
      await reloadState();
      showToast(GT.isDe() ? `${res.deletedCount} Spiel(e) gelöscht` : `Deleted ${res.deletedCount} game(s)`, res.undoToken);
    }
  }
  GT.deleteGameIdsWithUndo = deleteGameIdsWithUndo;

  /* ---------- Right-Click Context Menu ---------- */
  function hideContextMenu() { document.getElementById('ctxMenu').classList.remove('open'); }
  GT.hideContextMenu = hideContextMenu;

  function showGameContextMenu(x, y, gameId) {
    const g = (GT.state.games || []).find((it) => it.id === gameId);
    if (!g) return;
    const menu = document.getElementById('ctxMenu');
    menu.innerHTML = `
      <div style="padding:4px 9px;font-size:.75rem;color:var(--muted);font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:210px;">${esc(g.title)}</div>
      <div class="dd-sep"></div>
      <button class="dd-btn" data-ctx="status:Active" type="button"><span class="dd-ico">🔵</span><span class="dd-lbl">Status: ${esc(t('status_Active'))}</span></button>
      <button class="dd-btn" data-ctx="status:Backlog" type="button"><span class="dd-ico">⚪</span><span class="dd-lbl">Status: ${esc(t('status_Backlog'))}</span></button>
      <button class="dd-btn" data-ctx="status:Completed" type="button"><span class="dd-ico">🟢</span><span class="dd-lbl">Status: ${esc(t('status_Completed'))}</span></button>
      <button class="dd-btn" data-ctx="status:Dropped" type="button"><span class="dd-ico">🔴</span><span class="dd-lbl">Status: ${esc(t('status_Dropped'))}</span></button>
      <div class="dd-sep"></div>
      <div class="ctx-rating-row">
        ${[1,2,3,4,5,6,7,8,9,10].map((n) => `<button class="small ctx-r-btn ${g.rating === n ? 'primary' : ''}" data-ctx="rating:${n}" type="button">${n}</button>`).join('')}
      </div>
      <div class="dd-sep"></div>
      <button class="dd-btn" data-ctx="toggle100" type="button"><span class="dd-ico">🏆</span><span class="dd-lbl">${g.is100Percent ? (GT.isDe() ? '100 % entfernen' : 'Remove 100%') : (GT.isDe() ? 'Als 100 % markieren' : 'Mark as 100%')}</span></button>
      <button class="dd-btn" data-ctx="toggleEndless" type="button"><span class="dd-ico">♾️</span><span class="dd-lbl">${g.isEndless ? (GT.isDe() ? 'Endlos entfernen' : 'Remove Endless') : (GT.isDe() ? 'Als Endlos markieren' : 'Mark as Endless')}</span></button>
      <button class="dd-btn" data-ctx="today" type="button"><span class="dd-ico">📅</span><span class="dd-lbl">${esc(t('dp_last_played'))} → ${esc(t('btn_today'))}</span></button>
      <button class="dd-btn" data-ctx="exe" type="button"><span class="dd-ico">🎯</span><span class="dd-lbl">${esc(t('dd_link_exe'))}</span></button>
      <button class="dd-btn" data-ctx="edit" type="button"><span class="dd-ico">✏️</span><span class="dd-lbl">${esc(t('btn_edit'))}...</span></button>
      <div class="dd-sep"></div>
      <button class="dd-btn danger" data-ctx="delete" type="button"><span class="dd-ico">🗑️</span><span class="dd-lbl">${esc(t('btn_delete'))}</span></button>
    `;
    menu.dataset.gameId = gameId;
    menu.style.visibility = 'hidden';
    menu.style.left = '0px';
    menu.style.top = '0px';
    menu.classList.add('open');
    const mw = menu.offsetWidth || 230;
    const mh = menu.offsetHeight || 360;
    menu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - mw - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - mh - 8))}px`;
    menu.style.visibility = '';
  }

  document.getElementById('ctxMenu').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-ctx]');
    if (!btn) return;
    const gid = document.getElementById('ctxMenu').dataset.gameId;
    const g = (GT.state.games || []).find((x) => x.id === gid);
    hideContextMenu();
    if (!g) return;
    const act = btn.getAttribute('data-ctx');
    const doPatch = async (patch) => {
      if (GT.guardDemoWrite()) return false;
      const res = await window.pywebview.api.patch_game(gid, { ...patch, updatedAt: Date.now() });
      if (res?.ok) { await reloadState(); return true; }
      return false;
    };
    if (act.startsWith('status:')) {
      const st = act.split(':')[1];
      await doPatch(st === 'Completed' ? { status: st } : { status: st, completedAt: '' });
    }
    else if (act.startsWith('rating:')) { await doPatch({ rating: Number(act.split(':')[1]) }); }
    else if (act === 'toggle100') { await doPatch({ is100Percent: !g.is100Percent }); }
    else if (act === 'toggleEndless') { await doPatch({ isEndless: !g.isEndless }); }
    else if (act === 'today') { if (await doPatch({ lastPlayed: todayISO() })) showToast(`${g.title}: ${t('btn_today')}`); }
    else if (act === 'exe') GT.openExeModal && GT.openExeModal(g.id);
    else if (act === 'edit') openEditModal(g);
    else if (act === 'delete') deleteGameIdsWithUndo([g.id], g.title);
  });

  /* ---------- Edit Modal, Multi-Source Search & Single HLTB Lookup ---------- */
  function renderEditGenreChips() {
    document.getElementById('editGenreChips').innerHTML = GT.editGenres.map((gn, idx) => `
      <span class="genre-chip ${idx === 0 ? 'is-primary' : ''}" data-genre-idx="${idx}">
        ${idx === 0 ? '★ ' : ''}${esc(gn)}<span class="rm" data-genre-rm="${idx}">×</span>
      </span>`).join('');
  }

  function buildLauncherOptions(selected) {
    const launchers = getAllLaunchers();
    const list = launchers.includes(selected) ? launchers : [...launchers, selected];
    return list.map((l) => `<option value="${esc(l)}" ${l === selected ? 'selected' : ''}>${esc(l)}</option>`).join('') +
      `<option value="__ADD_NEW__">${esc(GT.isDe() ? '+ Neuen Launcher hinzufügen...' : '+ Add new launcher...')}</option>`;
  }

  function addCopyRow(platform = 'Steam', price = 0, purchaseDate = '') {
    const wrap = document.getElementById('editCopiesList');
    const row = document.createElement('div');
    row.className = 'copy-row';
    const dVal = String(purchaseDate || '').slice(0, 10);
    row.innerHTML = `
      <select class="copy-launcher">${buildLauncherOptions(platform)}</select>
      <input type="text" inputmode="decimal" class="copy-price" value="${price}" placeholder="0.00" title="Price" />
      <input type="date" class="copy-date" value="${esc(dVal)}" title="${GT.isDe() ? 'Kaufdatum (optional)' : 'Purchase date (optional)'}" />
      <button type="button" class="danger small copy-rm">✕</button>
    `;
    const sel = row.querySelector('.copy-launcher');
    let prev = platform;
    sel.addEventListener('change', async () => {
      if (sel.value === '__ADD_NEW__') {
        if (GT.guardDemoWrite()) { sel.value = prev; return; }
        const name = await GT.prompt(
          GT.isDe() ? 'Name des neuen Launchers eingeben:' : 'Enter the name of the new launcher:',
          '',
          GT.isDe() ? 'Neuer Launcher' : 'New Launcher'
        );
        if (name && name.trim()) {
          const clean = name.trim();
          const customs = [...(GT.state.customLaunchers || [])];
          if (!customs.includes(clean)) {
            if (GT.guardDemoWrite()) { sel.value = prev; return; }
            customs.push(clean);
            await window.pywebview.api.update_app_prefs({ customLaunchers: customs });
            GT.state.customLaunchers = customs;
          }
          document.querySelectorAll('#editCopiesList .copy-launcher').forEach((s) => {
            const cur = s === sel ? clean : s.value;
            s.innerHTML = buildLauncherOptions(cur);
            s.value = cur;
          });
          prev = clean;
        } else {
          sel.value = prev;
        }
      } else {
        prev = sel.value;
      }
    });
    row.querySelector('.copy-rm').onclick = () => { if (wrap.children.length > 1) row.remove(); };
    wrap.appendChild(row);
  }

  function syncEditCompletedAtUI(autoFillToday = false) {
    const stEl = document.getElementById('editStatus');
    const caEl = document.getElementById('editCompletedAt');
    const clrEl = document.getElementById('btnClearEditCompletedAt');
    if (!stEl || !caEl) return;
    const isComp = stEl.value === 'Completed';
    caEl.disabled = !isComp;
    if (clrEl) clrEl.disabled = !isComp;
    if (!isComp) {
      caEl.value = '';
    } else if (autoFillToday && !caEl.value) {
      caEl.value = todayISO();
    }
  }

  function openEditModal(game = null) {
    document.getElementById('editGameId').value = game ? game.id : '';
    document.getElementById('editModalTitle').textContent = game ? t('edit_edit_title') : t('edit_add_title');
    document.getElementById('editTitle').value = game ? game.title : '';
    document.getElementById('editStatus').value = game ? game.status : 'Backlog';
    document.getElementById('editReleaseDate').value = game?.releaseDate || '';
    document.getElementById('editReleaseDate').dataset.fallbackYear = game && !game.releaseDate && game.releaseYear ? String(game.releaseYear) : '';
    const hoursInp = document.getElementById('editHours');
    hoursInp.value = game ? (game.hours ?? 0) : 0;
    hoursInp.dataset.origHours = game ? String(game.hours ?? 0) : '';
    GT.pendingHltbData = null;
    document.getElementById('editEstimatedHours').value = game?.estimatedHours ?? '';
    document.getElementById('editRating').value = game?.rating ?? '';
    document.getElementById('editLastPlayed').value = game?.lastPlayed || '';
    document.getElementById('editCompletedAt').value = (game?.status === 'Completed' ? (game?.completedAt || '') : '');
    syncEditCompletedAtUI(false);
    document.getElementById('editCover').value = game?.cover || '';
    document.getElementById('editIs100').checked = Boolean(game?.is100Percent);
    document.getElementById('editIsEndless').checked = Boolean(game?.isEndless);
    document.getElementById('editNotes').value = game?.notes || '';
    document.getElementById('apiSearchStatus').textContent = '';
    document.getElementById('apiSearchResults').style.display = 'none';
    document.getElementById('apiSearchResults').innerHTML = '';

    GT.editGenres = game ? [...(game.genres || [])] : [];
    renderEditGenreChips();
    const cList = document.getElementById('editCopiesList');
    cList.innerHTML = '';
    if (game?.copies?.length) game.copies.forEach((c) => addCopyRow(c.platform, c.price, c.purchaseDate || ''));
    else addCopyRow('Steam', 0, '');

    openModal('editModal');
    setTimeout(() => document.getElementById('editTitle').focus(), 40);
  }
  GT.openEditModal = openEditModal;

  let savingGameModal = false;
  async function saveGameFromModal() {
    if (savingGameModal) return;
    if (GT.guardDemoWrite()) return;
    const title = document.getElementById('editTitle').value.trim();
    if (!title) { showToast(GT.isDe() ? 'Bitte einen Titel eingeben.' : 'Please enter a title.'); return; }
    const rStr = document.getElementById('editRating').value.trim();
    let rating = null;
    if (rStr !== '') {
      const n = Number(rStr);
      if (!Number.isFinite(n) || n < 1 || n > 10) {
        showToast(GT.isDe() ? 'Bewertung muss zwischen 1 und 10 liegen.' : 'Rating must be between 1 and 10.');
        return;
      }
      rating = Math.round(n);
    }
    const copies = [...document.querySelectorAll('#editCopiesList .copy-row')].map((row) => {
      const pd = (row.querySelector('.copy-date')?.value || '').trim();
      const obj = {
        platform: row.querySelector('.copy-launcher').value,
        price: Math.max(0, parseNum(row.querySelector('.copy-price').value))
      };
      if (pd) obj.purchaseDate = pd;
      return obj;
    });
    const relInp = document.getElementById('editReleaseDate');
    const relDate = relInp.value.trim();
    const relYear = relDate ? parseInt(relDate.slice(0, 4), 10) : (relInp.dataset.fallbackYear ? parseInt(relInp.dataset.fallbackYear, 10) : null);
    const estStr = document.getElementById('editEstimatedHours').value.trim();

    const payload = {
      id: document.getElementById('editGameId').value || undefined,
      title,
      status: document.getElementById('editStatus').value,
      releaseDate: relDate,
      releaseYear: relYear,
      hours: parseNum(document.getElementById('editHours').value),
      estimatedHours: estStr ? parseNum(estStr) : null,
      ...(GT.pendingHltbData ? { hltbData: GT.pendingHltbData, estimatedManual: false } : {}),
      rating,
      lastPlayed: document.getElementById('editLastPlayed').value || '',
      completedAt: document.getElementById('editStatus').value === 'Completed' ? (document.getElementById('editCompletedAt').value || '') : '',
      cover: document.getElementById('editCover').value.trim(),
      is100Percent: document.getElementById('editIs100').checked,
      isEndless: document.getElementById('editIsEndless').checked,
      genres: [...GT.editGenres],
      copies: copies.length ? copies : [{ platform: 'Unknown', price: 0 }],
      notes: document.getElementById('editNotes').value,
      updatedAt: Date.now()
    };

    const saveBtn = document.getElementById('btnSaveGame');
    savingGameModal = true;
    if (saveBtn) saveBtn.disabled = true;
    try {
      let res;
      const origHoursStr = document.getElementById('editHours')?.dataset?.origHours ?? '';
      const curHoursStr = document.getElementById('editHours')?.value ?? '';
      const hoursUnchanged = Boolean(payload.id && origHoursStr !== '' && Math.abs(parseNum(curHoursStr) - parseNum(origHoursStr)) < 0.005);
      if (hoursUnchanged && window.pywebview?.api?.patch_game) {
        const patchPayload = { ...payload };
        delete patchPayload.id;
        delete patchPayload.hours;
        res = await window.pywebview.api.patch_game(payload.id, patchPayload);
      } else {
        res = await window.pywebview.api.upsert_game(payload);
      }
      if (res?.ok) {
        if (dpNotesDirtyGameId === res.game.id) {
          dpNotesDirty = false;
          dpNotesDirtyGameId = null;
        }
        GT.selectedGameId = res.game.id;
        closeModal('editModal');
        await reloadState();
        showToast(t('toast_saved'));
      } else {
        showToast(res?.error || 'Save failed');
      }
    } finally {
      savingGameModal = false;
      if (saveBtn) saveBtn.disabled = false;
    }
  }

  document.getElementById('editEstimatedHours').addEventListener('input', () => { GT.pendingHltbData = null; });
  document.getElementById('btnFetchHltbSingle').onclick = async () => {
    if (GT.guardDemoWrite()) return;
    const title = document.getElementById('editTitle').value.trim();
    if (!title) { showToast(GT.isDe() ? 'Bitte zuerst einen Titel eingeben.' : 'Please enter a title first.'); return; }
    const btn = document.getElementById('btnFetchHltbSingle');
    btn.disabled = true;
    try {
      const res = await window.pywebview.api.fetch_hltb_single(title);
      if (res?.ok && res.hours) {
        document.getElementById('editEstimatedHours').value = res.hours;
        GT.pendingHltbData = res.hltbData || null;
        showToast(t('toast_hltb_found', { h: res.hours, src: res.source }));
      } else {
        showToast(t('toast_hltb_none'));
      }
    } finally {
      btn.disabled = false;
    }
  };

  async function fetchWithTimeout(url, timeoutMs = 9000) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tid = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      return await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
    } catch (err) {
      if (err && err.name === 'AbortError') throw new Error('TIMEOUT');
      throw err;
    } finally {
      if (tid) clearTimeout(tid);
    }
  }

  async function searchRAWG(query) {
    if (!GT.state.rawgKey) throw new Error('NO_RAWG_KEY');
    const res = await fetchWithTimeout(`https://api.rawg.io/api/games?key=${encodeURIComponent(GT.state.rawgKey)}&search=${encodeURIComponent(query)}&page_size=8`);
    if (!res.ok) throw new Error(`RAWG HTTP ${res.status}`);
    const data = await res.json();
    return (data.results || []).map((item) => ({
      source: 'RAWG',
      title: item.name || '',
      cover: item.background_image || '',
      genres: (item.genres || []).map((g) => g.name).filter(Boolean),
      releaseDate: (item.released || '').slice(0, 10),
      releaseYear: item.released ? parseInt(item.released.slice(0, 4), 10) : null,
      playtime: Number(item.playtime) > 0 ? Number(item.playtime) : null
    }));
  }

  async function searchCheapShark(query) {
    const res = await fetchWithTimeout(`https://www.cheapshark.com/api/1.0/games?title=${encodeURIComponent(query)}&limit=10`);
    if (!res.ok) throw new Error(`CheapShark HTTP ${res.status}`);
    const data = await res.json();
    return (Array.isArray(data) ? data : []).map((item) => ({
      source: 'Steam / CheapShark',
      title: item.external || '',
      cover: item.steamAppID
        ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${item.steamAppID}/header.jpg`
        : (item.thumb || ''),
      genres: [], releaseDate: '', releaseYear: null, playtime: null
    }));
  }

  async function searchWikidata(query, gamesOnly = false) {
    const sRes = await fetchWithTimeout(`https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(query)}&language=en&format=json&limit=8&origin=*`);
    if (!sRes.ok) throw new Error(`Wikidata HTTP ${sRes.status}`);
    const hits = (await sRes.json()).search || [];
    if (!hits.length) return [];
    const eRes = await fetchWithTimeout(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${hits.map((h) => h.id).join('|')}&props=labels|descriptions|claims&languages=en&format=json&origin=*`);
    if (!eRes.ok) throw new Error(`Wikidata HTTP ${eRes.status}`);
    const entities = (await eRes.json()).entities || {};
    const genreQids = new Set();
    const parsed = hits.map((h) => {
      const ent = entities[h.id]; if (!ent) return null;
      const desc = (ent.descriptions?.en?.value || '').toLowerCase();
      const claims = ent.claims || {};
      const isGame = (claims.P31 || []).some((c) => c.mainsnak?.datavalue?.value?.id === 'Q7889') || desc.includes('video game');
      const gIds = (claims.P136 || []).map((c) => c.mainsnak?.datavalue?.value?.id).filter(Boolean);
      gIds.forEach((id) => genreQids.add(id));
      let releaseDate = '', releaseYear = null;
      (claims.P577 || []).forEach((c) => {
        const m = (c.mainsnak?.datavalue?.value?.time || '').match(/\+(\d{4})-(\d{2})-(\d{2})/);
        if (m && !releaseDate && Number(m[1]) >= 1970) {
          releaseYear = Number(m[1]);
          if (Number(m[2]) >= 1 && Number(m[3]) >= 1) releaseDate = `${m[1]}-${m[2]}-${m[3]}`;
        }
      });
      const imgFile = claims.P18?.[0]?.mainsnak?.datavalue?.value;
      return {
        source: 'Wikidata', title: ent.labels?.en?.value || '', desc: ent.descriptions?.en?.value || '',
        isGame, cover: imgFile ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(imgFile)}?width=600` : '',
        genreIds: gIds, releaseDate, releaseYear, playtime: null
      };
    }).filter(Boolean);
    const filtered = gamesOnly ? parsed.filter((x) => x.isGame) : (parsed.some((x) => x.isGame) ? parsed.filter((x) => x.isGame) : parsed);
    if (!filtered.length) return [];
    const genreLabels = {};
    if (genreQids.size) {
      const gRes = await fetchWithTimeout(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${[...genreQids].slice(0, 35).join('|')}&props=labels&languages=en&format=json&origin=*`);
      if (gRes.ok) {
        for (const [gid, gent] of Object.entries((await gRes.json()).entities || {})) {
          if (gent.labels?.en?.value) genreLabels[gid] = gent.labels.en.value;
        }
      }
    }
    return filtered.map((x) => ({
      source: 'Wikidata', title: x.title, desc: x.desc, cover: x.cover,
      genres: x.genreIds.map((id) => genreLabels[id]).filter(Boolean),
      releaseDate: x.releaseDate, releaseYear: x.releaseYear, playtime: null
    }));
  }
  GT.searchRAWG = searchRAWG;
  GT.searchCheapShark = searchCheapShark;
  GT.searchWikidata = searchWikidata;

  let editorSearchSeq = 0;
  async function runEditorSearch() {
    const q = document.getElementById('editTitle').value.trim();
    const src = document.getElementById('searchSourceSelect').value;
    const stEl = document.getElementById('apiSearchStatus');
    const resEl = document.getElementById('apiSearchResults');
    if (!q) return;
    const seq = ++editorSearchSeq;
    stEl.textContent = GT.isDe() ? 'Suche läuft...' : 'Searching...';
    resEl.style.display = 'none';
    try {
      const results = src === 'rawg' ? await searchRAWG(q) : (src === 'cheapshark' ? await searchCheapShark(q) : await searchWikidata(q));
      if (seq !== editorSearchSeq) return;
      GT.lastSearchResults = results;
      if (!results.length) { stEl.textContent = GT.isDe() ? 'Keine Treffer gefunden.' : 'No results found.'; return; }
      stEl.textContent = `${results.length} (${results[0].source})`;
      resEl.style.display = 'flex';
      resEl.innerHTML = results.map((r, i) => `
        <div class="search-item" data-pick-result="${i}">
          ${r.cover ? `<img src="${esc(r.cover)}" alt="" onerror="this.style.display='none'" />` : `<div style="width:48px;height:34px;border-radius:4px;background:var(--panel-2);display:flex;align-items:center;justify-content:center;">🎮</div>`}
          <div style="flex:1;min-width:0;">
            <div style="font-weight:700;font-size:.85rem;">${esc(r.title)} ${r.releaseDate || r.releaseYear ? `<span class="muted">(${esc(r.releaseDate || r.releaseYear)})</span>` : ''}</div>
            <div class="small-text muted">${esc(r.genres.length ? r.genres.join(', ') : (r.desc || r.source))}</div>
          </div>
        </div>`).join('');
    } catch (err) {
      if (seq !== editorSearchSeq) return;
      stEl.textContent = err.message === 'TIMEOUT'
        ? (GT.isDe() ? 'Zeitüberschreitung (Server nicht erreichbar / offline).' : 'Request timed out (server unreachable / offline).')
        : err.message === 'NO_RAWG_KEY'
        ? (GT.isDe() ? 'Kein RAWG API-Key hinterlegt. Wechsle auf Steam/CheapShark oder Wikidata.' : 'No RAWG API key set. Switch to Steam/CheapShark or Wikidata, or add your key in Settings.')
        : `Error: ${err.message}`;
    }
  }

  /* ---------- GOTY Hall of Fame View ---------- */
  function ensureGotyYear(yr) {
    const y = String(yr);
    if (!Array.isArray(GT.state.goty[y])) GT.state.goty[y] = [null, null, null, null, null];
    while (GT.state.goty[y].length < 5) GT.state.goty[y].push(null);
  }
  async function saveGoty() { if (GT.guardDemoWrite()) { renderGotyView(); return; } await window.pywebview.api.update_app_prefs({ goty: GT.state.goty }); await reloadState(); }
  async function setGotySlot(year, rankIdx, gameId) {
    if (GT.guardDemoWrite()) return false;
    ensureGotyYear(year);
    const arr = GT.state.goty[year];
    const existingId = arr[rankIdx];
    const prevIdx = arr.indexOf(gameId);
    if (existingId === gameId) {
      showToast(GT.isDe() ? `Bereits auf Platz #${rankIdx + 1} (${year})` : `Already ranked #${rankIdx + 1} (${year})`);
      return true;
    }

    const de = GT.isDe();
    const otherYears = getGameGotyEntries(gameId).filter((e) => String(e.year) !== String(year));
    const otherYearHint = otherYears.length
      ? (de ? `\n\nHinweis: Dieses Spiel hat bereits GOTY in ${otherYears.map((e) => `${e.year} #${e.rank}`).join(', ')} (bleibt erhalten).`
            : `\n\nNote: This game also holds GOTY in ${otherYears.map((e) => `${e.year} #${e.rank}`).join(', ')} (will be kept).`)
      : '';

    if (existingId && existingId !== gameId) {
      const ex = (GT.state.games || []).find((g) => g.id === existingId);
      const exTitle = ex ? ex.title : existingId;
      if (prevIdx >= 0) {
        const choice = await GT.choice(
          de
            ? `Platz #${rankIdx + 1} (${year}) ist aktuell von „${exTitle}“ belegt.\nDieses Spiel steht aktuell auf Platz #${prevIdx + 1}.\n\nMöchtest du beide Plätze tauschen oder „${exTitle}“ überschreiben?${otherYearHint}`
            : `Rank #${rankIdx + 1} (${year}) is currently held by "${exTitle}".\nThis game is currently at #${prevIdx + 1}.\n\nSwap both ranks or replace "${exTitle}"?${otherYearHint}`,
          de ? 'GOTY-Platz belegt' : 'GOTY Slot Occupied',
          de ? '⇄ Plätze tauschen' : '⇄ Swap Ranks',
          de ? 'Überschreiben' : 'Replace'
        );
        if (choice === 'cancel' || !choice) return false;
        if (choice === 'ok') {
          arr[prevIdx] = existingId;
          arr[rankIdx] = gameId;
        } else {
          arr[prevIdx] = null;
          arr[rankIdx] = gameId;
        }
      } else {
        const droppedId = arr[4];
        const droppedGame = droppedId ? (GT.state.games || []).find((g) => g.id === droppedId) : null;
        const dropNote = droppedGame
          ? (de ? `\n(Bei „Verschieben“ fällt Platz #5 „${droppedGame.title}“ heraus.)` : `\n("Shift down" will push #5 "${droppedGame.title}" off the list.)`)
          : '';
        const choice = await GT.choice(
          de
            ? `Platz #${rankIdx + 1} (${year}) ist aktuell von „${exTitle}“ belegt.\n\nMöchtest du das Spiel hier einschieben (alle Plätze darunter rücken eins nach unten) oder „${exTitle}“ überschreiben?${dropNote}${otherYearHint}`
            : `Rank #${rankIdx + 1} (${year}) is currently held by "${exTitle}".\n\nInsert here & shift lower ranks down, or replace "${exTitle}"?${dropNote}${otherYearHint}`,
          de ? 'GOTY-Platz belegt' : 'GOTY Slot Occupied',
          de ? '⬇ Einschieben' : '⬇ Shift Down',
          de ? 'Überschreiben' : 'Replace'
        );
        if (choice === 'cancel' || !choice) return false;
        if (choice === 'ok') {
          for (let i = 4; i > rankIdx; i--) arr[i] = arr[i - 1];
          arr[rankIdx] = gameId;
        } else {
          arr[rankIdx] = gameId;
        }
      }
    } else {
      if (prevIdx >= 0 && prevIdx !== rankIdx) arr[prevIdx] = null;
      arr[rankIdx] = gameId;
    }

    await saveGoty();
    showToast(`🏆 ${year} #${rankIdx + 1}`);
    return true;
  }

  function renderGotyView() {
    const inp = document.getElementById('gotyAddYearInput');
    if (inp && !inp.value) inp.value = new Date().getFullYear();
    const years = Object.keys(GT.state.goty || {}).sort((a, b) => Number(b) - Number(a));
    const el = document.getElementById('gotyTimelineList');
    if (!years.length) {
      el.innerHTML = `<div class="panel muted" style="grid-column:1/-1;text-align:center;padding:28px;">${esc(GT.isDe() ? 'Füge oben rechts dein erstes Jahr hinzu (z. B. 2026).' : 'Add your first year in the top right (e.g. 2026) to start your GOTY Hall of Fame.')}</div>`;
      return;
    }
    const gamesById = new Map((GT.state.games || []).map((x) => [x.id, x]));
    el.innerHTML = years.map((yr) => {
      ensureGotyYear(yr);
      const slots = GT.state.goty[yr].slice(0, 5).map((gid, idx) => {
        const g = gid ? gamesById.get(gid) || null : null;
        return `
          <div class="goty-slot ${idx === 0 ? 'rank-1' : ''}" data-goty-slot-y="${esc(yr)}" data-goty-slot-i="${idx}" ${g ? 'data-goty-has-game="1"' : ''}>
            ${g ? `<span class="goty-drag-handle" title="${esc(GT.isDe() ? 'Ziehen zum Verschieben' : 'Drag to reorder')}">⋮⋮</span>` : ''}
            <span class="goty-rank-badge">${idx === 0 ? '👑 #1' : '#' + (idx + 1)}</span>
            ${g ? `
              ${gameCoverSrc(g) ? `<img src="${esc(gameCoverSrc(g))}" style="width:32px;height:42px;object-fit:cover;border-radius:4px;flex-shrink:0;" alt="" decoding="async" />` : ''}
              <div style="flex:1;min-width:0;cursor:pointer;" data-jump-game="${esc(g.id)}">
                <div style="font-weight:700;font-size:.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(g.title)}</div>
                <div class="small-text muted">${esc(GT.fmtHours(g.hours))} · ${g.rating ? g.rating + '/10' : t('lbl_unrated')}</div>
              </div>
              <button class="small ghost" data-goty-pick-y="${esc(yr)}" data-goty-pick-i="${idx}" type="button">✎</button>
              <button class="small danger" data-goty-clr-y="${esc(yr)}" data-goty-clr-i="${idx}" type="button">✕</button>
            ` : `
              <span class="muted small-text" style="flex:1;">—</span>
              <button class="small" data-goty-pick-y="${esc(yr)}" data-goty-pick-i="${idx}" type="button">+ ${esc(t('btn_set'))}</button>
            `}
          </div>`;
      }).join('');
      return `
        <div class="goty-year-block">
          <div class="goty-year-head">
            <h3>🏆 ${esc(yr)}</h3>
            <button class="small ghost" data-goty-del-y="${esc(yr)}" type="button">🗑️</button>
          </div>
          ${slots}
        </div>`;
    }).join('');
  }
  GT.renderGotyView = renderGotyView;

  function renderGotyPickerList(q) {
    const s = q.trim().toLowerCase();
    const matches = (GT.state.games || [])
      .filter((g) => !s || String(g.title || '').toLowerCase().includes(s))
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.hours || 0) - (a.hours || 0))
      .slice(0, 60);
    document.getElementById('gotyPickList').innerHTML = matches.map((g) => `
      <div class="rank-row clickable-row" data-goty-choose="${esc(g.id)}">
        <span class="rank-title">${esc(g.title)}</span>
        <span class="rank-sub">${g.rating ? g.rating + '/10' : '—'} · ${Number(g.hours || 0).toFixed(0)} h</span>
      </div>`).join('') || `<div class="muted small-text">${esc(GT.isDe() ? 'Keine Treffer.' : 'No results.')}</div>`;
  }

  /* ---------- Ctrl+K Global Command & Quick Search Palette ---------- */
  let cmdItems = [];
  let cmdActiveIdx = 0;

  async function confirmDiscardOrSaveDirtyNotes(targetGameId) {
    if (GT.demoMode) { dpNotesDirty = false; dpNotesDirtyGameId = null; return true; }
    if (!dpNotesDirty || !dpNotesDirtyGameId || dpNotesDirtyGameId === targetGameId) return true;
    const prevGame = (GT.state.games || []).find((x) => x.id === dpNotesDirtyGameId);
    const notesEl = document.getElementById('dpNotesArea');
    if (!prevGame || !notesEl) { dpNotesDirty = false; return true; }
    const de = GT.isDe();
    const saveNow = await GT.confirm(
      de ? `Ungespeicherte Notizen für „${prevGame.title}“ jetzt speichern?` : `Save unsaved notes for "${prevGame.title}" before switching?`,
      de ? 'Ungespeicherte Notizen' : 'Unsaved Notes'
    );
    const val = notesEl.value;
    dpNotesDirty = false;
    if (saveNow) {
      await window.pywebview.api.patch_game(prevGame.id, { notes: val, updatedAt: Date.now() });
      const freshState = await window.pywebview.api.get_state();
      if (freshState && typeof freshState === 'object') GT.state = freshState;
      showToast(t('toast_note_saved'));
    }
    return true;
  }

  async function jumpToGameInLibrary(gameId) {
    if (!gameId) return;
    await confirmDiscardOrSaveDirtyNotes(gameId);
    GT.selectedGameId = gameId;
    const isVisible = () => getFilteredGames().some((g) => g.id === gameId);
    let resetFilters = false;
    if (!isVisible()) {
      resetFilters = true;
      GT.statusFilter = 'all';
      GT.activeTagFilter = '';
      document.querySelectorAll('#libStatusPills [data-status-filter]').forEach((b) => b.classList.toggle('active-chip', b.getAttribute('data-status-filter') === 'all'));
      const srch = document.getElementById('libSearch'); if (srch) srch.value = '';
      ['libFilterLauncher', 'libFilterGenre', 'libFilterPrice'].forEach((id) => {
        const s = document.getElementById(id); if (s) { s.value = 'all'; syncCombo(s); }
      });
      ['libOnly100', 'libOnlyEndless', 'libOnlyGoty', 'libOnlyUnrated', 'libOnlyMissing'].forEach((id) => {
        const c = document.getElementById(id); if (c) c.checked = false;
      });
    }
    if (GT.activeView !== 'library') await switchView('library');
    else renderLibrary();
    if (resetFilters) showToast(GT.isDe() ? 'Filter zurückgesetzt, um das Spiel anzuzeigen' : 'Cleared filters to show selected game');
    const targetIdx = _libRenderedItems.findIndex((g) => g.id === gameId);
    if (targetIdx >= _libRenderedCount) appendLibraryChunk(targetIdx + 1);
    requestAnimationFrame(() => {
      const card = document.querySelector(`#libraryList [data-game-card="${CSS.escape(gameId)}"]`);
      if (card) card.scrollIntoView({ block: 'center', behavior: GT.state.desktopSettings?.reduceAnimations ? 'auto' : 'smooth' });
    });
  }
  GT.jumpToGameInLibrary = jumpToGameInLibrary;

  function setCmdActiveIdx(idx) {
    if (!cmdItems.length) return;
    cmdActiveIdx = Math.max(0, Math.min(cmdItems.length - 1, idx));
    const rows = document.querySelectorAll('#cmdPaletteList .cmd-row');
    rows.forEach((r, i) => {
      const on = i === cmdActiveIdx;
      r.classList.toggle('active', on);
      if (on) r.scrollIntoView({ block: 'nearest' });
    });
  }

  function openCmdPalette() {
    openModal('cmdPaletteBackdrop');
    const inp = document.getElementById('cmdPaletteInput');
    inp.value = '';
    cmdActiveIdx = 0;
    renderCmdPalette('');
    setTimeout(() => inp.focus(), 30);
  }
  GT.openCmdPalette = openCmdPalette;

  function renderCmdPalette(q) {
    const s = q.trim().toLowerCase();
    const actions = [
      { ico: '➕', title: t('edit_add_title'), sub: 'Action', run: () => openEditModal(null) },
      { ico: '🎰', title: t('nav_casino'), sub: 'View', run: () => switchView('casino') },
      { ico: '📋', title: t('nav_backlog'), sub: 'View', run: () => switchView('backlog') },
      { ico: '💾', title: t('dd_backup_now'), sub: t('menu_file'), run: () => GT.runAction('manual-backup') },
      { ico: '⬇️', title: t('dd_export_web'), sub: 'Export', run: () => GT.runAction('export-web-json') },
      { ico: '📱', title: t('dd_lan_sync'), sub: 'Sync', run: () => GT.runAction('open-lan-sync') },
      { ico: '🔍', title: t('dd_scanner'), sub: t('menu_tracking'), run: () => GT.runAction('open-scanner') },
      { ico: '📖', title: t('dd_readme'), sub: t('menu_help'), run: () => GT.runAction('open-help:readme') },
      { ico: '🌐', title: t('dd_export_html'), sub: 'Export', run: () => GT.runAction('export-html') },
      { ico: '📄', title: t('dd_export_csv'), sub: 'Export', run: () => GT.runAction('export-csv') },
      { ico: '🩺', title: t('dd_opt_health'), sub: t('menu_options'), run: () => GT.runAction('open-settings-tab:maintenance') },
      ...['rado','midnight','oled','cyberpunk','retro','ember'].map((th) => ({
        ico: '🎨', title: `Theme: ${th}`, sub: 'Theme',
        run: async () => { GT.state.theme = th; applyVisualSettings(); if (!GT.demoMode) { await window.pywebview.api.update_app_prefs({ theme: th }); await reloadState(); } }
      }))
    ];
    const gameHits = (GT.state.games || [])
      .filter((g) => !s || String(g.title || '').toLowerCase().includes(s) || (g.genres || []).some((gn) => String(gn || '').toLowerCase().includes(s)))
      .slice(0, 10)
      .map((g) => ({
        ico: '🎮', title: g.title, sub: `${statusLabel(g.status)} · ${GT.fmtHours(g.hours)}`,
        run: () => jumpToGameInLibrary(g.id)
      }));
    const actionHits = actions.filter((a) => !s || a.title.toLowerCase().includes(s) || a.sub.toLowerCase().includes(s));
    cmdItems = [...gameHits, ...actionHits].slice(0, 14);
    cmdActiveIdx = 0;
    document.getElementById('cmdPaletteList').innerHTML = cmdItems.map((it, idx) => `
      <div class="cmd-row ${idx === 0 ? 'active' : ''}" data-cmd-idx="${idx}">
        <span>${it.ico}</span><span style="flex:1;font-weight:600;">${esc(it.title)}</span><span class="small-text muted">${esc(it.sub)}</span>
      </div>`).join('') || `<div class="muted small-text" style="padding:10px;">${esc(GT.isDe() ? 'Keine Treffer' : 'No matches')}</div>`;
  }

  function renderAll() {
    updateSidebarCounters();
    if (GT.activeView === 'library') renderLibrary();
    else if (GT.activeView === 'backlog') renderBacklog();
    else if (GT.activeView === 'casino' && GT.renderCasinoView) GT.renderCasinoView();
    else if (GT.activeView === 'stats' && GT.renderStats) GT.renderStats();
    else if (GT.activeView === 'analytics' && GT.renderAnalyticsView) GT.renderAnalyticsView();
    else if (GT.activeView === 'gallery' && GT.renderGalleryView) GT.renderGalleryView();
    else if (GT.activeView === 'goty') renderGotyView();
    else if (GT.activeView === 'settings' && GT.renderSettingsView) GT.renderSettingsView();
    syncAllCombos();
  }
  GT.renderAll = renderAll;

  function closeAllMenus() {}
  GT.closeAllMenus = closeAllMenus;

  /* ---------- Global Click, ContextMenu & Keyboard Listeners ---------- */
  document.addEventListener('click', (e) => {
    const tEl = e.target;
    if (!tEl?.closest) return;
    if (!tEl.closest('#ctxMenu')) hideContextMenu();
    if (activeCombo && !tEl.closest('.gt-combo') && !tEl.closest('.gt-combo-panel')) {
      closeActiveCombo();
    }

    // Top header uses direct centered buttons

    const actEl = tEl.closest('[data-action]');
    if (actEl) {
      e.preventDefault();
      closeAllMenus();
      if (GT.runAction) GT.runAction(actEl.getAttribute('data-action'));
      return;
    }

    const navBtn = tEl.closest('#sidebar .nav-btn');
    if (navBtn) { switchView(navBtn.getAttribute('data-view')); return; }

    const cBtn = tEl.closest('[data-close]');
    if (cBtn) { closeModal(cBtn.getAttribute('data-close')); return; }
    if (tEl.classList.contains('modal-backdrop') && !['nativeDialogBackdrop', 'editModal', 'sessionEditModal'].includes(tEl.id)) {
      closeModal(tEl.id);
      return;
    }

    if (tEl.closest('#btnLibLoadMore')) { appendLibraryChunk(); return; }
    if (tEl.closest('#btnBlLoadMore')) { appendBacklogChunk(); return; }

    const tagEl = tEl.closest('[data-tag-filter]');
    if (tagEl) {
      const tg = tagEl.getAttribute('data-tag-filter');
      GT.activeTagFilter = GT.activeTagFilter === tg ? '' : tg;
      if (GT.activeView !== 'library') switchView('library');
      else renderLibrary();
      return;
    }

    const jumpEl = tEl.closest('[data-jump-game]');
    if (jumpEl) {
      closeModal('rankingModal');
      closeModal('statDetailModal');
      jumpToGameInLibrary(jumpEl.getAttribute('data-jump-game'));
      return;
    }

    const mChk = tEl.closest('.multi-chk');
    if (mChk) {
      const gid = mChk.getAttribute('data-multi-id');
      if (mChk.checked) GT.selectedIds.add(gid);
      else GT.selectedIds.delete(gid);
      updateBatchBarUI();
      return;
    }

    const card = tEl.closest('[data-game-card]');
    if (card) {
      const gid = card.getAttribute('data-game-card');
      if (GT.multiSelectMode && GT.activeView === 'library') {
        const chk = card.querySelector('.multi-chk');
        if (GT.selectedIds.has(gid)) { GT.selectedIds.delete(gid); if (chk) chk.checked = false; }
        else { GT.selectedIds.add(gid); if (chk) chk.checked = true; }
        updateBatchBarUI();
        return;
      }
      if (GT.activeView !== 'library') {
        jumpToGameInLibrary(gid);
      } else {
        confirmDiscardOrSaveDirtyNotes(gid).then(() => {
          GT.selectedGameId = gid;
          document.querySelectorAll('#libraryList .game-card').forEach((c) => c.classList.toggle('selected', c.getAttribute('data-game-card') === gid));
          renderDetailPanel();
        });
      }
      return;
    }

    const cmdRow = tEl.closest('[data-cmd-idx]');
    if (cmdRow) {
      const item = cmdItems[Number(cmdRow.getAttribute('data-cmd-idx'))];
      closeModal('cmdPaletteBackdrop');
      if (item) item.run();
      return;
    }
  });

  // Top menu bar removed in v6.2 (replaced by centered + Add Game & Settings)

  document.addEventListener('contextmenu', (e) => {
    const card = e.target.closest?.('[data-game-card]');
    if (!card) return;
    e.preventDefault();
    showGameContextMenu(e.clientX, e.clientY, card.getAttribute('data-game-card'));
  });

  // Esc order: 1) Active combobox -> 2) Context menu -> 3) Open menu dropdown -> 4) Topmost modal
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (closeActiveCombo()) return;
      hideContextMenu();
      
      const openModals = [...document.querySelectorAll('.modal-backdrop.open')].filter((m) => m.id !== 'nativeDialogBackdrop');
      if (openModals.length) { closeModal(openModals[openModals.length - 1].id); return; }
    }
    if (e.ctrlKey && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'k') { e.preventDefault(); openCmdPalette(); return; }
      else if (e.key === ',') { e.preventDefault(); switchView('settings', 'appearance'); return; }
      else if (e.shiftKey && k === 'e') { e.preventDefault(); GT.openExeModal && GT.openExeModal(); return; }
    }
    // v7.0 Keyboard Navigation in Library list (ArrowUp / ArrowDown / Enter)
    if (GT.activeView === 'library' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const anyModalOpen = document.querySelector('.modal-backdrop.open');
      const activeEl = document.activeElement;
      const tag = (activeEl?.tagName || '').toUpperCase();
      const inInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || Boolean(activeEl?.isContentEditable);
      const inInteractive = inInput || ['BUTTON', 'A', 'SUMMARY'].includes(tag) || activeEl?.getAttribute?.('role') === 'button';
      if (!anyModalOpen && !inInput) {
        const listEl = document.getElementById('libraryList');
        const totalItems = _libRenderedItems.length;
        const cards = [...document.querySelectorAll('#libraryList [data-game-card]')];
        if (totalItems > 0 && cards.length) {
          const isGrid = Boolean(listEl && listEl.classList.contains('grid-mode'));
          const isArrow = e.key === 'ArrowDown' || e.key === 'ArrowUp' || (isGrid && (e.key === 'ArrowLeft' || e.key === 'ArrowRight'));
          if (isArrow) {
            e.preventDefault();
            const curIdx = _libRenderedItems.findIndex((g) => g.id === GT.selectedGameId);
            let step = 1;
            if (isGrid && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
              const firstTop = cards[0].offsetTop;
              let cols = 1;
              while (cols < cards.length && Math.abs(cards[cols].offsetTop - firstTop) <= 4) cols++;
              step = Math.max(1, cols);
            }
            let nextIdx = curIdx;
            if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
              nextIdx = curIdx < 0 ? 0 : Math.min(totalItems - 1, curIdx + step);
            } else {
              nextIdx = curIdx < 0 ? totalItems - 1 : Math.max(0, curIdx - step);
            }
            const nextId = _libRenderedItems[nextIdx]?.id;
            if (nextId && nextId !== GT.selectedGameId) {
              confirmDiscardOrSaveDirtyNotes(nextId).then(() => {
                if (nextIdx >= _libRenderedCount) appendLibraryChunk(nextIdx + 1);
                GT.selectedGameId = nextId;
                document.querySelectorAll('#libraryList [data-game-card]').forEach((c) => c.classList.toggle('selected', c.getAttribute('data-game-card') === nextId));
                const liveCard = document.querySelector(`#libraryList [data-game-card="${CSS.escape(nextId)}"]`);
                if (liveCard) liveCard.scrollIntoView({ block: 'nearest' });
                renderDetailPanel();
              });
            }
          } else if (e.key === 'Enter' && !inInteractive && GT.selectedGameId) {
            const selGame = (GT.state.games || []).find((x) => x.id === GT.selectedGameId);
            if (selGame) { e.preventDefault(); openEditModal(selGame); }
          }
        }
      }
    }
  });

  // Library & Backlog controls
  document.getElementById('btnAddGameTop').onclick = () => openEditModal(null);
  document.getElementById('btnSettingsTop').onclick = () => {
    if (GT.activeView === 'settings') switchView('library');
    else switchView('settings', 'appearance');
  };
  document.getElementById('libSearch').oninput = debounce(() => renderLibrary({ skipDetail: true, skipDropdowns: true }), 120);
  ['libFilterLauncher','libFilterGenre','libFilterPrice','libOnly100','libOnlyEndless','libOnlyGoty','libOnlyUnrated','libOnlyMissing']
    .forEach((id) => document.getElementById(id).addEventListener('change', () => renderLibrary({ skipDetail: true, skipDropdowns: true })));
  document.getElementById('libSortSelect').addEventListener('change', async (e) => {
    renderLibrary({ skipDetail: true, skipDropdowns: true });
    GT.state.desktopSettings.librarySort = e.target.value;
    if (!GT.demoMode) await window.pywebview.api.save_desktop_settings({ librarySort: e.target.value });
  });

  document.getElementById('blSearch').oninput = debounce(() => renderBacklog(), 120);
  ['blFilterLauncher','blFilterGenre']
    .forEach((id) => document.getElementById(id).addEventListener('change', () => renderBacklog()));
  document.getElementById('blSortSelect').addEventListener('change', async (e) => {
    renderBacklog();
    GT.state.desktopSettings.backlogSort = e.target.value;
    if (!GT.demoMode) await window.pywebview.api.save_desktop_settings({ backlogSort: e.target.value });
  });
  document.getElementById('btnResetBlFilters').onclick = () => {
    document.getElementById('blSearch').value = '';
    document.getElementById('blFilterLauncher').value = 'all';
    document.getElementById('blFilterGenre').value = 'all';
    document.getElementById('blSortSelect').value = 'price:desc';
    GT.state.desktopSettings.backlogSort = 'price:desc';
    if (!GT.demoMode) window.pywebview?.api?.save_desktop_settings?.({ backlogSort: 'price:desc' });
    syncCombo(document.getElementById('blFilterLauncher'));
    syncCombo(document.getElementById('blFilterGenre'));
    renderBacklog();
  };

  document.getElementById('libStatusPills').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-status-filter]');
    if (!btn) return;
    GT.statusFilter = btn.getAttribute('data-status-filter');
    document.querySelectorAll('#libStatusPills button').forEach((b) => b.classList.toggle('active-chip', b === btn));
    renderLibrary({ skipDetail: true, skipDropdowns: true });
  });

  document.getElementById('btnResetLibFilters').onclick = () => {
    document.getElementById('libSearch').value = '';
    document.getElementById('libFilterLauncher').value = 'all';
    document.getElementById('libFilterGenre').value = 'all';
    document.getElementById('libFilterPrice').value = 'all';
    ['libOnly100','libOnlyEndless','libOnlyGoty','libOnlyUnrated','libOnlyMissing'].forEach((id) => { document.getElementById(id).checked = false; });
    GT.statusFilter = 'all';
    GT.activeTagFilter = '';
    document.querySelectorAll('#libStatusPills button').forEach((b) => b.classList.toggle('active-chip', b.getAttribute('data-status-filter') === 'all'));
    syncCombo(document.getElementById('libFilterLauncher'));
    syncCombo(document.getElementById('libFilterGenre'));
    renderLibrary({ skipDetail: true });
  };

  document.getElementById('btnViewModeToggle').onclick = async () => {
    const next = (GT.state.desktopSettings?.viewMode || 'list') === 'grid' ? 'list' : 'grid';
    GT.state.desktopSettings.viewMode = next;
    applyVisualSettings();
    renderLibrary();
    if (!GT.demoMode) await window.pywebview.api.save_desktop_settings({ viewMode: next });
  };
  document.getElementById('btnDetailPanelToggle').onclick = async () => {
    const next = GT.state.desktopSettings?.detailPanelOpen === false;
    GT.state.desktopSettings.detailPanelOpen = next;
    applyVisualSettings();
    if (!GT.demoMode) await window.pywebview.api.save_desktop_settings({ detailPanelOpen: next });
  };



  (() => {
    const splitter = document.getElementById('detailSplitter');
    if (!splitter) return;
    let dragging = false;
    let moved = false;
    let currentW = 370;
    splitter.addEventListener('pointerdown', (e) => {
      dragging = true;
      moved = false;
      currentW = Math.max(300, Math.min(620, Number(GT.state.desktopSettings?.detailPanelWidth) || 370));
      splitter.classList.add('dragging');
      document.body.classList.add('resizing-detail');
      splitter.setPointerCapture(e.pointerId);
    });
    splitter.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      moved = true;
      const wsRight = document.getElementById('workspace')?.getBoundingClientRect().right || window.innerWidth;
      currentW = Math.max(300, Math.min(620, Math.round(wsRight - e.clientX)));
      document.documentElement.style.setProperty('--detail-w', `${currentW}px`);
    });
    const finishDrag = async () => {
      if (!dragging) return;
      dragging = false;
      splitter.classList.remove('dragging');
      document.body.classList.remove('resizing-detail');
      if (moved) {
        GT.state.desktopSettings.detailPanelWidth = currentW;
        if (!GT.demoMode) await window.pywebview.api.save_desktop_settings({ detailPanelWidth: currentW });
      }
    };
    splitter.addEventListener('pointerup', finishDrag);
    splitter.addEventListener('pointercancel', finishDrag);
  })();
  document.getElementById('btnMultiSelectToggle').onclick = () => {
    GT.multiSelectMode = !GT.multiSelectMode;
    if (!GT.multiSelectMode) GT.selectedIds.clear();
    renderLibrary();
  };
  document.getElementById('btnBatchCancel').onclick = () => { GT.multiSelectMode = false; GT.selectedIds.clear(); renderLibrary(); };
  document.getElementById('btnBatchSelectAll').onclick = () => { getFilteredGames().forEach((g) => GT.selectedIds.add(g.id)); renderLibrary(); };
  document.getElementById('btnBatchApply').onclick = async () => {
    if (!GT.selectedIds.size) return;
    const updates = {};
    const st = document.getElementById('batchStatusSel').value;
    const gn = document.getElementById('batchAddGenreInp').value.trim();
    const ln = document.getElementById('batchLauncherSel').value;
    if (st) updates.status = st;
    if (gn) updates.addGenre = gn;
    if (ln) updates.setLauncher = ln;
    if (!Object.keys(updates).length) { showToast(GT.isDe() ? 'Bitte mindestens eine Änderung wählen.' : 'Please choose at least one change.'); return; }
    const vis = new Set(getFilteredGames().map((g) => g.id));
    const targetIds = [...GT.selectedIds].filter((id) => vis.has(id));
    if (!targetIds.length) return;
    if (GT.guardDemoWrite()) return;
    const res = await window.pywebview.api.batch_update_games(targetIds, updates);
    if (res?.ok) {
      document.getElementById('batchStatusSel').value = '';
      document.getElementById('batchAddGenreInp').value = '';
      document.getElementById('batchLauncherSel').value = '';
      await reloadState();
      showToast(GT.isDe() ? `${res.updatedCount} Spiele aktualisiert` : `Updated ${res.updatedCount} game(s)`);
    }
  };
  document.getElementById('btnBatchDelete').onclick = () => {
    const vis = new Set(getFilteredGames().map((g) => g.id));
    const ids = [...GT.selectedIds].filter((id) => vis.has(id));
    if (ids.length) deleteGameIdsWithUndo(ids);
  };

  // Edit Modal Events
  document.getElementById('btnAddCopyRow').onclick = () => addCopyRow('Steam', 0);
  document.getElementById('btnApiSearch').onclick = runEditorSearch;
  document.getElementById('editTitle').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runEditorSearch(); } });
  document.getElementById('apiSearchResults').addEventListener('click', (e) => {
    const it = e.target.closest('[data-pick-result]');
    if (!it) return;
    const r = GT.lastSearchResults[Number(it.getAttribute('data-pick-result'))];
    if (!r) return;
    if (r.title) document.getElementById('editTitle').value = r.title;
    if (r.cover) document.getElementById('editCover').value = r.cover;
    if (r.releaseDate) document.getElementById('editReleaseDate').value = r.releaseDate;
    else if (r.releaseYear) document.getElementById('editReleaseDate').dataset.fallbackYear = String(r.releaseYear);
    if (r.playtime && !document.getElementById('editEstimatedHours').value.trim()) {
      document.getElementById('editEstimatedHours').value = r.playtime;
    }
    (r.genres || []).forEach((gn) => { if (!GT.editGenres.includes(gn)) GT.editGenres.push(gn); });
    renderEditGenreChips();
    document.getElementById('apiSearchResults').style.display = 'none';
    showToast(`${r.source}: ${r.title}`);
  });
  document.getElementById('editGenreChips').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-genre-rm]');
    if (rm) { GT.editGenres.splice(Number(rm.getAttribute('data-genre-rm')), 1); renderEditGenreChips(); return; }
    const ch = e.target.closest('[data-genre-idx]');
    if (ch) { const [p] = GT.editGenres.splice(Number(ch.getAttribute('data-genre-idx')), 1); GT.editGenres.unshift(p); renderEditGenreChips(); }
  });
  document.getElementById('btnAddGenreChip').onclick = () => {
    const inp = document.getElementById('editNewGenreInput');
    const v = inp.value.trim();
    if (v && !GT.editGenres.includes(v)) { GT.editGenres.push(v); renderEditGenreChips(); }
    inp.value = '';
  };
  document.getElementById('editNewGenreInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('btnAddGenreChip').click(); } });
  document.getElementById('btnSaveGame').onclick = saveGameFromModal;

  // GOTY Events
  document.getElementById('btnGotyAddYear').onclick = async () => {
    if (GT.guardDemoWrite()) return;
    const yNum = parseInt(document.getElementById('gotyAddYearInput').value, 10);
    if (!Number.isFinite(yNum) || yNum < 1970 || yNum > 2100) {
      showToast(GT.isDe() ? 'Bitte ein gültiges Jahr (1970–2100) eingeben.' : 'Please enter a valid year (1970–2100).');
      return;
    }
    ensureGotyYear(String(yNum));
    await saveGoty();
  };
  document.getElementById('gotyTimelineList').addEventListener('click', async (e) => {
    const pBtn = e.target.closest('[data-goty-pick-y]');
    if (pBtn) {
      GT.gotyPickCtx = { year: pBtn.getAttribute('data-goty-pick-y'), rankIdx: Number(pBtn.getAttribute('data-goty-pick-i')) };
      document.getElementById('gotyPickTitle').textContent = `🏆 ${GT.gotyPickCtx.year} #${GT.gotyPickCtx.rankIdx + 1}`;
      document.getElementById('gotyPickSearch').value = '';
      renderGotyPickerList('');
      openModal('gotyPickModal');
      setTimeout(() => document.getElementById('gotyPickSearch').focus(), 40);
      return;
    }
    const cBtn = e.target.closest('[data-goty-clr-y]');
    if (cBtn) {
      if (GT.guardDemoWrite()) return;
      const yr = cBtn.getAttribute('data-goty-clr-y'), i = Number(cBtn.getAttribute('data-goty-clr-i'));
      if (GT.state.goty[yr]) { GT.state.goty[yr][i] = null; await saveGoty(); }
      return;
    }
    const dBtn = e.target.closest('[data-goty-del-y]');
    if (dBtn) {
      if (GT.guardDemoWrite()) return;
      const yr = dBtn.getAttribute('data-goty-del-y');
      const msg = GT.isDe() ? `Jahr ${yr} aus der GOTY Hall of Fame entfernen?` : `Remove year ${yr} from the GOTY Hall of Fame?`;
      if (await GT.confirm(msg, GT.isDe() ? 'GOTY-Jahr löschen' : 'Delete GOTY Year', true)) {
        delete GT.state.goty[yr];
        await saveGoty();
      }
    }
  });
  // GOTY Handle-Only Drag & Drop reordering (within a year or across years)
  let gotyDragSrc = null;
  const gotyTlEl = document.getElementById('gotyTimelineList');
  if (gotyTlEl) {
    const disarmGotyDrag = () => {
      gotyTlEl.querySelectorAll('.goty-slot[draggable="true"]').forEach((s) => s.removeAttribute('draggable'));
    };
    gotyTlEl.addEventListener('pointerdown', (e) => {
      const handle = e.target.closest('.goty-drag-handle');
      const slot = handle?.closest('.goty-slot[data-goty-has-game="1"]');
      if (slot) slot.setAttribute('draggable', 'true');
    });
    document.addEventListener('pointerup', disarmGotyDrag);
    gotyTlEl.addEventListener('dragstart', (e) => {
      const slot = e.target.closest('.goty-slot[draggable="true"]');
      if (!slot) { e.preventDefault(); return; }
      gotyDragSrc = {
        year: slot.getAttribute('data-goty-slot-y'),
        idx: Number(slot.getAttribute('data-goty-slot-i')),
      };
      slot.classList.add('dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', `${gotyDragSrc.year}:${gotyDragSrc.idx}`);
      }
    });
    gotyTlEl.addEventListener('dragover', (e) => {
      if (!gotyDragSrc) return;
      const slot = e.target.closest('.goty-slot[data-goty-slot-y]');
      if (!slot) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      gotyTlEl.querySelectorAll('.goty-slot.drag-over-slot').forEach((s) => { if (s !== slot) s.classList.remove('drag-over-slot'); });
      slot.classList.add('drag-over-slot');
    });
    gotyTlEl.addEventListener('dragleave', (e) => {
      const slot = e.target.closest('.goty-slot[data-goty-slot-y]');
      if (slot && !slot.contains(e.relatedTarget)) slot.classList.remove('drag-over-slot');
    });
    gotyTlEl.addEventListener('dragend', () => {
      gotyDragSrc = null;
      disarmGotyDrag();
      gotyTlEl.querySelectorAll('.goty-slot.dragging, .goty-slot.drag-over-slot').forEach((s) => s.classList.remove('dragging', 'drag-over-slot'));
    });
    gotyTlEl.addEventListener('drop', async (e) => {
      if (!gotyDragSrc) return;
      const targetSlot = e.target.closest('.goty-slot[data-goty-slot-y]');
      const src = gotyDragSrc;
      gotyDragSrc = null;
      gotyTlEl.querySelectorAll('.goty-slot.dragging, .goty-slot.drag-over-slot').forEach((s) => s.classList.remove('dragging', 'drag-over-slot'));
      if (!targetSlot) return;
      e.preventDefault();
      const dstYr = targetSlot.getAttribute('data-goty-slot-y');
      const dstIdx = Number(targetSlot.getAttribute('data-goty-slot-i'));
      if (src.year === dstYr && src.idx === dstIdx) return;
      if (GT.guardDemoWrite()) return;
      ensureGotyYear(src.year);
      ensureGotyYear(dstYr);
      const srcId = GT.state.goty[src.year][src.idx];
      if (!srcId) return;
      const dstId = GT.state.goty[dstYr][dstIdx];
      if (src.year === dstYr) {
        GT.state.goty[src.year][src.idx] = dstId || null;
        GT.state.goty[dstYr][dstIdx] = srcId;
      } else {
        GT.state.goty[dstYr] = GT.state.goty[dstYr].map((id, i) => (id === srcId && i !== dstIdx ? null : id));
        if (dstId) {
          GT.state.goty[src.year] = GT.state.goty[src.year].map((id, i) => (id === dstId && i !== src.idx ? null : id));
        }
        GT.state.goty[src.year][src.idx] = dstId || null;
        GT.state.goty[dstYr][dstIdx] = srcId;
      }
      await saveGoty();
      showToast(GT.isDe() ? `🏆 GOTY verschoben → ${dstYr} #${dstIdx + 1}` : `🏆 GOTY moved → ${dstYr} #${dstIdx + 1}`);
    });
  }

  document.getElementById('gotyPickSearch').oninput = debounce((e) => renderGotyPickerList(e.target.value), 90);
  document.getElementById('gotyPickList').addEventListener('click', async (e) => {
    const row = e.target.closest('[data-goty-choose]');
    if (!row) return;
    if (await setGotySlot(GT.gotyPickCtx.year, GT.gotyPickCtx.rankIdx, row.getAttribute('data-goty-choose'))) {
      closeModal('gotyPickModal');
    }
  });

  // Command Palette input
  document.getElementById('cmdPaletteInput').addEventListener('input', debounce((e) => renderCmdPalette(e.target.value), 90));
  document.getElementById('cmdPaletteInput').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && cmdItems.length) { e.preventDefault(); setCmdActiveIdx((cmdActiveIdx + 1) % cmdItems.length); }
    else if (e.key === 'ArrowUp' && cmdItems.length) { e.preventDefault(); setCmdActiveIdx((cmdActiveIdx - 1 + cmdItems.length) % cmdItems.length); }
    else if (e.key === 'Enter' && cmdItems.length) {
      e.preventDefault();
      const target = cmdItems[cmdActiveIdx] || cmdItems[0];
      closeModal('cmdPaletteBackdrop');
      if (target) target.run();
    }
  });
  document.getElementById('cmdPaletteList').addEventListener('mousemove', (e) => {
    const r = e.target.closest('[data-cmd-idx]');
    if (!r) return;
    const idx = Number(r.getAttribute('data-cmd-idx'));
    if (idx !== cmdActiveIdx) setCmdActiveIdx(idx);
  });

  /* ---------- Boot ---------- */
  window.addEventListener('DOMContentLoaded', async () => {
    initSearchableSelects();
    await reloadState({ skipRender: true });
    const startView = GT.state.desktopSettings?.defaultStartView || 'library';
    const validStart = ['library', 'backlog', 'casino', 'stats', 'analytics'].includes(startView) ? startView : 'library';
    await switchView(validStart, null, { force: true });
    if (GT.startPolling) GT.startPolling();
  });

  // v7.0 Grid Zoom Slider in Library Toolbar
  const gzSliderEl = document.getElementById('gridZoomSlider');
  if (gzSliderEl) {
    gzSliderEl.addEventListener('input', () => {
      const val = Number(gzSliderEl.value);
      const gz = val <= 1 ? 'compact' : (val >= 3 ? 'large' : 'medium');
      GT.state.desktopSettings.gridZoom = gz;
      const gzMap = { compact: '165px', medium: '210px', large: '275px' };
      document.documentElement.style.setProperty('--grid-card-min', gzMap[gz] || '210px');
    });
    gzSliderEl.addEventListener('change', async () => {
      const val = Number(gzSliderEl.value);
      const gz = val <= 1 ? 'compact' : (val >= 3 ? 'large' : 'medium');
      if (!GT.demoMode) await window.pywebview?.api?.save_desktop_settings?.({ gridZoom: gz });
    });
  }

  // v7.0 Local Cover File Picker
  const btnLocalCov = document.getElementById('btnPickLocalCover');
  if (btnLocalCov) {
    btnLocalCov.onclick = async () => {
      if (GT.guardDemoWrite()) return;
      const res = await window.pywebview?.api?.pick_local_cover_dialog?.('');
      if (res?.ok && res.coverRef) {
        document.getElementById('editCover').value = res.coverRef;
        showToast(t('toast_cover_local_ok'));
      } else if (res && !res.cancelled && res.error) {
        showToast(res.error);
      }
    };
  }

  // v7.0 Paste Image from Clipboard (Ctrl+V) inside Edit Modal for Cover
  document.addEventListener('paste', async (e) => {
    const editModal = document.getElementById('editModal');
    if (!editModal || !editModal.classList.contains('open')) return;
    const items = [...(e.clipboardData?.items || [])];
    const imgItem = items.find((it) => it.type && it.type.startsWith('image/'));
    if (!imgItem) return;
    const file = imgItem.getAsFile();
    if (!file) return;
    e.preventDefault();
    if (file.size > 15 * 1024 * 1024) {
      showToast(GT.isDe() ? 'Cover-Bild ist zu groß (max. 15 MB).' : 'Cover image exceeds 15 MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (GT.guardDemoWrite()) return;
      const res = await window.pywebview?.api?.save_pasted_cover_dataurl?.(String(reader.result || ''), '');
      if (res?.ok && res.coverRef) {
        document.getElementById('editCover').value = res.coverRef;
        showToast(t('toast_cover_paste_ok'));
      } else {
        showToast(res?.error || 'Could not paste cover');
      }
    };
    reader.readAsDataURL(file);
  });

  // v7.1 Global Drag & Drop Guard (prevents WebView2 from navigating away on missed drops)
  window.addEventListener('dragover', (e) => {
    if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files')) e.preventDefault();
  });
  window.addEventListener('drop', (e) => {
    if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files')) e.preventDefault();
  });

  // v7.0 Drag & Drop Screenshots into Detail Panel
  (() => {
    const dpEl = document.getElementById('detailPanel');
    if (!dpEl) return;
    let dragDepth = 0;
    const hasFiles = (ev) => ev.dataTransfer && [...(ev.dataTransfer.types || [])].includes('Files');
    dpEl.addEventListener('dragenter', (e) => {
      if (!GT.selectedGameId || !hasFiles(e)) return;
      e.preventDefault();
      dragDepth += 1;
      dpEl.classList.add('drag-over');
    });
    dpEl.addEventListener('dragover', (e) => {
      if (!GT.selectedGameId || !hasFiles(e)) return;
      e.preventDefault();
    });
    dpEl.addEventListener('dragleave', (e) => {
      if (!hasFiles(e)) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) dpEl.classList.remove('drag-over');
    });
    dpEl.addEventListener('drop', async (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth = 0;
      dpEl.classList.remove('drag-over');
      const gid = GT.selectedGameId;
      if (!gid) return;
      if (GT.guardDemoWrite()) return;
      const rawFiles = [...(e.dataTransfer?.files || [])].filter((f) => f.type && f.type.startsWith('image/'));
      const files = rawFiles.filter((f) => f.size <= 25 * 1024 * 1024);
      if (rawFiles.length > files.length) {
        showToast(GT.isDe() ? 'Einige Bilder wurden übersprungen (über 25 MB).' : 'Skipped image(s) larger than 25 MB.');
      }
      if (!files.length) return;
      const items = await Promise.all(files.slice(0, 20).map((f) => new Promise((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve({ name: f.name, dataUrl: String(r.result || '') });
        r.onerror = () => resolve(null);
        r.readAsDataURL(f);
      })));
      const valid = items.filter((x) => x && x.dataUrl);
      if (!valid.length) return;
      if (GT.guardDemoWrite()) return;
      const res = await window.pywebview?.api?.import_media_dataurls?.(gid, valid);
      if (res?.ok && res.added > 0) {
        showToast(t('toast_shots_dropped').replace('{n}', String(res.added)));
        await reloadState();
      } else {
        showToast(res?.error || 'Could not import dropped screenshots');
      }
    });
  })();


  // v7.3 Live Completed Date sync & clear button in Edit Modal
  document.getElementById('editStatus')?.addEventListener('change', () => syncEditCompletedAtUI(true));
  document.getElementById('btnClearEditCompletedAt')?.addEventListener('click', () => {
    const caEl = document.getElementById('editCompletedAt');
    if (caEl && !caEl.disabled) caEl.value = '';
  });


  /* ---------- v8.0 Frameless Custom Titlebar (Win11 Controls, Drag & 8-Edge Resize) ---------- */
  let winIsMaximized = false;
  function syncWindowControlLabels() {
    const de = GT.isDe();
    const minBtn = document.getElementById('btnWinMin');
    const maxBtn = document.getElementById('btnWinMax');
    const clsBtn = document.getElementById('btnWinClose');
    const maxIco = document.getElementById('winMaxIcon');
    const minToTray = Boolean(GT.state.desktopSettings?.minimizeToTrayOnClose);
    if (minBtn) minBtn.title = de ? 'Minimieren' : 'Minimize';
    if (maxBtn) maxBtn.title = winIsMaximized ? (de ? 'Wiederherstellen' : 'Restore') : (de ? 'Maximieren' : 'Maximize');
    if (clsBtn) clsBtn.title = minToTray ? (de ? 'In System-Tray minimieren' : 'Minimize to System Tray') : (de ? 'Schließen' : 'Close');
    if (maxIco) {
      maxIco.innerHTML = winIsMaximized
        ? '<path d="M3.2 3.2V1.6h6.2v6.2H7.8M1.6 3.2h6.2v6.2H1.6z" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/>'
        : '<rect x="1.5" y="1.5" width="8" height="8" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.15"/>';
    }
  }
  window.__gtOnWinStateChanged = function (isMax) {
    winIsMaximized = Boolean(isMax);
    document.documentElement.setAttribute('data-win-maximized', winIsMaximized ? '1' : '0');
    syncWindowControlLabels();
  };

  (() => {
    document.documentElement.setAttribute('data-win-maximized', '0');
    const minBtn = document.getElementById('btnWinMin');
    const maxBtn = document.getElementById('btnWinMax');
    const clsBtn = document.getElementById('btnWinClose');
    if (minBtn) minBtn.onclick = () => window.pywebview?.api?.window_minimize?.();
    if (maxBtn) maxBtn.onclick = async () => {
      const res = await window.pywebview?.api?.window_toggle_maximize?.();
      if (res && typeof res.maximized === 'boolean') window.__gtOnWinStateChanged(res.maximized);
    };
    if (clsBtn) clsBtn.onclick = () => window.pywebview?.api?.window_close?.();

    const headerEl = document.getElementById('topHeader');
    const interactiveSel = 'button, a, input, select, textarea, .brand-badge, #topLivePill, #topShotsPill, .win-controls';
    if (headerEl) {
      let draggingWin = false;
      let dragBusy = false;
      let dragPending = false;
      let dragPtrId = null;

      const pumpDrag = () => {
        if (!draggingWin || dragBusy || !dragPending) return;
        dragBusy = true;
        dragPending = false;
        Promise.resolve(window.pywebview?.api?.window_update_drag?.())
          .catch(() => {})
          .finally(() => {
            dragBusy = false;
            if (draggingWin && dragPending) requestAnimationFrame(pumpDrag);
          });
      };

      headerEl.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        if (e.target.closest(interactiveSel)) return;
        if (!window.pywebview?.api?.window_begin_drag) return;
        closeActiveCombo();
        draggingWin = true;
        dragPending = false;
        dragPtrId = e.pointerId;
        try { headerEl.setPointerCapture(e.pointerId); } catch (_) {}
        window.pywebview.api.window_begin_drag();
      });

      headerEl.addEventListener('pointermove', (e) => {
        if (!draggingWin || e.pointerId !== dragPtrId) return;
        dragPending = true;
        if (!dragBusy) requestAnimationFrame(pumpDrag);
      });

      const endWinDrag = (e) => {
        if (!draggingWin) return;
        if (e && dragPtrId !== null && e.pointerId !== dragPtrId) return;
        draggingWin = false;
        dragPending = false;
        if (dragPtrId !== null) {
          try { headerEl.releasePointerCapture(dragPtrId); } catch (_) {}
          dragPtrId = null;
        }
        window.pywebview?.api?.window_end_drag?.();
      };
      headerEl.addEventListener('pointerup', endWinDrag);
      headerEl.addEventListener('pointercancel', endWinDrag);

      headerEl.addEventListener('dblclick', async (e) => {
        if (e.target.closest(interactiveSel)) return;
        const res = await window.pywebview?.api?.window_toggle_maximize?.();
        if (res && typeof res.maximized === 'boolean') window.__gtOnWinStateChanged(res.maximized);
      });
    }

    const rzLayer = document.getElementById('winResizeLayer');
    if (rzLayer) {
      let resizingWin = false;
      let rzBusy = false;
      let rzPending = false;
      let rzPtrId = null;
      let rzTarget = null;

      const pumpResize = () => {
        if (!resizingWin || rzBusy || !rzPending) return;
        rzBusy = true;
        rzPending = false;
        Promise.resolve(window.pywebview?.api?.window_update_resize?.())
          .catch(() => {})
          .finally(() => {
            rzBusy = false;
            if (resizingWin && rzPending) requestAnimationFrame(pumpResize);
          });
      };

      rzLayer.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || winIsMaximized) return;
        const handle = e.target.closest('[data-win-resize]');
        if (!handle || !window.pywebview?.api?.window_begin_resize) return;
        const edge = handle.getAttribute('data-win-resize');
        resizingWin = true;
        rzPending = false;
        rzPtrId = e.pointerId;
        rzTarget = handle;
        try { handle.setPointerCapture(e.pointerId); } catch (_) {}
        window.pywebview.api.window_begin_resize(edge);
      });

      rzLayer.addEventListener('pointermove', (e) => {
        if (!resizingWin || e.pointerId !== rzPtrId) return;
        rzPending = true;
        if (!rzBusy) requestAnimationFrame(pumpResize);
      });

      const endWinResize = (e) => {
        if (!resizingWin) return;
        if (e && rzPtrId !== null && e.pointerId !== rzPtrId) return;
        resizingWin = false;
        rzPending = false;
        if (rzTarget && rzPtrId !== null) {
          try { rzTarget.releasePointerCapture(rzPtrId); } catch (_) {}
        }
        rzTarget = null;
        rzPtrId = null;
        window.pywebview?.api?.window_end_resize?.();
      };
      rzLayer.addEventListener('pointerup', endWinResize);
      rzLayer.addEventListener('pointercancel', endWinResize);
    }

    // Sync initial maximized state once pywebview bridge is ready
    waitForPyAPI().then(async (api) => {
      try {
        const ws = await api?.get_window_state?.();
        if (ws && typeof ws.maximized === 'boolean') window.__gtOnWinStateChanged(ws.maximized);
        else syncWindowControlLabels();
      } catch (_) {
        syncWindowControlLabels();
      }
    });
  })();

  /* ---------- v8.1 Curated Sidebar SVG Icon Pack & Discord Rail Tooltip ---------- */
  const _svg = (body) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

  const SIDEBAR_ICON_PACK = {
    library: [
      { id: 'gamepad', en: 'Gamepad', de: 'Gamepad', svg: _svg('<rect x="2.5" y="6.5" width="19" height="11" rx="4.5"/><path d="M6.5 12h4M8.5 10v4"/><circle cx="15.5" cy="10.5" r=".9" fill="currentColor" stroke="none"/><circle cx="17.8" cy="13.2" r=".9" fill="currentColor" stroke="none"/>') },
      { id: 'grid', en: 'Game Grid', de: 'Spiele-Raster', svg: _svg('<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>') },
      { id: 'shelf', en: 'Game Shelf', de: 'Regal / Hüllen', svg: _svg('<path d="M4 19.5V5.5a1 1 0 0 1 1-1h2.5a1 1 0 0 1 1 1v14M10.5 19.5V6.5a1 1 0 0 1 1-1h2.5a1 1 0 0 1 1 1v13M16.5 19.5l1.6-12.8a1 1 0 0 1 1.1-.9l1.6.2a1 1 0 0 1 .9 1.1L20.1 19.5M3 19.5h18"/>') },
      { id: 'disc', en: 'Game Disc', de: 'Spiele-Disc', svg: _svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.6"/><path d="M7.5 7.5a6.4 6.4 0 0 1 4.5-1.9"/>') },
      { id: 'layers', en: 'Collection Stack', de: 'Sammlungs-Stapel', svg: _svg('<path d="M12 3.5L3 8l9 4.5L21 8l-9-4.5z"/><path d="M3 12.5L12 17l9-4.5"/><path d="M3 16.5L12 21l9-4.5"/>') },
    ],
    backlog: [
      { id: 'checklist', en: 'Checklist', de: 'Checkliste', svg: _svg('<rect x="5" y="3.5" width="14" height="17" rx="2.2"/><path d="M9 3.5v2h6v-2M9 11l1.5 1.5L13.5 9.5M9 15.5h6"/>') },
      { id: 'inbox', en: 'Queue Tray', de: 'Warteschlange', svg: _svg('<path d="M4 13l1.6-7.2A1.5 1.5 0 0 1 7.1 4.5h9.8a1.5 1.5 0 0 1 1.5 1.3L20 13v5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18v-5z"/><path d="M4 13h4.5l1.5 2.2h4l1.5-2.2H20"/>') },
      { id: 'bookmark', en: 'Bookmark', de: 'Lesezeichen', svg: _svg('<path d="M6.5 4.5h11a1 1 0 0 1 1 1V20l-6.5-4-6.5 4V5.5a1 1 0 0 1 1-1z"/>') },
      { id: 'hourglass', en: 'Hourglass', de: 'Sanduhr', svg: _svg('<path d="M6 3.5h12M6 20.5h12M7.5 3.5v3.2a4.5 4.5 0 0 0 2 3.7L12 12l2.5-1.6a4.5 4.5 0 0 0 2-3.7V3.5M7.5 20.5v-3.2a4.5 4.5 0 0 1 2-3.7L12 12l2.5 1.6a4.5 4.5 0 0 1 2 3.7v3.2"/>') },
      { id: 'queue', en: 'Priority List', de: 'Prioritätenliste', svg: _svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none"/>') },
    ],
    casino: [
      { id: 'dice', en: 'Gaming Die', de: 'Würfel', svg: _svg('<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><circle cx="8.5" cy="8.5" r="1.15" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.15" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.15" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.15" fill="currentColor" stroke="none"/>') },
      { id: 'wheel', en: 'Fortune Wheel', de: 'Glücksrad', svg: _svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.2"/><path d="M12 3v6.8M12 14.2V21M3 12h6.8M14.2 12H21M5.6 5.6l4.8 4.8M13.6 13.6l4.8 4.8M18.4 5.6l-4.8 4.8M10.4 13.6l-4.8 4.8"/>') },
      { id: 'chip', en: 'Casino Chip', de: 'Casino-Chip', svg: _svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>') },
      { id: 'cards', en: 'Mystery Cards', de: 'Spielkarten', svg: _svg('<rect x="8.5" y="4" width="11" height="15" rx="2"/><path d="M5.5 7.5H5a1.5 1.5 0 0 0-1.5 1.5v10A1.5 1.5 0 0 0 5 20.5h8.5a1.5 1.5 0 0 0 1.5-1.5v-.5"/><path d="M14 9.5l1.6 2-1.6 2-1.6-2 1.6-2z" fill="currentColor" stroke="none"/>') },
      { id: 'sparkles', en: 'Jackpot Stars', de: 'Jackpot-Sterne', svg: _svg('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z"/>') },
    ],
    stats: [
      { id: 'bars', en: 'Bar Chart', de: 'Balkendiagramm', svg: _svg('<path d="M4 20h16"/><rect x="5.5" y="12" width="3" height="8" rx=".8"/><rect x="10.5" y="7.5" width="3" height="12.5" rx=".8"/><rect x="15.5" y="4" width="3" height="16" rx=".8"/>') },
      { id: 'pie', en: 'Donut Chart', de: 'Kreisdiagramm', svg: _svg('<path d="M21 12A9 9 0 1 1 12 3v9h9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15V3.5z"/>') },
      { id: 'trend', en: 'Trend Line', de: 'Trend-Kurve', svg: _svg('<path d="M3.5 19.5h17"/><path d="M4.5 15.5l4.8-5 3.8 3.2L19.5 6.5"/><path d="M15.5 6.5h4v4"/>') },
      { id: 'gauge', en: 'Metrics Gauge', de: 'Tacho / Metrik', svg: _svg('<path d="M4.5 17.5a9 9 0 1 1 15 0"/><path d="M12 14l4.2-4.2"/><circle cx="12" cy="14.5" r="1.6"/>') },
      { id: 'hex', en: 'Radar Chart', de: 'Radar-Diagramm', svg: _svg('<polygon points="12,3 19.8,7.5 19.8,16.5 12,21 4.2,16.5 4.2,7.5"/><polygon points="12,7.5 16,10 15,15.5 9.5,16 7.5,11" fill="currentColor" fill-opacity="0.16"/>') },
    ],
    analytics: [
      { id: 'stopwatch', en: 'Stopwatch', de: 'Stoppuhr', svg: _svg('<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5l3-3M9.5 3h5M12 3v3M18 6.5l1.5 1.5"/>') },
      { id: 'pulse', en: 'Activity Pulse', de: 'Aktivitäts-Puls', svg: _svg('<path d="M3 12h4l2.5-6.5L13 18.5l2.5-6.5H21"/>') },
      { id: 'calendar', en: 'Heatmap Calendar', de: 'Heatmap-Kalender', svg: _svg('<rect x="3.5" y="4.5" width="17" height="16" rx="2.2"/><path d="M8 2.8v3.2M16 2.8v3.2M3.5 9.5h17"/><rect x="7" y="12.5" width="2.5" height="2.5" rx=".5" fill="currentColor" stroke="none"/><rect x="11" y="12.5" width="2.5" height="2.5" rx=".5" fill="currentColor" stroke="none"/><rect x="15" y="15.8" width="2.5" height="2.5" rx=".5" fill="currentColor" stroke="none"/>') },
      { id: 'clock', en: 'Session Clock', de: 'Uhr / Verlauf', svg: _svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.6 2.2"/>') },
      { id: 'flame', en: 'Streak Flame', de: 'Streak-Flamme', svg: _svg('<path d="M12.3 3.2c.6 3.2-2.2 4.8-2.2 7.5 0 1.4 1 2.5 2.4 2.5 1.6 0 2.6-1.4 2.3-3.5 2.4 1.6 3.7 4 3.7 6.3A6.5 6.5 0 0 1 5.5 16c0-4.2 3.1-7.4 6.8-12.8z"/>') },
    ],
    gallery: [
      { id: 'image', en: 'Photo Frame', de: 'Bilderrahmen', svg: _svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2.2"/><circle cx="9" cy="9.5" r="1.5"/><path d="M20.5 16l-4.8-4.8a1.2 1.2 0 0 0-1.7 0L7 18.5"/>') },
      { id: 'camera', en: 'Camera', de: 'Kamera', svg: _svg('<path d="M4 8.5h3l1.5-2.5h7L17 8.5h3a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5V10A1.5 1.5 0 0 1 4 8.5z"/><circle cx="12" cy="14" r="3.2"/>') },
      { id: 'aperture', en: 'Shutter Lens', de: 'Kamera-Blende', svg: _svg('<circle cx="12" cy="12" r="9"/><path d="M14.3 8l5.2 9M9.7 8h10.4M7.4 12l5.2-9M9.7 16L4.5 7M14.3 16H3.9M16.6 12l-5.2 9"/>') },
      { id: 'film', en: 'Captures Film', de: 'Filmstreifen', svg: _svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M7.5 4.5v15M16.5 4.5v15M3.5 9.5h4M16.5 9.5h4M3.5 14.5h4M16.5 14.5h4"/>') },
      { id: 'collage', en: 'Photo Collage', de: 'Foto-Collage', svg: _svg('<rect x="3.5" y="3.5" width="7.5" height="10" rx="1.6"/><rect x="13" y="3.5" width="7.5" height="6" rx="1.6"/><rect x="13" y="11.5" width="7.5" height="9" rx="1.6"/><rect x="3.5" y="15.5" width="7.5" height="5" rx="1.6"/>') },
    ],
    goty: [
      { id: 'trophy', en: 'Trophy Cup', de: 'Pokal', svg: _svg('<path d="M7 4.5h10v4.8a5 5 0 0 1-10 0V4.5z"/><path d="M7 6.5H4.5a2 2 0 0 0 0 4H7M17 6.5h2.5a2 2 0 0 1 0 4H17M12 14.3v4.2M8.5 20h7"/>') },
      { id: 'crown', en: 'Royal Crown', de: 'Krone', svg: _svg('<path d="M3.5 18.5h17L19 7.5l-4.5 4L12 5.5l-2.5 6-4.5-4-1.5 11z"/>') },
      { id: 'medal', en: 'Award Medal', de: 'Medaille', svg: _svg('<circle cx="12" cy="14.5" r="5.5"/><path d="M9.5 9.5L7 3.5h10l-2.5 6"/><path d="M12 12.2l.8 1.6 1.8.3-1.3 1.2.3 1.8-1.6-.8-1.6.8.3-1.8-1.3-1.2 1.8-.3.8-1.6z" fill="currentColor" stroke="none"/>') },
      { id: 'star', en: 'Hall of Fame Star', de: 'Ruhmeshalle-Stern', svg: _svg('<path d="M12 3.5l2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8L6.6 20.1l1-6-4.3-4.2 6-.9L12 3.5z"/>') },
      { id: 'shield', en: 'Champion Crest', de: 'Meister-Wappen', svg: _svg('<path d="M12 3.5l7.5 3v5.3c0 4.6-3.1 7.9-7.5 9.2-4.4-1.3-7.5-4.6-7.5-9.2V6.5l7.5-3z"/><path d="M9.5 11.8l1.8 1.8 3.6-3.8"/>') },
    ],
    search: [
      { id: 'bolt', en: 'Quick Bolt', de: 'Schnell-Blitz', svg: _svg('<path d="M13 2.8L4.8 13.5h6.4L10.5 21.2 19.2 10.5h-6.4L13 2.8z"/>') },
      { id: 'loupe', en: 'Magnifier', de: 'Lupe', svg: _svg('<circle cx="11" cy="11" r="6.8"/><path d="M16.2 16.2L20.5 20.5"/>') },
      { id: 'command', en: 'Command Key', de: 'Befehlstaste', svg: _svg('<path d="M9 9h6v6H9zM9 9V6.8a2.2 2.2 0 1 0-2.2 2.2H9zm6 0h2.2A2.2 2.2 0 1 0 15 6.8V9zm0 6v2.2a2.2 2.2 0 1 0 2.2-2.2H15zm-6 0H6.8A2.2 2.2 0 1 0 9 17.2V15z"/>') },
      { id: 'terminal', en: 'Quick Prompt', de: 'Befehlszeile', svg: _svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2.2"/><path d="M7.5 9.5l3 2.5-3 2.5M12.5 14.5h4"/>') },
    ],
    help: [
      { id: 'book', en: 'Handbook', de: 'Handbuch', svg: _svg('<path d="M12 6.5c-2.2-1.5-5.3-1.8-8-1v13c2.7-.8 5.8-.5 8 1m0-13c2.2-1.5 5.3-1.8 8-1v13c-2.7-.8-5.8-.5-8 1m0-13v13"/>') },
      { id: 'info', en: 'Info Circle', de: 'Info-Kreis', svg: _svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r="1" fill="currentColor" stroke="none"/>') },
      { id: 'lifebuoy', en: 'Support Ring', de: 'Hilfe-Ring', svg: _svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.6"/><path d="M5.6 5.6l3.8 3.8M14.6 14.6l3.8 3.8M18.4 5.6l-3.8 3.8M9.4 14.6l-3.8 3.8"/>') },
      { id: 'question', en: 'Help Circle', de: 'Fragezeichen', svg: _svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.6 2.6 0 0 1 5 .8c0 1.8-2.5 2.2-2.5 3.7"/><circle cx="12" cy="16.8" r="1" fill="currentColor" stroke="none"/>') },
    ],
  };

  const SIDEBAR_ICON_SLOTS = [
    { slot: 'library', labelKey: 'nav_library' },
    { slot: 'backlog', labelKey: 'nav_backlog' },
    { slot: 'casino', labelKey: 'nav_casino' },
    { slot: 'stats', labelKey: 'nav_stats' },
    { slot: 'analytics', labelKey: 'nav_analytics' },
    { slot: 'gallery', labelKey: 'nav_gallery' },
    { slot: 'goty', labelKey: 'nav_goty' },
    { slot: 'search', labelKey: 'quick_search' },
    { slot: 'help', labelKey: 'nav_help_docs' },
  ];

  GT.SIDEBAR_ICON_PACK = SIDEBAR_ICON_PACK;
  GT.SIDEBAR_ICON_SLOTS = SIDEBAR_ICON_SLOTS;

  function getSidebarIconSvg(slot, customMap = null) {
    const choices = SIDEBAR_ICON_PACK[slot];
    if (!choices || !choices.length) return '';
    const map = customMap || GT.state.desktopSettings?.sidebarIcons || {};
    const wanted = map[slot];
    const hit = choices.find((c) => c.id === wanted) || choices[0];
    return hit.svg;
  }
  GT.getSidebarIconSvg = getSidebarIconSvg;

  function renderSidebarIcons() {
    const map = GT.state.desktopSettings?.sidebarIcons || {};
    document.querySelectorAll('#sidebar [data-rail-slot]').forEach((btn) => {
      const slot = btn.getAttribute('data-rail-slot');
      const ico = btn.querySelector('.nav-ico');
      if (ico && slot) ico.innerHTML = getSidebarIconSvg(slot, map);
      const lkey = btn.getAttribute('data-rail-label');
      if (lkey) btn.setAttribute('aria-label', t(lkey));
    });
  }
  GT.renderSidebarIcons = renderSidebarIcons;

  (() => {
    const sb = document.getElementById('sidebar');
    const tip = document.getElementById('railTooltip');
    if (!sb || !tip) return;
    let activeBtn = null;

    const hideTip = () => {
      activeBtn = null;
      tip.classList.remove('show');
    };
    const showTipFor = (btn) => {
      if (!btn) { hideTip(); return; }
      activeBtn = btn;
      const lkey = btn.getAttribute('data-rail-label') || '';
      const kbd = btn.getAttribute('data-rail-kbd') || '';
      const labelTxt = lkey ? t(lkey) : (btn.getAttribute('aria-label') || '');
      tip.innerHTML = `<span>${esc(labelTxt)}</span>${kbd ? `<span class="rt-kbd">${esc(kbd)}</span>` : ''}`;
      const r = btn.getBoundingClientRect();
      tip.style.left = `${Math.round(r.right + 12)}px`;
      tip.style.top = `${Math.round(r.top + r.height / 2)}px`;
      tip.classList.add('show');
    };

    sb.addEventListener('pointerover', (e) => {
      const btn = e.target.closest('.nav-btn[data-rail-slot]');
      if (btn && btn !== activeBtn) showTipFor(btn);
    });
    sb.addEventListener('pointerout', (e) => {
      if (!activeBtn) return;
      const rel = e.relatedTarget;
      if (!rel || !activeBtn.contains(rel)) {
        const nextBtn = rel?.closest?.('.nav-btn[data-rail-slot]');
        if (nextBtn) showTipFor(nextBtn);
        else hideTip();
      }
    });
    sb.addEventListener('pointerdown', hideTip);
    sb.addEventListener('scroll', hideTip);
    window.addEventListener('blur', hideTip);
    renderSidebarIcons();
  })();

  /* ---------- v8.3 Global 100%-Safe Demo Mode Sandbox ---------- */
  let _realSelectedGameBeforeDemo = null;
  let _demoBusy = false;

  function guardDemoWrite(silent = false) {
    if (!GT.demoMode) return false;
    if (!silent) showToast(t('toast_demo_blocked'));
    return true;
  }
  GT.guardDemoWrite = guardDemoWrite;

  function _svgUri(svg) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function _makeDemoCover(title, subtitle, c1, c2, acc, motif) {
    const safeT = String(title).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const safeS = String(subtitle).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const words = safeT.split(' ');
    let l1 = safeT, l2 = '';
    if (safeT.length > 15 && words.length > 1) {
      const mid = Math.ceil(words.length / 2);
      l1 = words.slice(0, mid).join(' ');
      l2 = words.slice(mid).join(' ');
    }
    const motifs = {
      ring: `<circle cx="150" cy="155" r="76" fill="none" stroke="${acc}" stroke-width="2.5" stroke-opacity="0.55"/><circle cx="150" cy="155" r="52" fill="none" stroke="${acc}" stroke-width="1.2" stroke-opacity="0.35"/><polygon points="150,92 172,155 150,218 128,155" fill="${acc}" fill-opacity="0.18" stroke="${acc}" stroke-opacity="0.7"/>`,
      blade: `<path d="M90 220 L210 85" stroke="${acc}" stroke-width="4" stroke-linecap="round" stroke-opacity="0.75"/><path d="M115 95 L205 195" stroke="#ffffff" stroke-width="1.6" stroke-opacity="0.3"/><circle cx="150" cy="152" r="64" fill="none" stroke="${acc}" stroke-width="1.5" stroke-dasharray="6 6" stroke-opacity="0.45"/>`,
      hex: `<polygon points="150,82 212,118 212,190 150,226 88,190 88,118" fill="${acc}" fill-opacity="0.12" stroke="${acc}" stroke-width="2" stroke-opacity="0.65"/><polygon points="150,110 188,132 188,176 150,198 112,176 112,132" fill="none" stroke="#ffffff" stroke-opacity="0.28"/>`,
      star: `<path d="M150 86 L168 136 L220 154 L168 172 L150 222 L132 172 L80 154 L132 136 Z" fill="${acc}" fill-opacity="0.2" stroke="${acc}" stroke-width="2" stroke-opacity="0.75"/><circle cx="150" cy="154" r="18" fill="${acc}" fill-opacity="0.5"/>`,
      peak: `<polygon points="40,245 122,126 172,196 208,148 265,245" fill="${acc}" fill-opacity="0.16" stroke="${acc}" stroke-width="1.8" stroke-opacity="0.55"/><circle cx="204" cy="100" r="24" fill="${acc}" fill-opacity="0.38"/>`,
    };
    return _svgUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400">`
      + `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient>`
      + `<radialGradient id="r" cx="50%" cy="38%" r="55%"><stop offset="0%" stop-color="${acc}" stop-opacity="0.32"/><stop offset="100%" stop-color="${acc}" stop-opacity="0"/></radialGradient></defs>`
      + `<rect width="300" height="400" fill="url(#g)"/><rect width="300" height="400" fill="url(#r)"/>`
      + `<rect x="14" y="14" width="272" height="372" rx="14" fill="none" stroke="${acc}" stroke-opacity="0.28" stroke-width="1.5"/>`
      + (motifs[motif] || motifs.ring)
      + `<rect x="0" y="278" width="300" height="122" fill="#04080e" fill-opacity="0.74"/>`
      + `<text x="150" y="302" text-anchor="middle" fill="${acc}" font-family="Segoe UI,sans-serif" font-size="11" font-weight="700" letter-spacing="2.2">${safeS.toUpperCase()}</text>`
      + `<text x="150" y="${l2 ? 334 : 344}" text-anchor="middle" fill="#f1f5f9" font-family="Segoe UI,sans-serif" font-size="21" font-weight="800">${l1}</text>`
      + (l2 ? `<text x="150" y="362" text-anchor="middle" fill="#e2e8f0" font-family="Segoe UI,sans-serif" font-size="20" font-weight="800">${l2}</text>` : '')
      + `</svg>`
    );
  }

  function _makeDemoShot(gameTitle, sceneLabel, c1, c2, acc) {
    const safeT = String(gameTitle).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const safeL = String(sceneLabel).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return _svgUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">`
      + `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient>`
      + `<radialGradient id="gl" cx="62%" cy="38%" r="52%"><stop offset="0%" stop-color="${acc}" stop-opacity="0.45"/><stop offset="100%" stop-color="${acc}" stop-opacity="0"/></radialGradient></defs>`
      + `<rect width="640" height="360" fill="url(#bg)"/><rect width="640" height="360" fill="url(#gl)"/>`
      + `<polygon points="0,360 175,180 315,275 450,150 640,360" fill="#060c14" fill-opacity="0.62"/>`
      + `<polygon points="0,360 120,245 270,310 420,220 640,360" fill="#03070c" fill-opacity="0.82"/>`
      + `<circle cx="430" cy="118" r="44" fill="${acc}" fill-opacity="0.28" stroke="${acc}" stroke-opacity="0.65" stroke-width="2"/>`
      + `<rect x="20" y="294" width="600" height="46" rx="10" fill="#050b12" fill-opacity="0.72" stroke="${acc}" stroke-opacity="0.35"/>`
      + `<text x="36" y="315" fill="#f8fafc" font-family="Segoe UI,sans-serif" font-size="14" font-weight="800">${safeT}</text>`
      + `<text x="36" y="332" fill="${acc}" font-family="Segoe UI,sans-serif" font-size="11" font-weight="600">📸 ${safeL} · Demo Capture</text>`
      + `</svg>`
    );
  }

  function buildGlobalDemoState() {
    const now = new Date();
    const yNow = now.getFullYear();
    const fmtDate = (daysAgo) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const rawSpecs = [
      { id: 'demo_g_01', title: 'Final Fantasy VII Rebirth', status: 'Active', rating: 9.5, hours: 74.5, hltb: 92, hltbMain: 48, hltbExtra: 92, hltbComp: 162, releaseDate: '2025-01-23', lastPlayed: fmtDate(0), completedAt: '', genres: ['JRPG', 'Action RPG'], tags: ['#mako', '#story', '#goty-pick'], platform: 'Steam', price: 59.99, boughtAt: fmtDate(220), c1: '#071b18', c2: '#0b2f35', acc: '#2ee6a6', motif: 'blade', notes: 'Chapter 11 reached in Nibelheim.\n- [x] Finish Cosmo Canyon Protorelics\n- [x] Upgrade Buster Sword folios\n- [ ] Beat Gilgamesh Island bosses', shots: ['Nibelheim Reactor Glow', 'Cosmo Canyon Observatory'] },
      { id: 'demo_g_02', title: 'NieR:Automata', status: '100%', rating: 10, hours: 68.2, hltb: 38, hltbMain: 21, hltbExtra: 38, hltbComp: 62, releaseDate: '2017-03-17', lastPlayed: fmtDate(4), completedAt: fmtDate(85), genres: ['Action RPG', 'Sci-Fi'], tags: ['#masterpiece', '#soundtrack'], platform: 'Steam', price: 19.99, boughtAt: `${yNow - 2}-05-12`, c1: '#141923', c2: '#232c3b', acc: '#5ce1e6', motif: 'blade', notes: 'All Endings A–E unlocked.\n- [x] Collect Lunar Tear\n- [x] Upgrade Virtuous Contract to Lv. 4\n- [x] Emil secret boss defeated', shots: ['City Ruins at Dusk', 'Amusement Park Fireworks'] },
      { id: 'demo_g_03', title: 'Path of Exile 2', status: 'Endless', rating: 9.0, hours: 186.4, hltb: 60, hltbMain: 35, hltbExtra: 60, hltbComp: 150, releaseDate: '2024-12-06', lastPlayed: fmtDate(1), completedAt: '', genres: ['ARPG', 'Hack & Slash'], tags: ['#crafting', '#endgame', '#coop'], platform: 'Steam', price: 27.99, boughtAt: `${yNow - 1}-01-10`, c1: '#1a120a', c2: '#2c1d10', acc: '#f59e0b', motif: 'ring', notes: 'T16 Atlas crafting push.\n- [x] Cap Chaos Resistance (75%)\n- [ ] Craft ilvl 82 Sekhema Sandals\n- [ ] Farm Pinnacle Boss invites', shots: ['Atlas Endgame Map Clear', 'Hideout Crafting Bench'] },
      { id: 'demo_g_04', title: 'Elden Ring: Shadow of the Erdtree', status: '100%', rating: 9.5, hours: 142.0, hltb: 101, hltbMain: 59, hltbExtra: 101, hltbComp: 134, releaseDate: '2024-06-21', lastPlayed: fmtDate(18), completedAt: fmtDate(140), genres: ['Soulslike', 'Action RPG'], tags: ['#bossrush', '#exploration'], platform: 'Steam', price: 59.99, boughtAt: `${yNow - 2}-06-21`, c1: '#191409', c2: '#2c220f', acc: '#d4b46a', motif: 'ring', notes: '100% achievements cleared with Dex/Faith build.\n- [x] Messmer solo victory\n- [x] Scadutree Blessing Lv. 20', shots: ['Scadutree Horizon', 'Cerulean Coast Vista'] },
      { id: 'demo_g_05', title: 'Enshrouded', status: 'Active', rating: 8.5, hours: 54.6, hltb: 52, hltbMain: 32, hltbExtra: 52, hltbComp: 88, releaseDate: '2024-01-24', lastPlayed: fmtDate(2), completedAt: '', genres: ['Survival', 'Co-op'], tags: ['#dedicated-server', '#building'], platform: 'Steam', price: 29.99, boughtAt: fmtDate(190), c1: '#0c1a1d', c2: '#1b3533', acc: '#34d399', motif: 'peak', notes: 'Co-op base migrated to dedicated server.\n- [x] Build central crafting hall\n- [ ] Clear Albaneve Summits Flame Shrine', shots: ['Mountain Keep Fortress'] },
      { id: 'demo_g_06', title: 'Clair Obscur: Expedition 33', status: 'Completed', rating: 9.5, hours: 44.8, hltb: 42, hltbMain: 28, hltbExtra: 42, hltbComp: 65, releaseDate: '2025-04-24', lastPlayed: fmtDate(9), completedAt: fmtDate(32), genres: ['JRPG', 'Turn-Based'], tags: ['#goty-pick', '#artstyle'], platform: 'Steam', price: 44.99, boughtAt: fmtDate(165), c1: '#1b1124', c2: '#2f193d', acc: '#c084fc', motif: 'star', notes: 'Incredible parry-based turn combat and score.', shots: ['Lumiere Harbor Sunset'] },
      { id: 'demo_g_07', title: 'Baldur’s Gate 3', status: 'Completed', rating: 10, hours: 128.5, hltb: 112, hltbMain: 69, hltbExtra: 112, hltbComp: 170, releaseDate: '2023-08-03', lastPlayed: fmtDate(35), completedAt: `${yNow - 1}-09-14`, genres: ['CRPG', 'Fantasy'], tags: ['#coop', '#story'], platform: 'GOG', price: 47.99, boughtAt: `${yNow - 2}-08-19`, c1: '#1c0f14', c2: '#331720', acc: '#f43f5e', motif: 'star', notes: 'Tactician run finished. Honour Mode saved for winter.', shots: ['Lower City Baldur’s Gate'] },
      { id: 'demo_g_08', title: 'Hades II', status: 'Active', rating: 9.0, hours: 38.4, hltb: 45, hltbMain: 24, hltbExtra: 45, hltbComp: 95, releaseDate: '2025-09-25', lastPlayed: fmtDate(3), completedAt: '', genres: ['Roguelike', 'Action'], tags: ['#fast-runs', '#soundtrack'], platform: 'Steam', price: 28.99, boughtAt: fmtDate(110), c1: '#0a1c17', c2: '#13372c', acc: '#2dd4bf', motif: 'hex', notes: 'Surface route cleared on 16 Fear.\n- [x] Unlock all Arcana cards\n- [ ] Max out Sister Blades', shots: ['Crossroads Moonlit Altar'] },
      { id: 'demo_g_09', title: 'Cyberpunk 2077: Phantom Liberty', status: 'Completed', rating: 9.0, hours: 82.0, hltb: 65, hltbMain: 36, hltbExtra: 65, hltbComp: 108, releaseDate: '2023-09-26', lastPlayed: fmtDate(28), completedAt: `${yNow - 1}-11-04`, genres: ['Open World', 'Sci-Fi'], tags: ['#nightcity', '#raytracing'], platform: 'GOG', price: 34.99, boughtAt: `${yNow - 1}-06-15`, c1: '#130821', c2: '#230d38', acc: '#00e5ff', motif: 'hex', notes: 'Dogtown storyline & Netrunner build completed.', shots: ['Dogtown Neon Skyline'] },
      { id: 'demo_g_10', title: 'The Legend of Zelda: Tears of the Kingdom', status: 'Completed', rating: 9.5, hours: 115.0, hltb: 110, hltbMain: 59, hltbExtra: 110, hltbComp: 235, releaseDate: '2023-05-12', lastPlayed: fmtDate(48), completedAt: `${yNow - 2}-12-20`, genres: ['Adventure', 'Open World'], tags: ['#nintendo', '#exploration'], platform: 'Nintendo', price: 59.99, boughtAt: `${yNow - 2}-05-12`, c1: '#081b15', c2: '#12362a', acc: '#4ade80', motif: 'peak', notes: 'All Lightroots & Temples cleared.' },
      { id: 'demo_g_11', title: 'Astro Bot', status: '100%', rating: 9.5, hours: 19.5, hltb: 16, hltbMain: 11, hltbExtra: 16, hltbComp: 19, releaseDate: '2024-09-06', lastPlayed: fmtDate(60), completedAt: `${yNow - 1}-02-11`, genres: ['Platformer', 'Family'], tags: ['#platinum', '#joy'], platform: 'PlayStation', price: 69.99, boughtAt: `${yNow - 1}-01-20`, c1: '#09182b', c2: '#132d52', acc: '#38bdf8', motif: 'star', notes: 'Platinum trophy achieved! Great Master Challenge done.' },
      { id: 'demo_g_12', title: 'Diablo IV', status: 'Paused', rating: 7.5, hours: 63.0, hltb: 48, hltbMain: 26, hltbExtra: 48, hltbComp: 140, releaseDate: '2023-06-06', lastPlayed: fmtDate(72), completedAt: '', genres: ['ARPG', 'Co-op'], tags: ['#seasonal'], platform: 'Blizzard', price: 49.99, boughtAt: `${yNow - 2}-06-06`, c1: '#1d0a0c', c2: '#351217', acc: '#ef4444', motif: 'ring', notes: 'Waiting for next expansion season.' },
      { id: 'demo_g_13', title: 'Metaphor: ReFantazio', status: 'Backlog', rating: 0, hours: 0, hltb: 84, hltbMain: 64, hltbExtra: 84, hltbComp: 108, releaseDate: '2024-10-11', lastPlayed: '', completedAt: '', genres: ['JRPG', 'Fantasy'], tags: ['#winter-queue'], platform: 'Steam', price: 41.99, boughtAt: fmtDate(45), c1: '#121329', c2: '#23244f', acc: '#818cf8', motif: 'star', notes: 'Top candidate for the Backlog Casino wheel!' },
      { id: 'demo_g_14', title: 'Alan Wake 2', status: 'Backlog', rating: 0, hours: 0, hltb: 24, hltbMain: 19, hltbExtra: 24, hltbComp: 31, releaseDate: '2023-10-27', lastPlayed: '', completedAt: '', genres: ['Horror', 'Story'], tags: ['#halloween', '#raytracing'], platform: 'Epic Games', price: 24.99, boughtAt: fmtDate(95), c1: '#121016', c2: '#251e2b', acc: '#f97316', motif: 'peak', notes: 'Picked up during seasonal sale.' },
      { id: 'demo_g_15', title: 'Hollow Knight: Silksong', status: 'Backlog', rating: 0, hours: 0, hltb: 38, hltbMain: 26, hltbExtra: 38, hltbComp: 60, releaseDate: '2025-09-04', lastPlayed: '', completedAt: '', genres: ['Metroidvania', 'Indie'], tags: ['#indie', '#precision'], platform: 'Steam', price: 19.99, boughtAt: fmtDate(30), c1: '#1f0c14', c2: '#3a1423', acc: '#fb7185', motif: 'blade', notes: 'Next up after FF7 Rebirth.' },
      { id: 'demo_g_16', title: 'Ghost of Yotei', status: 'Backlog', rating: 0, hours: 0, hltb: 46, hltbMain: 28, hltbExtra: 46, hltbComp: 68, releaseDate: '2025-10-02', lastPlayed: '', completedAt: '', genres: ['Action', 'Open World'], tags: ['#samurai', '#playstation'], platform: 'PlayStation', price: 69.99, boughtAt: fmtDate(22), c1: '#1b140d', c2: '#332516', acc: '#eab308', motif: 'peak', notes: 'Ready for a quiet weekend marathon.' },
      { id: 'demo_g_17', title: 'Blue Prince', status: 'Backlog', rating: 0, hours: 0, hltb: 22, hltbMain: 15, hltbExtra: 22, hltbComp: 45, releaseDate: '2025-04-10', lastPlayed: '', completedAt: '', genres: ['Puzzle', 'Roguelike'], tags: ['#indie', '#mystery'], platform: 'Xbox', price: 0, boughtAt: fmtDate(50), c1: '#0a1628', c2: '#152b4a', acc: '#60a5fa', motif: 'hex', notes: 'Included on PC Game Pass.' },
      { id: 'demo_g_18', title: 'Elite Dangerous', status: 'Endless', rating: 8.5, hours: 91.5, hltb: 120, hltbMain: 70, hltbExtra: 120, hltbComp: 350, releaseDate: '2014-12-16', lastPlayed: fmtDate(12), completedAt: '', genres: ['Space Sim', 'Sci-Fi'], tags: ['#fsd', '#exploration'], platform: 'Steam', price: 7.49, boughtAt: `${yNow - 3}-11-24`, c1: '#100c18', c2: '#1e162e', acc: '#fb923c', motif: 'ring', notes: 'Engineered Frame Shift Drive (FSD) to 72 LY jump range.' },
    ];

    const games = rawSpecs.map((sp, idx) => {
      const cover = _makeDemoCover(sp.title, sp.platform, sp.c1, sp.c2, sp.acc, sp.motif);
      const media = (sp.shots || []).map((label, sIdx) => ({
        id: `demo_m_${idx}_${sIdx}`,
        file: `${sp.id}_shot_${sIdx + 1}.svg`,
        url: _makeDemoShot(sp.title, label, sp.c1, sp.c2, sp.acc),
        createdAt: `${fmtDate(idx * 3 + sIdx * 5)}T20:${String(12 + sIdx * 17).padStart(2, '0')}:00`,
        note: label,
      }));
      const is100 = sp.status === '100%';
      const isEnd = sp.status === 'Endless';
      const normStatus = is100 ? 'Completed' : (isEnd ? 'Active' : (sp.status === 'Paused' ? 'Backlog' : sp.status));
      const normRating = sp.rating && sp.rating > 0 ? Math.min(10, Math.max(1, Math.round(sp.rating))) : null;
      const relYear = sp.releaseDate ? Number(String(sp.releaseDate).slice(0, 4)) || null : null;
      return {
        id: sp.id,
        title: sp.title,
        status: normStatus,
        is100Percent: is100,
        isEndless: isEnd,
        rating: normRating,
        hours: sp.hours,
        estimatedHours: sp.hltb || null,
        estimatedManual: false,
        hltbData: sp.hltb ? {
          main: sp.hltbMain || sp.hltb,
          main_extra: sp.hltbExtra || sp.hltb,
          completionist: sp.hltbComp || sp.hltb,
          source: 'HLTB',
          matchedTitle: sp.title,
        } : null,
        releaseDate: sp.releaseDate,
        releaseYear: relYear,
        lastPlayed: sp.lastPlayed,
        completedAt: normStatus === 'Completed' ? sp.completedAt : '',
        genres: sp.genres,
        notes: sp.tags?.length ? `${sp.notes}\n${sp.tags.join(' ')}` : sp.notes,
        cover,
        localCover: '',
        bannerMediaId: idx < 3 && media[0] ? media[0].id : '',
        copies: [{ platform: sp.platform, price: sp.price, purchaseDate: sp.boughtAt }],
        exeNames: sp.platform === 'Steam' ? [`${sp.title.replace(/[^A-Za-z0-9]/g, '').slice(0, 14)}.exe`] : [],
        media,
        updatedAt: Date.now() - idx * 3600000,
        _demoAccentColor: sp.acc,
      };
    });

    const playedPool = games.filter((g) => g.hours > 0);
    const sampleNotes = [
      'Cleared major boss fight & saved at next chapter',
      'Finished side quests and upgraded main loadout',
      'Great co-op session with friends on server',
      'Crafted new endgame upgrade after farming run',
      'Explored hidden dungeon — next up: main story',
      '', '', '', '',
    ];
    const sessions = [];
    for (let d = 0; d < 395; d += 3) {
      if ((d * 5) % 11 === 0) continue;
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d);
      const isWe = day.getDay() === 0 || day.getDay() === 6;
      const cnt = isWe && d % 6 === 0 ? 2 : 1;
      for (let k = 0; k < cnt; k++) {
        const g = playedPool[(d + k * 3) % playedPool.length];
        const hr = isWe ? (k === 0 ? 11 + (d % 5) : 20) : (18 + (d % 4));
        const dur = isWe ? (65 + ((d * 23) % 165)) : (30 + ((d * 17) % 115));
        const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hr, (d * 11) % 60);
        const end = new Date(start.getTime() + dur * 60000);
        const dk = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
        const ek = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
        sessions.push({
          id: `demo_s_${d}_${k}`,
          gameId: g.id,
          gameTitle: g.title,
          exeName: g.exeNames[0] || 'Console',
          start: `${dk}T${start.toTimeString().slice(0, 8)}`,
          end: `${ek}T${end.toTimeString().slice(0, 8)}`,
          durationMin: dur,
          note: sampleNotes[(d + k) % sampleNotes.length],
          manual: !g.exeNames.length,
        });
      }
    }

    const goty = {
      [String(yNow)]: ['demo_g_01', 'demo_g_06', 'demo_g_08', 'demo_g_03', 'demo_g_05'],
      [String(yNow - 1)]: ['demo_g_04', 'demo_g_11', 'demo_g_09', 'demo_g_03', 'demo_g_12'],
      [String(yNow - 2)]: ['demo_g_02', 'demo_g_07', 'demo_g_10', 'demo_g_18', ''],
    };

    const dsClone = JSON.parse(JSON.stringify(GT.state.desktopSettings || {}));
    return {
      games,
      rawgKey: '',
      theme: GT.state.theme || 'rado',
      lang: GT.state.lang === 'de' ? 'de' : 'en',
      soundEnabled: GT.state.soundEnabled !== false,
      customLaunchers: [],
      goty,
      gotyUpdatedAt: Date.now(),
      sessions,
      desktopSettings: dsClone,
    };
  }

  function syncDemoPillUI() {
    const pill = document.getElementById('sbDemoToggle');
    if (pill) {
      pill.classList.toggle('demo-on', GT.demoMode);
      pill.textContent = GT.demoMode ? t('sb_demo_on') : t('sb_demo_off');
      pill.setAttribute('aria-pressed', GT.demoMode ? 'true' : 'false');
    }
    document.body.classList.toggle('is-demo-mode', GT.demoMode);
  }
  GT.syncDemoPillUI = syncDemoPillUI;

  async function toggleDemoMode() {
    if (_demoBusy) return;
    _demoBusy = true;
    try {
      if (!GT.demoMode) {
        await confirmDiscardOrSaveDirtyNotes(null);
        closeActiveCombo();
        hideContextMenu();
        document.querySelectorAll('.modal-backdrop.open').forEach((m) => {
          if (m.id !== 'nativeDialogBackdrop') closeModal(m.id);
        });
        GT.batchRunning = false;
        if (GT.stopHltbPolling) GT.stopHltbPolling();
        GT.multiSelectMode = false;
        GT.selectedIds.clear();
        activeUndoToken = null;
        _realSelectedGameBeforeDemo = GT.selectedGameId;
        if (GT.resetCasinoSession) GT.resetCasinoSession();

        await window.pywebview?.api?.set_demo_mode?.(true);

        GT.demoMode = true;
        GT.state = buildGlobalDemoState();
        GT.selectedGameId = GT.state.games[0]?.id || null;
        GT.statusFilter = 'all';
        GT.activeTagFilter = '';
        dpNotesDirty = false;
        dpNotesDirtyGameId = null;
        rebuildGotyIndex();
        syncDemoPillUI();
        applyVisualSettings();
        renderAll();
        if (GT.refreshStatusBar) GT.refreshStatusBar();
        showToast(t('toast_demo_on'));
      } else {
        closeActiveCombo();
        hideContextMenu();
        document.querySelectorAll('.modal-backdrop.open').forEach((m) => {
          if (m.id !== 'nativeDialogBackdrop') closeModal(m.id);
        });
        dpNotesDirty = false;
        dpNotesDirtyGameId = null;
        GT.multiSelectMode = false;
        GT.selectedIds.clear();
        activeUndoToken = null;
        if (GT.resetCasinoSession) GT.resetCasinoSession();
        GT.demoMode = false;

        await window.pywebview?.api?.set_demo_mode?.(false);
        GT.selectedGameId = _realSelectedGameBeforeDemo;
        syncDemoPillUI();
        await reloadState({ forceReal: true });
        if (GT.refreshStatusBar) GT.refreshStatusBar();
        showToast(t('toast_demo_off'));
      }
    } finally {
      _demoBusy = false;
    }
  }
  GT.toggleDemoMode = toggleDemoMode;

  (() => {
    const demoBtn = document.getElementById('sbDemoToggle');
    if (!demoBtn) return;
    demoBtn.addEventListener('click', toggleDemoMode);
    demoBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleDemoMode(); }
    });
    syncDemoPillUI();
  })();
})();
