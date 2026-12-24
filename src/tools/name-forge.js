// Tool 7 (Pre-Release v0.16 — Wave 1 Tongues & Name Forge Overhaul):
// Complete Port of Pol's hildarar_name_forge_1126.html + Live Phonology Lab + 86-Root Compound Builder + Roster
// Zero-Reset DOM Architecture (inputs never lose focus) · Cross-Folio Jump to Survivor Creator (Folio IV)

import {
  forgeFromDataset,
  evolveWord,
  checkSilverStops,
  checkMountainHardRule,
} from '../core/tongues.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const SAVED_ROSTER_KEY = 'hildarar_studio_saved_names_v010';

const TONGUE_GROUPS = [
  { id: 'chain', label: 'Full Chain', accents: null, defaultT: 'chain', desc: 'Evolves 2 PIE-style Old Tongue roots live across Mountain, Low West, Low East & Coarse.' },
  { id: 'old', label: 'Old Tongue', accents: null, defaultT: 'old', desc: 'Pre-Gift Pristine dithematic root compounds (dark vowels a/o/u, aspirates, laryngeals).' },
  {
    id: 'mountain',
    label: 'Mountain Tongue',
    accentLabel: 'Register',
    accents: [
      { t: 'mountain', label: 'Classical (Chancery)' },
      { t: 'mountarch', label: 'Archaic (Liturgical)' },
      { t: 'mountlate', label: 'Late (Drifting)' },
    ],
    defaultT: 'mountain',
    desc: 'Latin skeleton + Persian long-vowel melody. Hard Rule: never mix Living Ezafe (-e) with Frozen Latinate!',
  },
  {
    id: 'loww',
    label: 'Low West',
    accentLabel: 'Western Accent',
    accents: [
      { t: 'loww', label: 'Sinazo–Floris (Soft Romance)' },
      { t: 'lowwt', label: 'Anavis–Torea (Hard Italic/Catalan)' },
    ],
    defaultT: 'loww',
    desc: 'Worn Romance of the SouthWest: lenition (c/t/p→g/d/b), palatalization (c→z), eroded endings & transparent places.',
  },
  {
    id: 'lowe',
    label: 'Low East',
    accentLabel: 'Eastern Accent',
    accents: [
      { t: 'lowe', label: 'Arid / Isjavanar (Persian)' },
      { t: 'lowel', label: 'Blue Lake (Archaic -os)' },
    ],
    defaultT: 'lowe',
    desc: 'Conservative Latin-Persian: apocope strips endings, stressed long vowel survives, living ezafe (-e) & Al- toponyms.',
  },
  { id: 'coarse', label: 'Coarse (Ondor)', accents: null, defaultT: 'coarse', desc: 'Hardened Mountain daughter (~1900 ATG): mid-word glottal catch (stød), fossil -s/-ts. Personal names withheld from outsiders!' },
  { id: 'silver', label: 'Silver (Statues)', accents: null, defaultT: 'silver', desc: 'Anti-Pristine refusal tongue: ZERO stop consonants (p, t, k, b, d, g forbidden!), sacred reversal stratum, chosen majority names.' },
  { id: 'north', label: 'Northern Substrate', accents: null, defaultT: 'north', desc: 'Older Germanic-substrate stratum bounded to the far North (Vallberg, -berg, -fell, -dal, -heim).' },
];

function renderRootGloss(roots) {
  if (!roots || !roots.length) return '';
  return roots.map((r) => `
    <span class="nf-root-pill ${r.canon ? 'is-canon' : ''}">
      ${r.canon ? '<span class="nf-tier-dot" title="Tier 1 Fixed God Root">★</span>' : '<span class="nf-draft-dot" title="Provisional ◆">◆</span>'}
      <strong>${esc(r.r)}</strong> <em>“${esc(r.g)}”</em>
    </span>
  `).join(' <span class="muted">+</span> ');
}

