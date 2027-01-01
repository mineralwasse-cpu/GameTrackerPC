(() => {
  'use strict';

  const GT = window.GT;
  let statsRankingsCache = {};
  let statsDetailsCache = {};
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

  const DEFAULT_STATS_ORDER = [
    'goty', 'backlogForecast', 'spendingByYear', 'hltbReality',
    'launcherComparison', 'releaseEra', 'trophyDrop', 'priceRatingMatrix',
    'bestValue', 'moneyPit', 'mostPlayed', 'mostExpensive',
    'averagesMedians', 'ratingDist', 'completionRate', 'paidVsFree',
    'activityByYear', 'playtimeByGenre', 'spendingByLauncher', 'insightsOutliers',
  ];

  function getOrderedStatCards(cardMap) {
    const saved = Array.isArray(GT.state.desktopSettings?.statsCardOrder)
      ? GT.state.desktopSettings.statsCardOrder
      : [];
    const seen = new Set();
    const out = [];
    for (const id of saved) {
      if (cardMap[id] && !seen.has(id)) {
        out.push(cardMap[id]);
        seen.add(id);
      }
    }
    for (const id of DEFAULT_STATS_ORDER) {
      if (cardMap[id] && !seen.has(id)) {
        out.push(cardMap[id]);
        seen.add(id);
      }
    }
    return out;
  }

  function renderStats() {
    const allGames = GT.state.games || [];
    const esc = GT.esc;
    const de = GT.isDe();
    const cur = GT.esc(GT.currency());

    populateStatsLauncherFilter(allGames);

    const activeLauncher = statsFilter.launcher;
    // Precompute scopedCopies & scopedPrice ONCE per game for snappy stats rendering
    const copiesCache = new Map();
    const priceCache = new Map();
    for (const g of allGames) {
      const list = g.copies || [];
      const sc = activeLauncher === 'all' ? list : list.filter((c) => (c.platform || 'Unknown') === activeLauncher);
      copiesCache.set(g.id, sc);
      priceCache.set(g.id, sc.reduce((s, c) => s + Math.max(0, Number(c.price) || 0), 0));
    }
    const scopedCopies = (g) => copiesCache.get(g.id) || [];
    const scopedPrice = (g) => priceCache.get(g.id) || 0;
    const scopedEph = (g) => {
      const p = scopedPrice(g), h = Number(g.hours) || 0;
      if (p <= 0) return 0;
      return h > 0 ? p / h : Infinity;
    };

    const games = allGames.filter((g) => {
      if (statsFilter.noEndless && g.isEndless) return false;
      if (statsFilter.paidOnly && scopedPrice(g) <= 0) return false;
      if (activeLauncher !== 'all' && !GT.gameLaunchersUnique(g).includes(activeLauncher)) return false;
      return true;
    });

    const cntPill = document.getElementById('statsFilterCount');
    if (cntPill) cntPill.textContent = games.length === allGames.length ? `${allGames.length}` : `${games.length} / ${allGames.length}`;

    const totalHours = games.reduce((s, g) => s + (Number(g.hours) || 0), 0);

    // GOTY preview
    const allGamesById = new Map(allGames.map((g) => [g.id, g]));
    const gotyYears = Object.keys(GT.state.goty || {})
      .filter((y) => Array.isArray(GT.state.goty[y]) && GT.state.goty[y].some((id) => id && allGamesById.has(id)))
      .sort((a, b) => Number(b) - Number(a));
    let latestGotyHTML = `<div class="muted small-text">${de ? 'Noch kein GOTY ausgewählt – klicken zum Starten.' : 'No GOTY picked yet — click to start your Hall of Fame.'}</div>`;
    if (gotyYears.length) {
      const ly = gotyYears[0];
      const arr = GT.state.goty[ly] || [];
      const rows = arr.slice(0, 3).map((id, i) => {
        const g = id ? allGamesById.get(id) : null;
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

    // 1. Backlog Time & Value Forecast
    const blGames = games.filter((g) => g.status === 'Backlog');
    const blEstHours = blGames.reduce((s, g) => s + (g.isEndless ? 0 : (Number(g.estimatedHours) || 0)), 0);
    const blWithEstCnt = blGames.filter((g) => !g.isEndless && Number(g.estimatedHours) > 0).length;
    const blValue = blGames.reduce((s, g) => s + scopedPrice(g), 0);
    const allSess = GT.state.sessions || [];
    const hasStatsFilter = statsFilter.noEndless || statsFilter.paidOnly || activeLauncher !== 'all';
    const filteredIdSet = hasStatsFilter ? new Set(games.map((g) => g.id)) : null;
    const oneYrAgo = Date.now() - 365 * 86400000;
    const yrSessMin = allSess.filter((s) => {
      if (filteredIdSet && !filteredIdSet.has(s.gameId)) return false;
      const t = Date.parse(s.start || '');
      return Number.isFinite(t) && t >= oneYrAgo;
    }).reduce((s, x) => s + (Number(x.durationMin) || 0), 0);
    const paceHoursYr = yrSessMin >= 600 ? (yrSessMin / 60) : 0;
    const yearsToClear = paceHoursYr > 0 && blEstHours > 0 ? (blEstHours / paceHoursYr) : null;

    // 2. Spending by Year (compact newest 6 in card preview; ALL years in full modal!)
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
    const spYearsAll = Object.keys(spendByYear).sort((a, b) => Number(b) - Number(a));
    const maxSpYr = Math.max(1, ...spYearsAll.map((y) => spendByYear[y]));
    const buildSpendRows = (yrList) => yrList.length ? `<div class="bar-chart">${yrList.map((y) => {
      const val = spendByYear[y];
      const cnt = totalCopiesByYear[y] || 1;
      const pctStarted = Math.round(((startedByYear[y] || 0) / cnt) * 100);
      return `<div class="bar-row" style="grid-template-columns:46px 1fr 145px;">
        <span class="val-strong">${esc(y)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${(val / maxSpYr) * 100}%;background:var(--gold);"></div></div>
        <span class="bar-val" style="font-size:.73rem;">${val.toFixed(0)} ${cur} · Ø${(val / cnt).toFixed(0)} · ${pctStarted}% ${de ? 'gest.' : 'play'}</span>
      </div>`;
    }).join('')}</div>` : `<div class="muted small-text">${de ? 'Trage beim Bearbeiten pro Kopie ein Kaufdatum ein, um Jahresausgaben zu sehen.' : 'Add an optional purchase date per copy in Edit Game to unlock yearly spending stats.'}</div>`;
    const spendYearPreviewHTML = buildSpendRows(spYearsAll.slice(0, 6));
    const spendYearFullHTML = buildSpendRows(spYearsAll);

    // 3. HLTB vs. Reality
    const hltbComp = games.filter((g) => g.status === 'Completed' && !g.isEndless && Number(g.estimatedHours) > 0 && Number(g.hours) > 0)
      .map((g) => ({ id: g.id, title: g.title, h: Number(g.hours), est: Number(g.estimatedHours), ratio: Number(g.hours) / Number(g.estimatedHours) }));
    const avgRatio = hltbComp.length ? (hltbComp.reduce((s, x) => s + x.ratio, 0) / hltbComp.length) : 0;
    const fastestRun = hltbComp.length ? [...hltbComp].sort((a, b) => a.ratio - b.ratio)[0] : null;
    const longestRun = hltbComp.length ? [...hltbComp].sort((a, b) => b.ratio - a.ratio)[0] : null;
    const hltbDiffItems = [...hltbComp].sort((a, b) => b.ratio - a.ratio).map((x) => ({
      id: x.id, title: x.title, metric: `${x.ratio.toFixed(2)}×`, sub: `${GT.fmtHours(x.h)} vs ~${x.est} h HLTB`
    }));

    // 4. Launcher Deep Comparison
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
    const buildLauncherTable = (rows) => rows.length ? `
      <div style="overflow-x:auto;">
        <table class="stats-table">
          <thead><tr>
            <th>Launcher</th><th class="num">${de ? 'Spiele' : 'Games'}</th>
            <th class="num">${de ? 'Zeit' : 'Hours'}</th><th class="num">Ø Rating</th>
            <th class="num">Ø ${cur}/h</th><th class="num">${de ? 'Abschluss' : 'Done'}</th>
          </tr></thead>
          <tbody>${rows.map((x) => {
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
    const launcherTablePreviewHTML = buildLauncherTable(lRows.slice(0, 6));
    const launcherTableFullHTML = buildLauncherTable(lRows);

    // 5. Release Era & Decades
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

    // 6. 100% Trophy & Drop Analysis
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

    // 7. Price vs Rating 4-Quadrant Matrix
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
      qGem: { title: `💎 Hidden Gems (<${pThresh} ${cur}, ≥${rThresh}/10)`, items: toQuadItems(qGem) },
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
    const totalPaidSpend = paidGames.reduce((s, g) => s + scopedPrice(g), 0);
    const avgPaidPrice = paidGames.length ? totalPaidSpend / paidGames.length : 0;
    const avgPaidEph = paidHours > 0 ? totalPaidSpend / paidHours : 0;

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
    const actYearsAll = Object.keys(actMap).sort((a, b) => Number(b) - Number(a));
    const maxAct = Math.max(1, ...actYearsAll.map((y) => actMap[y]));
    const buildActRows = (yrList) => yrList.length ? `<div class="bar-chart">${yrList.map((y) => `
      <div class="bar-row"><span class="val-strong">${esc(y)}</span><div class="bar-track"><div class="bar-fill" style="width:${(actMap[y] / maxAct) * 100}%;"></div></div><span class="bar-val">${actMap[y]}</span></div>`).join('')}</div>` : `<div class="muted small-text">—</div>`;
    const actPreviewHTML = buildActRows(actYearsAll.slice(0, 6));
    const actFullHTML = buildActRows(actYearsAll);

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

    const buildFullBarList = (mapObj, fmtVal) => {
      const entries = Object.entries(mapObj).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
      if (!entries.length) return `<div class="muted small-text">—</div>`;
      const mx = Math.max(1, entries[0][1]);
      return `<div class="bar-chart">${entries.map(([k, v]) => `
        <div class="bar-row" style="grid-template-columns:135px 1fr 82px;">
          <span class="val-strong" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(k)}">${esc(k)}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${(v / mx) * 100}%;"></div></div>
          <span class="bar-val">${fmtVal(v)}</span>
        </div>`).join('')}</div>`;
    };

    const bestRatedGenre = Object.entries(genreRatingAgg).filter(([, v]) => v.cnt >= 2).map(([n, v]) => ({ name: n, avg: v.sum / v.cnt, cnt: v.cnt })).sort((a, b) => b.avg - a.avg)[0];
    const bestValueGenre = Object.entries(genreValAgg).filter(([, v]) => v.hours >= 5 && v.spent > 0).map(([n, v]) => ({ name: n, eph: v.spent / v.hours, cnt: v.cnt })).sort((a, b) => a.eph - b.eph)[0];
    const datedGames = games.filter((g) => GT.gameReleaseYear(g) !== null).sort((a, b) => (a.releaseDate || String(a.releaseYear)).localeCompare(b.releaseDate || String(b.releaseYear)));
    const oldestGame = datedGames[0];
    const newestGame = datedGames[datedGames.length - 1];
    const viewAll = de ? 'Alle →' : 'View all →';
    const moreHint = de ? 'Details →' : 'Expand →';

    const backlogBody = `
      <div class="insight-grid">
        <div class="insight-box"><div class="lbl">${de ? 'Offene HLTB-Stunden' : 'Remaining HLTB Hours'}</div><div class="val" style="color:var(--accent);">${GT.fmtHours(blEstHours)}</div><div class="sub">${blWithEstCnt} / ${blGames.length} ${de ? 'Spiele geschätzt' : 'games estimated'}</div></div>
        <div class="insight-box"><div class="lbl">${de ? 'Ungespielter Wert' : 'Unplayed Value'}</div><div class="val" style="color:#fcd34d;">${blValue.toFixed(2)} ${cur}</div><div class="sub">${blGames.length} Backlog-${de ? 'Titel' : 'titles'}</div></div>
        <div class="insight-box" style="grid-column:1/-1;"><div class="lbl">${de ? 'Geschätzte Dauer bei aktuellem Tempo' : 'Est. Time to Clear (Current Pace)'}</div><div class="val">${yearsToClear ? `~${yearsToClear.toFixed(1)} ${de ? 'Jahre' : 'years'}` : (de ? 'Noch zu wenig Session-Daten' : 'Need more recent session data')}</div><div class="sub">${paceHoursYr > 0 ? `${Math.round(paceHoursYr)} h/${de ? 'Jahr' : 'yr'} (365d)` : (de ? 'Tracker sammelt Tempo automatisch' : 'Auto-Tracker builds pace automatically')}</div></div>
      </div>`;

    const hltbBody = hltbComp.length ? `<div class="insight-grid">
      <div class="insight-box"><div class="lbl">${de ? 'Dein Spielstil-Faktor' : 'Your Pace Factor'}</div><div class="val" style="color:var(--accent);">${avgRatio.toFixed(2)}×</div><div class="sub">${hltbComp.length} ${de ? 'abgeschlossene Spiele' : 'completed games'}</div></div>
      <div class="insight-box"><div class="lbl">${de ? 'Schnellster Run' : 'Fastest Run'}</div><div class="val" style="color:#86efac;">${fastestRun.ratio.toFixed(2)}×</div><div class="sub">${esc(fastestRun.title)}</div></div>
      <div class="insight-box" style="grid-column:1/-1;"><div class="lbl">${de ? 'Größter Zeitfresser vs. HLTB' : 'Biggest Time Stretch vs. HLTB'}</div><div class="val" style="color:#fcd34d;">${longestRun.ratio.toFixed(2)}× · ${esc(longestRun.title)}</div><div class="sub">${GT.fmtHours(longestRun.h)} vs ~${longestRun.est} h</div></div>
    </div>` : `<div class="muted small-text">${de ? 'Schließe Spiele mit HLTB-Schätzung ab, um deinen Faktor zu sehen.' : 'Complete games with HLTB estimates to see your pace factor.'}</div>`;

    const trophyBody = `
      <div class="dual-split">
        <div class="insight-box"><div class="lbl">🏆 ${de ? '100%-Quote (Abschlüsse)' : '100% Rate (Completed)'}</div><div class="val" style="color:#fde68a;">${comp100.length} / ${compNonEnd.length} (${pct100OfComp}%)</div><div class="sub">${de ? 'Ø bis 100%:' : 'Avg to 100%:'} ${GT.fmtHours(avgHrs100)}</div></div>
        <div class="insight-box"><div class="lbl">🛑 ${de ? 'Abbruch-Analyse' : 'Drop Analysis'}</div><div class="val" style="color:#fca5a5;">${droppedGames.length} (${GT.fmtHours(avgDropHrs)})</div><div class="sub">${topDropGenre ? `${de ? 'Top-Genre:' : 'Top genre:'} ${esc(topDropGenre[0])} (${topDropGenre[1]})` : (de ? 'Noch keine Abbrüche' : 'No drops yet')}</div></div>
      </div>`;

    const matrixBody = `
      <div class="quad-grid">
        <div class="quad-box q-gem" data-open-ranking="qGem"><div class="quad-title"><span>💎 Hidden Gems</span><span class="quad-cnt">${qGem.length}</span></div><div class="quad-sub">&lt;${pThresh} ${cur} · ≥${rThresh}/10</div></div>
        <div class="quad-box q-hit" data-open-ranking="qHit"><div class="quad-title"><span>🏆 ${de ? 'Vollpreis-Hits' : 'Full-Price Hits'}</span><span class="quad-cnt">${qHit.length}</span></div><div class="quad-sub">≥${pThresh} ${cur} · ≥${rThresh}/10</div></div>
        <div class="quad-box q-casual" data-open-ranking="qCasual"><div class="quad-title"><span>🎮 ${de ? 'Kurzweilig' : 'Casual'}</span><span class="quad-cnt">${qCasual.length}</span></div><div class="quad-sub">&lt;${pThresh} ${cur} · &lt;${rThresh}/10</div></div>
        <div class="quad-box q-regret" data-open-ranking="qRegret"><div class="quad-title"><span>😬 ${de ? 'Fehlkäufe' : 'Regrets'}</span><span class="quad-cnt">${qRegret.length}</span></div><div class="quad-sub">≥${pThresh} ${cur} · &lt;${rThresh}/10</div></div>
      </div>`;

    const avgMedBody = `
      <div class="insight-grid">
        <div class="insight-box"><div class="lbl">${de ? 'Ø Spielzeit / Spiel' : 'Avg Playtime / Game'}</div><div class="val">${GT.fmtHours(avgHours)}</div></div>
        <div class="insight-box"><div class="lbl">${de ? 'Median-Spielzeit' : 'Median Playtime'}</div><div class="val">${GT.fmtHours(medianHours)}</div></div>
        <div class="insight-box"><div class="lbl">${de ? 'Ø Preis (Bezahlt)' : 'Avg Price (Paid)'}</div><div class="val">${avgPaidPrice.toFixed(2)} ${cur}</div></div>
        <div class="insight-box"><div class="lbl">${de ? `Ø ${cur}/h (Bezahlt)` : `Avg ${cur}/h (Paid)`}</div><div class="val">${avgPaidEph > 0 ? avgPaidEph.toFixed(2) + ` ${cur}/h` : '—'}</div></div>
      </div>`;

    const paidFreeBody = `
      <div class="insight-grid">
        <div class="insight-box"><div class="lbl">${esc(GT.t('lbl_paid'))}</div><div class="val">${paidGames.length} (${((paidGames.length / totalN) * 100).toFixed(1)}%)</div><div class="sub">${GT.fmtHours(paidHours)} (${totalHours > 0 ? ((paidHours / totalHours) * 100).toFixed(1) : '0.0'}%)</div></div>
        <div class="insight-box"><div class="lbl">${esc(GT.t('lbl_free'))}</div><div class="val" style="color:var(--accent-2);">${freeGames.length} (${((freeGames.length / totalN) * 100).toFixed(1)}%)</div><div class="sub">${GT.fmtHours(freeHours)} (${totalHours > 0 ? ((freeHours / totalHours) * 100).toFixed(1) : '0.0'}%)</div></div>
      </div>`;

    const genrePieHTML = buildPieSVG(topWithOther(genreHoursMap), (v) => v.toFixed(0) + ' h');
    const launcherPieHTML = buildPieSVG(topWithOther(platformSpendMap), (v) => v.toFixed(0) + ` ${cur}`);

    const insightsBody = `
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
      ${renderRankPreview(lowRatedSinks, 3)}`;

    const cardDefs = {
      goty: { id: 'goty', title: '🏆 Personal GOTY Hall of Fame', body: latestGotyHTML, isGoty: true, hint: de ? 'Zeitstrahl →' : 'Open →' },
      backlogForecast: { id: 'backlogForecast', title: `⏳ ${de ? 'Backlog-Prognose (Pile of Shame)' : 'Backlog Forecast (Pile of Shame)'}`, body: backlogBody, fullBody: backlogBody, expandOnlyIfClipped: true },
      spendingByYear: { id: 'spendingByYear', title: `💰 ${de ? 'Ausgaben pro Jahr (Kaufdatum)' : 'Spending by Year (Purchase Date)'}`, body: spendYearPreviewHTML, fullBody: spendYearFullHTML, hint: spYearsAll.length > 6 ? `${viewAll} (${spYearsAll.length})` : '', expandOnlyIfClipped: spYearsAll.length <= 6 },
      hltbReality: { id: 'hltbReality', title: `⏱️ ${de ? 'HLTB vs. Realität' : 'HLTB vs. Reality'}`, body: hltbBody, fullBody: hltbBody, rankingKey: hltbDiffItems.length ? 'hltbDiff' : null, hint: hltbDiffItems.length ? viewAll : '', expandOnlyIfClipped: !hltbDiffItems.length },
      launcherComparison: { id: 'launcherComparison', title: `🖥️ ${de ? 'Launcher-Tiefenvergleich' : 'Launcher Deep Comparison'}`, body: launcherTablePreviewHTML, fullBody: launcherTableFullHTML, hint: lRows.length > 6 ? `${viewAll} (${lRows.length})` : '', expandOnlyIfClipped: lRows.length <= 6 },
      releaseEra: { id: 'releaseEra', title: `📀 ${de ? 'Release-Ära & Dekaden' : 'Release Era & Decades'}`, body: eraHTML, fullBody: eraHTML, expandOnlyIfClipped: true },
      trophyDrop: { id: 'trophyDrop', title: `🏆 ${de ? '100%-Trophäen & Abbruch-Analyse' : '100% Trophy & Drop Analysis'}`, body: trophyBody, fullBody: trophyBody, expandOnlyIfClipped: true },
      priceRatingMatrix: { id: 'priceRatingMatrix', title: `💎 ${de ? 'Preis vs. Bewertung (Matrix)' : 'Price vs. Rating (Matrix)'}`, body: matrixBody, fullBody: matrixBody, noCardModal: true, hint: '' },
      bestValue: { id: 'bestValue', title: `💎 Best Value (${cur}/h)`, body: renderRankPreview(bestValue), rankingKey: 'bestValue', hint: viewAll },
      moneyPit: { id: 'moneyPit', title: `💸 Money Pit (${cur}/h)`, body: renderRankPreview(moneyPit), rankingKey: 'moneyPit', hint: viewAll },
      mostPlayed: { id: 'mostPlayed', title: `⏱️ ${de ? 'Meistgespielt' : 'Most Played'}`, body: renderRankPreview(mostPlayed), rankingKey: 'mostPlayed', hint: viewAll },
      mostExpensive: { id: 'mostExpensive', title: `🏷️ ${de ? 'Teuerste Spiele' : 'Most Expensive'}`, body: renderRankPreview(mostExpensive), rankingKey: 'mostExpensive', hint: viewAll },
      averagesMedians: { id: 'averagesMedians', title: `📐 ${de ? 'Durchschnitt & Median' : 'Averages & Medians'}`, body: avgMedBody, fullBody: avgMedBody, expandOnlyIfClipped: true },
      ratingDist: { id: 'ratingDist', title: `⭐ ${de ? 'Bewertungsverteilung (1–10)' : 'Rating Distribution (1–10)'}`, body: ratingBarsHTML, fullBody: ratingBarsHTML, expandOnlyIfClipped: true },
      completionRate: { id: 'completionRate', title: `📈 ${de ? 'Abschluss- & Backlog-Quote' : 'Completion & Backlog Rate'}`, body: completionHTML, fullBody: completionHTML, expandOnlyIfClipped: true },
      paidVsFree: { id: 'paidVsFree', title: `💳 ${de ? 'Bezahlt vs. Kostenlos' : 'Paid vs. Free'}`, body: paidFreeBody, fullBody: paidFreeBody, expandOnlyIfClipped: true },
      activityByYear: { id: 'activityByYear', title: `📅 ${de ? 'Aktivität pro Jahr (Last Played)' : 'Activity by Year (Last Played)'}`, body: actPreviewHTML, fullBody: actFullHTML, hint: actYearsAll.length > 6 ? `${viewAll} (${actYearsAll.length})` : '', expandOnlyIfClipped: actYearsAll.length <= 6 },
      playtimeByGenre: { id: 'playtimeByGenre', title: `🧩 ${de ? 'Spielzeit nach Haupt-Genre' : 'Playtime by Primary Genre'}`, body: genrePieHTML, fullBody: `${genrePieHTML}<hr style="border:0;border-top:1px solid var(--border);margin:6px 0;" />${buildFullBarList(genreHoursMap, (v) => v.toFixed(1) + ' h')}`, hint: Object.keys(genreHoursMap).length ? moreHint : '' },
      spendingByLauncher: { id: 'spendingByLauncher', title: `🖥️ ${de ? 'Ausgaben nach Launcher' : 'Spending by Launcher'}`, body: launcherPieHTML, fullBody: `${launcherPieHTML}<hr style="border:0;border-top:1px solid var(--border);margin:6px 0;" />${buildFullBarList(platformSpendMap, (v) => v.toFixed(2) + ' ' + cur)}`, hint: Object.keys(platformSpendMap).length ? moreHint : '' },
      insightsOutliers: { id: 'insightsOutliers', title: `🔎 ${de ? 'Insights & Ausreißer' : 'Insights & Outliers'}`, body: insightsBody, fullBody: insightsBody, expandOnlyIfClipped: true },
    };

    statsDetailsCache = {};
    const ordered = getOrderedStatCards(cardDefs);
    const dragTitle = esc(de ? 'Ziehen zum Anordnen' : 'Drag to reorder');

    const gridEl = document.getElementById('statsGrid');
    gridEl.innerHTML = ordered.map((c) => {
      if (c.fullBody) statsDetailsCache[c.id] = { title: c.title, html: c.fullBody };
      const alwaysExpand = Boolean(!c.noCardModal && !c.expandOnlyIfClipped);
      const clickAttr = c.isGoty
        ? 'id="statGotyCard"'
        : (c.rankingKey ? `data-open-ranking="${esc(c.rankingKey)}"` : (alwaysExpand ? `data-open-stat-detail="${esc(c.id)}"` : ''));
      const isClickable = Boolean(c.isGoty || c.rankingKey || alwaysExpand);
      return `
        <div class="stat-card ${isClickable ? 'clickable' : ''}" data-stat-card-id="${esc(c.id)}" ${c.expandOnlyIfClipped ? 'data-expand-only-if-clipped="1"' : ''} ${clickAttr}>
          <div class="stat-card-head">
            <div class="stat-card-head-left">
              <span class="stat-drag-handle" title="${dragTitle}">⋮⋮</span>
              <h3 title="${esc(c.title)}">${c.title}</h3>
            </div>
            ${c.hint ? `<span class="more-hint">${c.hint}</span>` : ''}
          </div>
          <div class="stat-card-body">${c.body}</div>
        </div>`;
    }).join('');

    // Mark cards whose content actually overflows with subtle fade & enable click-to-expand only when needed
    requestAnimationFrame(() => {
      gridEl.querySelectorAll('.stat-card').forEach((cardEl) => {
        const bodyEl = cardEl.querySelector('.stat-card-body');
        if (!bodyEl) return;
        if (bodyEl.scrollHeight > bodyEl.clientHeight + 2) {
          bodyEl.classList.add('is-clipped');
          const cid = cardEl.getAttribute('data-stat-card-id');
          if (cid && statsDetailsCache[cid] && !cardEl.hasAttribute('data-open-ranking') && !cardEl.hasAttribute('data-open-stat-detail') && cardEl.id !== 'statGotyCard') {
            cardEl.setAttribute('data-open-stat-detail', cid);
            cardEl.classList.add('clickable');
            const headEl = cardEl.querySelector('.stat-card-head');
            if (headEl && !headEl.querySelector('.more-hint')) {
              const sp = document.createElement('span');
              sp.className = 'more-hint';
              sp.textContent = moreHint;
              headEl.appendChild(sp);
            }
          }
        }
      });
    });
  }
  GT.renderStats = renderStats;

  async function saveStatsOrder(newOrder) {
    if (!GT.state.desktopSettings) GT.state.desktopSettings = {};
    GT.state.desktopSettings.statsCardOrder = newOrder;
    try {
      if (!GT.demoMode) await window.pywebview?.api?.save_desktop_settings?.({ statsCardOrder: newOrder });
    } catch (_) {}
  }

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
  document.getElementById('btnStatsResetOrder')?.addEventListener('click', async () => {
    await saveStatsOrder([]);
    renderStats();
    GT.showToast(GT.isDe() ? 'Stats-Layout auf Standard zurückgesetzt' : 'Stats card layout reset to default');
  });

  function openRankingByKey(key) {
    const data = statsRankingsCache[key];
    if (!data) return false;
    document.getElementById('rankingModalTitle').textContent = `${data.title} (${data.items.length})`;
    document.getElementById('rankingModalList').innerHTML = data.items.map((it, i) => `
      <div class="rank-row clickable-row" data-jump-game="${GT.esc(it.id)}">
        <span class="rank-num">#${i + 1}</span>
        <span class="rank-title">${GT.esc(it.title)}</span>
        <span class="rank-sub">${GT.esc(it.sub || '')}</span>
        <span class="rank-metric">${GT.esc(it.metric)}</span>
      </div>`).join('') || `<div class="muted small-text">—</div>`;
    GT.openModal('rankingModal');
    return true;
  }

  const statsGridEl = document.getElementById('statsGrid');
  let dragStatCardId = null;

  const disarmStatDrag = () => {
    statsGridEl.querySelectorAll('.stat-card[draggable="true"]').forEach((c) => c.removeAttribute('draggable'));
  };
  statsGridEl.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('.stat-drag-handle');
    const card = handle?.closest('.stat-card[data-stat-card-id]');
    if (card) card.setAttribute('draggable', 'true');
  });
  document.addEventListener('pointerup', disarmStatDrag);

  statsGridEl.addEventListener('dragstart', (e) => {
    const card = e.target.closest('.stat-card[draggable="true"][data-stat-card-id]');
    if (!card) { e.preventDefault(); return; }
    dragStatCardId = card.getAttribute('data-stat-card-id');
    card.classList.add('dragging');
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', dragStatCardId);
    }
  });
  statsGridEl.addEventListener('dragover', (e) => {
    if (!dragStatCardId) return;
    const card = e.target.closest('.stat-card[data-stat-card-id]');
    if (!card) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    statsGridEl.querySelectorAll('.stat-card.drag-over-card').forEach((c) => { if (c !== card) c.classList.remove('drag-over-card'); });
    if (card.getAttribute('data-stat-card-id') !== dragStatCardId) card.classList.add('drag-over-card');
  });
  statsGridEl.addEventListener('dragleave', (e) => {
    const card = e.target.closest('.stat-card[data-stat-card-id]');
    if (card && !card.contains(e.relatedTarget)) card.classList.remove('drag-over-card');
  });
  statsGridEl.addEventListener('dragend', () => {
    dragStatCardId = null;
    disarmStatDrag();
    statsGridEl.querySelectorAll('.stat-card.dragging, .stat-card.drag-over-card').forEach((c) => c.classList.remove('dragging', 'drag-over-card'));
  });
  statsGridEl.addEventListener('drop', async (e) => {
    if (!dragStatCardId) return;
    const targetCard = e.target.closest('.stat-card[data-stat-card-id]');
    const srcId = dragStatCardId;
    dragStatCardId = null;
    disarmStatDrag();
    statsGridEl.querySelectorAll('.stat-card.dragging, .stat-card.drag-over-card').forEach((c) => c.classList.remove('dragging', 'drag-over-card'));
    if (!targetCard) return;
    e.preventDefault();
    const dstId = targetCard.getAttribute('data-stat-card-id');
    if (!dstId || srcId === dstId) return;
    const curIds = [...statsGridEl.querySelectorAll('.stat-card[data-stat-card-id]')].map((el) => el.getAttribute('data-stat-card-id'));
    const fromIdx = curIds.indexOf(srcId);
    const toIdx = curIds.indexOf(dstId);
    if (fromIdx < 0 || toIdx < 0) return;
    curIds.splice(fromIdx, 1);
    curIds.splice(toIdx, 0, srcId);
    await saveStatsOrder(curIds);
    renderStats();
  });

  statsGridEl.addEventListener('click', (e) => {
    if (e.target.closest('.stat-drag-handle')) return;
    const rEl = e.target.closest('[data-open-ranking]');
    if (rEl) {
      openRankingByKey(rEl.getAttribute('data-open-ranking'));
      return;
    }
    if (e.target.closest('#statGotyCard')) { GT.switchView('goty'); return; }
    const dCard = e.target.closest('[data-open-stat-detail]');
    if (dCard) {
      const cid = dCard.getAttribute('data-open-stat-detail');
      const info = statsDetailsCache[cid];
      if (!info) return;
      document.getElementById('statDetailModalTitle').textContent = info.title;
      document.getElementById('statDetailModalBody').innerHTML = info.html;
      GT.openModal('statDetailModal');
    }
  });

  document.getElementById('statDetailModalBody')?.addEventListener('click', (e) => {
    const rEl = e.target.closest('[data-open-ranking]');
    if (!rEl) return;
    const key = rEl.getAttribute('data-open-ranking');
    GT.closeModal('statDetailModal');
    openRankingByKey(key);
  });

  const recheckStatsOverflow = () => {
    if (GT.activeView !== 'stats') return;
    const de = GT.isDe();
    const moreHint = de ? 'Details →' : 'Expand →';
    statsGridEl.querySelectorAll('.stat-card').forEach((cardEl) => {
      const bodyEl = cardEl.querySelector('.stat-card-body');
      if (!bodyEl) return;
      const clipped = bodyEl.scrollHeight > bodyEl.clientHeight + 2;
      bodyEl.classList.toggle('is-clipped', clipped);
      const cid = cardEl.getAttribute('data-stat-card-id');
      const onlyIfClipped = cardEl.getAttribute('data-expand-only-if-clipped') === '1';
      if (clipped) {
        if (cid && statsDetailsCache[cid] && !cardEl.hasAttribute('data-open-ranking') && !cardEl.hasAttribute('data-open-stat-detail') && cardEl.id !== 'statGotyCard') {
          cardEl.setAttribute('data-open-stat-detail', cid);
          cardEl.classList.add('clickable');
          const headEl = cardEl.querySelector('.stat-card-head');
          if (headEl && !headEl.querySelector('.more-hint')) {
            const sp = document.createElement('span');
            sp.className = 'more-hint';
            sp.textContent = moreHint;
            headEl.appendChild(sp);
          }
        }
      } else if (onlyIfClipped && !cardEl.hasAttribute('data-open-ranking') && cardEl.id !== 'statGotyCard') {
        cardEl.removeAttribute('data-open-stat-detail');
        cardEl.classList.remove('clickable');
        cardEl.querySelector('.stat-card-head .more-hint')?.remove();
      }
    });
  };
  window.addEventListener('resize', GT.debounce ? GT.debounce(recheckStatsOverflow, 180) : recheckStatsOverflow);
})();
