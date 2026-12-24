// Tool 2 (v0.10): The Gift (Body of the Gods) Ritual Equation Slate & Tale Teller's Desk

import {
  roll3d6,
  evaluate3d6,
  evaluateQuickContest,
  evaluateInvertedReaction,
  asymmetricAidingBonus,
  evaluateFrightCheck,
} from '../core/dice.js';
import { calculateGiftWorking, calculateSmellingExchange } from '../core/gift.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function mountGiftTTDesk(root, host) {
  const giftData = host.data.giftRules || {};
  const initSurv = host.loadSurvivors()[0] || null;
  const state = {
    eruditeId: initSurv?.id || '',
    knowledge: 'Water',
    verb: 'bring',
    baseSkill: 12,
    giftLevel: 1,
    knowledgeExpertise: 0,
    precisionMod: 0,
    distanceSd: 5,
    workingNumber: 1,
    matterMult: 1,
    compositionMult: 1,
    volumeM3: 0.25,
    forceMult: 16,
    depthSd: 3,
    currentFP: initSurv?.attributes?.currentFP ?? 10,
    maxFP: initSurv?.attributes?.FP ?? 10,
    isFireIgnition: false,
    giftRollResult: '',
    smellSkill: 12,
    smellSame: true,
    smellDist: 10,
    smellHours: 0,
    smellHotspot: 0,
    smellSearching: false,
    smellFp: 2,
    ttSkill: 12,
    ttResult: '',
    qcSkillA: 12,
    qcSkillB: 11,
    qcResult: '',
    reactMod: 0,
    reactResult: '',
    aidingMos: 4,
    frightTargetId: initSurv?.id || '',
    frightWill: initSurv?.attributes?.Will ?? 11,
    frightMod: 0,
    frightResult: null,
    showReference: false,
  };

  function render() {
    const calc = calculateGiftWorking(state);
    const smell = calculateSmellingExchange({
      skill: state.smellSkill,
      sameElement: state.smellSame,
      distanceSd: state.smellDist,
      hoursAgo: state.smellHours,
      hotspotLevel: state.smellHotspot,
      searching: state.smellSearching,
      fpSpent: state.smellFp,
    });
    const survivors = host.loadSurvivors();
    const aidBonus = asymmetricAidingBonus(state.aidingMos);
    const drawPct = Math.min(100, Math.round((calc.rawFp / Math.max(0.1, calc.drawLimit)) * 100));

    root.innerHTML = `
      <div class="stack">
        <div class="folio-header">
          <div>
            <div class="eyebrow">Folio V · Gift Chapter v3.1 &amp; TRPG 1.0.0</div>
            <h2>The Gift &amp; Tale Teller’s Desk</h2>
          </div>
          <div class="row">
            <button class="sm ${state.showReference ? 'primary' : 'accent'}" id="btn-toggle-ref">
              ${state.showReference ? 'Hide TT Quick Screen' : '✦ Open TT Quick Screen'}
            </button>
          </div>
        </div>

        ${state.showReference ? `
          <div class="card card-hakkak stack">
            <div class="card-header">
              <h3>Tale Teller’s Quick Reference Screen (TRPG 1.0.0)</h3>
              <span class="badge">Canon Essentials</span>
            </div>
            <div class="grid-3">
              <div class="inline-panel stack" style="gap:0.35rem; font-size:0.82rem;">
                <div class="eyebrow">Sky Rating (0–4)</div>
                <div><strong>4 Clear:</strong> 0 mod</div>
                <div><strong>3 Veiled:</strong> −1 vis / ranged</div>
                <div><strong>2 Harsh:</strong> −2 vis/ranged, Wet (−5 cold), ½ off-road</div>
                <div><strong>1 Foul:</strong> −4 vis, ½ hearing, −3 Nav, no Hiking, −5 fire</div>
                <div><strong>0 Tempest:</strong> ≤¼ speed, cold in tents, Fright Check</div>
              </div>
              <div class="inline-panel stack" style="gap:0.35rem; font-size:0.82rem;">
                <div class="eyebrow">Coinage &amp; Living (TL3)</div>
                <div><code>1 gp = 5 sp = 25 bp</code> · <code>1 sp = 5 bp</code></div>
                <div>Start Wealth: <strong>25 sp (125 bp)</strong> · Annual: 850 bp</div>
                <div>Units: <code>1 sd = 1 yd</code> · <code>1 Beer = 1 km</code> · <code>4 bells = 1 hr</code></div>
                <div>Session XP: <strong>1–5 CP</strong> per played session.</div>
              </div>
              <div class="inline-panel stack" style="gap:0.35rem; font-size:0.82rem;">
                <div class="eyebrow">First Aid &amp; Bleeding</div>
                <div><strong>First Aid:</strong> 10d sec + bandage stops external bleed (Crit +1 HP).</div>
                <div><strong>Internal Bleed:</strong> FA−4 pauses 1d hrs; requires Surgery (2d×10m).</div>
                <div><strong>Natural Heal:</strong> Daily HT (−4 trail to +4 bed/fire): +1 HP.</div>
                <div><strong>Inverted Reaction:</strong> 3–4 Exc · 5–7 Good · 8–12 Neut · 13–15 Poor · 16–18 V.Bad.</div>
              </div>
            </div>
          </div>
        ` : ''}

        <div class="grid-2">
          <!-- LEFT: THE GIFT (BODY OF THE GODS) -->
          <div class="stack">
            <div class="card card-rakmond stack">
              <div class="card-header">
                <div>
                  <h3>The Gift — Body of the Gods</h3>
                  <div class="muted">5-Question FP Formula, Precision Ladder, Draw Limit &amp; Exhaustion</div>
                </div>
                <span class="badge ${calc.exceedsDrawLimit ? 'danger' : 'ok'}">Eff ${calc.effectiveSkill} · Limit ${calc.drawLimit} FP</span>
              </div>

              <div class="row space-between">
                <label class="row" style="font-size:0.82rem;"><strong>Link Erudite:</strong>
                  <select id="g-erudite">
                    <option value="">— Standalone —</option>
                    ${survivors.map((s) => `<option value="${s.id}" ${state.eruditeId === s.id ? 'selected' : ''}>${esc(s.identity.name)} (FP ${s.attributes.currentFP}/${s.attributes.FP})</option>`).join('')}
                  </select>
                </label>
                <label class="row" style="font-size:0.82rem;">
                  <input type="checkbox" id="g-spark" ${state.isFireIgnition ? 'checked' : ''} /> Flat 1 FP Fire Spark
                </label>
              </div>

              <!-- Live Ritual Equation Slate -->
              <div class="inline-panel" style="text-align:center; border-left:2px solid var(--slate);">
                <div class="eyebrow" style="margin-bottom:0.2rem;">Ritual Exchange Equation</div>
                <div class="mono" style="font-size:0.86rem; color:var(--text-bone);">
                  ${state.isFireIgnition
                    ? `Fire Ignition Anchor = <strong style="color:var(--gold-bright);">1.0 FP</strong> (flat)`
                    : `Matter (×${state.matterMult}) × Comp (×${state.compositionMult}) × Vol (${state.volumeM3} m³) × ${state.verb === 'return' ? `Depth (${state.depthSd} sd)` : `Force (×${state.forceMult})`} = <strong style="color:var(--gold-bright);">${calc.rawFp} Raw FP</strong>`
                  }
                </div>
              </div>

              <div class="grid-3">
                <label class="field">Knowledge
                  <select id="g-knowledge">${['Water', 'Wind', 'Stone', 'Fire'].map((k) => `<option ${state.knowledge === k ? 'selected' : ''}>${k}</option>`).join('')}</select>
                </label>
                <label class="field">Verb
                  <select id="g-verb">
                    <option value="bring" ${state.verb === 'bring' ? 'selected' : ''}>To Bring</option>
                    <option value="return" ${state.verb === 'return' ? 'selected' : ''}>To Return (loose)</option>
                  </select>
                </label>
                <label class="field">Precision Ladder
                  <select id="g-prec">
                    ${(giftData.precisionLadder || []).map((p) => `<option value="${p.mod}" ${state.precisionMod === p.mod ? 'selected' : ''}>${esc(p.label)} (${p.mod >= 0 ? '+' : ''}${p.mod})</option>`).join('')}
                  </select>
                </label>
              </div>

              <div class="row">
                <label class="field">Base Skill<input id="g-skill" type="number" value="${state.baseSkill}" /></label>
                <label class="field">The Gift<input id="g-trait" type="number" value="${state.giftLevel}" /></label>
                <label class="field">Expertise<input id="g-exp" type="number" min="0" value="${state.knowledgeExpertise}" /></label>
                <label class="field">Dist (sd)<input id="g-dist" type="number" min="0" value="${state.distanceSd}" /></label>
                <label class="field">Working #<input id="g-stack" type="number" min="1" value="${state.workingNumber}" /></label>
              </div>

              <div class="grid-2">
                <label class="field">Matter
                  <select id="g-matter">
                    <option value="0.1" ${state.matterMult === 0.1 ? 'selected' : ''}>Gas / Air (×0.1)</option>
                    <option value="1" ${state.matterMult === 1 ? 'selected' : ''}>Water / Loose Dirt / Sand (×1)</option>
                    <option value="2" ${state.matterMult === 2 ? 'selected' : ''}>Compacted Dirt (×2)</option>
                    <option value="3" ${state.matterMult === 3 ? 'selected' : ''}>Stone / Rock / Ore (×3)</option>
                  </select>
                </label>
                <label class="field">Composition
                  <select id="g-comp">
                    <option value="1" ${state.compositionMult === 1 ? 'selected' : ''}>Common (×1)</option>
                    <option value="10" ${state.compositionMult === 10 ? 'selected' : ''}>Particular: gas/smoke/metal (×10)</option>
                  </select>
                </label>
                <label class="field">Force
                  <select id="g-force" ${state.verb === 'return' ? 'disabled' : ''}>
                    <option value="1" ${state.forceMult === 1 ? 'selected' : ''}>Drift (×1)</option>
                    <option value="4" ${state.forceMult === 4 ? 'selected' : ''}>Push (×4)</option>
                    <option value="16" ${state.forceMult === 16 ? 'selected' : ''}>Strike (×16 — 1d/FP)</option>
                    <option value="64" ${state.forceMult === 64 ? 'selected' : ''}>Burst (×64 — shatter)</option>
                  </select>
                </label>
                <div class="row">
                  <label class="field">Vol (m³)<input id="g-vol" type="number" step="0.05" min="0.01" value="${state.volumeM3}" /></label>
                  <label class="field">Depth (sd)<input id="g-depth" type="number" min="1" value="${state.depthSd}" /></label>
                </div>
              </div>

              <div class="row">
                <label class="field">Current FP<input id="g-curfp" type="number" value="${state.currentFP}" /></label>
                <label class="field">Max FP<input id="g-maxfp" type="number" value="${state.maxFP}" /></label>
                <div style="flex:1;">
                  <div class="row space-between" style="font-size:0.74rem; margin-bottom:0.25rem;">
                    <span class="muted">Draw Limit Gauge</span>
                    <span class="mono"><strong>${calc.rawFp}</strong> / ${calc.drawLimit} FP</span>
                  </div>
                  <div class="meter-bar">
                    <div class="meter-fill" style="width:${drawPct}%; background:${calc.exceedsDrawLimit ? 'var(--cinnabar-bright)' : drawPct > 75 ? 'var(--gold)' : 'var(--slate)'};"></div>
                  </div>
                </div>
              </div>

              <div class="stat-grid">
                <div class="stat-box"><div class="lbl">Eff Skill</div><div class="val">${calc.effectiveSkill}</div></div>
                <div class="stat-box"><div class="lbl">Draw Limit</div><div class="val">${calc.drawLimit}</div></div>
                <div class="stat-box"><div class="lbl">Raw FP</div><div class="val">${calc.rawFp}</div></div>
                <div class="stat-box"><div class="lbl">FP Cost</div><div class="val" style="color:var(--gold-bright);">${calc.fpCost} <span style="font-size:0.68rem; color:var(--text-muted);">(fail ${calc.failFpCost})</span></div></div>
              </div>

              <div class="stack" style="gap:0.45rem;">
                <div class="alert">${esc(calc.effectSummary)} <span class="muted">(Range ${calc.rangePenalty}, Stacking ${calc.stackingPenalty})</span></div>
                ${calc.exceedsDrawLimit ? `<div class="alert danger"><strong>EXCEEDS DRAW LIMIT!</strong> Raw FP (${calc.rawFp}) exceeds Draw Limit (${calc.drawLimit}).</div>` : ''}
                ${calc.tellTriggered ? `<div class="alert warn"><strong>Physical Tell:</strong> Spending &gt;1/3 FP triggers nosebleed, shaking, sweat, or bloodshot eyes.</div>` : ''}
                ${calc.brainHemorrhageRisk ? `<div class="alert danger"><strong>BRAIN HEMORRHAGE RISK!</strong> Dropping to ${calc.fpAfterSuccess} FP costs ${calc.negativeDeficit} HP &amp; requires <code>HT - ${calc.negativeDeficit}</code>.</div>` : ''}
              </div>

              <div class="row space-between">
                <button class="primary" id="btn-roll-gift">Roll 3d6 Working (Target ${calc.effectiveSkill})</button>
                <span class="mono muted">${state.giftRollResult || 'Ready to draw from the Body of the Gods.'}</span>
              </div>
            </div>

            <div class="card card-hakkak stack">
              <div class="card-header"><h3>Canonical Anchors &amp; Smelling the Exchange</h3></div>
              <div class="row">
                ${(giftData.anchors || []).map((anc, i) => `<button class="sm" data-anchor="${i}" title="${esc(anc.note)}">${esc(anc.name)} (${anc.fp} FP)</button>`).join('')}
              </div>
              <div class="inline-panel stack" style="gap:0.55rem;">
                <div class="row space-between">
                  <span class="eyebrow">Smelling the Exchange</span>
                  <span class="badge ok">Detection Target: ${smell.target}</span>
                </div>
                <div class="row">
                  <label class="field">Skill<input id="sm-skill" type="number" value="${state.smellSkill}" style="width:56px;" /></label>
                  <label class="field">Dist (sd)<input id="sm-dist" type="number" value="${state.smellDist}" style="width:56px;" /></label>
                  <label class="field">Hrs Ago<input id="sm-hrs" type="number" value="${state.smellHours}" style="width:54px;" /></label>
                  <label class="field">FP Spent<input id="sm-fp" type="number" value="${state.smellFp}" style="width:54px;" /></label>
                  <label class="field">Hotspot<input id="sm-hot" type="number" min="0" max="4" value="${state.smellHotspot}" style="width:54px;" /></label>
                </div>
                <div class="row">
                  <label class="row" style="font-size:0.78rem;"><input type="checkbox" id="sm-same" ${state.smellSame ? 'checked' : ''} /> Same Element</label>
                  <label class="row" style="font-size:0.78rem;"><input type="checkbox" id="sm-search" ${state.smellSearching ? 'checked' : ''} /> Actively Searching (+2)</label>
                </div>
              </div>
            </div>
          </div>

          <!-- RIGHT: LIVE TALE TELLER 3d6 DESK -->
          <div class="stack">
            <div class="card card-itrax stack">
              <div class="card-header">
                <h3>Tale Teller 3d6 Resolution Desk</h3>
                <span class="badge">TRPG 1.0.0</span>
              </div>

              <div class="row space-between" style="padding-bottom:0.65rem; border-bottom:1px solid var(--hairline);">
                <div class="row">
                  <label class="field">Effective Skill<input id="tt-skill" type="number" value="${state.ttSkill}" /></label>
                  <button class="primary" id="btn-tt-roll" style="margin-top:0.9rem;">Roll 3d6</button>
                </div>
                <div>${state.ttResult || '<span class="muted">Crits: 3–4 (5 at 15+, 6 at 16+)</span>'}</div>
              </div>

              <div class="row space-between" style="padding-bottom:0.65rem; border-bottom:1px solid var(--hairline);">
                <div class="row">
                  <label class="field">Actor A<input id="qc-a" type="number" value="${state.qcSkillA}" style="width:62px;" /></label>
                  <label class="field">Actor B<input id="qc-b" type="number" value="${state.qcSkillB}" style="width:62px;" /></label>
                  <button id="btn-qc-roll" style="margin-top:0.9rem;">Quick Contest</button>
                </div>
                <div>${state.qcResult || '<span class="muted">Compare Margins of Success</span>'}</div>
              </div>

              <div class="row space-between" style="padding-bottom:0.65rem; border-bottom:1px solid var(--hairline);">
                <div class="row">
                  <label class="field">Reaction Mod<input id="react-mod" type="number" value="${state.reactMod}" style="width:62px;" /></label>
                  <button id="btn-react-roll" style="margin-top:0.9rem;">Inverted Reaction</button>
                </div>
                <div>${state.reactResult || '<span class="muted">3–4 Excellent · 16–18 Very Bad</span>'}</div>
              </div>

              <div class="row space-between">
                <div class="row">
                  <label class="field">Helper’s MoS<input id="aid-mos" type="number" value="${state.aidingMos}" style="width:62px;" /></label>
                  <span style="margin-top:0.9rem;">→ Lead Actor Mod: <span class="badge ${aidBonus > 0 ? 'ok' : aidBonus < 0 ? 'danger' : ''}">${aidBonus >= 0 ? '+' : ''}${aidBonus}</span></span>
                </div>
                <span class="muted" style="font-size:0.76rem;">+8→+4 · +4→+2 · 0→0 · −2→−2 · −4→−4 · −8→−6</span>
              </div>
            </div>

            <div class="card card-drorn stack">
              <div class="card-header">
                <h3>Fright Check (Rule of 14) → The Basket</h3>
                <span class="badge">Will Capped at 13</span>
              </div>
              <div class="row">
                <label class="field" style="flex:1;">Survivor (Optional)
                  <select id="fc-surv">
                    <option value="">— Standalone Roll —</option>
                    ${survivors.map((s) => `<option value="${s.id}" ${state.frightTargetId === s.id ? 'selected' : ''}>${esc(s.identity.name)} (Will ${s.attributes.Will}, Basket ${s.basket.points}/${s.attributes.Will * 5})</option>`).join('')}
                  </select>
                </label>
                <label class="field">Will<input id="fc-will" type="number" value="${state.frightWill}" style="width:62px;" /></label>
                <label class="field">Mod<input id="fc-mod" type="number" value="${state.frightMod}" style="width:62px;" /></label>
                <button class="danger" id="btn-fright-roll" style="margin-top:0.9rem;">Roll Fright</button>
              </div>
              ${state.frightResult ? `
                <div class="alert ${state.frightResult.success ? 'ok' : 'danger'}">
                  <div><strong>${esc(state.frightResult.summary)}</strong></div>
                  ${!state.frightResult.success && state.frightTargetId ? `
                    <div class="row" style="margin-top:0.45rem;">
                      <input id="fc-event-name" placeholder="Name this traumatic event..." style="flex:1;" />
                      <button class="sm danger" id="btn-push-basket">Push +${state.frightResult.basketAdded} to Basket</button>
                    </div>
                  ` : ''}
                </div>
              ` : '<div class="muted">Failures add <code>3d6 + MoF</code> directly into The Basket.</div>'}
            </div>
          </div>
        </div>
      </div>
    `;

    bindEvents(calc, survivors);
  }

  function bindEvents(calc, survivors) {
    const bindNum = (id, key) => root.querySelector(id)?.addEventListener('change', (e) => { state[key] = Number(e.target.value) || 0; render(); });
    const bindVal = (id, key) => root.querySelector(id)?.addEventListener('change', (e) => { state[key] = e.target.value; render(); });

    root.querySelector('#btn-toggle-ref')?.addEventListener('click', () => { state.showReference = !state.showReference; render(); });

    root.querySelector('#g-erudite')?.addEventListener('change', (e) => {
      state.eruditeId = e.target.value;
      const s = survivors.find((x) => x.id === state.eruditeId);
      if (s) {
        state.currentFP = s.attributes.currentFP;
        state.maxFP = s.attributes.FP;
      }
      render();
    });

    bindVal('#g-knowledge', 'knowledge');
    bindVal('#g-verb', 'verb');
    bindNum('#g-prec', 'precisionMod');
    bindNum('#g-skill', 'baseSkill');
    bindNum('#g-trait', 'giftLevel');
    bindNum('#g-exp', 'knowledgeExpertise');
    bindNum('#g-dist', 'distanceSd');
    bindNum('#g-stack', 'workingNumber');
    bindNum('#g-matter', 'matterMult');
    bindNum('#g-comp', 'compositionMult');
    bindNum('#g-force', 'forceMult');
    bindNum('#g-vol', 'volumeM3');
    bindNum('#g-depth', 'depthSd');
    bindNum('#g-curfp', 'currentFP');
    bindNum('#g-maxfp', 'maxFP');
    root.querySelector('#g-spark')?.addEventListener('change', (e) => { state.isFireIgnition = e.target.checked; render(); });

    bindNum('#sm-skill', 'smellSkill');
    bindNum('#sm-dist', 'smellDist');
    bindNum('#sm-hrs', 'smellHours');
    bindNum('#sm-fp', 'smellFp');
    bindNum('#sm-hot', 'smellHotspot');
    root.querySelector('#sm-same')?.addEventListener('change', (e) => { state.smellSame = e.target.checked; render(); });
    root.querySelector('#sm-search')?.addEventListener('change', (e) => { state.smellSearching = e.target.checked; render(); });

    bindNum('#tt-skill', 'ttSkill');
    bindNum('#qc-a', 'qcSkillA');
    bindNum('#qc-b', 'qcSkillB');
    bindNum('#react-mod', 'reactMod');
    bindNum('#aid-mos', 'aidingMos');
    bindNum('#fc-will', 'frightWill');
    bindNum('#fc-mod', 'frightMod');

    root.querySelector('#fc-surv')?.addEventListener('change', (e) => {
      state.frightTargetId = e.target.value;
      const s = survivors.find((x) => x.id === state.frightTargetId);
      if (s) state.frightWill = s.attributes.Will;
      render();
    });

    root.querySelectorAll('[data-anchor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.anchor);
        const presets = [
          { isFireIgnition: true, knowledge: 'Fire', volumeM3: 0.1, forceMult: 1 },
          { isFireIgnition: false, knowledge: 'Stone', matterMult: 3, compositionMult: 1, volumeM3: 0.02, forceMult: 16 },
          { isFireIgnition: false, knowledge: 'Fire', matterMult: 0.1, compositionMult: 10, volumeM3: 1, forceMult: 1 },
          { isFireIgnition: false, knowledge: 'Wind', matterMult: 0.1, compositionMult: 10, volumeM3: 2, forceMult: 1 },
          { isFireIgnition: false, knowledge: 'Wind', matterMult: 0.1, compositionMult: 1, volumeM3: 5, forceMult: 4 },
          { isFireIgnition: false, knowledge: 'Water', matterMult: 1, compositionMult: 1, volumeM3: 0.12, forceMult: 16 },
          { isFireIgnition: false, knowledge: 'Stone', matterMult: 1, compositionMult: 1, volumeM3: 3, forceMult: 1 },
          { isFireIgnition: false, knowledge: 'Stone', matterMult: 3, compositionMult: 1, volumeM3: 3, forceMult: 1 },
          { isFireIgnition: false, knowledge: 'Stone', matterMult: 3, compositionMult: 1, volumeM3: 0.1, forceMult: 64 },
        ];
        Object.assign(state, presets[idx] || {});
        render();
      });
    });

    root.querySelector('#btn-roll-gift')?.addEventListener('click', () => {
      const r = roll3d6();
      const ev = evaluate3d6(calc.effectiveSkill, r.total);
      const spent = ev.outcome === 'crit_failure' || ev.success ? calc.fpCost : calc.failFpCost;
      state.currentFP -= spent;
      if (state.eruditeId) {
        const s = survivors.find((x) => x.id === state.eruditeId);
        if (s) {
          s.attributes.currentFP = state.currentFP;
          host.upsertSurvivor(s);
        }
      }
      state.giftRollResult = `[${r.dice.join('+')}] = ${r.total} → ${ev.label} (−${spent} FP)`;
      host.toast(`The Gift (${state.knowledge}): ${r.total} → ${ev.label} (−${spent} FP)`, ev.success ? 'ok' : 'danger');
      render();
    });

    root.querySelector('#btn-tt-roll')?.addEventListener('click', () => {
      const r = roll3d6();
      const ev = evaluate3d6(state.ttSkill, r.total);
      state.ttResult = `[${r.dice.join('+')}] = <strong>${r.total}</strong> → <span class="badge ${ev.success ? 'ok' : 'danger'}">${ev.label}</span>`;
      host.toast(`3d6 vs ${state.ttSkill}: [${r.dice.join('+')}] = ${r.total} (${ev.label})`, ev.success ? 'ok' : 'danger');
      render();
    });

    root.querySelector('#btn-qc-roll')?.addEventListener('click', () => {
      const rA = roll3d6();
      const rB = roll3d6();
      const res = evaluateQuickContest(state.qcSkillA, rA.total, state.qcSkillB, rB.total);
      const winTxt = res.winner === 'tie' ? 'Tie' : `Actor ${res.winner} wins (MoV ${res.marginOfVictory})`;
      state.qcResult = `A: ${rA.total} (${res.a.margin >= 0 ? '+' : ''}${res.a.margin}) vs B: ${rB.total} (${res.b.margin >= 0 ? '+' : ''}${res.b.margin}) → <span class="badge ok">${winTxt}</span>`;
      render();
    });

    root.querySelector('#btn-react-roll')?.addEventListener('click', () => {
      const r = roll3d6();
      const ev = evaluateInvertedReaction(r.total, state.reactMod);
      state.reactResult = `[${r.dice.join('+')}] adj <strong>${ev.adjusted}</strong> → <span class="badge">${ev.band}</span> <span class="muted">${ev.desc}</span>`;
      render();
    });

    root.querySelector('#btn-fright-roll')?.addEventListener('click', () => {
      state.frightResult = evaluateFrightCheck(state.frightWill, state.frightMod);
      render();
    });

    root.querySelector('#btn-push-basket')?.addEventListener('click', () => {
      const surv = survivors.find((x) => x.id === state.frightTargetId);
      if (!surv || !state.frightResult || state.frightResult.success) return;
      const title = root.querySelector('#fc-event-name')?.value.trim() || `Fright Check (${new Date().toLocaleDateString()})`;
      surv.basket.points = (surv.basket.points || 0) + state.frightResult.basketAdded;
      surv.basket.namedEvents.unshift({ title, points: state.frightResult.basketAdded, discharged: false });
      host.upsertSurvivor(surv);
      host.toast(`Pushed +${state.frightResult.basketAdded} into ${esc(surv.identity.name)}'s Basket.`, 'danger');
      state.frightResult = { ...state.frightResult, summary: `Pushed +${state.frightResult.basketAdded} ("${title}") into ${surv.identity.name}'s Basket!`, success: true };
      render();
    });
  }

  render();
  return () => {};
}
