// Tool 3 (Pre-Release v0.18 — Wave 1 Naval Combat V2 Complete Command Table):
// Bounded Midnight Torean Chart + Hazard Painter + Dead Calm/Night · Oar-Raking · Spur/Ram + Auto-Apply
// Fleet-Aware Volleys (5-9 Men, Head of Shooters, Quicklime, Lashed Line, Crit Fail) · Sea Weapons
// Part VII Boarding & 5-Turn Group Exchange (Rail Frontage, §7.2 Height, Consecutive Wins) · Step 8 Damage Control · Morale · Gray Sails

import { roll3d6, evaluate3d6, evaluateQuickContest } from '../core/dice.js';
import { calculateNavalGift } from '../core/gift.js';
import {
  HEX_DIRS,
  stepHex,
  isInsideHexGrid,
  hexDistance,
  computeEffectiveShipStats,
  resolveOarRake,
  resolveImpact,
  resolveHazardCollision,
  resolveVolley,
  resolveBoardingExchange,
} from '../core/naval.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const HEX_SIZE = 34;
const COLS = 8;
const ROWS = 5;

const HAZARD_META = {
  sandbank: { label: 'Sandbank', fill: '#574e34', stroke: '#c8aa6e', sym: '≈' },
  beach: { label: 'Beach', fill: '#6e5c3e', stroke: '#e8d5a8', sym: '▤' },
  reef: { label: 'Reef (Imp 6)', fill: '#4b2a34', stroke: '#d66853', sym: '▲' },
  cliff: { label: 'Cliff (Imp 8)', fill: '#2c2529', stroke: '#c94b36', sym: '⛰' },
};

function axialToPixel(q, r) {
  const x = 58 + HEX_SIZE * (1.5 * q);
  const y = 55 + HEX_SIZE * (Math.sqrt(3) * (r + q / 2));
  return { x, y };
}

function hexPolygonPoints(cx, cy, size) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const rad = (Math.PI / 180) * (60 * i);
    pts.push(`${(cx + size * Math.cos(rad)).toFixed(1)},${(cy + size * Math.sin(rad)).toFixed(1)}`);
  }
  return pts.join(' ');
}

