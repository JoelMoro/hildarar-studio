// Tool 3 (v0.10): Naval Combat V2 Command Table — Midnight Torean Chart, Wind Rose, Morale, Boarding & Volleys

import { roll3d6 } from '../core/dice.js';
import { calculateNavalGift } from '../core/gift.js';
import {
  HEX_DIRS,
  stepHex,
  hexDistance,
  computeEffectiveShipStats,
  resolveImpact,
  resolveVolley,
} from '../core/naval.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const HEX_SIZE = 34;
const COLS = 8;
const ROWS = 5;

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
  const navalData = host.data.shipsV2 || { ships: [], skyRatings: [], roundSteps: [] };
  const templates = navalData.ships;

  function makeShipInstance(templateId, name, side, q, r, facing) {
    const t = templates.find((s) => s.id === templateId) || templates[3];
    return {
      id: `ship-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      templateId: t.id,
      name,
      side,
      drive: t.drive,
      board: t.board,
      speed: t.speed,
      handling: t.handling,
      hull: t.hull,
      impact: t.impact,
      bowType: t.bowType,
      crewTotal: t.crew.total,
      crewNeeded: t.crew.needed,
      crewAtOarsOrSails: t.crew.needed,
      soldiers: t.crew.soldiers,
      initialSoldiers: t.crew.soldiers,
      deckhands: t.crew.deckhands,
      railFrontage: t.crew.railFrontage,
      q,
      r,
      facing,
      posture: 'Maneuver',
      seafarer: 12,
      giftBonus: 0,
      commanderBonus: 0,
      initMos: null,
      sprintRounds: 0,
      leaks: 0,
      damagedOarBanks: 0,
      fireStage: 0,
      hullOpen: false,
    };
  }

  function createDefaultState() {
    const ships = [
      makeShipInstance('war_galley', 'Santa Eulàlia (Galley)', 'ally', 1, 2, 2),
      makeShipInstance('round_merchant', 'La Paludenca (Merchant)', 'ally', 2, 3, 1),
      makeShipInstance('fast_raider', 'Corsair Lleny I', 'foe', 6, 1, 5),
      makeShipInstance('penteconter', 'Iron Beak (Penteconter)', 'foe', 5, 2, 4),
    ];
    return {
      round: 1,
      step: 1,
      skyRating: 4,
      windDir: 2,
      windNote: 'Steady Torean breeze.',
      selectedShipId: ships[0].id,
      ships,
      impactResult: '',
      volleyResult: '',
      giftResult: '',
    };
  }

  let state = host.loadState(host.keys.navalState, null);
  if (!state || !Array.isArray(state.ships) || !state.ships.length) {
    state = createDefaultState();
  }
  state.ships.forEach((s) => { if (s.initialSoldiers == null) s.initialSoldiers = s.soldiers; });

  function save() {
    host.saveState(host.keys.navalState, state);
  }

  function render() {
    save();
    const sky = navalData.skyRatings.find((s) => s.rating === state.skyRating) || navalData.skyRatings[0];
    const wind = HEX_DIRS[state.windDir];
    const selected = state.ships.find((s) => s.id === state.selectedShipId) || state.ships[0];
    const sortedInit = [...state.ships].sort((a, b) => (a.initMos ?? 999) - (b.initMos ?? 999));

    // Midnight Torean Sea Nautical SVG
    let hexSvg = '';
    for (let q = 0; q < COLS; q++) {
      for (let rOff = 0; rOff < ROWS; rOff++) {
        const r = rOff - Math.floor(q / 2);
        const { x, y } = axialToPixel(q, r);
        const isSelHex = selected && selected.q === q && selected.r === r;
        hexSvg += `<polygon points="${hexPolygonPoints(x, y, HEX_SIZE - 1)}" fill="${isSelHex ? '#244761' : '#183044'}" stroke="${isSelHex ? '#e8d5a8' : '#3b5d78'}" stroke-width="${isSelHex ? 1.5 : 0.95}" data-hex-q="${q}" data-hex-r="${r}" style="cursor:pointer;" />`;
        hexSvg += `<text x="${x}" y="${y + HEX_SIZE - 8}" text-anchor="middle" font-size="7.5" fill="#7094b0" pointer-events="none">${q},${r}</text>`;
      }
    }

    // Engraved Brass Wind Compass Rose
    hexSvg += `
      <g transform="translate(454, 40)">
        <circle cx="0" cy="0" r="25" fill="#152434" fill-opacity="0.94" stroke="#c8aa6e" stroke-width="1.3" />
        <circle cx="0" cy="0" r="21" fill="none" stroke="#c8aa6e" stroke-opacity="0.35" stroke-width="0.7" stroke-dasharray="2,2" />
        <text x="0" y="-13" text-anchor="middle" font-size="6.5" font-weight="700" fill="#e8d5a8" letter-spacing="1">WIND</text>
        <g transform="rotate(${wind.angleDeg})">
          <line x1="-11" y1="0" x2="10" y2="0" stroke="#4fd1e3" stroke-width="2.2" />
          <polygon points="15,0 8,-4.5 8,4.5" fill="#4fd1e3" />
        </g>
        <text x="0" y="19" text-anchor="middle" font-size="7.5" font-weight="700" fill="#f0e6d2">${wind.label}</text>
      </g>
    `;

    for (const sh of state.ships) {
      const { x, y } = axialToPixel(sh.q, sh.r);
      const dir = HEX_DIRS[sh.facing];
      const color = sh.side === 'ally' ? '#4d9c62' : '#c94934';
      const isSel = selected && sh.id === selected.id;
      hexSvg += `
        <g transform="translate(${x},${y}) rotate(${dir.angleDeg})" data-ship-click="${sh.id}" style="cursor:pointer;">
          <polygon points="18,0 -12,-10 -8,0 -12,10" fill="${color}" stroke="${isSel ? '#f0d28c' : '#e3d9c6'}" stroke-width="${isSel ? 2.4 : 1.1}" />
          <circle cx="0" cy="0" r="2.6" fill="#0c0a08" />
        </g>
        <text x="${x}" y="${y - 16}" text-anchor="middle" font-size="9.2" font-weight="700" fill="#e3d9c6" stroke="#0c151d" stroke-width="2.8" paint-order="stroke" pointer-events="none">${esc(sh.name.replace(/\s*\([^)]*\)/, '').trim())}</text>
        ${sh.fireStage > 0 ? `<circle cx="${x + 14}" cy="${y - 11}" r="4.5" fill="#e6671a" stroke="#fff3da" stroke-width="1" />` : ''}
        ${sh.leaks > 0 ? `<circle cx="${x - 14}" cy="${y - 11}" r="4.5" fill="#4aa0e8" stroke="#fff3da" stroke-width="1" />` : ''}
      `;
    }

    // Check any adjacent/grappled boarding pairs (0 hex distance)
    const boardingPairs = [];
    for (let i = 0; i < state.ships.length; i++) {
      for (let j = i + 1; j < state.ships.length; j++) {
        if (state.ships[i].side !== state.ships[j].side && hexDistance(state.ships[i], state.ships[j]) === 0) {
          boardingPairs.push([state.ships[i], state.ships[j]]);
        }
      }
    }

    root.innerHTML = `
      <div class="stack">
        <div class="folio-header">
          <div>
            <div class="eyebrow">Folio VI · Naval Combat V2 (Audit Revision)</div>
            <h2>Torean Sea Command Table</h2>
          </div>
          <div class="row">
            <span class="badge warn">Round ${state.round}</span>
            <button class="sm" id="btn-prev-round">− Round</button>
            <button class="sm primary" id="btn-next-round">Next Round (+1)</button>
            <button class="sm" id="btn-reset-naval">Reset Battle</button>
          </div>
        </div>

        <div class="card card-rakmond stack">
          <div class="row space-between">
            <div class="row">
              <label class="row" style="font-size:0.84rem;"><strong>Sky Rating:</strong>
                <select id="sel-sky">
                  ${navalData.skyRatings.map((s) => `<option value="${s.rating}" ${state.skyRating === s.rating ? 'selected' : ''}>${s.rating} — ${s.name}</option>`).join('')}
                </select>
              </label>
              <span class="badge">Wind → ${wind.label}</span>
              <button class="sm accent" id="btn-wind-shift">Roll Wind Shift (3d6 ≥ 15)</button>
            </div>
            <div class="muted"><strong>Sky ${sky.rating}:</strong> ${esc(sky.notes)} · <em>${esc(state.windNote)}</em></div>
          </div>

          <div class="row">
            ${navalData.roundSteps.map((st) => `
              <button class="sm ${state.step === st.step ? 'primary' : ''}" data-step="${st.step}" title="${esc(st.desc)}">${st.step}. ${esc(st.title)}</button>
            `).join('')}
          </div>
          <div class="alert">
            <strong>Step ${state.step} — ${esc(navalData.roundSteps[state.step - 1]?.title)}:</strong> ${esc(navalData.roundSteps[state.step - 1]?.desc)}
          </div>
        </div>

        ${boardingPairs.length ? `
          <div class="alert warn">
            <strong>Part VII — Grappling &amp; Rail Frontage Active (0 hex):</strong>
            ${boardingPairs.map(([a, b]) => {
              const diff = a.board - b.board;
              const highNote = diff === 0 ? 'Equal Board height' : diff > 0 ? `${esc(a.name)} +${diff} Board height advantage` : `${esc(b.name)} +${Math.abs(diff)} Board height advantage`;
              return `<div style="margin-top:0.2rem;"><strong>${esc(a.name)}</strong> (Rail ${a.railFrontage}, Soldiers ${a.soldiers}) ↔ <strong>${esc(b.name)}</strong> (Rail ${b.railFrontage}, Soldiers ${b.soldiers}) · <em>${highNote}</em></div>`;
            }).join('')}
          </div>
        ` : ''}

        <div class="grid-2">
          <div class="card stack">
            <div class="card-header">
              <h3>Midnight Sea Hex Chart (1 hex = 75 shields)</h3>
              <span class="muted">Click ship to select · Click hex to move</span>
            </div>
            <svg class="hex-svg" viewBox="0 0 495 360">${hexSvg}</svg>
            ${selected ? renderSelectedControls(selected, wind) : ''}
          </div>

          <div class="card card-itrax stack">
            <div class="card-header">
              <h3>Fleet &amp; Initiative Order</h3>
              <button class="sm primary" id="btn-roll-init">Roll All Initiatives</button>
            </div>
            <div class="muted" style="font-size:0.78rem;">Ordered <strong>lowest MoS first</strong> (highest sees all moves and answers last).</div>

            <div class="stack" style="gap:0.55rem;">
              ${sortedInit.map((sh) => {
                const eff = computeEffectiveShipStats(sh, state.windDir, state.skyRating);
                const freeHands = sh.soldiers + sh.deckhands;
                const dist = selected && selected.id !== sh.id ? hexDistance(selected, sh) : null;
                const lostPct = sh.initialSoldiers > 0 ? Math.round(((sh.initialSoldiers - sh.soldiers) / sh.initialSoldiers) * 100) : 0;
                const moraleFlag = lostPct >= 75 ? '75% LOST (Morale -4!)' : lostPct >= 50 ? '50% LOST (Morale -2!)' : lostPct >= 25 ? '25% LOST (Morale Check)' : '';
                return `
                  <div class="inline-panel" style="padding:0.6rem 0.72rem; border-color:${selected?.id === sh.id ? 'var(--gold)' : 'var(--hairline)'}; background:${selected?.id === sh.id ? 'rgba(184,145,82,0.1)' : 'rgba(12,10,8,0.55)'}; border-left:3px solid ${sh.side === 'ally' ? 'var(--moss)' : 'var(--cinnabar-bright)'}; cursor:pointer;" data-select-ship="${sh.id}">
                    <div class="row space-between">
                      <strong>${esc(sh.name)}</strong>
                      <div class="row" style="gap:0.3rem;">
                        ${dist !== null ? `<span class="badge">${dist} hex</span>` : ''}
                        ${sh.initMos !== null ? `<span class="badge ok">MoS ${sh.initMos >= 0 ? '+' : ''}${sh.initMos}</span>` : ''}
                        <span class="badge">${sh.posture}</span>
                        <span class="badge warn">Mv ${eff.move}</span>
                      </div>
                    </div>
                    <div class="muted" style="font-size:0.76rem; margin-top:0.28rem;">
                      ${sh.drive} · Bow: ${sh.bowType} · Board ${sh.board} · Hull ${sh.hull} · Leaks ${sh.leaks} · Fire ${sh.fireStage} · Soldiers ${sh.soldiers}/${sh.initialSoldiers} (Rail ${sh.railFrontage}, Hands ${freeHands})
                      ${eff.sinking ? ' · <strong style="color:var(--cinnabar-bright);">SINKING!</strong>' : ''}
                      ${eff.rowersSpent ? ' · <strong style="color:var(--gold-bright);">ROWERS SPENT!</strong>' : ''}
                      ${moraleFlag ? ` · <strong style="color:var(--cinnabar-bright);">${moraleFlag}</strong>` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>

            <div class="row" style="border-top:1px solid var(--hairline); padding-top:0.65rem;">
              <select id="add-ship-tpl" style="flex:1;">
                ${templates.map((t) => `<option value="${t.id}">${esc(t.name)} (TL${t.tl} ${t.drive})</option>`).join('')}
              </select>
              <select id="add-ship-side">
                <option value="ally">Ally</option>
                <option value="foe">Foe</option>
              </select>
              <button class="sm accent" id="btn-add-ship">+ Add Ship</button>
            </div>
          </div>
        </div>

        <div class="grid-3">
          <div class="card card-hakkak stack">
            <h3>Spur / Ram Impact Resolver</h3>
            <div class="row">
              <label class="field" style="flex:1;">Attacker
                <select id="imp-att">${state.ships.map((s) => `<option value="${s.id}">${esc(s.name)} (Imp ${s.impact})</option>`).join('')}</select>
              </label>
              <label class="field" style="flex:1;">Target
                <select id="imp-def">${state.ships.map((s) => `<option value="${s.id}" ${s.side === 'foe' ? 'selected' : ''}>${esc(s.name)} (Hull ${s.hull})</option>`).join('')}</select>
              </label>
            </div>
            <div class="row">
              <label class="field">Side
                <select id="imp-side"><option>Flank</option><option>Stern</option><option>Bow</option></select>
              </label>
              <button class="primary" id="btn-resolve-impact" style="margin-top:0.9rem;">Roll 3d6 Impact</button>
            </div>
            ${state.impactResult ? `<div class="alert">${state.impactResult}</div>` : '<div class="muted">Requires Full Speed &amp; beating target initiative.</div>'}
          </div>

          <div class="card card-itrax stack">
            <h3>Volley Resolver (Long &amp; Close)</h3>
            <div class="row">
              <label class="field">Range (hex)<input id="vol-range" type="number" min="0" max="4" value="1" style="width:60px;" /></label>
              <label class="field">Higher<input id="vol-high" type="number" min="0" value="0" style="width:58px;" /></label>
              <label class="field">Stance (0 hex)
                <select id="vol-stance"><option value="hold">Hold</option><option value="cover">Cover (1/4)</option><option value="jump">Jump</option></select>
              </label>
            </div>
            <div class="row">
              <label class="row" style="font-size:0.8rem;"><input type="checkbox" id="vol-armored" checked /> Armored (12)</label>
              <label class="row" style="font-size:0.8rem;"><input type="checkbox" id="vol-pavise" /> Pavises (−2)</label>
              <label class="row" style="font-size:0.8rem;"><input type="checkbox" id="vol-unarm" /> Unarmored Target</label>
            </div>
            <button class="primary" id="btn-resolve-volley">Roll 3d6 Volley</button>
            ${state.volleyResult ? `<div class="alert">${state.volleyResult}</div>` : '<div class="muted">Auto-applies Sky Rating penalties &amp; MoS 5+ PC strike.</div>'}
          </div>

          <div class="card card-rakmond stack">
            <h3>The Gift at Sea (Step 3)</h3>
            <div class="row">
              <label class="field">Element<select id="ng-elem"><option>Wind</option><option>Water</option></select></label>
              <label class="field">FP (1–4)<input id="ng-fp" type="number" min="1" max="4" value="2" style="width:56px;" /></label>
              <label class="field">Seafarer<input id="ng-sea" type="number" value="12" style="width:56px;" /></label>
            </div>
            <button class="primary" id="btn-calc-ng">Compute Naval Gift</button>
            ${state.giftResult ? `<div class="alert">${state.giftResult}</div>` : '<div class="muted">1 working/round per ship. Seafarer 12 (+1) / 15 (+2), max +5.</div>'}
          </div>
        </div>
      </div>
    `;

    bindEvents(selected);
  }

  function renderSelectedControls(sh, wind) {
    const eff = computeEffectiveShipStats(sh, state.windDir, state.skyRating);
    return `
      <div class="inline-panel stack" style="gap:0.6rem;">
        <div class="row space-between">
          <strong>${esc(sh.name)}</strong>
          <div class="row">
            <button class="sm" id="btn-turn-l">↺ Turn L</button>
            <button class="sm primary" id="btn-move-fwd">▲ Move Forward</button>
            <button class="sm" id="btn-turn-r">↻ Turn R</button>
          </div>
        </div>
        <div class="row">
          <label class="field">Posture
            <select id="sel-posture">
              <option ${sh.posture === 'Full Speed' ? 'selected' : ''}>Full Speed</option>
              <option ${sh.posture === 'Maneuver' ? 'selected' : ''}>Maneuver</option>
            </select>
          </label>
          <label class="field">Seafarer<input id="sel-seafarer" type="number" value="${sh.seafarer}" style="width:56px;" /></label>
          <label class="field">Leaks<input id="sel-leaks" type="number" min="0" value="${sh.leaks}" style="width:52px;" /></label>
          <label class="field">Fire (0-3)<input id="sel-fire" type="number" min="0" max="3" value="${sh.fireStage}" style="width:52px;" /></label>
          ${sh.drive === 'Oars' ? `<label class="field">Sprint<input id="sel-sprint" type="number" min="0" max="12" value="${sh.sprintRounds}" style="width:52px;" /></label>` : ''}
          <label class="field">Soldiers<input id="sel-soldiers" type="number" min="0" value="${sh.soldiers}" style="width:56px;" /></label>
          <button class="sm danger" id="btn-remove-ship" style="margin-top:0.9rem;">Remove</button>
        </div>
        <div class="row space-between">
          <div class="row" style="gap:0.3rem;">
            <button class="sm" id="btn-quick-leak">+1 Leak</button>
            <button class="sm" id="btn-quick-fire">+1 Fire</button>
            <button class="sm" id="btn-quick-cas">−1 Soldier</button>
          </div>
          <div class="muted" style="font-size:0.75rem;">Speed ${eff.speed >= 0 ? '+' : ''}${eff.speed} · Hand ${eff.handling >= 0 ? '+' : ''}${eff.handling} · Move ${eff.move} · Facing ${HEX_DIRS[sh.facing].label} (Wind → ${wind.label})</div>
        </div>
      </div>
    `;
  }

  function bindEvents(selected) {
    root.querySelector('#btn-prev-round')?.addEventListener('click', () => { state.round = Math.max(1, state.round - 1); render(); });
    root.querySelector('#btn-next-round')?.addEventListener('click', () => {
      state.round += 1;
      state.step = 1;
      state.ships.forEach((s) => { s.initMos = null; if (s.drive === 'Oars' && s.posture === 'Full Speed') s.sprintRounds += 1; });
      host.toast(`Advanced to Round ${state.round}.`, 'ok');
      render();
    });
    root.querySelector('#sel-sky')?.addEventListener('change', (e) => { state.skyRating = Number(e.target.value); render(); });
    root.querySelector('#btn-wind-shift')?.addEventListener('click', () => {
      const r = roll3d6();
      if (r.total >= 15) {
        const delta = Math.random() < 0.5 ? 1 : -1;
        state.windDir = (state.windDir + delta + 6) % 6;
        state.windNote = `Rolled ${r.total} (≥15): Wind SHIFTS to ${HEX_DIRS[state.windDir].label}!`;
        host.toast(`Wind shifted to ${HEX_DIRS[state.windDir].label} (rolled ${r.total})!`, 'danger');
      } else {
        state.windNote = `Rolled ${r.total} (<15): Wind holds steady toward ${HEX_DIRS[state.windDir].label}.`;
        host.toast(`Wind steady (${r.total} < 15).`);
      }
      render();
    });

    root.querySelectorAll('[data-step]').forEach((b) => {
      b.addEventListener('click', () => { state.step = Number(b.dataset.step); render(); });
    });

    root.querySelectorAll('[data-ship-click],[data-select-ship]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        state.selectedShipId = el.dataset.shipClick || el.dataset.selectShip;
        render();
      });
    });

    root.querySelectorAll('[data-hex-q]').forEach((poly) => {
      poly.addEventListener('click', () => {
        if (!selected) return;
        selected.q = Number(poly.dataset.hexQ);
        selected.r = Number(poly.dataset.hexR);
        render();
      });
    });

    if (selected) {
      root.querySelector('#btn-turn-l')?.addEventListener('click', () => { selected.facing = (selected.facing + 5) % 6; render(); });
      root.querySelector('#btn-turn-r')?.addEventListener('click', () => { selected.facing = (selected.facing + 1) % 6; render(); });
      root.querySelector('#btn-move-fwd')?.addEventListener('click', () => {
        const next = stepHex(selected.q, selected.r, selected.facing);
        if (next.q >= 0 && next.q < COLS) { selected.q = next.q; selected.r = next.r; }
        render();
      });
      root.querySelector('#btn-quick-leak')?.addEventListener('click', () => { selected.leaks += 1; render(); });
      root.querySelector('#btn-quick-fire')?.addEventListener('click', () => { selected.fireStage = Math.min(3, selected.fireStage + 1); render(); });
      root.querySelector('#btn-quick-cas')?.addEventListener('click', () => { selected.soldiers = Math.max(0, selected.soldiers - 1); render(); });
      root.querySelector('#sel-posture')?.addEventListener('change', (e) => { selected.posture = e.target.value; render(); });
      root.querySelector('#sel-seafarer')?.addEventListener('change', (e) => { selected.seafarer = Number(e.target.value) || 10; render(); });
      root.querySelector('#sel-leaks')?.addEventListener('change', (e) => { selected.leaks = Math.max(0, Number(e.target.value) || 0); render(); });
      root.querySelector('#sel-fire')?.addEventListener('change', (e) => { selected.fireStage = Math.max(0, Math.min(3, Number(e.target.value) || 0)); render(); });
      root.querySelector('#sel-sprint')?.addEventListener('change', (e) => { selected.sprintRounds = Math.max(0, Number(e.target.value) || 0); render(); });
      root.querySelector('#sel-soldiers')?.addEventListener('change', (e) => { selected.soldiers = Math.max(0, Number(e.target.value) || 0); render(); });
      root.querySelector('#btn-remove-ship')?.addEventListener('click', () => {
        state.ships = state.ships.filter((s) => s.id !== selected.id);
        state.selectedShipId = state.ships[0]?.id || null;
        render();
      });
    }

    root.querySelector('#btn-add-ship')?.addEventListener('click', () => {
      const tplId = root.querySelector('#add-ship-tpl').value;
      const side = root.querySelector('#add-ship-side').value;
      const t = templates.find((x) => x.id === tplId);
      const s = makeShipInstance(tplId, `${t.name} #${state.ships.length + 1}`, side, side === 'ally' ? 1 : 6, 1, side === 'ally' ? 2 : 5);
      state.ships.push(s);
      state.selectedShipId = s.id;
      host.toast(`Added ${esc(s.name)} to fleet.`, 'ok');
      render();
    });

    root.querySelector('#btn-roll-init')?.addEventListener('click', () => {
      state.ships.forEach((sh) => {
        const eff = computeEffectiveShipStats(sh, state.windDir, state.skyRating);
        const mod = eff.drifting ? 0 : sh.posture === 'Full Speed' ? eff.speed : eff.handling;
        const target = sh.seafarer + mod + (sh.giftBonus || 0) + (sh.commanderBonus || 0);
        const r = roll3d6();
        sh.initMos = target - r.total;
      });
      state.step = 4;
      host.toast('Rolled Seafarer Initiative (sorted lowest MoS first).', 'ok');
      render();
    });

    root.querySelector('#btn-resolve-impact')?.addEventListener('click', () => {
      const att = state.ships.find((s) => s.id === root.querySelector('#imp-att').value);
      const def = state.ships.find((s) => s.id === root.querySelector('#imp-def').value);
      const sideEntered = root.querySelector('#imp-side').value;
      if (!att || !def) return;
      const r = roll3d6();
      const res = resolveImpact({
        attackerImpact: att.impact,
        targetHull: def.hull,
        sideEntered,
        defenderManeuver: def.posture === 'Maneuver',
        bowType: att.bowType,
        rollTotal: r.total,
      });
      state.impactResult = `<strong>${esc(att.name)} (${att.bowType}) → ${esc(def.name)} (${sideEntered}):</strong> Rolled [${r.dice.join('+')}] = ${r.total} vs <strong>${res.targetNum}</strong> (MoS ${res.mos >= 0 ? '+' : ''}${res.mos}).<br/><strong>Damage:</strong> ${esc(res.damage)}<br/><strong>Stuck:</strong> ${esc(res.stuck)}`;
      render();
    });

    root.querySelector('#btn-resolve-volley')?.addEventListener('click', () => {
      const r = roll3d6();
      const res = resolveVolley({
        isArmoredShooters: root.querySelector('#vol-armored').checked,
        rangeHexes: Number(root.querySelector('#vol-range').value) || 0,
        targetHigherBy: Number(root.querySelector('#vol-high').value) || 0,
        hasPavises: root.querySelector('#vol-pavise').checked,
        skyRating: state.skyRating,
        stance: root.querySelector('#vol-stance').value,
        targetUnarmored: root.querySelector('#vol-unarm').checked,
        rollTotal: r.total,
      });
      state.volleyResult = `Rolled [${r.dice.join('+')}] = ${r.total} vs <strong>${res.targetNum}</strong> → <strong>${res.casualties} casualties</strong> (${esc(res.note)}). ${res.pcHitWarning ? `<br/><strong style="color:var(--cinnabar-bright);">${esc(res.pcHitWarning)}</strong>` : ''}`;
      render();
    });

    root.querySelector('#btn-calc-ng')?.addEventListener('click', () => {
      const res = calculateNavalGift({
        knowledge: root.querySelector('#ng-elem').value,
        fp: Number(root.querySelector('#ng-fp').value) || 1,
        seafarerSkill: Number(root.querySelector('#ng-sea').value) || 10,
      });
      state.giftResult = `<strong>Bonus: +${res.totalBonus}</strong> (Base +${res.baseBonus}, Synergy +${res.synergy}; Draw Limit requires Eff Skill <strong>${res.minSkill}+</strong>). ${esc(res.special)}`;
      render();
    });

    root.querySelector('#btn-reset-naval')?.addEventListener('click', () => {
      state = createDefaultState();
      host.toast('Naval battle reset to default fleet.', 'ok');
      render();
    });
  }

  render();
  return () => {};
}
