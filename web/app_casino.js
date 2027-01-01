(() => {
  'use strict';

  const GT = window.GT;
  const esc = GT.esc;
  const t = GT.t;

  const WHEEL_PALETTE = [
    '#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#a855f7', '#06b6d4',
    '#ec4899', '#84cc16', '#f97316', '#6366f1', '#14b8a6', '#eab308'
  ];

  const casino = {
    mode: 'wheel',          // 'wheel' | 'slots' | 'cards' | 'royale' | 'dice'
    pool: 'backlog',        // 'backlog' | 'unplayed' | 'active' | 'all' | 'filter' | 'manual'
    weightMode: 'fair',     // 'fair' | 'moneypit' | 'dust' | 'favs' | 'short'
    slotSubMode: 'single',  // 'single' | 'three'
    cardCount: 3,           // 3 | 5
    blind: false,
    confetti: true,
    manualIds: new Set(),
    bannedIds: new Set(),
    history: [],            // last 5 winner game IDs
    winnerId: null,
    finalists: [],          // used in 3-Finalists slot mode

    // Wheel & Royale state
    wheelItems: [],         // [{ game, weight, startAngle, endAngle }]
    wheelAngle: 0,
    pointerBounce: 0,
    marqueePhase: 0,
    spinning: false,
    rafId: null,
    timers: [],

    // Battle Royale arena state
    brSurvivors: [],
    brEliminated: [],
    brAutoRunning: false,

    // Mystery cards state
    cardsDealt: [],
    cardsPickedIdx: -1,
  };

  let confettiRafId = null;
  function cancelCasinoAnims() {
    if (casino.rafId !== null) { cancelAnimationFrame(casino.rafId); casino.rafId = null; }
    if (confettiRafId !== null) { cancelAnimationFrame(confettiRafId); confettiRafId = null; }
    const cc = document.getElementById('confettiCanvas');
    if (cc) cc.style.display = 'none';
    casino.timers.forEach(clearTimeout);
    casino.timers = [];
    casino.spinning = false;
    casino.brAutoRunning = false;
  }
  function resetCasinoSession() {
    cancelCasinoAnims();
    casino.winnerId = null;
    casino.finalists = [];
    casino.history = [];
    casino.bannedIds.clear();
    casino.manualIds.clear();
    casino.wheelItems = [];
    casino.cardsDealt = [];
    casino.cardsPickedIdx = -1;
    casino.brSurvivors = [];
    casino.brEliminated = [];
  }
  GT.cancelCasinoAnims = cancelCasinoAnims;
  GT.resetCasinoSession = resetCasinoSession;
  GT.isCasinoSpinning = () => Boolean(casino.spinning || casino.brAutoRunning);

  /* ---------- Confetti Burst Engine (Canvas Particle Effect) ---------- */
  function fireConfetti() {
    if (!casino.confetti || GT.state.desktopSettings?.reduceAnimations) return;
    if (confettiRafId !== null) { cancelAnimationFrame(confettiRafId); confettiRafId = null; }
    const canvas = document.getElementById('confettiCanvas');
    if (!canvas) return;
    canvas.style.display = 'block';
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const ctx = canvas.getContext('2d');
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#4f8cff';
    const colors = ['#f5c542', '#fde047', accent, '#22c55e', '#ffffff', '#f97316'];
    const parts = Array.from({ length: 110 }, () => {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
      const spd = 6 + Math.random() * 11;
      return {
        x: canvas.width * (0.3 + Math.random() * 0.4),
        y: canvas.height * 0.52,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 3,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.25,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1.0
      };
    });
    const t0 = performance.now();
    function tick(now) {
      const elapsed = now - t0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = 0;
      for (const p of parts) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.24;
        p.vx *= 0.99;
        p.rot += p.vr;
        p.life = Math.max(0, 1 - elapsed / 2100);
        if (p.life <= 0 || p.y > canvas.height + 30) continue;
        alive++;
        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (alive > 0 && elapsed < 2200) confettiRafId = requestAnimationFrame(tick);
      else { ctx.clearRect(0, 0, canvas.width, canvas.height); canvas.style.display = 'none'; }
    }
    confettiRafId = requestAnimationFrame(tick);
  }

  /* ---------- Pool Filtering & Capped Weight Calculation (max 3.5x) ---------- */
  function getCasinoPool() {
    const games = GT.state.games || [];
    if (casino.manualIds.size || casino.bannedIds.size) {
      const validIds = new Set(games.map((g) => g.id));
      casino.manualIds.forEach((id) => { if (!validIds.has(id)) casino.manualIds.delete(id); });
      casino.bannedIds.forEach((id) => { if (!validIds.has(id)) casino.bannedIds.delete(id); });
    }
    let base = [];
    if (casino.pool === 'backlog') base = games.filter((g) => g.status === 'Backlog');
    else if (casino.pool === 'unplayed') base = games.filter((g) => (Number(g.hours) || 0) === 0);
    else if (casino.pool === 'active') base = games.filter((g) => g.status === 'Active');
    else if (casino.pool === 'filter') base = GT.getFilteredGames();
    else if (casino.pool === 'manual') base = games.filter((g) => casino.manualIds.has(g.id));
    else base = [...games];

    const lenF = document.getElementById('casinoLengthSel')?.value || 'all';
    const gnF = document.getElementById('casinoGenreSel')?.value || 'all';
    const lnF = document.getElementById('casinoLauncherSel')?.value || 'all';
    const prF = document.getElementById('casinoPriceSel')?.value || 'all';
    const tgF = document.getElementById('casinoTagSel')?.value || 'all';
    const hide100 = document.getElementById('casinoHide100')?.checked;
    const hideEnd = document.getElementById('casinoHideEndless')?.checked;

    return base.filter((g) => {
      if (casino.bannedIds.has(g.id)) return false;
      if (hide100 && g.is100Percent) return false;
      if (hideEnd && g.isEndless) return false;
      if (gnF !== 'all' && !(g.genres || []).includes(gnF)) return false;
      if (lnF !== 'all' && !GT.gameLaunchersUnique(g).includes(lnF)) return false;
      if (tgF !== 'all' && !GT.extractTags(g.notes).includes(tgF)) return false;
      const price = GT.gameTotalPrice(g);
      if (prF === 'paid' && price <= 0) return false;
      if (prF === 'free' && price > 0) return false;
      if (lenF !== 'all') {
        const est = Number(g.estimatedHours) || 0;
        if (est <= 0) return false;
        if (lenF === 'short' && est >= 10) return false;
        if (lenF === 'med' && (est < 10 || est > 25)) return false;
        if (lenF === 'long' && (est <= 25 || est > 50)) return false;
        if (lenF === 'monster' && est <= 50) return false;
      }
      return true;
    });
  }

  function computeGameWeight(g) {
    const wm = casino.weightMode;
    if (wm === 'fair') return 1.0;
    let raw = 1.0;
    if (wm === 'moneypit') {
      const p = GT.gameTotalPrice(g);
      const h = Number(g.hours) || 0;
      if (p > 0) {
        const eph = h > 0 ? p / h : p;
        raw = 1.0 + Math.min(2.5, eph / 12.0);
      }
    } else if (wm === 'dust') {
      const lpTs = g.lastPlayed ? new Date(g.lastPlayed).getTime() : NaN;
      if (!Number.isFinite(lpTs)) {
        raw = 2.6;
      } else {
        const days = Math.max(0, (Date.now() - lpTs) / 86400000);
        raw = 1.0 + Math.min(2.5, days / 220.0);
      }
    } else if (wm === 'favs') {
      if (g.rating !== null && g.rating !== undefined) {
        raw = g.rating >= 9 ? 3.2 : (g.rating >= 7 ? 2.1 : 1.0);
      }
    } else if (wm === 'short') {
      const est = Number(g.estimatedHours) || 0;
      if (est > 0 && est <= 8) raw = 3.2;
      else if (est > 8 && est <= 18) raw = 2.2;
      else if (est > 18 && est <= 35) raw = 1.4;
      else raw = 1.0;
    }
    // Cap weight strictly between 1.0 and 3.5 so no single game ever dominates the wheel
    return Math.max(1.0, Math.min(3.5, raw));
  }

  function pickWeightedRandom(pool) {
    if (!pool.length) return null;
    const weights = pool.map((g) => computeGameWeight(g));
    const sum = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * sum;
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i];
      if (r <= 0) return pool[i];
    }
    return pool[pool.length - 1];
  }

  function buildWeightedSlices(gamesList) {
    const weights = gamesList.map((g) => computeGameWeight(g));
    const sum = Math.max(0.001, weights.reduce((a, b) => a + b, 0));
    let cur = 0;
    return gamesList.map((game, i) => {
      const span = (weights[i] / sum) * Math.PI * 2;
      const item = { game, weight: weights[i], startAngle: cur, endAngle: cur + span, color: WHEEL_PALETTE[i % WHEEL_PALETTE.length] };
      cur += span;
      return item;
    });
  }

  function getSliceIndexAtPointer(slices, angle) {
    if (!slices.length) return -1;
    // Pointer sits at 12 o'clock (-Math.PI / 2)
    const norm = ((-Math.PI / 2 - angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    for (let i = 0; i < slices.length; i++) {
      if (norm >= slices[i].startAngle && norm < slices[i].endAngle) return i;
    }
    return slices.length - 1;
  }

  /* ---------- Record Winner & Side Panels ---------- */
  function recordWinner(gameId, celebrate = true) {
    casino.winnerId = gameId;
    casino.finalists = [];
    if (gameId) {
      casino.history = [gameId, ...casino.history.filter((id) => id !== gameId)].slice(0, 5);
    }
    renderWinnerPanel(celebrate);
    renderHistoryAndBans();
    if (celebrate && gameId) {
      GT.audio.jackpot();
      fireConfetti();
    }
  }

  function renderWinnerPanel(reveal = false) {
    const panel = document.getElementById('casinoWinnerPanel');
    if (!panel) return;
    panel.classList.remove('reveal');

    // 3-Finalists Slot Machine selection state
    if (casino.finalists.length) {
      panel.innerHTML = `
        <div style="font-weight:800;font-size:.95rem;color:var(--gold);">🎰 ${esc(t('casino_finalists_pick'))}</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${casino.finalists.map((g) => `
            <div class="rank-row clickable-row" data-pick-finalist="${esc(g.id)}" style="padding:8px 10px;">
              ${GT.gameCoverSrc(g) ? `<img src="${esc(GT.gameCoverSrc(g))}" style="width:34px;height:44px;object-fit:cover;border-radius:5px;" alt="" />` : `<span>🎮</span>`}
              <div style="flex:1;min-width:0;">
                <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(g.title)}</div>
                <div class="small-text muted">${esc(GT.fmtHours(g.hours))}${g.estimatedHours ? ` · ~${g.estimatedHours} h HLTB` : ''} · ${g.rating ? g.rating + '/10' : t('lbl_unrated')}</div>
              </div>
              <button class="primary small" type="button">✓</button>
            </div>`).join('')}
        </div>
        <button class="warn small" id="btnSendFinalistsWheel" type="button">${esc(t('casino_send_to_wheel'))}</button>
      `;
      if (reveal) { void panel.offsetWidth; panel.classList.add('reveal'); }
      return;
    }

    const g = (GT.state.games || []).find((x) => x.id === casino.winnerId);
    if (!g) {
      panel.innerHTML = `<div class="muted small-text" style="text-align:center;padding:20px;">${esc(t('casino_winner_empty'))}</div>`;
      return;
    }

    const price = GT.gameTotalPrice(g);
    const cSrc = GT.gameCoverSrc(g);
    const relYr = GT.gameReleaseYear(g);
    panel.innerHTML = `
      <div class="small-text" style="color:var(--gold);font-weight:800;letter-spacing:.06em;text-transform:uppercase;">
        ${casino.mode === 'royale' && casino.brSurvivors.length === 1 ? esc(t('casino_br_winner')) : '🎉 JACKPOT'}
      </div>
      <div style="display:flex;gap:12px;align-items:center;">
        ${cSrc ? `<img class="dp-cover" src="${esc(cSrc)}" alt="" />` : `<div class="dp-cover">🎮</div>`}
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:5px;">
          <div style="font-weight:800;font-size:1.12rem;line-height:1.25;">${esc(g.title)}</div>
          <div class="inline-row" style="gap:5px;">
            <span class="badge-status status-${esc(g.status)}">${esc(GT.statusLabel(g.status))}</span>
            ${relYr ? `<span class="pill">📀 ${esc(relYr)}</span>` : ''}
            ${g.estimatedHours ? `<span class="pill">⏱️ ~${g.estimatedHours} h</span>` : ''}
          </div>
          <div class="small-text muted">
            ${esc(GT.fmtHours(g.hours))} · ${g.rating ? g.rating + '/10' : t('lbl_unrated')} · ${price > 0 ? `${price.toFixed(2)} ${esc(GT.currency())}` : t('lbl_free')}
          </div>
          <div class="small-text muted">${esc(GT.gameLaunchersUnique(g).join(', '))}</div>
        </div>
      </div>
      <div class="inline-row" style="gap:7px;">
        <button class="good" id="btnCasinoAcceptPlay" style="flex:1;" type="button">${esc(t('casino_accept_play'))}</button>
        <button class="warn small" id="btnCasinoNotToday" type="button">${esc(t('casino_not_today'))}</button>
        <button class="small ghost" id="btnCasinoShowLib" type="button">${esc(t('casino_show_lib'))}</button>
      </div>
    `;
    if (reveal) { void panel.offsetWidth; panel.classList.add('reveal'); }
  }

  function renderHistoryAndBans() {
    const hPanel = document.getElementById('casinoHistoryPanel');
    const hList = document.getElementById('casinoHistoryList');
    const byId = new Map((GT.state.games || []).map((g) => [g.id, g]));
    const validHist = casino.history.map((id) => byId.get(id)).filter(Boolean);
    if (validHist.length) {
      hPanel.style.display = 'flex';
      hList.innerHTML = validHist.map((g) =>
        `<button class="small ghost" data-recall-hist="${esc(g.id)}" type="button" style="border:1px solid var(--border);">🎮 ${esc(g.title.length > 22 ? g.title.slice(0, 21) + '…' : g.title)}</button>`
      ).join('');
    } else {
      hPanel.style.display = 'none';
    }

    const bPanel = document.getElementById('casinoBanPanel');
    const bList = document.getElementById('casinoBanList');
    const bannedGames = [...casino.bannedIds].map((id) => byId.get(id)).filter(Boolean);
    if (bannedGames.length) {
      bPanel.style.display = 'flex';
      bList.innerHTML = bannedGames.map((g) =>
        `<span class="ban-chip" data-unban-id="${esc(g.id)}" title="Click to restore">✕ ${esc(g.title)}</span>`
      ).join('');
    } else {
      bPanel.style.display = 'none';
    }
  }

  /* ---------- Visual Card Helper (Cover or Sleek Themed Typo Card) ---------- */
  function buildVisualCardInner(g, idx = 0) {
    const cSrc = GT.gameCoverSrc(g);
    if (cSrc) {
      return `<div class="slot-card" style="background-image:url('${GT.cssUrl(cSrc)}');"><div class="slot-card-lbl">${esc(g.title)}</div></div>`;
    }
    const bg = WHEEL_PALETTE[idx % WHEEL_PALETTE.length];
    return `<div class="slot-card-typo" style="background:linear-gradient(145deg, ${bg}44, #0d1320);">${esc(g.title)}</div>`;
  }

  /* ============================================================================
     MODE 1 & 4: DELUXE WHEEL + BATTLE ROYALE KNOCKOUT CANVAS
     ============================================================================ */
  function drawDeluxeWheel(canvas, slices, angle, bounce, isRoyale = false) {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const size = 350;
    const targetPx = Math.round(size * dpr);
    if (canvas.width !== targetPx || canvas.height !== targetPx) { canvas.width = targetPx; canvas.height = targetPx; }
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2, cy = size / 2;
    const outerR = size / 2 - 6;
    const wheelR = outerR - 14;

    // 1. Casino Brass / Gold Rim with Blinking Marquee Bulbs
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    const rimGrad = ctx.createRadialGradient(cx, cy, wheelR, cx, cy, outerR);
    rimGrad.addColorStop(0, isRoyale ? '#3f1520' : '#2b2416');
    rimGrad.addColorStop(1, isRoyale ? '#991b1b' : '#b48a28');
    ctx.fillStyle = rimGrad;
    ctx.fill();
    ctx.strokeStyle = isRoyale ? '#ef4444' : '#f5c542';
    ctx.lineWidth = 2;
    ctx.stroke();

    const bulbs = 24;
    for (let i = 0; i < bulbs; i++) {
      const a = (i / bulbs) * Math.PI * 2;
      const bx = cx + Math.cos(a) * (wheelR + 7);
      const by = cy + Math.sin(a) * (wheelR + 7);
      const lit = (i + Math.floor(casino.marqueePhase)) % 2 === 0;
      ctx.beginPath();
      ctx.arc(bx, by, lit ? 3.2 : 2.3, 0, Math.PI * 2);
      ctx.fillStyle = lit ? (isRoyale ? '#fca5a5' : '#fef08a') : 'rgba(255,255,255,.22)';
      ctx.fill();
    }

    // 2. Slices (Proportional to Weight!)
    if (!slices.length) {
      ctx.beginPath();
      ctx.arc(cx, cy, wheelR, 0, Math.PI * 2);
      ctx.fillStyle = '#182030';
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 13px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t('casino_no_pool'), cx, cy);
      ctx.restore();
      return;
    }

    const fontSize = slices.length > 16 ? 9.5 : (slices.length > 10 ? 10.5 : 11.5);
    const maxChars = slices.length > 16 ? 14 : 18;

    slices.forEach((sl) => {
      const s = angle + sl.startAngle;
      const e = angle + sl.endAngle;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, wheelR, s, e);
      ctx.closePath();
      ctx.fillStyle = sl.color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.38)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Label
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((s + e) / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#070b12';
      ctx.font = `800 ${fontSize}px system-ui`;
      const rawName = casino.blind ? '???' : sl.game.title;
      const lbl = rawName.length > maxChars ? rawName.slice(0, maxChars - 1) + '…' : rawName;
      ctx.fillText(lbl, wheelR - 14, 0);
      ctx.restore();

      // Physical perimeter pin at slice boundary
      const px = cx + Math.cos(s) * (wheelR - 4);
      const py = cy + Math.sin(s) * (wheelR - 4);
      ctx.beginPath();
      ctx.arc(px, py, 2.8, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    });

    // 3. Center Hub
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#0c1017';
    ctx.fill();
    ctx.strokeStyle = isRoyale ? '#ef4444' : '#f5c542';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = isRoyale ? '#fca5a5' : '#f5c542';
    ctx.font = '800 13px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isRoyale ? '💀' : '★', cx, cy + 1);

    // 4. Bouncing Casino Pointer at 12 o'clock
    ctx.save();
    ctx.translate(cx, 8);
    ctx.rotate(bounce);
    ctx.beginPath();
    ctx.moveTo(-11, -4);
    ctx.lineTo(11, -4);
    ctx.lineTo(0, 22);
    ctx.closePath();
    ctx.fillStyle = isRoyale ? '#ef4444' : '#f5c542';
    ctx.fill();
    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function refreshDeluxeWheelItems(forcedGames = null) {
    cancelCasinoAnims();
    const pool = forcedGames || getCasinoPool();
    const maxSegs = parseInt(document.getElementById('casinoSegSel')?.value, 10) || 8;
    const picked = forcedGames
      ? [...forcedGames]
      : [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(maxSegs, pool.length));
    casino.wheelItems = buildWeightedSlices(picked);
  }

  function spinDeluxeWheel(isRoyale = false, onFinish = null) {
    GT.audio.ensure();
    if (casino.spinning) return;
    if (!casino.wheelItems.length) { GT.showToast(t('casino_no_pool')); return; }

    casino.spinning = true;
    const startA = casino.wheelAngle;
    // Extra suspense spins + random landing angle
    const spins = isRoyale ? (4 + Math.random() * 2) : (6 + Math.random() * 3.5);
    const targetA = startA + spins * Math.PI * 2 + Math.random() * Math.PI * 2;
    const duration = isRoyale ? 2600 : 4100;
    const t0 = performance.now();
    let lastIdx = getSliceIndexAtPointer(casino.wheelItems, casino.wheelAngle);
    const canvas = document.getElementById('casinoWheelCanvas');

    function frame(now) {
      if (!casino.spinning) return;
      const p = Math.min(1, (now - t0) / duration);
      // Quintic ease-out for long dramatic suspense slowdown near stop
      const ease = 1 - Math.pow(1 - p, 5);
      casino.wheelAngle = startA + (targetA - startA) * ease;
      casino.marqueePhase += 0.16;

      const curIdx = getSliceIndexAtPointer(casino.wheelItems, casino.wheelAngle);
      if (curIdx !== lastIdx && curIdx >= 0) {
        lastIdx = curIdx;
        casino.pointerBounce = -0.42; // Deflect pointer as pin passes
        GT.audio.tick(820 + (1 - p) * 260);
      }
      casino.pointerBounce *= 0.80; // Spring back smoothly

      drawDeluxeWheel(canvas, casino.wheelItems, casino.wheelAngle, casino.pointerBounce, isRoyale);

      if (p < 1) {
        casino.rafId = requestAnimationFrame(frame);
      } else {
        casino.spinning = false;
        casino.rafId = null;
        casino.pointerBounce = 0;
        drawDeluxeWheel(canvas, casino.wheelItems, casino.wheelAngle, 0, isRoyale);
        const winIdx = getSliceIndexAtPointer(casino.wheelItems, casino.wheelAngle);
        const landed = casino.wheelItems[winIdx]?.game || null;
        if (onFinish) onFinish(landed);
        else if (landed) recordWinner(landed.id, true);
      }
    }
    casino.rafId = requestAnimationFrame(frame);
  }

  /* ============================================================================
     MODE 2: SLOT MACHINE (1 Jackpot Winner OR 3 Finalists)
     ============================================================================ */
  function runSlotMachine() {
    GT.audio.ensure();
    cancelCasinoAnims();
    const pool = getCasinoPool();
    if (!pool.length) { GT.showToast(t('casino_no_pool')); return; }

    let targets = [];
    if (casino.slotSubMode === 'three' && pool.length >= 3) {
      const rem = [...pool];
      for (let i = 0; i < 3; i++) {
        const chosen = pickWeightedRandom(rem);
        targets.push(chosen);
        const idx = rem.findIndex((x) => x.id === chosen.id);
        if (idx >= 0) rem.splice(idx, 1);
      }
    } else {
      const win = pickWeightedRandom(pool);
      targets = [win, win, win];
    }

    casino.spinning = true;
    const reels = [0, 1, 2].map((i) => document.getElementById(`slotReel${i}`));
    reels.forEach((r) => { if (r) { r.className = 'slot-reel spinning'; } });

    const lockTimes = [1100, 1850, 2650];
    const startMs = performance.now();
    const reelNodes = reels.map((el) => {
      if (!el) return null;
      el.innerHTML = '<div class="slot-card"><div class="slot-card-lbl"></div></div>';
      const card = el.firstElementChild;
      const lbl = card.firstElementChild;
      return { card, lbl };
    });
    const paintReel = (node, g, colorIdx) => {
      if (!node || !g) return;
      if (casino.blind) {
        const bg = WHEEL_PALETTE[colorIdx % WHEEL_PALETTE.length];
        node.card.className = 'slot-card-typo';
        node.card.style.backgroundImage = '';
        node.card.style.background = `linear-gradient(145deg, ${bg}33, #0d1320)`;
        node.lbl.className = '';
        node.lbl.textContent = '???';
        return;
      }
      const cSrc = GT.gameCoverSrc(g);
      if (cSrc) {
        node.card.className = 'slot-card';
        node.card.style.background = '';
        node.card.style.backgroundImage = `url('${GT.cssUrl(cSrc)}')`;
        node.lbl.className = 'slot-card-lbl';
        node.lbl.textContent = g.title;
      } else {
        const bg = WHEEL_PALETTE[colorIdx % WHEEL_PALETTE.length];
        node.card.className = 'slot-card-typo';
        node.card.style.backgroundImage = '';
        node.card.style.background = `linear-gradient(145deg, ${bg}44, #0d1320)`;
        node.lbl.className = '';
        node.lbl.textContent = g.title;
      }
    };

    function spinTick() {
      if (!casino.spinning) return;
      const elapsed = performance.now() - startMs;
      let anySpinning = false;
      for (let i = 0; i < 3; i++) {
        const el = reels[i];
        if (!el) continue;
        if (elapsed < lockTimes[i]) {
          anySpinning = true;
          const rnd = pool[Math.floor(Math.random() * pool.length)];
          paintReel(reelNodes[i], rnd, Math.floor(Math.random() * 12));
        } else if (!el.classList.contains('locked')) {
          el.className = 'slot-reel locked';
          el.innerHTML = buildVisualCardInner(targets[i], i * 3);
          GT.audio.reelLock(i);
        }
      }
      if (anySpinning) {
        GT.audio.tick(520 + Math.random() * 160);
        casino.timers.push(setTimeout(spinTick, 85));
      } else {
        casino.spinning = false;
        if (casino.slotSubMode === 'three' && pool.length >= 3) {
          casino.finalists = targets;
          casino.winnerId = null;
          renderWinnerPanel(true);
          GT.audio.jackpot();
        } else {
          recordWinner(targets[0].id, true);
        }
      }
    }
    spinTick();
  }

  /* ============================================================================
     MODE 3: MYSTERY CARDS (3 or 5 3D-Flip Cards, auto-reduced if small pool)
     ============================================================================ */
  function dealMysteryCards() {
    cancelCasinoAnims();
    const pool = getCasinoPool();
    const n = Math.min(casino.cardCount, pool.length);
    const rem = [...pool];
    const dealt = [];
    for (let i = 0; i < n; i++) {
      const pick = pickWeightedRandom(rem);
      if (!pick) break;
      dealt.push(pick);
      rem.splice(rem.findIndex((x) => x.id === pick.id), 1);
    }
    casino.cardsDealt = dealt;
    casino.cardsPickedIdx = -1;
    renderCasinoTable();
  }

  function flipMysteryCard(idx) {
    if (casino.cardsPickedIdx !== -1 || !casino.cardsDealt[idx]) return;
    GT.audio.ensure();
    casino.cardsPickedIdx = idx;
    GT.audio.cardFlip();
    const pickedEl = document.querySelector(`[data-mcard-idx="${idx}"]`);
    if (pickedEl) pickedEl.classList.add('flipped', 'picked');
    recordWinner(casino.cardsDealt[idx].id, true);

    // Reveal the other cards semi-transparently after 650ms so you see what you missed!
    casino.timers.push(setTimeout(() => {
      document.querySelectorAll('[data-mcard-idx]').forEach((el) => {
        const i = Number(el.getAttribute('data-mcard-idx'));
        if (i !== idx) {
          el.classList.add('flipped', 'missed');
        }
      });
    }, 650));
  }

  /* ============================================================================
     MODE 4: BATTLE ROYALE KNOCKOUT
     ============================================================================ */
  function initBattleRoyale() {
    cancelCasinoAnims();
    const pool = getCasinoPool();
    const maxSegs = Math.min(12, Math.max(4, parseInt(document.getElementById('casinoSegSel')?.value, 10) || 8));
    casino.brSurvivors = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(maxSegs, pool.length));
    casino.brEliminated = [];
    casino.wheelItems = buildWeightedSlices(casino.brSurvivors);
    renderCasinoTable();
  }

  function spinBattleRoyaleStep(autoContinue = false, fromAutoTimer = false) {
    if (casino.spinning || (casino.brAutoRunning && !fromAutoTimer)) return;
    if (casino.brSurvivors.length < 2) { GT.showToast(t('casino_br_need2')); return; }
    casino.brAutoRunning = autoContinue;
    const bSpin = document.getElementById('btnBrSpin');
    const bAuto = document.getElementById('btnBrAuto');
    if (bSpin) bSpin.disabled = true;
    if (bAuto) bAuto.disabled = true;
    casino.wheelItems = buildWeightedSlices(casino.brSurvivors);
    spinDeluxeWheel(true, (eliminatedGame) => {
      if (!eliminatedGame) return;
      GT.audio.elimBuzz();
      casino.brEliminated.push(eliminatedGame);
      casino.brSurvivors = casino.brSurvivors.filter((g) => g.id !== eliminatedGame.id);
      casino.wheelItems = buildWeightedSlices(casino.brSurvivors);

      if (casino.brSurvivors.length === 1) {
        casino.brAutoRunning = false;
        const champ = casino.brSurvivors[0];
        renderCasinoTable();
        recordWinner(champ.id, true);
      } else {
        renderCasinoTable();
        if (casino.brAutoRunning) {
          casino.timers.push(setTimeout(() => spinBattleRoyaleStep(true, true), 950));
        }
      }
    });
  }

  /* ============================================================================
     MODE 5: 3D DICE (QUICK ROLL)
     ============================================================================ */
  function runCasinoDice() {
    GT.audio.ensure();
    cancelCasinoAnims();
    const pool = getCasinoPool();
    if (!pool.length) { GT.showToast(t('casino_no_pool')); return; }
    const winner = pickWeightedRandom(pool);
    casino.spinning = true;
    const face = (cls, pips) => `<div class="dice-face ${cls}">${Array.from({ length: 9 }, (_, i) => pips.includes(i + 1) ? '<span class="dice-pip"></span>' : '<span></span>').join('')}</div>`;
    const arena = document.getElementById('casinoDiceArena');
    if (arena) {
      arena.innerHTML = `
        <div class="dice-stage">
          <div class="dice-arena"><div class="dice-shadow"></div><div class="dice-arc"><div class="dice-cube">
            ${face('f1',[5])}${face('f2',[1,9])}${face('f3',[1,5,9])}${face('f4',[1,3,7,9])}${face('f5',[1,3,5,7,9])}${face('f6',[1,3,4,6,7,9])}
          </div></div></div>
          <div class="dice-ticker" id="casinoDiceTicker">...</div>
        </div>`;
    }
    [90,220,380,560,760,980,1240,1520,1820,2060].forEach((ms, i) => {
      casino.timers.push(setTimeout(() => {
        if (!casino.spinning) return;
        GT.audio.diceClack(1 - i * 0.05);
        const tk = document.getElementById('casinoDiceTicker');
        if (tk) tk.textContent = casino.blind ? '???' : pool[Math.floor(Math.random() * pool.length)].title;
      }, ms));
    });
    casino.timers.push(setTimeout(() => {
      casino.spinning = false;
      const tk = document.getElementById('casinoDiceTicker');
      if (tk) tk.textContent = `🎉 ${winner.title}`;
      recordWinner(winner.id, true);
    }, 2200));
  }

  /* ============================================================================
     RENDER CASINO TABLE & FULL VIEW
     ============================================================================ */
  function renderCasinoTable() {
    const area = document.getElementById('casinoTableArea');
    const segWrap = document.getElementById('casinoSegWrap');
    if (!area) return;
    if (segWrap) segWrap.style.display = (casino.mode === 'wheel' || casino.mode === 'royale') ? 'inline-flex' : 'none';

    const pool = getCasinoPool();
    document.getElementById('casinoPoolBadge').textContent = `${pool.length} ${t('kpi_games')}`;

    if (casino.mode === 'wheel') {
      const idSet = new Set(pool.map((g) => g.id));
      if (!casino.wheelItems.length || casino.wheelItems.some((sl) => !idSet.has(sl.game.id))) {
        refreshDeluxeWheelItems();
      } else {
        // Re-apply current weights live
        casino.wheelItems = buildWeightedSlices(casino.wheelItems.map((sl) => sl.game));
      }
      area.innerHTML = `
        <div class="casino-wheel-wrap"><canvas id="casinoWheelCanvas" width="350" height="350"></canvas></div>
        <div class="inline-row">
          <button class="primary" id="btnCasinoSpinWheel" type="button" style="padding:9px 22px;font-size:.92rem;">${esc(t('casino_spin'))}</button>
          <button class="small" id="btnCasinoNewMix" type="button">${esc(t('casino_new_mix'))}</button>
        </div>`;
      drawDeluxeWheel(document.getElementById('casinoWheelCanvas'), casino.wheelItems, casino.wheelAngle, 0, false);
      document.getElementById('btnCasinoSpinWheel').onclick = () => spinDeluxeWheel(false);
      document.getElementById('btnCasinoNewMix').onclick = () => { refreshDeluxeWheelItems(); renderCasinoTable(); };
    }
    else if (casino.mode === 'slots') {
      const sample = [0, 1, 2].map((i) => pool[i % Math.max(1, pool.length)]);
      area.innerHTML = `
        <div class="inline-row">
          <button class="small ${casino.slotSubMode === 'single' ? 'active-chip' : ''}" data-slot-sub="single" type="button">${esc(t('casino_slot_single'))}</button>
          <button class="small ${casino.slotSubMode === 'three' ? 'active-chip' : ''}" data-slot-sub="three" type="button">${esc(t('casino_slot_three'))}</button>
        </div>
        <div class="slot-machine">
          <div class="slot-marquee">★ ★ ★ GAMETRACKER JACKPOT ★ ★ ★</div>
          <div class="slot-reels">
            <div class="slot-reel" id="slotReel0">${casino.blind ? '<div class="slot-card-typo">???</div>' : (sample[0] ? buildVisualCardInner(sample[0], 0) : '<span class="muted">?</span>')}</div>
            <div class="slot-reel" id="slotReel1">${casino.blind ? '<div class="slot-card-typo">???</div>' : (sample[1] ? buildVisualCardInner(sample[1], 3) : '<span class="muted">?</span>')}</div>
            <div class="slot-reel" id="slotReel2">${casino.blind ? '<div class="slot-card-typo">???</div>' : (sample[2] ? buildVisualCardInner(sample[2], 6) : '<span class="muted">?</span>')}</div>
          </div>
        </div>
        <button class="primary" id="btnSlotPull" type="button" style="padding:10px 26px;font-size:.94rem;">${esc(t('casino_pull_lever'))}</button>`;
      document.getElementById('btnSlotPull').onclick = runSlotMachine;
      area.querySelectorAll('[data-slot-sub]').forEach((b) => {
        b.onclick = () => { casino.slotSubMode = b.getAttribute('data-slot-sub'); renderCasinoTable(); };
      });
    }
    else if (casino.mode === 'cards') {
      const poolIds = new Set(pool.map((g) => g.id));
      if (casino.cardsDealt.length && casino.cardsDealt.some((g) => !poolIds.has(g.id))) {
        casino.cardsDealt = [];
        casino.cardsPickedIdx = -1;
      }
      if (!casino.cardsDealt.length) {
        const n = Math.min(casino.cardCount, pool.length);
        const rem = [...pool];
        casino.cardsDealt = [];
        for (let i = 0; i < n; i++) {
          const p = pickWeightedRandom(rem);
          if (!p) break;
          casino.cardsDealt.push(p);
          rem.splice(rem.findIndex((x) => x.id === p.id), 1);
        }
        casino.cardsPickedIdx = -1;
      }
      area.innerHTML = `
        <div class="inline-row">
          <button class="small ${casino.cardCount === 3 ? 'active-chip' : ''}" data-card-cnt="3" type="button">${esc(t('casino_cards_3'))}</button>
          <button class="small ${casino.cardCount === 5 ? 'active-chip' : ''}" data-card-cnt="5" type="button">${esc(t('casino_cards_5'))}</button>
          <button class="primary small" id="btnDealCards" type="button">${esc(t('casino_cards_deal'))}</button>
        </div>
        <div class="small-text muted" style="text-align:center;">${esc(t('casino_cards_hint'))}</div>
        ${casino.cardsDealt.length ? `
          <div class="mystery-cards-row">
            ${casino.cardsDealt.map((g, i) => `
              <div class="mcard ${casino.cardsPickedIdx === i ? 'flipped picked' : (casino.cardsPickedIdx !== -1 ? 'flipped missed' : '')}" data-mcard-idx="${i}">
                <div class="mcard-inner">
                  <div class="mcard-face mcard-front"><span class="qmark">?</span><span class="small-text muted">#${i + 1}</span></div>
                  <div class="mcard-face mcard-back">${buildVisualCardInner(g, i * 2)}</div>
                </div>
              </div>`).join('')}
          </div>` : `<div class="muted small-text">${esc(t('casino_no_pool'))}</div>`}`;
      document.getElementById('btnDealCards').onclick = dealMysteryCards;
      area.querySelectorAll('[data-card-cnt]').forEach((b) => {
        b.onclick = () => { casino.cardCount = Number(b.getAttribute('data-card-cnt')); dealMysteryCards(); };
      });
      area.querySelectorAll('[data-mcard-idx]').forEach((c) => {
        c.onclick = () => flipMysteryCard(Number(c.getAttribute('data-mcard-idx')));
      });
    }
    else if (casino.mode === 'royale') {
      const allValidIds = new Set((GT.state.games || []).map((g) => g.id));
      if (casino.brSurvivors.some((g) => !allValidIds.has(g.id)) || casino.brEliminated.some((g) => !allValidIds.has(g.id))) {
        casino.brSurvivors = [];
        casino.brEliminated = [];
      }
      if (!casino.brSurvivors.length && !casino.brEliminated.length && pool.length >= 2) {
        const maxSegs = Math.min(12, Math.max(4, parseInt(document.getElementById('casinoSegSel')?.value, 10) || 8));
        casino.brSurvivors = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(maxSegs, pool.length));
        casino.wheelItems = buildWeightedSlices(casino.brSurvivors);
      }
      if (casino.brSurvivors.length < 2 && casino.brEliminated.length === 0) {
        area.innerHTML = `<div class="muted" style="text-align:center;padding:30px;">${esc(t('casino_br_need2'))}</div>`;
        return;
      }
      casino.wheelItems = buildWeightedSlices(casino.brSurvivors);
      area.innerHTML = `
        <div class="small-text" style="font-weight:700;color:${casino.brSurvivors.length === 1 ? 'var(--gold)' : '#fca5a5'};">
          ${casino.brSurvivors.length === 1 ? esc(t('casino_br_winner')) : esc(t('casino_br_survivors', { n: casino.brSurvivors.length }))}
        </div>
        <div class="casino-wheel-wrap"><canvas id="casinoWheelCanvas" width="350" height="350"></canvas></div>
        <div class="inline-row">
          <button class="danger" id="btnBrSpin" ${(casino.brSurvivors.length < 2 || casino.brAutoRunning) ? 'disabled' : ''} type="button">${esc(t('casino_br_spin'))}</button>
          <button class="warn small" id="btnBrAuto" ${(casino.brSurvivors.length < 2 || casino.brAutoRunning) ? 'disabled' : ''} type="button">${esc(t('casino_br_auto'))}</button>
          <button class="small" id="btnBrReset" type="button">${esc(t('casino_br_reset'))}</button>
        </div>
        ${casino.brEliminated.length ? `<div class="br-status-bar">${casino.brEliminated.map((g) => `<span class="br-elim-chip">💀 ${esc(g.title)}</span>`).join('')}</div>` : ''}`;
      drawDeluxeWheel(document.getElementById('casinoWheelCanvas'), casino.wheelItems, casino.wheelAngle, 0, true);
      document.getElementById('btnBrSpin').onclick = () => spinBattleRoyaleStep(false);
      document.getElementById('btnBrAuto').onclick = () => spinBattleRoyaleStep(true);
      document.getElementById('btnBrReset').onclick = initBattleRoyale;
    }
    else if (casino.mode === 'dice') {
      area.innerHTML = `
        <div id="casinoDiceArena" style="min-height:160px;display:flex;align-items:center;justify-content:center;">
          <div style="font-size:4.2rem;">🎲</div>
        </div>
        <button class="primary" id="btnCasinoDiceRoll" type="button" style="padding:10px 26px;font-size:.94rem;">${esc(t('casino_dice_roll'))}</button>`;
      document.getElementById('btnCasinoDiceRoll').onclick = runCasinoDice;
    }
  }

  function populateCasinoFilterSelects() {
    const games = GT.state.games || [];
    const genres = [...new Set(games.flatMap((g) => g.genres || []))].sort((a, b) => a.localeCompare(b));
    const launchers = GT.getAllLaunchers();
    const tags = [...new Set(games.flatMap((g) => GT.extractTags(g.notes)))].sort((a, b) => a.localeCompare(b));

    const fill = (id, allLbl, arr) => {
      const sel = document.getElementById(id);
      if (!sel) return;
      const prev = sel.value || 'all';
      sel.innerHTML = `<option value="all">${esc(allLbl)}</option>` + arr.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
      if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
      GT.syncCombo && GT.syncCombo(sel);
    };
    fill('casinoGenreSel', t('opt_all_genres'), genres);
    fill('casinoLauncherSel', t('opt_all_launchers'), launchers);
    fill('casinoTagSel', '#Tags (All)', tags);
  }

  function renderManualPickerList(q = '') {
    const s = q.trim().toLowerCase();
    const games = [...(GT.state.games || [])].filter((g) => !s || String(g.title || '').toLowerCase().includes(s)).sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
    document.getElementById('casinoManualList').innerHTML = games.map((g) => `
      <label class="rank-row" style="cursor:pointer;">
        <input type="checkbox" data-cman-id="${esc(g.id)}" ${casino.manualIds.has(g.id) ? 'checked' : ''} />
        <span class="rank-title">${esc(g.title)}</span>
        <span class="rank-sub">${esc(GT.statusLabel(g.status))}${g.estimatedHours ? ` · ~${g.estimatedHours} h` : ''}</span>
      </label>`).join('');
  }

  function renderCasinoView() {
    casino.confetti = GT.state.desktopSettings?.casinoConfettiEnabled !== false;
    document.getElementById('casinoConfettiChk').checked = casino.confetti;
    document.getElementById('casinoBlindChk').checked = casino.blind;
    document.getElementById('btnCasinoSound').textContent = GT.state.soundEnabled ? '🔊' : '🔇';

    const pools = [
      ['backlog', t('casino_pool_backlog')],
      ['unplayed', t('casino_pool_unplayed')],
      ['active', t('casino_pool_active')],
      ['all', t('casino_pool_all')],
      ['filter', t('casino_pool_filter')],
      ['manual', `${t('casino_pool_manual')} (${casino.manualIds.size})`],
    ];
    document.getElementById('casinoPoolRow').innerHTML =
      pools.map(([id, lbl]) => `<button class="small ${casino.pool === id ? 'active-chip' : ''}" data-cpool="${id}" type="button">${esc(lbl)}</button>`).join('') +
      `<button class="small ghost" id="btnOpenCasinoManual" type="button" style="margin-left:auto;">${esc(t('casino_pick_manual'))}</button>`;

    populateCasinoFilterSelects();
    renderCasinoTable();
    renderWinnerPanel(false);
    renderHistoryAndBans();
  }
  GT.renderCasinoView = renderCasinoView;

  /* ---------- Event Wiring ---------- */
  document.getElementById('casinoModeTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-casino-mode]');
    if (!b) return;
    cancelCasinoAnims();
    casino.mode = b.getAttribute('data-casino-mode');
    casino.cardsDealt = [];
    casino.brSurvivors = [];
    casino.brEliminated = [];
    document.querySelectorAll('#casinoModeTabs button').forEach((x) => x.classList.toggle('active', x === b));
    renderCasinoTable();
  });

  document.getElementById('casinoPoolRow').addEventListener('click', (e) => {
    if (e.target.closest('#btnOpenCasinoManual')) {
      document.getElementById('casinoManualSearch').value = '';
      renderManualPickerList('');
      GT.openModal('casinoManualModal');
      return;
    }
    const b = e.target.closest('[data-cpool]');
    if (!b) return;
    cancelCasinoAnims();
    casino.pool = b.getAttribute('data-cpool');
    casino.wheelItems = [];
    casino.cardsDealt = [];
    casino.brSurvivors = [];
    casino.brEliminated = [];
    if (casino.pool === 'manual' && casino.manualIds.size < 2) {
      document.getElementById('casinoManualSearch').value = '';
      renderManualPickerList('');
      GT.openModal('casinoManualModal');
    }
    renderCasinoView();
  });

  document.getElementById('casinoWeightSel').onchange = (e) => {
    casino.weightMode = e.target.value;
    renderCasinoTable();
  };
  ['casinoLengthSel', 'casinoGenreSel', 'casinoLauncherSel', 'casinoPriceSel', 'casinoTagSel', 'casinoHide100', 'casinoHideEndless', 'casinoSegSel']
    .forEach((id) => document.getElementById(id).addEventListener('change', () => {
      cancelCasinoAnims();
      casino.wheelItems = [];
      casino.cardsDealt = [];
      casino.brSurvivors = [];
      casino.brEliminated = [];
      renderCasinoTable();
    }));

  document.getElementById('casinoBlindChk').onchange = (e) => { casino.blind = e.target.checked; renderCasinoTable(); };
  GT.syncCasinoControlsFromState = () => {
    casino.confetti = GT.state.desktopSettings?.casinoConfettiEnabled !== false;
    const cChk = document.getElementById('casinoConfettiChk');
    if (cChk) cChk.checked = casino.confetti;
    const sBtn = document.getElementById('btnCasinoSound');
    if (sBtn) sBtn.textContent = GT.state.soundEnabled !== false ? '🔊' : '🔇';
  };

  document.getElementById('casinoConfettiChk').onchange = async (e) => {
    casino.confetti = e.target.checked;
    GT.state.desktopSettings.casinoConfettiEnabled = casino.confetti;
    const dsChk = document.getElementById('dsCasinoConfetti');
    if (dsChk) dsChk.checked = casino.confetti;
    if (!GT.demoMode) await window.pywebview.api.save_desktop_settings({ casinoConfettiEnabled: casino.confetti });
  };
  document.getElementById('btnCasinoSound').onclick = async () => {
    GT.state.soundEnabled = !(GT.state.soundEnabled !== false);
    if (!GT.demoMode) await window.pywebview.api.update_app_prefs({ soundEnabled: GT.state.soundEnabled });
    document.getElementById('btnCasinoSound').textContent = GT.state.soundEnabled ? '🔊' : '🔇';
    const setSnd = document.getElementById('setSoundEnabled');
    if (setSnd) setSnd.checked = GT.state.soundEnabled;
  };

  // Winner Panel Actions (Accept & Play, Not Today, Show in Library, 3 Finalists)
  document.getElementById('casinoWinnerPanel').addEventListener('click', async (e) => {
    const finRow = e.target.closest('[data-pick-finalist]');
    if (finRow) {
      recordWinner(finRow.getAttribute('data-pick-finalist'), true);
      return;
    }
    if (e.target.closest('#btnSendFinalistsWheel') && casino.finalists.length) {
      const trio = [...casino.finalists];
      casino.finalists = [];
      casino.mode = 'wheel';
      document.querySelectorAll('#casinoModeTabs button').forEach((x) => x.classList.toggle('active', x.getAttribute('data-casino-mode') === 'wheel'));
      refreshDeluxeWheelItems(trio);
      renderCasinoTable();
      renderWinnerPanel(false);
      spinDeluxeWheel(false);
      return;
    }
    if (e.target.closest('#btnCasinoAcceptPlay') && casino.winnerId) {
      const g = GT.state.games.find((x) => x.id === casino.winnerId);
      if (g) {
        if (GT.demoMode) {
          g.status = 'Active'; g.completedAt = ''; g.lastPlayed = GT.todayISO();
          if (GT.jumpToGameInLibrary) await GT.jumpToGameInLibrary(g.id);
          else { GT.selectedGameId = g.id; GT.switchView('library'); }
          GT.showToast(t('toast_accept_play', { t: g.title }));
          return;
        }
        if (window.pywebview?.api?.patch_game) {
          await window.pywebview.api.patch_game(g.id, { status: 'Active', completedAt: '', lastPlayed: GT.todayISO(), updatedAt: Date.now() });
        } else {
          await window.pywebview.api.upsert_game({ ...g, status: 'Active', completedAt: '', lastPlayed: GT.todayISO(), updatedAt: Date.now() });
        }
        await GT.reloadState();
        if (GT.jumpToGameInLibrary) await GT.jumpToGameInLibrary(g.id);
        else { GT.selectedGameId = g.id; GT.switchView('library'); }
        GT.showToast(t('toast_accept_play', { t: g.title }));
      }
      return;
    }
    if (e.target.closest('#btnCasinoShowLib') && casino.winnerId) {
      if (GT.jumpToGameInLibrary) await GT.jumpToGameInLibrary(casino.winnerId);
      else { GT.selectedGameId = casino.winnerId; GT.switchView('library'); }
      return;
    }
    if (e.target.closest('#btnCasinoNotToday') && casino.winnerId) {
      casino.bannedIds.add(casino.winnerId);
      casino.winnerId = null;
      casino.wheelItems = [];
      casino.cardsDealt = [];
      casino.brSurvivors = [];
      casino.brEliminated = [];
      renderCasinoView();
    }
  });

  // History & Session Ban List
  document.getElementById('casinoHistoryList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-recall-hist]');
    if (!b) return;
    casino.finalists = [];
    casino.winnerId = b.getAttribute('data-recall-hist');
    renderWinnerPanel(false);
  });
  document.getElementById('casinoBanList').addEventListener('click', (e) => {
    const c = e.target.closest('[data-unban-id]');
    if (!c) return;
    casino.bannedIds.delete(c.getAttribute('data-unban-id'));
    casino.wheelItems = [];
    casino.cardsDealt = [];
    casino.brSurvivors = [];
    casino.brEliminated = [];
    renderCasinoView();
  });
  document.getElementById('btnCasinoClearBans').onclick = () => {
    casino.bannedIds.clear();
    casino.wheelItems = [];
    casino.cardsDealt = [];
    casino.brSurvivors = [];
    casino.brEliminated = [];
    renderCasinoView();
  };

  // Manual Candidate Picker Modal
  document.getElementById('casinoManualSearch').oninput = (GT.debounce ? GT.debounce((e) => renderManualPickerList(e.target.value), 90) : ((e) => renderManualPickerList(e.target.value)));
  document.getElementById('casinoManualList').addEventListener('change', (e) => {
    const chk = e.target.closest('[data-cman-id]');
    if (!chk) return;
    const id = chk.getAttribute('data-cman-id');
    if (chk.checked) casino.manualIds.add(id);
    else casino.manualIds.delete(id);
    casino.pool = 'manual';
    casino.wheelItems = [];
    casino.cardsDealt = [];
    casino.brSurvivors = [];
    casino.brEliminated = [];
    renderCasinoView();
  });
  document.getElementById('btnCasinoManualClear').onclick = () => {
    casino.manualIds.clear();
    renderManualPickerList(document.getElementById('casinoManualSearch').value);
    renderCasinoView();
  };
})();
