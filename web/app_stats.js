(() => {
  'use strict';

  const GT = window.GT;
  let statsRankingsCache = {};
  const statsFilter = { noEndless: false, paidOnly: false, launcher: 'all' };

  function buildPieSVG(entries, valueFmt) {
    const total = entries.reduce((s, e) => s + e.value, 0);
    if (total <= 0) return `<div class="muted small-text">—</div>`;
    let cum = 0;
    const cx = 64, cy = 64, r = 56, ir = 30;
    const paths = entries.map((e, i) => {
      const frac = e.value / total;
      const start = cum * Math.PI * 2 - Math.PI / 2;
      cum += frac;
      const end = cum * Math.PI * 2 - Math.PI / 2;
      const large = frac > 0.5 ? 1 : 0;
      const x1 = cx + r * Math.cos(start), y1 = cy + r * Math.sin(start);
      const x2 = cx + r * Math.cos(end), y2 = cy + r * Math.sin(end);
      const ix1 = cx + ir * Math.cos(end), iy1 = cy + ir * Math.sin(end);
      const ix2 = cx + ir * Math.cos(start), iy2 = cy + ir * Math.sin(start);
      const color = GT.PIE_COLORS[i % GT.PIE_COLORS.length];
      if (frac >= 0.999) {
        return `<circle cx="${cx}" cy="${cy}" r="${(r + ir) / 2}" fill="none" stroke="${color}" stroke-width="${r - ir}"/>`;
      }
      return `<path d="M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${ir} ${ir} 0 ${large} 0 ${ix2} ${iy2} Z" fill="${color}"/>`;
    }).join('');

    const legend = entries.map((e, i) => {
      const pct = ((e.value / total) * 100).toFixed(1);
      return `
        <div class="legend-item">
          <span class="legend-dot" style="background:${GT.PIE_COLORS[i % GT.PIE_COLORS.length]}"></span>
          <span class="legend-name">${GT.esc(e.label)}</span>
          <span class="muted">${valueFmt(e.value)} (${pct}%)</span>
        </div>`;
    }).join('');

    return `
      <div class="pie-wrap">
        <svg width="128" height="128" viewBox="0 0 128 128" style="flex-shrink:0;">${paths}</svg>
        <div class="pie-legend">${legend}</div>
      </div>`;
  }

  function topWithOther(mapObj, maxSlices = 7) {
    const arr = Object.entries(mapObj)
      .map(([label, value]) => ({ label, value }))
      .filter((x) => x.value > 0)
      .sort((a, b) => b.value - a.value);
    if (arr.length <= maxSlices) return arr;
    const head = arr.slice(0, maxSlices - 1);
    const other = arr.slice(maxSlices - 1).reduce((s, x) => s + x.value, 0);
    return [...head, { label: GT.t('lbl_other'), value: other }];
  }

  function renderRankPreview(items, max = 5) {
    if (!items.length) return `<div class="muted small-text">—</div>`;
    return `<div class="rank-list">${items.slice(0, max).map((it, i) => `
      <div class="rank-row">
        <span class="rank-num">#${i + 1}</span>
        <span class="rank-title">${GT.esc(it.title)}</span>
        <span class="rank-metric">${GT.esc(it.metric)}</span>
      </div>`).join('')}</div>`;
  }

  function populateStatsLauncherFilter(allGames) {
    const sel = document.getElementById('statsFltLauncher');
    if (!sel) return;
    const de = GT.isDe();
    const launchers = new Set();
    allGames.forEach((g) => GT.gameLaunchersUnique(g).forEach((l) => launchers.add(l)));
    const sortedL = [...launchers].sort((a, b) => a.localeCompare(b));
    const curVal = statsFilter.launcher;
    sel.innerHTML = `<option value="all">${de ? 'Alle Launcher' : 'All Launchers'}</option>` +
      sortedL.map((l) => `<option value="${GT.esc(l)}" ${l === curVal ? 'selected' : ''}>${GT.esc(l)}</option>`).join('');
    if (!sortedL.includes(curVal)) statsFilter.launcher = 'all';
    sel.value = statsFilter.launcher;

    const btnAll = document.getElementById('statsFltAll');
    const btnNoEnd = document.getElementById('statsFltNoEndless');
    const btnPaid = document.getElementById('statsFltPaidOnly');
    if (btnAll) btnAll.classList.toggle('active-chip', !statsFilter.noEndless && !statsFilter.paidOnly && statsFilter.launcher === 'all');
    if (btnNoEnd) btnNoEnd.classList.toggle('active-chip', statsFilter.noEndless);
    if (btnPaid) btnPaid.classList.toggle('active-chip', statsFilter.paidOnly);
  }

  function renderStats() {
    const allGames = GT.state.games || [];
    const esc = GT.esc;
    const de = GT.isDe();
    const cur = GT.esc(GT.currency());

    populateStatsLauncherFilter(allGames);

    const games = allGames.filter((g) => {
      if (statsFilter.noEndless && g.isEndless) return false;
      if (statsFilter.paidOnly) { const cs = statsFilter.launcher === 'all' ? (g.copies || []) : (g.copies || []).filter((c) => (c.platform || 'Unknown') === statsFilter.launcher); if (cs.reduce((s, c) => s + Math.max(0, Number(c.price) || 0), 0) <= 0) return false; }
      if (statsFilter.launcher !== 'all' && !GT.gameLaunchersUnique(g).includes(statsFilter.launcher)) return false;
      return true;
    });

    const cntPill = document.getElementById('statsFilterCount');
    if (cntPill) cntPill.textContent = games.length === allGames.length ? `${allGames.length}` : `${games.length} / ${allGames.length}`;

    const totalHours = games.reduce((s, g) => s + (Number(g.hours) || 0), 0);
    const activeLauncher = statsFilter.launcher;
    const scopedCopies = (g) => {
      const list = g.copies || [];
      return activeLauncher === 'all' ? list : list.filter((c) => (c.platform || 'Unknown') === activeLauncher);
    };
    const scopedPrice = (g) => scopedCopies(g).reduce((s, c) => s + Math.max(0, Number(c.price) || 0), 0);
    const scopedEph = (g) => {
      const p = scopedPrice(g), h = Number(g.hours) || 0;
      if (p <= 0) return 0;
      return h > 0 ? p / h : Infinity;
    };

    // GOTY preview
    const gotyYears = Object.keys(GT.state.goty || {})
      .filter((y) => Array.isArray(GT.state.goty[y]) && GT.state.goty[y].some((id) => id && allGames.some((g) => g.id === id)))
      .sort((a, b) => Number(b) - Number(a));
    let latestGotyHTML = `<div class="muted small-text">${de ? 'Noch kein GOTY ausgewählt – klicken zum Starten.' : 'No GOTY picked yet — click to start your Hall of Fame.'}</div>`;
    if (gotyYears.length) {
      const ly = gotyYears[0];
      const arr = GT.state.goty[ly] || [];
      const rows = arr.slice(0, 3).map((id, i) => {
        const g = id ? allGames.find((x) => x.id === id) : null;
        if (!g) return '';
        return `<div class="rank-row"><span class="rank-num">#${i + 1}</span><span class="rank-title">${esc(g.title)}</span><span class="rank-metric">${esc(GT.fmtHours(g.hours))}</span></div>`;
      }).join('');
      latestGotyHTML = `<div class="small-text muted">${de ? `Aktuellstes Jahr: ${ly} (${gotyYears.length} Jahre erfasst)` : `Latest year: ${ly} (${gotyYears.length} years logged)`}</div><div class="rank-list">${rows}</div>`;
    }

    const paidWithEph = games
      .map((g) => ({ id: g.id, title: g.title, hours: Number(g.hours) || 0, price: scopedPrice(g), eph: scopedEph(g) }))
      .filter((x) => x.price > 0);

    const bestValue = paidWithEph.filter((x) => x.hours > 0)
      .sort((a, b) => a.eph - b.eph)
      .map((x) => ({ id: x.id, title: x.title, metric: `${x.eph.toFixed(2)} ${cur}/h`, sub: `${GT.fmtHours(x.hours)} · ${x.price.toFixed(2)} ${cur}` }));

    const moneyPit = [...paidWithEph]
      .sort((a, b) => {
        if (a.eph === Infinity && b.eph === Infinity) return b.price - a.price;
        if (a.eph === Infinity) return -1;
        if (b.eph === Infinity) return 1;
        return b.eph - a.eph;
      })
      .map((x) => ({ id: x.id, title: x.title, metric: x.eph === Infinity ? `∞ (${x.price.toFixed(2)} ${cur})` : `${x.eph.toFixed(2)} ${cur}/h`, sub: `${GT.fmtHours(x.hours)} · ${x.price.toFixed(2)} ${cur}` }));

    const mostPlayed = [...games]
      .sort((a, b) => (Number(b.hours) || 0) - (Number(a.hours) || 0))
      .map((g) => ({ id: g.id, title: g.title, metric: GT.fmtHours(g.hours), sub: g.rating ? `${g.rating}/10` : GT.t('lbl_unrated') }));

    const mostExpensive = [...games]
      .filter((g) => scopedPrice(g) > 0)
      .sort((a, b) => scopedPrice(b) - scopedPrice(a))
      .map((g) => ({ id: g.id, title: g.title, metric: `${scopedPrice(g).toFixed(2)} ${cur}`, sub: `${GT.fmtHours(g.hours)} · ${GT.gameLaunchersUnique(g).join(', ')}` }));

    const lowRatedSinks = games
      .filter((g) => g.rating !== null && g.rating !== undefined && Number(g.rating) <= 5 && (Number(g.hours) || 0) >= 5)
      .sort((a, b) => (Number(b.hours) || 0) - (Number(a.hours) || 0))
      .map((g) => ({ id: g.id, title: g.title, metric: `${g.rating}/10`, sub: GT.fmtHours(g.hours) }));

    // NEW 1: Backlog Time & Value Forecast ("Pile of Shame")
    const blGames = games.filter((g) => g.status === 'Backlog');
    const blEstHours = blGames.reduce((s, g) => s + (g.isEndless ? 0 : (Number(g.estimatedHours) || 0)), 0);
    const blWithEstCnt = blGames.filter((g) => !g.isEndless && Number(g.estimatedHours) > 0).length;
    const blValue = blGames.reduce((s, g) => s + scopedPrice(g), 0);
    // Estimate yearly gaming pace from recent sessions or fallback 400h/yr
    const allSess = GT.state.sessions || [];
    const oneYrAgo = Date.now() - 365 * 86400000;
    const yrSessMin = allSess.filter((s) => {
      const t = Date.parse(s.start || '');
      return Number.isFinite(t) && t >= oneYrAgo;
    }).reduce((s, x) => s + (Number(x.durationMin) || 0), 0);
    const paceHoursYr = yrSessMin >= 600 ? (yrSessMin / 60) : 0;
    const yearsToClear = paceHoursYr > 0 && blEstHours > 0 ? (blEstHours / paceHoursYr) : null;

    // NEW 2: Spending by Year (from purchaseDate per copy)
    const spendByYear = {};
    const startedByYear = {};
    const totalCopiesByYear = {};
    games.forEach((g) => {
      const started = (Number(g.hours) || 0) > 0 || g.status !== 'Backlog';
      scopedCopies(g).forEach((c) => {
        const pd = String(c.purchaseDate || '');
        if (/^\d{4}/.test(pd)) {
          const yr = pd.slice(0, 4);
          spendByYear[yr] = (spendByYear[yr] || 0) + (Number(c.price) || 0);
          totalCopiesByYear[yr] = (totalCopiesByYear[yr] || 0) + 1;
          if (started) startedByYear[yr] = (startedByYear[yr] || 0) + 1;
        }
      });
    });
    const spYears = Object.keys(spendByYear).sort();
    const maxSpYr = Math.max(1, ...spYears.map((y) => spendByYear[y]));
    const spendYearHTML = spYears.length ? `<div class="bar-chart">${spYears.map((y) => {
      const val = spendByYear[y];
      const cnt = totalCopiesByYear[y] || 1;
      const pctStarted = Math.round(((startedByYear[y] || 0) / cnt) * 100);
      return `<div class="bar-row" style="grid-template-columns:46px 1fr 145px;">
        <span class="val-strong">${esc(y)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${(val / maxSpYr) * 100}%;background:var(--gold);"></div></div>
        <span class="bar-val" style="font-size:.73rem;">${val.toFixed(0)} ${cur} · Ø${(val / cnt).toFixed(0)} · ${pctStarted}% ${de ? 'gest.' : 'play'}</span>
      </div>`;
    }).join('')}</div>` : `<div class="muted small-text">${de ? 'Trage beim Bearbeiten pro Kopie ein Kaufdatum ein, um Jahresausgaben zu sehen.' : 'Add an optional purchase date per copy in Edit Game to unlock yearly spending stats.'}</div>`;

    // NEW 3: HLTB vs. Reality Factor (completed non-endless games with estimatedHours)
    const hltbComp = games.filter((g) => g.status === 'Completed' && !g.isEndless && Number(g.estimatedHours) > 0 && Number(g.hours) > 0)
      .map((g) => ({ id: g.id, title: g.title, h: Number(g.hours), est: Number(g.estimatedHours), ratio: Number(g.hours) / Number(g.estimatedHours) }));
    const avgRatio = hltbComp.length ? (hltbComp.reduce((s, x) => s + x.ratio, 0) / hltbComp.length) : 0;
    const fastestRun = hltbComp.length ? [...hltbComp].sort((a, b) => a.ratio - b.ratio)[0] : null;
    const longestRun = hltbComp.length ? [...hltbComp].sort((a, b) => b.ratio - a.ratio)[0] : null;
    const hltbDiffItems = [...hltbComp].sort((a, b) => b.ratio - a.ratio).map((x) => ({
      id: x.id, title: x.title, metric: `${x.ratio.toFixed(2)}×`, sub: `${GT.fmtHours(x.h)} vs ~${x.est} h HLTB`
    }));

    // NEW 4: Launcher Deep Comparison Table
    const lStatsMap = {};
    games.forEach((g) => {
      const h = Number(g.hours) || 0;
      const r = g.rating !== null && g.rating !== undefined ? Number(g.rating) : null;
      const gLaunchers = activeLauncher === 'all' ? GT.gameLaunchersUnique(g) : [activeLauncher];
      gLaunchers.forEach((l) => {
        if (!lStatsMap[l]) lStatsMap[l] = { name: l, cnt: 0, hours: 0, spend: 0, rSum: 0, rCnt: 0, comp: 0, fin: 0 };
        lStatsMap[l].cnt += 1;
        lStatsMap[l].hours += h;
        if (r !== null) { lStatsMap[l].rSum += r; lStatsMap[l].rCnt += 1; }
        if (!g.isEndless) { lStatsMap[l].fin += 1; if (g.status === 'Completed') lStatsMap[l].comp += 1; }
      });
      scopedCopies(g).forEach((c) => {
        const l = c.platform || 'Unknown';
        if (!lStatsMap[l]) lStatsMap[l] = { name: l, cnt: 0, hours: 0, spend: 0, rSum: 0, rCnt: 0, comp: 0, fin: 0 };
        lStatsMap[l].spend += Number(c.price) || 0;
      });
    });
    const lRows = Object.values(lStatsMap).sort((a, b) => b.hours - a.hours);
    const launcherTableHTML = lRows.length ? `
      <div style="overflow-x:auto;">
        <table class="stats-table">
          <thead><tr>
            <th>Launcher</th><th class="num">${de ? 'Spiele' : 'Games'}</th>
            <th class="num">${de ? 'Zeit' : 'Hours'}</th><th class="num">Ø Rating</th>
            <th class="num">Ø ${cur}/h</th><th class="num">${de ? 'Abschluss' : 'Done'}</th>
          </tr></thead>
          <tbody>${lRows.map((x) => {
            const avgR = x.rCnt ? (x.rSum / x.rCnt).toFixed(1) : '—';
            const eph = x.hours > 0 && x.spend > 0 ? `${(x.spend / x.hours).toFixed(2)}` : '—';
            const cr = x.fin > 0 ? `${Math.round((x.comp / x.fin) * 100)}%` : '—';
            return `<tr>
              <td style="font-weight:700;">${esc(x.name)}</td>
              <td class="num">${x.cnt}</td>
              <td class="num">${esc(GT.fmtHours(x.hours))}</td>
              <td class="num">${avgR}</td>
              <td class="num">${eph}</td>
              <td class="num">${cr}</td>
            </tr>`;
          }).join('')}</tbody>
        </table>
      </div>` : `<div class="muted small-text">—</div>`;

    // NEW 5: Release Era & Decades Chart
    const eraMap = {};
    games.forEach((g) => {
      const y = GT.gameReleaseYear(g);
      if (!y) return;
      const dec = y < 1990 ? '≤1980s' : (y < 2000 ? '1990s' : (y < 2010 ? '2000s' : (y < 2020 ? '2010s' : '2020s')));
      if (!eraMap[dec]) eraMap[dec] = { cnt: 0, rSum: 0, rCnt: 0 };
      eraMap[dec].cnt += 1;
      if (g.rating !== null && g.rating !== undefined) { eraMap[dec].rSum += Number(g.rating); eraMap[dec].rCnt += 1; }
    });
    const eraOrder = ['≤1980s', '1990s', '2000s', '2010s', '2020s'].filter((k) => eraMap[k]);
    const maxEraCnt = Math.max(1, ...eraOrder.map((k) => eraMap[k].cnt));
    const eraHTML = eraOrder.length ? `<div class="bar-chart">${eraOrder.map((k) => {
      const e = eraMap[k];
      const avgR = e.rCnt ? `Ø ${(e.rSum / e.rCnt).toFixed(1)}/10` : '—';
      return `<div class="bar-row" style="grid-template-columns:56px 1fr 112px;">
        <span class="val-strong">${k}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${(e.cnt / maxEraCnt) * 100}%;background:var(--accent);"></div></div>
        <span class="bar-val" style="font-size:.73rem;">${e.cnt} · ${avgR}</span>
      </div>`;
    }).join('')}</div>` : `<div class="muted small-text">—</div>`;

    // NEW 6: 100% Trophy & Drop Analysis
    const nonEnd = games.filter((g) => !g.isEndless);
    const endlessCnt = games.length - nonEnd.length;
    const compNonEnd = nonEnd.filter((g) => g.status === 'Completed');
    const games100 = games.filter((g) => g.is100Percent);
    const comp100 = compNonEnd.filter((g) => g.is100Percent);
    const pct100OfComp = compNonEnd.length ? ((comp100.length / compNonEnd.length) * 100).toFixed(1) : '0.0';
    const avgHrs100 = games100.length ? (games100.reduce((s, g) => s + (Number(g.hours) || 0), 0) / games100.length) : 0;

    const droppedGames = games.filter((g) => g.status === 'Dropped');
    const avgDropHrs = droppedGames.length ? (droppedGames.reduce((s, g) => s + (Number(g.hours) || 0), 0) / droppedGames.length) : 0;
    const dropGenreCounts = {};
    droppedGames.forEach((g) => {
      const gn = (g.genres || [])[0];
      if (gn) dropGenreCounts[gn] = (dropGenreCounts[gn] || 0) + 1;
    });
    const topDropGenre = Object.entries(dropGenreCounts).sort((a, b) => b[1] - a[1])[0];

    // NEW 7: Price vs Rating 4-Quadrant Matrix
    const ratedPaid = games.filter((g) => g.rating !== null && g.rating !== undefined && scopedPrice(g) > 0);
    const pThresh = 25;
    const rThresh = 8;
    const qGem = ratedPaid.filter((g) => scopedPrice(g) < pThresh && Number(g.rating) >= rThresh);
    const qHit = ratedPaid.filter((g) => scopedPrice(g) >= pThresh && Number(g.rating) >= rThresh);
    const qRegret = ratedPaid.filter((g) => scopedPrice(g) >= pThresh && Number(g.rating) < rThresh);
    const qCasual = ratedPaid.filter((g) => scopedPrice(g) < pThresh && Number(g.rating) < rThresh);
    const toQuadItems = (arr) => [...arr].sort((a, b) => (b.rating || 0) - (a.rating || 0)).map((g) => ({
      id: g.id, title: g.title, metric: `${g.rating}/10 · ${scopedPrice(g).toFixed(0)} ${cur}`, sub: GT.fmtHours(g.hours)
    }));

    statsRankingsCache = {
      bestValue: { title: `Best Value (${cur}/h)`, items: bestValue },
      moneyPit: { title: `Money Pit (${cur}/h)`, items: moneyPit },
      mostPlayed: { title: de ? 'Meistgespielte Spiele' : 'Most Played Games', items: mostPlayed },
      mostExpensive: { title: de ? 'Teuerste Spiele' : 'Most Expensive Games', items: mostExpensive },
      lowRatedSinks: { title: de ? 'Zeitfresser mit niedrigem Rating' : 'Low-Rated Time Sinks', items: lowRatedSinks },
      hltbDiff: { title: de ? 'HLTB vs. Realität' : 'HLTB vs. Reality', items: hltbDiffItems },
      qGem: { title: de ? `💎 Hidden Gems (<${pThresh} ${cur}, ≥${rThresh}/10)` : `💎 Hidden Gems (<${pThresh} ${cur}, ≥${rThresh}/10)`, items: toQuadItems(qGem) },
      qHit: { title: de ? `🏆 Vollpreis-Hits (≥${pThresh} ${cur}, ≥${rThresh}/10)` : `🏆 Full-Price Hits (≥${pThresh} ${cur}, ≥${rThresh}/10)`, items: toQuadItems(qHit) },
      qRegret: { title: de ? `😬 Fehlkäufe (≥${pThresh} ${cur}, <${rThresh}/10)` : `😬 Regrets (≥${pThresh} ${cur}, <${rThresh}/10)`, items: toQuadItems(qRegret) },
      qCasual: { title: de ? `🎮 Kurzweilig (<${pThresh} ${cur}, <${rThresh}/10)` : `🎮 Casual (<${pThresh} ${cur}, <${rThresh}/10)`, items: toQuadItems(qCasual) },
    };

    // Classic Metrics
    const hoursSorted = games.map((g) => Number(g.hours) || 0).sort((a, b) => a - b);
    const avgHours = games.length ? totalHours / games.length : 0;
    const medianHours = hoursSorted.length
      ? (hoursSorted.length % 2 === 1 ? hoursSorted[(hoursSorted.length - 1) / 2] : (hoursSorted[hoursSorted.length / 2 - 1] + hoursSorted[hoursSorted.length / 2]) / 2)
      : 0;
    const paidGames = games.filter((g) => scopedPrice(g) > 0);
    const freeGames = games.filter((g) => scopedPrice(g) <= 0);
    const paidHours = paidGames.reduce((s, g) => s + (Number(g.hours) || 0), 0);
    const freeHours = freeGames.reduce((s, g) => s + (Number(g.hours) || 0), 0);
    const avgPaidPrice = paidGames.length ? paidGames.reduce((s, g) => s + scopedPrice(g), 0) / paidGames.length : 0;
    const avgPaidEph = paidHours > 0 ? paidGames.reduce((s, g) => s + scopedPrice(g), 0) / paidHours : 0;

    const rCounts = Array(11).fill(0);
    games.forEach((g) => {
      const rv = g.rating !== null && g.rating !== undefined ? Number(g.rating) : NaN;
      if (Number.isFinite(rv) && rv >= 1 && rv <= 10) rCounts[Math.round(rv)]++;
    });
    const maxRCnt = Math.max(1, ...rCounts.slice(1));
    const ratingBarsHTML = `<div class="rating-bars">${Array.from({ length: 10 }, (_, idx) => {
      const n = idx + 1;
      const cnt = rCounts[n];
      const barH = cnt > 0 ? Math.max(4, Math.round((cnt / maxRCnt) * 76)) : 2;
      return `<div class="rating-col" title="${n}/10: ${cnt}"><span class="rating-count">${cnt || ''}</span><div class="rating-bar-fill" style="height:${barH}px;${cnt === 0 ? 'opacity:.22;' : ''}"></div><span class="rating-lbl">${n}</span></div>`;
    }).join('')}</div>`;

    const stCounts = { Completed: 0, Active: 0, Backlog: 0, Dropped: 0 };
    nonEnd.forEach((g) => { stCounts[g.status] = (stCounts[g.status] || 0) + 1; });
    const totalN = Math.max(1, games.length);
    const finN = Math.max(1, nonEnd.length);
    const completionHTML = `
      <div class="stacked-bar">
        <div style="width:${(stCounts.Completed / finN) * 100}%;background:#2ecc71;"></div>
        <div style="width:${(stCounts.Active / finN) * 100}%;background:#4f8cff;"></div>
        <div style="width:${(stCounts.Backlog / finN) * 100}%;background:#f59e0b;"></div>
        <div style="width:${(stCounts.Dropped / finN) * 100}%;background:#e74c3c;"></div>
      </div>
      <div class="small-text muted">${endlessCnt ? (de ? `Ohne ${endlessCnt} Endlosspiele berechnet · ` : `Excluding ${endlessCnt} endless game(s) · `) : ''}🏆 ${games100.length} ${de ? 'Spiele auf 100 % / Platin' : 'games at 100% / Platinum'}</div>
      <div class="insight-grid" style="margin-top:4px;">
        <div class="insight-box"><div class="lbl">${esc(GT.t('status_Completed'))}</div><div class="val" style="color:#86efac;">${stCounts.Completed} (${((stCounts.Completed / finN) * 100).toFixed(1)}%)</div></div>
        <div class="insight-box"><div class="lbl">${esc(GT.t('status_Active'))}</div><div class="val" style="color:#93c5fd;">${stCounts.Active} (${((stCounts.Active / finN) * 100).toFixed(1)}%)</div></div>
        <div class="insight-box"><div class="lbl">${esc(GT.t('status_Backlog'))}</div><div class="val" style="color:#fcd34d;">${stCounts.Backlog} (${((stCounts.Backlog / finN) * 100).toFixed(1)}%)</div></div>
        <div class="insight-box"><div class="lbl">${esc(GT.t('status_Dropped'))}</div><div class="val" style="color:#fca5a5;">${stCounts.Dropped} (${((stCounts.Dropped / finN) * 100).toFixed(1)}%)</div></div>
      </div>`;

    const actMap = {};
    games.forEach((g) => { if (g.lastPlayed && /^\d{4}/.test(g.lastPlayed)) { const y = g.lastPlayed.slice(0, 4); actMap[y] = (actMap[y] || 0) + 1; } });
    const actYears = Object.keys(actMap).sort((a, b) => Number(b) - Number(a)).slice(0, 8);
    const maxAct = Math.max(1, ...actYears.map((y) => actMap[y]));
    const actHTML = actYears.length ? `<div class="bar-chart">${actYears.map((y) => `
      <div class="bar-row"><span class="val-strong">${esc(y)}</span><div class="bar-track"><div class="bar-fill" style="width:${(actMap[y] / maxAct) * 100}%;"></div></div><span class="bar-val">${actMap[y]}</span></div>`).join('')}</div>` : `<div class="muted small-text">—</div>`;

    const genreHoursMap = {};
    const genreRatingAgg = {};
    const genreValAgg = {};
    const platformSpendMap = {};
    games.forEach((g) => {
      const h = Number(g.hours) || 0;
      const p = scopedPrice(g);
      const pg = (g.genres || [])[0];
      if (pg) {
        genreHoursMap[pg] = (genreHoursMap[pg] || 0) + h;
        if (!genreValAgg[pg]) genreValAgg[pg] = { spent: 0, hours: 0, cnt: 0 };
        if (p > 0) { genreValAgg[pg].spent += p; genreValAgg[pg].hours += h; genreValAgg[pg].cnt++; }
      }
      (g.genres || []).forEach((gn) => {
        const rv = g.rating !== null && g.rating !== undefined ? Number(g.rating) : NaN;
        if (Number.isFinite(rv) && rv >= 1 && rv <= 10) {
          if (!genreRatingAgg[gn]) genreRatingAgg[gn] = { sum: 0, cnt: 0 };
          genreRatingAgg[gn].sum += rv; genreRatingAgg[gn].cnt++;
        }
      });
      scopedCopies(g).forEach((c) => { platformSpendMap[c.platform || 'Unknown'] = (platformSpendMap[c.platform || 'Unknown'] || 0) + (Number(c.price) || 0); });
    });

    const bestRatedGenre = Object.entries(genreRatingAgg).filter(([, v]) => v.cnt >= 2).map(([n, v]) => ({ name: n, avg: v.sum / v.cnt, cnt: v.cnt })).sort((a, b) => b.avg - a.avg)[0];
    const bestValueGenre = Object.entries(genreValAgg).filter(([, v]) => v.hours >= 5 && v.spent > 0).map(([n, v]) => ({ name: n, eph: v.spent / v.hours, cnt: v.cnt })).sort((a, b) => a.eph - b.eph)[0];
    const datedGames = games.filter((g) => GT.gameReleaseYear(g) !== null).sort((a, b) => (a.releaseDate || String(a.releaseYear)).localeCompare(b.releaseDate || String(b.releaseYear)));
    const oldestGame = datedGames[0];
    const newestGame = datedGames[datedGames.length - 1];
    const viewAll = de ? 'Alle →' : 'View all →';

    document.getElementById('statsGrid').innerHTML = `
      <div class="stat-card clickable" id="statGotyCard"><div class="stat-card-head"><h3>🏆 Personal GOTY Hall of Fame</h3><span class="more-hint">${de ? 'Zeitstrahl →' : 'Open →'}</span></div>${latestGotyHTML}</div>

      <div class="stat-card"><div class="stat-card-head"><h3>⏳ ${de ? 'Backlog-Prognose (Pile of Shame)' : 'Backlog Forecast (Pile of Shame)'}</h3></div>
        <div class="insight-grid">
          <div class="insight-box"><div class="lbl">${de ? 'Offene HLTB-Stunden' : 'Remaining HLTB Hours'}</div><div class="val" style="color:var(--accent);">${GT.fmtHours(blEstHours)}</div><div class="sub">${blWithEstCnt} / ${blGames.length} ${de ? 'Spiele geschätzt' : 'games estimated'}</div></div>
          <div class="insight-box"><div class="lbl">${de ? 'Ungespielter Wert' : 'Unplayed Value'}</div><div class="val" style="color:#fcd34d;">${blValue.toFixed(2)} ${cur}</div><div class="sub">${blGames.length} Backlog-${de ? 'Titel' : 'titles'}</div></div>
          <div class="insight-box" style="grid-column:1/-1;"><div class="lbl">${de ? 'Geschätzte Dauer bei aktuellem Tempo' : 'Est. Time to Clear (Current Pace)'}</div><div class="val">${yearsToClear ? `~${yearsToClear.toFixed(1)} ${de ? 'Jahre' : 'years'}` : (de ? 'Noch zu wenig Session-Daten' : 'Need more recent session data')}</div><div class="sub">${paceHoursYr > 0 ? `${Math.round(paceHoursYr)} h/${de ? 'Jahr' : 'yr'} (365d)` : (de ? 'Tracker sammelt Tempo automatisch' : 'Auto-Tracker builds pace automatically')}</div></div>
        </div>
      </div>

      <div class="stat-card"><div class="stat-card-head"><h3>💰 ${de ? 'Ausgaben pro Jahr (Kaufdatum)' : 'Spending by Year (Purchase Date)'}</h3></div>${spendYearHTML}</div>

      <div class="stat-card ${hltbDiffItems.length ? 'clickable' : ''}" ${hltbDiffItems.length ? 'data-open-ranking="hltbDiff"' : ''}>
        <div class="stat-card-head"><h3>⏱️ ${de ? 'HLTB vs. Realität' : 'HLTB vs. Reality'}</h3>${hltbDiffItems.length ? `<span class="more-hint">${viewAll}</span>` : ''}</div>
        ${hltbComp.length ? `<div class="insight-grid">
          <div class="insight-box"><div class="lbl">${de ? 'Dein Spielstil-Faktor' : 'Your Pace Factor'}</div><div class="val" style="color:var(--accent);">${avgRatio.toFixed(2)}×</div><div class="sub">${hltbComp.length} ${de ? 'abgeschlossene Spiele' : 'completed games'}</div></div>
          <div class="insight-box"><div class="lbl">${de ? 'Schnellster Run' : 'Fastest Run'}</div><div class="val" style="color:#86efac;">${fastestRun.ratio.toFixed(2)}×</div><div class="sub">${esc(fastestRun.title)}</div></div>
          <div class="insight-box" style="grid-column:1/-1;"><div class="lbl">${de ? 'Größter Zeitfresser vs. HLTB' : 'Biggest Time Stretch vs. HLTB'}</div><div class="val" style="color:#fcd34d;">${longestRun.ratio.toFixed(2)}× · ${esc(longestRun.title)}</div><div class="sub">${GT.fmtHours(longestRun.h)} vs ~${longestRun.est} h</div></div>
        </div>` : `<div class="muted small-text">${de ? 'Schließe Spiele mit HLTB-Schätzung ab, um deinen Faktor zu sehen.' : 'Complete games with HLTB estimates to see your pace factor.'}</div>`}
      </div>

      <div class="stat-card"><div class="stat-card-head"><h3>🖥️ ${de ? 'Launcher-Tiefenvergleich' : 'Launcher Deep Comparison'}</h3></div>${launcherTableHTML}</div>

      <div class="stat-card"><div class="stat-card-head"><h3>📀 ${de ? 'Release-Ära & Dekaden' : 'Release Era & Decades'}</h3></div>${eraHTML}</div>

      <div class="stat-card"><div class="stat-card-head"><h3>🏆 ${de ? '100%-Trophäen & Abbruch-Analyse' : '100% Trophy & Drop Analysis'}</h3></div>
        <div class="dual-split">
          <div class="insight-box"><div class="lbl">🏆 ${de ? '100%-Quote (Abschlüsse)' : '100% Rate (Completed)'}</div><div class="val" style="color:#fde68a;">${comp100.length} / ${compNonEnd.length} (${pct100OfComp}%)</div><div class="sub">${de ? 'Ø bis 100%:' : 'Avg to 100%:'} ${GT.fmtHours(avgHrs100)}</div></div>
          <div class="insight-box"><div class="lbl">🛑 ${de ? 'Abbruch-Analyse' : 'Drop Analysis'}</div><div class="val" style="color:#fca5a5;">${droppedGames.length} (${GT.fmtHours(avgDropHrs)})</div><div class="sub">${topDropGenre ? `${de ? 'Top-Genre:' : 'Top genre:'} ${esc(topDropGenre[0])} (${topDropGenre[1]})` : (de ? 'Noch keine Abbrüche' : 'No drops yet')}</div></div>
        </div>
      </div>

      <div class="stat-card"><div class="stat-card-head"><h3>💎 ${de ? 'Preis vs. Bewertung (Matrix)' : 'Price vs. Rating (Matrix)'}</h3></div>
        <div class="quad-grid">
          <div class="quad-box q-gem" data-open-ranking="qGem"><div class="quad-title"><span>💎 Hidden Gems</span><span class="quad-cnt">${qGem.length}</span></div><div class="quad-sub">&lt;${pThresh} ${cur} · ≥${rThresh}/10</div></div>
          <div class="quad-box q-hit" data-open-ranking="qHit"><div class="quad-title"><span>🏆 ${de ? 'Vollpreis-Hits' : 'Full-Price Hits'}</span><span class="quad-cnt">${qHit.length}</span></div><div class="quad-sub">≥${pThresh} ${cur} · ≥${rThresh}/10</div></div>
          <div class="quad-box q-casual" data-open-ranking="qCasual"><div class="quad-title"><span>🎮 ${de ? 'Kurzweilig' : 'Casual'}</span><span class="quad-cnt">${qCasual.length}</span></div><div class="quad-sub">&lt;${pThresh} ${cur} · &lt;${rThresh}/10</div></div>
          <div class="quad-box q-regret" data-open-ranking="qRegret"><div class="quad-title"><span>😬 ${de ? 'Fehlkäufe' : 'Regrets'}</span><span class="quad-cnt">${qRegret.length}</span></div><div class="quad-sub">≥${pThresh} ${cur} · &lt;${rThresh}/10</div></div>
        </div>
      </div>

      <div class="stat-card clickable" data-open-ranking="bestValue"><div class="stat-card-head"><h3>💎 Best Value (${cur}/h)</h3><span class="more-hint">${viewAll}</span></div>${renderRankPreview(bestValue)}</div>
      <div class="stat-card clickable" data-open-ranking="moneyPit"><div class="stat-card-head"><h3>💸 Money Pit (${cur}/h)</h3><span class="more-hint">${viewAll}</span></div>${renderRankPreview(moneyPit)}</div>
      <div class="stat-card clickable" data-open-ranking="mostPlayed"><div class="stat-card-head"><h3>⏱️ ${de ? 'Meistgespielt' : 'Most Played'}</h3><span class="more-hint">${viewAll}</span></div>${renderRankPreview(mostPlayed)}</div>
      <div class="stat-card clickable" data-open-ranking="mostExpensive"><div class="stat-card-head"><h3>🏷️ ${de ? 'Teuerste Spiele' : 'Most Expensive'}</h3><span class="more-hint">${viewAll}</span></div>${renderRankPreview(mostExpensive)}</div>

      <div class="stat-card"><div class="stat-card-head"><h3>📐 ${de ? 'Durchschnitt & Median' : 'Averages & Medians'}</h3></div>
        <div class="insight-grid">
          <div class="insight-box"><div class="lbl">${de ? 'Ø Spielzeit / Spiel' : 'Avg Playtime / Game'}</div><div class="val">${GT.fmtHours(avgHours)}</div></div>
          <div class="insight-box"><div class="lbl">${de ? 'Median-Spielzeit' : 'Median Playtime'}</div><div class="val">${GT.fmtHours(medianHours)}</div></div>
          <div class="insight-box"><div class="lbl">${de ? 'Ø Preis (Bezahlt)' : 'Avg Price (Paid)'}</div><div class="val">${avgPaidPrice.toFixed(2)} ${cur}</div></div>
          <div class="insight-box"><div class="lbl">${de ? `Ø ${cur}/h (Bezahlt)` : `Avg ${cur}/h (Paid)`}</div><div class="val">${avgPaidEph > 0 ? avgPaidEph.toFixed(2) + ` ${cur}/h` : '—'}</div></div>
        </div>
      </div>

      <div class="stat-card"><div class="stat-card-head"><h3>⭐ ${de ? 'Bewertungsverteilung (1–10)' : 'Rating Distribution (1–10)'}</h3></div>${ratingBarsHTML}</div>
      <div class="stat-card"><div class="stat-card-head"><h3>📈 ${de ? 'Abschluss- & Backlog-Quote' : 'Completion & Backlog Rate'}</h3></div>${completionHTML}</div>

      <div class="stat-card"><div class="stat-card-head"><h3>💳 ${de ? 'Bezahlt vs. Kostenlos' : 'Paid vs. Free'}</h3></div>
        <div class="insight-grid">
          <div class="insight-box"><div class="lbl">${esc(GT.t('lbl_paid'))}</div><div class="val">${paidGames.length} (${((paidGames.length / totalN) * 100).toFixed(1)}%)</div><div class="sub">${GT.fmtHours(paidHours)} (${totalHours > 0 ? ((paidHours / totalHours) * 100).toFixed(1) : '0.0'}%)</div></div>
          <div class="insight-box"><div class="lbl">${esc(GT.t('lbl_free'))}</div><div class="val" style="color:var(--accent-2);">${freeGames.length} (${((freeGames.length / totalN) * 100).toFixed(1)}%)</div><div class="sub">${GT.fmtHours(freeHours)} (${totalHours > 0 ? ((freeHours / totalHours) * 100).toFixed(1) : '0.0'}%)</div></div>
        </div>
      </div>

      <div class="stat-card"><div class="stat-card-head"><h3>📅 ${de ? 'Aktivität pro Jahr (Last Played)' : 'Activity by Year (Last Played)'}</h3></div>${actHTML}</div>
      <div class="stat-card"><div class="stat-card-head"><h3>🧩 ${de ? 'Spielzeit nach Haupt-Genre' : 'Playtime by Primary Genre'}</h3></div>${buildPieSVG(topWithOther(genreHoursMap), (v) => v.toFixed(0) + ' h')}</div>
      <div class="stat-card"><div class="stat-card-head"><h3>🖥️ ${de ? 'Ausgaben nach Launcher' : 'Spending by Launcher'}</h3></div>${buildPieSVG(topWithOther(platformSpendMap), (v) => v.toFixed(0) + ` ${cur}`)}</div>

      <div class="stat-card"><div class="stat-card-head"><h3>🔎 ${de ? 'Insights & Ausreißer' : 'Insights & Outliers'}</h3></div>
        <div class="insight-grid">
          <div class="insight-box"><div class="lbl">${de ? 'Bestes Genre (Ø Rating)' : 'Best Genre (Avg Rating)'}</div><div class="val">${bestRatedGenre ? esc(bestRatedGenre.name) : '—'}</div><div class="sub">${bestRatedGenre ? `${bestRatedGenre.avg.toFixed(2)}/10 (${bestRatedGenre.cnt})` : ''}</div></div>
          <div class="insight-box"><div class="lbl">Best Value Genre</div><div class="val">${bestValueGenre ? esc(bestValueGenre.name) : '—'}</div><div class="sub">${bestValueGenre ? `${bestValueGenre.eph.toFixed(2)} ${cur}/h (${bestValueGenre.cnt})` : ''}</div></div>
          <div class="insight-box"><div class="lbl">${de ? 'Ältestes Spiel' : 'Oldest Game'}</div><div class="val">${oldestGame ? esc(oldestGame.title) : '—'}</div><div class="sub">${oldestGame ? esc(oldestGame.releaseDate || oldestGame.releaseYear) : ''}</div></div>
          <div class="insight-box"><div class="lbl">${de ? 'Neuestes Spiel' : 'Newest Game'}</div><div class="val">${newestGame ? esc(newestGame.title) : '—'}</div><div class="sub">${newestGame ? esc(newestGame.releaseDate || newestGame.releaseYear) : ''}</div></div>
        </div>
        <div class="stat-card-head" style="margin-top:4px;">
          <span class="small-text muted" style="font-weight:700;">${de ? 'Zeitfresser mit niedrigem Rating (≤ 5/10)' : 'Low-Rated Time Sinks (≤ 5/10)'}</span>
          ${lowRatedSinks.length ? `<button class="small ghost" data-open-ranking="lowRatedSinks" type="button">${viewAll}</button>` : ''}
        </div>
        ${renderRankPreview(lowRatedSinks, 3)}
      </div>
    `;
  }
  GT.renderStats = renderStats;

  // Global Stats Filter Bar wiring
  document.getElementById('statsFltAll')?.addEventListener('click', () => {
    statsFilter.noEndless = false; statsFilter.paidOnly = false; statsFilter.launcher = 'all';
    renderStats();
  });
  document.getElementById('statsFltNoEndless')?.addEventListener('click', () => {
    statsFilter.noEndless = !statsFilter.noEndless;
    renderStats();
  });
  document.getElementById('statsFltPaidOnly')?.addEventListener('click', () => {
    statsFilter.paidOnly = !statsFilter.paidOnly;
    renderStats();
  });
  document.getElementById('statsFltLauncher')?.addEventListener('change', (e) => {
    statsFilter.launcher = e.target.value || 'all';
    renderStats();
  });

  document.getElementById('statsGrid').addEventListener('click', (e) => {
    if (e.target.closest('#statGotyCard')) { GT.switchView('goty'); return; }
    const rCard = e.target.closest('[data-open-ranking]');
    if (!rCard) return;
    const key = rCard.getAttribute('data-open-ranking');
    const data = statsRankingsCache[key];
    if (!data) return;
    document.getElementById('rankingModalTitle').textContent = `${data.title} (${data.items.length})`;
    document.getElementById('rankingModalList').innerHTML = data.items.map((it, i) => `
      <div class="rank-row clickable-row" data-jump-game="${GT.esc(it.id)}">
        <span class="rank-num">#${i + 1}</span>
        <span class="rank-title">${GT.esc(it.title)}</span>
        <span class="rank-sub">${GT.esc(it.sub || '')}</span>
        <span class="rank-metric">${GT.esc(it.metric)}</span>
      </div>`).join('') || `<div class="muted small-text">—</div>`;
    GT.openModal('rankingModal');
  });
})();
