// Tool 6: Sacred Decks (All 50 Cards, 6 Editions) & Fortune-Telling (Laying of Fate + Gods Rolls)
// Upgrades elder-gods-cards_final.html + all 6 DECKS/ files

import { rollDie } from '../core/dice.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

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
          subtitle: `${g.domain}`,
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
        title: `10 · ${g.name}`,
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
    // Fisher-Yates shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    state.drawn = spread.positions.map((pos, i) => ({
      position: pos,
      card: pool[i],
      reversed: Math.random() < 0.25,
    }));
  }

  function rollGodsDice() {
    const names = [...data.gods.map((g) => ({ id: g.id, name: g.name, color: g.color })), { id: 'wanderer', name: 'The Wanderer', color: '#5c5347' }];
    const dice = names.map((n) => ({ ...n, val: rollDie(6) }));
    const sorted = [...dice].sort((a, b) => a.val - b.val);
    const activeGods = sorted.filter((d) => d.id !== 'wanderer' && d.val <= 2);
    const evens = dice.filter((d) => d.val % 2 === 0).length;
    const matchedRelations = [];
    for (const rel of data.relations) {
      const d1 = dice.find((d) => d.id === rel.pair[0]);
      const d2 = dice.find((d) => d.id === rel.pair[1]);
      if (d1 && d2 && d1.val <= 2 && d2.val <= 2) matchedRelations.push(rel.meaning);
    }
    state.godsRoll = { dice, activeGods, evens, matchedRelations };
  }

  function render() {
    const ed = data.editions.find((e) => e.id === state.editionId) || data.editions[0];
    const fullDeck = buildFullDeck(ed);
    const gallery = state.filterGod === 'all' ? fullDeck : fullDeck.filter((c) => c.god.id === state.filterGod);

    root.innerHTML = `
      <div class="stack">
        <!-- FORTUNE TELLING & LAYING OF FATE -->
        <div class="card card-drorn stack">
          <div class="card-header">
            <div>
              <h2>Sacred Cards of the Elder Gods &amp; Laying of Fate</h2>
              <div class="muted">50 Canonical Cards across all 6 Deck Editions · ${esc(ed.desc)}</div>
            </div>
            <div class="row">
              <select id="sd-edition">
                ${data.editions.map((e) => `<option value="${e.id}" ${e.id === state.editionId ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}
              </select>
              <select id="sd-spread">
                ${data.spreads.map((s) => `<option value="${s.id}" ${s.id === state.spreadId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
              </select>
              <button class="primary" id="btn-draw-spread">Shuffle &amp; Lay Fate</button>
            </div>
          </div>

          ${state.drawn.length ? `
            <div class="grid-3">
              ${state.drawn.map((slot) => `
                <div class="card" style="background:${slot.card.god.bg}; color:${slot.card.god.fg}; border:2px solid ${slot.card.god.color};">
                  <div class="row space-between" style="font-size:0.75rem; text-transform:uppercase; opacity:0.85;">
                    <span>${esc(slot.position)}</span>
                    <span>${slot.reversed ? 'Inverted' : 'Upright'}</span>
                  </div>
                  <h3 style="color:${slot.card.god.color}; margin-top:0.35rem;">${esc(slot.card.title)}</h3>
                  <div style="font-size:0.8rem; opacity:0.9;">${esc(slot.card.subtitle)}</div>
                  <p style="font-family:var(--serif); font-style:italic; font-size:0.88rem; margin:0.5rem 0 0;">${esc(slot.card.omen)}</p>
                  ${slot.card.dreamPlace && (state.editionId === 'dreamer' || state.editionId === 'stargazer') ? `<div style="font-size:0.76rem; margin-top:0.35rem; opacity:0.85;">Dreamland: <strong>${esc(slot.card.dreamPlace)}</strong></div>` : ''}
                </div>
              `).join('')}
            </div>
          ` : '<div class="muted">Choose a Deck Edition and Spread, then click <strong>Shuffle &amp; Lay Fate</strong>.</div>'}
        </div>

        <!-- GODS ROLLS (6d6 IN DRAWN CIRCLE) -->
        <div class="card card-hakkak stack">
          <div class="card-header">
            <div>
              <h3>Gods Rolls (6d6 in Drawn Circle)</h3>
              <div class="muted">Low (1–2) = active God · High (5–6) = distant · Even = easy / Odd = hard · &lt;3 Yes / &gt;3 No</div>
            </div>
            <button class="accent" id="btn-gods-roll">Cast the 6 Dice</button>
          </div>
          ${state.godsRoll ? `
            <div class="stat-grid">
              ${state.godsRoll.dice.map((d) => `
                <div class="stat-box" style="border-top:3px solid ${d.color};">
                  <div class="lbl">${esc(d.name)}</div>
                  <div class="val">${d.val}</div>
                  <div class="muted" style="font-size:0.7rem;">${d.val <= 2 ? 'Active / Yes' : d.val >= 5 ? 'Distant / No' : 'Middle'} · ${d.val % 2 === 0 ? 'Even' : 'Odd'}</div>
                </div>
              `).join('')}
            </div>
            ${state.godsRoll.matchedRelations.length ? state.godsRoll.matchedRelations.map((m) => `<div class="alert ${m.includes('DOOM') ? 'danger' : 'warn'}"><strong>Active Pair Omen:</strong> ${esc(m)}</div>`).join('') : '<div class="muted">No dual active God-pair (both ≤ 2) triggered this cast.</div>'}
          ` : '<div class="muted">Cast 6d6 (5 Elder Gods + 1 Wanderer) to read divine influence.</div>'}
        </div>

        <!-- COMPLETE 50-CARD GALLERY -->
        <div class="card stack">
          <div class="card-header">
            <h3>Full 50-Card Catalog (${esc(ed.name)})</h3>
            <div class="row">
              <button class="sm ${state.filterGod === 'all' ? 'primary' : ''}" data-fgod="all">All (50)</button>
              ${data.gods.map((g) => `<button class="sm ${state.filterGod === g.id ? 'primary' : ''}" data-fgod="${g.id}" style="border-bottom:3px solid ${g.color};">${esc(g.name)}</button>`).join('')}
            </div>
          </div>
          <div class="grid-3">
            ${gallery.map((c) => `
              <div style="padding:0.55rem; border-radius:3px; background:${c.god.bg}; color:${c.god.fg}; border:1px solid ${c.god.color}; font-size:0.82rem;">
                <div class="row space-between">
                  <strong style="color:${c.god.color};">${esc(c.title)}</strong>
                  <span style="font-size:0.7rem; opacity:0.8;">${esc(c.kind)}</span>
                </div>
                <div style="opacity:0.9; margin-top:0.2rem;">${esc(c.omen)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    root.querySelector('#sd-edition')?.addEventListener('change', (e) => { state.editionId = e.target.value; render(); });
    root.querySelector('#sd-spread')?.addEventListener('change', (e) => { state.spreadId = e.target.value; render(); });
    root.querySelector('#btn-draw-spread')?.addEventListener('click', () => { drawSpread(); render(); });
    root.querySelector('#btn-gods-roll')?.addEventListener('click', () => { rollGodsDice(); render(); });
    root.querySelectorAll('[data-fgod]').forEach((b) => {
      b.addEventListener('click', () => { state.filterGod = b.dataset.fgod; render(); });
    });
  }

  render();
  return () => {};
}
