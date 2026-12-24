// Tool 8: Unified Chronicle of Tales (0–3821 ATG) & Chronicle of Sessions (3379–3422 ATG)
// Merges hildarar_timeline.html + chronicle_full.html

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function mountChronicleTimeline(root, host) {
  const data = host.data.chronicleTimeline || { presentYear: 3468, calendar: [], events: [] };
  const state = {
    typeFilter: 'All', // 'All' | 'History' | 'Tale' | 'Session'
    bodyFilter: 'All', // 'All' | 'Normal' | 'Gods' | 'Dreams' | 'Dead'
    query: '',
    atgYear: 3422,
  };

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

    root.innerHTML = `
      <div class="stack">
        <!-- CALENDAR & ATG/ATF CONVERTER -->
        <div class="card card-hakkak stack">
          <div class="card-header">
            <div>
              <h2>Hildarar Calendar &amp; Era Converter</h2>
              <div class="muted">TRPG 1.0.0 Manuscript Present: <strong>${data.presentYear} ATG</strong> (“the four hundred and sixty-eight”) · Fall of Pristine Kingdom: 2500 ATG (0 ATF)</div>
            </div>
            <div class="row">
              <label class="row" style="font-size:0.84rem;">Year (ATG) <input id="ct-atg" type="number" value="${state.atgYear}" style="width:82px;" /></label>
              <span class="badge">${atf >= 0 ? `${atf} ATF` : `${Math.abs(atf)} BTF`}</span>
            </div>
          </div>
          <div class="grid-2">
            ${data.calendar.map((s) => `
              <div style="padding:0.5rem; border-radius:3px; background:var(--bg-parchment); border-left:4px solid ${s.color}; font-size:0.84rem;">
                <strong>${esc(s.season)} (${esc(s.god)}):</strong> ${s.months.map(esc).join(' → ')}
              </div>
            `).join('')}
          </div>
        </div>

        <!-- CHRONICLE TIMELINE -->
        <div class="card card-rakmond stack">
          <div class="card-header">
            <div>
              <h2>Chronicle of Tales &amp; Sessions (0–3821 ATG)</h2>
              <div class="muted">Unified master chronology &amp; all 9 Canon Table Sessions mapped by Body, place, and walking soul.</div>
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

          <table>
            <thead><tr><th>Year</th><th>Type</th><th>Body</th><th>Place</th><th>Event / Tale / Walking Souls</th></tr></thead>
            <tbody>
              ${filtered.map((ev) => `
                <tr>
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
    `;

    root.querySelector('#ct-atg')?.addEventListener('change', (e) => { state.atgYear = Number(e.target.value) || 0; render(); });
    root.querySelector('#ct-search')?.addEventListener('input', (e) => { state.query = e.target.value; render(); });
    root.querySelector('#ct-type')?.addEventListener('change', (e) => { state.typeFilter = e.target.value; render(); });
    root.querySelector('#ct-body')?.addEventListener('change', (e) => { state.bodyFilter = e.target.value.replace('Body: ', ''); render(); });
  }

  render();
  return () => {};
}
