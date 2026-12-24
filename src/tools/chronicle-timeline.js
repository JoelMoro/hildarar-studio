// Tool 8 (Pre-Release v0.15 — Wave 1 Chronicle & Eras Overhaul):
// Unified Chronicle of Tales, Eras & 9 Canon Table Sessions
// Zero-Reset Dual-Scale Linear Ribbon · Pol's Restored Session Tapestry (SVG Person & Place Threads)
// Interactive 12-Month God-Season Calendar Wheel · Bidirectional ATG <-> ATF & Colloquial Date
// Cross-Folio Atlas Jump · Local Campaign Session Logger (localStorage + JSON Export/Import)

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const LOCAL_SESSIONS_KEY = 'hildarar_studio_local_sessions_v1';
const CAMPAIGN_DATE_KEY = 'hildarar_studio_campaign_date_v1';

const BODY_META = {
  Dreams: { title: 'The Body of Dreams', color: '#8f6fd4', bg: 'rgba(143, 111, 212, 0.14)', sigil: '☽' },
  Gods: { title: 'The Body of the Gods', color: '#5c9cd6', bg: 'rgba(92, 156, 214, 0.14)', sigil: '✦' },
  Dead: { title: 'The Body of the Dead', color: '#c95645', bg: 'rgba(201, 86, 69, 0.14)', sigil: '❖' },
  Normal: { title: 'The Body of the Normal', color: '#c8aa6e', bg: 'rgba(200, 170, 110, 0.14)', sigil: '◈' },
};

function numberToWords(n) {
  const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
    'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  n = Math.abs(Math.trunc(n));
  if (n === 0) return 'zero';
  if (n < 20) return ones[n];
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? '-' + ones[n % 10] : '');
  const h = Math.floor(n / 100);
  const rem = n % 100;
  return `${ones[h]} hundred${rem ? ' and ' + numberToWords(rem) : ''}`;
}

function formatColloquialAtg(year) {
  const y = Math.trunc(Number(year) || 0);
  if (y < 0) return `${Math.abs(y)} BTG (Before The Gift)`;
  if (y === 0) return 'Year Zero — The Granting of The Gift';
  const lastThree = y % 1000;
  const lastTwo = y % 100;
  if (y >= 1000 && lastThree > 0) {
    const longForm = `“the ${numberToWords(lastThree)}”`;
    const shortForm = lastTwo > 0 && lastThree >= 100 ? ` or “the ${numberToWords(lastTwo)}”` : '';
    return `${longForm}${shortForm}`;
  }
  return `“year ${numberToWords(y)}”`;
}

function classifyEra(year) {
  if (year < 0) return 'Before The Gift (BTG)';
  if (year < 500) return 'Dawn of the Gift';
  if (year < 2400) return 'Pristine Empire';
  if (year <= 2550) return 'The Fall of the Pristine Kingdom';
  if (year < 3320) return 'Colonial Expansion';
  if (year <= 3440) return 'High Campaign Era';
  return 'Late Era';
}

