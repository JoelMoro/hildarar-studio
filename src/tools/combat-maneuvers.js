// Tool 5 (v0.10): Combat Maneuvers, Interactive Hit-Location Anatomy, Wounding & Critical Hit Roller

import { roll3d6 } from '../core/dice.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const CRIT_TABLE = {
  3: 'TRIPLE DAMAGE (×3) — Catastrophic blow!',
  4: 'ARMOR DIVISOR (½ DR) — Strike finds a seam in the plates!',
  5: 'DOUBLE DAMAGE (×2) — Devastating wound!',
  6: 'MAXIMUM NORMAL DAMAGE — Full dice value!',
  7: 'MAJOR WOUND — Target must roll HT or be stunned & knocked down!',
  8: 'DOUBLE SHOCK + CRIPPLE — If limb/extremity, crippled for 1d turns; double shock!',
  9: 'Normal damage (no extra critical effect).',
  10: 'Normal damage (no extra critical effect).',
  11: 'Normal damage (no extra critical effect).',
  12: 'DROP ITEM — Victim drops whatever is held in hand (or loses footing)!',
  13: 'MAJOR WOUND — Target rolls HT or stunned & knocked down!',
  14: 'MAJOR WOUND — Target rolls HT or stunned & knocked down!',
  15: 'MAXIMUM NORMAL DAMAGE — Full dice value!',
  16: 'DOUBLE DAMAGE (×2) — Devastating wound!',
  17: 'ARMOR DIVISOR (½ DR) — Strike slips past armor!',
  18: 'TRIPLE DAMAGE (×3) — Catastrophic blow!',
};

