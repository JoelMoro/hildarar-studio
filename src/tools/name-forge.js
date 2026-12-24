// Tool 7 (v0.10): Tongues & Name Forge 2.0 (Saved NPC Roster Tray, Silver Tongue Checker & Sound-Change Atlas)

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

const SAVED_NAMES_KEY = 'hildarar_studio_saved_names_v010';

export function mountNameForge(root, host) {
  const data = host.data.tonguesV08 || { comparison: [], cultures: {} };
  const cultureKeys = Object.keys(data.cultures);
  const state = {
    culture: 'low_west',
    gender: 'any',
    generated: [],
    saved: host.loadState(SAVED_NAMES_KEY, []),
    silverInput: 'Moldhur',
  };

  function generateBatch(count = 6) {
    const c = data.cultures[state.culture];
    if (!c) return;
    const out = [];
    for (let i = 0; i < count; i++) {
      const gPool = state.gender === 'male' ? c.male : state.gender === 'female' ? c.female : [...c.male, ...c.female];
      const given = pick(gPool);
      const sur = pick(c.surnames);
      const occ = pick(c.occupations);
      const ep = pick(c.epithets);
      const place = pick(c.places);
      let full = '';
      if (state.culture === 'silver') {
        full = given;
      } else if (state.culture === 'coarse') {
        full = `A soul ${sur} (internal: ${given})`;
      } else if (state.culture === 'low_east') {
        full = `${given}${sur.startsWith('-') ? sur : ' ' + sur}`;
      } else {
        full = Math.random() < 0.35 ? `${given} ${ep}` : `${given} ${sur}`;
      }
      out.push({ full, occ, place, culture: c.label.split(' (')[0] });
    }
    state.generated = out;
  }

  function softenToSilver(word) {
    return word
      .replace(/[pb]/gi, 'v')
      .replace(/[td]/gi, 'l')
      .replace(/[kgq]/gi, 'h')
      .replace(/[cxz]/gi, 's');
  }

  generateBatch(6);

  function render() {
    const c = data.cultures[state.culture];
    const hasStops = /[ptkbdg]/i.test(state.silverInput);
    const softened = softenToSilver(state.silverInput);

    root.innerHTML = `
      <div class="stack">
        <div class="folio-header">
          <div>
            <div class="eyebrow">Folio III · Tongues Guideline v0.8</div>
            <h2>The Name Forge of Hildarar</h2>
          </div>
          <div class="row">
            <select id="nf-culture">
              ${cultureKeys.map((k) => `<option value="${k}" ${k === state.culture ? 'selected' : ''}>${esc(data.cultures[k].label)}</option>`).join('')}
            </select>
            <select id="nf-gender">
              <option value="any" ${state.gender === 'any' ? 'selected' : ''}>Any Gender</option>
              <option value="male" ${state.gender === 'male' ? 'selected' : ''}>Masculine</option>
              <option value="female" ${state.gender === 'female' ? 'selected' : ''}>Feminine</option>
            </select>
            <button class="primary" id="btn-forge">Forge 6 Names</button>
          </div>
        </div>

        <div class="card card-hakkak stack">
          <div class="alert">${esc(c.note)}</div>

          <div class="grid-2">
            ${state.generated.map((item, idx) => `
              <div class="inline-panel stack" style="gap:0.35rem; border-left:2px solid var(--gold);">
                <div class="row space-between">
                  <h3 style="margin:0; cursor:pointer;" data-copy-name="${idx}" title="Click to copy">${esc(item.full)}</h3>
                  <div class="row" style="gap:0.3rem;">
                    <button class="sm" data-copy-name="${idx}">Copy</button>
                    <button class="sm accent" data-save-name="${idx}">★ Save</button>
                  </div>
                </div>
                <div class="muted" style="font-size:0.82rem;">Occupation: <strong>${esc(item.occ)}</strong> · Local Place: <strong>${esc(item.place)}</strong></div>
              </div>
            `).join('')}
          </div>
        </div>

        ${state.saved.length ? `
          <div class="card card-drorn stack">
            <div class="card-header">
              <h3>Saved NPC Roster (${state.saved.length})</h3>
              <div class="row">
                <button class="sm accent" id="btn-copy-roster">Copy All</button>
                <button class="sm" id="btn-clear-roster">Clear</button>
              </div>
            </div>
            <div class="row" style="gap:0.45rem;">
              ${state.saved.map((s, i) => `
                <span class="badge warn" style="padding:0.25rem 0.55rem;">
                  <strong>${esc(s.full)}</strong> · ${esc(s.occ)}
                  <button class="sm" data-rm-saved="${i}" style="min-height:18px; padding:0 4px; margin-left:4px; border:none; background:transparent;">✕</button>
                </span>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="grid-2">
          <div class="card card-rakmond stack">
            <h3>Silver Tongue Zero-Stop Checker (Statues)</h3>
            <div class="muted">Statues forbid all stop consonants (<code>p, t, k, b, d, g</code>). Test any word or loanword:</div>
            <div class="row">
              <input id="nf-silver" value="${esc(state.silverInput)}" style="flex:1;" />
              <span class="badge ${hasStops ? 'danger' : 'ok'}">${hasStops ? 'Contains Stops!' : 'Valid Silver Tongue'}</span>
            </div>
            <div class="alert">Softened Loanword: <strong style="font-family:var(--font-heading); font-size:1.22rem; color:var(--gold-bright);">${esc(softened)}</strong></div>
          </div>

          <div class="card card-itrax stack">
            <h3>Canonical Sound-Change Chain</h3>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Old</th><th>Mountain ◆</th><th>Low West ◆</th><th>Low East ◆</th><th>Coarse ◆</th></tr></thead>
                <tbody>
                  ${data.comparison.map((r) => `
                    <tr>
                      <td><strong>${esc(r.old)}</strong></td>
                      <td>${esc(r.mountain)}</td>
                      <td>${esc(r.lowWest)}</td>
                      <td>${esc(r.lowEast)}</td>
                      <td class="mono">${esc(r.coarse)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    root.querySelector('#nf-culture')?.addEventListener('change', (e) => { state.culture = e.target.value; generateBatch(6); render(); });
    root.querySelector('#nf-gender')?.addEventListener('change', (e) => { state.gender = e.target.value; generateBatch(6); render(); });
    root.querySelector('#btn-forge')?.addEventListener('click', () => { generateBatch(6); render(); });
    root.querySelector('#nf-silver')?.addEventListener('input', (e) => { state.silverInput = e.target.value; render(); });
    root.querySelectorAll('[data-copy-name]').forEach((el) => {
      el.addEventListener('click', () => {
        const item = state.generated[Number(el.dataset.copyName)];
        if (!item) return;
        navigator.clipboard?.writeText(item.full).catch(() => {});
        host.toast(`Copied <strong>${esc(item.full)}</strong>`, 'ok');
      });
    });
    root.querySelectorAll('[data-save-name]').forEach((el) => {
      el.addEventListener('click', () => {
        const item = state.generated[Number(el.dataset.saveName)];
        if (!item) return;
        state.saved.unshift(item);
        host.saveState(SAVED_NAMES_KEY, state.saved);
        host.toast(`Saved <strong>${esc(item.full)}</strong> to NPC Roster.`, 'ok');
        render();
      });
    });
    root.querySelectorAll('[data-rm-saved]').forEach((el) => {
      el.addEventListener('click', () => {
        state.saved.splice(Number(el.dataset.rmSaved), 1);
        host.saveState(SAVED_NAMES_KEY, state.saved);
        render();
      });
    });
    root.querySelector('#btn-copy-roster')?.addEventListener('click', () => {
      const txt = state.saved.map((s) => `${s.full} — ${s.occ} (${s.place})`).join('\n');
      navigator.clipboard?.writeText(txt).catch(() => {});
      host.toast('Copied saved NPC roster.', 'ok');
    });
    root.querySelector('#btn-clear-roster')?.addEventListener('click', () => {
      state.saved = [];
      host.saveState(SAVED_NAMES_KEY, state.saved);
      render();
    });
  }

  render();
  return () => {};
}
