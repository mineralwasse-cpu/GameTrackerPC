(() => {
  'use strict';

  const GT = window.GT;
  const esc = GT.esc;
  const COLORS = ['#4f8cff', '#2ecc71', '#f59e0b', '#e74c3c', '#a855f7', '#06b6d4', '#ec4899', '#84cc16'];
  const DAYS_SHORT_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const DAYS_SHORT_DE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const MONTHS_SHORT_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_SHORT_DE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  const getDaysShort = () => (GT.isDe() ? DAYS_SHORT_DE : DAYS_SHORT_EN);
  const getMonthsShort = () => (GT.isDe() ? MONTHS_SHORT_DE : MONTHS_SHORT_EN);
  const getStorageLabel = (mode) => {
    const de = GT.isDe();
    if (mode === 'standard') return 'Standard';
    if (mode === 'portable') return 'Portable';
    if (mode === 'custom') return de ? 'Eigener Ordner' : 'Custom Folder';
    return mode || 'Standard';
  };

  let activeAnTab = 'overview';
  let selectedHeatmapYear = new Date().getFullYear();
  let selectedWrappedYear = new Date().getFullYear();
  let yoyYearA = new Date().getFullYear();
  let yoyYearB = new Date().getFullYear() - 1;
  let selectedDayFilter = null;
  let lastFilteredSessions = [];
  let timelineLimit = 250;
  let galleryLimit = 60;
  let galleryLoadSeq = 0;
  let mediaBySession = new Map();
  let galleryItems = [];
  let activeLightboxItem = null;
  let exeModalGames = [];
  let exeModalList = [];
  let scannerItems = [];
  let lastStorageInfo = null;
  let lastWrappedSummary = null;
  let ignoredProcsArr = [];
  let savedBadgeTimer = null;
  let settingsLoaded = false;
  let activeSettingsTab = 'appearance';
  let lastLiveGameId = null;
  let _lastStatusBarSig = '';
  let _statusPollBusy = false;

  const fmtHours = (min) => { if (GT.state.desktopSettings?.playtimeFormat === 'hm') return GT.fmtHours((min || 0) / 60); const h = (min || 0) / 60; return h >= 10 ? `${h.toFixed(1)} h` : `${h.toFixed(2)} h`; };
  const fmtDur = (min) => { const m = Math.round(min); if (m < 60) return `${m} ${GT.isDe() ? 'Min.' : 'min'}`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h} h ${r} m` : `${h} h`; };
  const getMondayIdx = (d) => (d.getDay() + 6) % 7;
  const dateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  let _enrichedCacheKey = null;
  let _enrichedCacheVal = null;
  function getEnrichedSessions() {
    const games = GT.state.games || [];
    const rawSess = GT.state.sessions || [];
    if (
      _enrichedCacheKey
      && _enrichedCacheKey.demo === Boolean(GT.demoMode)
      && _enrichedCacheKey.games === games
      && _enrichedCacheKey.sess === rawSess
      && _enrichedCacheKey.mediaSize === mediaBySession.size
    ) {
      return _enrichedCacheVal;
    }
    const gameMap = new Map(games.map((g) => [g.id, g]));
    const raw = rawSess;
    const out = raw.map((s) => {
      const startDt = new Date(s.start);
      const endDt = new Date(s.end || s.start);
      if (isNaN(startDt.getTime())) return null;
      const g = gameMap.get(s.gameId);
      return {
        ...s, startDt, endDt, dayKey: dateKey(startDt),
        year: startDt.getFullYear(), month: startDt.getMonth(),
        weekday: getMondayIdx(startDt), hour: startDt.getHours(),
        durationMin: Math.max(1, Number(s.durationMin) || 1),
        gameTitle: g?.title || s.gameTitle || 'Unknown',
        primaryGenre: g?.genres?.[0] || 'Uncategorized',
        launchers: g?.copies?.length ? [...new Set(g.copies.map((c) => c.platform || 'Unknown'))] : ['Unknown'],
        mediaCount: mediaBySession.get(s.id) || 0,
      };
    }).filter(Boolean);
    _enrichedCacheKey = { demo: Boolean(GT.demoMode), games, sess: rawSess, mediaSize: mediaBySession.size };
    _enrichedCacheVal = out;
    return out;
  }

  function applyAnFilters(all) {
    const range = document.getElementById('anRange').value;
    const gameId = document.getElementById('anGame').value;
    const genre = document.getElementById('anGenre').value;
    const launcher = document.getElementById('anLauncher').value;
    const dayType = document.getElementById('anDayType').value;
    const now = new Date(), todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let minT = null, maxT = null;
    if (range === 'today') minT = todayStart.getTime();
    else if (range === 'week') { const m = new Date(todayStart); m.setDate(m.getDate() - getMondayIdx(todayStart)); minT = m.getTime(); }
    else if (range === '30d') minT = todayStart.getTime() - 29 * 86400000;
    else if (range === 'thisYear') { minT = new Date(now.getFullYear(), 0, 1).getTime(); maxT = new Date(now.getFullYear(), 11, 31, 23, 59, 59).getTime(); }
    else if (range === 'lastYear') { minT = new Date(now.getFullYear() - 1, 0, 1).getTime(); maxT = new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59).getTime(); }
    else if (range === 'custom') {
      const df = document.getElementById('anDateFrom').value, dt = document.getElementById('anDateTo').value;
      if (df) minT = new Date(df + 'T00:00:00').getTime();
      if (dt) maxT = new Date(dt + 'T23:59:59').getTime();
    }
    return all.filter((s) => {
      const t = s.startDt.getTime();
      if (minT !== null && t < minT) return false;
      if (maxT !== null && t > maxT) return false;
      if (gameId !== 'all' && s.gameId !== gameId) return false;
      if (genre !== 'all' && s.primaryGenre !== genre) return false;
      if (launcher !== 'all' && !s.launchers.includes(launcher)) return false;
      if (dayType === 'weekday' && s.weekday >= 5) return false;
      if (dayType === 'weekend' && s.weekday < 5) return false;
      return true;
    });
  }

  function renderAnOverview(sessions, allSessions) {
    const totalMin = sessions.reduce((a, s) => a + s.durationMin, 0);
    const activeDays = new Set(sessions.map((s) => s.dayKey)).size;
    const uniqGames = new Set(sessions.map((s) => s.gameId)).size;
    const avgSess = sessions.length ? totalMin / sessions.length : 0;
    const minSess = GT.state.desktopSettings?.minSessionMinutes ?? 2;

    const yearsAvail = [...new Set([new Date().getFullYear(), ...allSessions.map((s) => s.year)])].sort((a, b) => b - a);
    if (!yearsAvail.includes(selectedHeatmapYear)) selectedHeatmapYear = yearsAvail[0];

    const dayTotals = new Map();
    sessions.filter((s) => s.year === selectedHeatmapYear).forEach((s) => dayTotals.set(s.dayKey, (dayTotals.get(s.dayKey) || 0) + s.durationMin));
    const maxDay = Math.max(30, ...dayTotals.values());
    const jan1 = new Date(selectedHeatmapYear, 0, 1), dec31 = new Date(selectedHeatmapYear, 11, 31);
    let hmCells = '';
    for (let i = 0; i < getMondayIdx(jan1); i++) hmCells += `<div></div>`;
    for (let d = new Date(jan1); d <= dec31; d.setDate(d.getDate() + 1)) {
      const k = dateKey(d), mins = dayTotals.get(k) || 0;
      let cls = 'an-hm-cell';
      if (mins > 0) { const r = mins / maxDay; cls += r > 0.75 ? ' an-hm-l4' : r > 0.45 ? ' an-hm-l3' : r > 0.2 ? ' an-hm-l2' : ' an-hm-l1'; }
      hmCells += `<div class="${cls}" data-hm-day="${k}" title="${k}: ${fmtDur(mins)}"></div>`;
    }

    const de = GT.isDe();
    const daysShort = getDaysShort();
    const monthsShort = getMonthsShort();
    const buildDayDetailInner = (dayStr, sessList) => {
      if (!dayStr) return '';
      const ds = sessList.filter((s) => s.dayKey === dayStr);
      return `<div class="small-text" style="padding:6px 10px;background:var(--panel-2);border-radius:8px;border:1px solid var(--border);">
        <strong>📅 ${esc(dayStr)}:</strong> ${ds.length ? ds.map((s) => `${esc(s.gameTitle)} (${fmtDur(s.durationMin)})`).join(' · ') : (de ? 'Keine Sessions im Filter' : 'No sessions in filter')}
      </div>`;
    };
    const dayDetail = `<div id="anHeatmapDayDetail">${buildDayDetailInner(selectedDayFilter, sessions)}</div>`;

    const wdMin = Array(7).fill(0), wdDays = Array.from({ length: 7 }, () => new Set());
    sessions.forEach((s) => { wdMin[s.weekday] += s.durationMin; wdDays[s.weekday].add(s.dayKey); });
    const maxWd = Math.max(1, ...wdMin);
    const otherLbl = de ? 'Sonstige' : 'Other';
    const wdHTML = daysShort.map((lbl, i) => `
      <div class="bar-row" style="grid-template-columns:34px 1fr 120px;">
        <strong>${lbl}</strong><div class="bar-track"><div class="bar-fill" style="width:${(wdMin[i] / maxWd) * 100}%"></div></div>
        <span class="muted" style="text-align:right;font-size:.75rem;">${fmtHours(wdMin[i])} (${de ? 'Ø' : 'Avg'} ${fmtDur(wdDays[i].size ? wdMin[i] / wdDays[i].size : 0)})</span>
      </div>`).join('');

    const mx = Array.from({ length: 7 }, () => Array(24).fill(0));
    let maxMx = 1;
    sessions.forEach((s) => { mx[s.weekday][s.hour] += s.durationMin; if (mx[s.weekday][s.hour] > maxMx) maxMx = mx[s.weekday][s.hour]; });
    let mxHTML = `<div></div>` + Array.from({ length: 24 }, (_, h) => `<div style="text-align:center;">${h % 3 === 0 ? h : ''}</div>`).join('');
    for (let d = 0; d < 7; d++) {
      mxHTML += `<strong>${daysShort[d]}</strong>`;
      for (let h = 0; h < 24; h++) {
        const val = mx[d][h];
        const bg = val > 0 ? `rgba(79,140,255,${Math.max(0.18, Math.min(1, val / maxMx)).toFixed(2)})` : 'rgba(148,163,184,.08)';
        mxHTML += `<div class="an-mx-cell" style="background:${bg};" title="${daysShort[d]} ${String(h).padStart(2, '0')}:00 – ${fmtDur(val)}"></div>`;
      }
    }

    const yearSessions = sessions.filter((s) => s.year === selectedHeatmapYear);
    const gTotals = new Map();
    yearSessions.forEach((s) => gTotals.set(s.gameTitle, (gTotals.get(s.gameTitle) || 0) + s.durationMin));
    const topGames = [...gTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map((x) => x[0]);
    const mBuckets = Array.from({ length: 12 }, () => ({}));
    yearSessions.forEach((s) => {
      const k = topGames.includes(s.gameTitle) ? s.gameTitle : otherLbl;
      mBuckets[s.month][k] = (mBuckets[s.month][k] || 0) + s.durationMin;
    });
    const mSums = mBuckets.map((b) => Object.values(b).reduce((a, v) => a + v, 0));
    const maxM = Math.max(1, ...mSums);
    const leg = [...topGames, ...(mBuckets.some((b) => b[otherLbl]) ? [otherLbl] : [])];
    const mCols = monthsShort.map((ml, mi) => {
      const tot = mSums[mi], hPx = tot > 0 ? Math.max(4, Math.round((tot / maxM) * 100)) : 2;
      const segs = leg.map((n, ci) => { const v = mBuckets[mi][n] || 0; return v ? `<div style="height:${(v / tot) * 100}%;background:${COLORS[ci % COLORS.length]};" title="${esc(n)}: ${fmtHours(v)}"></div>` : ''; }).join('');
      return `<div class="an-month-col"><span class="an-month-val">${tot > 0 ? (tot / 60).toFixed(0) + 'h' : ''}</span><div class="an-month-stack" style="height:${hPx}px;">${segs}</div><span class="an-month-lbl">${ml}</span></div>`;
    }).join('');
    const mLeg = `<div class="inline-row" style="gap:10px;font-size:.74rem;">` + leg.map((n, ci) => `<span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:9px;height:9px;border-radius:50%;background:${COLORS[ci % COLORS.length]};"></span>${esc(n)}</span>`).join('') + `</div>`;

    return `
      <div class="kpi-grid" style="grid-template-columns:repeat(4,1fr);">
        <div class="kpi"><div class="kpi-label">${de ? 'Spielzeit im Filter' : 'Filtered Playtime'}</div><div class="kpi-value">${fmtHours(totalMin)}</div><div class="kpi-sub">${sessions.length} Sessions</div></div>
        <div class="kpi"><div class="kpi-label">${de ? 'Aktive Tage' : 'Active Days'}</div><div class="kpi-value">${activeDays}</div><div class="kpi-sub">${activeDays ? (de ? 'Ø ' + fmtDur(totalMin / activeDays) + ' / Tag' : 'Avg ' + fmtDur(totalMin / activeDays) + ' / day') : '—'}</div></div>
        <div class="kpi"><div class="kpi-label">${de ? 'Ø Session-Länge' : 'Avg Session Length'}</div><div class="kpi-value">${fmtDur(avgSess)}</div><div class="kpi-sub">${de ? `Mindestlänge ≥ ${minSess} Min.` : `Min length ≥ ${minSess} min`}</div></div>
        <div class="kpi"><div class="kpi-label">${de ? 'Gespielte Spiele' : 'Unique Games'}</div><div class="kpi-value">${uniqGames}</div><div class="kpi-sub">${de ? 'im aktuellen Filter' : 'in current filter'}</div></div>
      </div>
      <div class="an-grid">
        <div class="an-card full">
          <h3><span>🗓️ ${de ? 'Jahres-Heatmap' : 'Yearly Heatmap'}</span><select id="anHeatmapYearSel" class="small">${yearsAvail.map((y) => `<option value="${y}" ${y === selectedHeatmapYear ? 'selected' : ''}>${y}</option>`).join('')}</select></h3>
          <div class="an-heatmap-wrap"><div class="an-heatmap">${hmCells}</div></div>${dayDetail}
        </div>
        <div class="an-card"><h3>📊 ${de ? 'Wochentage (Mo–So)' : 'Weekdays (Mon–Sun)'}</h3><div class="bar-chart">${wdHTML}</div></div>
        <div class="an-card"><h3>📅 ${de ? 'Monatstrend' : 'Monthly Trend'} ${selectedHeatmapYear}</h3><div class="an-month-chart">${mCols}</div>${mLeg}</div>
        <div class="an-card full"><h3>🌙 ${de ? 'Tageszeit-Matrix (Wochentag × 24h)' : 'Time-of-Day Matrix (Weekday × 24h)'}</h3><div class="an-matrix-wrap"><div class="an-matrix">${mxHTML}</div></div></div>
      </div>`;
  }

  function renderAnBehavior(sessions) {
    const de = GT.isDe();
    if (!sessions.length) return `<div class="panel muted" style="text-align:center;padding:28px;">${de ? 'Noch keine Sessions im aktuellen Filter. Starte ein Spiel oder aktiviere oben die Demo-Vorschau.' : 'No sessions in current filter yet. Launch a game or enable Demo Preview above.'}</div>`;
    const buckets = de ? [
      { lbl: 'Kurz (< 30 Min.)', cnt: 0 }, { lbl: 'Normal (30 Min. – 2 h)', cnt: 0 },
      { lbl: 'Langer Abend (2 – 4 h)', cnt: 0 }, { lbl: 'Marathon (4 h+)', cnt: 0 }
    ] : [
      { lbl: 'Short (< 30 min)', cnt: 0 }, { lbl: 'Normal (30 min – 2 h)', cnt: 0 },
      { lbl: 'Long Evening (2 – 4 h)', cnt: 0 }, { lbl: 'Marathon (4 h+)', cnt: 0 }
    ];
    sessions.forEach((s) => { if (s.durationMin < 30) buckets[0].cnt++; else if (s.durationMin < 120) buckets[1].cnt++; else if (s.durationMin < 240) buckets[2].cnt++; else buckets[3].cnt++; });
    const maxB = Math.max(1, ...buckets.map((b) => b.cnt));
    const bHTML = buckets.map((b) => `<div class="bar-row" style="grid-template-columns:155px 1fr 78px;"><span>${b.lbl}</span><div class="bar-track"><div class="bar-fill" style="width:${(b.cnt / maxB) * 100}%"></div></div><span class="muted" style="text-align:right;">${b.cnt} (${Math.round((b.cnt / sessions.length) * 100)}%)</span></div>`).join('');

    const longest = [...sessions].sort((a, b) => b.durationMin - a.durationMin)[0];
    const dayMap = new Map(), mMap = new Map();
    sessions.forEach((s) => { dayMap.set(s.dayKey, (dayMap.get(s.dayKey) || 0) + s.durationMin); mMap.set(s.dayKey.slice(0, 7), (mMap.get(s.dayKey.slice(0, 7)) || 0) + s.durationMin); });
    const bestDay = [...dayMap.entries()].sort((a, b) => b[1] - a[1])[0];
    const bestMonth = [...mMap.entries()].sort((a, b) => b[1] - a[1])[0];
    const sortedDays = [...dayMap.keys()].sort();
    let maxStreak = 0, curStreak = 0, prevTs = null;
    sortedDays.forEach((dk) => {
      const ts = new Date(dk + 'T12:00:00').getTime();
      curStreak = (prevTs !== null && Math.round((ts - prevTs) / 86400000) === 1) ? curStreak + 1 : 1;
      if (curStreak > maxStreak) maxStreak = curStreak;
      prevTs = ts;
    });
    const durs = sessions.map((s) => s.durationMin).sort((a, b) => a - b);
    const medianMin = durs.length % 2 === 1 ? durs[(durs.length - 1) / 2] : (durs[durs.length / 2 - 1] + durs[durs.length / 2]) / 2;
    const wdS = sessions.filter((s) => s.weekday < 5), weS = sessions.filter((s) => s.weekday >= 5);
    const avgWd = wdS.length ? wdS.reduce((a, s) => a + s.durationMin, 0) / wdS.length : 0;
    const avgWe = weS.length ? weS.reduce((a, s) => a + s.durationMin, 0) / weS.length : 0;

    const byDay = new Map(), pairCnt = new Map();
    sessions.forEach((s) => { if (!byDay.has(s.dayKey)) byDay.set(s.dayKey, []); byDay.get(s.dayKey).push(s); });
    byDay.forEach((list) => {
      list.sort((a, b) => a.startDt - b.startDt);
      for (let i = 0; i < list.length - 1; i++) {
        if (list[i].gameTitle !== list[i + 1].gameTitle) {
          const k = `${list[i].gameTitle}  →  ${list[i + 1].gameTitle}`;
          pairCnt.set(k, (pairCnt.get(k) || 0) + 1);
        }
      }
    });
    const topPairs = [...pairCnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    const pairsHTML = topPairs.length
      ? `<div class="rank-list">${topPairs.map(([p, c], i) => `<div class="rank-row"><span class="rank-num">#${i + 1}</span><span class="rank-title">${esc(p)}</span><span class="rank-metric">${c}×</span></div>`).join('')}</div>`
      : `<div class="muted small-text">${de ? 'Noch keine Spielwechsel am selben Tag erkannt.' : 'No same-day game transitions detected yet.'}</div>`;

    return `
      <div class="kpi-grid" style="grid-template-columns:repeat(4,1fr);">
        <div class="kpi"><div class="kpi-label">🏆 ${de ? 'Längste Session' : 'Longest Session'}</div><div class="kpi-value">${fmtDur(longest.durationMin)}</div><div class="kpi-sub">${esc(longest.gameTitle)}</div></div>
        <div class="kpi"><div class="kpi-label">🔥 ${de ? 'Intensivster Tag' : 'Most Intense Day'}</div><div class="kpi-value">${fmtDur(bestDay[1])}</div><div class="kpi-sub">${bestDay[0]}</div></div>
        <div class="kpi"><div class="kpi-label">📅 ${de ? 'Stärkster Monat' : 'Best Month'}</div><div class="kpi-value">${fmtHours(bestMonth[1])}</div><div class="kpi-sub">${bestMonth[0]}</div></div>
        <div class="kpi"><div class="kpi-label">⚡ ${de ? 'Längste Serie' : 'Longest Streak'}</div><div class="kpi-value">${maxStreak} ${de ? 'Tage' : 'days'}</div><div class="kpi-sub">Median: ${fmtDur(medianMin)}</div></div>
      </div>
      <div class="an-grid">
        <div class="an-card"><h3>⏱️ ${de ? 'Session-Längenverteilung' : 'Session Length Distribution'}</h3><div class="bar-chart">${bHTML}</div></div>
        <div class="an-card"><h3>🎯 ${de ? 'Werktags vs. Wochenende' : 'Weekdays vs. Weekends'}</h3>
          <div class="insight-grid">
            <div class="insight-box"><div class="lbl">${de ? 'Ø Werktags-Session' : 'Avg Weekday Session'}</div><div class="val">${fmtDur(avgWd)}</div><div class="sub">${wdS.length} Sessions</div></div>
            <div class="insight-box"><div class="lbl">${de ? 'Ø Wochenend-Session' : 'Avg Weekend Session'}</div><div class="val">${fmtDur(avgWe)}</div><div class="sub">${weS.length} Sessions</div></div>
          </div>
        </div>
        <div class="an-card full"><h3>🎮 ${de ? 'Double Features (Spielwechsel am selben Tag)' : 'Double Features (Same-Day Game Transitions)'}</h3>${pairsHTML}</div>
      </div>`;
  }

  function renderAnYoY(allSessions) {
    const curYr = new Date().getFullYear();
    const years = [...new Set([curYr, curYr - 1, ...allSessions.map((s) => s.year)])].sort((a, b) => b - a);
    if (!years.includes(yoyYearA)) yoyYearA = years[0];
    if (!years.includes(yoyYearB)) yoyYearB = years[1] ?? years[0];

    const calcYear = (yr) => {
      const list = allSessions.filter((s) => s.year === yr);
      const mins = list.reduce((a, s) => a + s.durationMin, 0);
      const days = new Set(list.map((s) => s.dayKey)).size;
      const games = new Set(list.map((s) => s.gameId)).size;
      const months = Array(12).fill(0);
      const byGame = new Map(), byGenre = new Map();
      list.forEach((s) => {
        months[s.month] += s.durationMin;
        byGame.set(s.gameTitle, (byGame.get(s.gameTitle) || 0) + s.durationMin);
        byGenre.set(s.primaryGenre, (byGenre.get(s.primaryGenre) || 0) + s.durationMin);
      });
      return {
        yr, count: list.length, mins, days, games, months,
        topGame: [...byGame.entries()].sort((a, b) => b[1] - a[1])[0],
        topGenre: [...byGenre.entries()].sort((a, b) => b[1] - a[1])[0]
      };
    };

    const a = calcYear(yoyYearA), b = calcYear(yoyYearB);
    const diffMin = a.mins - b.mins;
    const diffPct = b.mins > 0 ? `${diffMin >= 0 ? '+' : ''}${Math.round((diffMin / b.mins) * 100)} %` : '—';
    const maxM = Math.max(1, ...a.months, ...b.months);

    const de = GT.isDe();
    const monthsShort = getMonthsShort();
    const yoyCols = monthsShort.map((ml, i) => `
      <div class="an-month-col">
        <div class="an-yoy-pair">
          <div class="an-yoy-b" style="height:${Math.max(2, Math.round((a.months[i] / maxM) * 108))}px;background:var(--accent);" title="${a.yr} ${ml}: ${fmtHours(a.months[i])}"></div>
          <div class="an-yoy-b" style="height:${Math.max(2, Math.round((b.months[i] / maxM) * 108))}px;background:var(--gold);" title="${b.yr} ${ml}: ${fmtHours(b.months[i])}"></div>
        </div>
        <span class="an-month-lbl">${ml}</span>
      </div>`).join('');

    return `
      <div class="an-card full">
        <h3>
          <span>⚖️ ${de ? 'Jahr-gegen-Jahr-Vergleich (YoY)' : 'Year-over-Year Comparison (YoY)'}</span>
          <div class="inline-row">
            <select id="yoySelA" class="small">${years.map((y) => `<option value="${y}" ${y === yoyYearA ? 'selected' : ''}>${de ? 'Jahr A' : 'Year A'}: ${y}</option>`).join('')}</select>
            <span class="muted">vs.</span>
            <select id="yoySelB" class="small">${years.map((y) => `<option value="${y}" ${y === yoyYearB ? 'selected' : ''}>${de ? 'Jahr B' : 'Year B'}: ${y}</option>`).join('')}</select>
          </div>
        </h3>
        <div class="kpi-grid" style="grid-template-columns:repeat(3,1fr);">
          <div class="kpi" style="border-color:color-mix(in srgb,var(--accent) 55%,var(--border));">
            <div class="kpi-label" style="color:var(--accent);">${a.yr} (${de ? 'Jahr A' : 'Year A'})</div>
            <div class="kpi-value">${fmtHours(a.mins)}</div>
            <div class="kpi-sub">${a.count} Sessions · ${a.days} ${de ? 'Tage' : 'days'} · ${a.games} ${de ? 'Spiele' : 'games'}</div>
            <div class="kpi-sub">👑 ${a.topGame ? esc(a.topGame[0]) : '—'} · 🧩 ${a.topGenre ? esc(a.topGenre[0]) : '—'}</div>
          </div>
          <div class="kpi" style="border-color:color-mix(in srgb,var(--gold) 55%,var(--border));">
            <div class="kpi-label" style="color:var(--gold);">${b.yr} (${de ? 'Jahr B' : 'Year B'})</div>
            <div class="kpi-value">${fmtHours(b.mins)}</div>
            <div class="kpi-sub">${b.count} Sessions · ${b.days} ${de ? 'Tage' : 'days'} · ${b.games} ${de ? 'Spiele' : 'games'}</div>
            <div class="kpi-sub">👑 ${b.topGame ? esc(b.topGame[0]) : '—'} · 🧩 ${b.topGenre ? esc(b.topGenre[0]) : '—'}</div>
          </div>
          <div class="kpi">
            <div class="kpi-label">${de ? 'Differenz (A − B)' : 'Difference (A − B)'}</div>
            <div class="kpi-value" style="color:${diffMin >= 0 ? 'var(--accent-2)' : 'var(--danger)'};">${diffMin >= 0 ? '+' : '−'}${fmtHours(Math.abs(diffMin))}</div>
            <div class="kpi-sub">${diffPct} ${de ? 'Spielzeit' : 'playtime'} · ${a.count - b.count >= 0 ? '+' : ''}${a.count - b.count} Sessions</div>
          </div>
        </div>
        <div class="an-yoy-bars">${yoyCols}</div>
        <div class="inline-row small-text muted" style="gap:16px;">
          <span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:10px;height:10px;border-radius:3px;background:var(--accent);"></span>${a.yr}</span>
          <span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:10px;height:10px;border-radius:3px;background:var(--gold);"></span>${b.yr}</span>
        </div>
      </div>`;
  }

  function renderAnTimeline(sessions) {
    const sorted = [...sessions].sort((a, b) => b.startDt - a.startDt);
    const addBtn = GT.demoMode
      ? `<span class="small-text muted">${GT.isDe() ? 'Bearbeiten im Demo-Modus deaktiviert' : 'Editing disabled in Demo Mode'}</span>`
      : `<button class="primary small" id="btnAnAddSession" type="button">${GT.isDe() ? '+ Session hinzufügen' : '+ Add Session'}</button>`;
    if (!sorted.length) {
      return `<div class="an-card full"><h3><span>🕒 ${GT.isDe() ? 'Session-Verlauf (0)' : 'Session Timeline (0)'}</span>${addBtn}</h3><div class="muted" style="text-align:center;padding:24px;">${GT.isDe() ? 'Keine Sessions im aktuellen Filter.' : 'No sessions in current filter.'}</div></div>`;
    }
    const shown = sorted.slice(0, timelineLimit);
    const rows = shown.map((s) => {
      const sHm = s.startDt.toTimeString().slice(0, 5), eHm = s.endDt.toTimeString().slice(0, 5);
      const shotBadge = s.mediaCount ? `<span class="pill">📸 ${s.mediaCount}</span>` : '';
      const de = GT.isDe();
      const actions = GT.demoMode ? '' : `<span class="inline-row" style="gap:4px;">
        <button class="small ghost" data-an-edit="${esc(s.id)}" title="${de ? 'Bearbeiten' : 'Edit'}" type="button">✏️</button>
        <button class="small ghost" data-an-del="${esc(s.id)}" title="${de ? 'Löschen' : 'Delete'}" type="button">🗑️</button>
      </span>`;
      return `
        <div class="an-sess-row">
          <span class="muted">${esc(s.dayKey)}</span>
          <span class="muted">${sHm} – ${eHm}</span>
          <span class="an-sess-dur">${fmtDur(s.durationMin)}</span>
          <div style="min-width:0;">
            <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(s.gameTitle)} ${s.manual ? `<span class="small-text muted">(${de ? 'manuell' : 'manual'})</span>` : ''}</div>
            ${s.note ? `<div class="small-text" style="color:var(--accent);font-style:italic;">“${esc(s.note)}”</div>` : ''}
          </div>
          <span>${shotBadge}</span>
          <span>${actions}</span>
        </div>`;
    }).join('');
    const moreBtn = sorted.length > shown.length
      ? `<div style="display:flex;justify-content:center;margin-top:10px;"><button class="small" id="btnAnTimelineMore" type="button">${GT.isDe() ? `Mehr laden (${shown.length} / ${sorted.length})` : `Load more (${shown.length} / ${sorted.length})`}</button></div>`
      : '';
    return `<div class="an-card full"><h3><span>🕒 ${GT.isDe() ? 'Einzelne Sessions' : 'Individual Sessions'} (${sorted.length})</span>${addBtn}</h3><div class="an-timeline-list">${rows}</div>${moreBtn}</div>`;
  }

  function renderAnWrapped(allSessions) {
    const years = [...new Set([new Date().getFullYear(), ...allSessions.map((s) => s.year)])].sort((a, b) => b - a);
    if (!years.includes(selectedWrappedYear)) selectedWrappedYear = years[0];
    const yrSess = allSessions.filter((s) => s.year === selectedWrappedYear);
    const totalMin = yrSess.reduce((a, s) => a + s.durationMin, 0);
    const byGame = new Map(), byCnt = new Map(), byGenre = new Map(), byM = Array(12).fill(0);
    yrSess.forEach((s) => {
      byGame.set(s.gameTitle, (byGame.get(s.gameTitle) || 0) + s.durationMin);
      byCnt.set(s.gameTitle, (byCnt.get(s.gameTitle) || 0) + 1);
      byGenre.set(s.primaryGenre, (byGenre.get(s.primaryGenre) || 0) + s.durationMin);
      byM[s.month] += s.durationMin;
    });
    const topGame = [...byGame.entries()].sort((a, b) => b[1] - a[1])[0];
    const mostFreq = [...byCnt.entries()].sort((a, b) => b[1] - a[1])[0];
    const topGenre = [...byGenre.entries()].sort((a, b) => b[1] - a[1])[0];
    const longest = [...yrSess].sort((a, b) => b.durationMin - a.durationMin)[0];
    const bestMIdx = byM.indexOf(Math.max(...byM));
    const goty1Id = (GT.state.goty?.[String(selectedWrappedYear)] || [])[0];
    const goty1 = goty1Id ? (GT.state.games || []).find((g) => g.id === goty1Id) : null;

    const de = GT.isDe();
    const monthsShort = getMonthsShort();
    lastWrappedSummary = {
      year: selectedWrappedYear,
      totalHours: fmtHours(totalMin),
      sessions: yrSess.length,
      topGame: topGame ? `${topGame[0]} (${fmtHours(topGame[1])})` : '—',
      mostFreq: mostFreq ? `${mostFreq[0]} (${mostFreq[1]}×)` : '—',
      longest: longest ? `${fmtDur(longest.durationMin)} – ${longest.gameTitle}` : '—',
      topGenre: topGenre ? `${topGenre[0]} (${fmtHours(topGenre[1])})` : '—',
      bestMonth: byM[bestMIdx] > 0 ? `${monthsShort[bestMIdx]} (${fmtHours(byM[bestMIdx])})` : '—',
      goty1: goty1 ? goty1.title : (de ? 'Noch nicht festgelegt' : 'Not set yet')
    };

    return `
      <div class="an-wrapped-hero">
        <div class="inline-row" style="justify-content:space-between;">
          <div>
            <div class="small-text muted" style="text-transform:uppercase;letter-spacing:.08em;">${de ? 'Jahresrückblick' : 'Year in Review'}</div>
            <h2 style="margin:2px 0 0;font-size:1.45rem;">✨ GameTracker Wrapped ${selectedWrappedYear}</h2>
          </div>
          <div class="inline-row">
            <button class="primary small" id="btnExportWrappedPng" type="button">🖼️ ${de ? 'Als PNG speichern' : 'Save as PNG'}</button>
            <select id="anWrappedYearSel" class="small">${years.map((y) => `<option value="${y}" ${y === selectedWrappedYear ? 'selected' : ''}>${y}</option>`).join('')}</select>
          </div>
        </div>
        <div class="an-wrapped-grid">
          <div class="an-wrapped-box"><div class="small-text muted">${de ? 'Gesamtspielzeit' : 'Total Playtime'} ${selectedWrappedYear}</div><div style="font-size:1.35rem;font-weight:800;color:var(--accent);">${lastWrappedSummary.totalHours}</div><div class="small-text muted">${yrSess.length} Sessions</div></div>
          <div class="an-wrapped-box"><div class="small-text muted">👑 ${de ? 'Meistgespieltes Spiel' : 'Most Played Game'}</div><div style="font-size:1.05rem;font-weight:800;">${topGame ? esc(topGame[0]) : '—'}</div><div class="small-text muted">${topGame ? fmtHours(topGame[1]) : ''}</div></div>
          <div class="an-wrapped-box"><div class="small-text muted">🔁 ${de ? 'Meiste Sessions' : 'Most Sessions'}</div><div style="font-size:1.05rem;font-weight:800;">${mostFreq ? esc(mostFreq[0]) : '—'}</div><div class="small-text muted">${mostFreq ? mostFreq[1] + ' Sessions' : ''}</div></div>
          <div class="an-wrapped-box"><div class="small-text muted">🔥 ${de ? 'Längster Marathon' : 'Longest Marathon'}</div><div style="font-size:1.05rem;font-weight:800;">${longest ? fmtDur(longest.durationMin) : '—'}</div><div class="small-text muted">${longest ? esc(longest.gameTitle) : ''}</div></div>
          <div class="an-wrapped-box"><div class="small-text muted">🧩 Top Genre</div><div style="font-size:1.05rem;font-weight:800;">${topGenre ? esc(topGenre[0]) : '—'}</div><div class="small-text muted">${topGenre ? fmtHours(topGenre[1]) : ''}</div></div>
          <div class="an-wrapped-box"><div class="small-text muted">📅 ${de ? 'Top-Monat' : 'Top Month'}</div><div style="font-size:1.05rem;font-weight:800;">${byM[bestMIdx] > 0 ? monthsShort[bestMIdx] : '—'}</div><div class="small-text muted">${byM[bestMIdx] > 0 ? fmtHours(byM[bestMIdx]) : ''}</div></div>
          <div class="an-wrapped-box" style="border-color:rgba(245,197,66,.55);"><div class="small-text" style="color:var(--gold);font-weight:700;">🏆 Personal GOTY #1</div><div style="font-size:1.05rem;font-weight:800;">${esc(lastWrappedSummary.goty1)}</div><div class="small-text muted">${selectedWrappedYear}</div></div>
        </div>
      </div>`;
  }

  async function exportWrappedPNG() {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    if (!lastWrappedSummary || !window.pywebview?.api?.save_wrapped_png_dialog) return;
    const s = lastWrappedSummary;
    const c = document.createElement('canvas');
    c.width = 1200; c.height = 720;
    const ctx = c.getContext('2d');
    const bg = ctx.createLinearGradient(0, 0, 1200, 720);
    bg.addColorStop(0, '#0c1220'); bg.addColorStop(0.55, '#131d33'); bg.addColorStop(1, '#1c1824');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1200, 720);
    ctx.strokeStyle = 'rgba(245, 197, 66, 0.55)'; ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, 1148, 668);

    ctx.fillStyle = '#94a3b8'; ctx.font = '700 18px "Segoe UI", sans-serif';
    ctx.fillText('YEAR IN REVIEW · GAMETRACKER PC', 64, 86);
    ctx.fillStyle = '#f8fafc'; ctx.font = '800 48px "Segoe UI", sans-serif';
    ctx.fillText(`✨ GameTracker Wrapped ${s.year}`, 64, 144);

    const cards = [
      ['TOTAL PLAYTIME', s.totalHours, `${s.sessions} tracked sessions`, '#4f8cff'],
      ['👑 MOST PLAYED GAME', s.topGame, '', '#e8edf5'],
      ['🏆 PERSONAL GOTY #1', s.goty1, `Favorite of ${s.year}`, '#f5c542'],
      ['🔥 LONGEST MARATHON', s.longest, '', '#22c55e'],
      ['🧩 TOP GENRE', s.topGenre, '', '#a855f7'],
      ['📅 TOP MONTH', s.bestMonth, `Most Sessions: ${s.mostFreq}`, '#06b6d4'],
    ];
    cards.forEach(([k, v, sub, accent], idx) => {
      const col = idx % 2, row = Math.floor(idx / 2);
      const x = 64 + col * 548, y = 190 + row * 155, w = 524, h = 132;
      ctx.fillStyle = 'rgba(15, 22, 36, 0.84)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = accent; ctx.fillRect(x, y, 5, h);
      ctx.fillStyle = '#94a3b8'; ctx.font = '700 15px "Segoe UI", sans-serif'; ctx.fillText(k, x + 22, y + 34);
      ctx.fillStyle = accent === '#f5c542' ? '#f5c542' : '#f8fafc'; ctx.font = '800 25px "Segoe UI", sans-serif';
      const valTxt = String(v).length > 34 ? String(v).slice(0, 33) + '…' : String(v);
      ctx.fillText(valTxt, x + 22, y + 76);
      if (sub) { ctx.fillStyle = '#94a3b8'; ctx.font = '500 16px "Segoe UI", sans-serif'; ctx.fillText(String(sub).slice(0, 48), x + 22, y + 108); }
    });
    // Draw subtle Rado logo badge via base64 data URI (safe under file:// — never taints canvas)
    try {
      const logoRes = await window.pywebview?.api?.get_logo_data_uri?.();
      if (logoRes?.ok && logoRes.dataUri) {
        const logoImg = await new Promise((resolve) => {
          const im = new Image();
          im.onload = () => resolve(im);
          im.onerror = () => resolve(null);
          im.src = logoRes.dataUri;
        });
        if (logoImg) {
          ctx.save();
          ctx.beginPath(); ctx.arc(1092, 108, 44, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
          ctx.drawImage(logoImg, 1048, 64, 88, 88);
          ctx.restore();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(1092, 108, 45, 0, Math.PI * 2); ctx.stroke();
        }
      }
    } catch (_) {}
    ctx.fillStyle = '#64748b'; ctx.font = '600 15px "Segoe UI", sans-serif';
    ctx.fillText('Created with GameTracker PC v8.5.1 · Rado Glass Edition', 64, 672);

    let dataUrl = '';
    try {
      dataUrl = c.toDataURL('image/png');
    } catch (err) {
      GT.showToast('Wrapped PNG export failed: ' + (err?.message || err));
      return;
    }
    const res = await window.pywebview.api.save_wrapped_png_dialog(dataUrl, s.year);
    if (res?.ok) GT.showToast(GT.isDe() ? 'Wrapped-PNG gespeichert!' : 'Wrapped PNG saved!');
  }

  function populateAnFilters() {
    const games = GT.state.games || [];
    const gSel = document.getElementById('anGame'), prevG = gSel.value || 'all';
    gSel.innerHTML = `<option value="all">${esc(GT.t('opt_all_games'))}</option>` + [...games].sort((a, b) => a.title.localeCompare(b.title)).map((g) => `<option value="${esc(g.id)}">${esc(g.title)}</option>`).join('');
    if ([...gSel.options].some((o) => o.value === prevG)) gSel.value = prevG;
    GT.syncCombo && GT.syncCombo(gSel);

    const genres = [...new Set(games.map((g) => g.genres?.[0]).filter(Boolean))].sort();
    const gnSel = document.getElementById('anGenre'), prevGn = gnSel.value || 'all';
    gnSel.innerHTML = `<option value="all">${esc(GT.t('opt_all_primary_genres'))}</option>` + genres.map((gn) => `<option value="${esc(gn)}">${esc(gn)}</option>`).join('');
    if ([...gnSel.options].some((o) => o.value === prevGn)) gnSel.value = prevGn;
    GT.syncCombo && GT.syncCombo(gnSel);

    const launchers = [...new Set(games.flatMap((g) => (g.copies || []).map((c) => c.platform)).filter(Boolean))].sort();
    const lSel = document.getElementById('anLauncher'), prevL = lSel.value || 'all';
    lSel.innerHTML = `<option value="all">${esc(GT.t('opt_all_launchers'))}</option>` + launchers.map((l) => `<option value="${esc(l)}">${esc(l)}</option>`).join('');
    if ([...lSel.options].some((o) => o.value === prevL)) lSel.value = prevL;
    GT.syncCombo && GT.syncCombo(lSel);
  }

  function renderAnalyticsContent() {
    const all = getEnrichedSessions();
    const filtered = applyAnFilters(all);
    lastFilteredSessions = filtered;
    const box = document.getElementById('anContent');
    if (activeAnTab === 'overview') box.innerHTML = renderAnOverview(filtered, all);
    else if (activeAnTab === 'behavior') box.innerHTML = renderAnBehavior(filtered);
    else if (activeAnTab === 'yoy') box.innerHTML = renderAnYoY(all);
    else if (activeAnTab === 'timeline') box.innerHTML = renderAnTimeline(filtered);
    else if (activeAnTab === 'wrapped') box.innerHTML = renderAnWrapped(all);

    document.getElementById('anFooterInfo').textContent = GT.demoMode
      ? (GT.isDe() ? `🧪 Demo aktiv (${filtered.length} Beispiel-Sessions)` : `🧪 Demo active (${filtered.length} sample sessions)`)
      : (GT.isDe() ? `${filtered.length} von ${all.length} Sessions` : `${filtered.length} of ${all.length} sessions`);

    const hmSel = document.getElementById('anHeatmapYearSel');
    if (hmSel) hmSel.onchange = (e) => { selectedHeatmapYear = Number(e.target.value); selectedDayFilter = null; renderAnalyticsContent(); };
    const wrSel = document.getElementById('anWrappedYearSel');
    if (wrSel) wrSel.onchange = (e) => { selectedWrappedYear = Number(e.target.value); renderAnalyticsContent(); };
    const yA = document.getElementById('yoySelA'), yB = document.getElementById('yoySelB');
    if (yA) yA.onchange = (e) => { yoyYearA = Number(e.target.value); renderAnalyticsContent(); };
    if (yB) yB.onchange = (e) => { yoyYearB = Number(e.target.value); renderAnalyticsContent(); };
    const pngBtn = document.getElementById('btnExportWrappedPng');
    if (pngBtn) pngBtn.onclick = exportWrappedPNG;
  }

  async function renderAnalyticsView(subTab = null) {
    if (subTab && ['overview', 'behavior', 'yoy', 'timeline', 'wrapped'].includes(subTab)) {
      activeAnTab = subTab;
      document.querySelectorAll('#anTabs button').forEach((b) => b.classList.toggle('active', b.getAttribute('data-an-tab') === activeAnTab));
    }
    timelineLimit = 250;
    mediaBySession = new Map();
    (GT.state.games || []).forEach((g) => {
      (g.media || []).forEach((m) => {
        if (m.sessionId) mediaBySession.set(m.sessionId, (mediaBySession.get(m.sessionId) || 0) + 1);
      });
    });
    populateAnFilters();
    renderAnalyticsContent();
  }
  GT.renderAnalyticsView = renderAnalyticsView;

  function openSessionEditor(existing = null, defaultGameId = null) {
    const games = [...(GT.state.games || [])].sort((a, b) => a.title.localeCompare(b.title));
    if (!games.length) { GT.showToast(GT.isDe() ? 'Bitte zuerst ein Spiel hinzufügen.' : 'Please add a game first.'); return; }
    const sel = document.getElementById('seGame');
    sel.innerHTML = games.map((g) => `<option value="${esc(g.id)}">${esc(g.title)}</option>`).join('');

    if (existing) {
      document.getElementById('seTitle').textContent = GT.isDe() ? '✏️ Session bearbeiten' : '✏️ Edit Session';
      document.getElementById('seId').value = existing.id;
      sel.value = existing.gameId;
      const dt = new Date(existing.start);
      document.getElementById('seDate').value = dateKey(dt);
      document.getElementById('seTime').value = dt.toTimeString().slice(0, 5);
      document.getElementById('seDuration').value = Math.max(1, Number(existing.durationMin) || 1);
      document.getElementById('seNote').value = existing.note || '';
    } else {
      document.getElementById('seTitle').textContent = GT.isDe() ? '➕ Session hinzufügen' : '➕ Add Session';
      document.getElementById('seId').value = '';
      if (defaultGameId) sel.value = defaultGameId;
      const now = new Date();
      document.getElementById('seDate').value = dateKey(now);
      document.getElementById('seTime').value = now.toTimeString().slice(0, 5);
      document.getElementById('seDuration').value = 60;
      document.getElementById('seNote').value = '';
    }
    GT.syncCombo && GT.syncCombo(sel);
    GT.openModal('sessionEditModal');
  }
  GT.openSessionEditor = openSessionEditor;

  let savingSessionModal = false;
  document.getElementById('btnSaveSessionEdit').onclick = async () => {
    if (savingSessionModal) return;
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const sid = document.getElementById('seId').value.trim();
    const gid = document.getElementById('seGame').value;
    const dStr = document.getElementById('seDate').value;
    const tStr = document.getElementById('seTime').value || '18:00';
    const dur = Math.max(1, Number(document.getElementById('seDuration').value) || 1);
    const note = document.getElementById('seNote').value.trim();
    if (!gid || !dStr) return;
    const btn = document.getElementById('btnSaveSessionEdit');
    savingSessionModal = true;
    if (btn) btn.disabled = true;
    try {
      const startIso = `${dStr}T${tStr}:00`;
      const res = sid
        ? await window.pywebview.api.update_session(sid, startIso, dur, gid, note)
        : await window.pywebview.api.add_manual_session(gid, startIso, dur, note);
      if (res?.ok) {
        GT.closeModal('sessionEditModal');
        await GT.reloadState();
        GT.showToast(sid ? (GT.isDe() ? 'Session aktualisiert' : 'Session updated') : (GT.isDe() ? 'Session hinzugefügt' : 'Session added'));
      } else {
        GT.showToast(res?.error || 'Save failed');
      }
    } finally {
      savingSessionModal = false;
      if (btn) btn.disabled = false;
    }
  };

  document.getElementById('anTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-an-tab]');
    if (!b) return;
    activeAnTab = b.getAttribute('data-an-tab');
    document.querySelectorAll('#anTabs button').forEach((x) => x.classList.toggle('active', x === b));
    renderAnalyticsContent();
  });
  document.getElementById('anRange').onchange = (e) => {
    const c = e.target.value === 'custom';
    document.getElementById('anDateFrom').style.display = c ? '' : 'none';
    document.getElementById('anDateTo').style.display = c ? '' : 'none';
    renderAnalyticsContent();
  };
  ['anDateFrom','anDateTo','anGame','anGenre','anLauncher','anDayType']
    .forEach((id) => document.getElementById(id).addEventListener('change', renderAnalyticsContent));

  document.getElementById('anContent').addEventListener('click', async (e) => {
    const cell = e.target.closest('[data-hm-day]');
    if (cell) {
      selectedDayFilter = cell.getAttribute('data-hm-day');
      const box = document.getElementById('anHeatmapDayDetail');
      if (box) {
        const ds = lastFilteredSessions.filter((s) => s.dayKey === selectedDayFilter);
        box.innerHTML = `<div class="small-text" style="padding:6px 10px;background:var(--panel-2);border-radius:8px;border:1px solid var(--border);">
          <strong>📅 ${esc(selectedDayFilter)}:</strong> ${ds.length ? ds.map((s) => `${esc(s.gameTitle)} (${fmtDur(s.durationMin)})`).join(' · ') : (GT.isDe() ? 'Keine Sessions im Filter' : 'No sessions in filter')}
        </div>`;
      } else {
        renderAnalyticsContent();
      }
      return;
    }
    if (e.target.closest('#btnAnTimelineMore')) {
      timelineLimit += 250;
      renderAnalyticsContent();
      return;
    }
    if (e.target.closest('#btnAnAddSession')) { openSessionEditor(null); return; }
    const ed = e.target.closest('[data-an-edit]');
    if (ed) {
      const raw = (GT.state.sessions || []).find((s) => s.id === ed.getAttribute('data-an-edit'));
      if (raw) openSessionEditor(raw);
      return;
    }
    const del = e.target.closest('[data-an-del]');
    if (del) {
      if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
      const raw = (GT.state.sessions || []).find((s) => s.id === del.getAttribute('data-an-del'));
      if (!raw) return;
      if (await GT.confirm(GT.isDe() ? `Session für „${raw.gameTitle}“ (${raw.durationMin} Min.) löschen?` : `Delete session for "${raw.gameTitle}" (${raw.durationMin} min)?`, GT.isDe() ? 'Session löschen' : 'Delete Session', true)) {
        const res = await window.pywebview.api.delete_session(raw.id);
        if (res?.ok) { await GT.reloadState(); GT.showToast(GT.isDe() ? 'Session gelöscht' : 'Session deleted', res.undoToken); }
      }
    }
  });

  /* ---------- Gallery & Lightbox ---------- */
  function renderGallerySlice() {
    const grid = document.getElementById('galleryGrid');
    if (!galleryItems.length) {
      grid.innerHTML = `<div class="panel muted" style="grid-column:1/-1;text-align:center;padding:30px;">${GT.isDe() ? 'Noch keine Screenshots vorhanden. Erstelle einfach einen Snip mit <strong>Win + Shift + S</strong> während ein getracktes Spiel läuft.' : 'No screenshots yet. Just take a snip with <strong>Win + Shift + S</strong> while playing a tracked game.'}</div>`;
      return;
    }
    const slice = galleryItems.slice(0, galleryLimit);
    const cardsHTML = slice.map((m, idx) => `
      <div class="media-card" data-gal-idx="${idx}">
        ${m.isBanner ? `<span class="media-banner-badge">🖼️ Banner</span>` : ''}
        <img src="${esc(m.url)}" alt="" loading="lazy" decoding="async" />
        <div class="media-meta">
          <div style="font-weight:700;font-size:.83rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(m.gameTitle)}</div>
          <div class="small-text muted">${esc((m.createdAt || '').replace('T', ' '))}</div>
          ${m.note ? `<div class="small-text" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">📝 ${esc(m.note)}</div>` : ''}
        </div>
      </div>`).join('');
    const moreHTML = galleryItems.length > slice.length
      ? `<div style="grid-column:1/-1;display:flex;justify-content:center;padding:10px 0;"><button class="small" id="btnGalLoadMore" type="button">${GT.isDe() ? `Mehr Screenshots laden (${slice.length} / ${galleryItems.length})` : `Load more screenshots (${slice.length} / ${galleryItems.length})`}</button></div>`
      : '';
    grid.innerHTML = cardsHTML + moreHTML;
  }

  async function loadGalleryGrid() {
    const mySeq = ++galleryLoadSeq;
    galleryLimit = 60;
    const gid = document.getElementById('galGameFilter').value || 'all';
    if (GT.demoMode) {
      const items = [];
      for (const g of (GT.state.games || [])) {
        if (gid !== 'all' && g.id !== gid) continue;
        for (const m of (g.media || [])) {
          items.push({
            ...m,
            gameId: g.id,
            gameTitle: g.title,
            isBanner: g.bannerMediaId === m.id,
          });
        }
      }
      items.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      if (mySeq !== galleryLoadSeq) return;
      galleryItems = items;
      renderGallerySlice();
      return;
    }
    const fetched = (await window.pywebview.api.get_media_list(gid)) || [];
    if (mySeq !== galleryLoadSeq || GT.demoMode) return;
    galleryItems = fetched;
    renderGallerySlice();
  }
  GT.loadGalleryGrid = loadGalleryGrid;

  async function renderGalleryView() {
    const de = GT.isDe();
    const games = [...(GT.state.games || [])].sort((a, b) => (b.media?.length || 0) - (a.media?.length || 0) || a.title.localeCompare(b.title));
    const sel = document.getElementById('galGameFilter'), prev = sel.value || 'all';
    sel.innerHTML = `<option value="all">${esc(GT.t('opt_all_games'))}</option>` +
      games.map((g) => `<option value="${esc(g.id)}">${esc(g.title)}${g.media?.length ? ` (${g.media.length})` : ''}</option>`).join('');
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
    GT.syncCombo && GT.syncCombo(sel);
    const sh = GT.trackerStatus?.screenshots;
    document.getElementById('galWatchInfo').textContent = GT.demoMode
      ? (de ? '🧪 Demo-Galerie (Beispielbilder)' : '🧪 Demo Gallery (sample screenshots)')
      : (sh?.enabled === false
        ? (de ? 'Screenshot-Überwachung ist deaktiviert' : 'Screenshot watcher is disabled')
        : (sh?.watchedDir ? `${de ? 'Überwacht:' : 'Watching:'} ${sh.watchedDir}` : (de ? 'Screenshot-Ordner nicht erkannt' : 'Screenshots folder not detected')));
    await loadGalleryGrid();
  }
  GT.renderGalleryView = renderGalleryView;

  function openLightbox(item) {
    activeLightboxItem = item;
    document.getElementById('lbTitle').textContent = `📸 ${item.gameTitle}`;
    document.getElementById('lbImg').src = item.url;
    document.getElementById('lbMeta').textContent = `${(item.createdAt || '').replace('T', ' ')}  ·  ${item.file}`;
    document.getElementById('lbNote').value = item.note || '';
    document.getElementById('btnLbPinBanner').textContent = item.isBanner ? (GT.isDe() ? '🖼️ Banner entfernen' : '🖼️ Remove Banner') : (GT.isDe() ? '🖼️ Als Detail-Banner' : '🖼️ Set as Detail Banner');
    GT.openModal('lightboxModal');
  }
  GT.openLightbox = openLightbox;

  document.getElementById('galGameFilter').onchange = loadGalleryGrid;
  document.getElementById('btnGalRefresh').onclick = loadGalleryGrid;
  document.getElementById('btnGalOpenFolder').onclick = () => { if (GT.guardDemoWrite && GT.guardDemoWrite()) return; window.pywebview.api.open_game_media_folder(document.getElementById('galGameFilter').value || 'all'); };
  document.getElementById('galleryGrid').addEventListener('click', (e) => {
    if (e.target.closest('#btnGalLoadMore')) { galleryLimit += 60; renderGallerySlice(); return; }
    const c = e.target.closest('[data-gal-idx]');
    if (!c) return;
    const it = galleryItems[Number(c.getAttribute('data-gal-idx'))];
    if (it) openLightbox(it);
  });
  document.getElementById('btnLbSaveNote').onclick = async () => {
    if (!activeLightboxItem || (GT.guardDemoWrite && GT.guardDemoWrite())) return;
    const note = document.getElementById('lbNote').value;
    await window.pywebview.api.update_media_note(activeLightboxItem.gameId, activeLightboxItem.id, note);
    activeLightboxItem.note = note;
    loadGalleryGrid();
    GT.showToast(GT.isDe() ? 'Notiz gespeichert' : 'Note saved');
  };
  document.getElementById('btnLbCopy').onclick = async () => {
    if (!activeLightboxItem || (GT.guardDemoWrite && GT.guardDemoWrite())) return;
    const res = await window.pywebview.api.copy_media_to_clipboard(activeLightboxItem.gameId, activeLightboxItem.id);
    GT.showToast(res?.ok ? (GT.isDe() ? 'In Zwischenablage kopiert!' : 'Copied to clipboard!') : (res?.error || (GT.isDe() ? 'Kopieren fehlgeschlagen' : 'Copy failed')));
  };
  document.getElementById('btnLbPinBanner').onclick = async () => {
    if (!activeLightboxItem || (GT.guardDemoWrite && GT.guardDemoWrite())) return;
    const nextId = activeLightboxItem.isBanner ? '' : activeLightboxItem.id;
    await window.pywebview.api.set_game_banner_media(activeLightboxItem.gameId, nextId);
    activeLightboxItem.isBanner = Boolean(nextId);
    document.getElementById('btnLbPinBanner').textContent = activeLightboxItem.isBanner ? (GT.isDe() ? '🖼️ Banner entfernen' : '🖼️ Remove Banner') : (GT.isDe() ? '🖼️ Als Detail-Banner' : '🖼️ Set as Detail Banner');
    await GT.reloadState();
    GT.showToast(nextId ? (GT.isDe() ? 'Als Detail-Banner gesetzt!' : 'Set as detail banner!') : (GT.isDe() ? 'Detail-Banner entfernt' : 'Detail banner removed'));
  };
  document.getElementById('btnLbOpenFolder').onclick = () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    if (activeLightboxItem) window.pywebview.api.open_game_media_folder(activeLightboxItem.gameId);
  };
  document.getElementById('btnLbDelete').onclick = async () => {
    if (!activeLightboxItem || (GT.guardDemoWrite && GT.guardDemoWrite())) return;
    if (await GT.confirm(GT.isDe() ? 'Diese Screenshot-Kopie aus GameTracker löschen? (Dein Original in Windows bleibt erhalten.)' : 'Delete this screenshot copy from GameTracker? (Your original in Windows remains untouched.)', GT.isDe() ? 'Screenshot löschen' : 'Delete Screenshot', true)) {
      await window.pywebview.api.delete_media_item(activeLightboxItem.gameId, activeLightboxItem.id);
      GT.closeModal('lightboxModal');
      await GT.reloadState();
      activeLightboxItem = null;
      if (GT.activeView === 'gallery') loadGalleryGrid();
      GT.showToast(GT.isDe() ? 'Screenshot-Kopie gelöscht' : 'Screenshot copy deleted');
    }
  };

  /* ---------- .exe Assignment & Multi-Launcher Scanner ---------- */
  function renderExeChipsModal() {
    const wrap = document.getElementById('exeChips');
    wrap.innerHTML = exeModalList.length
      ? exeModalList.map((e, i) => `<span class="exe-chip">${esc(e)} <span class="rm" data-rm-exe="${i}">×</span></span>`).join('')
      : `<span class="small-text muted">${GT.isDe() ? 'Noch keine .exe verknüpft.' : 'No .exe linked yet.'}</span>`;
  }
  function cleanExeInput(raw) {
    let v = String(raw || '').trim().replace(/^["']+|["']+$/g, '').trim();
    if (!v) return '';
    if (v.includes('\\') || v.includes('/')) {
      const parts = v.split(/[\\/]+/);
      v = (parts[parts.length - 1] || '').trim();
    }
    if (!v) return '';
    if (!v.toLowerCase().endsWith('.exe')) v += '.exe';
    return v;
  }
  function findOtherGameUsingExe(exeName, currentGid) {
    const low = exeName.toLowerCase();
    return (GT.state.games || []).find((g) => g.id !== currentGid && (g.exeNames || []).some((e) => String(e).toLowerCase() === low)) || null;
  }
  async function saveExeModalList() {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const gid = document.getElementById('exeGameSelect').value;
    if (!gid) return;
    await window.pywebview.api.set_game_exes(gid, exeModalList);
    const g = exeModalGames.find((x) => x.id === gid);
    if (g) g.exeNames = [...exeModalList];
    renderExeChipsModal();
    await GT.reloadState();
  }
  async function addExeToModalGame(rawVal) {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const v = cleanExeInput(rawVal);
    if (!v) return;
    if (exeModalList.some((x) => x.toLowerCase() === v.toLowerCase())) return;
    const gid = document.getElementById('exeGameSelect').value;
    const conflict = findOtherGameUsingExe(v, gid);
    if (conflict) {
      const de = GT.isDe();
      GT.showToast(de
        ? `Hinweis: „${v}“ ist bereits mit „${conflict.title}“ verknüpft.`
        : `Note: "${v}" is already linked to "${conflict.title}".`);
    }
    exeModalList.push(v);
    await saveExeModalList();
  }
  async function refreshProcsModal() {
    const sel = document.getElementById('runningProcSelect');
    const de = GT.isDe();
    sel.innerHTML = `<option value="">${de ? 'Lade laufende Prozesse...' : 'Loading processes...'}</option>`;
    const data = await window.pywebview.api.get_running_processes_detailed();
    let html = '';
    if (data?.windowed?.length) {
      html += `<optgroup label="${de ? '🪟 Aktive Fenster' : '🪟 Active Windows'}">${data.windowed.map((w) => `<option value="${esc(w.exe)}">${esc(w.title.slice(0, 42))} — ${esc(w.exe)}</option>`).join('')}</optgroup>`;
    }
    if (data?.background?.length) {
      html += `<optgroup label="${de ? '⚙️ Hintergrundprozesse' : '⚙️ Background Processes'}">${data.background.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join('')}</optgroup>`;
    }
    sel.innerHTML = html || `<option value="">${de ? 'Keine laufenden Prozesse gefunden' : 'No running processes found'}</option>`;
    GT.syncCombo && GT.syncCombo(sel);
  }
  async function openExeModal(preselectGameId = null) {
    exeModalGames = [...(GT.state.games || [])].sort((a, b) => a.title.localeCompare(b.title));
    const sel = document.getElementById('exeGameSelect');
    sel.innerHTML = exeModalGames.length
      ? exeModalGames.map((g) => `<option value="${esc(g.id)}">${esc(g.title)}${g.exeNames?.length ? ' ✓' : ''}</option>`).join('')
      : `<option value="">${GT.isDe() ? 'Keine Spiele in der Bibliothek' : 'No games in library'}</option>`;
    if (preselectGameId && exeModalGames.some((g) => g.id === preselectGameId)) sel.value = preselectGameId;
    GT.syncCombo && GT.syncCombo(sel);
    const cur = exeModalGames.find((g) => g.id === sel.value);
    exeModalList = cur ? [...(cur.exeNames || [])] : [];
    renderExeChipsModal();
    GT.openModal('exeModal');
    await refreshProcsModal();
  }
  GT.openExeModal = openExeModal;

  document.getElementById('exeGameSelect').onchange = (e) => {
    const g = exeModalGames.find((x) => x.id === e.target.value);
    exeModalList = g ? [...(g.exeNames || [])] : [];
    renderExeChipsModal();
  };
  document.getElementById('exeChips').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rm-exe]');
    if (!rm) return;
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    exeModalList.splice(Number(rm.getAttribute('data-rm-exe')), 1);
    saveExeModalList();
  });
  document.getElementById('btnRefreshProcs').onclick = refreshProcsModal;
  document.getElementById('btnAddRunningProc').onclick = () => {
    const v = document.getElementById('runningProcSelect').value;
    if (v) addExeToModalGame(v);
  };
  const submitManualExe = () => {
    const inp = document.getElementById('manualExeInput');
    if (!inp || !inp.value.trim()) return;
    addExeToModalGame(inp.value);
    inp.value = '';
  };
  document.getElementById('btnAddManualExe').onclick = submitManualExe;
  document.getElementById('manualExeInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); submitManualExe(); }
  });

  let scannerRunning = false;
  async function runScannerModal() {
    if (scannerRunning) return;
    const scanBtn = document.getElementById('btnRunScanner');
    const custom = document.getElementById('scannerCustomFolder').value.trim();
    const st = document.getElementById('scannerStatusTxt');
    const listEl = document.getElementById('scannerResultsList');
    const de = GT.isDe();
    scannerRunning = true;
    if (scanBtn) scanBtn.disabled = true;
    st.textContent = de ? 'Scanne Steam, Epic, Battle.net, EA, Ubisoft, GOG, Xbox & Riot...' : 'Scanning Steam, Epic, Battle.net, EA, Ubisoft, GOG, Xbox & Riot...';
    listEl.innerHTML = '';
    try {
      const res = await window.pywebview.api.scan_pc_games(custom);
      scannerItems = res?.items || [];
      st.textContent = de
        ? `${scannerItems.length} installierte(s) Spiel(e) gefunden. Wähle aus, was verknüpft oder hinzugefügt werden soll:`
        : `Found ${scannerItems.length} installed game(s). Select which ones to link or add:`;
    } finally {
      scannerRunning = false;
      if (scanBtn) scanBtn.disabled = false;
    }
    if (!scannerItems.length) {
      listEl.innerHTML = `<div class="muted small-text" style="padding:16px;text-align:center;">${de ? 'Keine lokalen Spiele gefunden.' : 'No local games found.'}</div>`;
      return;
    }
    listEl.innerHTML = scannerItems.map((it, idx) => {
      const checked = Boolean(it.matchedGameId && !it.alreadyLinked);
      const badge = it.alreadyLinked
        ? `<span class="pill" style="color:#86efac;">${de ? '✓ Verknüpft' : '✓ Linked'}</span>`
        : (it.matchedGameId ? `<span class="pill" style="color:var(--accent);">${de ? '🔗 Passt zu:' : '🔗 Matches:'} ${esc(it.matchedGameTitle)}</span>` : `<span class="pill">${de ? '➕ Neu hinzufügen' : '➕ Add as new'}</span>`);
      return `
        <div class="rank-row" style="gap:10px;align-items:center;">
          <input type="checkbox" data-scan-chk="${idx}" ${checked ? 'checked' : ''} ${it.alreadyLinked ? 'disabled' : ''} />
          <div style="flex:1;min-width:0;">
            <div style="font-weight:700;font-size:.86rem;">${esc(it.title)} <span class="pill">${esc(it.launcher)}</span></div>
            <div class="small-text muted">${badge}</div>
          </div>
          <select class="small" data-scan-exe="${idx}" style="max-width:210px;">
            ${it.exes.map((e) => `<option value="${esc(e)}">${esc(e)}</option>`).join('')}
          </select>
        </div>`;
    }).join('');
  }

  document.getElementById('btnPickScannerFolder').onclick = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const res = await window.pywebview.api.pick_folder_dialog(document.getElementById('scannerCustomFolder').value);
    if (res?.ok && res.path) document.getElementById('scannerCustomFolder').value = res.path;
  };
  document.getElementById('btnRunScanner').onclick = runScannerModal;
  let applyingScannerLinks = false;
  document.getElementById('btnApplyScannerLinks').onclick = async () => {
    if (applyingScannerLinks) return;
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const links = [];
    document.querySelectorAll('[data-scan-chk]:checked').forEach((chk) => {
      const idx = Number(chk.getAttribute('data-scan-chk'));
      const it = scannerItems[idx];
      const exe = document.querySelector(`[data-scan-exe="${idx}"]`)?.value || it?.recommendedExe;
      if (!it || !exe) return;
      links.push(it.matchedGameId
        ? { action: 'link', gameId: it.matchedGameId, exe }
        : { action: 'add', title: it.title, launcher: it.launcher, exe });
    });
    if (!links.length) { GT.showToast(GT.isDe() ? 'Nichts ausgewählt.' : 'Nothing selected.'); return; }
    const btn = document.getElementById('btnApplyScannerLinks');
    applyingScannerLinks = true;
    if (btn) btn.disabled = true;
    try {
      const res = await window.pywebview.api.apply_scanner_links(links);
      if (res?.ok) {
        GT.closeModal('scannerModal');
        await GT.reloadState();
        GT.showToast(GT.isDe()
          ? `Scanner fertig: ${res.linked} verknüpft, ${res.addedGames} neu hinzugefügt!`
          : `Scanner done: ${res.linked} linked, ${res.addedGames} added!`);
      }
    } finally {
      applyingScannerLinks = false;
      if (btn) btn.disabled = false;
    }
  };

  /* ---------- WLAN QR Sync ---------- */
  async function openLanSyncModal() {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    GT.openModal('lanSyncModal');
    const qrBox = document.getElementById('lanQrBox');
    const urlBox = document.getElementById('lanUrlBox');
    qrBox.innerHTML = GT.isDe() ? 'Starte lokalen WLAN-Server...' : 'Starting local Wi-Fi server...';
    urlBox.textContent = '...';
    const excl = document.getElementById('exportExcludeKey')?.checked !== false;
    const res = await window.pywebview.api.start_lan_sync(excl);
    const modalEl = document.getElementById('lanSyncModal');
    if (!modalEl || !modalEl.classList.contains('open')) {
      window.pywebview?.api?.stop_lan_sync?.();
      return;
    }
    if (!res?.ok) {
      qrBox.innerHTML = `<span style="color:#ef4444;">Error: ${esc(res?.error || 'Unknown')}</span>`;
      return;
    }
    urlBox.textContent = res.url;
    qrBox.innerHTML = res.qrDataUri
      ? `<img src="${res.qrDataUri}" alt="QR Code" style="width:210px;height:210px;display:block;" />`
      : `<div style="padding:14px;font-size:.82rem;">${GT.isDe() ? 'QR-Bibliothek nicht verfügbar.<br>Öffne die URL unten direkt in Safari auf deinem iPhone.' : 'QR library unavailable.<br>Open the URL below directly in Safari on your iPhone.'}</div>`;
  }
  document.getElementById('btnCloseLanSync').onclick = () => GT.closeModal('lanSyncModal');
  document.getElementById('btnStopLanSync').onclick = () => GT.closeModal('lanSyncModal');

  /* ---------- Settings View ---------- */
  function updateStoragePreviewUI() {
    const de = GT.isDe();
    const mode = document.querySelector('input[name="dsStorageMode"]:checked')?.value || 'standard';
    document.querySelectorAll('.storage-opt').forEach((c) => c.classList.toggle('active', c.getAttribute('data-smode') === mode));
    document.getElementById('dsCustomStorageRow').style.display = mode === 'custom' ? '' : 'none';
    if (GT.demoMode) {
      document.getElementById('dsStoragePathPreview').textContent = de
        ? '🧪 Demo-Sandbox aktiv — Speicherort-Wechsel ist geschützt.'
        : '🧪 Demo Sandbox active — storage location switching is protected.';
      return;
    }
    if (lastStorageInfo) {
      let target = lastStorageInfo.standardDir;
      if (mode === 'portable') target = lastStorageInfo.portableDir;
      else if (mode === 'custom') target = document.getElementById('dsCustomStorageDir').value.trim() || (de ? '(bitte Ordner wählen)' : '(please choose a folder)');
      document.getElementById('dsStoragePathPreview').textContent = `${de ? 'Aktiv' : 'Active'}: ${lastStorageInfo.activeDir}\n${de ? 'Ziel' : 'Target'}: ${target}`;
    }
  }

  function renderBackupListUI(binfo) {
    const stEl = document.getElementById('dsBackupLiveStats');
    const listEl = document.getElementById('dsBackupList');
    const de = GT.isDe();
    if (GT.demoMode) {
      if (stEl) stEl.textContent = de ? '🧪 Demo-Modus: Echte Backups geschützt' : '🧪 Demo Mode: Real backups protected';
      if (listEl) listEl.innerHTML = `<span class="small-text muted">${de ? 'Im Demo-Modus werden keine echten Backup-Dateien angezeigt oder verändert.' : 'Real backup files are hidden and protected while Demo Mode is active.'}</span>`;
      return;
    }
    if (!binfo) return;
    stEl.textContent = de
      ? `Aktuell: ${binfo.count} Backups · ${Number(binfo.totalMB || 0).toFixed(2)} MB`
      : `Current: ${binfo.count} backups · ${Number(binfo.totalMB || 0).toFixed(2)} MB`;
    const files = binfo.files || [];
    if (!files.length) { listEl.innerHTML = `<span class="small-text muted">${de ? 'Noch keine Backups vorhanden.' : 'No backups yet.'}</span>`; return; }
    const labels = de
      ? { exit: 'Beenden', manual: 'Manuell', session: 'Session', pre_restore: 'Vor Restore', pre_import: 'Vor Import', pre_reset: 'Vor Reset', pre_backfill_dates: 'Vor Daten' }
      : { exit: 'Exit', manual: 'Manual', session: 'Session', pre_restore: 'Pre-Restore', pre_import: 'Pre-Import', pre_reset: 'Pre-Reset', pre_backfill_dates: 'Pre-Dates' };
    listEl.innerHTML = files.map((f) => `
      <div class="backup-row">
        <span style="font-weight:600;">${esc(f.createdAt)}${f.isWeeklyMilestone ? `<span class="bk-weekly-badge" title="${de ? 'Geschütztes Wochen-Backup' : 'Protected weekly milestone'}">🛡️ ${de ? 'Woche' : 'Weekly'}</span>` : ''}</span>
        <span class="pill">${esc(labels[f.reason] || f.reason)}</span>
        <span class="muted">${esc(f.sizeKB)} KB</span>
        <button class="small ghost" data-restore-bk="${esc(f.file)}" type="button">↩️ ${de ? 'Wiederherstellen' : 'Restore'}</button>
      </div>`).join('');
  }

  function flashSavedBadge() {
    const b = document.getElementById('setSavedBadge');
    if (!b) return;
    b.textContent = GT.t('set_saved');
    b.classList.add('show');
    clearTimeout(savedBadgeTimer);
    savedBadgeTimer = setTimeout(() => b.classList.remove('show'), 1800);
  }

  function renderIgnoredProcChips() {
    const wrap = document.getElementById('ignoredProcChips');
    if (!wrap) return;
    wrap.innerHTML = ignoredProcsArr.length
      ? ignoredProcsArr.map((p, idx) => `<span class="proc-chip">${esc(p)} <span class="rm" data-rm-ign="${idx}">×</span></span>`).join('')
      : `<span class="small-text muted">—</span>`;
  }

  function renderCustomLauncherChips() {
    const wrap = document.getElementById('customLauncherChips');
    if (!wrap) return;
    const list = GT.state.customLaunchers || [];
    wrap.innerHTML = list.length
      ? list.map((l, idx) => `<span class="proc-chip">🚀 ${esc(l)} <span class="rm" data-rm-launcher="${idx}">×</span></span>`).join('')
      : `<span class="small-text muted">${GT.isDe() ? 'Keine eigenen Launcher angelegt.' : 'No custom launchers added yet.'}</span>`;
  }

  function applySettingsSearch(rawQuery) {
    const q = String(rawQuery || '').trim().toLowerCase();
    const emptyEl = document.getElementById('setSearchEmpty');
    const panes = [...document.querySelectorAll('#setContentRoot .set-pane')];
    const navBtns = [...document.querySelectorAll('#setTabs [data-set-tab]')];

    if (!q) {
      if (emptyEl) emptyEl.classList.remove('show');
      panes.forEach((p) => {
        p.classList.toggle('active', p.id === `setPane-${activeSettingsTab}`);
        p.querySelectorAll('.set-card, .set-row').forEach((el) => el.classList.remove('search-hidden'));
      });
      navBtns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-set-tab') === activeSettingsTab));
      return;
    }

    navBtns.forEach((b) => b.classList.remove('active'));
    let totalMatches = 0;

    panes.forEach((p) => {
      let paneHasMatch = false;
      p.querySelectorAll('.set-card').forEach((card) => {
        const rows = [...card.querySelectorAll('.set-row')];
        const headTxt = (card.querySelector('.set-card-head')?.textContent || '').toLowerCase();
        const subTxt = (card.querySelector('.set-card-sub')?.textContent || '').toLowerCase();
        const headMatch = headTxt.includes(q) || subTxt.includes(q);

        if (rows.length) {
          let anyRow = false;
          rows.forEach((row) => {
            const match = headMatch || row.textContent.toLowerCase().includes(q);
            row.classList.toggle('search-hidden', !match);
            if (match) anyRow = true;
          });
          card.classList.toggle('search-hidden', !anyRow);
          if (anyRow) { paneHasMatch = true; totalMatches++; }
        } else {
          const match = card.textContent.toLowerCase().includes(q);
          card.classList.toggle('search-hidden', !match);
          if (match) { paneHasMatch = true; totalMatches++; }
        }
      });
      p.classList.toggle('active', paneHasMatch);
    });

    if (emptyEl) emptyEl.classList.toggle('show', totalMatches === 0);
    const storCard = document.getElementById('storageBreakdownCard');
    if (storCard && !storCard.classList.contains('search-hidden')) {
      const totTxt = document.getElementById('storageBreakdownTotal')?.textContent || '';
      if (!totTxt || totTxt === '—') renderStorageBreakdown();
    }
  }

  function renderCoverCacheInfo(cinfo) {
    const pill = document.getElementById('coverCacheStatsPill');
    if (!pill) return;
    if (GT.demoMode) {
      pill.textContent = GT.isDe() ? '🧪 Demo (geschützt)' : '🧪 Demo (protected)';
      return;
    }
    if (!cinfo) return;
    const lbl = GT.isDe() ? 'Dateien' : 'files';
    pill.textContent = `${cinfo.count} ${lbl} · ${Number(cinfo.totalMB || 0).toFixed(2)} MB`;
  }

  const SETTINGS_TAB_ALIAS = {
    general: 'appearance',
    appearance: 'appearance',
    tracking: 'tracking',
    media: 'metadata',
    metadata: 'metadata',
    sync: 'sync',
    storage: 'sync',
    health: 'maintenance',
    maintenance: 'maintenance',
    help: 'help',
  };

  let settingsRenderSeq = 0;
  async function renderSettingsView(tabName = null) {
    const mySeq = ++settingsRenderSeq;
    settingsLoaded = false;
    const sInp = document.getElementById('settingsSearchInput');
    if (tabName) {
      activeSettingsTab = SETTINGS_TAB_ALIAS[tabName] || 'appearance';
      if (sInp && sInp.value) { sInp.value = ''; applySettingsSearch(''); }
      document.querySelectorAll('#setTabs [data-set-tab]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-set-tab') === activeSettingsTab));
    const rhBtn = document.getElementById('btnRailHelp'); if (rhBtn) rhBtn.classList.toggle('active', GT.activeView === 'settings' && activeSettingsTab === 'help');
      document.querySelectorAll('.set-pane').forEach((p) => p.classList.toggle('active', p.id === `setPane-${activeSettingsTab}`));
      if (activeSettingsTab === 'help') loadHelpModal();
    } else if (sInp && sInp.value.trim()) {
      applySettingsSearch(sInp.value);
    }
    if (activeSettingsTab === 'maintenance') renderStorageBreakdown();

    GT.applyVisualSettings();
    document.getElementById('setRawgKey').value = GT.state.rawgKey || '';
    document.getElementById('setRawgStatus').textContent = GT.state.rawgKey ? (GT.isDe() ? '✓ RAWG API-Key gespeichert' : '✓ RAWG API key saved') : (GT.isDe() ? 'Kein Key gesetzt (Steam/CheapShark & Wikidata funktionieren trotzdem)' : 'No key set (Steam/CheapShark & Wikidata still work)');
    const games = GT.state.games || [];
    const mC = games.filter((g) => !g.cover).length, mG = games.filter((g) => !g.genres?.length).length, mD = games.filter((g) => !g.releaseDate).length;
    document.getElementById('setMissingMetaSummary').textContent = GT.isDe()
      ? `${mC} ohne Cover · ${mG} ohne Genre · ${mD} ohne Release-Datum`
      : `${mC} missing cover · ${mG} missing genre · ${mD} missing release date`;
    const mH = games.filter((g) => !g.estimatedManual && (!g.estimatedHours || !g.hltbData)).length;
    const hltbSumEl = document.getElementById('setMissingHltbSummary');
    if (hltbSumEl) {
      hltbSumEl.textContent = GT.isDe()
        ? `${mH} von ${games.length} Spielen ohne HLTB-Schätzung`
        : `${mH} of ${games.length} games missing estimated length (HLTB)`;
    }

    const ds = GT.demoMode ? (GT.state.desktopSettings || {}) : await window.pywebview.api.get_desktop_settings();
    if (mySeq !== settingsRenderSeq || !ds) return;
    document.getElementById('dsAutostart').checked = Boolean(ds.autostartEnabled);
    document.getElementById('dsStartMin').checked = Boolean(ds.startMinimized);
    document.getElementById('dsMinOnClose').checked = Boolean(ds.minimizeToTrayOnClose);
    document.getElementById('dsNotifAll').checked = Boolean(ds.notificationsEnabled);
    document.getElementById('dsNotifShot').checked = Boolean(ds.notifyOnScreenshot);
    document.getElementById('dsMinSess').value = ds.minSessionMinutes ?? 2;
    document.getElementById('dsPollSec').value = ds.pollIntervalSec ?? 5;
    document.getElementById('dsAutoSave').value = ds.autoSaveMinutes ?? 5;
    const graceVal = Math.max(0, Math.min(5, Math.round(Number(ds.crashGraceMinutes ?? 3))));
    const graceEl = document.getElementById('dsCrashGrace');
    if (graceEl) graceEl.value = graceVal;
    const graceLbl = document.getElementById('dsCrashGraceVal');
    if (graceLbl) graceLbl.textContent = graceVal === 0 ? (GT.isDe() ? 'Aus' : 'Off') : `${graceVal} ${GT.isDe() ? 'Min.' : 'min'}`;
    document.getElementById('dsAutoStatus').checked = ds.autoStatusOnTrack !== false;
    ignoredProcsArr = Array.isArray(ds.ignoredProcesses) ? [...ds.ignoredProcesses] : [];
    renderIgnoredProcChips();
    renderCustomLauncherChips();
    document.getElementById('dsCurrency').value = ds.currencySymbol || '€';
    document.getElementById('dsPlaytimeFormat').value = ds.playtimeFormat || 'decimal';
    document.getElementById('dsStartView').value = ds.defaultStartView || 'library';
    document.getElementById('dsHltbMetric').value = ds.hltbMetric || 'main_extra';
    document.getElementById('setSoundEnabled').checked = GT.state.soundEnabled !== false;
    document.getElementById('dsCasinoConfetti').checked = ds.casinoConfettiEnabled !== false;
    renderCoverCacheInfo(ds.coverCacheInfo);
    document.getElementById('dsShotWatch').checked = ds.screenshotWatchEnabled !== false;
    document.getElementById('dsShotMode').value = ds.screenshotCopyMode === 'move' ? 'move' : 'copy';
    document.getElementById('dsShotDir').value = ds.customScreenshotDir || '';
    document.getElementById('dsDetectedShotHint').textContent = ds.detectedScreenshotDir ? `Auto-detected: ${ds.detectedScreenshotDir}` : 'No default folder detected';
    document.getElementById('dsCoverCache').checked = ds.coverCacheEnabled !== false;
    document.getElementById('dsAutoBackup').checked = ds.autoBackupEnabled !== false;
    document.getElementById('dsAutoBackupSession').checked = ds.autoBackupOnSessionEnd !== false;
    document.getElementById('dsBackupDir').value = ds.autoBackupDir || '';
    const glLayEl = document.getElementById('dsBgGlassLayout');
    if (glLayEl) glLayEl.value = ds.bgGlassLayout === 'flush' ? 'flush' : 'floating';
    document.getElementById('dsBgLogoMode').value = ds.bgLogoMode === 'off' ? 'off' : 'center';
    const bgOpVal = Math.max(0, Math.min(40, Math.round(Number(ds.bgLogoOpacity ?? 12))));
    document.getElementById('dsBgLogoOpacity').value = bgOpVal;
    const bgOpLbl = document.getElementById('dsBgLogoOpacityVal');
    if (bgOpLbl) bgOpLbl.textContent = `${bgOpVal}%`;
    const bgSzVal = Math.max(40, Math.min(140, Math.round(Number(ds.bgLogoSize ?? 85))));
    const bgSzEl = document.getElementById('dsBgLogoSize');
    if (bgSzEl) bgSzEl.value = bgSzVal;
    const bgSzLbl = document.getElementById('dsBgLogoSizeVal');
    if (bgSzLbl) bgSzLbl.textContent = `${bgSzVal}%`;
    const bgSpVal = Math.max(0, Math.min(100, Math.round(Number(ds.bgLogoSpread ?? 55))));
    const bgSpEl = document.getElementById('dsBgLogoSpread');
    if (bgSpEl) bgSpEl.value = bgSpVal;
    const bgSpLbl = document.getElementById('dsBgLogoSpreadVal');
    if (bgSpLbl) bgSpLbl.textContent = bgSpVal === 0 ? (GT.isDe() ? 'Aus' : 'Off') : `${bgSpVal}%`;
    const bgGwVal = Math.max(0, Math.min(100, Math.round(Number(ds.bgLogoGlow ?? 55))));
    const bgGwEl = document.getElementById('dsBgLogoGlow');
    if (bgGwEl) bgGwEl.value = bgGwVal;
    const bgGwLbl = document.getElementById('dsBgLogoGlowVal');
    if (bgGwLbl) bgGwLbl.textContent = bgGwVal === 0 ? (GT.isDe() ? 'Aus' : 'Off') : `${bgGwVal}%`;
    const glVal = ds.bgGlassIntensity !== undefined && ds.bgGlassIntensity !== null
      ? Math.max(0, Math.min(100, Math.round(Number(ds.bgGlassIntensity) || 0)))
      : (ds.bgGlassCards === false ? 0 : 40);
    document.getElementById('dsBgGlassIntensity').value = glVal;
    const glLbl = document.getElementById('dsBgGlassIntensityVal');
    if (glLbl) glLbl.textContent = glVal === 0 ? (GT.isDe() ? 'Aus' : 'Off') : `${glVal}%`;
    document.getElementById('dsDynamicCoverColor').checked = ds.dynamicCoverColor !== false;
    document.getElementById('dsDisplayFont').value = ds.displayFont === 'tech' ? 'tech' : 'default';
    document.getElementById('dsReduceAnimations').checked = Boolean(ds.reduceAnimations);
    document.getElementById('dsCardShowHltb').checked = ds.cardShowHltb !== false;
    document.getElementById('dsCardShowEph').checked = ds.cardShowEph !== false;
    document.getElementById('dsCardShowGenres').checked = ds.cardShowGenres !== false;
    document.getElementById('dsCardShowYear').checked = ds.cardShowYear !== false;
    document.getElementById('dsProtectWeeklyBackups').checked = ds.protectWeeklyBackups !== false;
    document.getElementById('dsBackupLimitMode').value = ds.autoBackupLimitMode || 'both';
    document.getElementById('dsBackupRet').value = ds.autoBackupRetention ?? 15;
    document.getElementById('dsBackupMaxMB').value = ds.autoBackupMaxMB ?? 50;
    document.getElementById('dsDefaultBackupHint').textContent = GT.demoMode
      ? (GT.isDe() ? '🧪 Demo-Sandbox (echter Backup-Ordner geschützt)' : '🧪 Demo Sandbox (real backup folder protected)')
      : `${GT.isDe() ? 'Standard' : 'Default'}: ${ds.defaultBackupDir || ''}`;

    lastStorageInfo = GT.demoMode ? null : ds.storageInfo;
    if (GT.demoMode) {
      const w = document.getElementById('dsStorageWarning');
      if (w) w.style.display = 'none';
      updateStoragePreviewUI();
    } else if (lastStorageInfo) {
      const r = document.querySelector(`input[name="dsStorageMode"][value="${lastStorageInfo.mode}"]`);
      if (r) r.checked = true;
      document.getElementById('dsCustomStorageDir').value = lastStorageInfo.customDir || '';
      const w = document.getElementById('dsStorageWarning');
      if (lastStorageInfo.fallbackWarning) { w.textContent = `⚠️ ${lastStorageInfo.fallbackWarning}`; w.style.display = ''; }
      else w.style.display = 'none';
      updateStoragePreviewUI();
    }
    renderSidebarIconPicker();
    renderBackupListUI(GT.demoMode ? null : ds.backupInfo);
    settingsLoaded = true;
  }
  GT.renderSettingsView = renderSettingsView;

  async function saveDesktopSettingsFromUI(silent = true) {
    if (!settingsLoaded) return;
    const prevMetric = GT.state.desktopSettings?.hltbMetric || 'main_extra';
    const nextMetric = document.getElementById('dsHltbMetric').value;
    const prevBkDir = GT.state.desktopSettings?.autoBackupDir || '';
    const prevBkWeekly = GT.state.desktopSettings?.protectWeeklyBackups !== false;
    const payload = {
      autostartEnabled: document.getElementById('dsAutostart').checked,
      startMinimized: document.getElementById('dsStartMin').checked,
      minimizeToTrayOnClose: document.getElementById('dsMinOnClose').checked,
      notificationsEnabled: document.getElementById('dsNotifAll').checked,
      notifyOnScreenshot: document.getElementById('dsNotifShot').checked,
      uiDensity: document.getElementById('setUiDensity').value,
      accentOverride: GT.state.desktopSettings?.accentOverride || 'auto',
      playtimeFormat: document.getElementById('dsPlaytimeFormat').value,
      currencySymbol: document.getElementById('dsCurrency').value,
      defaultStartView: document.getElementById('dsStartView').value,
      hltbMetric: nextMetric,
      casinoConfettiEnabled: document.getElementById('dsCasinoConfetti').checked,
      minSessionMinutes: Number(document.getElementById('dsMinSess').value) || 2,
      pollIntervalSec: Number(document.getElementById('dsPollSec').value) || 5,
      autoSaveMinutes: Number(document.getElementById('dsAutoSave').value) || 5,
      crashGraceMinutes: Math.max(0, Math.min(5, Math.round(Number(document.getElementById('dsCrashGrace')?.value ?? 3)))),
      autoStatusOnTrack: document.getElementById('dsAutoStatus').checked,
      ignoredProcesses: [...ignoredProcsArr],
      screenshotWatchEnabled: document.getElementById('dsShotWatch').checked,
      screenshotCopyMode: document.getElementById('dsShotMode').value,
      customScreenshotDir: document.getElementById('dsShotDir').value.trim(),
      coverCacheEnabled: document.getElementById('dsCoverCache').checked,
      autoBackupEnabled: document.getElementById('dsAutoBackup').checked,
      autoBackupOnSessionEnd: document.getElementById('dsAutoBackupSession').checked,
      autoBackupDir: document.getElementById('dsBackupDir').value.trim(),
      autoBackupLimitMode: document.getElementById('dsBackupLimitMode').value,
      autoBackupRetention: Number(document.getElementById('dsBackupRet').value) || 15,
      autoBackupMaxMB: Number(document.getElementById('dsBackupMaxMB').value) || 50,
      bgGlassLayout: document.getElementById('dsBgGlassLayout')?.value === 'flush' ? 'flush' : 'floating',
      bgLogoMode: document.getElementById('dsBgLogoMode').value,
      bgLogoOpacity: Number(document.getElementById('dsBgLogoOpacity').value) || 0,
      bgLogoSize: Number(document.getElementById('dsBgLogoSize')?.value) || 85,
      bgLogoSpread: Number(document.getElementById('dsBgLogoSpread')?.value) || 0,
      bgLogoGlow: Number(document.getElementById('dsBgLogoGlow')?.value) || 0,
      bgGlassIntensity: Number(document.getElementById('dsBgGlassIntensity').value) || 0,
      bgGlassCards: (Number(document.getElementById('dsBgGlassIntensity').value) || 0) > 0,
      dynamicCoverColor: document.getElementById('dsDynamicCoverColor').checked,
      displayFont: document.getElementById('dsDisplayFont').value,
      reduceAnimations: document.getElementById('dsReduceAnimations').checked,
      cardShowHltb: document.getElementById('dsCardShowHltb').checked,
      cardShowEph: document.getElementById('dsCardShowEph').checked,
      cardShowGenres: document.getElementById('dsCardShowGenres').checked,
      cardShowYear: document.getElementById('dsCardShowYear').checked,
      protectWeeklyBackups: document.getElementById('dsProtectWeeklyBackups').checked,
    };
    if (GT.demoMode) {
      GT.state.desktopSettings = { ...(GT.state.desktopSettings || {}), ...payload };
      if (prevMetric !== nextMetric) {
        for (const g of (GT.state.games || [])) {
          if (g.estimatedManual || !g.hltbData) continue;
          const hd = g.hltbData;
          const v = nextMetric === 'main'
            ? (hd.main || hd.main_extra || hd.completionist)
            : (nextMetric === 'completionist' ? (hd.completionist || hd.main_extra || hd.main) : (hd.main_extra || hd.main || hd.completionist));
          if (v && Number(v) > 0) g.estimatedHours = Number(v);
        }
      }
      GT.applyVisualSettings();
      if (GT.activeView === 'library') GT.renderLibrary();
      else if (GT.activeView === 'backlog') GT.renderBacklog();
      else if (GT.activeView === 'stats' && GT.renderStats) GT.renderStats();
      flashSavedBadge();
      return;
    }
    const res = await window.pywebview.api.save_desktop_settings(payload);
    if (res?.ok) {
      GT.state.desktopSettings = { ...GT.state.desktopSettings, ...res.settings };
      GT.applyVisualSettings();
      if (GT.activeView === 'library' && GT.renderDetailPanel) GT.renderDetailPanel();
      if (GT.syncCasinoControlsFromState) GT.syncCasinoControlsFromState();
      if (payload.autoBackupDir !== prevBkDir || payload.protectWeeklyBackups !== prevBkWeekly) {
        const binfo = await window.pywebview.api.get_backup_info();
        renderBackupListUI(binfo);
      }
      if (prevMetric !== nextMetric) {
        const fresh = await window.pywebview.api.get_state();
        if (fresh && typeof fresh === 'object') GT.state = fresh;
      }
      refreshStatusBar();
      flashSavedBadge();
      if (!silent) GT.showToast(GT.t('toast_settings_saved'));
    }
  }

  function switchSettingsTabOnly(tabName) {
    activeSettingsTab = SETTINGS_TAB_ALIAS[tabName] || 'appearance';
    const sInp = document.getElementById('settingsSearchInput');
    if (sInp && sInp.value) { sInp.value = ''; applySettingsSearch(''); }
    document.querySelectorAll('#setTabs [data-set-tab]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-set-tab') === activeSettingsTab));
    const rhBtn = document.getElementById('btnRailHelp');
    if (rhBtn) rhBtn.classList.toggle('active', GT.activeView === 'settings' && activeSettingsTab === 'help');
    document.querySelectorAll('.set-pane').forEach((p) => p.classList.toggle('active', p.id === `setPane-${activeSettingsTab}`));
    const mc = document.getElementById('mainContent');
    if (mc) mc.scrollTop = 0;
    if (activeSettingsTab === 'help') loadHelpModal();
    if (activeSettingsTab === 'maintenance') renderStorageBreakdown();
  }
  document.getElementById('setTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-set-tab]');
    if (!b) return;
    const targetTab = b.getAttribute('data-set-tab');
    if (settingsLoaded) switchSettingsTabOnly(targetTab);
    else renderSettingsView(targetTab);
  });
  function renderSidebarIconPicker() {
    const host = document.getElementById('setSidebarIconPicker');
    if (!host || !GT.SIDEBAR_ICON_PACK || !GT.SIDEBAR_ICON_SLOTS) return;
    const de = GT.isDe();
    const curMap = GT.state.desktopSettings?.sidebarIcons || {};
    host.innerHTML = GT.SIDEBAR_ICON_SLOTS.map(({ slot, labelKey }) => {
      const choices = GT.SIDEBAR_ICON_PACK[slot] || [];
      const activeId = (choices.find((c) => c.id === curMap[slot]) || choices[0])?.id || '';
      const btns = choices.map((c) => `
        <button class="icon-choice-btn ${c.id === activeId ? 'active' : ''}" type="button"
          data-pick-rail-slot="${esc(slot)}" data-pick-rail-icon="${esc(c.id)}"
          title="${esc(de ? c.de : c.en)}" aria-label="${esc(de ? c.de : c.en)}">${c.svg}</button>`).join('');
      return `
        <div class="icon-picker-row">
          <span class="icon-picker-label">${esc(GT.t(labelKey))}</span>
          <div class="icon-picker-choices">${btns}</div>
        </div>`;
    }).join('');
  }
  GT.renderSidebarIconPicker = renderSidebarIconPicker;

  document.getElementById('setSidebarIconPicker')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-pick-rail-slot]');
    if (!btn) return;
    const slot = btn.getAttribute('data-pick-rail-slot');
    const iconId = btn.getAttribute('data-pick-rail-icon');
    if (!slot || !iconId) return;
    const nextIcons = { ...(GT.state.desktopSettings?.sidebarIcons || {}), [slot]: iconId };
    if (!GT.state.desktopSettings) GT.state.desktopSettings = {};
    GT.state.desktopSettings.sidebarIcons = nextIcons;
    GT.renderSidebarIcons && GT.renderSidebarIcons();
    renderSidebarIconPicker();
    if (!GT.demoMode) await window.pywebview?.api?.save_desktop_settings?.({ sidebarIcons: nextIcons });
    flashSavedBadge();
  });

  document.getElementById('btnResetSidebarIcons')?.addEventListener('click', async () => {
    if (!GT.state.desktopSettings) GT.state.desktopSettings = {};
    GT.state.desktopSettings.sidebarIcons = {};
    GT.renderSidebarIcons && GT.renderSidebarIcons();
    renderSidebarIconPicker();
    if (!GT.demoMode) await window.pywebview?.api?.save_desktop_settings?.({ sidebarIcons: {} });
    flashSavedBadge();
    GT.showToast(GT.isDe() ? 'Standard-Icons wiederhergestellt' : 'Default sidebar icons restored');
  });

  document.getElementById('themeSwatchRow').addEventListener('click', async (e) => {
    const c = e.target.closest('[data-theme-pick]');
    if (!c) return;
    const th = c.getAttribute('data-theme-pick');
    GT.state.theme = th;
    GT.applyVisualSettings();
    if (!GT.demoMode) await window.pywebview.api.update_app_prefs({ theme: th });
    flashSavedBadge();
  });
  // setUiDensity handled via [data-autosave-ds]
  const langSelEl = document.getElementById('setLang');
  if (langSelEl) {
    langSelEl.onchange = async (e) => {
      const nextLang = e.target.value === 'de' ? 'de' : 'en';
      GT.state.lang = nextLang;
      if (!GT.demoMode) await window.pywebview.api.update_app_prefs({ lang: nextLang });
      GT.applyVisualSettings();
      GT.renderAll();
      refreshStatusBar();
      flashSavedBadge();
      GT.showToast(nextLang === 'de' ? 'Sprache: Deutsch' : 'Language: English');
    };
  }

  // Retroactive 1-Click HLTB Hybrid Batch Runner
  let hltbPollTimer = null;
  GT.stopHltbPolling = () => { if (hltbPollTimer) { clearInterval(hltbPollTimer); hltbPollTimer = null; } };
  function updateHltbBatchUI(st) {
    const startBtn = document.getElementById('btnStartHltbBatch');
    const stopBtn = document.getElementById('btnStopHltbBatch');
    const wrap = document.getElementById('hltbProgressWrap');
    const fill = document.getElementById('hltbProgressFill');
    const txt = document.getElementById('hltbProgressText');
    if (!startBtn || !wrap) return;
    if (st.running) {
      startBtn.disabled = true;
      stopBtn.style.display = '';
      wrap.style.display = 'flex';
      const pct = st.total > 0 ? Math.round((st.processed / st.total) * 100) : 0;
      fill.style.width = `${pct}%`;
      txt.textContent = `${st.processed} / ${st.total}: ${st.currentTitle || '...'} (HLTB: ${st.hltbHits}, RAWG: ${st.rawgHits})`;
    } else {
      startBtn.disabled = false;
      stopBtn.style.display = 'none';
      if (st.finished) {
        wrap.style.display = 'flex';
        fill.style.width = '100%';
        txt.textContent = GT.isDe()
          ? `Fertig: ${st.updated} / ${st.total} aktualisiert (HLTB: ${st.hltbHits}, RAWG: ${st.rawgHits})`
          : `Done: ${st.updated} / ${st.total} updated (HLTB: ${st.hltbHits}, RAWG: ${st.rawgHits})`;
      }
    }
  }
  const btnStartHltb = document.getElementById('btnStartHltbBatch');
  const btnStopHltb = document.getElementById('btnStopHltbBatch');
  if (btnStartHltb) {
    btnStartHltb.onclick = async () => {
      if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
      const res = await window.pywebview.api.start_hltb_batch();
      if (res?.alreadyComplete) {
        GT.showToast(GT.isDe() ? 'Alle Spiele haben bereits eine HLTB-Schätzung!' : 'All games already have an estimated length!');
        return;
      }
      if (res?.ok && res.status) {
        updateHltbBatchUI(res.status);
        clearInterval(hltbPollTimer);
        let hltbPollBusy = false;
        hltbPollTimer = setInterval(async () => {
          if (hltbPollBusy) return;
          hltbPollBusy = true;
          try {
            const st = await window.pywebview.api.get_hltb_batch_status();
            updateHltbBatchUI(st);
            if (!st?.running) {
              clearInterval(hltbPollTimer);
              hltbPollTimer = null;
              await GT.reloadState();
              GT.showToast(st?.offlineAborted
                ? (GT.isDe() ? `HLTB-Batch abgebrochen (Offline) – ${st.updated} Spiele aktualisiert` : `HLTB batch stopped (offline) – ${st.updated} games updated`)
                : (GT.isDe() ? `HLTB-Batch fertig: ${st?.updated || 0} Spiele aktualisiert` : `HLTB batch complete: ${st?.updated || 0} games updated`));
            }
          } catch (_) {
            clearInterval(hltbPollTimer);
            hltbPollTimer = null;
          } finally {
            hltbPollBusy = false;
          }
        }, 700);
      }
    };
  }
  if (btnStopHltb) {
    btnStopHltb.onclick = async () => {
      await window.pywebview.api.stop_hltb_batch();
    };
  }
  document.getElementById('btnSaveRawgKey').onclick = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    await window.pywebview.api.update_app_prefs({ rawgKey: document.getElementById('setRawgKey').value.trim() });
    await GT.reloadState();
    GT.showToast(GT.isDe() ? 'RAWG API-Key gespeichert' : 'RAWG API key saved');
  };
  document.querySelectorAll('[data-autosave-ds]').forEach((el) => {
    el.addEventListener('change', () => saveDesktopSettingsFromUI(true));
  });
  document.getElementById('settingsSearchInput').addEventListener('input', GT.debounce ? GT.debounce((e) => applySettingsSearch(e.target.value), 90) : ((e) => applySettingsSearch(e.target.value)));

  document.getElementById('accentSwatchRow').addEventListener('click', (e) => {
    const pill = e.target.closest('[data-accent-pick]');
    if (!pill) return;
    GT.state.desktopSettings.accentOverride = pill.getAttribute('data-accent-pick');
    GT.applyVisualSettings();
    saveDesktopSettingsFromUI(true);
  });

  document.getElementById('setSoundEnabled').addEventListener('change', async (e) => {
    GT.state.soundEnabled = e.target.checked;
    if (!GT.demoMode) await window.pywebview.api.update_app_prefs({ soundEnabled: GT.state.soundEnabled });
    if (GT.syncCasinoControlsFromState) GT.syncCasinoControlsFromState();
    flashSavedBadge();
  });

  document.getElementById('customLauncherChips').addEventListener('click', async (e) => {
    const rm = e.target.closest('[data-rm-launcher]');
    if (!rm) return;
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const next = [...(GT.state.customLaunchers || [])];
    next.splice(Number(rm.getAttribute('data-rm-launcher')), 1);
    GT.state.customLaunchers = next;
    await window.pywebview.api.update_app_prefs({ customLaunchers: next });
    renderCustomLauncherChips();
    flashSavedBadge();
  });
  const addCustomLauncher = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const inp = document.getElementById('newCustomLauncherInput');
    const v = inp.value.trim();
    if (!v) return;
    const next = [...(GT.state.customLaunchers || [])];
    if (!next.some((x) => x.toLowerCase() === v.toLowerCase()) && !GT.STANDARD_LAUNCHERS.some((x) => x.toLowerCase() === v.toLowerCase())) {
      next.push(v);
      GT.state.customLaunchers = next;
      await window.pywebview.api.update_app_prefs({ customLaunchers: next });
      renderCustomLauncherChips();
      flashSavedBadge();
    }
    inp.value = '';
  };
  document.getElementById('btnAddCustomLauncher').onclick = addCustomLauncher;
  document.getElementById('newCustomLauncherInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addCustomLauncher(); }
  });
  document.getElementById('ignoredProcChips').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rm-ign]');
    if (!rm) return;
    ignoredProcsArr.splice(Number(rm.getAttribute('data-rm-ign')), 1);
    renderIgnoredProcChips();
    saveDesktopSettingsFromUI(true);
  });
  const addIgnProc = () => {
    const inp = document.getElementById('newIgnoredProcInput');
    let v = inp.value.trim();
    if (!v) return;
    if (!v.toLowerCase().endsWith('.exe')) v += '.exe';
    if (!ignoredProcsArr.some((x) => x.toLowerCase() === v.toLowerCase())) {
      ignoredProcsArr.push(v);
      renderIgnoredProcChips();
      saveDesktopSettingsFromUI(true);
    }
    inp.value = '';
  };
  document.getElementById('btnAddIgnoredProc').onclick = addIgnProc;
  document.getElementById('newIgnoredProcInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addIgnProc(); }
  });
  document.getElementById('btnClearCoverCache').onclick = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const msg = GT.isDe()
      ? 'Alle lokal zwischengespeicherten Cover-Bilder entfernen? (Online-Cover-URLs bleiben unverändert.)'
      : 'Remove all locally cached cover images? (Your online cover URLs remain untouched.)';
    if (!await GT.confirm(msg, GT.isDe() ? 'Cover-Cache leeren' : 'Clear Cover Cache', true)) return;
    const res = await window.pywebview.api.clear_cover_cache();
    if (res?.ok) {
      renderCoverCacheInfo(res.info);
      renderStorageBreakdown();
      await GT.reloadState();
      GT.showToast(GT.isDe() ? `${res.removed} Cover aus dem Cache gelöscht` : `Cleared ${res.removed} cached cover(s)`);
    }
  };
  document.getElementById('btnResetSettingsOnly').onclick = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const msg = GT.isDe()
      ? 'Alle App-Einstellungen (Theme, Sprache, Währung, Tracker-Optionen) auf Werkseinstellungen zurücksetzen?\n\nDeine Spiele, Sessions, GOTY & Screenshots bleiben komplett erhalten.'
      : 'Reset all app settings (theme, language, currency, tracker options) to defaults?\n\nYour games, sessions, GOTY & screenshots will stay completely untouched.';
    if (!await GT.confirm(msg, GT.t('set_reset_settings_title'))) return;
    const res = await window.pywebview.api.reset_settings_only();
    if (res?.ok) {
      GT._sortRestored = false;
      await GT.reloadState();
      renderSettingsView('appearance');
      refreshStatusBar();
      GT.showToast(GT.isDe() ? 'Einstellungen zurückgesetzt' : 'Settings reset to defaults');
    }
  };
  document.querySelectorAll('input[name="dsStorageMode"]').forEach((r) => { r.onchange = updateStoragePreviewUI; });
  document.getElementById('dsCustomStorageDir').oninput = updateStoragePreviewUI;

  document.getElementById('btnPickShotDir').onclick = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const r = await window.pywebview.api.pick_folder_dialog(document.getElementById('dsShotDir').value);
    if (r?.ok && r.path) { document.getElementById('dsShotDir').value = r.path; saveDesktopSettingsFromUI(true); }
  };
  document.getElementById('btnPickBackupDir').onclick = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const r = await window.pywebview.api.pick_folder_dialog(document.getElementById('dsBackupDir').value);
    if (r?.ok && r.path) { document.getElementById('dsBackupDir').value = r.path; saveDesktopSettingsFromUI(true); }
  };
  document.getElementById('btnPickCustomStorage').onclick = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const r = await window.pywebview.api.pick_folder_dialog(document.getElementById('dsCustomStorageDir').value);
    if (r?.ok && r.path) { document.getElementById('dsCustomStorageDir').value = r.path; updateStoragePreviewUI(); }
  };

  document.getElementById('btnApplyStorageLocation').onclick = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const mode = document.querySelector('input[name="dsStorageMode"]:checked')?.value || 'standard';
    const custom = document.getElementById('dsCustomStorageDir').value.trim();
    const copy = document.getElementById('dsCopyOnSwitch').checked;
    const de = GT.isDe();
    if (mode === 'custom' && !custom) { GT.showToast(de ? 'Bitte zuerst einen eigenen Ordner wählen.' : 'Please select a custom folder.'); return; }
    if (!await GT.confirm(
      copy
        ? (de ? 'Speicherort wechseln und alle vorhandenen Daten sicher kopieren?' : 'Switch storage location and safely copy all existing data?')
        : (de ? 'Speicherort wechseln OHNE vorhandene Daten zu kopieren?\n\nDeine bisherigen Daten im alten Ordner bleiben unberührt. Ist der Zielordner leer, startet dort eine neue Datenbank.' : 'Switch storage location WITHOUT copying existing data?\n\nYour existing data in the previous folder remains untouched. If the target folder is empty, a new database is started there.'),
      de ? 'Speicherort wechseln' : 'Switch Storage Location'
    )) return;
    const res = await window.pywebview.api.switch_storage_location(mode, custom, copy);
    if (res?.ok) {
      await GT.reloadState();
      refreshStatusBar();
      GT.showToast(de ? `Speicherort gewechselt (${res.copiedFiles ?? 0} Dateien kopiert)` : `Storage switched (${res.copiedFiles ?? 0} files copied)`);
    } else {
      GT.showToast(res?.error || (de ? 'Wechsel fehlgeschlagen' : 'Switch failed'));
    }
  };

  document.getElementById('btnCleanupBackupsNow').onclick = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    await saveDesktopSettingsFromUI();
    const res = await window.pywebview.api.cleanup_backups();
    if (res?.ok) {
      renderBackupListUI(res.stats);
      renderStorageBreakdown();
      refreshStatusBar();
      GT.showToast(res.deleted ? `Pruned ${res.deleted} old backup(s)` : 'Already within limits');
    }
  };

  let restoringBackup = false;
  document.getElementById('dsBackupList').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-restore-bk]');
    if (!b || restoringBackup) return;
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const fname = b.getAttribute('data-restore-bk');
    const de = GT.isDe();
    if (!await GT.confirm(de ? `Backup „${fname}“ wiederherstellen?\n\nVorher wird automatisch ein Sicherheits-Backup deiner aktuellen Daten erstellt.` : `Restore backup "${fname}"?\n\nA safety backup of your current data will be created automatically first.`, de ? 'Backup wiederherstellen' : 'Restore Backup')) return;
    restoringBackup = true;
    b.disabled = true;
    try {
      const res = await window.pywebview.api.restore_backup(fname);
      if (res?.ok) {
        await GT.reloadState();
        refreshStatusBar();
        GT.showToast(de ? `Backup wiederhergestellt (${res.gamesCount} Spiele)` : `Backup restored (${res.gamesCount} games)`);
      } else {
        GT.showToast(res?.error || (de ? 'Wiederherstellung fehlgeschlagen' : 'Restore failed'));
      }
    } finally {
      restoringBackup = false;
      b.disabled = false;
    }
  });

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  document.getElementById('btnStartBatchFetch').onclick = async () => {
    if (GT.batchRunning) return;
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const targets = (GT.state.games || []).filter((g) => !g.cover || !g.genres?.length || !g.releaseDate);
    if (!targets.length) { GT.showToast(GT.isDe() ? 'Alle Spiele haben bereits vollständige Metadaten!' : 'All games already have complete metadata!'); return; }
    GT.batchRunning = true;
    document.getElementById('btnStartBatchFetch').disabled = true;
    document.getElementById('btnStopBatchFetch').style.display = '';
    document.getElementById('batchProgressWrap').style.display = 'flex';
    let updated = 0;
    let consecNetErr = 0;
    let abortedOffline = false;
    try {
      for (let i = 0; i < targets.length && GT.batchRunning && !GT.demoMode; i++) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          abortedOffline = true;
          break;
        }
        let hadNetErr = false;
        let hadSuccess = false;
        const g = targets[i];
        const patch = {};
        let curCover = g.cover || '';
        let curGenres = Array.isArray(g.genres) ? g.genres : [];
        let curRelDate = g.releaseDate || '';
        document.getElementById('batchProgressFill').style.width = `${Math.round(((i + 1) / targets.length) * 100)}%`;
        document.getElementById('batchProgressText').textContent = `${i + 1} / ${targets.length}: ${g.title}`;
        if (GT.state.rawgKey) {
          try {
            const hits = await GT.searchRAWG(g.title);
            hadSuccess = true;
            const best = hits.find((h) => String(h.title || '').toLowerCase() === String(g.title || '').toLowerCase()) || hits[0];
            if (best) {
              if (!curCover && best.cover) { curCover = best.cover; patch.cover = best.cover; }
              if (!curGenres.length && best.genres?.length) { curGenres = best.genres; patch.genres = best.genres; }
              if (!curRelDate && best.releaseDate) { curRelDate = best.releaseDate; patch.releaseDate = best.releaseDate; patch.releaseYear = best.releaseYear; }
            }
            await sleep(220);
          } catch (e) { if (e && (e.message === 'TIMEOUT' || e.name === 'TypeError')) hadNetErr = true; }
        }
        if (GT.batchRunning && !curCover) {
          try {
            const hits = await GT.searchCheapShark(g.title);
            hadSuccess = true;
            const best = hits.find((h) => String(h.title || '').toLowerCase() === String(g.title || '').toLowerCase()) || hits[0];
            if (best?.cover) { curCover = best.cover; patch.cover = best.cover; }
            await sleep(200);
          } catch (e) { if (e && (e.message === 'TIMEOUT' || e.name === 'TypeError')) hadNetErr = true; }
        }
        if (GT.batchRunning && (!curGenres.length || !curRelDate || !curCover)) {
          try {
            const hits = await GT.searchWikidata(g.title, true);
            hadSuccess = true;
            const best = hits.find((h) => String(h.title || '').toLowerCase() === String(g.title || '').toLowerCase()) || hits[0];
            if (best) {
              if (!curGenres.length && best.genres?.length) { curGenres = best.genres; patch.genres = best.genres; }
              if (!curRelDate && best.releaseDate) { curRelDate = best.releaseDate; patch.releaseDate = best.releaseDate; patch.releaseYear = best.releaseYear; }
              if (!curCover && best.cover) { curCover = best.cover; patch.cover = best.cover; }
            }
            await sleep(260);
          } catch (e) { if (e && (e.message === 'TIMEOUT' || e.name === 'TypeError')) hadNetErr = true; }
        }
        if (GT.batchRunning && !GT.demoMode && Object.keys(patch).length > 0) {
          hadSuccess = true;
          const pres = await window.pywebview.api.patch_game(g.id, { ...patch, updatedAt: Date.now() });
          if (pres?.ok) updated++;
        }
        if (hadSuccess) { consecNetErr = 0; }
        else if (hadNetErr) {
          consecNetErr++;
          if (consecNetErr >= 3) { abortedOffline = true; break; }
        }
      }
    } finally {
      GT.batchRunning = false;
      document.getElementById('btnStartBatchFetch').disabled = false;
      document.getElementById('btnStopBatchFetch').style.display = 'none';
    }
    const de = GT.isDe();
    document.getElementById('batchProgressText').textContent = abortedOffline
      ? (de ? `Abgebrochen (Offline): ${updated} Spiele aktualisiert.` : `Stopped (offline): ${updated} games updated.`)
      : (de ? `Fertig: ${updated} Spiele aktualisiert.` : `Done: ${updated} games updated.`);
    await GT.reloadState();
    GT.showToast(abortedOffline
      ? (de ? `Metadaten-Batch abgebrochen (Offline) – ${updated} Spiele aktualisiert` : `Metadata batch stopped (offline) – ${updated} games updated`)
      : (de ? `Metadaten-Batch fertig: ${updated} Spiele aktualisiert` : `Batch complete: ${updated} games updated`));
  };
  document.getElementById('btnStopBatchFetch').onclick = () => { GT.batchRunning = false; };

  function renderHealthBox(h) {
    document.getElementById('healthResultsBox').innerHTML = `
      <div class="insight-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:10px;">
        <div class="insight-box"><div class="lbl">${GT.isDe() ? 'Doppelte Titel' : 'Duplicate Titles'}</div><div class="val">${h.duplicates.length}</div></div>
        <div class="insight-box"><div class="lbl">${GT.isDe() ? 'PC-Spiele ohne .exe' : 'PC Games Without .exe'}</div><div class="val">${h.pcWithoutExeCount}</div></div>
        <div class="insight-box"><div class="lbl">${GT.isDe() ? 'Fehlendes Cover' : 'Missing Cover'}</div><div class="val">${h.missingCoverCount}</div></div>
        <div class="insight-box"><div class="lbl">${GT.isDe() ? 'Verwaiste Dateien' : 'Orphaned Files'}</div><div class="val">${h.orphanedMediaCount}</div></div>
        <div class="insight-box"><div class="lbl">${GT.isDe() ? 'Tote Screenshot-Links' : 'Dead Screenshot Refs'}</div><div class="val">${h.missingMediaRefsCount}</div></div>
        <div class="insight-box"><div class="lbl">${GT.isDe() ? 'Kaputte Cover-Links' : 'Broken Cover Cache Refs'}</div><div class="val">${h.brokenCoverCacheCount}</div></div>
        <div class="insight-box"><div class="lbl">${GT.isDe() ? 'Verwaiste Sessions' : 'Orphaned Sessions'}</div><div class="val">${h.orphanedSessionsCount || 0}</div></div>
      </div>
      ${h.duplicates.length ? `<div class="small-text" style="margin-bottom:6px;"><strong>${GT.isDe() ? 'Duplikate:' : 'Duplicates:'}</strong> ${h.duplicates.map((grp) => esc(grp[0].title) + ` (${grp.length}×)`).join(', ')}</div>` : ''}
      ${h.pcWithoutExe.length ? `<div class="small-text muted"><strong>${GT.isDe() ? 'PC-Spiele ohne .exe (Auszug):' : 'PC games without .exe (sample):'}</strong> ${h.pcWithoutExe.slice(0, 12).map((g) => esc(g.title)).join(', ')}</div>` : ''}
    `;
  }
  document.getElementById('btnRunHealthCheck').onclick = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const h = await window.pywebview.api.run_health_check();
    if (h) renderHealthBox(h);
  };
  document.getElementById('btnCleanHealthIssues').onclick = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const res = await window.pywebview.api.cleanup_health_issues();
    if (res?.ok) {
      renderHealthBox(res.health);
      await GT.reloadState();
      renderStorageBreakdown();
      GT.showToast(GT.isDe() ? `Bereinigt: ${res.deletedOrphans} Dateien, ${res.cleanedRefs + res.cleanedCovers} Verweise, ${res.cleanedSessions || 0} Sessions` : `Cleaned: ${res.deletedOrphans} files, ${res.cleanedRefs + res.cleanedCovers} refs, ${res.cleanedSessions || 0} sessions`);
    }
  };

  document.getElementById('btnResetDatabase').onclick = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const ok1 = await GT.confirm(GT.isDe() ? `WARNUNG: Alle ${GT.state.games.length} Spiele, GOTY-Listen und Sessions werden gelöscht (vorher wird automatisch ein pre_reset-Backup erstellt). Fortfahren?` : `WARNING: All ${GT.state.games.length} games, GOTY lists, and sessions will be cleared (a pre_reset backup is created first). Continue?`, GT.isDe() ? 'Datenbank zurücksetzen' : 'Reset Database', true);
    if (!ok1) return;
    const typed = await GT.prompt(GT.isDe() ? 'Tippe RESET zur endgültigen Bestätigung ein:' : 'Type RESET to confirm:', '', GT.isDe() ? 'Letzte Bestätigung' : 'Final Confirmation');
    if (typed !== 'RESET') return;
    await window.pywebview.api.reset_database();
    await GT.reloadState();
    GT.showToast(GT.isDe() ? 'Datenbank wurde zurückgesetzt' : 'Database has been reset');
  };

  async function loadHelpModal() {
    const info = await window.pywebview.api.get_app_info();
    const vEl = document.getElementById('helpVersionLine');
    if (vEl) vEl.textContent = info.version;
    const de = GT.isDe();
    document.getElementById('helpInfoBox').innerHTML = `
      <div class="small-text"><strong>Version:</strong> ${esc(info.version)}</div>
      <div class="small-text"><strong>${de ? 'Speichermodus:' : 'Storage Mode:'}</strong> ${esc(getStorageLabel(info.storage?.mode))}</div>
      <div class="small-text"><strong>${de ? 'Datenordner:' : 'Data Folder:'}</strong> <code>${esc(info.storage?.activeDir)}</code></div>
      <div class="small-text"><strong>${de ? 'Backup-Ordner:' : 'Backup Folder:'}</strong> <code>${esc(info.backupDir)}</code></div>
      <div class="small-text"><strong>Screenshots:</strong> <code>${esc(info.screenshotDir || (de ? 'Nicht erkannt' : 'Not detected'))}</code> (${info.screenshotActive ? (de ? 'aktiv' : 'active') : (de ? 'inaktiv' : 'inactive')})</div>
      <div class="small-text"><strong>${de ? 'Datenbank:' : 'Database:'}</strong> ${info.gamesCount} ${de ? 'Spiele' : 'games'} · ${info.sessionsCount} Sessions</div>
    `;
    const lb = document.getElementById('helpLogBox');
    lb.textContent = (info.logs || []).join('\n') || (de ? 'Noch keine Log-Einträge.' : 'No log entries yet.');
    lb.scrollTop = lb.scrollHeight;
  }
  function switchHelpTab(tab = 'info') {
    document.querySelectorAll('#helpTabs button').forEach((b) => b.classList.toggle('active', b.getAttribute('data-help-tab') === tab));
    document.querySelectorAll('.help-pane').forEach((p) => p.classList.toggle('active', p.id === `helpPane-${tab}`));
    if (window.GT_I18N) window.GT_I18N.applyToDOM();
    if (tab === 'info') loadHelpModal();
  }
  document.getElementById('helpTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-help-tab]');
    if (b) switchHelpTab(b.getAttribute('data-help-tab'));
  });
  document.getElementById('btnRefreshHelpLogs').onclick = loadHelpModal;

  async function refreshStatusBar() {
    if (GT.demoMode) {
      _lastStatusBarSig = '';
      lastLiveGameId = null;
      const de = GT.isDe();
      const topPill = document.getElementById('topLivePill');
      const topDot = document.getElementById('topLiveDot');
      const topTxt = document.getElementById('topLiveText');
      const topShotsPill = document.getElementById('topShotsPill');
      const topShotsTxt = document.getElementById('topShotsText');
      const sbBk = document.getElementById('sbBackups');
      const sbSt = document.getElementById('sbStorage');
      const sbWeb = document.getElementById('sbWebJson');
      const sbSess = document.getElementById('sbSessionTimer');
      if (topPill && topDot && topTxt) {
        topPill.className = 'paused';
        topDot.className = 'dot paused';
        topTxt.textContent = de ? '🧪 Demo-Sandbox (Datenbank geschützt)' : '🧪 Demo Sandbox (Database protected)';
      }
      if (topShotsPill && topShotsTxt) {
        topShotsPill.classList.remove('shots-off', 'shots-live');
        topShotsPill.classList.add('shots-on');
        topShotsTxt.textContent = de ? 'Demo-Galerie' : 'Demo Gallery';
      }
      if (sbBk) sbBk.textContent = de ? '💾 Demo: Schreibschutz aktiv' : '💾 Demo: Read-Only Lock';
      if (sbSt) { sbSt.textContent = de ? '📂 Speicher: Geschützt' : '📂 Storage: Protected'; sbSt.title = ''; }
      if (sbWeb) sbWeb.textContent = de ? '🔗 Web-JSON: Demo' : '🔗 Web-JSON: Demo';
      if (sbSess) sbSess.style.display = 'none';
      if (GT.syncDemoPillUI) GT.syncDemoPillUI();
      return;
    }
    if (!window.pywebview?.api?.get_tracker_status || _statusPollBusy) return;
    _statusPollBusy = true;
    try {
      const st = await window.pywebview.api.get_tracker_status();
      if (GT.demoMode) return;
      GT.trackerStatus = st;
      const sig = JSON.stringify([
        GT.state.lang,
        Boolean(st.paused),
        st.trackedGamesCount,
        st.minSessionMinutes,
        st.manualTimer ? [st.manualTimer.gameId, st.manualTimer.gameTitle, Math.floor(st.manualTimer.elapsedSec || 0)] : null,
        st.activeSession ? [
          st.activeSession.gameId,
          st.activeSession.gameTitle,
          st.activeSession.exeName,
          Math.floor(st.activeSession.elapsedSec || 0),
          Boolean(st.activeSession.inGrace),
          Math.floor(st.activeSession.graceRemainingSec || 0),
        ] : null,
        st.screenshots?.enabled,
        st.screenshots?.active,
        st.backups?.count,
        st.backups?.totalMB,
        st.storage?.mode,
        st.lastWebExportAt || GT.state.desktopSettings?.lastWebExportAt || '',
      ]);
      if (sig === _lastStatusBarSig) return;
      _lastStatusBarSig = sig;
      const topPill = document.getElementById('topLivePill');
      const topDot = document.getElementById('topLiveDot');
      const topTxt = document.getElementById('topLiveText');
      const menuLbl = document.getElementById('btnSetToggleTrack');
      const topShotsPill = document.getElementById('topShotsPill');
      const topShotsTxt = document.getElementById('topShotsText');
      const sbBk = document.getElementById('sbBackups');
      const sbSt = document.getElementById('sbStorage');
      const sbSess = document.getElementById('sbSessionTimer');

      const minM = st.minSessionMinutes ?? 2;
      const de = GT.isDe();
      if (st.manualTimer) {
        const dStr = GT.fmtDurationHMS(st.manualTimer.elapsedSec);
        topPill.className = 'timer'; topDot.className = 'dot timer';
        topPill.title = de ? 'Klicken zum Stoppen & Speichern der Stoppuhr' : 'Click to stop & save console stopwatch';
        topTxt.textContent = `⏱️ Timer: ${st.manualTimer.gameTitle} · ${dStr}`;
        sbSess.textContent = `⏱️ ${dStr}`; sbSess.style.display = 'inline-flex';
      } else if (st.paused) {
        topPill.className = 'paused'; topDot.className = 'dot paused';
        topPill.title = de ? 'Klicken zum Fortsetzen des Auto-Trackers' : 'Click to resume Auto-Tracker';
        topTxt.textContent = de ? 'Auto-Tracker pausiert' : 'Auto-Tracker paused';
        if (menuLbl) menuLbl.textContent = GT.t('dd_resume_tracking');
        sbSess.style.display = 'none';
      } else if (st.activeSession && st.activeSession.inGrace) {
        const s = st.activeSession;
        const dStr = GT.fmtDurationHMS(s.elapsedSec);
        const rem = Math.max(0, Math.floor(s.graceRemainingSec || 0));
        const remStr = `${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
        topPill.className = 'grace'; topDot.className = 'dot grace';
        topPill.title = de
          ? 'Crash-Puffer aktiv: Spielzeit pausiert. Startet das Spiel neu, läuft die Session weiter — Klicken beendet sie sofort.'
          : 'Crash grace buffer active: playtime paused. Restarting the game resumes the session — click to finalize now.';
        topTxt.textContent = de
          ? `⏸️ ${s.gameTitle} · Puffer ${remStr}`
          : `⏸️ ${s.gameTitle} · Grace ${remStr}`;
        if (menuLbl) menuLbl.textContent = GT.t('dd_pause_tracking');
        sbSess.textContent = `⏸️ ${dStr}`; sbSess.style.display = 'inline-flex';
      } else if (st.activeSession) {
        const s = st.activeSession, dStr = GT.fmtDurationHMS(s.elapsedSec);
        topPill.className = 'live'; topDot.className = 'dot live';
        topPill.title = de ? 'Klicken zum Pausieren des Auto-Trackers' : 'Click to pause Auto-Tracker';
        topTxt.textContent = `LIVE: ${s.gameTitle} · ${dStr} · ${s.exeName}`;
        if (menuLbl) menuLbl.textContent = GT.t('dd_pause_tracking');
        sbSess.textContent = `⏱️ Session: ${dStr}`; sbSess.style.display = 'inline-flex';
      } else {
        topPill.className = ''; topDot.className = 'dot';
        topPill.title = de ? 'Klicken zum Pausieren/Fortsetzen des Auto-Trackers' : 'Click to pause/resume Auto-Tracker';
        topTxt.textContent = de ? `Tracker bereit · ${st.trackedGamesCount} Spiele (≥ ${minM} Min.)` : `Tracker ready · ${st.trackedGamesCount} games (≥ ${minM} min)`;
        if (menuLbl) menuLbl.textContent = GT.t('dd_pause_tracking');
        sbSess.style.display = 'none';
      }

      const shEn = st.screenshots?.enabled !== false;
      const hasLiveSess = Boolean(st.manualTimer || (st.activeSession && !st.activeSession.inGrace));
      if (topShotsPill && topShotsTxt) {
        topShotsPill.classList.remove('shots-off', 'shots-on', 'shots-live');
        if (!shEn) {
          topShotsPill.classList.add('shots-off');
          topShotsTxt.textContent = GT.t('top_shots_off');
        } else if (hasLiveSess) {
          topShotsPill.classList.add('shots-live');
          topShotsTxt.textContent = GT.t('top_shots_live');
        } else {
          topShotsPill.classList.add('shots-on');
          topShotsTxt.textContent = GT.t('top_shots_on');
        }
        topShotsPill.title = st.screenshots?.watchedDir
          ? `Win+Shift+S (${st.screenshots.watchedDir})`
          : 'Click to toggle automatic Win+Shift+S screenshot capture';
      }
      if (st.backups) sbBk.textContent = `💾 Backups: ${st.backups.count} (${st.backups.totalMB.toFixed(1)} MB)`;
      if (st.storage) { sbSt.textContent = `📂 ${GT.isDe() ? 'Speicher' : 'Storage'}: ${getStorageLabel(st.storage.mode)}`; sbSt.title = st.storage.activeDir; }
      const sbWeb = document.getElementById('sbWebJson');
      if (sbWeb) {
        const ts = st.lastWebExportAt || GT.state.desktopSettings?.lastWebExportAt || '';
        if (!ts) {
          sbWeb.textContent = `🔗 ${GT.t('sb_webjson_never')}`;
        } else {
          const days = Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 86400000));
          sbWeb.textContent = days === 0 ? `🔗 ${GT.t('sb_webjson_today')}` : `🔗 ${GT.t('sb_webjson_days', { d: days })}`;
          sbWeb.title = `Last Web-JSON export: ${ts.replace('T', ' ')}`;
        }
      }
      const curLiveId = GT.getLiveGameId();
      if (curLiveId !== lastLiveGameId) {
        lastLiveGameId = curLiveId;
        if (GT.activeView === 'library') GT.renderLibrary();
        else if (GT.activeView === 'backlog') GT.renderBacklog();
      }
    } catch (_) {
    } finally {
      _statusPollBusy = false;
    }
  }
  GT.refreshStatusBar = refreshStatusBar;

  document.getElementById('topLivePill').onclick = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    if (GT.trackerStatus?.manualTimer) {
      GT.stopConsoleTimerWithPrompt();
    } else if (GT.trackerStatus?.activeSession?.inGrace && window.pywebview?.api?.finalize_grace_session) {
      const res = await window.pywebview.api.finalize_grace_session();
      if (res?.ok) {
        _lastStatusBarSig = '';
        await GT.reloadState();
        refreshStatusBar();
        const de = GT.isDe();
        if (res.saved) {
          GT.showToast(de
            ? `Session gespeichert: ${res.gameTitle} (+${res.durationMin || 1} Min.)`
            : `Session saved: ${res.gameTitle} (+${res.durationMin || 1} min)`);
        } else {
          const minM = res.minMinutes || GT.state.desktopSettings?.minSessionMinutes || 2;
          GT.showToast(de
            ? `Kurz-Session verworfen (< ${minM} Min.): ${res.gameTitle}`
            : `Short session discarded (< ${minM} min): ${res.gameTitle}`);
        }
      }
    } else {
      GT.runAction('toggle-tracking');
    }
  };
  document.getElementById('topShotsPill').onclick = async () => {
    if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
    const cur = GT.state.desktopSettings?.screenshotWatchEnabled !== false;
    const next = !cur;
    GT.state.desktopSettings.screenshotWatchEnabled = next;
    const dsChk = document.getElementById('dsShotWatch');
    if (dsChk) dsChk.checked = next;
    const res = await window.pywebview.api.save_desktop_settings({ screenshotWatchEnabled: next });
    if (res?.ok) {
      GT.state.desktopSettings = { ...GT.state.desktopSettings, ...res.settings };
      refreshStatusBar();
      GT.showToast(next ? GT.t('toast_shots_on') : GT.t('toast_shots_off'));
    }
  };

  async function runAction(action) {
    const api = window.pywebview?.api;
    if (!api) return;
    if (action.startsWith('nav:')) {
      const parts = action.split(':');
      GT.switchView(parts[1], parts[2] || null);
      return;
    }
    if (action.startsWith('open-settings-tab:')) {
      GT.switchView('settings', action.split(':')[1]);
      return;
    }
    const demoBlockedActions = new Set([
      'manual-backup', 'export-web-json', 'import-web-json', 'export-csv',
      'export-html', 'export-media-zip', 'cache-all-covers', 'open-lan-sync',
      'open-scanner', 'open-exe-modal', 'toggle-tracking', 'open-media-dir',
    ]);
    if (GT.demoMode && demoBlockedActions.has(action)) {
      GT.guardDemoWrite && GT.guardDemoWrite();
      return;
    }
    switch (action) {
      case 'manual-backup': {
        const res = await api.trigger_manual_backup();
        GT.showToast(res?.ok ? (GT.isDe() ? `Backup erstellt: ${res.file}` : `Backup created: ${res.file}`) : (GT.isDe() ? 'Backup fehlgeschlagen' : 'Backup failed'));
        refreshStatusBar();
        if (GT.activeView === 'settings' && res?.stats) renderBackupListUI(res.stats);
        break;
      }
      case 'export-web-json': {
        const excl = document.getElementById('exportExcludeKey')?.checked !== false;
        const res = await api.export_web_json_dialog(excl);
        if (res?.ok) { if (res.exportedAt) GT.state.desktopSettings.lastWebExportAt = res.exportedAt; refreshStatusBar(); GT.showToast(GT.isDe() ? '1:1 Web-JSON exportiert!' : '1:1 Web-JSON exported!'); }
        else if (res && !res.cancelled) GT.showToast(res.error || 'Export failed');
        break;
      }
      case 'import-web-json': {
        const res = await api.import_web_json_dialog();
        if (res?.ok) {
          await GT.reloadState();
          refreshStatusBar();
          GT.showToast(GT.isDe() ? `JSON gemergt: +${res.added} neu, ${res.updated} aktualisiert (pre_import-Backup erstellt)` : `JSON merged: +${res.added} added, ${res.updated} updated (pre_import backup created)`);
        } else if (res && !res.cancelled) {
          GT.showToast(res.error || 'Import failed');
        }
        break;
      }
      case 'export-csv': {
        const res = await api.export_csv_dialog();
        if (res?.ok) GT.showToast(GT.isDe() ? `CSV exportiert (${res.count} Spiele)!` : `CSV exported (${res.count} games)!`);
        else if (res && !res.cancelled) GT.showToast(res.error || (GT.isDe() ? 'CSV-Export fehlgeschlagen' : 'CSV export failed'));
        break;
      }
      case 'export-html': {
        const res = await api.export_html_showcase_dialog();
        if (res?.ok) GT.showToast(GT.isDe() ? `HTML-Übersicht exportiert (${res.count} Spiele)!` : `HTML Showcase exported (${res.count} games)!`);
        else if (res && !res.cancelled) GT.showToast(res.error || (GT.isDe() ? 'HTML-Export fehlgeschlagen' : 'HTML export failed'));
        break;
      }
      case 'export-media-zip': {
        const excl = document.getElementById('exportExcludeKey')?.checked !== false;
        const res = await api.export_media_zip_dialog(excl);
        if (res?.ok) GT.showToast(GT.isDe() ? `Medien-ZIP exportiert (${res.mediaCount} Dateien)!` : `Media-ZIP exported (${res.mediaCount} files)!`);
        else if (res && !res.cancelled) GT.showToast(res.error || (GT.isDe() ? 'Medien-ZIP-Export fehlgeschlagen' : 'Media-ZIP export failed'));
        break;
      }
      case 'open-lan-sync': openLanSyncModal(); break;
      case 'open-exe-modal': openExeModal(GT.selectedGameId); break;
      case 'open-scanner': GT.openModal('scannerModal'); runScannerModal(); break;
      case 'toggle-tracking': {
        const res = await api.toggle_tracking();
        refreshStatusBar();
        GT.showToast(res?.paused ? (GT.isDe() ? 'Auto-Tracker pausiert' : 'Auto-Tracker paused') : (GT.isDe() ? 'Auto-Tracker fortgesetzt' : 'Auto-Tracker resumed'));
        break;
      }
      case 'cache-all-covers': {
        if (GT._cachingCovers) return;
        GT._cachingCovers = true;
        try {
          GT.showToast(GT.isDe() ? 'Lade Cover lokal herunter...' : 'Caching covers locally...');
          const res = await api.cache_all_covers();
          await GT.reloadState();
          const ci = await api.get_cover_cache_info(); renderCoverCacheInfo(ci);
          GT.showToast(res?.abortedOffline ? (GT.isDe() ? `Cover-Cache abgebrochen (Offline) – ${res.new} neu, ${res.existing} bereits lokal` : `Cover cache stopped (offline) – ${res.new} new, ${res.existing} already local`) : (GT.isDe() ? `Cover-Cache: ${res.new} geladen, ${res.existing} bereits lokal` : `Cover cache: ${res.new} downloaded, ${res.existing} already local`));
        } finally {
          GT._cachingCovers = false;
        }
        break;
      }
      case 'open-data-dir': api.open_data_folder(); break;
      case 'open-backup-dir': api.open_backup_folder(); break;
      case 'open-media-dir': api.open_game_media_folder('all'); break;
      case 'open-cmd-palette': GT.openCmdPalette(); break;
      case 'open-help':
      case 'open-help:readme': await GT.switchView('settings', 'help'); switchHelpTab('readme'); break;
      case 'open-help:changelog': await GT.switchView('settings', 'help'); switchHelpTab('changelog'); break;
      case 'open-help:info': await GT.switchView('settings', 'help'); switchHelpTab('info'); break;
      case 'quit-app': api.quit_app(); break;
    }
  }
  GT.runAction = runAction;

  GT.startPolling = () => {
    refreshStatusBar();
    setInterval(() => {
      if (!document.hidden) refreshStatusBar();
    }, 2000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) refreshStatusBar();
    });
  };

  // v7.0 Storage Usage Breakdown in Maintenance
  function fmtBytesHuman(b) {
    const n = Math.max(0, Number(b) || 0);
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
    return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  async function renderStorageBreakdown() {
    const barEl = document.getElementById('storageBreakdownBar');
    const legEl = document.getElementById('storageBreakdownLegend');
    const totEl = document.getElementById('storageBreakdownTotal');
    if (!barEl || !legEl) return;
    if (GT.demoMode) {
      const de = GT.isDe();
      if (totEl) totEl.textContent = 'Demo';
      barEl.innerHTML = '';
      legEl.innerHTML = `<div class="small-text muted">${de ? '🧪 Demo-Modus: Echte Speicherbelegung ist ausgeblendet.' : '🧪 Demo Mode: Real disk usage is hidden.'}</div>`;
      return;
    }
    if (!window.pywebview?.api?.get_storage_breakdown) return;
    const res = await window.pywebview.api.get_storage_breakdown();
    if (!res?.ok) return;
    const tot = Math.max(1, Number(res.totalBytes) || 0);
    if (totEl) totEl.textContent = fmtBytesHuman(res.totalBytes);
    const de = GT.isDe();
    const segs = [
      { key: 'db', lbl: de ? 'Datenbank' : 'Database', color: '#38bdf8', bytes: res.database?.bytes || 0, cnt: res.database?.count || 0 },
      { key: 'cov', lbl: de ? 'Cover-Cache' : 'Cover Cache', color: '#a855f7', bytes: res.covers?.bytes || 0, cnt: res.covers?.count || 0 },
      { key: 'med', lbl: de ? 'Screenshots & Medien' : 'Screenshots & Media', color: '#22c55e', bytes: res.media?.bytes || 0, cnt: res.media?.count || 0 },
      { key: 'bk', lbl: 'Backups', color: '#f5c542', bytes: res.backups?.bytes || 0, cnt: res.backups?.count || 0 },
    ];
    barEl.innerHTML = segs.map((s) => {
      const pct = (s.bytes / tot) * 100;
      return `<div class="storage-seg" style="width:${pct.toFixed(2)}%;background:${s.color};" title="${esc(s.lbl)}: ${fmtBytesHuman(s.bytes)}"></div>`;
    }).join('');
    legEl.innerHTML = segs.map((s) => `
      <div class="storage-leg-item">
        <span class="storage-leg-dot" style="background:${s.color};"></span>
        <div style="flex:1;min-width:0;">
          <div style="font-weight:700;">${esc(s.lbl)}</div>
          <div class="small-text muted">${fmtBytesHuman(s.bytes)} · ${s.cnt} ${de ? 'Dateien' : 'files'}</div>
        </div>
      </div>`).join('');
  }

  const btnRefStor = document.getElementById('btnRefreshStorageBreakdown');
  if (btnRefStor) btnRefStor.onclick = renderStorageBreakdown;

  // v8.2 Live preview while dragging Logo Opacity, Size, Color Spread & Glow sliders (mid-drag state synced)
  const _bindLogoSlider = (elId, lblId, key, minV, maxV, offOnZero = false) => {
    const el = document.getElementById(elId);
    if (!el) return;
    el.addEventListener('input', () => {
      const v = Math.max(minV, Math.min(maxV, Math.round(Number(el.value) || 0)));
      const lbl = document.getElementById(lblId);
      if (lbl) lbl.textContent = (offOnZero && v === 0) ? (GT.isDe() ? 'Aus' : 'Off') : `${v}%`;
      if (!GT.state.desktopSettings) GT.state.desktopSettings = {};
      GT.state.desktopSettings[key] = v;
      if (GT.applyBgLogoVisuals) GT.applyBgLogoVisuals(GT.state.desktopSettings);
    });
  };
  _bindLogoSlider('dsBgLogoOpacity', 'dsBgLogoOpacityVal', 'bgLogoOpacity', 0, 40, false);
  _bindLogoSlider('dsBgLogoSize', 'dsBgLogoSizeVal', 'bgLogoSize', 40, 140, false);
  _bindLogoSlider('dsBgLogoSpread', 'dsBgLogoSpreadVal', 'bgLogoSpread', 0, 100, true);
  _bindLogoSlider('dsBgLogoGlow', 'dsBgLogoGlowVal', 'bgLogoGlow', 0, 100, true);
  const graceSliderEl = document.getElementById('dsCrashGrace');
  if (graceSliderEl) {
    graceSliderEl.addEventListener('input', () => {
      const v = Math.max(0, Math.min(5, Math.round(Number(graceSliderEl.value) || 0)));
      const lbl = document.getElementById('dsCrashGraceVal');
      if (lbl) lbl.textContent = v === 0 ? (GT.isDe() ? 'Aus' : 'Off') : `${v} ${GT.isDe() ? 'Min.' : 'min'}`;
    });
  }

  // Multi-Launcher Scanner quick-select buttons
  const btnScanMatches = document.getElementById('btnScanSelectMatches');
  if (btnScanMatches) {
    btnScanMatches.onclick = () => {
      document.querySelectorAll('[data-scan-chk]').forEach((chk) => {
        const it = scannerItems[Number(chk.getAttribute('data-scan-chk'))];
        if (!it || it.alreadyLinked) return;
        chk.checked = Boolean(it.matchedGameId);
      });
    };
  }
  const btnScanMissing = document.getElementById('btnScanSelectMissing');
  if (btnScanMissing) {
    btnScanMissing.onclick = () => {
      document.querySelectorAll('[data-scan-chk]').forEach((chk) => {
        const it = scannerItems[Number(chk.getAttribute('data-scan-chk'))];
        if (!it || it.alreadyLinked) return;
        chk.checked = !it.matchedGameId;
      });
    };
  }


  // v8.2 Live preview while dragging Glass Look Intensity slider (mid-drag state synced)
  const bgGlEl = document.getElementById('dsBgGlassIntensity');
  if (bgGlEl) {
    bgGlEl.addEventListener('input', () => {
      const v = Math.max(0, Math.min(100, Math.round(Number(bgGlEl.value) || 0)));
      const lbl = document.getElementById('dsBgGlassIntensityVal');
      if (lbl) lbl.textContent = v === 0 ? (GT.isDe() ? 'Aus' : 'Off') : `${v}%`;
      if (!GT.state.desktopSettings) GT.state.desktopSettings = {};
      GT.state.desktopSettings.bgGlassIntensity = v;
      GT.state.desktopSettings.bgGlassCards = v > 0;
      if (GT.applyGlassIntensity) GT.applyGlassIntensity(v);
    });
  }

  // v7.2 Backfill Purchase Dates from Release Date (paid empty copies only)
  const btnBackfill = document.getElementById('btnBackfillPurchaseDates');
  if (btnBackfill) {
    btnBackfill.onclick = async () => {
      if (GT.guardDemoWrite && GT.guardDemoWrite()) return;
      const prev = await window.pywebview?.api?.preview_backfill_purchase_dates?.();
      if (!prev?.ok) { GT.showToast('Preview failed'); return; }
      const de = GT.isDe();
      if (!prev.copiesToFill) {
        const extra = prev.skippedNoRelease
          ? (de ? ` (${prev.skippedNoRelease} bezahlte Kopien ohne Release-Datum übersprungen)` : ` (${prev.skippedNoRelease} paid copies have no release date)`)
          : '';
        GT.showToast((de ? 'Alle bezahlten Kopien haben bereits ein Kaufdatum!' : 'All paid copies already have a purchase date!') + extra);
        return;
      }
      const fbLine = prev.yearOnlyFallbacks
        ? (de ? `\n• Davon ${prev.yearOnlyFallbacks}× nur Release-Jahr (Fallback: YYYY-01-01)` : `\n• Includes ${prev.yearOnlyFallbacks} year-only fallback(s) (YYYY-01-01)`)
        : '';
      const skipLine = prev.skippedNoRelease
        ? (de ? `\n• ${prev.skippedNoRelease} bezahlte Kopie(n) ohne Release-Datum werden übersprungen` : `\n• ${prev.skippedNoRelease} paid copy/copies without a release date will be skipped`)
        : '';
      const msg = de
        ? `${prev.copiesToFill} leere bezahlte Kopie(n) in ${prev.gamesAffected} Spiel(en) automatisch mit dem jeweiligen Release-Datum ausfüllen?${fbLine}${skipLine}\n\nBestehende Kaufdaten bleiben unverändert. Vorher wird automatisch ein Sicherheits-Backup erstellt.`
        : `Fill ${prev.copiesToFill} empty paid copy/copies across ${prev.gamesAffected} game(s) with each game's release date?${fbLine}${skipLine}\n\nExisting purchase dates will NOT be overwritten. A safety backup will be created first.`;
      const title = de ? 'Kaufdaten aus Release-Datum auffüllen' : 'Backfill Purchase Dates';
      if (!await GT.confirm(msg, title)) return;
      const res = await window.pywebview?.api?.backfill_purchase_dates_from_release?.();
      if (res?.ok) {
        await GT.reloadState();
        const binfo = await window.pywebview.api.get_backup_info();
        renderBackupListUI(binfo);
        renderStorageBreakdown();
        refreshStatusBar();
        GT.showToast(de
          ? `${res.updatedCopies} Kaufdaten in ${res.updatedGames} Spielen aufgefüllt (Backup erstellt)!`
          : `Filled ${res.updatedCopies} purchase date(s) across ${res.updatedGames} game(s) (backup created)!`);
      } else {
        GT.showToast(res?.error || 'Backfill failed');
      }
    };
  }

})();
