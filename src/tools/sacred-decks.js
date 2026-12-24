// Tool 6 (v1.1): Sacred Decks (All 50 Cards, 6 Editions, SVG Sigils) & Fortune-Telling

import { rollDie } from '../core/dice.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function godSigilSvg(godId, color) {
  if (godId === 'hakkak') {
    return `<svg width="26" height="26" viewBox="0 0 28 28"><line x1="3" y1="21" x2="25" y2="21" stroke="${color}" stroke-width="2"/><path d="M14 21 L14 7 Q14 4 17 4 Q19 4 19 6" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  if (godId === 'rakmond') {
    return `<svg width="26" height="26" viewBox="0 0 28 28"><path d="M3 14 Q14 5 25 14 Q14 23 3 14 Z" fill="none" stroke="${color}" stroke-width="2"/><circle cx="14" cy="14" r="3.5" fill="${color}"/></svg>`;
  }
  if (godId === 'itrax') {
    return `<svg width="26" height="26" viewBox="0 0 28 28"><path d="M14 3 C17 9 20 11 19 18 C18 22 16 24 14 24 C12 24 10 22 9 18 C8 11 11 9 14 3 Z" fill="none" stroke="${color}" stroke-width="2"/><path d="M9 12 C6 15 6 20 10 22 M19 12 C22 15 22 20 18 22" fill="none" stroke="${color}" stroke-width="1.6"/></svg>`;
  }
  if (godId === 'runsdar') {
    return `<svg width="26" height="26" viewBox="0 0 28 28"><circle cx="14" cy="9" r="3.5" fill="none" stroke="${color}" stroke-width="1.8"/><circle cx="14" cy="19" r="3.5" fill="none" stroke="${color}" stroke-width="1.8"/><circle cx="9" cy="14" r="3.5" fill="none" stroke="${color}" stroke-width="1.8"/><circle cx="19" cy="14" r="3.5" fill="none" stroke="${color}" stroke-width="1.8"/></svg>`;
  }
  return `<svg width="26" height="26" viewBox="0 0 28 28"><path d="M3 14 Q14 6 25 14 Q14 22 3 14 Z" fill="none" stroke="${color}" stroke-width="1.8"/><path d="M15 10 A4.5 4.5 0 1 0 15 18 A3.2 3.2 0 1 1 15 10 Z" fill="${color}"/></svg>`;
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
    const names = [...data.gods.map((g) => ({ id: g.id, name: g.name, color: g.color })), { id: 'wanderer', name: 'The Wanderer', color: '#5c5347' }];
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
        <div class="card card-drorn stack">
          <div class="card-header">
            <div>
              <h2>Sacred Cards of the Elder Gods &amp; Laying of Fate</h2>
              <div class="muted">50 Canonical Cards across ${data.editions.length} Deck Editions · ${esc(ed.desc)}</div>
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
                <div class="sacred-card" style="background:${slot.card.god.bg}; color:${slot.card.god.fg}; border:2px solid ${slot.card.god.color};">
                  <div>
                    <div class="row space-between" style="font-size:0.72rem; text-transform:uppercase; opacity:0.85;">
                      <span>${esc(slot.position)}</span>
                      <span>${slot.reversed ? 'Inverted' : 'Upright'}</span>
                    </div>
                    <div class="row space-between" style="margin-top:0.4rem;">
                      <h3 style="color:${slot.card.god.color}; margin:0;">${esc(slot.card.title)}</h3>
                      ${godSigilSvg(slot.card.god.id, slot.card.god.color)}
                    </div>
                    <div style="font-size:0.78rem; opacity:0.85; margin-top:0.15rem;">${esc(slot.card.subtitle)}</div>
                  </div>
                  <div>
                    <p style="font-family:var(--serif); font-style:italic; font-size:0.88rem; margin:0.6rem 0 0;">${esc(slot.card.omen)}</p>
                    ${slot.card.dreamPlace && (state.editionId === 'dreamer' || state.editionId === 'stargazer') ? `<div style="font-size:0.75rem; margin-top:0.35rem; opacity:0.85;">Dreamland: <strong>${esc(slot.card.dreamPlace)}</strong></div>` : ''}
                  </div>
                </div>
              `).join('')}
            </div>
          ` : '<div class="muted">Choose a Deck Edition and Spread, then click <strong>Shuffle &amp; Lay Fate</strong>.</div>'}
        </div>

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
              <div style="padding:0.6rem; border-radius:4px; background:${c.god.bg}; color:${c.god.fg}; border:1px solid ${c.god.color}; font-size:0.82rem;">
                <div class="row space-between">
                  <strong style="color:${c.god.color};">${esc(c.title)}</strong>
                  ${godSigilSvg(c.god.id, c.god.color)}
                </div>
                <div style="opacity:0.9; margin-top:0.25rem;">${esc(c.omen)}</div>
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
