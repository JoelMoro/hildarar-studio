// Guided 6-Step Hildarar TRPG 1.0.0 Character Creator (Grounded in Pol's Dec 2026 PLANTILLA + TRPG 1.0.0)

import { roll3d6, rollDie, evaluate3d6 } from '../core/dice.js';
import {
  calcSkillEffective,
  evaluateDraftAccounting,
  createBlankDraft,
  finalizeDraftToSurvivor,
  exportDraftToPlantillaTsv,
  calcStartingCoinage,
} from '../core/creator.js';

function escCr(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const DRAFT_KEY = 'hildarar_studio_creator_draft_v012';

const STEPS = [
  { n: 1, label: '1. Identity & Heritage' },
  { n: 2, label: '2. Attributes' },
  { n: 3, label: '3. Young Days (0–16)' },
  { n: 4, label: '4. Lifepath (Ways)' },
  { n: 5, label: '5. Traits & Skills' },
  { n: 6, label: '6. Review & Enshrine' },
];

export function renderGuidedCreator(container, host, { onComplete }) {
  const data = host.data.creatorV1 || {
    skills: [], races: [], backgrounds: [], waysSpecs: [], wayDetails: {},
    wealthLevels: [], languageLevels: [], lifeEvents: [], woundsScars: [], curatedTraits: [], nativeRegions: [],
  };

  let draft = host.loadState(DRAFT_KEY, null);
  if (!draft || !draft.identity || !draft.attributes) {
    draft = createBlankDraft(data);
  }

  // Transient UI state for Step 4 Lifepath term runner & Step 5 search
  const ui = {
    selectedWayKey: data.waysSpecs[0]?.key || 'Worker – Landmen',
    currentTermStep: 0,
    termLog: null,
    lifeEventRoll: null,
    lifeEventMod: 0,
    woundRoll: null,
    woundMod: 0,
    skillQuery: '',
    traitCatFilter: 'All',
  };

  function saveDraft() {
    host.saveState(DRAFT_KEY, draft);
  }

  function findSkillMeta(skillName) {
    const low = skillName.toLowerCase().trim();
    return data.skills.find((s) => s.name.toLowerCase() === low)
      || data.skills.find((s) => s.name.toLowerCase().startsWith(low))
      || { name: skillName, att: 'IQ', diff: 'A' };
  }

  function addOrBumpSkill(skillName, addPts = 1) {
    if (!skillName || skillName === '—' || skillName === '-') return;
    const meta = findSkillMeta(skillName);
    const existing = draft.skills.find((s) => s.name.toLowerCase() === meta.name.toLowerCase());
    if (existing) {
      existing.pts = (Number(existing.pts) || 0) + addPts;
    } else {
      draft.skills.push({ name: meta.name, att: meta.att, diff: meta.diff, pts: addPts });
    }
    saveDraft();
  }

  function render() {
    saveDraft();
    const acc = evaluateDraftAccounting(draft, data);
    const d = acc.derivedAttrs;

    container.innerHTML = `
      <div class="stack">
        <!-- PERSISTENT CP ACCOUNTANT & ALIVE/DEAD HUD (Mirrors Pol's PLANTILLA Row 1) -->
        <div class="card ${acc.status === 'DEAD' ? 'card-itrax' : 'card-hakkak'} stack" style="gap:0.7rem;">
          <div class="row space-between">
            <div class="row">
              <span class="badge ${acc.status === 'ALIVE' ? 'ok' : 'danger'}" style="font-size:0.84rem; padding:0.2rem 0.65rem;">
                ${acc.status === 'ALIVE' ? '✦ ALIVE' : '† DEAD IN CHARGEN'}
              </span>
              <strong>${escCr(draft.identity.name || 'Unnamed Survivor')}</strong>
              <span class="muted">${escCr(draft.identity.race)} · Age ${draft.identity.age} · ${escCr(draft.identity.background)}</span>
            </div>
            <div class="row">
              <span class="badge ${acc.remainingCP < 0 ? 'danger' : 'warn'}">CP: ${acc.spentCP} / ${acc.budget} (${acc.remainingCP >= 0 ? `${acc.remainingCP} left` : `${Math.abs(acc.remainingCP)} over`})</span>
              <span class="badge ${acc.negPtsLeft < 0 ? 'danger' : ''}">Neg Left: ${acc.negPtsLeft}</span>
              <span class="badge ${acc.traumaNegPts > acc.maxTraumaPts ? 'danger' : ''}">Trauma: ${acc.traumaNegPts}/${acc.maxTraumaPts}</span>
              <button class="sm" id="cr-reset-draft">Reset Draft</button>
            </div>
          </div>

          ${acc.deathReasons.length ? `<div class="alert danger"><strong>DIED DURING CHARACTER CREATION:</strong> ${acc.deathReasons.map(esc).join(' · ')} Adjust attributes/disadvantages or start anew!</div>` : ''}
          ${acc.warnings.length ? `<div class="alert warn"><strong>TRPG 1.0.0 Checks:</strong> ${acc.warnings.map(esc).join(' · ')}</div>` : ''}

          <!-- 6-STEP PROGRESS RIBBON -->
          <div class="row" style="gap:0.35rem;">
            ${STEPS.map((st) => `
              <button class="sm ${draft.step === st.n ? 'primary' : draft.step > st.n ? 'accent' : ''}" data-cr-step="${st.n}">${st.label}</button>
            `).join('')}
          </div>
        </div>

        <!-- ACTIVE STEP BODY -->
        ${draft.step === 1 ? renderStep1(acc)
          : draft.step === 2 ? renderStep2(acc, d)
          : draft.step === 3 ? renderStep3()
          : draft.step === 4 ? renderStep4(acc, d)
          : draft.step === 5 ? renderStep5(acc, d)
          : renderStep6(acc, d)}

        <!-- BOTTOM STEP NAVIGATION -->
        <div class="row space-between">
          <button id="cr-prev" ${draft.step <= 1 ? 'disabled style="opacity:0.4;"' : ''}>← Previous Step</button>
          <span class="muted">Step ${draft.step} of 6 · Draft auto-saved locally</span>
          ${draft.step < 6
            ? `<button class="primary" id="cr-next">Next Step →</button>`
            : `<button class="primary" id="cr-finish-bottom">✦ Enshrine &amp; Play in Ledger</button>`}
        </div>
      </div>
    `;

    bindEvents(acc, d);
  }

  // ---------------- STEP 1: IDENTITY, BUDGET & HERITAGE ----------------
  function renderStep1(acc) {
    return `
      <div class="card card-rakmond stack">
        <div class="card-header">
          <div>
            <h3>Step 1 — Identity, Power Level &amp; Heritage</h3>
            <div class="muted">Choose campaign CP budget, name your Survivor, and select their Bloodline (racial disadvantages do not count against the 50% cap).</div>
          </div>
          <button class="sm accent" id="cr-forge-name">⚄ Forge Hildarar Name</button>
        </div>

        <div class="grid-3">
          <label class="field">Power Level / CP Budget
            <select id="cr-budget-preset">
              ${(data.powerLevels || []).map((pl) => `<option value="${pl.cp}" ${draft.budget === pl.cp ? 'selected' : ''}>${escCr(pl.label)}</option>`).join('')}
            </select>
          </label>
          <label class="field">Custom CP Budget
            <input id="cr-budget-num" type="number" min="25" max="500" value="${draft.budget}" />
          </label>
          <label class="field">Starting Age
            <input id="cr-age" type="number" min="16" max="180" value="${draft.identity.age}" />
          </label>
        </div>

        <div class="grid-3">
          <label class="field">Survivor Name<input id="cr-name" placeholder="e.g. Garrick of Palus" value="${escCr(draft.identity.name)}" /></label>
          <label class="field">Origin / Home City<input id="cr-origin" placeholder="Palus, Crucis, Sinazo..." value="${escCr(draft.identity.origin)}" /></label>
          <label class="field">Native Region / Tongue
            <select id="cr-native">
              ${(data.nativeRegions || []).map((nr) => `<option ${draft.identity.nativeTo === nr ? 'selected' : ''}>${escCr(nr)}</option>`).join('')}
            </select>
          </label>
        </div>

        <div class="grid-2">
          <label class="field">Warden / Patron Deity (Optional)<input id="cr-warden" placeholder="e.g. Hakkak, Itrax, None..." value="${escCr(draft.identity.warden)}" /></label>
          <label class="field">Basic Description / Bearing<input id="cr-desc" placeholder="Scarred river-boatman with grey eyes..." value="${escCr(draft.identity.description)}" /></label>
        </div>

        <div class="eyebrow" style="margin-top:0.4rem;">Select Heritage &amp; Bloodline (PLANTILLA Dec 2026)</div>
        <div class="grid-2">
          ${data.races.map((r) => {
            const active = draft.identity.race === r.name;
            return `
              <div class="inline-panel stack" style="cursor:pointer; gap:0.45rem; border-color:${active ? 'var(--gold-bright)' : 'var(--slate-border)'}; background:${active ? 'rgba(200,170,110,0.14)' : 'rgba(17,28,40,0.75)'};" data-pick-race="${escCr(r.name)}">
                <div class="row space-between">
                  <strong style="font-size:1.08rem; color:${active ? 'var(--gold-bright)' : 'var(--text-bone)'};">${escCr(r.name)}</strong>
                  <span class="badge ${active ? 'warn' : ''}">${r.cost >= 0 ? '+' : ''}${r.cost} CP</span>
                </div>
                <div class="muted" style="font-size:0.78rem;">Aging Thresholds: <strong>${r.aging.join(' / ')} yrs</strong></div>
                <ul style="margin:0; padding-left:1.1rem; font-size:0.82rem; color:var(--text-soft);">
                  ${r.traits.map((t) => `<li>${escCr(t.name)} <span class="mono muted">[${t.pts}]</span></li>`).join('')}
                </ul>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  // ---------------- STEP 2: ATTRIBUTES & SECONDARY STATS ----------------
  function renderStep2(acc, d) {
    const a = draft.attributes;
    const encTiers = [
      { name: 'None', w: d.basicLift, mv: d.basicMove, ddg: d.dodge },
      { name: 'Light', w: d.basicLift * 2, mv: Math.max(1, Math.floor(d.basicMove * 0.8)), ddg: d.dodge - 1 },
      { name: 'Medium', w: d.basicLift * 3, mv: Math.max(1, Math.floor(d.basicMove * 0.6)), ddg: d.dodge - 2 },
      { name: 'Heavy', w: d.basicLift * 6, mv: Math.max(1, Math.floor(d.basicMove * 0.4)), ddg: d.dodge - 3 },
      { name: 'Extra-Heavy', w: d.basicLift * 10, mv: Math.max(1, Math.floor(d.basicMove * 0.2)), ddg: d.dodge - 4 },
    ];
    return `
      <div class="card card-itrax stack">
        <div class="card-header">
          <div>
            <h3>Step 2 — How I Came To This World (Attributes)</h3>
            <div class="muted">Hildarar rules: <code>Per = (IQ+DX)/2</code> · <code>Will = ±4 CP/lvl</code> · <code>Basic Lift = ST²/10</code> · Any base stat &lt; 7 kills the Survivor!</div>
          </div>
          <span class="badge warn">Attributes Cost: ${acc.breakdown.attributes} CP</span>
        </div>

        <div class="grid-2">
          <div class="inline-panel stack" style="gap:0.65rem;">
            <div class="eyebrow">Primary Attributes</div>
            ${[
              ['ST', 'Strength (±10 CP/lvl)', 10],
              ['DX', 'Dexterity (±20 CP/lvl)', 20],
              ['IQ', 'Intelligence (±20 CP/lvl)', 20],
              ['HT', 'Health (±10 CP/lvl)', 10],
            ].map(([k, lbl, unit]) => `
              <div class="row space-between">
                <span><strong>${k}</strong> <span class="muted" style="font-size:0.78rem;">${lbl}</span></span>
                <div class="row">
                  <button class="sm" data-cr-attr="${k}" data-delta="-1">−1</button>
                  <span class="mono" style="width:28px; text-align:center; font-weight:700; font-size:1.05rem; color:${a[k] < 7 ? 'var(--cinnabar-bright)' : 'var(--gold-bright)'};">${a[k]}</span>
                  <button class="sm" data-cr-attr="${k}" data-delta="1">+1</button>
                  <span class="badge" style="width:62px; justify-content:center;">${(a[k] - 10) * unit >= 0 ? '+' : ''}${(a[k] - 10) * unit} CP</span>
                </div>
              </div>
            `).join('')}
          </div>

          <div class="inline-panel stack" style="gap:0.65rem;">
            <div class="eyebrow">Secondary Characteristics</div>
            ${[
              ['hpBought', `HP (Base ${a.ST}, ±2 CP)`, d.HP, a.hpBought * 2],
              ['perBought', `Per (Base ${((a.IQ + a.DX) / 2).toFixed(1)}, ±5 CP)`, d.Per, a.perBought * 5],
              ['Will', `Will (±4 CP/lvl — Hildarar Rule)`, d.Will, (d.Will - 10) * 4],
              ['fpBought', `FP (Base ${a.HT}, ±3 CP)`, d.FP, a.fpBought * 3],
              ['speedBought', `Basic Speed (±5 CP / 0.25)`, d.basicSpeed, a.speedBought * 5],
              ['moveBought', `Basic Move (±5 CP / 1 sd)`, d.basicMove, a.moveBought * 5],
            ].map(([k, lbl, val, cost]) => `
              <div class="row space-between">
                <span style="font-size:0.84rem;"><strong>${lbl}</strong></span>
                <div class="row">
                  <button class="sm" data-cr-sec="${k}" data-delta="-1">−</button>
                  <span class="mono" style="width:36px; text-align:center; font-weight:700;">${val}</span>
                  <button class="sm" data-cr-sec="${k}" data-delta="1">+</button>
                  <span class="badge" style="width:62px; justify-content:center;">${cost >= 0 ? '+' : ''}${cost} CP</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="stat-grid">
          <div class="stat-box"><div class="lbl">Basic Lift</div><div class="val">${d.basicLift} kg</div></div>
          <div class="stat-box"><div class="lbl">Thrust</div><div class="val">${d.thrust}</div></div>
          <div class="stat-box"><div class="lbl">Swing</div><div class="val">${d.swing}</div></div>
          <div class="stat-box"><div class="lbl">Dodge (None)</div><div class="val">${d.dodge}</div></div>
          <div class="stat-box"><div class="lbl">Basket Limit</div><div class="val">${d.Will * 5}</div></div>
        </div>

        <div class="table-wrap">
          <table>
            <thead><tr><th>Encumbrance</th><th>Max Weight (kg)</th><th>Combat Move</th><th>Dodge</th></tr></thead>
            <tbody>
              ${encTiers.map((t) => `<tr><td><strong>${t.name}</strong></td><td class="mono">≤ ${Number(t.w.toFixed(1))} kg</td><td class="mono">${t.mv} sd/s</td><td class="mono">${t.ddg}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ---------------- STEP 3: YOUNG DAYS (AGE 0–16, 15 CP PACKAGES) ----------------
  function renderStep3() {
    const bg = data.backgrounds.find((b) => b.name === draft.identity.background) || data.backgrounds[0];
    return `
      <div class="card card-runsdar stack">
        <div class="card-header">
          <div>
            <h3>Step 3 — Young Days (Age 0–16 · 15 CP Package)</h3>
            <div class="muted">All 17 canonical backgrounds from Pol’s December 2026 <code>PLANTILLA</code>. Resolve choices below, then apply the package to your sheet.</div>
          </div>
          <button class="primary" id="cr-apply-bg">${draft.backgroundApplied ? 'Re-Apply Background Package' : '✦ Apply Background Package'}</button>
        </div>

        <label class="field">Choose Young Days Background
          <select id="cr-bg-select">
            ${data.backgrounds.map((b) => `<option value="${escCr(b.name)}" ${b.name === bg.name ? 'selected' : ''}>${escCr(b.name)}</option>`).join('')}
          </select>
        </label>

        <div class="grid-2">
          <div class="inline-panel stack" style="gap:0.5rem;">
            <div class="eyebrow">Fixed Skills &amp; Traits Included</div>
            ${bg.skills.length ? `
              <div><strong>Skills:</strong></div>
              <div class="row">${bg.skills.map((s) => `<span class="badge ok">${escCr(s.name)} [${s.pts} CP]</span>`).join('')}</div>
            ` : '<div class="muted">No fixed skills — see Choices panel.</div>'}
            ${bg.traits.length ? `
              <div style="margin-top:0.35rem;"><strong>Traits:</strong></div>
              <div class="row">${bg.traits.map((t) => `<span class="badge warn">${escCr(t.name)} [${t.pts} CP]</span>`).join('')}</div>
            ` : ''}
          </div>

          <div class="inline-panel stack" style="gap:0.55rem;">
            <div class="eyebrow">Background Choices (Resolve Before Applying)</div>
            ${bg.choices.length ? bg.choices.map((ch, idx) => {
              const key = `${bg.name}|${idx}`;
              const val = draft.backgroundChoices[key] || '';
              const isSkill = ch.type === 'Skill';
              return `
                <label class="field">${escCr(ch.prompt)} (${ch.pts} CP · ${ch.type})
                  ${isSkill
                    ? `<select data-bg-choice="${escCr(key)}">
                        <option value="">— Pick canonical skill —</option>
                        ${data.skills.map((s) => `<option value="${escCr(s.name)}" ${val === s.name ? 'selected' : ''}>${escCr(s.name)} (${s.att}/${s.diff})</option>`).join('')}
                      </select>`
                    : `<input data-bg-choice="${escCr(key)}" placeholder="Enter chosen trait / detail..." value="${escCr(val)}" />`}
                </label>
              `;
            }).join('') : '<div class="muted">This background has no extra choices — ready to apply!</div>'}
          </div>
        </div>

        ${draft.backgroundApplied ? `<div class="alert ok"><strong>Background Applied:</strong> ${escCr(bg.name)} skills and traits have been added to your draft (you can inspect or adjust them in Step 5).</div>` : ''}
      </div>
    `;
  }

  // ---------------- STEP 4: ACCOUNTS SURVIVED (3-YEAR LIFEPATH ENGINE) ----------------
  function renderStep4(acc, d) {
    const ws = data.waysSpecs.find((w) => w.key === ui.selectedWayKey) || data.waysSpecs[0];
    const wd = data.wayDetails[ws.way] || { pleaseGods: [], specs: {}, events: {}, survival: {}, rewards: {} };
    const spDet = wd.specs[ws.spec] || Object.values(wd.specs)[0] || { specSkills: [], steps: [] };

    const attrTarget = (attr, mod) => {
      if (!attr || attr === '—' || attr === '-') return 'Auto / Special';
      const base = d[attr] ?? 10;
      return `${attr}${mod >= 0 ? '+' : ''}${mod} (${base + mod})`;
    };

    return `
      <div class="stack">
        <div class="card card-hakkak stack">
          <div class="card-header">
            <div>
              <h3>Step 4 — Accounts Survived (3-Year Lifepath Terms)</h3>
              <div class="muted">Play out as many 3-year terms as you dare across all <strong>17 Ways / 48 Specializations</strong> (each term adds +3 years).</div>
            </div>
            <span class="badge warn">Terms Survived: ${draft.lifepath.length} · Age ${draft.identity.age}</span>
          </div>

          <div class="grid-2">
            <label class="field">Select Way &amp; Specialization (48 Canonical Paths)
              <select id="cr-way-select">
                ${data.waysSpecs.map((w) => `<option value="${escCr(w.key)}" ${w.key === ws.key ? 'selected' : ''}>${escCr(w.key)}</option>`).join('')}
              </select>
            </label>
            <div class="row" style="align-items:flex-end;">
              <label class="field">Current Step (0–6)
                <input id="cr-term-step" type="number" min="0" max="6" value="${ui.currentTermStep}" style="width:66px;" />
              </label>
              <button class="primary" id="cr-run-term">⚄ Roll Full 3-Year Term</button>
              <button class="accent" id="cr-grant-term1" title="Term 1 in a Way grants all 6 Specification skills at 1 CP">Grant Term 1 Spec Skills (6×1 CP)</button>
            </div>
          </div>

          <div class="stat-grid">
            <div class="stat-box"><div class="lbl">Entering In</div><div class="val" style="font-size:0.95rem;">${escCr(attrTarget(ws.enterAttr, ws.enterMod))}</div></div>
            <div class="stat-box"><div class="lbl">Survival</div><div class="val" style="font-size:0.95rem;">${escCr(attrTarget(ws.survAttr, ws.survMod))}</div></div>
            <div class="stat-box"><div class="lbl">Better Chances</div><div class="val" style="font-size:0.95rem;">${escCr(attrTarget(ws.bcAttr, ws.bcMod - ui.currentTermStep))}</div></div>
            <div class="stat-box"><div class="lbl">Next Step</div><div class="val" style="font-size:0.86rem;">${escCr(spDet.steps[ui.currentTermStep]?.title || 'Peak Step')}</div></div>
          </div>
          ${ws.notes ? `<div class="muted" style="font-size:0.8rem;"><strong>Way Note:</strong> ${escCr(ws.notes)}</div>` : ''}

          <!-- INTERACTIVE SKILL TRAINING TABLES FOR THIS WAY -->
          <div class="grid-2">
            <div class="inline-panel stack" style="gap:0.4rem;">
              <div class="row space-between">
                <span class="eyebrow">Please the Gods (1d6)</span>
                <button class="sm" id="cr-roll-pg">Roll 1d6</button>
              </div>
              <div class="row">
                ${(wd.pleaseGods || []).map((sk, i) => `<button class="sm" data-quick-skill="${escCr(sk)}" title="Click to add +1 CP">${i + 1}. ${escCr(sk)}</button>`).join('') || '<span class="muted">No table.</span>'}
              </div>
            </div>

            <div class="inline-panel stack" style="gap:0.4rem;">
              <div class="row space-between">
                <span class="eyebrow">${escCr(ws.spec)} Skills (1d6)</span>
                <button class="sm" id="cr-roll-sp">Roll 1d6</button>
              </div>
              <div class="row">
                ${(spDet.specSkills || []).map((sk, i) => `<button class="sm" data-quick-skill="${escCr(sk)}" title="Click to add +1 CP">${i + 1}. ${escCr(sk)}</button>`).join('') || '<span class="muted">No spec skills.</span>'}
              </div>
            </div>
          </div>

          <!-- ACTIVE TERM ROLL RESULT -->
          ${ui.termLog ? `
            <div class="alert ${ui.termLog.survived ? 'ok' : 'danger'} stack" style="gap:0.45rem;">
              <div class="row space-between">
                <strong>Term Result: ${escCr(ui.termLog.way)} (Age ${draft.identity.age}–${draft.identity.age + 3})</strong>
                <button class="sm primary" id="cr-commit-term">✓ Commit +3 Years to Chronicle</button>
              </div>
              <div style="font-size:0.85rem;">
                <div><strong>1. Enter:</strong> ${escCr(ui.termLog.enterText)}</div>
                <div><strong>2. Survival:</strong> ${escCr(ui.termLog.survText)}</div>
                <div><strong>3. ${ui.termLog.survived ? 'Event (2d6)' : 'Survival Mishap (1d6)'}:</strong> ${escCr(ui.termLog.eventText)}</div>
                ${ui.termLog.bcText ? `<div><strong>4. Better Chances:</strong> ${escCr(ui.termLog.bcText)}</div>` : ''}
                ${ui.termLog.rewardText ? `<div><strong>5. Reward (1d6):</strong> ${escCr(ui.termLog.rewardText)}</div>` : ''}
              </div>
            </div>
          ` : ''}
        </div>

        <!-- LIFE EVENTS & WOUNDS/SCARS STANDALONE ROLLERS -->
        <div class="grid-2">
          <div class="card card-drorn stack">
            <div class="card-header">
              <h3>Life Events Roller (3d6, 0–20)</h3>
              <div class="row">
                <label class="row" style="font-size:0.78rem;">Mod <input id="cr-le-mod" type="number" value="${ui.lifeEventMod}" style="width:54px; min-height:26px;" /></label>
                <button class="sm accent" id="cr-roll-le">Roll Life Event</button>
              </div>
            </div>
            ${ui.lifeEventRoll
              ? `<div class="alert warn"><strong>Rolled ${ui.lifeEventRoll.total} (3d6 + ${ui.lifeEventMod}):</strong> ${escCr(ui.lifeEventRoll.effect)}</div>`
              : '<div class="muted">Modifiers: Wanderer +2 · Corruption +1/lvl · Divine Curse +5 · Pawn of a God −2 · Step÷3.</div>'}
          </div>

          <div class="card card-itrax stack">
            <div class="card-header">
              <h3>Wounds &amp; Scars Roller (3d6, 1–20)</h3>
              <div class="row">
                <label class="row" style="font-size:0.78rem;">Mod <input id="cr-ws-mod" type="number" value="${ui.woundMod}" style="width:54px; min-height:26px;" /></label>
                <button class="sm danger" id="cr-roll-ws">Roll Wound / Scar</button>
              </div>
            </div>
            ${ui.woundRoll
              ? `<div class="alert danger"><strong>Rolled ${ui.woundRoll.total} (band ${escCr(ui.woundRoll.range)}):</strong> ${escCr(ui.woundRoll.effect)}</div>`
              : '<div class="muted">Positive modifiers (+5/+10) are harsher; negative (−5/−10) are softer. Apply resulting wounds in Step 2 or Step 5.</div>'}
          </div>
        </div>

        <!-- COMMITTED LIFEPATH CHRONICLE -->
        <div class="card stack">
          <div class="card-header">
            <h3>Committed Lifepath Chronicle (${draft.lifepath.length} Terms)</h3>
            <span class="muted">Recorded directly to your Survivor’s biography &amp; PLANTILLA export</span>
          </div>
          ${draft.lifepath.length ? `
            <div class="table-wrap">
              <table>
                <thead><tr><th>Age</th><th>Way &amp; Spec</th><th>Step</th><th>Survival</th><th>Outcome &amp; Notes</th><th></th></tr></thead>
                <tbody>
                  ${draft.lifepath.map((lp, idx) => `
                    <tr>
                      <td class="mono"><strong>${escCr(lp.age)}</strong></td>
                      <td><strong>${escCr(lp.way)}</strong></td>
                      <td>${escCr(lp.rank)}</td>
                      <td><span class="badge ${lp.surv === 'Survived' ? 'ok' : 'danger'}">${escCr(lp.surv)}</span></td>
                      <td style="font-size:0.82rem;">${escCr(lp.description)}</td>
                      <td><button class="sm" data-del-lp="${idx}">✕</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : '<div class="muted">No 3-year terms committed yet. Roll a term above (or skip straight to Step 5 for a 16-year-old novice).</div>'}
        </div>
      </div>
    `;
  }

  // ---------------- STEP 5: SOCIAL STANDING, LANGUAGES, TRAITS & 132 SKILLS ----------------
  function renderStep5(acc, d) {
    const q = ui.skillQuery.trim().toLowerCase();
    const skillCatalog = q ? data.skills.filter((s) => s.name.toLowerCase().includes(q) || s.att.toLowerCase() === q) : data.skills.slice(0, 24);
    const cats = ['All', 'Advantage', 'Esoteric', 'Social', 'Order Vow', 'Disadvantage', 'Mental', 'Wound', 'Illness'];
    const shownTraits = ui.traitCatFilter === 'All' ? data.curatedTraits : data.curatedTraits.filter((t) => t.cat === ui.traitCatFilter);
    const coins = calcStartingCoinage(draft.social.wealth);

    return `
      <div class="stack">
        <!-- SOCIAL STANDING & LANGUAGES -->
        <div class="grid-2">
          <div class="card card-hakkak stack">
            <div class="card-header">
              <h3>Social Standing &amp; Wealth</h3>
              <span class="badge warn">${acc.breakdown.social} CP</span>
            </div>
            <div class="grid-2">
              <label class="field">Social Status (−2 to +8 · 5 CP/lvl)
                <input id="cr-status" type="number" min="-2" max="8" value="${draft.social.status}" />
              </label>
              <label class="field">Wealth Level (TL3 Start: ${coins.gp}g ${coins.sp}s ${coins.bp}b)
                <select id="cr-wealth">
                  ${data.wealthLevels.map((w) => `<option value="${escCr(w.name)}" ${w.name === draft.social.wealth ? 'selected' : ''}>${escCr(w.name)} (${w.pts >= 0 ? '+' : ''}${w.pts} CP)</option>`).join('')}
                </select>
              </label>
              <label class="field">Rank (0–6 · 5 CP/lvl)
                <input id="cr-rank" type="number" min="0" max="6" value="${draft.social.rank}" />
              </label>
              <label class="field">Rank Type
                <select id="cr-rank-type">
                  ${['None', 'Civil', 'Military', 'Religious', 'Other'].map((rt) => `<option ${draft.social.rankType === rt ? 'selected' : ''}>${rt}</option>`).join('')}
                </select>
              </label>
            </div>
          </div>

          <div class="card card-rakmond stack">
            <div class="card-header">
              <h3>Languages &amp; Literacy</h3>
              <span class="badge">${acc.breakdown.languages} CP</span>
            </div>
            <div class="row space-between">
              <div><strong>Native Spoken:</strong> ${escCr(draft.identity.nativeTo)} <span class="badge ok">0 CP</span></div>
              <label class="row" style="font-size:0.8rem;">Written:
                <select id="cr-native-written">
                  ${data.languageLevels.map((l) => `<option value="${escCr(l.name)}" ${l.name === draft.languages.nativeWritten ? 'selected' : ''}>${escCr(l.name)} (${l.pts} CP)</option>`).join('')}
                </select>
              </label>
            </div>
            <div class="row">
              <input id="cr-new-lang" placeholder="Extra Tongue (e.g. Mountain Tongue, Low East)..." style="flex:1;" />
              <select id="cr-new-lang-lvl">${data.languageLevels.filter((l) => l.name !== 'None').map((l) => `<option value="${escCr(l.name)}">${escCr(l.name)} (${l.pts})</option>`).join('')}</select>
              <label class="row" style="font-size:0.74rem;"><input type="checkbox" id="cr-new-lang-acc" /> Accent?</label>
              <button class="sm primary" id="cr-add-lang">+ Add</button>
            </div>
            ${(draft.languages.extra || []).length ? `
              <div class="row">
                ${draft.languages.extra.map((lg, i) => `
                  <span class="badge">${escCr(lg.name)} (${escCr(lg.spoken)}${lg.accentOfNative ? ', Accent' : ''}) <button class="sm" data-del-lang="${i}" style="min-height:16px; padding:0 4px; border:none; background:transparent;">✕</button></span>
                `).join('')}
              </div>
            ` : '<div class="muted" style="font-size:0.8rem;">Accented written literacy requires Writing+0; Native requires Writing+1.</div>'}
          </div>
        </div>

        <!-- TRAITS, ORDER VOWS & WOUNDS -->
        <div class="card card-drorn stack">
          <div class="card-header">
            <h3>Traits, Order Vows &amp; Disadvantages</h3>
            <span class="badge warn">${acc.breakdown.traits} CP (${draft.traits.length} selected)</span>
          </div>

          <div class="row">
            ${cats.map((cat) => `<button class="sm ${ui.traitCatFilter === cat ? 'primary' : ''}" data-tcat="${cat}">${cat}</button>`).join('')}
          </div>

          <div class="row" style="gap:0.38rem;">
            ${shownTraits.map((t, idx) => `
              <button class="sm" data-add-curated-trait="${escCr(t.name)}" title="${escCr(t.note)}">
                ${escCr(t.name)} <span class="mono" style="color:${t.pts < 0 ? '#f8a99b' : '#9ee3b9'};">[${t.pts >= 0 ? '+' : ''}${t.pts}]</span>
              </button>
            `).join('')}
          </div>

          <div class="inline-panel row">
            <input id="cr-custom-t-name" placeholder="Custom trait / wound / scar..." style="flex:1;" />
            <input id="cr-custom-t-pts" type="number" value="-5" style="width:66px;" />
            <select id="cr-custom-t-cat">
              <option>Advantage</option><option>Disadvantage</option><option>Wound</option><option>Illness</option><option>Mental</option><option>Order Vow</option>
            </select>
            <button class="sm primary" id="cr-add-custom-trait">+ Add Trait</button>
          </div>

          ${draft.traits.length ? `
            <div class="table-wrap">
              <table>
                <thead><tr><th>Selected Trait / Vow / Wound</th><th>Category</th><th>CP</th><th></th></tr></thead>
                <tbody>
                  ${draft.traits.map((t, i) => `
                    <tr>
                      <td><strong>${escCr(t.name)}</strong></td>
                      <td><span class="badge ${['Wound', 'Illness', 'Mental'].includes(t.cat) ? 'danger' : ''}">${escCr(t.cat || 'Trait')}</span></td>
                      <td class="mono"><strong>${t.pts >= 0 ? '+' : ''}${t.pts}</strong></td>
                      <td><button class="sm" data-del-trait="${i}">✕</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : '<div class="muted">No traits selected yet beyond Heritage traits.</div>'}
        </div>

        <!-- FULL 132-SKILL CATALOG & POINT-BUY -->
        <div class="card card-itrax stack">
          <div class="card-header">
            <h3>Skills Point-Buy (All 132 Canonical Skills · Max 15 CP/Skill)</h3>
            <span class="badge warn">${acc.breakdown.skills} CP (${draft.skills.length} skills)</span>
          </div>

          ${draft.skills.length ? `
            <div class="table-wrap">
              <table>
                <thead><tr><th>Skill</th><th>Att/Diff</th><th>CP Spent</th><th>Rel</th><th>3d6 Eff</th><th></th></tr></thead>
                <tbody>
                  ${draft.skills.map((sk, i) => {
                    const res = calcSkillEffective(sk, d);
                    return `
                      <tr>
                        <td><strong>${escCr(sk.name)}</strong> ${sk.pts > 15 ? '<span class="badge danger">&gt;15!</span>' : ''}</td>
                        <td class="muted">${escCr(sk.att)}/${escCr(sk.diff)}</td>
                        <td>
                          <div class="row" style="gap:0.25rem;">
                            <button class="sm" data-sk-pts="${i}" data-delta="-1">−</button>
                            <span class="mono" style="width:26px; text-align:center;">${sk.pts}</span>
                            <button class="sm" data-sk-pts="${i}" data-delta="1">+</button>
                          </div>
                        </td>
                        <td class="mono muted">${res.rel >= 0 ? '+' : ''}${res.rel}</td>
                        <td class="mono"><strong style="color:var(--gold-bright); font-size:1rem;">${res.eff}</strong></td>
                        <td><button class="sm" data-del-sk="${i}">✕</button></td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          ` : '<div class="muted">No skills added yet. Apply your Step 3 Background, run Step 4 Lifepath, or pick from the 132 canonical skills below.</div>'}

          <div class="inline-panel stack" style="gap:0.55rem;">
            <div class="row space-between">
              <span class="eyebrow">Add From Canonical 132-Skill Catalog</span>
              <input id="cr-skill-search" placeholder="Search skill or attribute (e.g. Seafarer, Bow, DX, Gift)..." value="${escCr(ui.skillQuery)}" style="width:280px;" />
            </div>
            <div class="row" style="gap:0.35rem;">
              ${skillCatalog.map((s) => `<button class="sm" data-quick-skill="${escCr(s.name)}">+ ${escCr(s.name)} <span class="muted">(${s.att}/${s.diff})</span></button>`).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ---------------- STEP 6: NAMED BASKET EVENTS, FINAL REVIEW & ENSHRINE ----------------
  function renderStep6(acc, d) {
    const coins = calcStartingCoinage(draft.social.wealth);
    const race = data.races.find((r) => r.name === draft.identity.race);
    return `
      <div class="stack">
        <div class="card card-drorn stack">
          <div class="card-header">
            <h3>Optional Starting Named Events in The Basket (Max 3 at CharGen)</h3>
            <span class="badge">${draft.namedEvents.length} / 3 Events</span>
          </div>
          <div class="muted">Per <code>TRPG 1.0.0 L14749</code>, you may begin play carrying up to 3 haunting Named Events from your lifepath (each adds <code>1d6</code> to your starting Basket).</div>
          ${draft.namedEvents.length < 3 ? `
            <div class="row">
              <input id="cr-ne-title" placeholder="e.g. Survived the plague road outside Palus..." style="flex:1;" />
              <button class="sm accent" id="cr-add-ne">⚄ Roll 1d6 &amp; Inscribe Event</button>
            </div>
          ` : ''}
          ${draft.namedEvents.length ? `
            <div class="row">
              ${draft.namedEvents.map((ne, i) => `
                <span class="badge warn"><strong>${escCr(ne.title)}</strong> (+${ne.points} Basket) <button class="sm" data-del-ne="${i}" style="min-height:16px; padding:0 4px; border:none; background:transparent;">✕</button></span>
              `).join('')}
            </div>
          ` : ''}
        </div>

        <div class="card card-hakkak stack">
          <div class="card-header">
            <div>
              <h2>${escCr(draft.identity.name || 'Unnamed Survivor')}</h2>
              <div class="muted">${escCr(draft.identity.race)} · Age ${draft.identity.age} · ${escCr(draft.identity.background)} · ${escCr(draft.identity.origin)} (${escCr(draft.identity.nativeTo)})</div>
            </div>
            <div class="row">
              <button class="primary" id="cr-finish-main">✦ Enshrine &amp; Play in Ledger</button>
              <button class="accent" id="cr-copy-tsv">Copy PLANTILLA TSV</button>
              <button class="sm" id="cr-export-json">Export .json</button>
            </div>
          </div>

          <div class="stat-grid">
            <div class="stat-box"><div class="lbl">ST / HP</div><div class="val">${d.ST} / ${d.HP}</div></div>
            <div class="stat-box"><div class="lbl">DX / Spd</div><div class="val">${d.DX} / ${d.basicSpeed}</div></div>
            <div class="stat-box"><div class="lbl">IQ / Per</div><div class="val">${d.IQ} / ${d.Per}</div></div>
            <div class="stat-box"><div class="lbl">HT / FP</div><div class="val">${d.HT} / ${d.FP}</div></div>
            <div class="stat-box"><div class="lbl">Will / Basket</div><div class="val">${d.Will} / ${d.Will * 5}</div></div>
            <div class="stat-box"><div class="lbl">Starting Purse</div><div class="val" style="font-size:0.95rem;">${coins.gp}g ${coins.sp}s ${coins.bp}b</div></div>
          </div>

          <div class="grid-2">
            <div class="inline-panel stack" style="gap:0.4rem;">
              <div class="eyebrow">CP Breakdown (${acc.spentCP} / ${acc.budget} CP)</div>
              <div class="muted" style="font-size:0.84rem;">
                Attributes: <strong>${acc.breakdown.attributes}</strong> · Heritage: <strong>${acc.breakdown.race}</strong> · Traits/Vows: <strong>${acc.breakdown.traits}</strong> · Social: <strong>${acc.breakdown.social}</strong> · Languages: <strong>${acc.breakdown.languages}</strong> · Skills: <strong>${acc.breakdown.skills}</strong>
              </div>
              <div class="eyebrow" style="margin-top:0.4rem;">Traits (${(race?.traits?.length || 0) + draft.traits.length})</div>
              <div class="row" style="gap:0.3rem;">
                ${(race?.traits || []).map((t) => `<span class="badge">${escCr(t.name)} [${t.pts}]</span>`).join('')}
                ${draft.traits.map((t) => `<span class="badge ${t.pts < 0 ? 'danger' : 'ok'}">${escCr(t.name)} [${t.pts}]</span>`).join('')}
              </div>
            </div>

            <div class="inline-panel stack" style="gap:0.4rem;">
              <div class="eyebrow">Skills (${draft.skills.length})</div>
              <div class="row" style="gap:0.3rem;">
                ${draft.skills.map((sk) => {
                  const r = calcSkillEffective(sk, d);
                  return `<span class="badge ok">${escCr(sk.name)} <strong>${r.eff}</strong> (${sk.pts} CP)</span>`;
                }).join('') || '<span class="muted">No skills selected.</span>'}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function bindEvents(acc, d) {
    container.querySelectorAll('[data-cr-step]').forEach((b) => {
      b.addEventListener('click', () => { draft.step = Number(b.dataset.crStep); render(); });
    });
    container.querySelector('#cr-prev')?.addEventListener('click', () => { draft.step = Math.max(1, draft.step - 1); render(); });
    container.querySelector('#cr-next')?.addEventListener('click', () => { draft.step = Math.min(6, draft.step + 1); render(); });
    container.querySelector('#cr-reset-draft')?.addEventListener('click', () => {
      draft = createBlankDraft(data);
      ui.termLog = null;
      host.toast('Character draft reset.', 'ok');
      render();
    });

    // Step 1
    container.querySelector('#cr-budget-preset')?.addEventListener('change', (e) => { draft.budget = Number(e.target.value) || 95; render(); });
    container.querySelector('#cr-budget-num')?.addEventListener('change', (e) => { draft.budget = Math.max(25, Number(e.target.value) || 95); render(); });
    container.querySelector('#cr-age')?.addEventListener('change', (e) => { draft.identity.age = Math.max(16, Number(e.target.value) || 16); render(); });
    container.querySelector('#cr-name')?.addEventListener('change', (e) => { draft.identity.name = e.target.value; render(); });
    container.querySelector('#cr-origin')?.addEventListener('change', (e) => { draft.identity.origin = e.target.value; render(); });
    container.querySelector('#cr-native')?.addEventListener('change', (e) => { draft.identity.nativeTo = e.target.value; render(); });
    container.querySelector('#cr-warden')?.addEventListener('change', (e) => { draft.identity.warden = e.target.value; render(); });
    container.querySelector('#cr-desc')?.addEventListener('change', (e) => { draft.identity.description = e.target.value; render(); });

    container.querySelector('#cr-forge-name')?.addEventListener('click', () => {
      const tongues = host.data.tonguesV08?.cultures || {};
      const key = draft.identity.race === 'Statue' ? 'silver' : draft.identity.race === 'Of Ondor' ? 'coarse' : draft.identity.race === 'Pristine' ? 'mountain' : 'low_west';
      const c = tongues[key] || tongues.low_west;
      if (c) {
        const g = [...c.male, ...c.female];
        const given = g[Math.floor(Math.random() * g.length)];
        const sur = c.surnames[Math.floor(Math.random() * c.surnames.length)];
        draft.identity.name = key === 'silver' ? given.split(' (')[0] : `${given} ${sur}`;
        render();
      }
    });

    container.querySelectorAll('[data-pick-race]').forEach((el) => {
      el.addEventListener('click', () => {
        const nextRace = el.dataset.pickRace;
        const prevObj = data.races.find((r) => r.name === draft.identity.race);
        const nextObj = data.races.find((r) => r.name === nextRace);
        // Remove previous racial stat bump & apply new one cleanly
        if (prevObj?.statMods?.IQ) draft.attributes.IQ -= prevObj.statMods.IQ;
        if (prevObj?.statMods?.ST) draft.attributes.ST -= prevObj.statMods.ST;
        if (nextObj?.statMods?.IQ) draft.attributes.IQ += nextObj.statMods.IQ;
        if (nextObj?.statMods?.ST) draft.attributes.ST += nextObj.statMods.ST;
        draft.identity.race = nextRace;
        render();
      });
    });

    // Step 2
    container.querySelectorAll('[data-cr-attr]').forEach((b) => {
      b.addEventListener('click', () => {
        const k = b.dataset.crAttr;
        const delta = Number(b.dataset.delta);
        draft.attributes[k] = Math.max(4, Math.min(20, (draft.attributes[k] || 10) + delta));
        if (k === 'IQ' && draft.attributes.Will === draft.attributes.IQ - delta) {
          draft.attributes.Will = draft.attributes.IQ;
        }
        render();
      });
    });
    container.querySelectorAll('[data-cr-sec]').forEach((b) => {
      b.addEventListener('click', () => {
        const k = b.dataset.crSec;
        const delta = Number(b.dataset.delta);
        draft.attributes[k] = (draft.attributes[k] || 0) + delta;
        render();
      });
    });

    // Step 3
    container.querySelector('#cr-bg-select')?.addEventListener('change', (e) => {
      draft.identity.background = e.target.value;
      draft.backgroundApplied = false;
      render();
    });
    container.querySelectorAll('[data-bg-choice]').forEach((el) => {
      el.addEventListener('change', (e) => { draft.backgroundChoices[el.dataset.bgChoice] = e.target.value; saveDraft(); });
    });
    container.querySelector('#cr-apply-bg')?.addEventListener('click', () => {
      const bg = data.backgrounds.find((b) => b.name === draft.identity.background);
      if (!bg) return;
      for (const s of bg.skills) addOrBumpSkill(s.name, s.pts);
      for (const t of bg.traits) {
        if (!draft.traits.some((x) => x.name === t.name)) {
          draft.traits.push({ name: t.name, pts: t.pts, cat: t.pts < 0 ? 'Disadvantage' : 'Advantage', source: 'background' });
        }
      }
      bg.choices.forEach((ch, idx) => {
        const val = draft.backgroundChoices[`${bg.name}|${idx}`];
        if (!val) return;
        if (ch.type === 'Skill') addOrBumpSkill(val, ch.pts);
        else draft.traits.push({ name: val, pts: ch.pts, cat: ch.pts < 0 ? 'Disadvantage' : 'Advantage', source: 'background' });
      });
      draft.backgroundApplied = true;
      host.toast(`Applied ${escCr(bg.name)} Young Days package.`, 'ok');
      render();
    });

    // Step 4
    container.querySelector('#cr-way-select')?.addEventListener('change', (e) => { ui.selectedWayKey = e.target.value; ui.termLog = null; render(); });
    container.querySelector('#cr-term-step')?.addEventListener('change', (e) => { ui.currentTermStep = Math.max(0, Math.min(6, Number(e.target.value) || 0)); render(); });

    container.querySelector('#cr-grant-term1')?.addEventListener('click', () => {
      const ws = data.waysSpecs.find((w) => w.key === ui.selectedWayKey);
      const wd = data.wayDetails[ws?.way];
      const sp = wd?.specs[ws?.spec] || Object.values(wd?.specs || {})[0];
      if (!sp?.specSkills?.length) return;
      let count = 0;
      for (const sk of sp.specSkills) {
        if (sk && !sk.toLowerCase().includes('any ') && sk !== 'Skill 1' && sk !== 'Skill 2') {
          addOrBumpSkill(sk, 1);
          count += 1;
        }
      }
      host.toast(`Added ${count} fixed Term 1 skills for ${escCr(ws.spec)} (+1 CP each). Pick any "Any..." wildcards in Step 5.`, 'ok');
      render();
    });

    container.querySelector('#cr-roll-pg')?.addEventListener('click', () => {
      const ws = data.waysSpecs.find((w) => w.key === ui.selectedWayKey);
      const pg = data.wayDetails[ws?.way]?.pleaseGods || [];
      if (!pg.length) return;
      const r = rollDie(pg.length);
      const sk = pg[r - 1];
      addOrBumpSkill(sk, 1);
      host.toast(`Please the Gods [1d6 = ${r}]: gained +1 CP in <strong>${escCr(sk)}</strong>!`, 'ok');
      render();
    });

    container.querySelector('#cr-roll-sp')?.addEventListener('click', () => {
      const ws = data.waysSpecs.find((w) => w.key === ui.selectedWayKey);
      const wd = data.wayDetails[ws?.way];
      const sp = wd?.specs[ws?.spec] || Object.values(wd?.specs || {})[0];
      const arr = sp?.specSkills || [];
      if (!arr.length) return;
      const r = rollDie(arr.length);
      const sk = arr[r - 1];
      addOrBumpSkill(sk, 1);
      host.toast(`${escCr(ws.spec)} Skill [1d6 = ${r}]: gained +1 CP in <strong>${escCr(sk)}</strong>!`, 'ok');
      render();
    });

    container.querySelector('#cr-run-term')?.addEventListener('click', () => {
      const ws = data.waysSpecs.find((w) => w.key === ui.selectedWayKey);
      const wd = data.wayDetails[ws?.way] || {};
      const sp = wd.specs?.[ws?.spec] || Object.values(wd.specs || {})[0] || { steps: [] };

      const rEnt = roll3d6();
      const entTarget = (d[ws.enterAttr] ?? 10) + (ws.enterMod || 0);
      const entEv = ws.enterAttr && d[ws.enterAttr] ? evaluate3d6(entTarget, rEnt.total) : { success: true, label: 'Auto/Special' };

      const rSurv = roll3d6();
      const survTarget = (d[ws.survAttr] ?? 10) + (ws.survMod || 0);
      const survEv = ws.survAttr && d[ws.survAttr] ? evaluate3d6(survTarget, rSurv.total) : { success: true, label: 'Auto/Special' };

      let eventText = '';
      let bcText = '';
      let rewardText = '';
      let nextStep = ui.currentTermStep;

      if (survEv.success) {
        const rEv = rollDie(6) + rollDie(6);
        eventText = `[2d6 = ${rEv}] ${wd.events?.[String(rEv)] || 'Quiet 3-year term on the road.'}`;
        const rBc = roll3d6();
        const bcTarget = (d[ws.bcAttr] ?? 10) + (ws.bcMod || 0) - ui.currentTermStep;
        const bcEv = ws.bcAttr && d[ws.bcAttr] ? evaluate3d6(bcTarget, rBc.total) : { success: false, label: 'N/A' };
        if (bcEv.success) {
          nextStep = Math.min(6, ui.currentTermStep + 1);
          const stepInfo = sp.steps?.[nextStep - 1];
          bcText = `[${rBc.total} vs ${bcTarget}] Climbed to Step ${nextStep}${stepInfo ? ` (${stepInfo.title}; bonus skill: ${stepInfo.skill})` : ''}!`;
        } else {
          bcText = `[${rBc.total} vs ${bcTarget}] Held at Step ${ui.currentTermStep}.`;
        }
        const rRew = rollDie(6);
        rewardText = `[1d6 = ${rRew}] ${wd.rewards?.[String(rRew)] || 'Standard subsistence.'}`;
      } else {
        const rMis = rollDie(6);
        eventText = `[1d6 = ${rMis}] ${wd.survival?.[String(rMis)] || 'Forced out of the Way — roll Life Events / Wounds & Scars.'}`;
      }

      ui.termLog = {
        way: ws.key,
        survived: survEv.success,
        nextStep,
        stepTitle: sp.steps?.[Math.max(0, nextStep - 1)]?.title || `Step ${nextStep}`,
        enterText: `[${rEnt.total} vs ${entTarget}] ${entEv.label}`,
        survText: `[${rSurv.total} vs ${survTarget}] ${survEv.label}`,
        eventText,
        bcText,
        rewardText,
      };
      render();
    });

    container.querySelector('#cr-commit-term')?.addEventListener('click', () => {
      if (!ui.termLog) return;
      const startAge = draft.identity.age;
      const endAge = startAge + 3;
      draft.identity.age = endAge;
      ui.currentTermStep = ui.termLog.nextStep;
      draft.lifepath.push({
        age: `${startAge}-${endAge}`,
        way: ui.termLog.way,
        rank: ui.termLog.stepTitle,
        surv: ui.termLog.survived ? 'Survived' : 'Mishap',
        description: `${ui.termLog.eventText} ${ui.termLog.bcText} ${ui.termLog.rewardText}`.trim(),
      });
      ui.termLog = null;
      host.toast(`Committed Age ${startAge}–${endAge} to Lifepath Chronicle.`, 'ok');
      render();
    });

    container.querySelector('#cr-le-mod')?.addEventListener('change', (e) => { ui.lifeEventMod = Number(e.target.value) || 0; });
    container.querySelector('#cr-roll-le')?.addEventListener('click', () => {
      const r = roll3d6();
      const tot = Math.max(0, Math.min(20, r.total + ui.lifeEventMod));
      const row = data.lifeEvents.find((x) => x.roll === tot) || data.lifeEvents[10];
      ui.lifeEventRoll = { total: tot, effect: row?.effect || '' };
      render();
    });

    container.querySelector('#cr-ws-mod')?.addEventListener('change', (e) => { ui.woundMod = Number(e.target.value) || 0; });
    container.querySelector('#cr-roll-ws')?.addEventListener('click', () => {
      const r = roll3d6();
      const tot = Math.max(1, Math.min(20, r.total + ui.woundMod));
      const row = data.woundsScars.find((x) => tot >= x.min && tot <= x.max) || data.woundsScars[3];
      ui.woundRoll = { total: tot, range: row?.range || String(tot), effect: row?.effect || '' };
      render();
    });

    container.querySelectorAll('[data-del-lp]').forEach((b) => {
      b.addEventListener('click', () => {
        draft.lifepath.splice(Number(b.dataset.delLp), 1);
        draft.identity.age = Math.max(16, draft.identity.age - 3);
        render();
      });
    });

    // Step 5
    container.querySelector('#cr-status')?.addEventListener('change', (e) => { draft.social.status = Math.max(-2, Math.min(8, Number(e.target.value) || 0)); render(); });
    container.querySelector('#cr-wealth')?.addEventListener('change', (e) => { draft.social.wealth = e.target.value; render(); });
    container.querySelector('#cr-rank')?.addEventListener('change', (e) => { draft.social.rank = Math.max(0, Math.min(6, Number(e.target.value) || 0)); render(); });
    container.querySelector('#cr-rank-type')?.addEventListener('change', (e) => { draft.social.rankType = e.target.value; render(); });
    container.querySelector('#cr-native-written')?.addEventListener('change', (e) => { draft.languages.nativeWritten = e.target.value; render(); });

    container.querySelector('#cr-add-lang')?.addEventListener('click', () => {
      const name = container.querySelector('#cr-new-lang')?.value.trim();
      const spoken = container.querySelector('#cr-new-lang-lvl')?.value || 'Broken';
      const accentOfNative = Boolean(container.querySelector('#cr-new-lang-acc')?.checked);
      if (!name) return;
      draft.languages.extra.push({ name, spoken, written: 'None', accentOfNative });
      render();
    });
    container.querySelectorAll('[data-del-lang]').forEach((b) => {
      b.addEventListener('click', () => { draft.languages.extra.splice(Number(b.dataset.delLang), 1); render(); });
    });

    container.querySelectorAll('[data-tcat]').forEach((b) => {
      b.addEventListener('click', () => { ui.traitCatFilter = b.dataset.tcat; render(); });
    });
    container.querySelectorAll('[data-add-curated-trait]').forEach((b) => {
      b.addEventListener('click', () => {
        const t = data.curatedTraits.find((x) => x.name === b.dataset.addCuratedTrait);
        if (!t) return;
        draft.traits.push({ name: t.name, pts: t.pts, cat: t.cat, source: 'lifepath' });
        host.toast(`Added trait ${escCr(t.name)} [${t.pts}].`, 'ok');
        render();
      });
    });
    container.querySelector('#cr-add-custom-trait')?.addEventListener('click', () => {
      const name = container.querySelector('#cr-custom-t-name')?.value.trim();
      const pts = Number(container.querySelector('#cr-custom-t-pts')?.value) || 0;
      const cat = container.querySelector('#cr-custom-t-cat')?.value || 'Trait';
      if (!name) return;
      draft.traits.push({ name, pts, cat, source: 'lifepath' });
      render();
    });
    container.querySelectorAll('[data-del-trait]').forEach((b) => {
      b.addEventListener('click', () => { draft.traits.splice(Number(b.dataset.delTrait), 1); render(); });
    });

    container.querySelector('#cr-skill-search')?.addEventListener('input', (e) => {
      ui.skillQuery = e.target.value;
      render();
      const inp = container.querySelector('#cr-skill-search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    container.querySelectorAll('[data-quick-skill]').forEach((b) => {
      b.addEventListener('click', () => {
        addOrBumpSkill(b.dataset.quickSkill, 1);
        host.toast(`+1 CP → <strong>${escCr(b.dataset.quickSkill)}</strong>`, 'ok');
        render();
      });
    });
    container.querySelectorAll('[data-sk-pts]').forEach((b) => {
      b.addEventListener('click', () => {
        const sk = draft.skills[Number(b.dataset.skPts)];
        if (!sk) return;
        sk.pts = Math.max(1, (Number(sk.pts) || 1) + Number(b.dataset.delta));
        render();
      });
    });
    container.querySelectorAll('[data-del-sk]').forEach((b) => {
      b.addEventListener('click', () => { draft.skills.splice(Number(b.dataset.delSk), 1); render(); });
    });

    // Step 6
    container.querySelector('#cr-add-ne')?.addEventListener('click', () => {
      const title = container.querySelector('#cr-ne-title')?.value.trim();
      if (!title) return;
      const pts = rollDie(6);
      draft.namedEvents.push({ title, points: pts });
      host.toast(`Inscribed "${escCr(title)}" (+${pts} starting Basket pts).`, 'ok');
      render();
    });
    container.querySelectorAll('[data-del-ne]').forEach((b) => {
      b.addEventListener('click', () => { draft.namedEvents.splice(Number(b.dataset.delNe), 1); render(); });
    });

    const finishHandler = () => {
      const surv = finalizeDraftToSurvivor(draft, data);
      host.upsertSurvivor(surv);
      host.toast(`Enshrined <strong>${escCr(surv.identity.name)}</strong> (${surv.skills.length} skills, ${surv.lifepath.length} lifepath terms) into Living Survivors!`, 'ok');
      if (typeof onComplete === 'function') onComplete(surv);
    };
    container.querySelector('#cr-finish-main')?.addEventListener('click', finishHandler);
    container.querySelector('#cr-finish-bottom')?.addEventListener('click', finishHandler);

    container.querySelector('#cr-copy-tsv')?.addEventListener('click', () => {
      const tsv = exportDraftToPlantillaTsv(draft, data);
      navigator.clipboard?.writeText(tsv).catch(() => {});
      host.toast('Copied PLANTILLA-formatted TSV to clipboard!', 'ok');
    });

    container.querySelector('#cr-export-json')?.addEventListener('click', () => {
      const surv = finalizeDraftToSurvivor(draft, data);
      const safe = surv.identity.name.replace(/[^a-z0-9_-]+/gi, '_');
      host.exportJson(`${safe}.hildarar.json`, surv);
      host.toast(`Exported ${safe}.hildarar.json`, 'ok');
    });
  }

  render();
}
