// Tool 8 (v0.10): Unified Chronicle of Tales (44 Dated + 11 Undated) & 9 Canon Table Sessions
// Interactive Zoomable Horizontal Linear Timeline Ribbon + Era Converter + Searchable Archive

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function mountChronicleTimeline(root, host) {
  const data = host.data.chronicleTimeline || { presentYear: 3468, calendar: [], undatedTales: [], events: [] };
  const state = {
    typeFilter: 'All',
    bodyFilter: 'All',
    query: '',
    atgYear: 3422,
    zoom: 1.4,
    selectedIdx: -1,
  };

  function renderTimelineRibbon(events) {
    const MIN_YEAR = 0;
    const MAX_YEAR = 3900;
    const PAD = 64;
    const BASE_PX = 0.28;
    const yearToPx = (y) => PAD + (y - MIN_YEAR) * BASE_PX * state.zoom;
    const totalW = Math.max(920, Math.round(yearToPx(MAX_YEAR) + PAD));

    const sorted = events.map((ev, i) => ({ ...ev, _idx: i, px: yearToPx(ev.year) }))
      .sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));

    // Spread crowded clusters cleanly (same physics as Pol's hildarar_timeline.html)
    const MIN_GAP = 16;
    for (let pass = 0; pass < 24; pass++) {
      for (let i = 1; i < sorted.length; i++) {
        const gap = sorted[i].px - sorted[i - 1].px;
        if (gap < MIN_GAP) {
          const ov = MIN_GAP - gap;
          sorted[i - 1].px -= ov * 0.5;
          sorted[i].px += ov * 0.5;
        }
      }
      if (sorted.length && sorted[0].px < PAD) {
        const shift = PAD - sorted[0].px;
        sorted.forEach((p) => { p.px += shift; });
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

    const eraBands = [
      { y: 0, label: 'Dawn of the Gift' },
      { y: 500, label: 'Pristine Empire' },
      { y: 2400, label: 'The Fall' },
      { y: 2950, label: 'Colonial Expansion' },
      { y: 3320, label: 'Campaign Era' },
      { y: 3468, label: 'Late Era' },
    ];

    const ticks = [];
    for (let y = 0; y <= MAX_YEAR; y += 500) ticks.push(y);

    const dotColor = (type) => (type === 'Session' ? '#4d8a5e' : type === 'Tale' ? '#d8b473' : '#5c89b5');

    return `
      <div class="timeline-scroll" id="tl-scroll">
        <div class="timeline-canvas" style="width:${totalW}px;">
          ${eraBands.map((eb) => `
            <div class="timeline-era-band" style="left:${yearToPx(eb.y)}px;">
              <span class="timeline-era-tag">${esc(eb.label)}</span>
            </div>
          `).join('')}

          <div class="timeline-axis" style="left:${PAD}px; width:${totalW - PAD * 2}px;"></div>

          ${ticks.map((y) => `
            <div class="timeline-tick" style="left:${yearToPx(y)}px;"></div>
            <div class="timeline-tick-lbl" style="left:${yearToPx(y)}px;">${y} ATG</div>
          `).join('')}

          ${sorted.map((ev) => `
            <div class="tl-pin ${ev.isUp ? 'up' : 'down'} ${state.selectedIdx === ev._idx ? 'is-selected' : ''}"
                 style="left:${ev.px.toFixed(1)}px;"
                 data-tl-idx="${ev._idx}"
                 title="${ev.year} ATG — ${esc(ev.title)} (${esc(ev.place)})">
              <div class="tl-dot" style="background:${dotColor(ev.type)};"></div>
              <div class="tl-stem"></div>
              <div class="tl-lbl">${esc(ev.title)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function render() {
    const filtered = data.events.filter((ev) => {
      if (state.typeFilter !== 'All' && ev.type !== state.typeFilter) return false;
      if (state.bodyFilter !== 'All' && ev.body !== state.bodyFilter) return false;
      if (state.query) {
        const q = state.query.toLowerCase();
        const hay = `${ev.year} ${ev.title} ${ev.place} ${ev.summary} ${ev.era}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const atf = state.atgYear - 2500;
    const selectedEv = state.selectedIdx >= 0 ? filtered[state.selectedIdx] : null;

    root.innerHTML = `
      <div class="stack">
        <div class="folio-header">
          <div>
            <div class="eyebrow">Folio II · Great Servant of Rakmond Archives</div>
            <h2>Chronicle of Tales, Eras &amp; Sessions</h2>
          </div>
          <div class="row">
            <label class="row" style="font-size:0.82rem;">Year (ATG) <input id="ct-atg" type="number" value="${state.atgYear}" style="width:82px;" /></label>
            <span class="badge warn">${atf >= 0 ? `${atf} ATF` : `${Math.abs(atf)} BTF`}</span>
            <span class="badge">Present: ${data.presentYear} ATG</span>
          </div>
        </div>

        <!-- LINEAR VISUAL TIMELINE RIBBON -->
        <div class="card card-hakkak stack">
          <div class="card-header">
            <div>
              <h3>Linear Chronicle (0 – 3821 ATG)</h3>
              <div class="muted">Scroll horizontally &amp; zoom to inspect dense clusters · Click any vertical pin to open its record.</div>
            </div>
            <div class="row">
              <span class="badge" style="border-color:#d8b473; color:#d8b473;">● Tale</span>
              <span class="badge" style="border-color:#4d8a5e; color:#95d3a4;">● Session</span>
              <span class="badge" style="border-color:#5c89b5; color:#9ec3e6;">● History</span>
              <label class="row" style="font-size:0.78rem; margin-left:0.3rem;">Zoom
                <input type="range" id="ct-zoom" min="1" max="4" step="0.2" value="${state.zoom}" style="width:110px;" />
                <span class="mono" style="width:42px;">${Math.round(state.zoom * 100)}%</span>
              </label>
              <button class="sm accent" id="btn-jump-campaign">Jump 3400s</button>
            </div>
          </div>

          ${renderTimelineRibbon(filtered)}

          ${selectedEv ? `
            <div class="alert warn">
              <div class="row space-between">
                <div>
                  <strong style="font-family:var(--font-heading); font-size:1.15rem;">${esc(selectedEv.title)}</strong>
                  <span class="badge" style="margin-left:0.4rem;">${selectedEv.year} ATG</span>
                  <span class="badge">${esc(selectedEv.type)}</span>
                  <span class="badge">${esc(selectedEv.body)}</span>
                  <span class="muted" style="margin-left:0.35rem;">${esc(selectedEv.place)}</span>
                </div>
                <button class="sm" id="btn-clear-tl-sel">Close</button>
              </div>
              <div style="margin-top:0.35rem;">${esc(selectedEv.summary)}</div>
            </div>
          ` : ''}
        </div>

        <!-- CALENDAR SEASONS -->
        <div class="card stack" style="gap:0.65rem;">
          <div class="eyebrow">Four God-Seasons &amp; Twelve Months</div>
          <div class="grid-2">
            ${data.calendar.map((s) => `
              <div class="inline-panel" style="border-left:3px solid ${s.color}; font-size:0.84rem; padding:0.55rem 0.75rem;">
                <strong>${esc(s.season)} (${esc(s.god)}):</strong> <span class="muted">${s.months.map(esc).join(' → ')}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- SEARCHABLE ARCHIVE TABLE -->
        <div class="card card-rakmond stack">
          <div class="card-header">
            <div>
              <h3>Master Archive Index</h3>
              <div class="muted">All 44 dated canonical Tales, Historical Milestones &amp; 9 Canon Table Sessions.</div>
            </div>
            <span class="badge">${filtered.length} / ${data.events.length} entries</span>
          </div>

          <div class="row">
            <input id="ct-search" placeholder="Search city, tale, soul (e.g. Palus, Gaspar, Alonso, Barrabás)..." value="${esc(state.query)}" style="flex:1; min-width:220px;" />
            <select id="ct-type">
              ${['All', 'Session', 'Tale', 'History'].map((t) => `<option ${state.typeFilter === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
            <select id="ct-body">
              ${['All', 'Normal', 'Gods', 'Dreams', 'Dead'].map((b) => `<option ${state.bodyFilter === b ? 'selected' : ''}>Body: ${b}</option>`).join('')}
            </select>
          </div>

          <div class="table-wrap">
            <table>
              <thead><tr><th>Year</th><th>Type</th><th>Body</th><th>Place</th><th>Event / Tale / Walking Souls</th></tr></thead>
              <tbody>
                ${filtered.map((ev, idx) => `
                  <tr class="${state.selectedIdx === idx ? 'is-highlighted' : ''}" data-row-idx="${idx}" style="cursor:pointer;">
                    <td class="mono"><strong>${ev.year} ATG</strong></td>
                    <td><span class="badge ${ev.type === 'Session' ? 'ok' : ev.type === 'Tale' ? 'warn' : ''}">${esc(ev.type)}</span></td>
                    <td><span class="badge">${esc(ev.body)}</span></td>
                    <td><strong>${esc(ev.place)}</strong></td>
                    <td><strong>${esc(ev.title)}</strong> — <span class="muted">${esc(ev.summary)}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <!-- TALES OF UNCERTAIN AGE -->
        ${(data.undatedTales || []).length ? `
          <div class="card card-drorn stack">
            <div class="card-header">
              <h3>Tales of Uncertain Age — ✦</h3>
              <span class="badge">${data.undatedTales.length} Undated Tales</span>
            </div>
            <div class="row" style="gap:0.45rem;">
              ${data.undatedTales.map((t) => `<span class="badge" style="font-family:var(--font-heading); font-style:italic; font-size:0.9rem; padding:0.25rem 0.65rem;">${esc(t)}</span>`).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;

    root.querySelector('#ct-atg')?.addEventListener('change', (e) => { state.atgYear = Number(e.target.value) || 0; render(); });
    root.querySelector('#ct-search')?.addEventListener('input', (e) => { state.query = e.target.value; state.selectedIdx = -1; render(); });
    root.querySelector('#ct-type')?.addEventListener('change', (e) => { state.typeFilter = e.target.value; state.selectedIdx = -1; render(); });
    root.querySelector('#ct-body')?.addEventListener('change', (e) => { state.bodyFilter = e.target.value.replace('Body: ', ''); state.selectedIdx = -1; render(); });
    root.querySelector('#ct-zoom')?.addEventListener('input', (e) => { state.zoom = parseFloat(e.target.value) || 1; render(); });
    root.querySelector('#btn-clear-tl-sel')?.addEventListener('click', () => { state.selectedIdx = -1; render(); });
    root.querySelector('#btn-jump-campaign')?.addEventListener('click', () => {
      const sc = root.querySelector('#tl-scroll');
      if (sc) sc.scrollTo({ left: Math.max(0, sc.scrollWidth * 0.72), behavior: 'smooth' });
    });
    root.querySelectorAll('[data-tl-idx],[data-row-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        state.selectedIdx = Number(el.dataset.tlIdx ?? el.dataset.rowIdx);
        render();
      });
    });
  }

  render();
  return () => {};
}