export function mountNavalCombat(root, host) {
  const navalData = host.data.shipsV2 || { ships: [], skyRatings: [], roundSteps: [], seaWeapons: [], pcStations: [], openingEdges: [] };
  const templates = navalData.ships;

  function makeShipInstance(templateId, name, side, q, r, facing, extraSoldiers = 0) {
    const t = templates.find((s) => s.id === templateId) || templates[3];
    const soldiers = t.crew.soldiers + extraSoldiers;
    const deckhands = t.crew.deckhands;
    return {
      id: `ship-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      templateId: t.id,
      name,
      side,
      drive: t.drive,
      board: t.board,
      castleBoard: t.castleBoard,
      speed: t.speed,
      handling: t.handling,
      hull: t.hull,
      impact: t.impact,
      bowType: t.bowType,
      shallowDraft: Boolean(t.shallowDraft),
      crewTotal: t.crew.total + extraSoldiers,
      crewNeeded: t.crew.needed,
      crewAtOarsOrSails: t.crew.needed,
      soldiers,
      initialSoldiers: soldiers,
      deckhands,
      initialDeckhands: deckhands,
      initialCombatCrew: soldiers + deckhands,
      railFrontage: t.crew.railFrontage,
      q,
      r,
      facing,
      posture: 'Maneuver',
      seafarer: 12,
      leadership: 12,
      giftBonus: 0,
      giftImpactBonus: 0,
      commanderBonus: 0,
      initMos: null,
      sprintRounds: 0,
      leaks: 0,
      oarPenalty: 0,
      fireStage: 0,
      boltRounds: t.id === 'war_galley' || t.id === 'cog' || soldiers > 0 ? 4 : 0,
      quicklimeRounds: 0,
      soapRounds: 0,
      moraleFailures: 0,
      hullOpen: false,
      sailBurned: false,
      captainFallen: false,
      lashedLine: false,
      grappledLocked: false,
      aground: false,
      rowersCommitted: false,
    };
  }

  function createDefaultState() {
    const ships = [
      makeShipInstance('war_galley', 'Santa Eulàlia (Galley)', 'ally', 1, 2, 2),
      makeShipInstance('round_merchant', 'La Paludenca (Merchant)', 'ally', 2, 2, 1, 6),
      makeShipInstance('fast_raider', 'Corsair Lleny I', 'foe', 6, 0, 5),
      makeShipInstance('penteconter', 'Iron Beak (Penteconter)', 'foe', 5, 1, 4),
    ];
    return {
      view: 'chart', // 'chart' | 'combat' | 'boarding' | 'ref'
      round: 1,
      step: 1,
      skyRating: 4,
      deadCalm: false,
      isNight: false,
      windDir: 2,
      windNote: 'Steady Torean breeze.',
      paintMode: 'move', // 'move' | 'sandbank' | 'beach' | 'reef' | 'cliff' | 'clear'
      hazards: { '3,0': 'sandbank', '4,-1': 'reef' },
      selectedShipId: ships[0].id,
      ships,
      // Combat & Boarding interactive state
      attId: ships[0].id,
      defId: ships[2].id,
      impactResult: null,
      rakeResult: null,
      volleyResult: null,
      weaponResult: '',
      giftResult: null,
      hazardResult: '',
      // Boarding state
      boardAttId: ships[0].id,
      boardDefId: ships[2].id,
      boardHooks: 1,
      boardSpur: false,
      boardAboard: false,
      boardConsecWins: 0,
      boardAttPc: 0,
      boardDefPc: 0,
      boardResult: null,
      // Step 8 / Night / Opening Edge
      dcResult: '',
      moraleResult: '',
      graySailResult: '',
      openingResult: '',
    };
  }

  function createPalusWorkedExample() {
    const galley = makeShipInstance('war_galley', 'Sinazo War Galley', 'ally', 2, 1, 2);
    galley.posture = 'Full Speed';
    galley.seafarer = 12;
    const cog = makeShipInstance('cog', 'SouthEast Cog', 'foe', 3, 1, 2, 10);
    cog.posture = 'Maneuver';
    cog.seafarer = 11;
    return {
      ...createDefaultState(),
      skyRating: 3,
      windDir: 2,
      windNote: 'Worked Example (NAVAL_COMBAT_V2): Palus Shoals, 3422 ATG — Sky 3 Veiled.',
      hazards: { '2,2': 'sandbank', '4,1': 'sandbank' },
      selectedShipId: galley.id,
      attId: galley.id,
      defId: cog.id,
      boardAttId: galley.id,
      boardDefId: cog.id,
      ships: [galley, cog],
    };
  }

  let state = host.loadState(host.keys.navalState, null);
  if (!state || !Array.isArray(state.ships) || !state.ships.length) {
    state = createDefaultState();
  }
  // Normalize older v0.10 saved states gracefully
  if (!state.view) state.view = 'chart';
  if (!state.hazards) state.hazards = {};
  if (!state.paintMode) state.paintMode = 'move';
  state.ships.forEach((s) => {
    if (s.initialSoldiers == null) s.initialSoldiers = s.soldiers || 0;
    if (s.initialDeckhands == null) s.initialDeckhands = s.deckhands || 0;
    if (s.initialCombatCrew == null) s.initialCombatCrew = s.initialSoldiers + s.initialDeckhands;
    if (s.oarPenalty == null) s.oarPenalty = (s.damagedOarBanks || 0) * 2;
    if (s.boltRounds == null) s.boltRounds = 4;
    if (s.leadership == null) s.leadership = 12;
    if (s.moraleFailures == null) s.moraleFailures = 0;
  });

  function save() {
    host.saveState(host.keys.navalState, state);
  }

  function applyCasualtiesToShip(ship, count) {
    let rem = Math.max(0, Number(count) || 0);
    // Free hands fall first (deckhands before armored soldiers if mixed, per §6.4)
    const dhLoss = Math.min(ship.deckhands, rem);
    ship.deckhands -= dhLoss;
    rem -= dhLoss;
    const solLoss = Math.min(ship.soldiers, rem);
    ship.soldiers -= solLoss;
    rem -= solLoss;
    if (rem > 0) {
      ship.crewAtOarsOrSails = Math.max(0, (ship.crewAtOarsOrSails ?? ship.crewNeeded) - rem);
    }
  }

  function getShip(id) {
    return state.ships.find((s) => s.id === id) || state.ships[0] || null;
  }

  function render() {
    save();
    const sky = navalData.skyRatings.find((s) => s.rating === state.skyRating) || navalData.skyRatings[0];
    const wind = HEX_DIRS[state.windDir];
    const anyNightFire = state.isNight && state.ships.some((s) => s.fireStage > 0 || s.sailBurned);

    root.innerHTML = `
      <div class="stack">
        <div class="folio-header">
          <div>
            <div class="eyebrow">Folio VI · Naval Combat V2 (Audit Revision, 23 Dec 2026)</div>
            <h2>Torean Sea Command Table</h2>
          </div>
          <div class="row" style="gap:0.35rem;">
            <span class="badge warn">Round ${state.round}</span>
            <button class="sm link-action" id="btn-prev-round">− Round</button>
            <button class="sm accent" id="btn-next-round">Next Round (+1)</button>
            <button class="sm link-action" id="btn-load-example" title="Load NAVAL_COMBAT_V2 Worked Example">Palus Example</button>
            <button class="sm link-action" id="btn-reset-naval">Reset</button>
          </div>
        </div>

        <!-- SUB-VIEW TABS -->
        <div class="row space-between" style="align-items:flex-end; gap:0.6rem; border-bottom:1px solid var(--line-subtle);">
          <div class="tabs" style="border-bottom:0; margin-bottom:0;">
            <button class="tab ${state.view === 'chart' ? 'active' : ''}" data-nv-view="chart">I. Hex Chart &amp; Fleet</button>
            <button class="tab ${state.view === 'combat' ? 'active' : ''}" data-nv-view="combat">II. Impacts, Volleys &amp; Gift</button>
            <button class="tab ${state.view === 'boarding' ? 'active' : ''}" data-nv-view="boarding">III. Boarding &amp; Morale</button>
            <button class="tab ${state.view === 'ref' ? 'active' : ''}" data-nv-view="ref">IV. Ship Reference</button>
          </div>
          <div class="row" style="gap:0.4rem; padding-bottom:0.45rem;">
            <span class="badge">Sky ${sky.rating} (${esc(sky.name)})</span>
            <span class="badge">Wind → ${wind.label}</span>
            ${state.deadCalm ? `<span class="badge warn">Dead Calm</span>` : ''}
            ${state.isNight ? `<span class="badge danger">Night</span>` : ''}
          </div>
        </div>

        ${anyNightFire ? `
          <div class="alert danger">
            <strong>PART VIII — NIGHT FIRE ALERT (GRAY SAILS!):</strong> A vessel is burning at night! Call immediately for a <code>Beast Lore</code> Gray Sail encounter roll (see Tab III).
          </div>
        ` : ''}

        <div id="nv-stage"></div>
      </div>
    `;

    root.querySelector('#btn-prev-round')?.addEventListener('click', () => { state.round = Math.max(1, state.round - 1); render(); });
    root.querySelector('#btn-next-round')?.addEventListener('click', () => {
      state.round += 1;
      state.step = 1;
      state.ships.forEach((s) => {
        s.initMos = null;
        s.giftBonus = 0;
        s.giftImpactBonus = 0;
        if (s.drive === 'Oars' && s.posture === 'Full Speed') s.sprintRounds += 1;
        if (s.quicklimeRounds > 0) s.quicklimeRounds -= 1;
        if (s.soapRounds > 0) s.soapRounds -= 1;
      });
      host.toast(`Advanced to Round ${state.round}. (Remember Step 8 unattended fires advance +1 stage!)`, 'ok');
      render();
    });
    root.querySelector('#btn-load-example')?.addEventListener('click', () => {
      state = createPalusWorkedExample();
      host.toast('Loaded Worked Example: Sinazo War Galley vs SouthEast Cog off Palus Shoals!', 'ok');
      render();
    });
    root.querySelector('#btn-reset-naval')?.addEventListener('click', () => {
      state = createDefaultState();
      host.toast('Naval battle reset to default fleet.', 'ok');
      render();
    });
    root.querySelectorAll('[data-nv-view]').forEach((b) => {
      b.addEventListener('click', () => { state.view = b.dataset.nvView; render(); });
    });

    const stage = root.querySelector('#nv-stage');
    if (state.view === 'combat') renderCombatView(stage);
    else if (state.view === 'boarding') renderBoardingView(stage);
    else if (state.view === 'ref') renderReferenceView(stage);
    else renderChartView(stage);
  }

  // =========================================================================
  // TAB 1: BOUNDED HEX CHART, HAZARD PAINTER, ROUND TRACKER & FLEET ROSTER
  // =========================================================================
  function renderChartView(stage) {
    const sky = navalData.skyRatings.find((s) => s.rating === state.skyRating) || navalData.skyRatings[0];
    const wind = HEX_DIRS[state.windDir];
    const selected = getShip(state.selectedShipId);
    const sortedInit = [...state.ships].sort((a, b) => (a.initMos ?? 999) - (b.initMos ?? 999));

    let hexSvg = '';
    for (let q = 0; q < COLS; q++) {
      for (let rOff = 0; rOff < ROWS; rOff++) {
        const r = rOff - Math.floor(q / 2);
        const key = `${q},${r}`;
        const haz = state.hazards[key];
        const hm = haz ? HAZARD_META[haz] : null;
        const { x, y } = axialToPixel(q, r);
        const isSelHex = selected && selected.q === q && selected.r === r;
        const fill = hm ? hm.fill : isSelHex ? '#2a2722' : '#181a1b';
        const stroke = isSelHex ? '#d9be8a' : hm ? hm.stroke : 'rgba(217,190,138,0.22)';
        hexSvg += `<polygon points="${hexPolygonPoints(x, y, HEX_SIZE - 1)}" fill="${fill}" stroke="${stroke}" stroke-width="${isSelHex ? 1.7 : 0.9}" data-hex-q="${q}" data-hex-r="${r}" style="cursor:pointer;" />`;
        if (hm) {
          hexSvg += `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="13" fill="${hm.stroke}" opacity="0.72" pointer-events="none">${hm.sym}</text>`;
        }
        hexSvg += `<text x="${x}" y="${y + HEX_SIZE - 8}" text-anchor="middle" font-size="7.5" fill="#827b6f" pointer-events="none">${q},${r}</text>`;
      }
    }

    // Wind Compass Rose
    hexSvg += `
      <g transform="translate(454, 40)">
        <circle cx="0" cy="0" r="25" fill="#161411" fill-opacity="0.94" stroke="#c9ad79" stroke-width="1.2" />
        <circle cx="0" cy="0" r="21" fill="none" stroke="#c9ad79" stroke-opacity="0.32" stroke-width="0.7" stroke-dasharray="2,2" />
        <text x="0" y="-13" text-anchor="middle" font-size="6.5" font-weight="700" fill="#d9be8a" letter-spacing="1">${state.deadCalm ? 'CALM' : 'WIND'}</text>
        <g transform="rotate(${wind.angleDeg})" opacity="${state.deadCalm ? '0.25' : '1'}">
          <line x1="-11" y1="0" x2="10" y2="0" stroke="#d9be8a" stroke-width="2" />
          <polygon points="15,0 8,-4.5 8,4.5" fill="#d9be8a" />
        </g>
        <text x="0" y="19" text-anchor="middle" font-size="7.5" font-weight="700" fill="#ede6d6">${wind.label}</text>
      </g>
    `;

    for (const sh of state.ships) {
      const { x, y } = axialToPixel(sh.q, sh.r);
      const dir = HEX_DIRS[sh.facing];
      const color = sh.side === 'ally' ? '#6e9975' : '#c45c4b';
      const isSel = selected && sh.id === selected.id;
      hexSvg += `
        <g transform="translate(${x},${y}) rotate(${dir.angleDeg})" data-ship-click="${sh.id}" style="cursor:pointer;">
          <polygon points="18,0 -12,-10 -8,0 -12,10" fill="${color}" stroke="${isSel ? '#d9be8a' : '#e3d9c6'}" stroke-width="${isSel ? 2.4 : 1.1}" />
          <circle cx="0" cy="0" r="2.6" fill="#11100e" />
        </g>
        <text x="${x}" y="${y - 16}" text-anchor="middle" font-size="9.2" font-weight="700" fill="#ede6d6" stroke="#11100e" stroke-width="2.8" paint-order="stroke" pointer-events="none">${esc(sh.name.replace(/\s*\([^)]*\)/, '').trim())}</text>
        ${sh.fireStage > 0 ? `<circle cx="${x + 14}" cy="${y - 11}" r="4.5" fill="#d97867" stroke="#f5ead2" stroke-width="1" />` : ''}
        ${sh.leaks > 0 ? `<circle cx="${x - 14}" cy="${y - 11}" r="4.5" fill="#6c96a4" stroke="#f5ead2" stroke-width="1" />` : ''}
      `;
    }

    const selHazard = selected ? state.hazards[`${selected.q},${selected.r}`] : null;

    stage.innerHTML = `
      <div class="stack">
        <!-- SKY, WIND & 8-STEP ROUND BAR -->
        <div class="card card-rakmond stack">
          <div class="row space-between" style="flex-wrap:wrap; gap:0.5rem;">
            <div class="row" style="gap:0.45rem; flex-wrap:wrap;">
              <label class="row" style="font-size:0.82rem;"><strong>Sky Rating:</strong>
                <select id="sel-sky">
                  ${navalData.skyRatings.map((s) => `<option value="${s.rating}" ${state.skyRating === s.rating ? 'selected' : ''}>${s.rating} — ${s.name}</option>`).join('')}
                </select>
              </label>
              <button class="sm accent" id="btn-wind-shift">Roll Wind Shift (3d6 ≥ 15)</button>
              <label class="row" style="font-size:0.8rem;"><input type="checkbox" id="chk-calm" ${state.deadCalm ? 'checked' : ''} /> Dead Calm (Sky 4)</label>
              <label class="row" style="font-size:0.8rem;"><input type="checkbox" id="chk-night" ${state.isNight ? 'checked' : ''} /> Night Battle</label>
            </div>
            <div class="muted" style="font-size:0.8rem;"><strong>Sky ${sky.rating}:</strong> ${esc(sky.notes)} · <em>${esc(state.windNote)}</em></div>
          </div>

          <div class="row space-between" style="gap:0.5rem; flex-wrap:wrap; border-top:1px solid var(--hairline); padding-top:0.55rem;">
            <div class="row" style="gap:0.35rem;">
              <button class="sm" id="nv-step-prev" ${state.step <= 1 ? 'disabled' : ''} title="Previous Round Step">‹</button>
              <select id="nv-step-sel" aria-label="Round Step">
                ${navalData.roundSteps.map((st) => `<option value="${st.step}" ${state.step === st.step ? 'selected' : ''}>Step ${st.step}/8 · ${esc(st.title)}</option>`).join('')}
              </select>
              <button class="sm" id="nv-step-next" ${state.step >= 8 ? 'disabled' : ''} title="Next Round Step">›</button>
            </div>
            <details class="codex-fold" style="flex:1; min-width:240px;">
              <summary>Step ${state.step} Rules — ${esc(navalData.roundSteps[state.step - 1]?.title)}</summary>
              <div class="codex-fold-body" style="font-size:0.84rem;">${esc(navalData.roundSteps[state.step - 1]?.desc)}</div>
            </details>
          </div>
        </div>

        <div class="grid-2" style="align-items:start;">
          <!-- HEX CHART + HAZARD PAINTER + SELECTED SHIP -->
          <div class="card stack">
            <div class="card-header">
              <div>
                <h3>Midnight Sea Hex Chart (1 hex = 75 sd)</h3>
                <div class="muted">${state.paintMode === 'move' ? 'Click ship to select · Click hex to move' : `Painting terrain: ${esc(state.paintMode)} — click any hex`}</div>
              </div>
              <select id="nv-paint-sel" aria-label="Hex Chart Tool">
                ${[
                  ['move', 'Tool: Move Ship'],
                  ['sandbank', 'Paint: Sandbank'],
                  ['beach', 'Paint: Beach'],
                  ['reef', 'Paint: Reef'],
                  ['cliff', 'Paint: Cliff'],
                  ['clear', 'Erase Hazard'],
                ].map(([m, lbl]) => `<option value="${m}" ${state.paintMode === m ? 'selected' : ''}>${lbl}</option>`).join('')}
              </select>
            </div>

            <svg class="hex-svg" viewBox="0 0 495 360">${hexSvg}</svg>

            ${selHazard ? `
              <div class="alert warn">
                <div class="row space-between">
                  <span><strong>${esc(selected.name)} is on a ${esc(HAZARD_META[selHazard].label)}!</strong>
                    ${selHazard === 'sandbank' ? (selected.shallowDraft ? 'Shallow-draft vessel passes safely.' : 'Deep-draft vessel RUNS AGROUND! Roll Seafarer −2 to get off.') : selHazard === 'beach' ? 'Runs aground (oared ships may beach safely).' : `Collision Impact ${selHazard === 'reef' ? 6 : 8}!`}
                  </span>
                  ${selHazard === 'reef' || selHazard === 'cliff' ? `<button class="sm danger" id="btn-roll-haz">Roll Collision</button>` : ''}
                  ${selHazard === 'sandbank' && !selected.shallowDraft ? `<button class="sm accent" id="btn-roll-unground">Roll Seafarer −2</button>` : ''}
                </div>
                ${state.hazardResult ? `<div style="margin-top:0.35rem;">${state.hazardResult}</div>` : ''}
              </div>
            ` : ''}

            ${selected ? renderSelectedShipControls(selected, wind) : ''}
          </div>

          <!-- FLEET & INITIATIVE ORDER -->
          <div class="card card-itrax stack">
            <div class="card-header">
              <div>
                <h3>Fleet &amp; Initiative Order</h3>
                <div class="muted">Ordered <strong>lowest MoS first</strong> (highest sees all moves &amp; answers last).</div>
              </div>
              <button class="sm primary" id="btn-roll-init">Roll All Initiatives</button>
            </div>

            <div class="stack" style="gap:0.5rem;">
              ${sortedInit.map((sh) => {
                const eff = computeEffectiveShipStats(sh, state.windDir, state.skyRating, { deadCalm: state.deadCalm });
                const dist = selected && selected.id !== sh.id ? hexDistance(selected, sh) : null;
                return `
                  <div class="inline-panel" style="padding:0.6rem 0.72rem; border-color:${selected?.id === sh.id ? 'var(--gold)' : 'var(--slate-border)'}; border-left:3px solid ${sh.side === 'ally' ? 'var(--moss)' : 'var(--cinnabar-bright)'}; cursor:pointer;" data-select-ship="${sh.id}">
                    <div class="row space-between">
                      <strong>${esc(sh.name)}</strong>
                      <div class="row" style="gap:0.28rem;">
                        ${dist !== null ? `<span class="badge">${dist} hex</span>` : ''}
                        ${sh.initMos !== null ? `<span class="badge ok">MoS ${sh.initMos >= 0 ? '+' : ''}${sh.initMos}</span>` : ''}
                        <span class="badge">${sh.posture}</span>
                        <span class="badge warn">Mv ${eff.move}</span>
                      </div>
                    </div>
                    <div class="muted" style="font-size:0.76rem; margin-top:0.26rem;">
                      ${sh.drive} · Bow: ${sh.bowType} · Board ${sh.board}${sh.castleBoard ? `/${sh.castleBoard}` : ''} · Hull ${sh.hull} · Leaks ${sh.leaks} · Oar −${sh.oarPenalty} · Fire ${sh.fireStage} · Bolts ${sh.boltRounds} · Sol ${sh.soldiers} / Deck ${sh.deckhands} (Rail ${sh.railFrontage})
                      ${sh.giftBonus ? ` · <strong style="color:var(--teal-bright);">Gift +${sh.giftBonus}</strong>` : ''}
                      ${sh.lashedLine ? ' · <strong>LASHED</strong>' : ''}
                      ${sh.quicklimeRounds > 0 ? ' · <strong style="color:var(--gold-bright);">QUICKLIMED (−2)</strong>' : ''}
                      ${sh.soapRounds > 0 ? ' · <strong style="color:var(--gold-bright);">SOAPED (−2)</strong>' : ''}
                      ${eff.drifting ? ' · <strong style="color:var(--gold-bright);">DRIFTING</strong>' : ''}
                      ${eff.sinking ? ' · <strong style="color:var(--cinnabar-bright);">SINKING!</strong>' : ''}
                      ${eff.rowersSpent ? ' · <strong style="color:var(--gold-bright);">ROWERS SPENT</strong>' : ''}
                      ${eff.moraleBand ? ` · <strong style="color:var(--cinnabar-bright);">Morale: ${eff.moraleBand}${sh.captainFallen ? ' + Capt −3' : ''}</strong>` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>

            <div class="row" style="border-top:1px solid var(--slate-border); padding-top:0.65rem;">
              <select id="add-ship-tpl" style="flex:1;">
                ${templates.map((t) => `<option value="${t.id}">${esc(t.name)} (TL${t.tl} ${t.drive})</option>`).join('')}
              </select>
              <select id="add-ship-side"><option value="ally">Ally</option><option value="foe">Foe</option></select>
              <button class="sm accent" id="btn-add-ship">+ Add Ship</button>
            </div>
          </div>
        </div>
      </div>
    `;

    // Bind Tab 1
    stage.querySelector('#sel-sky')?.addEventListener('change', (e) => { state.skyRating = Number(e.target.value); render(); });
    stage.querySelector('#chk-calm')?.addEventListener('change', (e) => { state.deadCalm = e.target.checked; render(); });
    stage.querySelector('#chk-night')?.addEventListener('change', (e) => { state.isNight = e.target.checked; render(); });
    stage.querySelector('#btn-wind-shift')?.addEventListener('click', () => {
      const r = roll3d6();
      if (r.total >= 15) {
        state.windDir = (state.windDir + (Math.random() < 0.5 ? 1 : -1) + 6) % 6;
        state.windNote = `Rolled ${r.total} (≥15): Wind SHIFTS to ${HEX_DIRS[state.windDir].label}!`;
        host.toast(`Wind shifted to ${HEX_DIRS[state.windDir].label}!`, 'danger');
      } else {
        state.windNote = `Rolled ${r.total} (<15): Wind holds steady toward ${HEX_DIRS[state.windDir].label}.`;
        host.toast(`Wind steady (${r.total} < 15).`);
      }
      render();
    });
    stage.querySelector('#nv-step-sel')?.addEventListener('change', (e) => { state.step = Number(e.target.value); render(); });
    stage.querySelector('#nv-step-prev')?.addEventListener('click', () => { if (state.step > 1) { state.step -= 1; render(); } });
    stage.querySelector('#nv-step-next')?.addEventListener('click', () => { if (state.step < 8) { state.step += 1; render(); } });
    stage.querySelector('#nv-paint-sel')?.addEventListener('change', (e) => { state.paintMode = e.target.value; render(); });
    stage.querySelectorAll('[data-ship-click],[data-select-ship]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        state.selectedShipId = el.dataset.shipClick || el.dataset.selectShip;
        render();
      });
    });
    stage.querySelectorAll('[data-hex-q]').forEach((poly) => {
      poly.addEventListener('click', () => {
        const q = Number(poly.dataset.hexQ);
        const r = Number(poly.dataset.hexR);
        const key = `${q},${r}`;
        if (state.paintMode !== 'move') {
          if (state.paintMode === 'clear') delete state.hazards[key];
          else state.hazards[key] = state.paintMode;
          render();
          return;
        }
        if (!selected) return;
        selected.q = q;
        selected.r = r;
        state.hazardResult = '';
        render();
      });
    });

    stage.querySelector('#btn-roll-haz')?.addEventListener('click', () => {
      if (!selected || !selHazard) return;
      const r = roll3d6();
      const imp = selHazard === 'cliff' ? 8 : 6;
      const res = resolveHazardCollision({ hazardImpact: imp, hexesMoved: 1, targetHull: selected.hull, rollTotal: r.total });
      selected.leaks += res.leaksAdded;
      if (res.hullOpen) selected.hullOpen = true;
      state.hazardResult = `Collision [${r.dice.join('+')}] = ${r.total} vs ${res.targetNum} → <strong>${esc(res.damage)}</strong>`;
      render();
    });
    stage.querySelector('#btn-roll-unground')?.addEventListener('click', () => {
      if (!selected) return;
      const r = roll3d6();
      const ev = evaluate3d6(selected.seafarer - 2 + (selected.giftBonus || 0), r.total);
      if (ev.success) selected.aground = false;
      state.hazardResult = `Un-grounding Seafarer−2 [${r.dice.join('+')}] = ${r.total} → <strong>${ev.label}</strong>`;
      render();
    });

    if (selected) bindSelectedShipControls(stage, selected);

    stage.querySelector('#btn-add-ship')?.addEventListener('click', () => {
      const tplId = stage.querySelector('#add-ship-tpl').value;
      const side = stage.querySelector('#add-ship-side').value;
      const t = templates.find((x) => x.id === tplId);
      const s = makeShipInstance(tplId, `${t.name} #${state.ships.length + 1}`, side, side === 'ally' ? 1 : 6, 1, side === 'ally' ? 2 : 5);
      state.ships.push(s);
      state.selectedShipId = s.id;
      host.toast(`Added ${esc(s.name)} to fleet.`, 'ok');
      render();
    });

    stage.querySelector('#btn-roll-init')?.addEventListener('click', () => {
      state.ships.forEach((sh) => {
        const eff = computeEffectiveShipStats(sh, state.windDir, state.skyRating, { deadCalm: state.deadCalm });
        const mod = eff.drifting ? 0 : sh.posture === 'Full Speed' ? eff.speed : eff.handling;
        const target = sh.seafarer + mod + (sh.giftBonus || 0) + (sh.commanderBonus || 0);
        const r = roll3d6();
        sh.initMos = target - r.total;
      });
      state.step = 4;
      host.toast('Rolled Seafarer Initiative (lowest MoS moves first).', 'ok');
      render();
    });
  }

  function renderSelectedShipControls(sh, wind) {
    const eff = computeEffectiveShipStats(sh, state.windDir, state.skyRating, { deadCalm: state.deadCalm });
    return `
      <div class="inline-panel stack" style="gap:0.55rem;">
        <div class="row space-between">
          <strong>${esc(sh.name)}</strong>
          <div class="row" style="gap:0.3rem;">
            <button class="sm" id="btn-turn-l">↺ Turn L</button>
            <button class="sm primary" id="btn-move-fwd">▲ Move Forward</button>
            <button class="sm" id="btn-turn-r">↻ Turn R</button>
            <button class="sm danger" id="btn-remove-ship">✕</button>
          </div>
        </div>
        <div class="row" style="gap:0.35rem;">
          <label class="field">Posture
            <select id="sel-posture">
              <option ${sh.posture === 'Full Speed' ? 'selected' : ''}>Full Speed</option>
              <option ${sh.posture === 'Maneuver' ? 'selected' : ''}>Maneuver</option>
            </select>
          </label>
          <label class="field">Seafarer<input id="sel-seafarer" type="number" value="${sh.seafarer}" style="width:52px;" /></label>
          <label class="field">Leaks<input id="sel-leaks" type="number" min="0" value="${sh.leaks}" style="width:48px;" /></label>
          <label class="field">Oar −<input id="sel-oar" type="number" min="0" max="4" value="${sh.oarPenalty}" style="width:48px;" /></label>
          <label class="field">Fire<input id="sel-fire" type="number" min="0" max="3" value="${sh.fireStage}" style="width:48px;" /></label>
          <label class="field">Bolts<input id="sel-bolts" type="number" min="0" max="12" value="${sh.boltRounds}" style="width:48px;" /></label>
          <label class="field">Soldiers<input id="sel-soldiers" type="number" min="0" value="${sh.soldiers}" style="width:52px;" /></label>
          <label class="field">Deckhands<input id="sel-deck" type="number" min="0" value="${sh.deckhands}" style="width:52px;" /></label>
          <label class="field">Oars/Sails<input id="sel-oarsmen" type="number" min="0" value="${sh.crewAtOarsOrSails}" style="width:54px;" /></label>
          <label class="field">Gift +<input id="sel-giftb" type="number" min="0" max="5" value="${sh.giftBonus}" style="width:48px;" /></label>
          <label class="field">Cmd +<input id="sel-cmdb" type="number" min="0" max="2" value="${sh.commanderBonus}" style="width:48px;" /></label>
          ${sh.drive === 'Oars' ? `<label class="field">Sprint<input id="sel-sprint" type="number" min="0" max="12" value="${sh.sprintRounds}" style="width:48px;" /></label>` : ''}
        </div>
        <div class="row" style="gap:0.55rem; font-size:0.78rem; flex-wrap:wrap;">
          <label class="row"><input type="checkbox" id="chk-lashed" ${sh.lashedLine ? 'checked' : ''} /> Lashed Line</label>
          <label class="row"><input type="checkbox" id="chk-capt" ${sh.captainFallen ? 'checked' : ''} /> Captain Fallen (−3 Morale)</label>
          <label class="row"><input type="checkbox" id="chk-open" ${sh.hullOpen ? 'checked' : ''} /> Hull Open</label>
          <label class="row"><input type="checkbox" id="chk-grapple" ${sh.grappledLocked ? 'checked' : ''} /> Grappled</label>
          ${sh.drive === 'Oars' ? `<label class="row"><input type="checkbox" id="chk-rowers" ${sh.rowersCommitted ? 'checked' : ''} /> Commit Rowers!</label>` : `<label class="row"><input type="checkbox" id="chk-sailburn" ${sh.sailBurned ? 'checked' : ''} /> Sail Burned (−2)</label>`}
        </div>
        <div class="muted" style="font-size:0.75rem;">
          Effective: Speed ${eff.speed >= 0 ? '+' : ''}${eff.speed} · Hand ${eff.handling >= 0 ? '+' : ''}${eff.handling} · Move ${eff.move} · Facing ${HEX_DIRS[sh.facing].label} (Wind → ${wind.label})
        </div>
      </div>
    `;
  }

  function bindSelectedShipControls(stage, selected) {
    stage.querySelector('#btn-turn-l')?.addEventListener('click', () => { selected.facing = (selected.facing + 5) % 6; render(); });
    stage.querySelector('#btn-turn-r')?.addEventListener('click', () => { selected.facing = (selected.facing + 1) % 6; render(); });
    stage.querySelector('#btn-move-fwd')?.addEventListener('click', () => {
      const next = stepHex(selected.q, selected.r, selected.facing);
      if (isInsideHexGrid(next.q, next.r, COLS, ROWS)) {
        selected.q = next.q;
        selected.r = next.r;
        state.hazardResult = '';
      } else {
        host.toast('Edge of tactical chart reached.', 'info');
      }
      render();
    });
    const bNum = (id, key, min = 0) => stage.querySelector(id)?.addEventListener('change', (e) => { selected[key] = Math.max(min, Number(e.target.value) || 0); render(); });
    stage.querySelector('#sel-posture')?.addEventListener('change', (e) => { selected.posture = e.target.value; render(); });
    bNum('#sel-seafarer', 'seafarer', 1);
    bNum('#sel-leaks', 'leaks', 0);
    bNum('#sel-oar', 'oarPenalty', 0);
    bNum('#sel-fire', 'fireStage', 0);
    bNum('#sel-bolts', 'boltRounds', 0);
    bNum('#sel-soldiers', 'soldiers', 0);
    bNum('#sel-deck', 'deckhands', 0);
    bNum('#sel-oarsmen', 'crewAtOarsOrSails', 0);
    bNum('#sel-giftb', 'giftBonus', 0);
    bNum('#sel-cmdb', 'commanderBonus', 0);
    bNum('#sel-sprint', 'sprintRounds', 0);
    stage.querySelector('#chk-lashed')?.addEventListener('change', (e) => { selected.lashedLine = e.target.checked; render(); });
    stage.querySelector('#chk-capt')?.addEventListener('change', (e) => { selected.captainFallen = e.target.checked; render(); });
    stage.querySelector('#chk-open')?.addEventListener('change', (e) => { selected.hullOpen = e.target.checked; render(); });
    stage.querySelector('#chk-grapple')?.addEventListener('change', (e) => { selected.grappledLocked = e.target.checked; render(); });
    stage.querySelector('#chk-rowers')?.addEventListener('change', (e) => { selected.rowersCommitted = e.target.checked; render(); });
    stage.querySelector('#chk-sailburn')?.addEventListener('change', (e) => { selected.sailBurned = e.target.checked; render(); });
    stage.querySelector('#btn-remove-ship')?.addEventListener('click', () => {
      state.ships = state.ships.filter((s) => s.id !== selected.id);
      state.selectedShipId = state.ships[0]?.id || null;
      render();
    });
  }

  // =========================================================================
  // TAB 2: IMPACTS, OAR-RAKING, FLEET VOLLEYS, SEA WEAPONS & GIFT AT SEA
  // =========================================================================
  function renderCombatView(stage) {
    const att = getShip(state.attId);
    const def = getShip(state.defId);
    const autoRange = att && def ? Math.min(4, hexDistance(att, def)) : 1;
    const autoHigher = att && def ? Math.max(0, Math.floor(def.board - att.board)) : 0;

    stage.innerHTML = `
      <div class="stack">
        <!-- SHARED TARGET PICKER -->
        <div class="card card-hakkak row space-between" style="flex-wrap:wrap; gap:0.5rem;">
          <div class="row" style="gap:0.5rem; flex-wrap:wrap;">
            <label class="row" style="font-size:0.84rem;"><strong>Acting Ship:</strong>
              <select id="cb-att">${state.ships.map((s) => `<option value="${s.id}" ${s.id === att?.id ? 'selected' : ''}>${esc(s.name)} (${s.bowType}, Imp ${s.impact})</option>`).join('')}</select>
            </label>
            <label class="row" style="font-size:0.84rem;"><strong>Target Ship:</strong>
              <select id="cb-def">${state.ships.map((s) => `<option value="${s.id}" ${s.id === def?.id ? 'selected' : ''}>${esc(s.name)} (Hull ${s.hull}, Board ${s.board})</option>`).join('')}</select>
            </label>
          </div>
          <div class="row" style="gap:0.4rem;">
            <span class="badge warn">Range: ${autoRange} hex (${autoRange * 75} sd)</span>
            <span class="badge">Target Higher: +${autoHigher} sd</span>
          </div>
        </div>

        <div class="grid-2" style="align-items:start;">
          <!-- SPUR / RAM IMPACT + OAR-RAKING -->
          <div class="stack">
            <div class="card card-hakkak stack">
              <h3>Spur / Ram Impact (§5.2)</h3>
              <div class="muted">Requires Full Speed &amp; beating target initiative. Lashed Line denies +2 Flank bonus.</div>
              <div class="row" style="gap:0.45rem;">
                <label class="field">Side Entered
                  <select id="imp-side"><option>Flank</option><option>Stern</option><option>Bow</option></select>
                </label>
                <label class="field">Gift At Impact +<input id="imp-gift" type="number" min="0" max="2" value="${att?.giftImpactBonus || 0}" style="width:62px;" /></label>
                <button class="primary" id="btn-resolve-impact" style="margin-top:0.9rem;">Roll 3d6 Impact</button>
              </div>
              ${state.impactResult ? `
                <div class="alert">
                  <div>${state.impactResult.html}</div>
                  ${state.impactResult.canApply ? `<button class="sm danger" id="btn-apply-impact" style="margin-top:0.45rem;">Apply Damage to ${esc(def?.name || 'Target')}</button>` : ''}
                </div>
              ` : ''}
            </div>

            <div class="card card-rakmond stack">
              <h3>Oar-Raking Contest (§5.1 — Oared Ships)</h3>
              <div class="muted">Quick Contest <code>Seafarer + Handling</code> (+2 defender if Maneuver). Winner shatters 1 bank (−2 Speed &amp; Handling).</div>
              <button class="sm accent" id="btn-resolve-rake">Roll Oar-Rake Quick Contest</button>
              ${state.rakeResult ? `
                <div class="alert ${state.rakeResult.outcome === 'shatter' ? 'warn' : state.rakeResult.outcome === 'collision' ? 'danger' : ''}">
                  <div>${state.rakeResult.html}</div>
                  ${state.rakeResult.outcome === 'shatter' ? `<button class="sm danger" id="btn-apply-rake" style="margin-top:0.4rem;">Apply −2 Oar Bank to ${esc(def?.name || 'Target')}</button>` : ''}
                </div>
              ` : ''}
            </div>

            <div class="card card-drorn stack">
              <h3>The Gift at Sea (Part IV — Step 3)</h3>
              <div class="row" style="gap:0.4rem;">
                <label class="field">Element<select id="ng-elem"><option>Wind</option><option>Water</option></select></label>
                <label class="field">FP (1–4)<input id="ng-fp" type="number" min="1" max="4" value="2" style="width:54px;" /></label>
                <label class="field">Seafarer<input id="ng-sea" type="number" value="${att?.seafarer || 12}" style="width:54px;" /></label>
                <label class="field">Knowledge<input id="ng-know" type="number" value="12" style="width:56px;" /></label>
              </div>
              <div class="row space-between">
                <label class="row" style="font-size:0.8rem;"><input type="checkbox" id="ng-atimp" /> Declare At the Impact (½ bonus)</label>
                <button class="sm accent" id="btn-calc-ng">Roll Naval Gift</button>
              </div>
              ${state.giftResult ? `
                <div class="alert">
                  <div>${state.giftResult.html}</div>
                  ${state.giftResult.success ? `<button class="sm accent" id="btn-apply-ng" style="margin-top:0.4rem;">Apply Bonus to ${esc(att?.name || 'Ship')}</button>` : ''}
                </div>
              ` : ''}
            </div>
          </div>

          <!-- FLEET-AWARE VOLLEY + MEDIEVAL SEA WEAPONS -->
          <div class="stack">
            <div class="card card-itrax stack">
              <h3>Volley Resolver (§6.4 — Long &amp; Close)</h3>
              <div class="row" style="gap:0.4rem;">
                <label class="field">Range (hex)<input id="vol-range" type="number" min="0" max="4" value="${autoRange}" style="width:56px;" /></label>
                <label class="field">Higher (sd)<input id="vol-high" type="number" min="0" value="${autoHigher}" style="width:56px;" /></label>
                <label class="field">Leader +
                  <select id="vol-ldr"><option value="0">0</option><option value="1">+1</option><option value="2">+2 (MoS 4+)</option></select>
                </label>
                <label class="field">Stance (0 hex)
                  <select id="vol-stance"><option value="hold">Hold</option><option value="cover">Cover (1/4)</option><option value="jump">Jump</option></select>
                </label>
              </div>
              <div class="row" style="gap:0.55rem; font-size:0.78rem; flex-wrap:wrap;">
                <label class="row"><input type="checkbox" id="vol-armored" ${(att?.soldiers || 0) >= 5 ? 'checked' : ''} /> Armored (12)</label>
                <label class="row"><input type="checkbox" id="vol-small" /> 5–9 Men (−2)</label>
                <label class="row"><input type="checkbox" id="vol-pavise" /> Pavises (−2)</label>
                <label class="row"><input type="checkbox" id="vol-unarm" ${(def?.soldiers || 0) === 0 ? 'checked' : ''} /> Target Unarmored (×1.5)</label>
              </div>
              <div class="muted" style="font-size:0.76rem;">
                Auto-applied: Sky ${state.skyRating} · ${att?.lashedLine ? 'Lashed Line (+1) · ' : ''}${att?.quicklimeRounds > 0 ? 'Shooter Quicklimed (−2) · ' : ''}Ready Bolts: ${att?.boltRounds ?? 4}
              </div>
              <button class="accent" id="btn-resolve-volley">Roll 3d6 Volley</button>
              ${state.volleyResult ? `
                <div class="alert">
                  <div>${state.volleyResult.html}</div>
                  <button class="sm danger" id="btn-apply-volley" style="margin-top:0.4rem;">Apply ${state.volleyResult.casualties} Casualties &amp; −1 Bolt</button>
                </div>
              ` : ''}
            </div>

            <div class="card card-hakkak stack">
              <h3>Medieval Sea Weapons (§6.6)</h3>
              <div class="row" style="gap:0.4rem;">
                <label class="field" style="flex:1;">Weapon
                  <select id="sw-type">
                    ${(navalData.seaWeapons || []).map((w) => `<option value="${w.id}">${esc(w.name)} (${esc(w.range)})</option>`).join('')}
                  </select>
                </label>
                <label class="field">Skill<input id="sw-skill" type="number" value="11" style="width:56px;" /></label>
                <label class="row" style="font-size:0.78rem; margin-top:0.9rem;"><input type="checkbox" id="sw-upwind" /> Upwind (−2)</label>
              </div>
              <button class="sm accent" id="btn-roll-sw">Roll Sea Weapon vs ${esc(def?.name || 'Target')}</button>
              ${state.weaponResult ? `<div class="alert">${state.weaponResult}</div>` : '<div class="muted" style="font-size:0.78rem;">Fire arrows check wet decks (Sky ≤2 → ≤6). Pitch/Quicklime/Soap apply directly on hit!</div>'}
            </div>
          </div>
        </div>
      </div>
    `;

    stage.querySelector('#cb-att')?.addEventListener('change', (e) => { state.attId = e.target.value; render(); });
    stage.querySelector('#cb-def')?.addEventListener('change', (e) => { state.defId = e.target.value; render(); });

    stage.querySelector('#btn-resolve-impact')?.addEventListener('click', () => {
      if (!att || !def) return;
      const sideEntered = stage.querySelector('#imp-side').value;
      const giftImp = Number(stage.querySelector('#imp-gift').value) || 0;
      const r = roll3d6();
      const res = resolveImpact({
        attackerImpact: att.impact,
        targetHull: def.hull,
        sideEntered,
        defenderManeuver: def.posture === 'Maneuver',
        defenderLashed: def.lashedLine,
        bowType: att.bowType,
        giftImpactBonus: giftImp,
        rollTotal: r.total,
      });
      state.impactResult = {
        ...res,
        canApply: res.leaksAdded > 0 || res.oarPenAdded > 0 || res.hullOpen || res.spurBridge,
        html: `<strong>${esc(att.name)} (${att.bowType}) → ${esc(def.name)} (${sideEntered}):</strong> [${r.dice.join('+')}] = ${r.total} vs <strong>${res.targetNum}</strong> (MoS ${res.mos >= 0 ? '+' : ''}${res.mos}).<br><strong>Damage:</strong> ${esc(res.damage)}<br><strong>Stuck:</strong> ${esc(res.stuck)}`,
      };
      render();
    });

    stage.querySelector('#btn-apply-impact')?.addEventListener('click', () => {
      if (!def || !state.impactResult) return;
      def.leaks += state.impactResult.leaksAdded || 0;
      if (def.drive === 'Oars') def.oarPenalty = Math.min(4, (def.oarPenalty || 0) + (state.impactResult.oarPenAdded || 0));
      if (state.impactResult.hullOpen) def.hullOpen = true;
      if (state.impactResult.spurBridge) {
        state.boardSpur = true;
        state.boardHooks = Math.max(state.boardHooks, 1);
      }
      state.impactResult.canApply = false;
      host.toast(`Applied impact results to <strong>${esc(def.name)}</strong>.`, 'danger');
      render();
    });

    stage.querySelector('#btn-resolve-rake')?.addEventListener('click', () => {
      if (!att || !def) return;
      const effA = computeEffectiveShipStats(att, state.windDir, state.skyRating, { deadCalm: state.deadCalm });
      const effB = computeEffectiveShipStats(def, state.windDir, state.skyRating, { deadCalm: state.deadCalm });
      const rA = roll3d6();
      const rB = roll3d6();
      const res = resolveOarRake({
        attackerSeafarer: att.seafarer,
        attackerHandling: effA.handling,
        defenderSeafarer: def.seafarer,
        defenderHandling: effB.handling,
        defenderManeuver: def.posture === 'Maneuver',
        rollA: rA.total,
        rollB: rB.total,
      });
      state.rakeResult = {
        ...res,
        html: `Attacker ${rA.total} vs ${res.skillA} · Defender ${rB.total} vs ${res.skillB} → <strong>${esc(res.summary)}</strong>`,
      };
      render();
    });

    stage.querySelector('#btn-apply-rake')?.addEventListener('click', () => {
      if (!def) return;
      def.oarPenalty = Math.min(4, (def.oarPenalty || 0) + 2);
      state.rakeResult = null;
      host.toast(`Shattered 1 oar bank on <strong>${esc(def.name)}</strong> (−2 Speed/Handling).`, 'danger');
      render();
    });

    stage.querySelector('#btn-calc-ng')?.addEventListener('click', () => {
      const elem = stage.querySelector('#ng-elem').value;
      const fp = Number(stage.querySelector('#ng-fp').value) || 1;
      const sea = Number(stage.querySelector('#ng-sea').value) || 10;
      const know = Number(stage.querySelector('#ng-know').value) || 12;
      const atImp = stage.querySelector('#ng-atimp').checked;
      const res = calculateNavalGift({ knowledge: elem, fp, seafarerSkill: sea, atImpact: atImp });
      const r = roll3d6();
      const ev = evaluate3d6(know, r.total);
      const spent = ev.success || ev.outcome === 'crit_failure' ? res.spent : Math.ceil(res.spent / 2);
      state.giftResult = {
        ...res,
        atImp,
        success: ev.success,
        html: `Knowledge (${elem}) [${r.dice.join('+')}] = ${r.total} vs ${know} → <strong>${ev.label}</strong> (−${spent} FP). Bonus: <strong>+${atImp ? res.impactBonus + ' Impact' : res.totalBonus + ' Initiative'}</strong> (Min Eff Skill ${res.minSkill}+). ${esc(res.special)}`,
      };
      render();
    });

    stage.querySelector('#btn-apply-ng')?.addEventListener('click', () => {
      if (!att || !state.giftResult) return;
      if (state.giftResult.atImp) att.giftImpactBonus = state.giftResult.impactBonus;
      else att.giftBonus = state.giftResult.totalBonus;
      host.toast(`Applied Naval Gift bonus to <strong>${esc(att.name)}</strong>.`, 'ok');
      render();
    });

    stage.querySelector('#btn-resolve-volley')?.addEventListener('click', () => {
      const r = roll3d6();
      const res = resolveVolley({
        isArmoredShooters: stage.querySelector('#vol-armored').checked,
        smallGroup: stage.querySelector('#vol-small').checked,
        headOfShootersBonus: Number(stage.querySelector('#vol-ldr').value) || 0,
        lashedLine: Boolean(att?.lashedLine),
        quicklimed: (att?.quicklimeRounds || 0) > 0,
        rangeHexes: Number(stage.querySelector('#vol-range').value) || 0,
        targetHigherBy: Number(stage.querySelector('#vol-high').value) || 0,
        hasPavises: stage.querySelector('#vol-pavise').checked,
        skyRating: state.skyRating,
        stance: stage.querySelector('#vol-stance').value,
        targetUnarmored: stage.querySelector('#vol-unarm').checked,
        rollTotal: r.total,
      });
      state.volleyResult = {
        ...res,
        html: `[${r.dice.join('+')}] = ${r.total} vs <strong>${res.targetNum}</strong> → <strong>${res.casualties} casualties</strong> (${esc(res.note)}).${res.critWaste ? `<br><strong style="color:var(--cinnabar-bright);">${esc(res.critWaste)}</strong>` : ''}${res.pcHitWarning ? `<br><strong style="color:var(--gold-bright);">${esc(res.pcHitWarning)}</strong>` : ''}`,
      };
      render();
    });

    stage.querySelector('#btn-apply-volley')?.addEventListener('click', () => {
      if (def && state.volleyResult) applyCasualtiesToShip(def, state.volleyResult.casualties);
      if (att) att.boltRounds = Math.max(0, (att.boltRounds || 0) - 1);
      host.toast(`Applied ${state.volleyResult?.casualties || 0} casualties to <strong>${esc(def?.name || 'Target')}</strong>.`, 'danger');
      state.volleyResult = null;
      render();
    });

    stage.querySelector('#btn-roll-sw')?.addEventListener('click', () => {
      if (!def) return;
      const wId = stage.querySelector('#sw-type').value;
      const sk = Number(stage.querySelector('#sw-skill').value) || 10;
      const upwind = stage.querySelector('#sw-upwind').checked;
      const target = wId === 'fire_arrows' ? sk - 4 : wId === 'quicklime' && upwind ? sk - 2 : sk;
      const r = roll3d6();
      const ev = evaluate3d6(target, r.total);
      if (!ev.success) {
        const selfHit = ev.outcome === 'crit_failure' && (wId === 'pitch' || (wId === 'quicklime' && upwind));
        state.weaponResult = `[${r.dice.join('+')}] = ${r.total} vs ${target} → ${ev.label}.${selfHit ? ' <strong>CRIT FAIL BACKFIRE ON OWN DECK!</strong>' : ''}`;
      } else if (wId === 'fire_arrows') {
        const wet = state.skyRating <= 2;
        const ig = roll3d6();
        const lit = ig.total <= (wet ? 6 : 9);
        if (lit && def.drive === 'Sail') def.sailBurned = true;
        state.weaponResult = `Hit (${r.total})! Sail ignition roll: ${ig.total} vs ≤${wet ? 6 : 9} → <strong>${def.drive === 'Oars' ? 'Oared ship sails stowed (immune).' : lit ? 'SAIL CATCHES FIRE!' : 'Fizzles out.'}</strong>`;
      } else if (wId === 'pitch') {
        def.fireStage = Math.min(3, def.fireStage + 1);
        state.weaponResult = `Pitch Pot HIT (${r.total})! <strong>${esc(def.name)} Fire Stage → ${def.fireStage}!</strong>`;
      } else if (wId === 'quicklime') {
        def.quicklimeRounds = 1;
        state.weaponResult = `Quicklime HIT (${r.total})! <strong>${esc(def.name)} blinded (−2 Volleys &amp; Boarding next round)!</strong>`;
      } else {
        def.soapRounds = 2;
        state.weaponResult = `Soft-Soap HIT (${r.total})! <strong>${esc(def.name)} slicked (−2 Boarding for 2 rounds)!</strong>`;
      }
      render();
    });
  }

  // =========================================================================
  // TAB 3: PART VII BOARDING, STEP 8 DAMAGE CONTROL, MORALE & GRAY SAILS
  // =========================================================================
  function renderBoardingView(stage) {
    const bAtt = getShip(state.boardAttId);
    const bDef = getShip(state.boardDefId);
    const diff = bAtt && bDef ? bDef.board - bAtt.board : 0;

    stage.innerHTML = `
      <div class="stack">
        <!-- PART VII BOARDING ENGINE -->
        <div class="card card-itrax stack">
          <div class="card-header">
            <div>
              <h3>Part VII — Grappling &amp; 5-Turn Group Boarding Exchange</h3>
              <div class="muted">Win 2 exchanges in a row to break onto the enemy deck (ending height &amp; rail frontage penalties).</div>
            </div>
            <span class="badge warn">Hooks: ${state.boardHooks}/2 ${state.boardAboard ? '· ABOARD!' : `· Consec Wins: ${state.boardConsecWins}/2`}</span>
          </div>

          <div class="row" style="gap:0.45rem; flex-wrap:wrap;">
            <label class="field" style="flex:1;">Boarding Attackers
              <select id="bd-att">${state.ships.map((s) => `<option value="${s.id}" ${s.id === bAtt?.id ? 'selected' : ''}>${esc(s.name)} (Sol ${s.soldiers}, Deck ${s.deckhands}, Bd ${s.board})</option>`).join('')}</select>
            </label>
            <label class="field" style="flex:1;">Defending Ship
              <select id="bd-def">${state.ships.map((s) => `<option value="${s.id}" ${s.id === bDef?.id ? 'selected' : ''}>${esc(s.name)} (Sol ${s.soldiers}, Deck ${s.deckhands}, Bd ${s.board}, Rail ${s.railFrontage})</option>`).join('')}</select>
            </label>
          </div>

          <div class="row" style="gap:0.55rem; flex-wrap:wrap;">
            <label class="field">Hooks (0–2)<input id="bd-hooks" type="number" min="0" max="2" value="${state.boardHooks}" style="width:58px;" /></label>
            <label class="field">Att PC Acts (+)<input id="bd-apc" type="number" min="0" max="4" value="${state.boardAttPc}" style="width:62px;" /></label>
            <label class="field">Def PC Acts (+)<input id="bd-dpc" type="number" min="0" max="4" value="${state.boardDefPc}" style="width:62px;" /></label>
            <label class="row" style="font-size:0.8rem; margin-top:0.9rem;"><input type="checkbox" id="bd-spur" ${state.boardSpur ? 'checked' : ''} /> Spur Bridge (−1 Height)</label>
            <label class="row" style="font-size:0.8rem; margin-top:0.9rem;"><input type="checkbox" id="bd-aboard" ${state.boardAboard ? 'checked' : ''} /> Already Aboard</label>
            <button class="primary" id="btn-roll-board" style="margin-top:0.9rem;">Roll 5-Turn Exchange</button>
          </div>

          <div class="muted" style="font-size:0.78rem;">
            Board diff: ${diff >= 0 ? '+' : ''}${diff} sd · Defender Quicklime: ${(bDef?.quicklimeRounds || 0) > 0 ? 'YES (−2)' : 'No'} · Soap: ${(bDef?.soapRounds || 0) > 0 ? 'YES (−2)' : 'No'} · Lashed: ${bDef?.lashedLine ? 'YES (+1)' : 'No'}
          </div>

          ${state.boardResult ? `
            <div class="alert ${state.boardResult.blocked ? 'danger' : state.boardResult.winner === 'A' ? 'ok' : 'warn'}">
              <div><strong>${esc(state.boardResult.summary)}</strong></div>
              ${!state.boardResult.blocked ? `
                <div class="muted" style="font-size:0.78rem; margin-top:0.25rem;">
                  Targets → Attacker ${state.boardResult.attTarget} (Height ${state.boardResult.attHeightPen}, Num +${state.boardResult.attNumBonus}) vs Defender ${state.boardResult.defTarget} (${state.boardResult.packedArmoredRail ? 'Packed Armored Rail blocks numbers' : `Num +${state.boardResult.defNumBonus}`})
                </div>
                <button class="sm danger" id="btn-apply-board" style="margin-top:0.45rem;">Apply Losses (−${state.boardResult.attLoss} Att / −${state.boardResult.defLoss} Def)</button>
              ` : ''}
            </div>
          ` : ''}
        </div>

        <div class="grid-2" style="align-items:start;">
          <!-- STEP 8 DAMAGE CONTROL -->
          <div class="card card-rakmond stack">
            <h3>Step 8 — Damage Control (§6.3)</h3>
            <div class="row" style="gap:0.4rem;">
              <label class="field" style="flex:1;">Ship
                <select id="dc-ship">${state.ships.map((s) => `<option value="${s.id}">${esc(s.name)} (Leaks ${s.leaks}, Fire ${s.fireStage})</option>`).join('')}</select>
              </label>
              <label class="field">Task
                <select id="dc-task"><option value="fire">Fight Fire</option><option value="leak">Patch Leak</option></select>
              </label>
            </div>
            <div class="row" style="gap:0.4rem;">
              <label class="field">Skill<input id="dc-skill" type="number" value="12" style="width:58px;" /></label>
              <label class="field">Extra Men (+0..+3)<input id="dc-extra" type="number" min="0" max="3" value="0" style="width:66px;" /></label>
              <label class="row" style="font-size:0.78rem; margin-top:0.9rem;"><input type="checkbox" id="dc-carp" /> Carpentry (+2 Leaks)</label>
              <button class="sm primary" id="btn-roll-dc" style="margin-top:0.9rem;">Roll Damage Control</button>
            </div>
            ${state.dcResult ? `<div class="alert">${state.dcResult}</div>` : '<div class="muted" style="font-size:0.78rem;">5 men base (+1 per extra 5 men, max +3). Crit Fail flares fire +1 or blows patch (+1 leak).</div>'}
          </div>

          <!-- CREW MORALE (§6.7) -->
          <div class="card card-hakkak stack">
            <h3>Crew Morale Check (§6.7)</h3>
            <div class="row" style="gap:0.4rem;">
              <label class="field" style="flex:1;">Ship
                <select id="mr-ship">${state.ships.map((s) => {
                  const eff = computeEffectiveShipStats(s, state.windDir, state.skyRating, { deadCalm: state.deadCalm });
                  return `<option value="${s.id}">${esc(s.name)} (Lost ${eff.lostPct}%, Mod ${eff.moraleMod}, Fails ${s.moraleFailures})</option>`;
                }).join('')}</select>
              </label>
              <label class="field">Leadership<input id="mr-ldr" type="number" value="12" style="width:62px;" /></label>
              <label class="row" style="font-size:0.78rem; margin-top:0.9rem;"><input type="checkbox" id="mr-heal" /> Healer (+1)</label>
              <button class="sm accent" id="btn-roll-morale" style="margin-top:0.9rem;">Roll Morale</button>
            </div>
            ${state.moraleResult ? `<div class="alert">${state.moraleResult}</div>` : '<div class="muted" style="font-size:0.78rem;">25% (0) · 50% (−3) · 75% (−6) · Captain Fallen (−3). 1st Fail: Chaos/Yield Rail. 2nd Fail: Surrender/Flee!</div>'}
          </div>
        </div>

        <!-- PART VIII GRAY SAILS + PART IX OPENING EDGE -->
        <div class="grid-2" style="align-items:start;">
          <div class="card card-drorn stack">
            <h3>Part VIII — Gray Sails Night Check</h3>
            <div class="row" style="gap:0.45rem;">
              <label class="field">Beast Lore<input id="gs-skill" type="number" value="10" style="width:62px;" /></label>
              <label class="field">Coast Dist
                <select id="gs-coast">
                  <option value="5">≤3 Beers of coast (+5)</option>
                  <option value="0" selected>3–10 Beers (0)</option>
                  <option value="-5">&gt;10 Beers open sea (−5)</option>
                </select>
              </label>
              <label class="row" style="font-size:0.78rem; margin-top:0.9rem;"><input type="checkbox" id="gs-fleet" ${state.ships.length > 2 ? 'checked' : ''} /> &gt;2 Ships (−5)</label>
              <button class="sm danger" id="btn-roll-gs" style="margin-top:0.9rem;">Check Gray Sails</button>
            </div>
            ${state.graySailResult ? `<div class="alert">${state.graySailResult}</div>` : '<div class="muted" style="font-size:0.78rem;">Triggered by any night fire, fire arrow, or Night-Lantern ruse. Witnessing a Gray Sail forces Fright Check −4 to −6!</div>'}
          </div>

          <div class="card stack">
            <h3>Part IX — Opening Edge (Pre-Battle Tactics)</h3>
            <div class="row" style="gap:0.45rem;">
              <label class="field">Ally Tactics<input id="op-a" type="number" value="12" style="width:64px;" /></label>
              <label class="field">Foe Tactics<input id="op-b" type="number" value="11" style="width:64px;" /></label>
              <button class="sm primary" id="btn-roll-open" style="margin-top:0.9rem;">Roll Opening Edge</button>
            </div>
            ${state.openingResult ? `<div class="alert">${state.openingResult}</div>` : ''}
            <div class="muted" style="font-size:0.78rem;">
              ${(navalData.openingEdges || []).map((e) => `<div><strong>${esc(e.name)}:</strong> ${esc(e.effect)}</div>`).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    stage.querySelector('#bd-att')?.addEventListener('change', (e) => { state.boardAttId = e.target.value; render(); });
    stage.querySelector('#bd-def')?.addEventListener('change', (e) => { state.boardDefId = e.target.value; render(); });
    stage.querySelector('#bd-hooks')?.addEventListener('change', (e) => { state.boardHooks = Number(e.target.value) || 0; render(); });
    stage.querySelector('#bd-apc')?.addEventListener('change', (e) => { state.boardAttPc = Number(e.target.value) || 0; render(); });
    stage.querySelector('#bd-dpc')?.addEventListener('change', (e) => { state.boardDefPc = Number(e.target.value) || 0; render(); });
    stage.querySelector('#bd-spur')?.addEventListener('change', (e) => { state.boardSpur = e.target.checked; render(); });
    stage.querySelector('#bd-aboard')?.addEventListener('change', (e) => { state.boardAboard = e.target.checked; render(); });

    stage.querySelector('#btn-roll-board')?.addEventListener('click', () => {
      if (!bAtt || !bDef) return;
      const rA = roll3d6();
      const rB = roll3d6();
      const res = resolveBoardingExchange({
        attSoldiers: bAtt.soldiers,
        attDeckhands: bAtt.deckhands + (bAtt.rowersCommitted ? bAtt.crewAtOarsOrSails : 0),
        defSoldiers: bDef.soldiers,
        defDeckhands: bDef.deckhands + (bDef.rowersCommitted ? bDef.crewAtOarsOrSails : 0),
        defRailFrontage: bDef.railFrontage,
        boardDiff: bDef.board - bAtt.board,
        spurBridged: state.boardSpur,
        alreadyAboard: state.boardAboard,
        attPcActs: state.boardAttPc,
        defPcActs: state.boardDefPc,
        defQuicklimed: (bDef.quicklimeRounds || 0) > 0,
        defSoaped: (bDef.soapRounds || 0) > 0,
        defLashed: bDef.lashedLine,
        rollA: rA.total,
        rollB: rB.total,
      });
      if (!res.blocked) {
        if (res.winner === 'A') {
          state.boardConsecWins += 1;
          if (state.boardConsecWins >= 2 && !state.boardAboard) {
            state.boardAboard = true;
            res.summary += ' TWO IN A ROW — ATTACKERS BREAK ABOARD THE DECK!';
          }
        } else {
          state.boardConsecWins = 0;
        }
      }
      state.boardResult = res;
      render();
    });

    stage.querySelector('#btn-apply-board')?.addEventListener('click', () => {
      if (!bAtt || !bDef || !state.boardResult) return;
      // Armored soldiers fall first in boarding (§7.4)
      const takeBoardLoss = (sh, n) => {
        const sol = Math.min(sh.soldiers, n);
        sh.soldiers -= sol;
        sh.deckhands = Math.max(0, sh.deckhands - (n - sol));
      };
      takeBoardLoss(bAtt, state.boardResult.attLoss);
      takeBoardLoss(bDef, state.boardResult.defLoss);
      host.toast(`Applied boarding losses (−${state.boardResult.attLoss} Att / −${state.boardResult.defLoss} Def).`, 'danger');
      state.boardResult = null;
      render();
    });

    stage.querySelector('#btn-roll-dc')?.addEventListener('click', () => {
      const sh = getShip(stage.querySelector('#dc-ship').value);
      const task = stage.querySelector('#dc-task').value;
      const sk = Number(stage.querySelector('#dc-skill').value) || 12;
      const extra = Number(stage.querySelector('#dc-extra').value) || 0;
      const carp = stage.querySelector('#dc-carp').checked;
      const target = sk + extra + (task === 'leak' && carp ? 2 : 0);
      const r = roll3d6();
      const ev = evaluate3d6(target, r.total);
      if (sh) {
        if (ev.success) {
          if (task === 'fire') sh.fireStage = Math.max(0, sh.fireStage - 1);
          else sh.leaks = Math.max(0, sh.leaks - 1);
        } else if (ev.outcome === 'crit_failure') {
          if (task === 'fire') sh.fireStage = Math.min(3, sh.fireStage + 1);
          else sh.leaks += 1;
        }
      }
      state.dcResult = `[${r.dice.join('+')}] = ${r.total} vs ${target} → <strong>${ev.label}</strong> (${task === 'fire' ? `Fire Stage now ${sh?.fireStage}` : `Leaks now ${sh?.leaks}`})`;
      render();
    });

    stage.querySelector('#btn-roll-morale')?.addEventListener('click', () => {
      const sh = getShip(stage.querySelector('#mr-ship').value);
      if (!sh) return;
      const eff = computeEffectiveShipStats(sh, state.windDir, state.skyRating, { deadCalm: state.deadCalm });
      const ldr = Number(stage.querySelector('#mr-ldr').value) || 12;
      const heal = stage.querySelector('#mr-heal').checked ? 1 : 0;
      const target = ldr + eff.moraleMod + heal;
      const r = roll3d6();
      const ev = evaluate3d6(target, r.total);
      if (!ev.success) sh.moraleFailures += 1;
      const note = ev.success
        ? 'Crew holds fast!'
        : sh.moraleFailures >= 2
          ? 'SECOND FAILURE — CREW SURRENDERS OR FLEES!'
          : 'FIRST FAILURE — Chaos on deck (no free hands act next round / yield rail)!';
      state.moraleResult = `<strong>${esc(sh.name)}:</strong> [${r.dice.join('+')}] = ${r.total} vs ${target} → <strong>${ev.label}</strong> · ${note}`;
      render();
    });

    stage.querySelector('#btn-roll-gs')?.addEventListener('click', () => {
      const sk = Number(stage.querySelector('#gs-skill').value) || 10;
      const coast = Number(stage.querySelector('#gs-coast').value) || 0;
      const fleet = stage.querySelector('#gs-fleet').checked ? -5 : 0;
      const target = sk + coast + fleet;
      const r = roll3d6();
      const ev = evaluate3d6(target, r.total);
      state.graySailResult = `[${r.dice.join('+')}] = ${r.total} vs ${target} → <strong>${ev.success ? 'The night sea stays quiet.' : 'A GRAY SAIL BLOTS OUT THE STARS ABOVE THE BURNING DECK! (Fright Check −4 to −6!)'}</strong>`;
      render();
    });

    stage.querySelector('#btn-roll-open')?.addEventListener('click', () => {
      const a = Number(stage.querySelector('#op-a').value) || 12;
      const b = Number(stage.querySelector('#op-b').value) || 11;
      const rA = roll3d6();
      const rB = roll3d6();
      const qc = evaluateQuickContest(a, rA.total, b, rB.total);
      state.openingResult = `Ally ${rA.total} vs ${a} · Foe ${rB.total} vs ${b} → <strong>${qc.winner === 'tie' ? 'Tie — no Opening Edge.' : `${qc.winner === 'A' ? 'ALLY' : 'FOE'} wins Opening Edge (MoV ${qc.marginOfVictory})!`}</strong>`;
      render();
    });
  }

  // =========================================================================
  // TAB 4: SHIP STAT TABLE, BASE IMPACT MATRIX, HEIGHT TABLE & PC STATIONS
  // =========================================================================
  function renderReferenceView(stage) {
    stage.innerHTML = `
      <div class="stack">
        <div class="card card-rakmond stack">
          <h3>Canonical Ship &amp; Crew Table (NAVAL_COMBAT_V2 §2.1–2.2)</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Ship</th><th>TL</th><th>Drive</th><th>Board</th><th>Spd</th><th>Hand</th><th>Hull</th><th>Imp</th><th>Bow</th><th>Move</th><th>Crew (Need / Sol / Deck)</th><th>Rail</th><th>Days</th></tr></thead>
              <tbody>
                ${templates.map((t) => `
                  <tr>
                    <td><strong>${esc(t.name)}</strong></td>
                    <td>TL${t.tl}</td>
                    <td>${esc(t.drive)}</td>
                    <td class="mono">${t.board}${t.castleBoard ? ` (${t.castleBoard})` : ''}</td>
                    <td class="mono">${t.speed >= 0 ? '+' : ''}${t.speed}</td>
                    <td class="mono">${t.handling >= 0 ? '+' : ''}${t.handling}</td>
                    <td class="mono">${t.hull}</td>
                    <td class="mono">${t.impact}</td>
                    <td>${esc(t.bowType)}</td>
                    <td class="mono">${t.move}</td>
                    <td class="mono">${t.crew.total} (${t.crew.needed} / ${t.crew.soldiers} / ${t.crew.deckhands})</td>
                    <td class="mono">${t.crew.railFrontage}</td>
                    <td class="mono">${t.days}d</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid-2" style="align-items:start;">
          <div class="card card-hakkak stack">
            <h3>Base Impact Target Matrix (Before Side &amp; Maneuver)</h3>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr><th>Attacker ↓ / Target →</th>${templates.map((t) => `<th>${esc(t.name.split(' ')[0])} (${t.hull})</th>`).join('')}</tr>
                </thead>
                <tbody>
                  ${templates.map((a) => `
                    <tr>
                      <td><strong>${esc(a.name.split(' ')[0])} (${a.impact})</strong></td>
                      ${templates.map((d) => `<td class="mono">${10 + a.impact - d.hull}</td>`).join('')}
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card card-itrax stack">
            <h3>Graded Height Defense Table (§7.2)</h3>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Vertical Diff</th><th>Lower Fighter Def</th><th>Upper Fighter Def</th></tr></thead>
                <tbody>
                  <tr><td>Up to 0.5 shield</td><td class="mono">−1</td><td class="mono">+1</td></tr>
                  <tr><td>Up to 1 shield</td><td class="mono">−2</td><td class="mono">+2</td></tr>
                  <tr><td>Up to 2 shields</td><td class="mono">−3</td><td class="mono">+3</td></tr>
                  <tr><td>More than 2 shields</td><td colspan="2" class="muted">No melee (requires ladder, rope, mast, or Spur bridge)</td></tr>
                </tbody>
              </table>
            </div>
            <div class="muted" style="font-size:0.78rem;">War Galley Spur bridge reduces vertical difference by 1 shield. Weapon Reach past 1 brings a higher foe 1 shield closer.</div>
          </div>
        </div>

        <div class="card stack">
          <h3>PC Battle Stations (§6.2 — 1 Action / Ship Round, Counts as 5 Men)</h3>
          <div class="grid-2" style="gap:0.45rem;">
            ${(navalData.pcStations || []).map((st) => `
              <div class="inline-panel" style="font-size:0.84rem;">
                <strong>${esc(st.station)}</strong> <span class="badge">${esc(st.skill)}</span>
                <div class="muted" style="margin-top:0.2rem;">${esc(st.effect)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  render();
  return () => {};
}