function highlightSilverViolations(text) {
  return [...String(text ?? '')].map((ch) => (
    /[ptkbdg']/i.test(ch)
      ? `<mark class="nf-stop-bad" title="Forbidden stop consonant in Silver Tongue">${esc(ch)}</mark>`
      : esc(ch)
  )).join('');
}

export function mountNameForge(root, host) {
  const data = host.data.tonguesV08 || { comparison: [], roots: [], titles: [], cultures: {} };

  // Normalize any legacy v0.10 saved entries cleanly
  function loadNormalizedRoster() {
    const raw = host.loadState(SAVED_ROSTER_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw.map((item, i) => ({
      id: item.id || `saved_${Date.now()}_${i}`,
      name: item.name || item.full || 'Unnamed',
      kind: item.kind || 'person',
      tongue: item.tongue || item.culture || 'Low West',
      note: item.note || (item.occ ? `${item.occ}${item.place ? ' · ' + item.place : ''}` : ''),
    }));
  }

  const state = {
    view: 'anvil', // 'anvil' | 'lab' | 'lexicon' | 'roster'
    groupId: 'chain',
    tongue: 'chain',
    kind: 'person',
    gender: 'any',
    batchSize: 4,
    results: [],
    history: [],
    // Lab state
    labInput: 'Moldhur',
    labStartStage: 'old', // 'old' | 'mountain'
    labKind: 'place',
    labGender: 'm',
    silverInput: 'Moldhur',
    hardRuleInput: 'Kirjan-e Moldūra',
    // Lexicon & Compound Builder state
    lexSearch: '',
    lexField: 'All',
    lexCanonOnly: false,
    rootA: 'run',
    rootB: 'dar',
    compKind: 'place',
    // Roster state
    rosterFilter: 'all',
    saved: loadNormalizedRoster(),
  };

  function persistRoster() {
    host.saveState(SAVED_ROSTER_KEY, state.saved);
    const badge = root.querySelector('#nf-roster-tab-count');
    if (badge) badge.textContent = String(state.saved.length);
  }

  function copyText(text, label) {
    navigator.clipboard?.writeText(text).catch(() => {});
    host.toast(`Copied <strong>${esc(label || text)}</strong>`, 'ok');
  }

  function saveToRoster(entry) {
    state.saved.unshift({
      id: `nf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: entry.name,
      kind: entry.kind || 'person',
      tongue: entry.tongue || 'Hildarar',
      note: entry.note || '',
    });
    persistRoster();
    host.toast(`Saved <strong>${esc(entry.name)}</strong> to NPC &amp; Place Roster.`, 'ok');
  }

  function sendToSurvivorCreator(name, tongueLabel) {
    host.navigate('survivor', { createFromName: name, origin: tongueLabel || '' });
  }

  function forgeNow() {
    const count = state.batchSize;
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push(forgeFromDataset(data, { tongue: state.tongue, kind: state.kind, gender: state.gender }));
    }
    state.results = out;
    if (out[0]?.primary) {
      state.history.unshift(out[0].primary);
      state.history = [...new Set(state.history)].slice(0, 12);
    }
  }

  forgeNow();

  // =========================================================================
  // TAB 1: THE ANVIL (FORGE PERSONS & PLACES ACROSS ALL 8 TONGUE GROUPS)
  // =========================================================================
  function renderAnvilResults() {
    const hostEl = root.querySelector('#nf-results-host');
    const histEl = root.querySelector('#nf-history-host');
    if (!hostEl) return;

    hostEl.innerHTML = state.results.map((res, idx) => {
      if (res.mode === 'chain') {
        return `
          <div class="nf-result-card stack">
            <div class="row space-between">
              <div class="row" style="gap:0.4rem;">
                <span class="eyebrow">${esc(res.tongueLabel)} · ${res.kind === 'place' ? 'Place' : 'Person'}</span>
                ${res.gender ? `<span class="badge">${res.gender === 'f' ? 'Feminine Root' : 'Masculine Root'}</span>` : ''}
              </div>
              <div class="row" style="gap:0.3rem;">
                <button class="sm accent" data-save-res="${idx}">★ Save Mountain</button>
                ${res.kind === 'person' ? `<button class="sm" data-send-surv="${idx}">→ Survivor</button>` : ''}
              </div>
            </div>

            <div class="nf-chain-grid">
              ${res.stages.map((st, sIdx) => `
                <div class="nf-stage-box ${st.hero ? 'is-hero' : ''}" data-copy-stage="${idx}:${sIdx}" title="Click to copy ${esc(st.name)}">
                  <span class="nf-stage-lbl">${esc(st.label)}</span>
                  <strong class="nf-stage-name">${esc(st.name)}</strong>
                  <div class="nf-stage-actions">
                    <button class="sm" data-save-stage="${idx}:${sIdx}" title="Save this daughter form">★</button>
                  </div>
                </div>
              `).join('')}
            </div>

            <div class="row space-between" style="gap:0.5rem;">
              <div class="nf-gloss-line">${renderRootGloss(res.roots)}</div>
              <span class="muted" style="font-size:0.76rem;">Click any stage box to copy</span>
            </div>
          </div>
        `;
      }

      return `
        <div class="nf-result-card stack">
          <div class="row space-between" style="align-items:flex-start;">
            <div class="stack" style="gap:0.2rem;">
              <span class="eyebrow">${esc(res.tongueLabel)} · ${res.kind === 'place' ? 'Place' : 'Person'}</span>
              <h3 class="nf-primary-name" data-copy-res="${idx}" title="Click to copy">${esc(res.primary)}</h3>
            </div>
            <div class="row" style="gap:0.3rem; flex-shrink:0;">
              <button class="sm" data-copy-res="${idx}">Copy</button>
              <button class="sm accent" data-save-res="${idx}">★ Save</button>
              ${res.kind === 'person' ? `<button class="sm primary" data-send-surv="${idx}" title="Open in Folio IV Guided Creator">→ Survivor</button>` : ''}
            </div>
          </div>

          ${res.details?.length ? `
            <div class="nf-detail-list">
              ${res.details.map((d) => `<div>${esc(d)}</div>`).join('')}
            </div>
          ` : ''}

          ${res.roots?.length ? `<div class="nf-gloss-line">${renderRootGloss(res.roots)}</div>` : ''}
          <div class="muted" style="font-size:0.82rem; font-style:italic;">${esc(res.note)}</div>
        </div>
      `;
    }).join('');

    if (histEl) {
      histEl.innerHTML = state.history.length
        ? state.history.map((h) => `<button class="sm" data-copy-hist="${esc(h)}" title="Click to copy">${esc(h)}</button>`).join('')
        : '<span class="muted" style="font-size:0.8rem;">Previously forged names appear here.</span>';
    }

    hostEl.querySelectorAll('[data-copy-res]').forEach((el) => {
      el.addEventListener('click', () => {
        const r = state.results[Number(el.dataset.copyRes)];
        if (r) copyText(r.primary);
      });
    });

    hostEl.querySelectorAll('[data-save-res]').forEach((el) => {
      el.addEventListener('click', () => {
        const r = state.results[Number(el.dataset.saveRes)];
        if (!r) return;
        saveToRoster({ name: r.primary, kind: r.kind, tongue: r.tongueLabel, note: r.details?.[0] || r.note });
      });
    });

    hostEl.querySelectorAll('[data-send-surv]').forEach((el) => {
      el.addEventListener('click', () => {
        const r = state.results[Number(el.dataset.sendSurv)];
        if (!r) return;
        sendToSurvivorCreator(r.secondaryCopy || r.primary, r.tongueLabel);
      });
    });

    hostEl.querySelectorAll('[data-copy-stage]').forEach((el) => {
      el.addEventListener('click', () => {
        const [ri, si] = el.dataset.copyStage.split(':').map(Number);
        const st = state.results[ri]?.stages?.[si];
        if (st) copyText(st.name);
      });
    });

    hostEl.querySelectorAll('[data-save-stage]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const [ri, si] = el.dataset.saveStage.split(':').map(Number);
        const res = state.results[ri];
        const st = res?.stages?.[si];
        if (!st) return;
        const rootDesc = (res.roots || []).map((x) => `${x.r} (${x.g})`).join(' + ');
        saveToRoster({ name: st.name, kind: res.kind, tongue: st.label, note: rootDesc });
      });
    });

    histEl?.querySelectorAll('[data-copy-hist]').forEach((b) => {
      b.addEventListener('click', () => copyText(b.dataset.copyHist));
    });
  }

  function renderAnvilView(stage) {
    const grp = TONGUE_GROUPS.find((g) => g.id === state.groupId) || TONGUE_GROUPS[0];

    stage.innerHTML = `
      <div class="stack">
        <div class="card card-hakkak stack">
          <!-- TONGUE GROUP SELECTOR -->
          <div class="stack" style="gap:0.45rem;">
            <div class="eyebrow">1. Choose Tongue / Branch</div>
            <div class="row" style="gap:0.35rem;">
              ${TONGUE_GROUPS.map((g) => `
                <button class="sm ${g.id === state.groupId ? 'primary' : ''}" data-grp="${g.id}">${esc(g.label)}</button>
              `).join('')}
            </div>
          </div>

          ${grp.accents ? `
            <div class="row" style="gap:0.35rem; padding-top:0.2rem; border-top:1px solid var(--slate-border);">
              <span class="eyebrow" style="margin-right:0.25rem;">${esc(grp.accentLabel)}:</span>
              ${grp.accents.map((a) => `
                <button class="sm ${a.t === state.tongue ? 'accent' : ''}" data-accent="${a.t}">${esc(a.label)}</button>
              `).join('')}
            </div>
          ` : ''}

          <div class="alert" style="font-size:0.86rem; padding:0.55rem 0.78rem;">
            ${esc(grp.desc)}
          </div>

          <!-- KIND, GENDER & FORGE CONTROLS -->
          <div class="row space-between" style="gap:0.6rem; flex-wrap:wrap;">
            <div class="row" style="gap:0.45rem; flex-wrap:wrap;">
              <div class="row" style="gap:0.25rem;">
                <span class="eyebrow">Kind:</span>
                <button class="sm ${state.kind === 'person' ? 'primary' : ''}" data-kind="person">Person</button>
                <button class="sm ${state.kind === 'place' ? 'primary' : ''}" data-kind="place">Place</button>
              </div>

              <div class="row" style="gap:0.25rem; opacity:${state.kind === 'person' ? '1' : '0.45'};">
                <span class="eyebrow">Gender:</span>
                <button class="sm ${state.gender === 'any' ? 'primary' : ''}" data-gender="any" ${state.kind !== 'person' ? 'disabled' : ''}>Either</button>
                <button class="sm ${state.gender === 'm' ? 'primary' : ''}" data-gender="m" ${state.kind !== 'person' ? 'disabled' : ''}>Masculine</button>
                <button class="sm ${state.gender === 'f' ? 'primary' : ''}" data-gender="f" ${state.kind !== 'person' ? 'disabled' : ''}>Feminine</button>
              </div>

              <div class="row" style="gap:0.25rem;">
                <span class="eyebrow">Batch:</span>
                <button class="sm ${state.batchSize === 1 ? 'primary' : ''}" data-batch="1">1 Deep</button>
                <button class="sm ${state.batchSize === 4 ? 'primary' : ''}" data-batch="4">4 Cards</button>
                <button class="sm ${state.batchSize === 6 ? 'primary' : ''}" data-batch="6">6 Cards</button>
              </div>
            </div>

            <button class="primary" id="btn-forge-now">⚒ Forge ${state.batchSize > 1 ? state.batchSize + ' ' : ''}${state.kind === 'place' ? 'Place' : 'Name'}${state.batchSize > 1 ? 's' : ''}</button>
          </div>
        </div>

        <!-- RESULTS GRID -->
        <div class="${state.tongue === 'chain' || state.batchSize === 1 ? 'stack' : 'grid-2'}" id="nf-results-host"></div>

        <!-- PREVIOUSLY FORGED + CANON PROVENANCE FOOTER -->
        <div class="card stack" style="gap:0.55rem;">
          <div class="row space-between">
            <span class="eyebrow">Previously Forged (Click to Copy)</span>
            <span class="muted" style="font-size:0.75rem;">★ = Tier 1 Fixed God Root · ◆ = Provisional Framework Draft (Tongues v0.8)</span>
          </div>
          <div class="row" style="gap:0.35rem;" id="nf-history-host"></div>
        </div>
      </div>
    `;

    renderAnvilResults();

    stage.querySelectorAll('[data-grp]').forEach((b) => {
      b.addEventListener('click', () => {
        const next = TONGUE_GROUPS.find((g) => g.id === b.dataset.grp);
        if (!next) return;
        state.groupId = next.id;
        state.tongue = next.defaultT;
        forgeNow();
        renderAnvilView(stage);
      });
    });

    stage.querySelectorAll('[data-accent]').forEach((b) => {
      b.addEventListener('click', () => {
        state.tongue = b.dataset.accent;
        forgeNow();
        renderAnvilView(stage);
      });
    });

    stage.querySelectorAll('[data-kind]').forEach((b) => {
      b.addEventListener('click', () => {
        state.kind = b.dataset.kind;
        forgeNow();
        renderAnvilView(stage);
      });
    });

    stage.querySelectorAll('[data-gender]').forEach((b) => {
      b.addEventListener('click', () => {
        state.gender = b.dataset.gender;
        forgeNow();
        renderAnvilView(stage);
      });
    });

    stage.querySelectorAll('[data-batch]').forEach((b) => {
      b.addEventListener('click', () => {
        state.batchSize = Number(b.dataset.batch) || 4;
        forgeNow();
        renderAnvilView(stage);
      });
    });

    stage.querySelector('#btn-forge-now')?.addEventListener('click', () => {
      forgeNow();
      renderAnvilResults();
    });
  }

  // =========================================================================
  // TAB 2: LIVE SOUND-CHANGE LAB, SILVER CHECKER & MOUNTAIN HARD-RULE AUDITOR
  // =========================================================================
  function updateLabOutputs() {
    const outEl = root.querySelector('#lab-evo-output');
    if (outEl) {
      const evo = evolveWord(state.labInput, {
        startStage: state.labStartStage,
        kind: state.labKind,
        gender: state.labGender,
      });
      if (!evo) {
        outEl.innerHTML = `<div class="muted">Type any Old Tongue or Mountain Tongue word above to trace its evolution.</div>`;
      } else {
        const cards = [
          ...(evo.old ? [{ lbl: 'Old Tongue (Input)', val: evo.old }] : []),
          { lbl: 'Mountain Tongue', val: evo.mountain, hero: true },
          { lbl: 'Low West · Soft (Sinazo–Floris)', val: evo.lowWestSoft },
          { lbl: 'Low West · Hard (Anavis–Torea)', val: evo.lowWestHard },
          { lbl: 'Low East · Arid (Isjavanar)', val: evo.lowEastArid },
          { lbl: 'Low East · Blue Lake (-os)', val: evo.lowEastLake },
          { lbl: 'Coarse Tongue (Ondor)', val: evo.coarse },
          { lbl: 'Cradle Hypocorism', val: evo.hypocorism },
          { lbl: 'Silver Reversal (Unmade)', val: evo.silverRev },
        ];
        outEl.innerHTML = `
          <div class="nf-lab-grid">
            ${cards.map((c) => `
              <div class="nf-stage-box ${c.hero ? 'is-hero' : ''}" data-lab-copy="${esc(c.val)}" title="Click to copy">
                <span class="nf-stage-lbl">${esc(c.lbl)}</span>
                <strong class="nf-stage-name">${esc(c.val)}</strong>
              </div>
            `).join('')}
          </div>

          ${evo.trace.length ? `
            <div class="inline-panel stack" style="gap:0.3rem; margin-top:0.55rem;">
              <div class="eyebrow">Ordered Rule Trace (${evo.trace.length} Rules Fired)</div>
              <div class="nf-trace-list">
                ${evo.trace.map((t) => `
                  <div class="nf-trace-row">
                    <span class="badge">${esc(t.stage)}</span>
                    <span class="muted">${esc(t.rule)}:</span>
                    <span class="mono">${esc(t.before)} → <strong style="color:var(--gold-bright);">${esc(t.after)}</strong></span>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        `;
        outEl.querySelectorAll('[data-lab-copy]').forEach((el) => {
          el.addEventListener('click', () => copyText(el.dataset.labCopy));
        });
      }
    }

    const silEl = root.querySelector('#lab-silver-output');
    if (silEl) {
      const chk = checkSilverStops(state.silverInput);
      silEl.innerHTML = `
        <div class="row space-between">
          <div style="font-family:var(--font-heading); font-size:1.25rem;">${highlightSilverViolations(state.silverInput || '—')}</div>
          <span class="badge ${chk.valid ? 'ok' : 'danger'}">
            ${chk.valid ? '✓ Valid Silver Tongue (Zero Stops)' : `✕ ${chk.stops.length} Forbidden Stop${chk.stops.length > 1 ? 's' : ''} (${[...new Set(chk.stops.map((c) => c.toLowerCase()))].join(', ')})`}
          </span>
        </div>
        <div class="grid-2" style="margin-top:0.35rem;">
          <div class="inline-panel">
            <div class="eyebrow">Softened Loanword</div>
            <strong style="font-family:var(--font-heading); font-size:1.2rem; color:var(--gold-bright);">${esc(chk.softened || '—')}</strong>
            <div class="muted" style="font-size:0.76rem;">p/b→v · t/d→l · k/g/q→h · c/x/z→s</div>
          </div>
          <div class="inline-panel">
            <div class="eyebrow">Sacred Reversal Stratum (Unmade)</div>
            <strong style="font-family:var(--font-heading); font-size:1.2rem; color:var(--teal-bright);">${esc(chk.reversed || '—')}</strong>
            <div class="muted" style="font-size:0.76rem;">Reversed Pristine root repaired to zero-stop hum</div>
          </div>
        </div>
      `;
    }

    const hrEl = root.querySelector('#lab-hardrule-output');
    if (hrEl) {
      const hr = checkMountainHardRule(state.hardRuleInput);
      hrEl.innerHTML = `
        <div class="alert ${hr.ok ? 'ok' : 'danger'}">
          <strong>${esc(hr.verdict)}</strong> — ${esc(hr.detail)}
        </div>
      `;
    }
  }

  function renderLabView(stage) {
    const presets = [
      { w: 'Moldhur', s: 'old', k: 'place' },
      { w: 'Darhur', s: 'old', k: 'place' },
      { w: 'Rakmond', s: 'old', k: 'person' },
      { w: 'Runsdar', s: 'old', k: 'place' },
      { w: 'Hakkak', s: 'old', k: 'person' },
      { w: "Drornruk'ja", s: 'old', k: 'person' },
      { w: 'Serānus', s: 'mountain', k: 'person' },
      { w: 'Anavis', s: 'mountain', k: 'place' },
    ];

    stage.innerHTML = `
      <div class="stack">
        <!-- INTERACTIVE WORD EVOLVER -->
        <div class="card card-hakkak stack">
          <div class="card-header">
            <div>
              <h3>Live Phonological Word Evolver</h3>
              <div class="muted">Type any Old Tongue or Mountain Tongue word to watch Pol's exact ordered rules evolve it across every daughter tongue.</div>
            </div>
          </div>

          <div class="row" style="gap:0.45rem; flex-wrap:wrap;">
            <input id="lab-word-input" value="${esc(state.labInput)}" placeholder="Type a word (e.g. Moldhur, Rakmond, Serānus)..." style="flex:1; min-width:210px;" />
            <select id="lab-start">
              <option value="old" ${state.labStartStage === 'old' ? 'selected' : ''}>Start: Old Tongue</option>
              <option value="mountain" ${state.labStartStage === 'mountain' ? 'selected' : ''}>Start: Mountain Tongue</option>
            </select>
            <select id="lab-kind">
              <option value="place" ${state.labKind === 'place' ? 'selected' : ''}>Kind: Place</option>
              <option value="person" ${state.labKind === 'person' ? 'selected' : ''}>Kind: Person</option>
            </select>
          </div>

          <div class="row" style="gap:0.32rem;">
            <span class="eyebrow">Presets:</span>
            ${presets.map((p) => `<button class="sm" data-lab-preset="${esc(p.w)}" data-lab-ps="${p.s}" data-lab-pk="${p.k}">${esc(p.w)}</button>`).join('')}
          </div>

          <div id="lab-evo-output"></div>
        </div>

        <!-- SILVER CHECKER + MOUNTAIN HARD-RULE CHECKER -->
        <div class="grid-2" style="align-items:start;">
          <div class="card card-rakmond stack">
            <h3>Silver Tongue Zero-Stop Checker</h3>
            <div class="muted">Statues forbid all stop consonants (<code>p, t, k, b, d, g</code>) and glottal catches (<code>'</code>). Test any name or Pristine root:</div>
            <input id="lab-silver-input" value="${esc(state.silverInput)}" placeholder="Test word (e.g. Moldhur, Rakmond, Maulen)..." />
            <div id="lab-silver-output"></div>
          </div>

          <div class="card card-itrax stack">
            <h3>Mountain Tongue Register Hard-Rule</h3>
            <div class="muted">Never mix <strong>Living Ezafe</strong> (<code>Kirjan-e Moldūra</code>) with <strong>Frozen Latinate</strong> (<code>Serānus Custos</code>) in the same name:</div>
            <input id="lab-hardrule-input" value="${esc(state.hardRuleInput)}" placeholder="e.g. Kirjan-e Moldūra or Serānus-e Moldūrus" />
            <div class="row" style="gap:0.3rem;">
              <button class="sm" data-hr-preset="Kirjan-e Moldūra">Valid Ezafe</button>
              <button class="sm" data-hr-preset="Serānus Custos">Valid Latinate</button>
              <button class="sm" data-hr-preset="Serānus-e Moldūrus">Invalid Mix</button>
            </div>
            <div id="lab-hardrule-output"></div>
          </div>
        </div>

        <!-- CANONICAL TABLES: SOUND-CHANGE CHAIN + 15 OCCUPATIONAL COGNATES -->
        <div class="grid-2" style="align-items:start;">
          <div class="card stack">
            <h3>Canonical Sound-Change Reference</h3>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Old</th><th>Mountain ◆</th><th>Low West ◆</th><th>Low East ◆</th><th>Coarse ◆</th></tr></thead>
                <tbody>
                  ${(data.comparison || []).map((r) => `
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

          <div class="card stack">
            <h3>15 Occupational Title Cognates (◆)</h3>
            <div class="table-wrap" style="max-height:320px; overflow-y:auto;">
              <table>
                <thead><tr><th>Gloss</th><th>Mountain</th><th>Low West</th><th>Low East (Ezafe)</th></tr></thead>
                <tbody>
                  ${(data.titles || []).map((t) => `
                    <tr>
                      <td><strong>${esc(t.en)}</strong></td>
                      <td>${esc(t.m)}</td>
                      <td>${esc(t.w)}</td>
                      <td class="mono">-e ${esc(t.e)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    updateLabOutputs();

    stage.querySelector('#lab-word-input')?.addEventListener('input', (e) => {
      state.labInput = e.target.value;
      updateLabOutputs();
    });
    stage.querySelector('#lab-start')?.addEventListener('change', (e) => {
      state.labStartStage = e.target.value;
      updateLabOutputs();
    });
    stage.querySelector('#lab-kind')?.addEventListener('change', (e) => {
      state.labKind = e.target.value;
      updateLabOutputs();
    });
    stage.querySelectorAll('[data-lab-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        state.labInput = b.dataset.labPreset;
        state.labStartStage = b.dataset.labPs;
        state.labKind = b.dataset.labPk;
        const inp = stage.querySelector('#lab-word-input');
        const stSel = stage.querySelector('#lab-start');
        const kSel = stage.querySelector('#lab-kind');
        if (inp) inp.value = state.labInput;
        if (stSel) stSel.value = state.labStartStage;
        if (kSel) kSel.value = state.labKind;
        updateLabOutputs();
      });
    });

    stage.querySelector('#lab-silver-input')?.addEventListener('input', (e) => {
      state.silverInput = e.target.value;
      updateLabOutputs();
    });
    stage.querySelector('#lab-hardrule-input')?.addEventListener('input', (e) => {
      state.hardRuleInput = e.target.value;
      updateLabOutputs();
    });
    stage.querySelectorAll('[data-hr-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        state.hardRuleInput = b.dataset.hrPreset;
        const inp = stage.querySelector('#lab-hardrule-input');
        if (inp) inp.value = state.hardRuleInput;
        updateLabOutputs();
      });
    });
  }

  // =========================================================================
  // TAB 3: 86-ROOT LEXICON & INTERACTIVE 2-ROOT COMPOUND BUILDER
  // =========================================================================
  function updateCompoundPreview() {
    const el = root.querySelector('#lex-compound-preview');
    if (!el) return;
    const roots = data.roots || [];
    const rA = roots.find((x) => x.r === state.rootA) || roots[0];
    const rB = roots.find((x) => x.r === state.rootB) || roots[1];
    if (!rA || !rB) return;

    const headG = rB.gd === 'f' ? 'f' : 'm';
    const compound = rA.r + rB.r;
    const evo = evolveWord(compound, { startStage: 'old', kind: state.compKind, gender: headG });
    if (!evo) return;

    el.innerHTML = `
      <div class="row space-between" style="flex-wrap:wrap; gap:0.5rem;">
        <div class="nf-gloss-line">
          <span class="badge warn">Root A</span> ${renderRootGloss([rA])}
          <span class="muted" style="margin:0 0.25rem;">+</span>
          <span class="badge warn">Root B (Head)</span> ${renderRootGloss([rB])}
        </div>
        <div class="row" style="gap:0.35rem;">
          <button class="sm ${state.compKind === 'place' ? 'primary' : ''}" data-comp-kind="place">Place</button>
          <button class="sm ${state.compKind === 'person' ? 'primary' : ''}" data-comp-kind="person">Person (${headG === 'f' ? 'F' : 'M'})</button>
          <button class="sm" id="btn-swap-roots">⇄ Swap</button>
          <button class="sm accent" id="btn-rand-roots">⚄ Random Pair</button>
        </div>
      </div>

      <div class="nf-chain-grid" style="margin-top:0.55rem;">
        ${[
          { lbl: 'Old Compound', val: evo.old },
          { lbl: 'Mountain Tongue', val: evo.mountain, hero: true },
          { lbl: 'Low West (Soft)', val: evo.lowWestSoft },
          { lbl: 'Low East (Persian)', val: evo.lowEastArid },
          { lbl: 'Coarse (Ondor)', val: evo.coarse },
        ].map((st) => `
          <div class="nf-stage-box ${st.hero ? 'is-hero' : ''}" data-comp-copy="${esc(st.val)}" title="Click to copy">
            <span class="nf-stage-lbl">${esc(st.lbl)}</span>
            <strong class="nf-stage-name">${esc(st.val)}</strong>
            <div class="nf-stage-actions">
              <button class="sm" data-comp-save="${esc(st.val)}" data-comp-lbl="${esc(st.lbl)}" title="Save to Roster">★</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    el.querySelectorAll('[data-comp-kind]').forEach((b) => {
      b.addEventListener('click', () => {
        state.compKind = b.dataset.compKind;
        updateCompoundPreview();
      });
    });
    el.querySelector('#btn-swap-roots')?.addEventListener('click', () => {
      const tmp = state.rootA;
      state.rootA = state.rootB;
      state.rootB = tmp;
      updateCompoundPreview();
    });
    el.querySelector('#btn-rand-roots')?.addEventListener('click', () => {
      if (roots.length < 2) return;
      state.rootA = roots[Math.floor(Math.random() * roots.length)].r;
      let b = roots[Math.floor(Math.random() * roots.length)].r;
      if (b === state.rootA) b = roots[(roots.findIndex((x) => x.r === state.rootA) + 1) % roots.length].r;
      state.rootB = b;
      updateCompoundPreview();
    });
    el.querySelectorAll('[data-comp-copy]').forEach((box) => {
      box.addEventListener('click', () => copyText(box.dataset.compCopy));
    });
    el.querySelectorAll('[data-comp-save]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        saveToRoster({
          name: btn.dataset.compSave,
          kind: state.compKind,
          tongue: btn.dataset.compLbl,
          note: `${rA.r} (${rA.g}) + ${rB.r} (${rB.g})`,
        });
      });
    });
  }

  function renderLexiconTable() {
    const tbody = root.querySelector('#lex-table-body');
    const countEl = root.querySelector('#lex-count-badge');
    if (!tbody) return;
    const all = data.roots || [];
    const q = state.lexSearch.trim().toLowerCase();
    const filtered = all.filter((r) => {
      if (state.lexCanonOnly && !r.canon) return false;
      if (state.lexField !== 'All' && r.field !== state.lexField) return false;
      if (q && !`${r.r} ${r.g} ${r.field} ${r.source || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (countEl) countEl.textContent = `${filtered.length} / ${all.length} roots`;

    tbody.innerHTML = filtered.map((r) => `
      <tr>
        <td class="mono"><strong>${esc(r.r)}</strong></td>
        <td>${esc(r.g)}</td>
        <td><span class="badge">${esc(r.field)}</span></td>
        <td><span class="badge">${r.gd === 'm' ? 'Masc (o-stem)' : r.gd === 'f' ? 'Fem (a-stem)' : 'Neutral'}</span></td>
        <td>${r.canon ? `<span class="badge ok">★ Tier 1 Fixed (${esc(r.source || 'God Name')})</span>` : `<span class="badge warn">◆ Provisional</span>`}</td>
        <td style="white-space:nowrap;">
          <button class="sm ${state.rootA === r.r ? 'primary' : ''}" data-set-a="${esc(r.r)}">Set A</button>
          <button class="sm ${state.rootB === r.r ? 'accent' : ''}" data-set-b="${esc(r.r)}">Set B</button>
        </td>
      </tr>
    `).join('') || `<tr><td colspan="6" class="muted" style="text-align:center;">No roots match filter.</td></tr>`;

    tbody.querySelectorAll('[data-set-a]').forEach((b) => {
      b.addEventListener('click', () => {
        state.rootA = b.dataset.setA;
        updateCompoundPreview();
        renderLexiconTable();
      });
    });
    tbody.querySelectorAll('[data-set-b]').forEach((b) => {
      b.addEventListener('click', () => {
        state.rootB = b.dataset.setB;
        updateCompoundPreview();
        renderLexiconTable();
      });
    });
  }

  function renderLexiconView(stage) {
    const fields = ['All', ...new Set((data.roots || []).map((r) => r.field))];
    stage.innerHTML = `
      <div class="stack">
        <div class="card card-hakkak stack">
          <div class="card-header">
            <div>
              <h3>2-Root Compound Anvil</h3>
              <div class="muted">Snap any two Old Tongue roots together and watch your custom coinage evolve through all 5 daughter tongues.</div>
            </div>
          </div>
          <div id="lex-compound-preview"></div>
        </div>

        <div class="card card-rakmond stack">
          <div class="card-header">
            <div>
              <h3>86-Root Old Tongue Lexicon (9 Semantic Fields)</h3>
              <div class="muted">7 ★ Fixed Canon God Roots (<code>dar, run, rak, mond, hakk, drorn, ruk'</code>) + 79 ◆ provisional roots pending Pol's ratification.</div>
            </div>
            <span class="badge" id="lex-count-badge"></span>
          </div>

          <div class="row" style="gap:0.45rem; flex-wrap:wrap;">
            <input id="lex-search" value="${esc(state.lexSearch)}" placeholder="Search root or gloss (e.g. wolf, gate, dawn, shadow, smith)..." style="flex:1; min-width:210px;" />
            <label class="row" style="font-size:0.82rem; cursor:pointer;">
              <input type="checkbox" id="lex-canon-only" ${state.lexCanonOnly ? 'checked' : ''} /> Tier 1 Fixed Roots Only
            </label>
          </div>

          <div class="row" style="gap:0.3rem;">
            ${fields.map((f) => `<button class="sm ${state.lexField === f ? 'primary' : ''}" data-lex-field="${esc(f)}">${esc(f)}</button>`).join('')}
          </div>

          <div class="table-wrap">
            <table>
              <thead><tr><th>Root</th><th>Gloss</th><th>Semantic Field</th><th>PIE Gender Lean</th><th>Canon Status</th><th>Compound</th></tr></thead>
              <tbody id="lex-table-body"></tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    updateCompoundPreview();
    renderLexiconTable();

    stage.querySelector('#lex-search')?.addEventListener('input', (e) => {
      state.lexSearch = e.target.value;
      renderLexiconTable();
    });
    stage.querySelector('#lex-canon-only')?.addEventListener('change', (e) => {
      state.lexCanonOnly = e.target.checked;
      renderLexiconTable();
    });
    stage.querySelectorAll('[data-lex-field]').forEach((b) => {
      b.addEventListener('click', () => {
        state.lexField = b.dataset.lexField;
        stage.querySelectorAll('[data-lex-field]').forEach((x) => x.classList.toggle('primary', x.dataset.lexField === state.lexField));
        renderLexiconTable();
      });
    });
  }

  // =========================================================================
  // TAB 4: SAVED NPC & PLACE ROSTER (EDITABLE NOTES + EXPORT + SURVIVOR JUMP)
  // =========================================================================
  function renderRosterView(stage) {
    const filtered = state.saved.filter((item) => state.rosterFilter === 'all' || item.kind === state.rosterFilter);

    stage.innerHTML = `
      <div class="card card-drorn stack">
        <div class="card-header">
          <div>
            <h3>Saved NPC &amp; Place Roster</h3>
            <div class="muted">Privately saved in your browser. Add table notes, export Markdown/JSON, or send any person straight into Folio IV's Guided Creator.</div>
          </div>
          <div class="row" style="gap:0.35rem;">
            <button class="sm accent" id="btn-copy-roster-md">Copy Markdown</button>
            <button class="sm" id="btn-export-roster">Export .json</button>
            <label class="btn sm" style="cursor:pointer;">Import .json <input type="file" id="inp-import-roster" accept=".json" style="display:none;" /></label>
            ${state.saved.length ? `<button class="sm danger" id="btn-clear-roster">Clear All</button>` : ''}
          </div>
        </div>

        <div class="row" style="gap:0.35rem;">
          <button class="sm ${state.rosterFilter === 'all' ? 'primary' : ''}" data-rf="all">All (${state.saved.length})</button>
          <button class="sm ${state.rosterFilter === 'person' ? 'primary' : ''}" data-rf="person">Persons (${state.saved.filter((x) => x.kind !== 'place').length})</button>
          <button class="sm ${state.rosterFilter === 'place' ? 'primary' : ''}" data-rf="place">Places (${state.saved.filter((x) => x.kind === 'place').length})</button>
        </div>

        ${filtered.length ? `
          <div class="stack" style="gap:0.55rem;">
            ${filtered.map((item) => `
              <div class="inline-panel stack" style="gap:0.4rem; border-left:3px solid ${item.kind === 'place' ? 'var(--teal-bright)' : 'var(--gold)'};">
                <div class="row space-between">
                  <div class="row" style="gap:0.45rem;">
                    <strong style="font-family:var(--font-heading); font-size:1.18rem; color:var(--gold-bright);">${esc(item.name)}</strong>
                    <span class="badge">${item.kind === 'place' ? 'Place' : 'Person'}</span>
                    <span class="badge warn">${esc(item.tongue)}</span>
                  </div>
                  <div class="row" style="gap:0.3rem;">
                    <button class="sm" data-roster-copy="${esc(item.id)}">Copy</button>
                    ${item.kind !== 'place' ? `<button class="sm primary" data-roster-surv="${esc(item.id)}">Create Survivor →</button>` : ''}
                    <button class="sm danger" data-roster-del="${esc(item.id)}">✕</button>
                  </div>
                </div>
                <input data-roster-note="${esc(item.id)}" value="${esc(item.note)}" placeholder="Add occupation, faction, tavern, or TT note..." style="font-size:0.84rem;" />
              </div>
            `).join('')}
          </div>
        ` : `<div class="muted" style="padding:1rem 0;">No saved names yet — click <strong>★ Save</strong> on any forged person or place in The Anvil or Compound Builder.</div>`}
      </div>
    `;

    stage.querySelectorAll('[data-rf]').forEach((b) => {
      b.addEventListener('click', () => {
        state.rosterFilter = b.dataset.rf;
        renderRosterView(stage);
      });
    });

    stage.querySelectorAll('[data-roster-note]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const entry = state.saved.find((x) => x.id === inp.dataset.rosterNote);
        if (entry) {
          entry.note = e.target.value;
          persistRoster();
        }
      });
    });

    stage.querySelectorAll('[data-roster-copy]').forEach((b) => {
      b.addEventListener('click', () => {
        const entry = state.saved.find((x) => x.id === b.dataset.rosterCopy);
        if (entry) copyText(entry.name);
      });
    });

    stage.querySelectorAll('[data-roster-surv]').forEach((b) => {
      b.addEventListener('click', () => {
        const entry = state.saved.find((x) => x.id === b.dataset.rosterSurv);
        if (entry) sendToSurvivorCreator(entry.name, entry.tongue);
      });
    });

    stage.querySelectorAll('[data-roster-del]').forEach((b) => {
      b.addEventListener('click', () => {
        state.saved = state.saved.filter((x) => x.id !== b.dataset.rosterDel);
        persistRoster();
        renderRosterView(stage);
      });
    });

    stage.querySelector('#btn-copy-roster-md')?.addEventListener('click', () => {
      const md = state.saved.map((s) => `- **${s.name}** _(${s.kind}, ${s.tongue})_${s.note ? ` — ${s.note}` : ''}`).join('\n');
      copyText(md || '(Empty roster)', 'Markdown roster');
    });

    stage.querySelector('#btn-export-roster')?.addEventListener('click', () => {
      host.exportJson('hildarar_name_roster.json', state.saved);
      host.toast(`Exported ${state.saved.length} saved names.`, 'ok');
    });

    stage.querySelector('#inp-import-roster')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        if (Array.isArray(parsed)) {
          state.saved = [...parsed, ...state.saved];
          persistRoster();
          host.toast(`Imported ${parsed.length} roster entries.`, 'ok');
          renderRosterView(stage);
        }
      } catch (err) {
        host.toast(`Import failed: ${esc(err.message)}`, 'danger');
      }
    });

    stage.querySelector('#btn-clear-roster')?.addEventListener('click', () => {
      state.saved = [];
      persistRoster();
      renderRosterView(stage);
    });
  }

  // =========================================================================
  // PERSISTENT FOLIO SHELL
  // =========================================================================
  function renderView() {
    root.querySelectorAll('[data-nf-view]').forEach((b) => {
      b.classList.toggle('primary', b.dataset.nfView === state.view);
    });
    const stage = root.querySelector('#nf-stage');
    if (!stage) return;
    if (state.view === 'lab') renderLabView(stage);
    else if (state.view === 'lexicon') renderLexiconView(stage);
    else if (state.view === 'roster') renderRosterView(stage);
    else renderAnvilView(stage);
  }

  function renderShell() {
    root.innerHTML = `
      <div class="stack">
        <div class="folio-header">
          <div>
            <div class="eyebrow">Folio III · Tongues Guideline v0.8 &amp; Pol's Phonological Forge</div>
            <h2>The Name Forge of Hildarar</h2>
          </div>
          <span class="badge warn">86 Roots · 8 Tongues · 7 Sub-Accents</span>
        </div>

        <div class="row space-between ct-subnav">
          <div class="row" style="gap:0.4rem;">
            <button class="sm ${state.view === 'anvil' ? 'primary' : ''}" data-nf-view="anvil">I. The Anvil (Forge)</button>
            <button class="sm ${state.view === 'lab' ? 'primary' : ''}" data-nf-view="lab">II. Live Phonology Lab &amp; Checkers</button>
            <button class="sm ${state.view === 'lexicon' ? 'primary' : ''}" data-nf-view="lexicon">III. 86-Root Lexicon &amp; Compounder</button>
            <button class="sm ${state.view === 'roster' ? 'primary' : ''}" data-nf-view="roster">IV. Saved Roster (<span id="nf-roster-tab-count">${state.saved.length}</span>)</button>
          </div>
          <span class="muted" style="font-size:0.78rem;">Names drawn through the chain of tongues — from harsh Old roots to the worn speech of the South.</span>
        </div>

        <div id="nf-stage"></div>
      </div>
    `;

    root.querySelectorAll('[data-nf-view]').forEach((b) => {
      b.addEventListener('click', () => {
        state.view = b.dataset.nfView;
        renderView();
      });
    });

    renderView();
  }

  renderShell();
  return () => {};
}
