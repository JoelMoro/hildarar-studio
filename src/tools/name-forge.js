// Tool 7 (v1.1): Tongues & Name Forge 2.0 (with 1-Click Copy & Silver Tongue Checker)

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function mountNameForge(root, host) {
  const data = host.data.tonguesV08 || { comparison: [], cultures: {} };
  const cultureKeys = Object.keys(data.cultures);
  const state = {
    culture: 'low_west',
    gender: 'any',
    generated: [],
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
      out.push({ full, occ, place });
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
        <div class="card card-hakkak stack">
          <div class="card-header">
            <div>
              <h2>The Name Forge of Hildarar (Tongues v0.8)</h2>
              <div class="muted">Click any forged name to copy it straight to your clipboard.</div>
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

          <div class="alert">${esc(c.note)}</div>

          <div class="grid-2">
            ${state.generated.map((item, idx) => `
              <div class="card" style="background:var(--bg-parchment); cursor:pointer;" data-copy-name="${idx}" title="Click to copy">
                <div class="row space-between">
                  <h3 style="margin:0;">${esc(item.full)}</h3>
                  <span class="badge">Copy</span>
                </div>
                <div class="muted" style="margin-top:0.25rem;">Occupation: <strong>${esc(item.occ)}</strong> · Local Place: <strong>${esc(item.place)}</strong></div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="grid-2">
          <div class="card card-rakmond stack">
            <h3>Silver Tongue Zero-Stop Checker (Statues)</h3>
            <div class="muted">Statues forbid all stop consonants (<code>p, t, k, b, d, g</code>). Test any word or loanword:</div>
            <div class="row">
              <input id="nf-silver" value="${esc(state.silverInput)}" style="flex:1;" />
              <span class="badge ${hasStops ? 'danger' : 'ok'}">${hasStops ? 'Contains Stops!' : 'Valid Silver Tongue'}</span>
            </div>
            <div class="alert">Softened Loanword: <strong style="font-family:var(--serif); font-size:1.05rem;">${esc(softened)}</strong></div>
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
  }

  render();
  return () => {};
}
