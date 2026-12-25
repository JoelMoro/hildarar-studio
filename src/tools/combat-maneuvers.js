// Folio VIII (v0.22): Combat Maneuvers, Wounding & DR Desk, Active Defenses, Tactical Calculators & Trauma Tracker
// 100% aligned with Hildarar TRPG 1.0.0 (L9950–10870, L15090–15663) & Pol's combat_maneuvers_reference.html

import { roll3d6, rollDice } from '../core/dice.js';

const TRACKER_KEY = 'hildarar_combat_tracker_v1';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function diceNotationFromFloat(val) {
  if (val <= 0) return '0';
  if (val < 1) {
    if (val <= 0.25) return '1d−3';
    if (val <= 0.5) return '1d−2';
    return '1d−1';
  }
  return `${Math.round(val)}d`;
}

export function mountCombatManeuvers(root, host) {
  const c = host.data.combatV1 || {
    maneuvers: [],
    hitLocations: [],
    damageTypes: [],
    speedRange: [],
    postures: [],
    opportunityFire: [],
    demolition: [],
    critHit: {},
    critMiss: {},
    poisons: [],
    afflictions: [],
  };

  const state = {
    tab: 'wound', // 'wound' | 'tactical' | 'maneuvers' | 'trauma'
    // Tab 1: Wounding & DR
    rawDmg: 7,
    dr: 3,
    divisor: 1,
    flexible: true,
    dmgType: 'cut',
    locId: 'torso',
    targetHp: 11,
    targetCurHp: 11,
    targetSt: 10,
    targetHt: 10,
    targetMale: true,
    rolledLoc: '',
    critBanner: '',
    critBannerKind: 'danger',
    // Tab 2: Active Defenses & Tactical
    defSpeed: 5.25,
    defEnc: 0,
    defWepSkill: 12,
    defShieldSkill: 11,
    defShieldDb: 2,
    defPosture: 'standing',
    defFacing: 'front', // front | side | back
    defRetreat: false,
    defFencing: false,
    defStunned: false,
    defLowHp: false,
    defAodInc: false,
    defOffHand: false,
    defExtraParries: 0,
    defHeightMode: 'trpg', // 'trpg' (±3) | 'naval' (§7.2 graded ♦)
    defHeightAdv: 0, // -2 | -1 | 0 | 1 | 2
    defRollOut: '',
    rangeSd: 10,
    speedSd: 0,
    sizeMod: 0,
    halfD: false,
    // Slam / Breakage / Explosion
    slamHp: 11,
    slamVel: 5,
    slamShieldDb: 0,
    brkDefWt: 1.5,
    brkAtkWt: 5.0,
    brkQuality: 'good', // cheap | good | fine | vfine
    expDice: 4,
    expDist: 3,
    expMat: 0,
    // Tab 3: Maneuvers
    mFilter: 'All',
    mQuery: '',
    // Tab 4: Trauma & Combat Tracker
    turnNum: 1,
    combatants: host.loadState(TRACKER_KEY, [
      { id: 'c1', name: 'Garrick of Palus', hp: 11, maxHp: 11, fp: 11, maxFp: 11, ht: 11, enc: 1, posture: 'Standing', shock: 0, stunned: false, bleeding: false, internalBleed: false, note: '' },
      { id: 'c2', name: 'Road Bandit', hp: 10, maxHp: 10, fp: 10, maxFp: 10, ht: 10, enc: 1, posture: 'Standing', shock: 0, stunned: false, bleeding: false, internalBleed: false, note: '' },
    ]),
    newName: '',
    newHp: 10,
    newFp: 10,
    newHt: 10,
    trackerLog: '',
  };

  function saveTracker() {
    host.saveState(TRACKER_KEY, state.combatants);
  }

  function speedRangeMod(val) {
    for (const [maxV, mod] of c.speedRange) {
      if (val <= maxV) return mod;
    }
    return -17;
  }

  function calcWound() {
    const loc = c.hitLocations.find((l) => l.id === state.locId) || c.hitLocations[4];
    const dt = c.damageTypes.find((d) => d.id === state.dmgType) || c.damageTypes[1];
    const raw = Math.max(0, Number(state.rawDmg) || 0);
    const div = Number(state.divisor) || 1;
    const baseDr = Math.max(0, Number(state.dr) || 0) + (dt.id === 'fat' ? 0 : (loc.extraDr || 0));

    // TRPG 1.0.0 L10358: Fractional divisor treats DR 0 as DR 1
    let effDr;
    if (div < 1) {
      const effectiveBase = baseDr === 0 ? 1 : baseDr;
      effDr = Math.floor(effectiveBase / div);
    } else {
      effDr = Math.floor(baseDr / div);
    }

    const eyeInvalid = loc.id === 'eye' && !['imp', 'pi-', 'pi', 'pi+', 'pi++'].includes(dt.id);
    const pen = Math.max(0, raw - effDr);

    let mult = dt.mult;
    if (dt.id !== 'fat') {
      if (loc.woundOverride === 4 && dt.id !== 'tox') mult = 4;
      else if (loc.woundOverride === 'eye') mult = dt.id === 'tox' ? 1 : 4;
      else if (loc.woundOverride === 'face') {
        if (dt.id === 'cor') mult = 1.5;
      } else if (loc.woundOverride === 'limb' || loc.woundOverride === 'extremity') {
        if (['pi', 'pi+', 'pi++', 'imp'].includes(dt.id)) mult = 1;
      } else if (loc.woundOverride === 'neck') {
        if (dt.id === 'cr' || dt.id === 'cor') mult = 1.5;
        if (dt.id === 'cut') mult = 2;
      } else if (loc.woundOverride === 'vitals') {
        if (['pi', 'pi+', 'pi++', 'imp'].includes(dt.id)) mult = 3;
      }
    }

    const uncappedInjury = pen > 0 ? Math.max(1, Math.floor(pen * mult)) : 0;
    let injury = uncappedInjury;
    let bluntTrauma = 0;

    // TRPG 1.0.0 L10363: Blunt Trauma ONLY for physical damage types (cr, cut, imp, pi)
    if (pen === 0 && state.flexible && raw > 0 && dt.physical) {
      bluntTrauma = dt.id === 'cr' ? Math.floor(raw / 5) : Math.floor(raw / 10);
      injury = bluntTrauma;
    }

    const hp = Math.max(1, Number(state.targetHp) || 10);
    const isFatigue = dt.id === 'fat';
    const corDrLost = dt.id === 'cor' ? Math.floor(raw / 5) : 0;

    // Crippling & Excess-Damage Cap (TRPG 1.0.0 L10498, L10530)
    const crippleLimb = !isFatigue && loc.woundOverride === 'limb' && uncappedInjury > hp / 2;
    const crippleExt = !isFatigue && loc.woundOverride === 'extremity' && uncappedInjury > hp / 3;
    let excessLost = 0;
    if (crippleLimb) {
      const cap = Math.floor(hp / 2) + 1;
      if (injury > cap) { excessLost = injury - cap; injury = cap; }
    } else if (crippleExt) {
      const cap = Math.floor(hp / 3) + 1;
      if (injury > cap) { excessLost = injury - cap; injury = cap; }
    }

    // Severance / Decapitation (L10430: >= 1.5x HP from cut/imp/pi on limb/extremity/neck)
    const severed = !isFatigue && ['limb', 'extremity', 'neck'].includes(loc.woundOverride) && ['cut', 'imp', 'pi', 'pi+', 'pi++'].includes(dt.id) && uncappedInjury >= hp * 1.5;

    // Eye blindness (> 1/10 HP) & Face blinding (Major Wound)
    const eyeBlinded = !isFatigue && loc.id === 'eye' && uncappedInjury > hp / 10;
    const majorWound = !isFatigue && (injury > hp / 2 || (loc.id === 'eye' && eyeBlinded) || (loc.id === 'skull' && injury > 0) || (loc.id === 'vitals' && injury > 0));
    const faceBlinded = !isFatigue && loc.id === 'face' && injury > hp / 2;

    // Shock (L10402: -1 per floor(HP/10) if HP >= 20; L10510: Groin cr doubles shock for males up to -8)
    let shock = 0;
    if (!isFatigue && injury > 0) {
      const step = hp >= 20 ? Math.floor(hp / 10) : 1;
      shock = Math.min(4, Math.floor(injury / step));
      if (loc.id === 'groin' && dt.id === 'cr' && state.targetMale) {
        shock = Math.min(8, shock * 2);
      }
    }

    // Knockdown HT penalty
    let kdPen = loc.knockdown || 0;
    if (loc.id === 'groin' && !state.targetMale) kdPen = 0;

    // Bleeding (L10406)
    const extBleeding = !isFatigue && injury > hp / 2 && dt.id === 'cut';
    const intBleeding = !isFatigue && injury > hp / 2 && dt.id === 'imp' && (loc.id === 'torso' || loc.id === 'vitals');

    // Knockback (L10435: cr always; cut ONLY if failed to penetrate DR)
    const st = Math.max(1, Number(state.targetSt) || 10);
    let knockback = 0;
    if (dt.id === 'cr' || (dt.id === 'cut' && pen === 0)) {
      knockback = st <= 3 ? raw : Math.floor(raw / st);
    }

    // Vital thresholds on current HP
    const curHp = Number(state.targetCurHp);
    const vitals = [];
    if (curHp <= -5 * hp) vitals.push({ kind: 'danger', text: `DEAD (−5×HP = ${-5 * hp} reached!)` });
    else if (curHp <= -hp) {
      const checks = Math.min(4, Math.floor(Math.abs(curHp) / hp));
      vitals.push({ kind: 'danger', text: `DEATH CHECK ZONE (−${checks}×HP): Immediate HT roll to avoid dying!` });
    }
    if (curHp <= 0 && curHp > -5 * hp) vitals.push({ kind: 'danger', text: '≤ 0 HP: Roll HT every turn or fall unconscious!' });
    else if (curHp < hp / 3) vitals.push({ kind: 'warn', text: `< ⅓ HP (${Math.ceil(hp / 3)}): Reeling — Basic Speed & Move HALVED (lowers Dodge)!` });

    return {
      loc, dt, effDr, pen, mult, uncappedInjury, injury, excessLost, bluntTrauma,
      corDrLost, shock, kdPen, majorWound, crippleLimb, crippleExt, severed,
      eyeBlinded, faceBlinded, eyeInvalid, extBleeding, intBleeding, knockback, isFatigue, vitals,
    };
  }

  function calcDefenses() {
    const post = c.postures.find((p) => p.id === state.defPosture) || c.postures[0];
    const baseSpeed = state.defLowHp ? state.defSpeed / 2 : state.defSpeed;
    const baseDodge = Math.max(1, Math.floor(baseSpeed) + 3 - Number(state.defEnc || 0));
    const baseParry = 3 + Math.floor((Number(state.defWepSkill) || 0) / 2);
    const baseBlock = 3 + Math.floor((Number(state.defShieldSkill) || 0) / 2);

    const db = state.defFacing === 'back' ? 0 : Number(state.defShieldDb || 0);
    const facingMod = state.defFacing === 'side' ? -2 : 0;
    const stunMod = state.defStunned ? -4 : 0;
    const aodMod = state.defAodInc ? 2 : 0;
    let heightMod = 0;
    if (state.defHeightAdv !== 0) {
      if (state.defHeightMode === 'trpg') heightMod = state.defHeightAdv > 0 ? 3 : -3;
      else heightMod = state.defHeightAdv > 0 ? (state.defHeightAdv === 1 ? 1 : 3) : (state.defHeightAdv === -1 ? -1 : -3);
    }

    const canRetreat = state.defRetreat && post.retreat && !state.defStunned;
    const retreatDodge = canRetreat ? 3 : 0;
    const retreatPB = canRetreat ? (state.defFencing ? 3 : 1) : 0;

    const common = db + facingMod + post.def + stunMod + aodMod + heightMod;
    const effDodge = state.defFacing === 'back' ? 0 : Math.max(1, baseDodge + common + retreatDodge);
    const parryStep = state.defFencing ? -2 : -4;
    const extraParryPen = (Number(state.defExtraParries) || 0) * parryStep;
    const offHandPen = state.defOffHand ? -2 : 0;
    const effParry = state.defFacing === 'back' ? 0 : Math.max(1, baseParry + common + retreatPB + extraParryPen + offHandPen);
    const effBlock = state.defFacing === 'back' ? 0 : Math.max(1, baseBlock + common + (canRetreat ? 1 : 0));

    return { post, baseDodge, baseParry, baseBlock, effDodge, effParry, effBlock, canRetreat, heightMod };
  }

  function renderHitFigure() {
    const fill = (id) => (state.locId === id ? '#c94b36' : '#26384b');
    const cls = (id) => `body-zone ${state.locId === id ? 'is-active' : ''}`;
    return `
      <div class="body-svg-wrap" style="padding:0.55rem;">
        <div class="eyebrow" style="margin-bottom:0.35rem;">Click Target Zone</div>
        <svg viewBox="0 0 180 280" width="146" height="228">
          <path d="M72,32 A18,18 0 0,1 108,32 Z" class="${cls('skull')}" data-hit-zone="skull" fill="${fill('skull')}" stroke="#8c7a5b" stroke-width="1"/>
          <path d="M72,32 A18,18 0 0,0 108,32 Z" class="${cls('face')}" data-hit-zone="face" fill="${fill('face')}" stroke="#8c7a5b" stroke-width="1"/>
          <circle cx="90" cy="30" r="3.5" class="${cls('eye')}" data-hit-zone="eye" fill="${state.locId === 'eye' ? '#f0d28c' : '#120f0c'}" stroke="#b89152" stroke-width="0.9"/>
          <rect x="81" y="51" width="18" height="11" rx="2" class="${cls('neck')}" data-hit-zone="neck" fill="${fill('neck')}" stroke="#8c7a5b" stroke-width="1"/>
          <path d="M62,64 L118,64 L113,136 L67,136 Z" class="${cls('torso')}" data-hit-zone="torso" fill="${fill('torso')}" stroke="#8c7a5b" stroke-width="1.1"/>
          <ellipse cx="90" cy="96" rx="13" ry="16" class="${cls('vitals')}" data-hit-zone="vitals" fill="${state.locId === 'vitals' ? '#d95a45' : '#332520'}" stroke="#b89152" stroke-width="0.9" stroke-dasharray="2,2"/>
          <polygon points="73,138 107,138 90,156" class="${cls('groin')}" data-hit-zone="groin" fill="${fill('groin')}" stroke="#8c7a5b" stroke-width="1"/>
          <rect x="40" y="66" width="18" height="66" rx="4" class="${cls('arms')}" data-hit-zone="arms" fill="${fill('arms')}" stroke="#8c7a5b" stroke-width="1"/>
          <rect x="122" y="66" width="18" height="66" rx="4" class="${cls('arms')}" data-hit-zone="arms" fill="${fill('arms')}" stroke="#8c7a5b" stroke-width="1"/>
          <circle cx="49" cy="144" r="9.5" class="${cls('hand')}" data-hit-zone="hand" fill="${fill('hand')}" stroke="#8c7a5b" stroke-width="1"/>
          <circle cx="131" cy="144" r="9.5" class="${cls('hand')}" data-hit-zone="hand" fill="${fill('hand')}" stroke="#8c7a5b" stroke-width="1"/>
          <rect x="68" y="156" width="19" height="90" rx="4" class="${cls('legs')}" data-hit-zone="legs" fill="${fill('legs')}" stroke="#8c7a5b" stroke-width="1"/>
          <rect x="93" y="156" width="19" height="90" rx="4" class="${cls('legs')}" data-hit-zone="legs" fill="${fill('legs')}" stroke="#8c7a5b" stroke-width="1"/>
          <rect x="64" y="250" width="23" height="15" rx="3" class="${cls('foot')}" data-hit-zone="foot" fill="${fill('foot')}" stroke="#8c7a5b" stroke-width="1"/>
          <rect x="93" y="250" width="23" height="15" rx="3" class="${cls('foot')}" data-hit-zone="foot" fill="${fill('foot')}" stroke="#8c7a5b" stroke-width="1"/>
        </svg>
        <div class="badge warn" style="margin-top:0.25rem;">${esc(state.locId.toUpperCase())}</div>
      </div>
    `;
  }

  function renderWoundTab(survivors) {
    const w = calcWound();
    return `
      ${state.rolledLoc ? `<div class="alert">${state.rolledLoc}</div>` : ''}
      ${state.critBanner ? `<div class="alert ${state.critBannerKind}">${state.critBanner}</div>` : ''}

      <div class="grid-2">
        <div class="card card-itrax stack">
          <div class="card-header">
            <h3>Wounding, DR &amp; Hit Location Resolver</h3>
            <span class="badge danger">${w.isFatigue ? `${w.injury} FP` : `${w.injury} HP`}</span>
          </div>

          <div class="row space-between" style="gap:0.5rem;">
            <label class="field" style="flex:1;">Load Target from Folio IV Survivors
              <select id="cm-load-surv">
                <option value="">— Manual Target Stats —</option>
                ${survivors.map((s) => `<option value="${esc(s.id)}">${esc(s.identity?.name || 'Unnamed')} (HP ${s.attributes?.currentHP ?? s.attributes?.HP}/${s.attributes?.HP}, ST ${s.attributes?.ST}, HT ${s.attributes?.HT})</option>`).join('')}
              </select>
            </label>
          </div>

          <div style="display:grid; grid-template-columns:162px minmax(0,1fr); gap:0.9rem; align-items:start;">
            ${renderHitFigure()}
            <div class="stack" style="gap:0.6rem;">
              <div class="grid-2" style="gap:0.5rem;">
                <label class="field">Basic Dmg<input id="cm-dmg" type="number" min="0" value="${state.rawDmg}" /></label>
                <label class="field">Armor DR<input id="cm-dr" type="number" min="0" value="${state.dr}" /></label>
                <label class="field">Max HP<input id="cm-hp" type="number" min="1" value="${state.targetHp}" /></label>
                <label class="field">Current HP<input id="cm-curhp" type="number" value="${state.targetCurHp}" /></label>
                <label class="field">Target ST<input id="cm-st" type="number" min="1" value="${state.targetSt}" /></label>
                <label class="field">DR Divisor
                  <select id="cm-div">
                    ${[0.1, 0.2, 0.5, 1, 2, 3, 5, 10].map((d) => `<option value="${d}" ${Number(state.divisor) === d ? 'selected' : ''}>(${d})</option>`).join('')}
                  </select>
                </label>
              </div>
              <label class="field">Damage Type
                <select id="cm-type">${c.damageTypes.map((d) => `<option value="${d.id}" ${state.dmgType === d.id ? 'selected' : ''}>${esc(d.label)}</option>`).join('')}</select>
              </label>
              <label class="field">Hit Location
                <select id="cm-loc">${c.hitLocations.map((l) => `<option value="${l.id}" ${state.locId === l.id ? 'selected' : ''}>${esc(l.name)} (${l.pen})</option>`).join('')}</select>
              </label>
              <div class="row" style="font-size:0.82rem; gap:0.9rem;">
                <label class="row" style="gap:0.35rem;"><input type="checkbox" id="cm-flex" ${state.flexible ? 'checked' : ''} /> Flexible (*) Blunt Trauma</label>
                <label class="row" style="gap:0.35rem;"><input type="checkbox" id="cm-male" ${state.targetMale ? 'checked' : ''} /> Male (Groin cr ×2 shock)</label>
              </div>
            </div>
          </div>

          <div class="stat-grid">
            <div class="stat-box"><div class="lbl">Eff DR</div><div class="val">${w.effDr}</div></div>
            <div class="stat-box"><div class="lbl">Penetrating</div><div class="val">${w.pen}</div></div>
            <div class="stat-box"><div class="lbl">Wound Mult</div><div class="val">×${w.mult}</div></div>
            <div class="stat-box"><div class="lbl">Final Injury</div><div class="val" style="color:var(--cinnabar-bright);">${w.injury} ${w.isFatigue ? 'FP' : 'HP'}</div></div>
            <div class="stat-box"><div class="lbl">Shock Next</div><div class="val">−${w.shock}</div></div>
          </div>

          <div class="row">
            <button class="sm danger" id="btn-apply-dmg">Apply ${w.injury} ${w.isFatigue ? 'FP' : 'HP'} to Current HP</button>
            <button class="sm" id="btn-reset-hp">Reset HP (${state.targetHp})</button>
          </div>

          <div class="stack" style="gap:0.42rem;">
            ${w.eyeInvalid ? `<div class="alert warn"><strong>Rule Check (L10554):</strong> Eye can ONLY be targeted by <code>imp</code> or <code>pi</code> attacks!</div>` : ''}
            ${w.bluntTrauma > 0 ? `<div class="alert warn"><strong>Blunt Trauma:</strong> 0 penetrated flexible armor → <strong>${w.bluntTrauma} HP</strong> crushing trauma (no wounding mult).</div>` : ''}
            ${w.corDrLost > 0 ? `<div class="alert warn"><strong>Corrosion (L10367):</strong> Destroys <strong>−${w.corDrLost} DR</strong> (armor first, then natural DR) against future attacks!</div>` : ''}
            ${w.knockback > 0 ? `<div class="alert"><strong>Knockback:</strong> Pushed <strong>${w.knockback} sd</strong> away! DX${w.knockback > 1 ? `−${w.knockback - 1}` : ''} roll or fall prone.</div>` : ''}
            ${w.severed ? `<div class="alert danger"><strong>SEVERED / DECAPITATED (≥ 1.5×HP)!</strong> Uncapped ${w.uncappedInjury} HP detaches the ${esc(w.loc.name)}!</div>` : ''}
            ${w.crippleLimb || w.crippleExt ? `<div class="alert danger"><strong>${w.crippleLimb ? 'LIMB' : 'EXTREMITY'} CRIPPLED!</strong> ${w.excessLost > 0 ? `Excess ${w.excessLost} HP injury lost (capped at ${w.injury} HP).` : ''}</div>` : ''}
            ${w.eyeBlinded ? `<div class="alert danger"><strong>EYE BLINDED (&gt;1/10 HP)!</strong></div>` : ''}
            ${w.faceBlinded ? `<div class="alert danger"><strong>FACE MAJOR WOUND:</strong> One eye blinded!</div>` : ''}
            ${w.majorWound ? `<div class="alert danger"><strong>MAJOR WOUND!</strong> Roll HT${w.kdPen ? ` (${w.kdPen})` : ''} or stunned &amp; knocked down (fail by 5+ = unconscious)! ${w.extBleeding ? '<strong>EXTERNAL BLEEDING: −1 HP/min until First Aid!</strong>' : ''} ${w.intBleeding ? '<strong>INTERNAL BLEEDING: −1 HP/min (needs Medicine/Surgery)!</strong>' : ''}</div>` : ''}
            ${w.vitals.map((v) => `<div class="alert ${v.kind}"><strong>Vital Threshold:</strong> ${v.text}</div>`).join('')}
            <div class="muted"><strong>${esc(w.loc.name)} (${w.loc.pen}):</strong> ${esc(w.loc.note)}</div>
          </div>
        </div>

        <!-- CRITICAL HIT & CRITICAL MISS DESK -->
        <div class="card card-drorn stack">
          <div class="card-header">
            <h3>Critical Hits, Critical Misses &amp; Vitals</h3>
            <span class="badge warn">TRPG 1.0.0 L10756–10815</span>
          </div>

          <div class="row">
            <button class="sm danger" id="btn-roll-crit-2">Roll 3d6 Critical Hit</button>
            <button class="sm warn" id="btn-roll-miss">Roll 3d6 Critical Miss</button>
            <button class="sm" id="btn-crit-def">Crit Defense (Fake-Out)</button>
          </div>

          <div class="inline-panel stack" style="gap:0.3rem; font-size:0.82rem;">
            <div class="eyebrow">When Criticals Trigger</div>
            <div><strong>Critical Hit (no defense!):</strong> Natural <code>3–4</code> always · <code>5</code> at eff. skill 15+ · <code>6</code> at eff. skill 16+.</div>
            <div><strong>Critical Miss:</strong> Natural <code>18</code> always · <code>17</code> at eff. skill ≤15 · Melee/Defense failure by <code>10+</code>.</div>
            <div><strong>Dodge / Block Crit Miss:</strong> Dodge → fall prone · Block → lose shield grip (1 Ready to recover).</div>
          </div>

          <div class="inline-panel stack" style="gap:0.25rem; font-size:0.8rem;">
            <div class="eyebrow">Critical Hit Table (3d6 · Target HT ${state.targetHt})</div>
            <div class="muted">
              <code>3 / 18</code> ×3 dmg · <code>4 / 17</code> ½ DR (after divisor) · <code>5 / 16</code> ×2 dmg · <code>6 / 15</code> Max dmg ·
              <code>7 / 13–14</code> Major Wound · <code>8</code> Double Shock (−8) + limb crippled <strong>${Math.max(2, 16 - Number(state.targetHt || 10))}s</strong> ·
              <code>9–11</code> Normal dmg · <code>12</code> Drop held item.
            </div>
          </div>

          <div class="inline-panel stack" style="gap:0.25rem; font-size:0.8rem;">
            <div class="eyebrow">Critical Miss Table (3d6)</div>
            <div class="muted">
              <code>3–4 / 17–18</code> Weapon breaks (resistant re-rolls) · <code>5 / 6</code> Hit self arm/leg (full / ½ dmg; imp/pi/ranged re-roll) ·
              <code>7 / 13</code> Lose balance (−2 def) · <code>8 / 12</code> Weapon turns (Ready) · <code>9–11</code> Drop (Cheap breaks!) ·
              <code>14</code> Swing flies 1d yd · <code>15</code> Strain shoulder (crippled 30m) · <code>16</code> Fall prone.
            </div>
          </div>

          <div class="inline-panel stack" style="gap:0.3rem; font-size:0.82rem;">
            <div class="eyebrow">Injury &amp; Fatigue Thresholds (HP ${state.targetHp})</div>
            <div class="muted">
              <strong>&lt; ⅓ HP (${Math.ceil(state.targetHp / 3) - 1}):</strong> Half Speed/Move/Dodge ·
              <strong>≤ 0 HP:</strong> HT/turn or unconscious ·
              <strong>−${state.targetHp} / −${state.targetHp * 2} / −${state.targetHp * 3} / −${state.targetHp * 4}:</strong> Death HT roll ·
              <strong>−${state.targetHp * 5}:</strong> Auto-death.<br/>
              <strong>Combat Fatigue (&gt;10s):</strong> 1 FP/min (None) → 5 FP/min (Extra-Heavy); +1 hot (+2 heavy).
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderTacticalTab() {
    const d = calcDefenses();
    const totalSR = Number(state.rangeSd || 0) + Number(state.speedSd || 0);
    const srMod = speedRangeMod(totalSR);
    const netRanged = srMod + Number(state.sizeMod || 0);

    // Slam math
    const slamRaw = ((Number(state.slamHp) || 10) * (Number(state.slamVel) || 0)) / 100;
    const slamNotation = diceNotationFromFloat(slamRaw);

    // Weapon Breakage (TRPG 1.0.0 L10268)
    const ratio = (Number(state.brkAtkWt) || 0) / Math.max(0.1, Number(state.brkDefWt) || 1);
    const qMod = { cheap: 2, good: 0, fine: -1, vfine: -2 }[state.brkQuality] || 0;
    const baseOdds = ratio >= 3 ? Math.floor(ratio) - 1 : 0;
    const finalOdds = baseOdds > 0 ? Math.max(0, baseOdds + qMod) : 0;

    // Explosion math
    const expRadius = 2 * Number(state.expDice || 1);
    const expDiv = Math.max(1, 3 * Number(state.expDist || 1));
    const dem = c.demolition[Number(state.expMat) || 0] || c.demolition[0];

    return `
      <div class="grid-2">
        <!-- LIVE ACTIVE DEFENSES CALCULATOR -->
        <div class="card card-rakmond stack">
          <div class="card-header">
            <h3>Active Defenses Calculator &amp; Roller</h3>
            <span class="badge">Shock NEVER penalizes Defense</span>
          </div>

          <div class="grid-3" style="gap:0.5rem;">
            <label class="field">Basic Speed<input id="def-spd" type="number" step="0.25" min="1" value="${state.defSpeed}" /></label>
            <label class="field">Encumbrance (0–4)<input id="def-enc" type="number" min="0" max="4" value="${state.defEnc}" /></label>
            <label class="field">Shield DB (0–3)<input id="def-db" type="number" min="0" max="3" value="${state.defShieldDb}" /></label>
            <label class="field">Weapon Skill<input id="def-wep" type="number" min="0" value="${state.defWepSkill}" /></label>
            <label class="field">Shield/Cloak Skill<input id="def-shd" type="number" min="0" value="${state.defShieldSkill}" /></label>
            <label class="field">Extra Parries<input id="def-xparry" type="number" min="0" max="6" value="${state.defExtraParries}" /></label>
          </div>

          <div class="grid-2" style="gap:0.5rem;">
            <label class="field">Posture
              <select id="def-posture">${c.postures.map((p) => `<option value="${p.id}" ${state.defPosture === p.id ? 'selected' : ''}>${esc(p.name)} (Def ${p.def})</option>`).join('')}</select>
            </label>
            <label class="field">Attack Facing
              <select id="def-facing">
                <option value="front" ${state.defFacing === 'front' ? 'selected' : ''}>Front Hexes (0)</option>
                <option value="side" ${state.defFacing === 'side' ? 'selected' : ''}>Side Hex (−2)</option>
                <option value="back" ${state.defFacing === 'back' ? 'selected' : ''}>Back Hex (NO DEFENSE!)</option>
              </select>
            </label>
            <label class="field">Height Difference
              <select id="def-height">
                <option value="0" ${state.defHeightAdv === 0 ? 'selected' : ''}>Level Ground (0)</option>
                <option value="1" ${state.defHeightAdv === 1 ? 'selected' : ''}>Higher (+${state.defHeightMode === 'trpg' ? 3 : 1})</option>
                <option value="2" ${state.defHeightAdv === 2 ? 'selected' : ''}>Much Higher (+3)</option>
                <option value="-1" ${state.defHeightAdv === -1 ? 'selected' : ''}>Lower (−${state.defHeightMode === 'trpg' ? 3 : 1})</option>
                <option value="-2" ${state.defHeightAdv === -2 ? 'selected' : ''}>Much Lower (−3)</option>
              </select>
            </label>
            <label class="field">Height Rule
              <select id="def-hmode">
                <option value="trpg" ${state.defHeightMode === 'trpg' ? 'selected' : ''}>TRPG 1.0.0 (±3 flat)</option>
                <option value="naval" ${state.defHeightMode === 'naval' ? 'selected' : ''}>Naval V2 §7.2 ♦ (±1/±3)</option>
              </select>
            </label>
          </div>

          <div class="row" style="font-size:0.81rem; gap:0.75rem;">
            <label class="row" style="gap:0.3rem;"><input type="checkbox" id="def-ret" ${state.defRetreat ? 'checked' : ''} /> Retreat (+3 D / +1 P·B)</label>
            <label class="row" style="gap:0.3rem;"><input type="checkbox" id="def-fenc" ${state.defFencing ? 'checked' : ''} /> Fencing/Brawling</label>
            <label class="row" style="gap:0.3rem;"><input type="checkbox" id="def-stun" ${state.defStunned ? 'checked' : ''} /> Stunned (−4)</label>
            <label class="row" style="gap:0.3rem;"><input type="checkbox" id="def-lowhp" ${state.defLowHp ? 'checked' : ''} /> &lt;⅓ HP (½ Speed)</label>
            <label class="row" style="gap:0.3rem;"><input type="checkbox" id="def-aod" ${state.defAodInc ? 'checked' : ''} /> AoD Increased (+2)</label>
            <label class="row" style="gap:0.3rem;"><input type="checkbox" id="def-off" ${state.defOffHand ? 'checked' : ''} /> Off-Hand Parry (−2)</label>
          </div>

          <div class="stat-grid">
            <div class="stat-box"><div class="lbl">Eff Dodge</div><div class="val">${d.effDodge || '—'}</div></div>
            <div class="stat-box"><div class="lbl">Eff Parry</div><div class="val">${d.effParry || '—'}</div></div>
            <div class="stat-box"><div class="lbl">Eff Block</div><div class="val">${d.effBlock || '—'}</div></div>
          </div>

          <div class="row">
            <button class="sm primary" data-roll-def="Dodge" data-def-val="${d.effDodge}" ${!d.effDodge ? 'disabled' : ''}>Roll Dodge (${d.effDodge})</button>
            <button class="sm accent" data-roll-def="Parry" data-def-val="${d.effParry}" ${!d.effParry ? 'disabled' : ''}>Roll Parry (${d.effParry})</button>
            <button class="sm" data-roll-def="Block" data-def-val="${d.effBlock}" ${!d.effBlock ? 'disabled' : ''}>Roll Block (${d.effBlock})</button>
          </div>
          ${state.defRollOut ? `<div class="alert">${state.defRollOut}</div>` : ''}
          ${state.defRetreat && !d.canRetreat ? `<div class="alert warn">Cannot Retreat while ${esc(d.post.name)} or Stunned!</div>` : ''}
        </div>

        <!-- SPEED / RANGE, SLAM, BREAKAGE & EXPLOSIONS -->
        <div class="stack">
          <div class="card card-hakkak stack">
            <div class="card-header">
              <h3>Ranged Speed / Range &amp; Opportunity Fire</h3>
              <span class="badge warn">Net ${netRanged >= 0 ? '+' : ''}${netRanged}</span>
            </div>
            <div class="grid-3" style="gap:0.5rem;">
              <label class="field">Range (sd)<input id="cm-range" type="number" min="0" value="${state.rangeSd}" /></label>
              <label class="field">Speed (sd/s)<input id="cm-spd" type="number" min="0" value="${state.speedSd}" /></label>
              <label class="field">Target SM<input id="cm-sm" type="number" value="${state.sizeMod}" /></label>
            </div>
            <div class="row space-between" style="font-size:0.83rem;">
              <span>Combined Speed+Range: <strong>${totalSR} sd</strong> → Mod <strong>${srMod}</strong></span>
              <label class="row" style="gap:0.35rem;"><input type="checkbox" id="cm-halfd" ${state.halfD ? 'checked' : ''} /> ≥ 1/2D Range (½ basic dmg)</label>
            </div>
            <div class="muted" style="font-size:0.8rem;">
              <strong>Opportunity Fire (Wait):</strong> ${c.opportunityFire.map((o) => `<code>${o.hexes}: ${o.pen}</code>`).join(' · ')} · Pop-Up Attack: <code>−2</code> (crossbow/thrown only, no Aim).
            </div>
          </div>

          <div class="card card-runsdar stack">
            <div class="card-header">
              <h3>Slam, Weapon Breakage &amp; Explosions</h3>
              <span class="badge">TRPG 1.0.0</span>
            </div>

            <div class="inline-panel stack" style="gap:0.45rem;">
              <div class="eyebrow">Slam / Shield Rush / Collision — (HP × Velocity) / 100</div>
              <div class="grid-3" style="gap:0.45rem;">
                <label class="field">Attacker HP<input id="sl-hp" type="number" min="1" value="${state.slamHp}" /></label>
                <label class="field">Rel. Velocity (sd/s)<input id="sl-vel" type="number" min="0" value="${state.slamVel}" /></label>
                <label class="field">Shield DB (Rush)<input id="sl-db" type="number" min="0" max="3" value="${state.slamShieldDb}" /></label>
              </div>
              <div class="row space-between" style="font-size:0.84rem;">
                <span>Damage: <strong>${slamNotation}${state.slamShieldDb > 0 ? `+${state.slamShieldDb}` : ''} cr</strong></span>
                <span class="muted">Win/Tie → foe DX or fall; ≥2× → auto-fall.</span>
              </div>
            </div>

            <div class="inline-panel stack" style="gap:0.45rem;">
              <div class="eyebrow">Parrying Heavy Weapons (≥ 3× Weight)</div>
              <div class="grid-3" style="gap:0.45rem;">
                <label class="field">Parrying Wt (kg)<input id="bk-def" type="number" step="0.1" min="0.1" value="${state.brkDefWt}" /></label>
                <label class="field">Incoming Wt (kg)<input id="bk-atk" type="number" step="0.1" min="0.1" value="${state.brkAtkWt}" /></label>
                <label class="field">Quality
                  <select id="bk-qual">
                    <option value="cheap" ${state.brkQuality === 'cheap' ? 'selected' : ''}>Cheap (+2)</option>
                    <option value="good" ${state.brkQuality === 'good' ? 'selected' : ''}>Good (0)</option>
                    <option value="fine" ${state.brkQuality === 'fine' ? 'selected' : ''}>Fine (−1)</option>
                    <option value="vfine" ${state.brkQuality === 'vfine' ? 'selected' : ''}>Very Fine (−2)</option>
                  </select>
                </label>
              </div>
              <div class="row space-between" style="font-size:0.84rem;">
                <span>Ratio: <strong>${ratio.toFixed(1)}×</strong></span>
                <span>Breakage: <strong style="color:${finalOdds > 0 ? 'var(--cinnabar-bright)' : 'var(--moss)'};">${finalOdds > 0 ? `${finalOdds}-in-6${finalOdds > 6 ? ' (Parry FAILS!)' : ''}` : 'Safe (< 3× weight)'}</strong></span>
              </div>
            </div>

            <div class="inline-panel stack" style="gap:0.45rem;">
              <div class="eyebrow">Explosions &amp; Demolition (Gift Fire / Blast)</div>
              <div class="grid-3" style="gap:0.45rem;">
                <label class="field">Blast Dice<input id="ex-dice" type="number" min="1" value="${state.expDice}" /></label>
                <label class="field">Distance (sd)<input id="ex-dist" type="number" min="1" value="${state.expDist}" /></label>
                <label class="field">Structure
                  <select id="ex-mat">${c.demolition.map((m, i) => `<option value="${i}" ${Number(state.expMat) === i ? 'selected' : ''}>${esc(m.material)}</option>`).join('')}</select>
                </label>
              </div>
              <div class="muted" style="font-size:0.82rem;">
                Blast Radius: <strong>${expRadius} sd</strong> · Collateral at ${state.expDist} sd: <strong>÷${expDiv}</strong> (round down) · Frag zone: <strong>${state.expDice * 5} sd</strong> (skill 15, cut).<br/>
                Structure <strong>${esc(dem.material)}</strong>: DR <strong>${dem.dr}</strong>, HP <strong>${dem.hp}</strong> (avg ${state.expDice}d = ${(state.expDice * 3.5).toFixed(1)}).
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderManeuversTab() {
    const cats = ['All', 'Offense', 'Defense', 'Melee', 'Ranged', 'Movement', 'Esoteric', 'Utility', 'Tactical', 'Passive'];
    const q = state.mQuery.trim().toLowerCase();
    const shown = c.maneuvers.filter((m) => (state.mFilter === 'All' || m.category === state.mFilter) && (!q || `${m.name} ${m.subtitle || ''} ${m.effect}`.toLowerCase().includes(q)));

    return `
      <div class="stack">
        <div class="card card-hakkak stack">
          <div class="card-header">
            <h3>Combat Maneuvers — Pol’s Complete Reference (13 Maneuvers)</h3>
            <div class="row">
              <input id="cm-msearch" type="search" placeholder="Search maneuvers…" value="${esc(state.mQuery)}" style="width:190px;" />
            </div>
          </div>
          <div class="row" style="gap:0.35rem;">
            ${cats.map((cat) => `<button class="sm ${state.mFilter === cat ? 'primary' : ''}" data-mcat="${cat}">${cat}</button>`).join('')}
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Maneuver</th><th>Movement</th><th>Active Defense</th><th>Full Effect &amp; Options</th></tr></thead>
              <tbody>
                ${shown.map((m) => `
                  <tr>
                    <td><strong>${esc(m.name)}</strong>${m.subtitle ? `<div class="muted" style="font-size:0.74rem;">${esc(m.subtitle)}</div>` : ''}</td>
                    <td class="mono" style="font-size:0.8rem;">${esc(m.move)}</td>
                    <td><span class="badge ${m.defense.includes('NONE') ? 'danger' : ''}">${esc(m.defense)}</span></td>
                    <td style="font-size:0.84rem;">${esc(m.effect)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid-2">
          <div class="card card-rakmond stack">
            <h3>The Step, Free Actions &amp; Postures</h3>
            <div class="inline-panel stack" style="gap:0.35rem; font-size:0.83rem;">
              <div><strong>The Step:</strong> Up to <code>ceil(Move/10)</code> (min 1 sd) in any direction, a facing change, or both. May replace with <strong>Standing ↔ Kneeling</strong>.</div>
              <div><strong>Free Actions (any maneuver):</strong> Short speech (1 sentence/s) · Sustain active Gift · Drop ready item · Crouch (no sprint; rising is free).</div>
              <div><strong>Turn Order &amp; Surprise:</strong> Descending Basic Speed → DX → TT roll. Pre-turn / Surprised / Stunned = <strong>Do Nothing</strong> (−4 defenses).</div>
            </div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Posture</th><th>Atk</th><th>Def</th><th>Ranged vs</th><th>Move</th></tr></thead>
                <tbody>
                  ${c.postures.map((p) => `<tr><td><strong>${esc(p.name)}</strong></td><td class="mono">${p.atk}</td><td class="mono">${p.def}</td><td class="mono">${p.rangedTarget}</td><td>${esc(p.move)}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card card-itrax stack">
            <h3>Close Combat, Grappling &amp; Mounted</h3>
            <div class="stack" style="gap:0.45rem; font-size:0.84rem;">
              <div class="inline-panel">
                <div class="eyebrow">Close Combat (Same Hex)</div>
                <p style="margin:0.25rem 0 0; font-size:0.86rem;">Reach <strong>C</strong> weapons only (ranged at Bulk). No Block; Parry barehanded or Reach C. Ready item needs <strong>DX roll</strong>. Shield hampers all attacks &amp; DX rolls by <strong>−DB</strong> after turn 1. Striking into Close Combat: <strong>−2</strong> (miss/dodge risks hitting ally at flat 9).</p>
              </div>
              <div class="inline-panel">
                <div class="eyebrow">Grappling Actions</div>
                <p style="margin:0.25rem 0 0; font-size:0.86rem;">Grappled foe takes <strong>−4 DX</strong> (target specific part at ½ Hit Location penalty). Follow-ups: <strong>Takedown</strong> (Quick Contest max ST/DX/Grappling), <strong>Pin</strong> (Regular ST, +3 SM diff, +3 free hands), <strong>Choke</strong> (Neck, ST vs ST/HT → MoV cr ×1.5 + Suffocation −1 FP/s), <strong>Break Free</strong> (ST Quick Contest; foe +5 2H, +10 pinned).</p>
              </div>
              <div class="inline-panel">
                <div class="eyebrow">Mounted Combat</div>
                <p style="margin:0.25rem 0 0; font-size:0.86rem;">Attack capped at min(Weapon, Riding). Riding &lt;12 reduces defenses by (12−Riding). Height: +1 to hit footman's head/neck, −2 legs. Couched Lance: <code>(Mount ST × Dist)/100</code> cr + 3 imp (cannot parry). Only Short Bows from horseback.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderTraumaTab(survivors) {
    return `
      <div class="stack">
        <!-- LOCAL COMBAT TURN & WOUND TRACKER -->
        <div class="card card-itrax stack">
          <div class="card-header">
            <div>
              <h3>Live Combat Turn &amp; Wound Tracker</h3>
              <div class="muted">Turn <strong>#${state.turnNum}</strong> · Auto-saved locally in browser</div>
            </div>
            <div class="row">
              <button class="sm primary" id="tr-next-turn">+1 Turn (Clear Shock)</button>
              <button class="sm warn" id="tr-next-min">+1 Min (Bleed &amp; Fatigue)</button>
              <button class="sm" id="tr-import-pcs">Import Folio IV PCs</button>
            </div>
          </div>

          ${state.trackerLog ? `<div class="alert">${state.trackerLog}</div>` : ''}

          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>Combatant</th><th>HP</th><th>FP</th><th>HT</th><th>Enc</th><th>Status Flags</th><th>Actions</th></tr>
              </thead>
              <tbody>
                ${state.combatants.map((cb, idx) => {
                  const lowHp = cb.hp < cb.maxHp / 3;
                  const deathZone = cb.hp <= -cb.maxHp;
                  return `
                    <tr>
                      <td>
                        <strong>${esc(cb.name)}</strong>
                        ${deathZone ? '<span class="badge danger" style="margin-left:4px;">DEATH HT!</span>' : (cb.hp <= 0 ? '<span class="badge danger" style="margin-left:4px;">≤0 HP</span>' : (lowHp ? '<span class="badge warn" style="margin-left:4px;">&lt;⅓ HP</span>' : ''))}
                      </td>
                      <td>
                        <div class="row" style="gap:3px; flex-wrap:nowrap;">
                          <button class="sm" data-cb-hp="${idx}" data-delta="-1">−</button>
                          <span class="mono" style="min-width:46px; text-align:center;">${cb.hp}/${cb.maxHp}</span>
                          <button class="sm" data-cb-hp="${idx}" data-delta="1">+</button>
                        </div>
                      </td>
                      <td>
                        <div class="row" style="gap:3px; flex-wrap:nowrap;">
                          <button class="sm" data-cb-fp="${idx}" data-delta="-1">−</button>
                          <span class="mono" style="min-width:46px; text-align:center;">${cb.fp}/${cb.maxFp}</span>
                          <button class="sm" data-cb-fp="${idx}" data-delta="1">+</button>
                        </div>
                      </td>
                      <td class="mono">${cb.ht}</td>
                      <td>
                        <select data-cb-enc="${idx}" style="min-height:26px; padding:2px 4px; font-size:0.78rem;">
                          ${[0, 1, 2, 3, 4].map((e) => `<option value="${e}" ${cb.enc === e ? 'selected' : ''}>${['None', 'Light', 'Med', 'Heavy', 'X-Hvy'][e]}</option>`).join('')}
                        </select>
                      </td>
                      <td>
                        <div class="row" style="gap:4px;">
                          <button class="sm ${cb.stunned ? 'danger' : ''}" data-cb-tog="${idx}" data-flag="stunned">Stun</button>
                          <button class="sm ${cb.bleeding ? 'danger' : ''}" data-cb-tog="${idx}" data-flag="bleeding">Bleed</button>
                          <button class="sm ${cb.internalBleed ? 'danger' : ''}" data-cb-tog="${idx}" data-flag="internalBleed">Int.Bld</button>
                        </div>
                      </td>
                      <td>
                        <div class="row" style="gap:4px;">
                          <button class="sm accent" data-cb-ht="${idx}">Roll HT</button>
                          <button class="sm" data-cb-del="${idx}" title="Remove">✕</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          <div class="row" style="gap:0.5rem;">
            <input id="tr-add-name" placeholder="Add NPC / Beast name…" value="${esc(state.newName)}" style="flex:1; min-width:160px;" />
            <input id="tr-add-hp" type="number" min="1" value="${state.newHp}" style="width:70px;" title="Max HP" />
            <input id="tr-add-fp" type="number" min="1" value="${state.newFp}" style="width:70px;" title="Max FP" />
            <input id="tr-add-ht" type="number" min="1" value="${state.newHt}" style="width:70px;" title="HT" />
            <button class="sm primary" id="tr-add-btn">+ Add Combatant</button>
          </div>
        </div>

        <!-- HEALING, POISONS & AFFLICTIONS -->
        <div class="grid-2">
          <div class="card card-runsdar stack">
            <h3>Field Medicine, Surgery &amp; Hazards (L15090–15644)</h3>
            <div class="stack" style="gap:0.42rem; font-size:0.84rem;">
              <div class="inline-panel">
                <strong>First Aid &amp; Bleeding:</strong> Stops external bleeding (Crit +1 HP, Crit Fail 1 dmg; −3 no supplies, +1/+3 field kit; <em>Bloodvine oil +6</em>). Internal bleeding: FA−4 pauses 1d hrs only — requires <strong>Surgery</strong> (2d×10 min, −8 no kit, Crit Fail = death).
              </div>
              <div class="inline-panel">
                <strong>Natural Healing &amp; Crippled Limbs:</strong> Daily HT (−4 rough trail to +4 bed/fire/food): Success +1 HP, Crit +2 HP, Crit Fail −1 HP. Medicine (TL−4) grants extra roll every 3 days. Crippled limb: 1d months (Medicine within 1 wk cuts 1d weeks, min 2).
              </div>
              <div class="inline-panel">
                <strong>Infection &amp; Brain Hemorrhage:</strong> Dirty wounds/swamp → daily HT or −1 HP until success or death. Gift Brain Hemorrhage: unconscious 1d hrs → HT (−3 DX/IQ 1d days; fail by 5+ = death).
              </div>
              <div class="inline-panel">
                <strong>Cold / Heat / Starvation / Fire:</strong> Cold (&lt;0°C) or Heat (&gt;32°C): HT/Survival every 30m (10–15m wind) or −1 FP. Fire: ≥3 burn ignites part (1d−4/s, −2 DX), ≥10 ignites all (1d−1/s, −3 DX). Suffocation: −1 FP/s, death at 4 min.
              </div>
            </div>
          </div>

          <div class="card card-drorn stack">
            <h3>Canonical Poisons &amp; Afflictions</h3>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Poison</th><th>Vector</th><th>Resist</th><th>Effect</th></tr></thead>
                <tbody>
                  ${c.poisons.map((p) => `<tr><td><strong>${esc(p.name)}</strong> <span class="muted">(${p.tl}, ${p.cost})</span></td><td>${esc(p.vector)}</td><td class="mono">${esc(p.resist)}</td><td>${esc(p.effect)}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Tier</th><th>Condition</th><th>Effect</th></tr></thead>
                <tbody>
                  ${c.afflictions.map((a) => `<tr><td><span class="badge ${a.tier === 'Mortal' ? 'danger' : (a.tier === 'Incapacitating' ? 'warn' : '')}">${esc(a.tier)}</span></td><td><strong>${esc(a.name)}</strong></td><td style="font-size:0.81rem;">${esc(a.effect)}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function render() {
    const survivors = typeof host.loadSurvivors === 'function' ? host.loadSurvivors() : [];
    const tabs = [
      ['wound', 'Wounding, DR & Crits'],
      ['tactical', 'Defenses & Tactical Calcs'],
      ['maneuvers', '13 Maneuvers & Close Combat'],
      ['trauma', 'Turn Tracker & Field Medicine'],
    ];

    root.innerHTML = `
      <div class="stack">
        <div class="folio-header">
          <div>
            <div class="eyebrow">Folio VIII · To Earn the Scars (TRPG 1.0.0)</div>
            <h2>Combat Maneuvers, Wounding &amp; Trauma Desk</h2>
          </div>
          <div class="row">
            <button class="sm accent" id="btn-roll-loc">Roll 3d6 Hit Location</button>
            <button class="sm danger" id="btn-roll-crit">Roll 3d6 Critical Hit</button>
            <button class="sm warn" id="btn-roll-miss-top">Roll 3d6 Critical Miss</button>
          </div>
        </div>

        <div class="tabs">
          ${tabs.map(([id, label]) => `<button class="tab ${state.tab === id ? 'active' : ''}" data-ctab="${id}">${label}</button>`).join('')}
        </div>

        ${state.tab === 'wound' ? renderWoundTab(survivors) : ''}
        ${state.tab === 'tactical' ? renderTacticalTab() : ''}
        ${state.tab === 'maneuvers' ? renderManeuversTab() : ''}
        ${state.tab === 'trauma' ? renderTraumaTab(survivors) : ''}
      </div>
    `;

    bindEvents(survivors);
  }

  function rollCritHit() {
    const r = roll3d6();
    let txt = c.critHit[String(r.total)] || 'Normal damage.';
    if (r.total === 8) {
      const sec = Math.max(2, 16 - Number(state.targetHt || 10));
      txt += ` [For HT ${state.targetHt}: crippled ${sec}s]`;
    }
    state.tab = 'wound';
    state.critBannerKind = 'danger';
    state.critBanner = `<strong>Critical Hit 3d6:</strong> [${r.dice.join('+')}] = <strong>${r.total}</strong> → ${esc(txt)}`;
    host.pushRollLog({ label: `Critical Hit (${r.total})`, detail: txt });
    host.toast(`Critical Hit [${r.total}]`, 'danger');
    render();
  }

  function rollCritMiss() {
    const r = roll3d6();
    const txt = c.critMiss[String(r.total)] || 'Drop weapon.';
    state.tab = 'wound';
    state.critBannerKind = 'warn';
    state.critBanner = `<strong>Critical Miss 3d6:</strong> [${r.dice.join('+')}] = <strong>${r.total}</strong> → ${esc(txt)}`;
    host.pushRollLog({ label: `Critical Miss (${r.total})`, detail: txt });
    host.toast(`Critical Miss [${r.total}]`, 'warn');
    render();
  }

  function bindEvents(survivors) {
    root.querySelectorAll('[data-ctab]').forEach((b) => {
      b.addEventListener('click', () => { state.tab = b.dataset.ctab; render(); });
    });

    root.querySelector('#btn-roll-loc')?.addEventListener('click', () => {
      const r = roll3d6();
      let locId = 'torso';
      let sideLabel = 'TORSO';
      if (r.total <= 4) { locId = 'skull'; sideLabel = 'SKULL'; }
      else if (r.total === 5) { locId = 'face'; sideLabel = 'FACE'; }
      else if (r.total === 6 || r.total === 7) { locId = 'legs'; sideLabel = 'RIGHT LEG'; }
      else if (r.total === 13 || r.total === 14) { locId = 'legs'; sideLabel = 'LEFT LEG'; }
      else if (r.total === 8) { locId = 'arms'; sideLabel = 'RIGHT ARM'; }
      else if (r.total === 12) { locId = 'arms'; sideLabel = 'LEFT ARM'; }
      else if (r.total === 11) { locId = 'groin'; sideLabel = 'GROIN'; }
      else if (r.total === 15) {
        locId = 'hand';
        const d1 = rollDice(1, 6).total;
        sideLabel = `${d1 <= 3 ? 'LEFT' : 'RIGHT'} HAND (1d=${d1})`;
      } else if (r.total === 16) {
        locId = 'foot';
        const d1 = rollDice(1, 6).total;
        sideLabel = `${d1 <= 3 ? 'LEFT' : 'RIGHT'} FOOT (1d=${d1})`;
      } else if (r.total >= 17) { locId = 'neck'; sideLabel = 'NECK'; }
      state.tab = 'wound';
      state.locId = locId;
      state.rolledLoc = `Hit Location 3d6: [${r.dice.join('+')}] = <strong>${r.total}</strong> → <strong>${sideLabel}</strong>`;
      host.pushRollLog({ label: `Hit Location (${r.total})`, detail: sideLabel });
      render();
    });

    root.querySelector('#btn-roll-crit')?.addEventListener('click', rollCritHit);
    root.querySelector('#btn-roll-crit-2')?.addEventListener('click', rollCritHit);
    root.querySelector('#btn-roll-miss')?.addEventListener('click', rollCritMiss);
    root.querySelector('#btn-roll-miss-top')?.addEventListener('click', rollCritMiss);
    root.querySelector('#btn-crit-def')?.addEventListener('click', () => {
      const r = roll3d6();
      const txt = c.critMiss[String(r.total)] || 'Drop weapon.';
      state.critBannerKind = 'ok';
      state.critBanner = `<strong>Critical Defense Fake-Out!</strong> Attack misses automatically; attacker rolls Critical Miss [${r.dice.join('+')}] = <strong>${r.total}</strong> → ${esc(txt)}`;
      host.pushRollLog({ label: `Crit Defense → Attacker Miss (${r.total})`, detail: txt });
      render();
    });

    const bindNum = (sel, key) => root.querySelector(sel)?.addEventListener('change', (e) => { state[key] = Number(e.target.value) || 0; render(); });
    const bindChk = (sel, key) => root.querySelector(sel)?.addEventListener('change', (e) => { state[key] = e.target.checked; render(); });
    const bindSel = (sel, key, asNum = false) => root.querySelector(sel)?.addEventListener('change', (e) => { state[key] = asNum ? Number(e.target.value) : e.target.value; render(); });

    // Tab 1 bindings
    root.querySelector('#cm-load-surv')?.addEventListener('change', (e) => {
      const s = survivors.find((x) => x.id === e.target.value);
      if (!s) return;
      state.targetHp = s.attributes?.HP || 10;
      state.targetCurHp = s.attributes?.currentHP ?? state.targetHp;
      state.targetSt = s.attributes?.ST || 10;
      state.targetHt = s.attributes?.HT || 10;
      state.defSpeed = ((s.attributes?.DX || 10) + (s.attributes?.HT || 10)) / 4;
      host.toast(`Loaded ${s.identity?.name} into Combat Desk`, 'ok');
      render();
    });
    bindNum('#cm-dmg', 'rawDmg');
    bindNum('#cm-dr', 'dr');
    bindNum('#cm-hp', 'targetHp');
    bindNum('#cm-curhp', 'targetCurHp');
    bindNum('#cm-st', 'targetSt');
    bindSel('#cm-div', 'divisor', true);
    bindSel('#cm-type', 'dmgType');
    bindSel('#cm-loc', 'locId');
    bindChk('#cm-flex', 'flexible');
    bindChk('#cm-male', 'targetMale');
    root.querySelectorAll('[data-hit-zone]').forEach((z) => {
      z.addEventListener('click', () => { state.locId = z.dataset.hitZone; render(); });
    });
    root.querySelector('#btn-apply-dmg')?.addEventListener('click', () => {
      const w = calcWound();
      if (!w.isFatigue) state.targetCurHp -= w.injury;
      host.toast(`Applied ${w.injury} ${w.isFatigue ? 'FP' : 'HP'} injury (Current HP: ${state.targetCurHp})`, w.injury > 0 ? 'danger' : 'info');
      render();
    });
    root.querySelector('#btn-reset-hp')?.addEventListener('click', () => { state.targetCurHp = state.targetHp; render(); });

    // Tab 2 bindings
    bindNum('#def-spd', 'defSpeed');
    bindNum('#def-enc', 'defEnc');
    bindNum('#def-db', 'defShieldDb');
    bindNum('#def-wep', 'defWepSkill');
    bindNum('#def-shd', 'defShieldSkill');
    bindNum('#def-xparry', 'defExtraParries');
    bindSel('#def-posture', 'defPosture');
    bindSel('#def-facing', 'defFacing');
    bindSel('#def-height', 'defHeightAdv', true);
    bindSel('#def-hmode', 'defHeightMode');
    bindChk('#def-ret', 'defRetreat');
    bindChk('#def-fenc', 'defFencing');
    bindChk('#def-stun', 'defStunned');
    bindChk('#def-lowhp', 'defLowHp');
    bindChk('#def-aod', 'defAodInc');
    bindChk('#def-off', 'defOffHand');

    root.querySelectorAll('[data-roll-def]').forEach((b) => {
      b.addEventListener('click', () => {
        const name = b.dataset.rollDef;
        const target = Number(b.dataset.defVal);
        const r = roll3d6();
        const critSuc = r.total <= 4;
        const critFail = r.total >= 17 || r.total >= target + 10;
        const ok = critSuc || (!critFail && r.total <= target);
        const verdict = critSuc ? 'CRITICAL SUCCESS (Fake-Out if melee → attacker rolls Crit Miss!)'
          : (critFail ? `CRITICAL FAILURE (${name === 'Dodge' ? 'fall prone!' : (name === 'Block' ? 'lose shield grip!' : 'roll Critical Miss!')})`
            : (ok ? `SUCCESS (MoS ${target - r.total})` : `FAILURE (MoF ${r.total - target})`));
        state.defRollOut = `<strong>${name} (${target}):</strong> [${r.dice.join('+')}] = <strong>${r.total}</strong> → ${verdict}`;
        host.pushRollLog({ label: `${name} (${target})`, detail: `[${r.total}] ${verdict}` });
        render();
      });
    });

    bindNum('#cm-range', 'rangeSd');
    bindNum('#cm-spd', 'speedSd');
    bindNum('#cm-sm', 'sizeMod');
    bindChk('#cm-halfd', 'halfD');
    bindNum('#sl-hp', 'slamHp');
    bindNum('#sl-vel', 'slamVel');
    bindNum('#sl-db', 'slamShieldDb');
    bindNum('#bk-def', 'brkDefWt');
    bindNum('#bk-atk', 'brkAtkWt');
    bindSel('#bk-qual', 'brkQuality');
    bindNum('#ex-dice', 'expDice');
    bindNum('#ex-dist', 'expDist');
    bindSel('#ex-mat', 'expMat', true);

    // Tab 3 bindings
    root.querySelectorAll('[data-mcat]').forEach((b) => {
      b.addEventListener('click', () => { state.mFilter = b.dataset.mcat; render(); });
    });
    const mSearch = root.querySelector('#cm-msearch');
    if (mSearch) {
      mSearch.addEventListener('input', (e) => {
        const pos = e.target.selectionStart;
        state.mQuery = e.target.value;
        render();
        const el = root.querySelector('#cm-msearch');
        if (el) { el.focus(); el.setSelectionRange(pos, pos); }
      });
    }

    // Tab 4 bindings
    root.querySelector('#tr-next-turn')?.addEventListener('click', () => {
      state.turnNum += 1;
      state.combatants.forEach((cb) => { cb.shock = 0; });
      state.trackerLog = `Advanced to <strong>Turn #${state.turnNum}</strong> (previous-turn Shock cleared; stunned fighters roll HT at end of turn).`;
      saveTracker();
      render();
    });
    root.querySelector('#tr-next-min')?.addEventListener('click', () => {
      const notes = [];
      state.combatants.forEach((cb) => {
        const fpLoss = Math.max(1, (cb.enc || 0) + 1);
        cb.fp = Math.max(0, cb.fp - fpLoss);
        if (cb.bleeding) { cb.hp -= 1; notes.push(`${cb.name} −1 HP (bleed)`); }
        if (cb.internalBleed) { cb.hp -= 1; notes.push(`${cb.name} −1 HP (internal bleed)`); }
      });
      state.trackerLog = `<strong>+1 Minute Combat Elapsed:</strong> Combat Fatigue applied by Encumbrance.${notes.length ? ' ' + notes.join(' · ') : ''}`;
      saveTracker();
      render();
    });
    root.querySelector('#tr-import-pcs')?.addEventListener('click', () => {
      const existing = new Set(state.combatants.map((x) => x.name));
      let added = 0;
      survivors.forEach((s) => {
        const nm = s.identity?.name || 'Survivor';
        if (existing.has(nm)) return;
        state.combatants.push({
          id: `pc_${Date.now()}_${added}`,
          name: nm,
          hp: s.attributes?.currentHP ?? s.attributes?.HP ?? 10,
          maxHp: s.attributes?.HP || 10,
          fp: s.attributes?.currentFP ?? s.attributes?.FP ?? 10,
          maxFp: s.attributes?.FP || 10,
          ht: s.attributes?.HT || 10,
          enc: 1,
          posture: 'Standing',
          shock: 0,
          stunned: false,
          bleeding: false,
          internalBleed: false,
          note: '',
        });
        added++;
      });
      saveTracker();
      state.trackerLog = added ? `Imported <strong>${added}</strong> Survivor(s) from Folio IV.` : 'All Folio IV Survivors are already in the tracker.';
      render();
    });

    root.querySelectorAll('[data-cb-hp]').forEach((b) => {
      b.addEventListener('click', () => {
        state.combatants[Number(b.dataset.cbHp)].hp += Number(b.dataset.delta);
        saveTracker();
        render();
      });
    });
    root.querySelectorAll('[data-cb-fp]').forEach((b) => {
      b.addEventListener('click', () => {
        const cb = state.combatants[Number(b.dataset.cbFp)];
        cb.fp = Math.max(0, cb.fp + Number(b.dataset.delta));
        saveTracker();
        render();
      });
    });
    root.querySelectorAll('[data-cb-enc]').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        state.combatants[Number(sel.dataset.cbEnc)].enc = Number(e.target.value);
        saveTracker();
      });
    });
    root.querySelectorAll('[data-cb-tog]').forEach((b) => {
      b.addEventListener('click', () => {
        const cb = state.combatants[Number(b.dataset.cbTog)];
        cb[b.dataset.flag] = !cb[b.dataset.flag];
        saveTracker();
        render();
      });
    });
    root.querySelectorAll('[data-cb-ht]').forEach((b) => {
      b.addEventListener('click', () => {
        const cb = state.combatants[Number(b.dataset.cbHt)];
        const r = roll3d6();
        const ok = r.total <= cb.ht;
        state.trackerLog = `<strong>${esc(cb.name)} HT (${cb.ht}):</strong> [${r.dice.join('+')}] = <strong>${r.total}</strong> → ${ok ? 'SUCCESS (holds on / recovers stun)' : `FAILURE by ${r.total - cb.ht}`}`;
        host.pushRollLog({ label: `${cb.name} HT (${cb.ht})`, detail: `[${r.total}] ${ok ? 'Success' : 'Fail'}` });
        render();
      });
    });
    root.querySelectorAll('[data-cb-del]').forEach((b) => {
      b.addEventListener('click', () => {
        state.combatants.splice(Number(b.dataset.cbDel), 1);
        saveTracker();
        render();
      });
    });
    root.querySelector('#tr-add-name')?.addEventListener('input', (e) => { state.newName = e.target.value; });
    root.querySelector('#tr-add-hp')?.addEventListener('change', (e) => { state.newHp = Number(e.target.value) || 10; });
    root.querySelector('#tr-add-fp')?.addEventListener('change', (e) => { state.newFp = Number(e.target.value) || 10; });
    root.querySelector('#tr-add-ht')?.addEventListener('change', (e) => { state.newHt = Number(e.target.value) || 10; });
    root.querySelector('#tr-add-btn')?.addEventListener('click', () => {
      const nm = state.newName.trim() || `Foe ${state.combatants.length + 1}`;
      state.combatants.push({
        id: `c_${Date.now()}`,
        name: nm,
        hp: state.newHp,
        maxHp: state.newHp,
        fp: state.newFp,
        maxFp: state.newFp,
        ht: state.newHt,
        enc: 1,
        posture: 'Standing',
        shock: 0,
        stunned: false,
        bleeding: false,
        internalBleed: false,
        note: '',
      });
      state.newName = '';
      saveTracker();
      render();
    });
  }

  render();
  return () => {};
}
