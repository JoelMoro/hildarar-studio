// Tool 6 (v0.10): Sacred Decks (Dark-Gilt Tarot Proportions, 50 Cards, 5+ Editions, Gods Rolls)

import { rollDie } from '../core/dice.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function godSigilSvg(godId, color, size = 48) {
  if (godId === 'hakkak') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 28 28"><line x1="3" y1="21" x2="25" y2="21" stroke="${color}" stroke-width="1.8"/><path d="M14 21 L14 7 Q14 4 17 4 Q19 4 19 6" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/><circle cx="14" cy="21" r="1.6" fill="${color}"/></svg>`;
  }
  if (godId === 'rakmond') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 28 28"><path d="M3 14 Q14 5 25 14 Q14 23 3 14 Z" fill="none" stroke="${color}" stroke-width="1.8"/><circle cx="14" cy="14" r="3.6" fill="${color}"/><circle cx="14" cy="14" r="6.5" fill="none" stroke="${color}" stroke-width="0.7" stroke-dasharray="2,2"/></svg>`;
  }
  if (godId === 'itrax') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 28 28"><path d="M14 3 C17 9 20 11 19 18 C18 22 16 24 14 24 C12 24 10 22 9 18 C8 11 11 9 14 3 Z" fill="none" stroke="${color}" stroke-width="1.8"/><path d="M9 12 C6 15 6 20 10 22 M19 12 C22 15 22 20 18 22" fill="none" stroke="${color}" stroke-width="1.4"/></svg>`;
  }
  if (godId === 'runsdar') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 28 28"><circle cx="14" cy="9" r="3.5" fill="none" stroke="${color}" stroke-width="1.6"/><circle cx="14" cy="19" r="3.5" fill="none" stroke="${color}" stroke-width="1.6"/><circle cx="9" cy="14" r="3.5" fill="none" stroke="${color}" stroke-width="1.6"/><circle cx="19" cy="14" r="3.5" fill="none" stroke="${color}" stroke-width="1.6"/><circle cx="14" cy="14" r="1.6" fill="${color}"/></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 28 28"><path d="M3 14 Q14 6 25 14 Q14 22 3 14 Z" fill="none" stroke="${color}" stroke-width="1.6"/><path d="M15 10 A4.5 4.5 0 1 0 15 18 A3.2 3.2 0 1 1 15 10 Z" fill="${color}"/></svg>`;
}

// Luminous jewel-toned twilight palette for each Elder God (rich, mysterious, never murky black)
const GOD_DARK_THEME = {
  itrax: { bg: 'radial-gradient(circle at 50% 30%, #4a1e18 0%, #241213 100%)', border: '#d95a45', accent: '#f5927f' },
  rakmond: { bg: 'radial-gradient(circle at 50% 30%, #193b54 0%, #112233 100%)', border: '#38b2d1', accent: '#8ee2f5' },
  runsdar: { bg: 'radial-gradient(circle at 50% 30%, #1c4430 0%, #11261d 100%)', border: '#4db87e', accent: '#9ae6bc' },
  hakkak: { bg: 'radial-gradient(circle at 50% 30%, #44351c 0%, #211c16 100%)', border: '#d4ac63', accent: '#f3d99d' },
  drorn: { bg: 'radial-gradient(circle at 50% 30%, #342354 0%, #1a152e 100%)', border: '#a386e8', accent: '#d2c0fa' },
  drornrukja: { bg: 'radial-gradient(circle at 50% 30%, #342354 0%, #1a152e 100%)', border: '#a386e8', accent: '#d2c0fa' },
};

export function mountSacredDecks(root, host) {
  const data = host.data.sacredDecks || { editions: [], gods: [], relations: [], spreads: [] };

  const state = {
    editionId: 'standard',
    spreadId: 'circle5',
    drawn: [],
    godsRoll: null,
    filterGod: 'all',
  };

  function buildFullDeck(edition) {
    const minorSuit = edition?.minorSuit || 'Sun';
    const deck = [];
    for (const g of data.gods) {
      for (const n of ['I', 'II', 'III', 'IV']) {
        deck.push({
          id: `${g.id}-${n}`,
          god: g,
          kind: 'Minor',
          title: `${minorSuit} ${n} of ${g.name}`,
          subtitle: g.domain,
          omen: `Lesser aspect of ${g.name} (${g.season}).`,
          dreamPlace: '',
        });
      }
      for (const w of g.wardens) {
        deck.push({
          id: `${g.id}-w${w.num}`,
          god: g,
          kind: 'Warden',
          title: `${w.num} · ${w.name}`,
          subtitle: `Warden of ${g.name}`,
          omen: w.omen,
          dreamPlace: w.dreamPlace,
        });
      }
      deck.push({
        id: `${g.id}-god`,
        god: g,
        kind: 'Elder God',
        title: `X · ${g.name}`,
        subtitle: g.sigil,
        omen: `“${g.motto}”`,
        dreamPlace: '',
      });
    }
    return deck;
  }

  function drawSpread() {
    const ed = data.editions.find((e) => e.id === state.editionId) || data.editions[0];
    const spread = data.spreads.find((s) => s.id === state.spreadId) || data.spreads[0];
    let pool = buildFullDeck(ed);
    if (!spread.allowSuns) pool = pool.filter((c) => c.kind !== 'Minor');
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    state.drawn = spread.positions.map((pos, i) => ({
      position: pos,
      card: pool[i],
      reversed: Math.random() < 0.25,
    }));
    host.toast(`Laid ${spread.name} (${ed.name}).`, 'ok');
  }

  function rollGodsDice() {
    const names = [...data.gods.map((g) => ({ id: g.id, name: g.name, color: (GOD_DARK_THEME[g.id]?.accent || g.color) })), { id: 'wanderer', name: 'The Wanderer', color: '#9c8f7a' }];
    const dice = names.map((n) => ({ ...n, val: rollDie(6) }));
    const matchedRelations = [];
    for (const rel of data.relations) {
      const d1 = dice.find((d) => d.id === rel.pair[0]);
      const d2 = dice.find((d) => d.id === rel.pair[1]);
      if (d1 && d2 && d1.val <= 2 && d2.val <= 2) matchedRelations.push(rel.meaning);
    }
    state.godsRoll = { dice, matchedRelations };
    host.toast(matchedRelations.some((m) => m.includes('DOOM')) ? 'Hakkak & Drornruk\'ja align — DOOM!' : 'Cast the 6 Elder Dice.', matchedRelations.some((m) => m.includes('DOOM')) ? 'danger' : 'ok');
  }

  function render() {
    const ed = data.editions.find((e) => e.id === state.editionId) || data.editions[0];
    const fullDeck = buildFullDeck(ed);
    const gallery = state.filterGod === 'all' ? fullDeck : fullDeck.filter((c) => c.god.id === state.filterGod);

    root.innerHTML = `
      <div class="stack">
        <div class="folio-header">
          <div>
            <div class="eyebrow">Folio IX · Fortune-Telling &amp; The Five Elder Gods</div>
            <h2>Sacred Decks &amp; Laying of Fate</h2>
          </div>
          <div class="row">
            <select id="sd-edition">
              ${data.editions.map((e) => `<option value="${e.id}" ${e.id === state.editionId ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}
            </select>
            <select id="sd-spread">
              ${data.spreads.map((s) => `<option value="${s.id}" ${s.id === state.spreadId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
            </select>
            <button class="primary" id="btn-draw-spread">Shuffle &amp; Lay Fate</button>
            ${state.drawn.length ? `<button class="sm accent" id="btn-copy-spread">Copy Reading</button>` : ''}
          </div>
        </div>

        <div class="card card-drorn stack">
          <div class="row space-between">
            <span class="muted">${esc(ed.desc)}</span>
            <span class="badge">50 Canonical Cards · ${data.editions.length} Editions</span>
          </div>

          ${state.drawn.length ? `
            <div class="sacred-spread-grid">
              ${state.drawn.map((slot) => {
                const th = GOD_DARK_THEME[slot.card.god.id] || GOD_DARK_THEME.hakkak;
                return `
                  <div class="sacred-card ${slot.reversed ? 'is-reversed' : ''}" style="background:${th.bg}; color:${th.accent}; border:1px solid ${th.border};">
                    <div style="text-align:center;">
                      <div class="row space-between" style="font-family:var(--font-display); font-size:0.62rem; letter-spacing:0.14em; text-transform:uppercase; color:var(--text-muted);">
                        <span>${esc(slot.position)}</span>
                        <span style="color:${slot.reversed ? '#f09585' : th.accent};">${slot.reversed ? 'Inverted' : 'Upright'}</span>
                      </div>
                      <h3 style="color:${th.accent}; margin:0.55rem 0 0.1rem; font-size:1.25rem; letter-spacing:0.03em;">${esc(slot.card.title)}</h3>
                      <div style="font-size:0.74rem; color:var(--text-muted); font-style:italic;">${esc(slot.card.subtitle)}</div>
                    </div>

                    <div class="sacred-card-sigil">
                      ${godSigilSvg(slot.card.god.id, th.accent, 58)}
                    </div>

                    <div style="text-align:center;">
                      <p style="font-family:var(--font-body); font-style:italic; font-size:0.94rem; color:var(--text-bone); margin:0; line-height:1.42;">${esc(slot.card.omen)}</p>
                      ${slot.card.dreamPlace && (state.editionId === 'dreamer' || state.editionId === 'stargazer') ? `<div style="font-size:0.74rem; margin-top:0.45rem; color:${th.accent};">Dreamland: <strong>${esc(slot.card.dreamPlace)}</strong></div>` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : '<div class="inline-panel muted" style="text-align:center; padding:1.6rem;">Choose a Deck Edition and Spread above, then press <strong>Shuffle &amp; Lay Fate</strong> to draw from the dark cloth.</div>'}
        </div>

        <div class="card card-hakkak stack">
          <div class="card-header">
            <div>
              <h3>Gods Rolls (6d6 in Drawn Circle)</h3>
              <div class="muted">Low (1–2) = Active God · High (5–6) = Distant · Even = Easy / Odd = Hard · &lt;3 Yes / &gt;3 No</div>
            </div>
            <button class="accent" id="btn-gods-roll">Cast the 6 Dice</button>
          </div>
          ${state.godsRoll ? `
            <div class="stat-grid">
              ${state.godsRoll.dice.map((d) => `
                <div class="stat-box" style="border-top:2px solid ${d.color};">
                  <div class="lbl">${esc(d.name)}</div>
                  <div class="val" style="color:${d.val <= 2 ? d.color : 'var(--text-bone)'};">${d.val}</div>
                  <div class="muted" style="font-size:0.7rem;">${d.val <= 2 ? 'Active / Yes' : d.val >= 5 ? 'Distant / No' : 'Middle'} · ${d.val % 2 === 0 ? 'Even' : 'Odd'}</div>
                </div>
              `).join('')}
            </div>
            ${state.godsRoll.matchedRelations.length ? state.godsRoll.matchedRelations.map((m) => `<div class="alert ${m.includes('DOOM') ? 'danger' : 'warn'}"><strong>Active Pair Omen:</strong> ${esc(m)}</div>`).join('') : '<div class="muted">No dual active God-pair (both ≤ 2) triggered this cast.</div>'}
          ` : '<div class="muted">Cast 6d6 (5 Elder Gods + 1 Wanderer) to read divine influence.</div>'}
        </div>

        <div class="card stack">
          <div class="card-header">
            <h3>Full 50-Card Grimoire (${esc(ed.name)})</h3>
            <div class="row">
              <button class="sm ${state.filterGod === 'all' ? 'primary' : ''}" data-fgod="all">All (50)</button>
              ${data.gods.map((g) => {
                const th = GOD_DARK_THEME[g.id] || GOD_DARK_THEME.hakkak;
                return `<button class="sm ${state.filterGod === g.id ? 'primary' : ''}" data-fgod="${g.id}" style="border-bottom:2px solid ${th.border};">${esc(g.name)}</button>`;
              }).join('')}
            </div>
          </div>
          <div class="grid-3">
            ${gallery.map((c) => {
              const th = GOD_DARK_THEME[c.god.id] || GOD_DARK_THEME.hakkak;
              return `
                <div style="padding:0.72rem; border-radius:1px; background:${th.bg}; color:var(--text-bone); border:1px solid ${th.border}; font-size:0.83rem;">
                  <div class="row space-between">
                    <strong style="color:${th.accent}; font-family:var(--font-heading); font-size:1.02rem;">${esc(c.title)}</strong>
                    ${godSigilSvg(c.god.id, th.accent, 24)}
                  </div>
                  <div style="color:var(--text-soft); margin-top:0.3rem; font-family:var(--font-body); font-style:italic;">${esc(c.omen)}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    root.querySelector('#sd-edition')?.addEventListener('change', (e) => { state.editionId = e.target.value; render(); });
    root.querySelector('#sd-spread')?.addEventListener('change', (e) => { state.spreadId = e.target.value; render(); });
    root.querySelector('#btn-draw-spread')?.addEventListener('click', () => { drawSpread(); render(); });
    root.querySelector('#btn-gods-roll')?.addEventListener('click', () => { rollGodsDice(); render(); });
    root.querySelector('#btn-copy-spread')?.addEventListener('click', () => {
      const md = state.drawn.map((s) => `- **${s.position}:** ${s.card.title} (${s.reversed ? 'Inverted' : 'Upright'}) — ${s.card.omen}`).join('\n');
      navigator.clipboard?.writeText(md).catch(() => {});
      host.toast('Copied reading as Markdown.', 'ok');
    });
    root.querySelectorAll('[data-fgod]').forEach((b) => {
      b.addEventListener('click', () => { state.filterGod = b.dataset.fgod; render(); });
    });
  }

  render();
  return () => {};
}