export function mountCombatManeuvers(root, host) {
  const c = host.data.combatV1 || { maneuvers: [], hitLocations: [], damageTypes: [], speedRange: [] };
  const state = {
    filter: 'All',
    rawDmg: 7,
    dr: 3,
    divisor: 1,
    flexible: true,
    dmgType: 'cut',
    locId: 'torso',
    targetHp: 11,
    rolledLoc: '',
    critBanner: '',
    rangeSd: 10,
  };

  function calcWound() {
    const loc = c.hitLocations.find((l) => l.id === state.locId) || c.hitLocations[4];
    const dt = c.damageTypes.find((d) => d.id === state.dmgType) || c.damageTypes[4];
    const effDr = Math.floor((Number(state.dr) + (loc.extraDr || 0)) / Math.max(1, Number(state.divisor) || 1));
    const pen = Math.max(0, Number(state.rawDmg) - effDr);

    let mult = dt.mult;
    if (loc.woundOverride === 4) mult = 4;
    else if (loc.woundOverride === 'limb' || loc.woundOverride === 'extremity') {
      if (['pi', 'pi+', 'pi++', 'imp'].includes(dt.id)) mult = 1;
    } else if (loc.woundOverride === 'neck') {
      if (dt.id === 'cr') mult = 1.5;
      if (dt.id === 'cut') mult = 2;
    } else if (loc.woundOverride === 'vitals') {
      if (['pi', 'pi+', 'pi++', 'imp'].includes(dt.id)) mult = 3;
    }

    let injury = pen > 0 ? Math.max(1, Math.floor(pen * mult)) : 0;
    let bluntTrauma = 0;
    if (pen === 0 && state.flexible && state.rawDmg > 0) {
      bluntTrauma = dt.id === 'cr' ? Math.floor(state.rawDmg / 5) : Math.floor(state.rawDmg / 10);
      injury = bluntTrauma;
    }

    const shock = Math.min(4, injury);
    const majorWound = injury > state.targetHp / 2;
    const crippleLimb = loc.woundOverride === 'limb' && injury > state.targetHp / 2;
    const crippleExt = loc.woundOverride === 'extremity' && injury > state.targetHp / 3;
    const bleeding = majorWound && (dt.id === 'cut' || (dt.id === 'imp' && loc.id === 'torso'));

    return { loc, effDr, pen, mult, injury, bluntTrauma, shock, majorWound, crippleLimb, crippleExt, bleeding };
  }

  function speedRangeMod(val) {
    for (const [maxV, mod] of c.speedRange) {
      if (val <= maxV) return mod;
    }
    return -15;
  }

  function renderHitFigure() {
    const fill = (id) => (state.locId === id ? '#b53d2a' : '#25201a');
    const cls = (id) => `body-zone ${state.locId === id ? 'is-active' : ''}`;
    return `
      <div class="body-svg-wrap" style="padding:0.55rem;">
        <div class="eyebrow" style="margin-bottom:0.35rem;">Click Target Zone</div>
        <svg viewBox="0 0 180 280" width="146" height="228">
          <!-- Skull / Face / Eye -->
          <path d="M72,32 A18,18 0 0,1 108,32 Z" class="${cls('skull')}" data-hit-zone="skull" fill="${fill('skull')}" stroke="#8c7a5b" stroke-width="1"/>
          <path d="M72,32 A18,18 0 0,0 108,32 Z" class="${cls('face')}" data-hit-zone="face" fill="${fill('face')}" stroke="#8c7a5b" stroke-width="1"/>
          <circle cx="90" cy="30" r="3.5" class="${cls('eye')}" data-hit-zone="eye" fill="${state.locId === 'eye' ? '#f0d28c' : '#120f0c'}" stroke="#b89152" stroke-width="0.9"/>
          <!-- Neck -->
          <rect x="81" y="51" width="18" height="11" rx="2" class="${cls('neck')}" data-hit-zone="neck" fill="${fill('neck')}" stroke="#8c7a5b" stroke-width="1"/>
          <!-- Torso & Vitals -->
          <path d="M62,64 L118,64 L113,136 L67,136 Z" class="${cls('torso')}" data-hit-zone="torso" fill="${fill('torso')}" stroke="#8c7a5b" stroke-width="1.1"/>
          <ellipse cx="90" cy="96" rx="13" ry="16" class="${cls('vitals')}" data-hit-zone="vitals" fill="${state.locId === 'vitals' ? '#d95a45' : '#332520'}" stroke="#b89152" stroke-width="0.9" stroke-dasharray="2,2"/>
          <!-- Groin -->
          <polygon points="73,138 107,138 90,156" class="${cls('groin')}" data-hit-zone="groin" fill="${fill('groin')}" stroke="#8c7a5b" stroke-width="1"/>
          <!-- Arms -->
          <rect x="40" y="66" width="18" height="66" rx="4" class="${cls('arms')}" data-hit-zone="arms" fill="${fill('arms')}" stroke="#8c7a5b" stroke-width="1"/>
          <rect x="122" y="66" width="18" height="66" rx="4" class="${cls('arms')}" data-hit-zone="arms" fill="${fill('arms')}" stroke="#8c7a5b" stroke-width="1"/>
          <!-- Hands -->
          <circle cx="49" cy="144" r="9.5" class="${cls('hand')}" data-hit-zone="hand" fill="${fill('hand')}" stroke="#8c7a5b" stroke-width="1"/>
          <circle cx="131" cy="144" r="9.5" class="${cls('hand')}" data-hit-zone="hand" fill="${fill('hand')}" stroke="#8c7a5b" stroke-width="1"/>
          <!-- Legs -->
          <rect x="68" y="156" width="19" height="90" rx="4" class="${cls('legs')}" data-hit-zone="legs" fill="${fill('legs')}" stroke="#8c7a5b" stroke-width="1"/>
          <rect x="93" y="156" width="19" height="90" rx="4" class="${cls('legs')}" data-hit-zone="legs" fill="${fill('legs')}" stroke="#8c7a5b" stroke-width="1"/>
          <!-- Feet -->
          <rect x="64" y="250" width="23" height="15" rx="3" class="${cls('foot')}" data-hit-zone="foot" fill="${fill('foot')}" stroke="#8c7a5b" stroke-width="1"/>
          <rect x="93" y="250" width="23" height="15" rx="3" class="${cls('foot')}" data-hit-zone="foot" fill="${fill('foot')}" stroke="#8c7a5b" stroke-width="1"/>
        </svg>
        <div class="badge warn" style="margin-top:0.25rem;">${esc(state.locId.toUpperCase())}</div>
      </div>
    `;
  }

  function render() {
    const w = calcWound();
    const cats = ['All', 'Offense', 'Defense', 'Melee', 'Ranged', 'Movement', 'Esoteric', 'Tactical'];
    const shown = state.filter === 'All' ? c.maneuvers : c.maneuvers.filter((m) => m.category === state.filter);

    root.innerHTML = `
      <div class="stack">
        <div class="folio-header">
          <div>
            <div class="eyebrow">Folio VIII · To Earn the Scars (TRPG 1.0.0)</div>
            <h2>Combat Maneuvers &amp; Wounding Desk</h2>
          </div>
          <div class="row">
            <button class="sm accent" id="btn-roll-loc">Roll 3d6 Hit Location</button>
            <button class="sm danger" id="btn-roll-crit">Roll 3d6 Critical Hit</button>
          </div>
        </div>

        ${state.rolledLoc ? `<div class="alert">${state.rolledLoc}</div>` : ''}
        ${state.critBanner ? `<div class="alert danger">${state.critBanner}</div>` : ''}

        <div class="grid-2">
          <!-- DAMAGE & WOUNDING RESOLVER -->
          <div class="card card-itrax stack">
            <div class="card-header">
              <h3>Wounding, DR &amp; Hit Location Resolver</h3>
              <span class="badge danger">Injury ${w.injury} HP</span>
            </div>
            <div style="display:grid; grid-template-columns:162px minmax(0,1fr); gap:0.9rem; align-items:start;">
              ${renderHitFigure()}
              <div class="stack" style="gap:0.7rem;">
                <div class="grid-2" style="gap:0.55rem;">
                  <label class="field">Basic Dmg<input id="cm-dmg" type="number" min="0" value="${state.rawDmg}" /></label>
                  <label class="field">Armor DR<input id="cm-dr" type="number" min="0" value="${state.dr}" /></label>
                  <label class="field">Target HP<input id="cm-hp" type="number" min="1" value="${state.targetHp}" /></label>
                  <label class="field">DR Divisor<input id="cm-div" type="number" min="1" value="${state.divisor}" /></label>
                </div>
                <label class="field">Damage Type
                  <select id="cm-type">${c.damageTypes.map((d) => `<option value="${d.id}" ${state.dmgType === d.id ? 'selected' : ''}>${esc(d.label)}</option>`).join('')}</select>
                </label>
                <label class="field">Hit Location
                  <select id="cm-loc">${c.hitLocations.map((l) => `<option value="${l.id}" ${state.locId === l.id ? 'selected' : ''}>${esc(l.name)} (${l.pen})</option>`).join('')}</select>
                </label>
                <label class="row" style="font-size:0.82rem;">
                  <input type="checkbox" id="cm-flex" ${state.flexible ? 'checked' : ''} /> Flexible Armor (*) — Blunt Trauma
                </label>
              </div>
            </div>

            <div class="stat-grid">
              <div class="stat-box"><div class="lbl">Eff DR</div><div class="val">${w.effDr}</div></div>
              <div class="stat-box"><div class="lbl">Penetrating</div><div class="val">${w.pen}</div></div>
              <div class="stat-box"><div class="lbl">Wound Mult</div><div class="val">×${w.mult}</div></div>
              <div class="stat-box"><div class="lbl">Final Injury</div><div class="val" style="color:var(--cinnabar-bright);">${w.injury} HP</div></div>
              <div class="stat-box"><div class="lbl">Shock Next</div><div class="val">−${w.shock}</div></div>
            </div>

            <div class="stack" style="gap:0.45rem;">
              ${w.bluntTrauma > 0 ? `<div class="alert warn"><strong>Blunt Trauma:</strong> 0 penetrated flexible armor, deals <strong>${w.bluntTrauma} HP</strong> crushing trauma!</div>` : ''}
              ${w.majorWound ? `<div class="alert danger"><strong>MAJOR WOUND (&gt;½ HP)!</strong> HT roll or stunned &amp; knocked down! ${w.bleeding ? '<strong>BLEEDING: −1 HP/min until First Aid/Surgery!</strong>' : ''}</div>` : ''}
              ${w.crippleLimb || w.crippleExt ? `<div class="alert danger"><strong>LIMB / EXTREMITY CRIPPLED!</strong> Excess injury lost.</div>` : ''}
              <div class="muted"><strong>${esc(w.loc.name)} (${w.loc.pen}):</strong> ${esc(w.loc.note)}</div>
            </div>
          </div>

          <!-- ACTIVE DEFENSES & SPEED/RANGE -->
          <div class="card card-rakmond stack">
            <div class="card-header">
              <h3>Active Defenses &amp; Speed/Range</h3>
              <span class="badge">TRPG 1.0.0</span>
            </div>
            <div class="alert">
              <strong>Shock does NOT penalize Active Defenses.</strong> 3–4 always succeeds; 17–18 always fails.
              <ul style="margin:0.4rem 0 0 1.15rem; padding:0; display:flex; flex-direction:column; gap:0.25rem;">
                <li><strong>Dodge:</strong> <code>floor(Basic Speed) + 3 − Encumbrance</code> (only defense vs The Gift).</li>
                <li><strong>Parry:</strong> <code>3 + floor(Weapon/2)</code> (−4 cumulative extra parries; −2 fencing).</li>
                <li><strong>Block:</strong> <code>3 + floor(Shield/2)</code> (1/turn; not vs Gift/gas).</li>
                <li><strong>Retreat (1/turn vs melee):</strong> +3 Dodge, +1 Block/Parry (+3 Fencing/Brawling).</li>
              </ul>
            </div>
            <div class="inline-panel row space-between">
              <label class="field">Range + Speed (sd)<input id="cm-range" type="number" min="0" value="${state.rangeSd}" /></label>
              <div style="text-align:right;">
                <div class="eyebrow">Speed / Range Mod</div>
                <div class="mono" style="font-size:1.45rem; font-weight:700; color:var(--cinnabar-bright);">${speedRangeMod(state.rangeSd)}</div>
              </div>
            </div>
            <div class="inline-panel stack" style="gap:0.35rem; font-size:0.82rem;">
              <div class="eyebrow">Critical Hit Summary (3d6)</div>
              <div class="muted"><code>3/18</code> ×3 dmg · <code>4/17</code> ½ DR · <code>5/16</code> ×2 dmg · <code>6/15</code> max dmg · <code>7/13–14</code> Major Wound · <code>8</code> Double Shock + Cripple · <code>12</code> Drop item.</div>
            </div>
            <div class="muted"><strong>Combat Fatigue (&gt;10s):</strong> 1 FP/min (None) → 5 FP/min (Extra-Heavy); +1 in heat.</div>
          </div>
        </div>

        <!-- MANEUVERS TABLE -->
        <div class="card card-hakkak stack">
          <div class="card-header">
            <h3>Combat Maneuvers (TRPG 1.0.0)</h3>
            <div class="row">
              ${cats.map((cat) => `<button class="sm ${state.filter === cat ? 'primary' : ''}" data-mcat="${cat}">${cat}</button>`).join('')}
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Maneuver</th><th>Movement</th><th>Active Defense</th><th>Key Effect</th></tr></thead>
              <tbody>
                ${shown.map((m) => `
                  <tr>
                    <td><strong>${esc(m.name)}</strong></td>
                    <td class="mono">${esc(m.move)}</td>
                    <td><span class="badge ${m.defense === 'NONE!' ? 'danger' : ''}">${esc(m.defense)}</span></td>
                    <td>${esc(m.effect)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    root.querySelectorAll('[data-mcat]').forEach((b) => {
      b.addEventListener('click', () => { state.filter = b.dataset.mcat; render(); });
    });
    const bindNum = (id, key) => root.querySelector(id)?.addEventListener('change', (e) => { state[key] = Number(e.target.value) || 0; render(); });
    bindNum('#cm-dmg', 'rawDmg');
    bindNum('#cm-dr', 'dr');
    bindNum('#cm-hp', 'targetHp');
    bindNum('#cm-div', 'divisor');
    bindNum('#cm-range', 'rangeSd');
    root.querySelector('#cm-type')?.addEventListener('change', (e) => { state.dmgType = e.target.value; render(); });
    root.querySelector('#cm-loc')?.addEventListener('change', (e) => { state.locId = e.target.value; render(); });
    root.querySelector('#cm-flex')?.addEventListener('change', (e) => { state.flexible = e.target.checked; render(); });

    root.querySelectorAll('[data-hit-zone]').forEach((z) => {
      z.addEventListener('click', () => { state.locId = z.dataset.hitZone; render(); });
    });

    root.querySelector('#btn-roll-loc')?.addEventListener('click', () => {
      const r = roll3d6();
      let locId = 'torso';
      if (r.total <= 4) locId = 'skull';
      else if (r.total === 5) locId = 'face';
      else if ([6, 7, 13, 14].includes(r.total)) locId = 'legs';
      else if ([8, 12].includes(r.total)) locId = 'arms';
      else if (r.total === 11) locId = 'groin';
      else if (r.total === 15) locId = 'hand';
      else if (r.total === 16) locId = 'foot';
      else if (r.total >= 17) locId = 'neck';
      state.locId = locId;
      state.rolledLoc = `Hit Location 3d6: [${r.dice.join('+')}] = <strong>${r.total}</strong> → <strong>${locId.toUpperCase()}</strong>`;
      render();
    });

    root.querySelector('#btn-roll-crit')?.addEventListener('click', () => {
      const r = roll3d6();
      state.critBanner = `<strong>Critical Hit Table 3d6:</strong> [${r.dice.join('+')}] = <strong>${r.total}</strong> → ${CRIT_TABLE[r.total]}`;
      host.toast(`Critical Hit [${r.total}]: ${CRIT_TABLE[r.total]}`, 'danger');
      render();
    });
  }

  render();
  return () => {};
}