export function mountChronicleTimeline(root, host) {
  const data = host.data.chronicleTimeline || {
    presentYear: 3468,
    calendar: [],
    months12: [],
    personThreads: [],
    placeThreads: [],
    sessions: [],
    undatedTales: [],
    undatedDetails: [],
    events: [],
  };

  const state = {
    view: 'ribbon', // 'ribbon' | 'tapestry' | 'calendar'
    scaleMode: 'full', // 'full' (0-3900) | 'campaign' (3320-3570)
    typeFilter: 'All',
    bodyFilter: 'All',
    bookFilter: 'All',
    seasonFilter: 'All',
    query: '',
    includeLocal: true,
    zoom: 1.5,
    selectedId: null,
    selectedUndated: null,
    activeThread: null, // { kind: 'person' | 'place', id: string }
    showAddSession: false,
    atgYear: data.presentYear || 3468,
    selectedMonthIdx: 7, // 1..12 (The Branded, Summer/Itrax)
    localSessions: host.loadState(LOCAL_SESSIONS_KEY, []),
    campaignDate: host.loadState(CAMPAIGN_DATE_KEY, {
      year: 3422,
      monthIdx: 6, // The Vigil
      day: 14,
      note: 'First sailing of the Roaming Tavern',
    }),
  };

  let resizeObserver = null;

  function saveLocalSessions() {
    host.saveState(LOCAL_SESSIONS_KEY, state.localSessions);
  }

  function saveCampaignDate() {
    host.saveState(CAMPAIGN_DATE_KEY, state.campaignDate);
  }

  function getAllEvents() {
    const base = data.events || [];
    if (!state.includeLocal || !state.localSessions.length) return base;
    const localEvs = state.localSessions.map((ls) => ({
      id: ls.id,
      year: Number(ls.year) || 3422,
      era: classifyEra(Number(ls.year) || 3422),
      type: 'Local',
      body: ls.body || 'Normal',
      book: 'Local Campaign Log',
      season: ls.season || '',
      place: ls.place || 'Unknown',
      title: ls.title,
      summary: `${ls.blurb || ''}${ls.souls?.length ? ` Walking Souls: ${ls.souls.join(', ')}.` : ''}`.trim(),
      isLocal: true,
    }));
    return [...base, ...localEvs].sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));
  }

  function getFilteredEvents() {
    const all = getAllEvents();
    const q = state.query.trim().toLowerCase();
    return all.filter((ev) => {
      if (state.typeFilter !== 'All' && ev.type !== state.typeFilter) return false;
      if (state.bodyFilter !== 'All' && ev.body !== state.bodyFilter) return false;
      if (state.bookFilter !== 'All' && (ev.book || '') !== state.bookFilter) return false;
      if (state.seasonFilter !== 'All' && (ev.season || '') !== state.seasonFilter) return false;
      if (q) {
        const hay = `${ev.year} ${ev.title} ${ev.place} ${ev.summary} ${ev.era} ${ev.book || ''} ${ev.season || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function getScaleBounds() {
    if (state.scaleMode === 'campaign') {
      return { minYear: 3315, maxYear: 3580, basePx: 4.8, tickStep: 25, pad: 64 };
    }
    return { minYear: 0, maxYear: 3900, basePx: 0.32, tickStep: 500, pad: 64 };
  }

  function yearToPx(y, zoomOverride) {
    const { minYear, basePx, pad } = getScaleBounds();
    const z = zoomOverride ?? state.zoom;
    return pad + (y - minYear) * basePx * z;
  }

  function computeTotalWidth(zoomOverride) {
    const { maxYear, pad } = getScaleBounds();
    return Math.max(920, Math.round(yearToPx(maxYear, zoomOverride) + pad));
  }

  function jumpToAtlas(target) {
    if (!target) return;
    host.navigate('atlas', target);
  }

  // =========================================================================
  // VIEW 1: ZERO-RESET LINEAR RIBBON + ARCHIVE + UNDATED TALES
  // =========================================================================
  function renderRibbonContents() {
    const hostEl = root.querySelector('#ct-ribbon-host');
    if (!hostEl) return;

    const filtered = getFilteredEvents();
    const { minYear, maxYear, tickStep, pad } = getScaleBounds();
    const totalW = computeTotalWidth();

    const visibleEvents = filtered.filter((ev) => ev.year >= minYear && ev.year <= maxYear);
    const hiddenOutside = filtered.length - visibleEvents.length;

    const sorted = visibleEvents
      .map((ev) => ({ ...ev, px: yearToPx(ev.year) }))
      .sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));

    const MIN_GAP = state.scaleMode === 'campaign' ? 20 : 16;
    for (let pass = 0; pass < 26; pass++) {
      for (let i = 1; i < sorted.length; i++) {
        const gap = sorted[i].px - sorted[i - 1].px;
        if (gap < MIN_GAP) {
          const ov = MIN_GAP - gap;
          sorted[i - 1].px -= ov * 0.5;
          sorted[i].px += ov * 0.5;
        }
      }
      if (sorted.length && sorted[0].px < pad) {
        const shift = pad - sorted[0].px;
        sorted.forEach((p) => { p.px += shift; });
      }
      const rightEdge = totalW - pad;
      if (sorted.length && sorted[sorted.length - 1].px > rightEdge) {
        const shift = sorted[sorted.length - 1].px - rightEdge;
        sorted.forEach((p) => { p.px -= shift; });
      }
    }

    let lastUp = true;
    let lastPx = -9999;
    sorted.forEach((p) => {
      if (Math.abs(p.px - lastPx) < MIN_GAP * 2.4) p.isUp = !lastUp;
      else p.isUp = true;
      lastUp = p.isUp;
      lastPx = p.px;
    });

    const eraBands = state.scaleMode === 'campaign'
      ? [
          { y: 3320, label: 'Prelude (3320s)' },
          { y: 3379, label: 'Chronicle of Sessions (3379–3422)' },
          { y: 3450, label: 'Late Era' },
          { y: 3468, label: 'Present (3468 ATG)' },
        ]
      : [
          { y: 0, label: 'Dawn of the Gift' },
          { y: 500, label: 'Pristine Empire' },
          { y: 2400, label: 'The Fall' },
          { y: 2950, label: 'Expansion' },
          { y: 3320, label: 'Campaign Era' },
          { y: 3468, label: 'Late Era' },
        ];

    const ticks = [];
    const firstTick = Math.ceil(minYear / tickStep) * tickStep;
    for (let y = firstTick; y <= maxYear; y += tickStep) ticks.push(y);

    const dotColor = (type) => {
      if (type === 'Session') return '#4d8a5e';
      if (type === 'Local') return '#4fd1e3';
      if (type === 'Tale') return '#d8b473';
      return '#5c89b5';
    };

    hostEl.innerHTML = `
      <div class="timeline-canvas" style="width:${totalW}px;">
        ${eraBands.map((eb) => `
          <div class="timeline-era-band" style="left:${yearToPx(eb.y)}px;">
            <span class="timeline-era-tag">${esc(eb.label)}</span>
          </div>
        `).join('')}

        <div class="timeline-axis" style="left:${pad}px; width:${totalW - pad * 2}px;"></div>

        ${ticks.map((y) => `
          <div class="timeline-tick" style="left:${yearToPx(y)}px;"></div>
          <div class="timeline-tick-lbl" style="left:${yearToPx(y)}px;">${y} ATG</div>
        `).join('')}

        ${sorted.map((ev) => `
          <div class="tl-pin ${ev.isUp ? 'up' : 'down'} ${state.selectedId === ev.id ? 'is-selected' : ''}"
               style="left:${ev.px.toFixed(1)}px;"
               data-tl-id="${esc(ev.id)}"
               title="${ev.year} ATG — ${esc(ev.title)} (${esc(ev.place)})">
            <div class="tl-dot" style="background:${dotColor(ev.type)};"></div>
            <div class="tl-stem"></div>
            <div class="tl-lbl">${esc(ev.title)}</div>
          </div>
        `).join('')}
      </div>
    `;

    const noteEl = root.querySelector('#ct-scale-note');
    if (noteEl) {
      noteEl.textContent = state.scaleMode === 'campaign'
        ? `Campaign Era Focus (3315–3580 ATG) · Showing ${visibleEvents.length} entries${hiddenOutside ? ` (${hiddenOutside} outside window — switch to Full History to view all)` : ''}`
        : `Full History (0–3900 ATG) · ${visibleEvents.length} matching pins plotted · Use ← / → keys to step chronologically`;
    }

    hostEl.querySelectorAll('[data-tl-id]').forEach((pin) => {
      pin.addEventListener('click', () => {
        selectEvent(pin.dataset.tlId, { scrollRibbon: false });
      });
    });
  }

  function scrollRibbonToYear(year, smooth = true) {
    const sc = root.querySelector('#tl-scroll');
    if (!sc) return;
    const { minYear, maxYear } = getScaleBounds();
    if (year < minYear || year > maxYear) {
      state.scaleMode = 'full';
      syncScaleButtons();
      renderRibbonContents();
    }
    const px = yearToPx(year);
    const targetLeft = Math.max(0, px - sc.clientWidth * 0.5);
    sc.scrollTo({ left: targetLeft, behavior: smooth ? 'smooth' : 'auto' });
  }

  function syncScaleButtons() {
    root.querySelectorAll('[data-scale-mode]').forEach((b) => {
      b.classList.toggle('primary', b.dataset.scaleMode === state.scaleMode);
    });
  }

  function selectEvent(id, { scrollRibbon = false } = {}) {
    state.selectedId = id;
    root.querySelectorAll('[data-tl-id]').forEach((el) => {
      el.classList.toggle('is-selected', el.dataset.tlId === id);
    });
    root.querySelectorAll('[data-row-id]').forEach((el) => {
      el.classList.toggle('is-highlighted', el.dataset.rowId === id);
    });
    renderInspector();
    if (scrollRibbon && id) {
      const ev = getAllEvents().find((x) => x.id === id);
      if (ev) scrollRibbonToYear(ev.year, true);
    }
  }

  function stepSelection(delta) {
    const filtered = getFilteredEvents();
    if (!filtered.length) return;
    const curIdx = filtered.findIndex((e) => e.id === state.selectedId);
    const nextIdx = curIdx < 0 ? (delta > 0 ? 0 : filtered.length - 1) : (curIdx + delta + filtered.length) % filtered.length;
    selectEvent(filtered[nextIdx].id, { scrollRibbon: true });
  }

  function renderInspector() {
    const box = root.querySelector('#ct-inspector');
    if (!box) return;
    const filtered = getFilteredEvents();
    const ev = filtered.find((x) => x.id === state.selectedId) || null;
    if (!ev) {
      box.innerHTML = '';
      return;
    }
    const atf = ev.year - 2500;
    const bm = BODY_META[ev.body] || BODY_META.Normal;
    const atlasTarget = ev.sessionNum
      ? { sessionNum: ev.sessionNum, placeId: ev.atlasId || null, realm: ev.atlasRealm || 'waking' }
      : ev.atlasId
        ? { placeId: ev.atlasId, realm: ev.atlasRealm || 'waking' }
        : null;

    box.innerHTML = `
      <div class="ct-inspector-card" style="border-left:3px solid ${bm.color};">
        <div class="row space-between" style="align-items:flex-start; gap:0.75rem;">
          <div class="stack" style="gap:0.28rem;">
            <div class="row" style="gap:0.4rem;">
              <strong style="font-family:var(--font-heading); font-size:1.25rem; color:var(--gold-bright);">${esc(ev.title)}</strong>
              <span class="badge warn">${ev.year} ATG</span>
              <span class="badge">${atf >= 0 ? `${atf} ATF` : `${Math.abs(atf)} BTF`}</span>
              <span class="badge ${ev.type === 'Session' ? 'ok' : ev.type === 'Local' ? 'teal' : ''}">${esc(ev.type)}</span>
              <span class="badge" style="border-color:${bm.color}; color:${bm.color};">${bm.sigil} ${esc(ev.body)}</span>
              ${ev.season ? `<span class="badge">Season: ${esc(ev.season)}</span>` : ''}
              ${ev.book ? `<span class="badge">${esc(ev.book)}</span>` : ''}
            </div>
            <div class="muted" style="font-size:0.86rem;">
              <strong>Place:</strong> ${esc(ev.place)} · <strong>Era:</strong> ${esc(ev.era)} · <em>${esc(formatColloquialAtg(ev.year))}</em>
            </div>
          </div>
          <div class="row" style="gap:0.35rem; flex-shrink:0;">
            <button class="sm" id="btn-prev-ev" title="Previous entry (←)">← Prev</button>
            <button class="sm" id="btn-next-ev" title="Next entry (→)">Next →</button>
            ${atlasTarget ? `<button class="sm primary" id="btn-ev-atlas">Locate on Atlas →</button>` : ''}
            ${ev.sessionNum ? `<button class="sm" id="btn-ev-tapestry">Open in Tapestry</button>` : ''}
            <button class="sm" id="btn-clear-tl-sel">Close</button>
          </div>
        </div>
        <p style="margin:0.55rem 0 0; font-size:0.98rem; line-height:1.52; color:var(--text-bone);">${esc(ev.summary)}</p>
        ${ev.dateNote ? `<div class="muted" style="margin-top:0.45rem; font-size:0.78rem; border-top:1px solid var(--slate-border); padding-top:0.4rem;">⚑ <em>Canon Ledger Note:</em> ${esc(ev.dateNote)}</div>` : ''}
      </div>
    `;

    box.querySelector('#btn-prev-ev')?.addEventListener('click', () => stepSelection(-1));
    box.querySelector('#btn-next-ev')?.addEventListener('click', () => stepSelection(1));
    box.querySelector('#btn-clear-tl-sel')?.addEventListener('click', () => selectEvent(null));
    box.querySelector('#btn-ev-atlas')?.addEventListener('click', () => jumpToAtlas(atlasTarget));
    box.querySelector('#btn-ev-tapestry')?.addEventListener('click', () => {
      state.view = 'tapestry';
      renderView();
    });
  }

  function renderArchiveTable() {
    const tbody = root.querySelector('#ct-table-body');
    const countBadge = root.querySelector('#ct-count-badge');
    if (!tbody) return;

    const all = getAllEvents();
    const filtered = getFilteredEvents();
    if (countBadge) countBadge.textContent = `${filtered.length} / ${all.length} entries`;

    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted" style="text-align:center; padding:1.4rem;">No chronicle entries match your current filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map((ev) => {
      const bm = BODY_META[ev.body] || BODY_META.Normal;
      const canAtlas = Boolean(ev.atlasId || ev.sessionNum);
      return `
        <tr class="${state.selectedId === ev.id ? 'is-highlighted' : ''}" data-row-id="${esc(ev.id)}" style="cursor:pointer;">
          <td class="mono" style="white-space:nowrap;"><strong>${ev.year} ATG</strong></td>
          <td><span class="badge ${ev.type === 'Session' ? 'ok' : ev.type === 'Tale' ? 'warn' : ''}">${esc(ev.type)}</span></td>
          <td><span class="badge" style="border-color:${bm.color}; color:${bm.color};">${bm.sigil} ${esc(ev.body)}</span></td>
          <td style="font-size:0.8rem; color:var(--text-muted);">${esc(ev.book || '—')}${ev.season ? `<br><span style="color:var(--gold);">${esc(ev.season)}</span>` : ''}</td>
          <td>
            <strong>${esc(ev.place)}</strong>
            ${canAtlas ? `<button class="sm ct-atlas-chip" data-row-atlas="${esc(ev.id)}" title="Open in World & Dream Atlas">↗ Atlas</button>` : ''}
          </td>
          <td><strong>${esc(ev.title)}</strong>${ev.dateNote ? ' <span title="' + esc(ev.dateNote) + '" style="color:var(--gold);">⚑</span>' : ''} — <span class="muted">${esc(ev.summary)}</span></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-row-id]').forEach((row) => {
      row.addEventListener('click', () => {
        selectEvent(row.dataset.rowId, { scrollRibbon: true });
      });
    });

    tbody.querySelectorAll('[data-row-atlas]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const ev = getAllEvents().find((x) => x.id === btn.dataset.rowAtlas);
        if (!ev) return;
        const target = ev.sessionNum
          ? { sessionNum: ev.sessionNum, placeId: ev.atlasId || null, realm: ev.atlasRealm || 'waking' }
          : { placeId: ev.atlasId, realm: ev.atlasRealm || 'waking' };
        jumpToAtlas(target);
      });
    });
  }

  function renderUndatedSection() {
    const hostEl = root.querySelector('#ct-undated-host');
    if (!hostEl) return;
    const details = data.undatedDetails?.length
      ? data.undatedDetails
      : (data.undatedTales || []).map((t) => ({ title: t, book: 'Canon', body: 'Dreams', place: 'Unknown', note: '' }));
    const sel = details.find((d) => d.title === state.selectedUndated) || null;

    hostEl.innerHTML = `
      <div class="row" style="gap:0.45rem;">
        ${details.map((d) => {
          const active = state.selectedUndated === d.title;
          const bm = BODY_META[d.body] || BODY_META.Normal;
          return `
            <button class="sm ${active ? 'primary' : ''}" data-undated="${esc(d.title)}"
                    style="font-family:var(--font-heading); font-style:italic; font-size:0.94rem; border-color:${active ? 'var(--teal-bright)' : bm.color};">
              ${bm.sigil} ${esc(d.title)}
            </button>
          `;
        }).join('')}
      </div>
      ${sel ? `
        <div class="inline-panel" style="margin-top:0.55rem; border-left:3px solid ${(BODY_META[sel.body] || BODY_META.Normal).color};">
          <div class="row space-between">
            <div class="row" style="gap:0.45rem;">
              <strong style="font-family:var(--font-heading); font-size:1.1rem; color:var(--gold-bright);">${esc(sel.title)}</strong>
              <span class="badge">${esc(sel.book)}</span>
              <span class="badge">${esc(sel.body)}</span>
              <span class="muted" style="font-size:0.84rem;">${esc(sel.place)}</span>
            </div>
            <div class="row">
              ${sel.atlasId ? `<button class="sm primary" id="btn-undated-atlas">Locate on Atlas →</button>` : ''}
              <button class="sm" id="btn-undated-close">Close</button>
            </div>
          </div>
          <p style="margin:0.4rem 0 0; font-size:0.93rem;">${esc(sel.note)}</p>
        </div>
      ` : `<div class="muted" style="font-size:0.8rem; margin-top:0.35rem;">Click any undated tale medallion to inspect its Source Book, Body, and Atlas link.</div>`}
    `;

    hostEl.querySelectorAll('[data-undated]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedUndated = state.selectedUndated === btn.dataset.undated ? null : btn.dataset.undated;
        renderUndatedSection();
      });
    });
    hostEl.querySelector('#btn-undated-close')?.addEventListener('click', () => {
      state.selectedUndated = null;
      renderUndatedSection();
    });
    hostEl.querySelector('#btn-undated-atlas')?.addEventListener('click', () => {
      if (sel?.atlasId) jumpToAtlas({ placeId: sel.atlasId, realm: sel.atlasRealm || 'waking' });
    });
  }

  function renderRibbonView(stage) {
    const books = [...new Set(getAllEvents().map((e) => e.book).filter(Boolean))].sort();
    stage.innerHTML = `
      <div class="stack">
        <!-- LINEAR VISUAL TIMELINE RIBBON -->
        <div class="card card-hakkak stack">
          <div class="card-header">
            <div>
              <h3>Linear Chronicle Ribbon</h3>
              <div class="muted" id="ct-scale-note">Scroll horizontally &amp; zoom without losing your year · Click any vertical pin to inspect.</div>
            </div>
            <div class="row" style="gap:0.4rem;">
              <button class="sm ${state.scaleMode === 'full' ? 'primary' : ''}" data-scale-mode="full">Full History (0–3900)</button>
              <button class="sm ${state.scaleMode === 'campaign' ? 'primary' : ''}" data-scale-mode="campaign">Campaign Focus (3320–3570)</button>
              <label class="row" style="font-size:0.78rem; margin-left:0.25rem;">Zoom
                <input type="range" id="ct-zoom" min="1" max="4" step="0.2" value="${state.zoom}" style="width:105px;" />
                <span class="mono" id="ct-zoom-val" style="width:42px;">${Math.round(state.zoom * 100)}%</span>
              </label>
            </div>
          </div>

          <!-- Era Quick-Jump & Legend Strip -->
          <div class="row space-between" style="gap:0.5rem;">
            <div class="row" style="gap:0.32rem;">
              <span class="eyebrow" style="margin-right:0.2rem;">Jump:</span>
              <button class="sm" data-jump-year="0">Dawn (0)</button>
              <button class="sm" data-jump-year="2443">The Fall (2443)</button>
              <button class="sm" data-jump-year="3000">Expansion (3000)</button>
              <button class="sm accent" data-jump-year="3406">Campaign 3400s</button>
              <button class="sm" data-jump-year="3468">Present (3468)</button>
              <button class="sm" data-jump-year="3821">Eastern Wall (3821)</button>
            </div>
            <div class="row" style="gap:0.35rem;">
              <span class="badge" style="border-color:#d8b473; color:#d8b473;">● Tale</span>
              <span class="badge" style="border-color:#4d8a5e; color:#95d3a4;">● Session</span>
              <span class="badge" style="border-color:#5c89b5; color:#9ec3e6;">● History</span>
              ${state.localSessions.length ? `<span class="badge" style="border-color:#4fd1e3; color:#4fd1e3;">● Local (${state.localSessions.length})</span>` : ''}
            </div>
          </div>

          <div class="timeline-scroll" id="tl-scroll">
            <div id="ct-ribbon-host"></div>
          </div>

          <div id="ct-inspector"></div>
        </div>

        <!-- SEARCHABLE ARCHIVE TABLE -->
        <div class="card card-rakmond stack">
          <div class="card-header">
            <div>
              <h3>Master Archive Index</h3>
              <div class="muted">Click any row to open its full dossier and pan the ribbon · Click <strong>↗ Atlas</strong> to fly there.</div>
            </div>
            <span class="badge" id="ct-count-badge"></span>
          </div>

          <div class="row" style="gap:0.45rem;">
            <input id="ct-search" placeholder="Search city, tale, soul, book (e.g. Palus, Gaspar, Alonso, Barrabás)..." value="${esc(state.query)}" style="flex:1; min-width:220px;" />
            <select id="ct-type">
              ${['All', 'Session', 'Tale', 'History', 'Local'].map((t) => `<option value="${t}" ${state.typeFilter === t ? 'selected' : ''}>Type: ${t}</option>`).join('')}
            </select>
            <select id="ct-body">
              ${['All', 'Normal', 'Dreams', 'Gods', 'Dead'].map((b) => `<option value="${b}" ${state.bodyFilter === b ? 'selected' : ''}>Body: ${b}</option>`).join('')}
            </select>
            <select id="ct-book">
              <option value="All" ${state.bookFilter === 'All' ? 'selected' : ''}>Book: All</option>
              ${books.map((bk) => `<option value="${esc(bk)}" ${state.bookFilter === bk ? 'selected' : ''}>${esc(bk)}</option>`).join('')}
            </select>
            <select id="ct-season">
              ${['All', 'Rakmond', 'Runsdar', 'Itrax', 'Hakkak'].map((s) => `<option value="${s}" ${state.seasonFilter === s ? 'selected' : ''}>Season: ${s}</option>`).join('')}
            </select>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>Year</th><th>Type</th><th>Body</th><th>Source / Season</th><th>Place</th><th>Event / Tale / Walking Souls</th></tr>
              </thead>
              <tbody id="ct-table-body"></tbody>
            </table>
          </div>
        </div>

        <!-- TALES OF UNCERTAIN AGE -->
        <div class="card card-drorn stack">
          <div class="card-header">
            <h3>Tales of Uncertain Age — ✦</h3>
            <span class="badge">${(data.undatedTales || []).length} Undated Tales</span>
          </div>
          <div id="ct-undated-host"></div>
        </div>
      </div>
    `;

    renderRibbonContents();
    renderInspector();
    renderArchiveTable();
    renderUndatedSection();

    // Scroll-preserving zoom (locks viewport center ATG year!)
    stage.querySelector('#ct-zoom')?.addEventListener('input', (e) => {
      const sc = stage.querySelector('#tl-scroll');
      const oldW = computeTotalWidth(state.zoom);
      const centerRatio = sc && oldW > 0 ? (sc.scrollLeft + sc.clientWidth * 0.5) / oldW : 0.7;

      state.zoom = parseFloat(e.target.value) || 1;
      const lbl = stage.querySelector('#ct-zoom-val');
      if (lbl) lbl.textContent = `${Math.round(state.zoom * 100)}%`;

      renderRibbonContents();
      if (sc) {
        const newW = computeTotalWidth(state.zoom);
        sc.scrollLeft = Math.max(0, centerRatio * newW - sc.clientWidth * 0.5);
      }
    });

    stage.querySelectorAll('[data-scale-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.scaleMode = btn.dataset.scaleMode;
        syncScaleButtons();
        renderRibbonContents();
        if (state.scaleMode === 'campaign') {
          scrollRibbonToYear(3415, false);
        } else if (state.selectedId) {
          const ev = getAllEvents().find((x) => x.id === state.selectedId);
          if (ev) scrollRibbonToYear(ev.year, false);
        }
      });
    });

    stage.querySelectorAll('[data-jump-year]').forEach((btn) => {
      btn.addEventListener('click', () => {
        scrollRibbonToYear(Number(btn.dataset.jumpYear), true);
      });
    });

    const onFilterChange = () => {
      renderRibbonContents();
      renderInspector();
      renderArchiveTable();
    };

    stage.querySelector('#ct-search')?.addEventListener('input', (e) => {
      state.query = e.target.value;
      onFilterChange();
    });
    stage.querySelector('#ct-type')?.addEventListener('change', (e) => {
      state.typeFilter = e.target.value;
      onFilterChange();
    });
    stage.querySelector('#ct-body')?.addEventListener('change', (e) => {
      state.bodyFilter = e.target.value;
      onFilterChange();
    });
    stage.querySelector('#ct-book')?.addEventListener('change', (e) => {
      state.bookFilter = e.target.value;
      onFilterChange();
    });
    stage.querySelector('#ct-season')?.addEventListener('change', (e) => {
      state.seasonFilter = e.target.value;
      onFilterChange();
    });

    // Start gently framed near the Campaign Era on first open of full scale
    setTimeout(() => {
      if (state.view === 'ribbon') scrollRibbonToYear(3408, false);
    }, 30);
  }

  // =========================================================================
  // VIEW 2: POL'S RESTORED SESSION TAPESTRY (SVG PERSON & PLACE THREADS)
  // =========================================================================
  function drawTapestryConnections() {
    const timeline = root.querySelector('#tap-timeline');
    const svg = root.querySelector('#tap-connections');
    if (!timeline || !svg) return;

    while (svg.firstChild) svg.removeChild(svg.firstChild);

    const tlRect = timeline.getBoundingClientRect();
    const w = tlRect.width;
    const h = timeline.scrollHeight;
    if (w < 40 || h < 40) return;

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);

    const ns = 'http://www.w3.org/2000/svg';
    const personColors = Object.fromEntries((data.personThreads || []).map((t) => [t.id, t.color]));
    const locColor = '#d4b36a';

    const active = state.activeThread;

    function addLocLabel(x, y, text, dimmed) {
      const label = document.createElementNS(ns, 'text');
      label.setAttribute('x', x);
      label.setAttribute('y', y);
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('dominant-baseline', 'middle');
      label.setAttribute('fill', locColor);
      label.setAttribute('font-family', 'Cinzel, serif');
      label.setAttribute('font-size', '9');
      label.setAttribute('letter-spacing', '1.4');
      label.setAttribute('opacity', dimmed ? '0.2' : '0.96');
      label.textContent = text;
      svg.appendChild(label);
      const bb = label.getBBox();
      const pad = 5;
      const bg = document.createElementNS(ns, 'rect');
      bg.setAttribute('x', bb.x - pad);
      bg.setAttribute('y', bb.y - pad / 2);
      bg.setAttribute('width', bb.width + pad * 2);
      bg.setAttribute('height', bb.height + pad);
      bg.setAttribute('fill', '#111b27');
      bg.setAttribute('stroke', locColor);
      bg.setAttribute('stroke-width', '0.85');
      bg.setAttribute('opacity', dimmed ? '0.2' : '0.96');
      svg.insertBefore(bg, label);
    }

    // LEFT: Recurring Character Threads
    const charAnchors = {};
    timeline.querySelectorAll('.tap-soul[data-thread]').forEach((el) => {
      const tid = el.dataset.thread;
      if (!charAnchors[tid]) charAnchors[tid] = [];
      const dot = el.querySelector('.tap-thread-anchor');
      if (dot) charAnchors[tid].push(dot);
    });

    const charDepthMap = { alonso: 52, marcus: 30, amestris: 16 };
    for (const tid of Object.keys(charAnchors)) {
      const dots = charAnchors[tid];
      const color = personColors[tid] || '#d15a5a';
      const depth = charDepthMap[tid] || 30;
      const isHighlighted = active && active.kind === 'person' && active.id === tid;
      const isDimmed = Boolean(active && !isHighlighted);

      for (let i = 0; i < dots.length - 1; i++) {
        const a = dots[i].getBoundingClientRect();
        const b = dots[i + 1].getBoundingClientRect();
        const x1 = a.left - tlRect.left + a.width / 2;
        const y1 = a.top - tlRect.top + a.height / 2;
        const x2 = b.left - tlRect.left + b.width / 2;
        const y2 = b.top - tlRect.top + b.height / 2;
        const cx = Math.max(8, Math.min(x1, x2) - depth);

        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`);
        path.setAttribute('stroke', color);
        path.setAttribute('stroke-width', isHighlighted ? '3.4' : '2.1');
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('opacity', isDimmed ? '0.16' : '0.94');
        svg.appendChild(path);
      }
    }

    // RIGHT: Recurring Golden Location Threads
    const locAnchors = {};
    timeline.querySelectorAll('.tap-loc-chip[data-shared]').forEach((chip) => {
      const key = chip.dataset.shared;
      if (!locAnchors[key]) locAnchors[key] = [];
      const dot = chip.querySelector('.tap-loc-anchor');
      if (dot) locAnchors[key].push(dot);
    });

    const locDepthMap = { 'green-mountains': 22, floris: 42, crucis: 66 };
    const locLabels = Object.fromEntries((data.placeThreads || []).map((p) => [p.id, p.shortLabel || p.label.toUpperCase()]));

    for (const key of Object.keys(locAnchors)) {
      const dots = locAnchors[key];
      if (dots.length < 2) continue;
      const baseDepth = locDepthMap[key] || 36;
      const isHighlighted = active && active.kind === 'place' && active.id === key;
      const isDimmed = Boolean(active && !isHighlighted);

      for (let i = 0; i < dots.length - 1; i++) {
        const a = dots[i].getBoundingClientRect();
        const b = dots[i + 1].getBoundingClientRect();
        const x1 = a.left - tlRect.left + a.width / 2;
        const y1 = a.top - tlRect.top + a.height / 2;
        const x2 = b.left - tlRect.left + b.width / 2;
        const y2 = b.top - tlRect.top + b.height / 2;

        const rightmost = Math.max(x1, x2);
        const available = w - rightmost;
        const swing = Math.min(baseDepth, Math.max(10, available * 0.72));
        const cx = rightmost + swing;

        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`);
        path.setAttribute('stroke', locColor);
        path.setAttribute('stroke-width', isHighlighted ? '3' : '1.8');
        path.setAttribute('stroke-dasharray', isHighlighted ? 'none' : '5 5');
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('opacity', isDimmed ? '0.16' : '0.9');
        svg.appendChild(path);

        [[x1, y1], [x2, y2]].forEach(([px, py]) => {
          const c = document.createElementNS(ns, 'circle');
          c.setAttribute('cx', px);
          c.setAttribute('cy', py);
          c.setAttribute('r', isHighlighted ? '4' : '3');
          c.setAttribute('fill', locColor);
          c.setAttribute('stroke', '#111b27');
          c.setAttribute('stroke-width', '1.2');
          c.setAttribute('opacity', isDimmed ? '0.2' : '0.96');
          svg.appendChild(c);
        });

        if (w > 600) {
          addLocLabel(cx, (y1 + y2) / 2, locLabels[key] || key.toUpperCase(), isDimmed);
        }
      }
    }
  }

  function sessionMatchesThread(sess) {
    if (!state.activeThread) return true;
    const { kind, id } = state.activeThread;
    if (kind === 'person') return (sess.souls || []).some((s) => s.thread === id);
    if (kind === 'place') return (sess.places || []).some((p) => p.shared === id);
    return true;
  }

  function renderTapestryView(stage) {
    const canonSessions = data.sessions || [];
    const personColors = Object.fromEntries((data.personThreads || []).map((t) => [t.id, t.color]));
    const combinedSessions = [
      ...canonSessions.map((s) => ({ ...s, isLocal: false })),
      ...(state.includeLocal ? state.localSessions.map((ls, idx) => ({
        num: `L${idx + 1}`,
        roman: `★`,
        year: Number(ls.year) || 3422,
        body: ls.body || 'Normal',
        bodyTitle: (BODY_META[ls.body] || BODY_META.Normal).title,
        title: ls.title,
        blurb: ls.blurb,
        places: [{ label: ls.place || 'Unknown' }],
        souls: (ls.souls || []).map((n) => ({ name: n })),
        isLocal: true,
        localId: ls.id,
      })) : []),
    ].sort((a, b) => a.year - b.year);

    stage.innerHTML = `
      <div class="stack">
        <!-- TAPESTRY HEADER & INTERACTIVE THREAD LEGEND -->
        <div class="card card-rakmond stack">
          <div class="card-header">
            <div>
              <div class="eyebrow">The Chronicle of Sessions · Restored from Pol Chacón's Tapestry</div>
              <h3 style="margin:0.15rem 0;">Nine tales, told across forty-three years, mapped by Body, place, and walking soul</h3>
            </div>
            <div class="row" style="gap:0.4rem;">
              <button class="sm ${state.showAddSession ? 'primary' : 'accent'}" id="btn-toggle-add-sess">
                ${state.showAddSession ? 'Close Logger' : '+ Log Campaign Session'}
              </button>
              ${state.localSessions.length ? `<button class="sm" id="btn-export-local-sess">Export Local (.json)</button>` : ''}
              <label class="btn sm" style="cursor:pointer;">Import .json <input type="file" id="inp-import-sess" accept=".json" style="display:none;" /></label>
            </div>
          </div>

          <div class="tap-legend-grid">
            <div class="inline-panel stack" style="gap:0.35rem;">
              <div class="eyebrow">The Four Bodies</div>
              <div class="row" style="gap:0.35rem;">
                ${Object.entries(BODY_META).map(([k, bm]) => `
                  <span class="badge" style="border-color:${bm.color}; color:${bm.color}; background:${bm.bg};">${bm.sigil} ${esc(bm.title)}</span>
                `).join('')}
              </div>
            </div>

            <div class="inline-panel stack" style="gap:0.35rem;">
              <div class="row space-between">
                <span class="eyebrow">Threads of Persons (Left Rail — Click to Isolate)</span>
                ${state.activeThread ? `<button class="sm" id="btn-clear-thread">Show All</button>` : ''}
              </div>
              <div class="row" style="gap:0.35rem;">
                ${(data.personThreads || []).map((t) => {
                  const isOn = state.activeThread?.kind === 'person' && state.activeThread?.id === t.id;
                  return `
                    <button class="sm ${isOn ? 'primary' : ''}" data-thread-person="${esc(t.id)}"
                            style="border-color:${t.color}; color:${isOn ? '#fff' : t.color};">
                      ● ${esc(t.label)} (${t.years.join(', ')})
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="inline-panel stack" style="gap:0.35rem;">
              <div class="eyebrow">Threads of Places (Right Rail — Click to Isolate)</div>
              <div class="row" style="gap:0.35rem;">
                ${(data.placeThreads || []).map((p) => {
                  const isOn = state.activeThread?.kind === 'place' && state.activeThread?.id === p.id;
                  return `
                    <button class="sm ${isOn ? 'primary' : ''}" data-thread-place="${esc(p.id)}"
                            style="border-color:${p.color}; color:${isOn ? '#fff' : p.color};">
                      ◈ ${esc(p.label)} (${p.years.join(', ')})
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          </div>

          ${state.showAddSession ? `
            <div class="inline-panel stack" style="border-color:var(--teal-bright); margin-top:0.3rem;">
              <div class="eyebrow" style="color:var(--teal-bright);">Log a Local Table Session (Stored Privately in Browser)</div>
              <div class="grid-3">
                <label class="stack" style="gap:0.2rem; font-size:0.8rem;">Year (ATG)
                  <input id="ls-year" type="number" value="${state.campaignDate.year || 3422}" />
                </label>
                <label class="stack" style="gap:0.2rem; font-size:0.8rem;">Body
                  <select id="ls-body">
                    <option value="Normal">Body of the Normal</option>
                    <option value="Dreams">Body of Dreams</option>
                    <option value="Gods">Body of the Gods</option>
                    <option value="Dead">Body of the Dead</option>
                  </select>
                </label>
                <label class="stack" style="gap:0.2rem; font-size:0.8rem;">Place(s)
                  <input id="ls-place" placeholder="e.g. Palus, Crucis" />
                </label>
              </div>
              <div class="grid-2">
                <label class="stack" style="gap:0.2rem; font-size:0.8rem;">Session Title
                  <input id="ls-title" placeholder="e.g. Session X — The Fog Over Sequor" />
                </label>
                <label class="stack" style="gap:0.2rem; font-size:0.8rem;">Walking Souls (comma-separated)
                  <input id="ls-souls" placeholder="e.g. Garrick of Palus, Sister Elena" />
                </label>
              </div>
              <label class="stack" style="gap:0.2rem; font-size:0.8rem;">Chronicle Blurb (literary 1–2 sentence record)
                <textarea id="ls-blurb" rows="2" placeholder="What befell the companions, and how it is whispered in the taverns..."></textarea>
              </label>
              <div class="row">
                <button class="primary sm" id="btn-save-local-sess">Save to Local Chronicle</button>
                <span class="muted" style="font-size:0.78rem;">Local sessions appear alongside canon in both the Tapestry and Linear Ribbon.</span>
              </div>
            </div>
          ` : ''}
        </div>

        <!-- VERTICAL TAPESTRY WITH SVG BEZIER THREADS -->
        <div class="tap-stage card">
          <div class="tap-timeline" id="tap-timeline">
            <svg class="tap-svg" id="tap-connections" aria-hidden="true"></svg>

            ${combinedSessions.map((sess) => {
              const bm = BODY_META[sess.body] || BODY_META.Normal;
              const matched = sessionMatchesThread(sess);
              return `
                <article class="tap-card ${matched ? '' : 'is-dimmed'} ${sess.isLocal ? 'is-local' : ''}" style="border-left:4px solid ${bm.color};">
                  <div class="tap-card-top">
                    <div class="row" style="gap:0.45rem;">
                      <span class="tap-roman" style="border-color:${bm.color}; color:${bm.color};">${esc(sess.roman)}</span>
                      <span class="tap-year">${sess.year} ATG</span>
                      <span class="badge" style="border-color:${bm.color}; color:${bm.color}; background:${bm.bg};">${bm.sigil} ${esc(sess.bodyTitle)}</span>
                      ${sess.isLocal ? `<span class="badge" style="border-color:var(--teal-bright); color:var(--teal-bright);">Local Campaign</span>` : ''}
                    </div>
                    <div class="tap-places">
                      ${(sess.places || []).map((pl) => {
                        const hasAtlas = Boolean(pl.atlasId || pl.atlasSession);
                        const isShared = Boolean(pl.shared);
                        return `
                          <button class="tap-loc-chip ${isShared ? 'is-shared' : ''}"
                                  ${isShared ? `data-shared="${esc(pl.shared)}"` : ''}
                                  ${hasAtlas ? `data-tap-atlas='${esc(JSON.stringify({ placeId: pl.atlasId || null, realm: pl.atlasRealm || 'waking', sessionNum: pl.atlasSession || null }))}'` : ''}
                                  title="${hasAtlas ? 'Click to locate on World & Dream Atlas' : 'Location'}">
                            <span>${esc(pl.label)}</span>
                            ${hasAtlas ? `<span style="opacity:0.7; font-size:0.72rem;">↗</span>` : ''}
                            ${isShared ? `<span class="tap-loc-anchor"></span>` : ''}
                          </button>
                        `;
                      }).join('')}
                      ${sess.isLocal ? `<button class="sm danger" data-del-local="${esc(sess.localId)}" title="Remove local session">✕</button>` : ''}
                    </div>
                  </div>

                  <p class="tap-blurb">${esc(sess.blurb)}</p>

                  <div class="tap-souls">
                    ${(sess.souls || []).map((soul) => {
                      const tColor = soul.thread ? (personColors[soul.thread] || '#d15a5a') : null;
                      return `
                        <span class="tap-soul ${soul.thread ? 'has-thread' : ''}"
                              ${soul.thread ? `data-thread="${esc(soul.thread)}" style="border-color:${tColor};"` : ''}>
                          ${soul.thread ? `<span class="tap-thread-anchor" style="background:${tColor};"></span>` : `<span class="tap-soul-dot"></span>`}
                          <span>${esc(soul.name)}</span>
                        </span>
                      `;
                    }).join('')}
                  </div>
                </article>
              `;
            }).join('')}
          </div>

          <div class="muted" style="font-size:0.8rem; font-style:italic; text-align:center; margin-top:0.8rem;">
            Each tale rests within its proper Body, marked by colour and sigil. Persons recurring across tales are linked on the left by a thread of their own. Places that bind tale to tale are linked on the right by golden threads. Three places return: the Green Mountains, Floris, and Crucis. The year 3405 holds two of them.
          </div>
        </div>
      </div>
    `;

    // Bind thread isolation controls
    stage.querySelectorAll('[data-thread-person]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.threadPerson;
        state.activeThread = (state.activeThread?.kind === 'person' && state.activeThread?.id === id) ? null : { kind: 'person', id };
        renderTapestryView(stage);
      });
    });
    stage.querySelectorAll('[data-thread-place]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.threadPlace;
        state.activeThread = (state.activeThread?.kind === 'place' && state.activeThread?.id === id) ? null : { kind: 'place', id };
        renderTapestryView(stage);
      });
    });
    stage.querySelectorAll('.tap-soul[data-thread]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.dataset.thread;
        state.activeThread = (state.activeThread?.kind === 'person' && state.activeThread?.id === id) ? null : { kind: 'person', id };
        renderTapestryView(stage);
      });
    });
    stage.querySelector('#btn-clear-thread')?.addEventListener('click', () => {
      state.activeThread = null;
      renderTapestryView(stage);
    });

    // Bind Atlas links on location chips
    stage.querySelectorAll('[data-tap-atlas]').forEach((b) => {
      b.addEventListener('click', () => {
        try { jumpToAtlas(JSON.parse(b.dataset.tapAtlas)); } catch (_) {}
      });
    });

    // Local Session Logger bindings
    stage.querySelector('#btn-toggle-add-sess')?.addEventListener('click', () => {
      state.showAddSession = !state.showAddSession;
      renderTapestryView(stage);
    });

    stage.querySelector('#btn-save-local-sess')?.addEventListener('click', () => {
      const title = stage.querySelector('#ls-title')?.value.trim();
      const blurb = stage.querySelector('#ls-blurb')?.value.trim();
      if (!title && !blurb) {
        host.toast('Enter at least a Session Title or Chronicle Blurb.', 'danger');
        return;
      }
      const entry = {
        id: `local_sess_${Date.now()}`,
        year: Number(stage.querySelector('#ls-year')?.value) || 3422,
        body: stage.querySelector('#ls-body')?.value || 'Normal',
        place: stage.querySelector('#ls-place')?.value.trim() || 'SouthWest',
        title: title || 'Untitled Session',
        blurb: blurb || title,
        souls: (stage.querySelector('#ls-souls')?.value || '').split(',').map((s) => s.trim()).filter(Boolean),
      };
      state.localSessions.push(entry);
      saveLocalSessions();
      state.showAddSession = false;
      host.toast(`Logged <strong>${esc(entry.title)}</strong> (${entry.year} ATG) to your local Chronicle.`, 'ok');
      renderTapestryView(stage);
    });

    stage.querySelectorAll('[data-del-local]').forEach((b) => {
      b.addEventListener('click', () => {
        state.localSessions = state.localSessions.filter((s) => s.id !== b.dataset.delLocal);
        saveLocalSessions();
        host.toast('Removed local session.');
        renderTapestryView(stage);
      });
    });

    stage.querySelector('#btn-export-local-sess')?.addEventListener('click', () => {
      host.exportJson('hildarar_local_sessions.json', state.localSessions);
      host.toast(`Exported ${state.localSessions.length} local sessions.`, 'ok');
    });

    stage.querySelector('#inp-import-sess')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        if (Array.isArray(parsed)) {
          state.localSessions = [...state.localSessions, ...parsed];
          saveLocalSessions();
          host.toast(`Imported ${parsed.length} local sessions.`, 'ok');
          renderTapestryView(stage);
        }
      } catch (err) {
        host.toast(`Import failed: ${esc(err.message)}`, 'danger');
      }
    });

    // Draw SVG curves after layout settles + watch resizes
    requestAnimationFrame(() => drawTapestryConnections());
    setTimeout(() => drawTapestryConnections(), 120);
    if (resizeObserver) resizeObserver.disconnect();
    const tl = stage.querySelector('#tap-timeline');
    if (tl && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => drawTapestryConnections());
      resizeObserver.observe(tl);
    }
  }

  // =========================================================================
  // VIEW 3: INTERACTIVE 12-MONTH GOD-SEASON WHEEL & BIDIRECTIONAL ERA DESK
  // =========================================================================
  function renderCalendarWheelSvg(months) {
    const cx = 200;
    const cy = 200;
    const rOuter = 176;
    const rMid = 148;
    const rInner = 76;

    function polar(r, angleDeg) {
      const rad = ((angleDeg - 90) * Math.PI) / 180;
      return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
    }

    function wedgePath(r0, r1, a0, a1) {
      const [x0, y0] = polar(r1, a0);
      const [x1, y1] = polar(r1, a1);
      const [x2, y2] = polar(r0, a1);
      const [x3, y3] = polar(r0, a0);
      const large = a1 - a0 > 180 ? 1 : 0;
      return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r1} ${r1} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} A ${r0} ${r0} 0 ${large} 0 ${x3.toFixed(1)} ${y3.toFixed(1)} Z`;
    }

    const seasonArcs = [
      { label: 'WINTER · RAKMOND', color: '#5c89b5', start: -15, end: 75 },
      { label: 'SPRING · RUNSDAR', color: '#4d8a5e', start: 75, end: 165 },
      { label: 'SUMMER · ITRAX', color: '#b53d2a', start: 165, end: 255 },
      { label: 'AUTUMN · HAKKAK', color: '#b89152', start: 255, end: 345 },
    ];

    const selMonth = months.find((m) => m.index === state.selectedMonthIdx) || months[0];

    return `
      <svg viewBox="0 0 400 400" class="cal-wheel-svg" role="img" aria-label="Hildarar 12-Month God-Season Wheel">
        <defs>
          <radialGradient id="calCoreGrad" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stop-color="#223549" />
            <stop offset="100%" stop-color="#111b27" />
          </radialGradient>
        </defs>

        <!-- Outer 4 God-Season Ring -->
        ${seasonArcs.map((sa, idx) => {
          const midA = (sa.start + sa.end) / 2;
          const [tx, ty] = polar(162, midA);
          const rot = midA > 90 && midA < 270 ? midA + 180 : midA;
          return `
            <path d="${wedgePath(rMid + 4, rOuter, sa.start, sa.end)}" fill="${sa.color}" fill-opacity="0.26" stroke="${sa.color}" stroke-width="1.2" />
            <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="#f0e6d2" font-family="Cinzel, serif" font-size="8.2" font-weight="700"
                  letter-spacing="1.1" text-anchor="middle" dominant-baseline="middle"
                  transform="rotate(${rot.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})">${sa.label}</text>
          `;
        }).join('')}

        <!-- 12 Clickable Month Wedges -->
        ${months.map((m, i) => {
          const a0 = i * 30 - 15;
          const a1 = a0 + 30;
          const midA = a0 + 15;
          const isSel = m.index === state.selectedMonthIdx;
          const [tx, ty] = polar(114, midA);
          const [bx, by] = polar(rMid + 1, midA);
          const rot = midA > 90 && midA < 270 ? midA + 180 : midA;
          return `
            <g class="cal-wedge ${isSel ? 'is-active' : ''}" data-month-idx="${m.index}">
              <path d="${wedgePath(rInner, rMid, a0, a1)}"
                    fill="${m.color}" fill-opacity="${isSel ? '0.62' : m.boundary ? '0.28' : '0.2'}"
                    stroke="${isSel ? '#f0e6d2' : 'rgba(200,170,110,0.45)'}"
                    stroke-width="${isSel ? '2' : '0.9'}" />
              ${m.boundary ? `<polygon points="${bx.toFixed(1)},${(by - 4.5).toFixed(1)} ${(bx + 4.5).toFixed(1)},${by.toFixed(1)} ${bx.toFixed(1)},${(by + 4.5).toFixed(1)} ${(bx - 4.5).toFixed(1)},${by.toFixed(1)}" fill="#e8d5a8" stroke="#111b27" stroke-width="1" />` : ''}
              <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="${isSel ? '#ffffff' : '#e4dccb'}"
                    font-family="Cormorant Garamond, serif" font-size="10.2" font-weight="${isSel ? '700' : '600'}"
                    text-anchor="middle" dominant-baseline="middle"
                    transform="rotate(${rot.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})">${esc(m.name.replace('The ', ''))}</text>
            </g>
          `;
        }).join('')}

        <!-- Center Medallion -->
        <circle cx="${cx}" cy="${cy}" r="${rInner - 4}" fill="url(#calCoreGrad)" stroke="#c8aa6e" stroke-width="1.5" />
        <circle cx="${cx}" cy="${cy}" r="${rInner - 10}" fill="none" stroke="rgba(200,170,110,0.32)" stroke-width="0.8" />
        <text x="${cx}" y="${cy - 18}" text-anchor="middle" fill="#c8aa6e" font-family="Cinzel, serif" font-size="8.5" letter-spacing="1.6">MONTH ${selMonth.index} / 12</text>
        <text x="${cx}" y="${cy + 3}" text-anchor="middle" fill="#f0e6d2" font-family="Cormorant Garamond, serif" font-size="17" font-weight="700">${esc(selMonth.name)}</text>
        <text x="${cx}" y="${cy + 21}" text-anchor="middle" fill="#9fb0c4" font-family="Cinzel, serif" font-size="8" letter-spacing="1">${esc(selMonth.god.toUpperCase())}</text>
        <text x="${cx}" y="${cy + 36}" text-anchor="middle" fill="${selMonth.boundary ? '#e8d5a8' : '#7f93aa'}" font-family="EB Garamond, serif" font-style="italic" font-size="10">
          ${selMonth.boundary ? '◆ Turning Month' : esc(selMonth.season)}
        </text>
      </svg>
    `;
  }

  function advanceCampaignDate(deltaDays) {
    const cd = state.campaignDate;
    let totalDays = ((cd.year * 12) + (cd.monthIdx - 1)) * 30 + (cd.day - 1) + deltaDays;
    if (totalDays < 0) totalDays = 0;
    const totalMonths = Math.floor(totalDays / 30);
    cd.day = (totalDays % 30) + 1;
    cd.monthIdx = (totalMonths % 12) + 1;
    cd.year = Math.floor(totalMonths / 12);
    state.selectedMonthIdx = cd.monthIdx;
    saveCampaignDate();
  }

  function renderCalendarView(stage) {
    const months = data.months12 || [];
    const selMonth = months.find((m) => m.index === state.selectedMonthIdx) || months[0];
    const godKeys = selMonth ? selMonth.god.split(' → ') : [];
    const matchingSeasons = (data.calendar || []).filter((s) => godKeys.includes(s.god));
    const seasonTales = getAllEvents().filter((ev) => ev.season && godKeys.includes(ev.season));

    const atg = state.atgYear;
    const atf = atg - 2500;
    const allEvs = getAllEvents();
    const beforeEv = [...allEvs].reverse().find((e) => e.year <= atg);
    const afterEv = allEvs.find((e) => e.year > atg);

    const cd = state.campaignDate;
    const cdMonth = months.find((m) => m.index === cd.monthIdx) || months[0];

    stage.innerHTML = `
      <div class="stack">
        <div class="grid-2" style="align-items:start;">
          <!-- LEFT: SVG 12-MONTH GOD-SEASON WHEEL -->
          <div class="card card-hakkak stack" style="align-items:center;">
            <div class="card-header" style="width:100%;">
              <div>
                <div class="eyebrow">Four God-Seasons · Twelve Months</div>
                <h3>Hildarar Seasonal Wheel</h3>
              </div>
              <span class="badge warn">◆ = Turning Month</span>
            </div>

            ${months.length ? renderCalendarWheelSvg(months) : ''}

            <div class="muted" style="font-size:0.82rem; text-align:center; line-height:1.45;">
              Click any wedge to inspect its ruling Elder God. The four diamond-marked turning months (<em>The Reborn, The Vigil, The Pilgrim, The Last</em>) bridge adjacent God-Seasons.
            </div>
          </div>

          <!-- RIGHT: SELECTED MONTH + ERA CONVERTER + CAMPAIGN TRACKER -->
          <div class="stack">
            <!-- SELECTED MONTH DETAIL -->
            ${selMonth ? `
              <div class="card card-rakmond stack">
                <div class="row space-between">
                  <div>
                    <div class="eyebrow">Selected Month (${selMonth.index} of 12)</div>
                    <h3 style="margin:0.15rem 0;">${esc(selMonth.name)} — ${esc(selMonth.season)}</h3>
                  </div>
                  <span class="badge" style="border-color:${selMonth.color}; color:${selMonth.color};">${esc(selMonth.god)}</span>
                </div>
                ${matchingSeasons.map((s) => `
                  <div class="inline-panel" style="border-left:3px solid ${s.color}; font-size:0.86rem;">
                    <strong>${esc(s.season)} (${esc(s.god)}):</strong> <em>“${esc(s.motto || '')}”</em>
                    <div class="muted" style="margin-top:0.2rem;">Months: ${s.months.map(esc).join(' → ')}</div>
                  </div>
                `).join('')}
                ${seasonTales.length ? `
                  <div class="stack" style="gap:0.35rem;">
                    <div class="eyebrow">Dated Tales Set in ${esc(selMonth.god)} (${seasonTales.length})</div>
                    <div class="row" style="gap:0.35rem;">
                      ${seasonTales.map((t) => `<button class="sm" data-cal-open-ev="${esc(t.id)}">${t.year} · ${esc(t.title)}</button>`).join('')}
                    </div>
                  </div>
                ` : ''}
              </div>
            ` : ''}

            <!-- BIDIRECTIONAL ATG <-> ATF CONVERTER -->
            <div class="card card-itrax stack">
              <div class="eyebrow">Bidirectional Era Converter &amp; Colloquial Date</div>
              <div class="grid-2">
                <label class="stack" style="gap:0.2rem; font-size:0.82rem;">After The Gift (ATG)
                  <input id="cal-atg" type="number" value="${atg}" />
                </label>
                <label class="stack" style="gap:0.2rem; font-size:0.82rem;">After The Fall (ATF = ATG − 2500)
                  <input id="cal-atf" type="number" value="${atf}" />
                </label>
              </div>
              <div class="inline-panel stack" style="gap:0.3rem;">
                <div style="font-size:0.95rem;"><strong>Colloquial Speech:</strong> <em style="color:var(--gold-bright);">${esc(formatColloquialAtg(atg))}</em></div>
                <div class="muted" style="font-size:0.84rem;"><strong>Historical Era:</strong> ${esc(classifyEra(atg))}</div>
                <div class="muted" style="font-size:0.8rem;">
                  ${beforeEv ? `Last Milestone: <strong>${beforeEv.year} ATG</strong> (${esc(beforeEv.title)})` : ''}
                  ${beforeEv && afterEv ? ' · ' : ''}
                  ${afterEv ? `Next: <strong>${afterEv.year} ATG</strong> (${esc(afterEv.title)})` : ''}
                </div>
              </div>
            </div>

            <!-- ACTIVE CAMPAIGN DATE TRACKER -->
            <div class="card card-runsdar stack">
              <div class="row space-between">
                <div>
                  <div class="eyebrow">Table Campaign Date Tracker (Auto-Saved)</div>
                  <h3 style="margin:0.15rem 0;">Day ${cd.day} of ${esc(cdMonth?.name || '')}, ${cd.year} ATG</h3>
                </div>
                <span class="badge ok">${esc(cdMonth?.god || '')}</span>
              </div>
              <div class="row" style="gap:0.35rem;">
                <button class="sm" data-cd-step="-1">−1 Day</button>
                <button class="sm primary" data-cd-step="1">+1 Day</button>
                <button class="sm" data-cd-step="7">+1 Week</button>
                <button class="sm" data-cd-step="30">+1 Month</button>
              </div>
              <div class="grid-2">
                <label class="stack" style="gap:0.2rem; font-size:0.78rem;">Set Year (ATG)
                  <input id="cd-year" type="number" value="${cd.year}" />
                </label>
                <label class="stack" style="gap:0.2rem; font-size:0.78rem;">Set Month
                  <select id="cd-month">
                    ${months.map((m) => `<option value="${m.index}" ${cd.monthIdx === m.index ? 'selected' : ''}>${m.index}. ${esc(m.name)} (${esc(m.god)})</option>`).join('')}
                  </select>
                </label>
              </div>
              <label class="stack" style="gap:0.2rem; font-size:0.78rem;">Table Date Note
                <input id="cd-note" value="${esc(cd.note || '')}" placeholder="e.g. Camped two days north of Palus..." />
              </label>
            </div>
          </div>
        </div>
      </div>
    `;

    stage.querySelectorAll('[data-month-idx]').forEach((g) => {
      g.addEventListener('click', () => {
        state.selectedMonthIdx = Number(g.dataset.monthIdx);
        renderCalendarView(stage);
      });
    });

    stage.querySelectorAll('[data-cal-open-ev]').forEach((b) => {
      b.addEventListener('click', () => {
        state.selectedId = b.dataset.calOpenEv;
        state.view = 'ribbon';
        renderView();
        selectEvent(state.selectedId, { scrollRibbon: true });
      });
    });

    stage.querySelector('#cal-atg')?.addEventListener('change', (e) => {
      state.atgYear = Number(e.target.value) || 0;
      syncHeaderConverter();
      renderCalendarView(stage);
    });
    stage.querySelector('#cal-atf')?.addEventListener('change', (e) => {
      state.atgYear = (Number(e.target.value) || 0) + 2500;
      syncHeaderConverter();
      renderCalendarView(stage);
    });

    stage.querySelectorAll('[data-cd-step]').forEach((b) => {
      b.addEventListener('click', () => {
        advanceCampaignDate(Number(b.dataset.cdStep));
        renderCalendarView(stage);
      });
    });
    stage.querySelector('#cd-year')?.addEventListener('change', (e) => {
      state.campaignDate.year = Number(e.target.value) || 3422;
      saveCampaignDate();
      renderCalendarView(stage);
    });
    stage.querySelector('#cd-month')?.addEventListener('change', (e) => {
      state.campaignDate.monthIdx = Number(e.target.value) || 1;
      state.selectedMonthIdx = state.campaignDate.monthIdx;
      saveCampaignDate();
      renderCalendarView(stage);
    });
    stage.querySelector('#cd-note')?.addEventListener('input', (e) => {
      state.campaignDate.note = e.target.value;
      saveCampaignDate();
    });
  }

  // =========================================================================
  // PERSISTENT FOLIO SHELL & NAVIGATION
  // =========================================================================
  function syncHeaderConverter() {
    const atgInput = root.querySelector('#hdr-atg');
    const atfBadge = root.querySelector('#hdr-atf');
    const colBadge = root.querySelector('#hdr-colloquial');
    const atf = state.atgYear - 2500;
    if (atgInput && document.activeElement !== atgInput) atgInput.value = String(state.atgYear);
    if (atfBadge) atfBadge.textContent = atf >= 0 ? `${atf} ATF` : `${Math.abs(atf)} BTF`;
    if (colBadge) colBadge.textContent = formatColloquialAtg(state.atgYear);
  }

  function renderView() {
    root.querySelectorAll('[data-ct-view]').forEach((b) => {
      b.classList.toggle('primary', b.dataset.ctView === state.view);
    });
    const stage = root.querySelector('#ct-stage');
    if (!stage) return;
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    if (state.view === 'tapestry') renderTapestryView(stage);
    else if (state.view === 'calendar') renderCalendarView(stage);
    else renderRibbonView(stage);
  }

  function renderShell() {
    const atf = state.atgYear - 2500;
    root.innerHTML = `
      <div class="stack">
        <div class="folio-header">
          <div>
            <div class="eyebrow">Folio II · Great Servant of Rakmond Archives</div>
            <h2>Chronicle of Tales, Eras &amp; Sessions</h2>
          </div>
          <div class="row" style="gap:0.45rem;">
            <label class="row" style="font-size:0.8rem;">ATG <input id="hdr-atg" type="number" value="${state.atgYear}" style="width:78px;" /></label>
            <span class="badge warn" id="hdr-atf">${atf >= 0 ? `${atf} ATF` : `${Math.abs(atf)} BTF`}</span>
            <span class="badge" id="hdr-colloquial" style="font-style:italic;">${esc(formatColloquialAtg(state.atgYear))}</span>
          </div>
        </div>

        <!-- SUB-VIEW TAB BAR -->
        <div class="row space-between ct-subnav">
          <div class="row" style="gap:0.4rem;">
            <button class="sm ${state.view === 'ribbon' ? 'primary' : ''}" data-ct-view="ribbon">I. Linear Ribbon &amp; Archive</button>
            <button class="sm ${state.view === 'tapestry' ? 'primary' : ''}" data-ct-view="tapestry">II. Session Tapestry (Threads)</button>
            <button class="sm ${state.view === 'calendar' ? 'primary' : ''}" data-ct-view="calendar">III. 12-Month Calendar &amp; Era Desk</button>
          </div>
          <span class="badge">Present: ${data.presentYear} ATG · ${(data.events || []).length} Dated + ${(data.undatedTales || []).length} Undated</span>
        </div>

        <div id="ct-stage"></div>
      </div>
    `;

    root.querySelector('#hdr-atg')?.addEventListener('change', (e) => {
      state.atgYear = Number(e.target.value) || 0;
      syncHeaderConverter();
      if (state.view === 'calendar') renderView();
    });

    root.querySelectorAll('[data-ct-view]').forEach((b) => {
      b.addEventListener('click', () => {
        state.view = b.dataset.ctView;
        renderView();
      });
    });

    renderView();
  }

  const onKeyDown = (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    if (state.view === 'ribbon') {
      if (e.key === 'ArrowRight') { e.preventDefault(); stepSelection(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); stepSelection(-1); }
      else if (e.key === 'Escape' && state.selectedId) { selectEvent(null); }
    } else if (state.view === 'tapestry' && e.key === 'Escape' && state.activeThread) {
      state.activeThread = null;
      renderView();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  renderShell();
  return () => {
    document.removeEventListener('keydown', onKeyDown);
    if (resizeObserver) resizeObserver.disconnect();
  };
}
