// Tool 5: Combat Maneuvers & Wounding Desk (Upgraded from v0.7.3 to TRPG 1.0.0)

import { roll3d6 } from '../core/dice.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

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

  function render() {
    const w = calcWound();
    const cats = ['All', 'Offense', 'Defense', 'Melee', 'Ranged', 'Movement', 'Esoteric', 'Tactical'];
    const shown = state.filter === 'All' ? c.maneuvers : c.maneuvers.filter((m) => m.category === state.filter);

    root.innerHTML = `
      <div class="stack">
        <div class="grid-2">
          <!-- DAMAGE & WOUNDING RESOLVER -->
          <div class="card card-itrax stack">
            <div class="card-header">
              <h2>Wounding, DR &amp; Hit Location Resolver</h2>
              <button class="sm accent" id="btn-roll-loc">Roll 3d6 Hit Location</button>
            </div>
            ${state.rolledLoc ? `<div class="alert">${state.rolledLoc}</div>` : ''}
            <div class="grid-3">
              <label class="field">Basic Dmg<input id="cm-dmg" type="number" min="0" value="${state.rawDmg}" /></label>
              <label class="field">Armor DR<input id="cm-dr" type="number" min="0" value="${state.dr}" /></label>
              <label class="field">Target HP<input id="cm-hp" type="number" min="1" value="${state.targetHp}" /></label>
              <label class="field">Damage Type
                <select id="cm-type">${c.damageTypes.map((d) => `<option value="${d.id}" ${state.dmgType === d.id ? 'selected' : ''}>${esc(d.label)}</option>`).join('')}</select>
              </label>
              <label class="field">Hit Location
                <select id="cm-loc">${c.hitLocations.map((l) => `<option value="${l.id}" ${state.locId === l.id ? 'selected' : ''}>${esc(l.name)} (${l.pen})</option>`).join('')}</select>
              </label>
              <label class="row" style="margin-top:1rem; font-size:0.82rem;">
                <input type="checkbox" id="cm-flex" ${state.flexible ? 'checked' : ''} /> Flexible Armor (*)
              </label>
            </div>

            <div class="stat-grid">
              <div class="stat-box"><div class="lbl">Eff DR</div><div class="val">${w.effDr}</div></div>
              <div class="stat-box"><div class="lbl">Penetrating</div><div class="val">${w.pen}</div></div>
              <div class="stat-box"><div class="lbl">Wound Mult</div><div class="val">×${w.mult}</div></div>
              <div class="stat-box"><div class="lbl">Final Injury</div><div class="val" style="color:var(--itrax);">${w.injury} HP</div></div>
              <div class="stat-box"><div class="lbl">Shock Next Turn</div><div class="val">-${w.shock}</div></div>
            </div>

            <div class="stack">
              ${w.bluntTrauma > 0 ? `<div class="alert warn"><strong>Blunt Trauma:</strong> 0 penetrated flexible armor, deals <strong>${w.bluntTrauma} HP</strong> crushing trauma!</div>` : ''}
              ${w.majorWound ? `<div class="alert danger"><strong>MAJOR WOUND (&gt;½ HP)!</strong> HT roll or stunned &amp; knocked down! ${w.bleeding ? '<strong>BLEEDING: -1 HP/min until First Aid/Surgery!</strong>' : ''}</div>` : ''}
              ${w.crippleLimb || w.crippleExt ? `<div class="alert danger"><strong>LIMB / EXTREMITY CRIPPLED!</strong> Excess injury lost.</div>` : ''}
              <div class="muted"><strong>${esc(w.loc.name)} (${w.loc.pen}):</strong> ${esc(w.loc.note)}</div>
            </div>
          </div>

          <!-- ACTIVE DEFENSES & SPEED/RANGE -->
          <div class="card card-rakmond stack">
            <div class="card-header">
              <h2>Active Defenses &amp; Speed/Range</h2>
              <span class="badge">TRPG 1.0.0</span>
            </div>
            <div class="alert">
              <strong>Shock does NOT penalize Active Defenses.</strong> 3–4 always succeeds; 17–18 always fails.
              <ul style="margin:0.35rem 0 0 1.1rem; padding:0;">
                <li><strong>Dodge:</strong> <code>floor(Basic Speed) + 3 − Encumbrance</code> (only defense vs The Gift).</li>
                <li><strong>Parry:</strong> <code>3 + floor(Weapon/2)</code> (-4 cumulative extra parries; -2 fencing).</li>
                <li><strong>Block:</strong> <code>3 + floor(Shield/2)</code> (1/turn; not vs Gift/gas).</li>
                <li><strong>Retreat (1/turn vs melee):</strong> +3 Dodge, +1 Block/Parry (+3 Fencing/Brawling).</li>
              </ul>
            </div>
            <div class="row" style="border-top:1px solid var(--border); padding-top:0.6rem;">
              <label class="field">Range + Speed (sd)<input id="cm-range" type="number" min="0" value="${state.rangeSd}" /></label>
              <span style="margin-top:0.85rem;">Speed/Range Modifier: <span class="badge danger">${speedRangeMod(state.rangeSd)}</span></span>
            </div>
            <div class="muted"><strong>Combat Fatigue (&gt;10s):</strong> 1 FP/min (None) → 5 FP/min (Extra-Heavy); +1 in heat.</div>
          </div>
        </div>

        <!-- MANEUVERS TABLE -->
        <div class="card card-hakkak stack">
          <div class="card-header">
            <h2>Combat Maneuvers (TRPG 1.0.0 — Upgraded from v0.7.3)</h2>
            <div class="row">
              ${cats.map((cat) => `<button class="sm ${state.filter === cat ? 'primary' : ''}" data-mcat="${cat}">${cat}</button>`).join('')}
            </div>
          </div>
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
    bindNum('#cm-range', 'rangeSd');
    root.querySelector('#cm-type')?.addEventListener('change', (e) => { state.dmgType = e.target.value; render(); });
    root.querySelector('#cm-loc')?.addEventListener('change', (e) => { state.locId = e.target.value; render(); });
    root.querySelector('#cm-flex')?.addEventListener('change', (e) => { state.flexible = e.target.checked; render(); });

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
      state.rolledLoc = `Rolled [${r.dice.join('+')}] = <strong>${r.total}</strong> → Hit Location: <strong>${locId.toUpperCase()}</strong>`;
      render();
    });
  }

  render();
  return () => {};
}
