// Tool 2 (Pre-Release v0.17 — Wave 1 The Gift & Tale Teller's Desk Overhaul):
// Complete Four-Bodies Esoteric Workbench (The Gift v3.1 + Effects + Cross the Mark + Dreams/Onirism +
// Orbit Rituals Blood Payment + Corruption/Rot) · TT 3d6 Desk + Live Roll Feed · TRPG 1.0.0 Quick Screen

import {
  rollDie,
  roll3d6,
  evaluate3d6,
  evaluateQuickContest,
  evaluateInvertedReaction,
  asymmetricAidingBonus,
  evaluateFrightCheck,
} from '../core/dice.js';
import {
  calculateGiftWorking,
  calculateSmellingExchange,
  calculateObscurement,
  calculateFooting,
  calculateCrossTheMark,
  calculateDreaming,
  calculateOrbitRitual,
} from '../core/gift.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function mountGiftTTDesk(root, host) {
  const giftData = host.data.giftRules || {};
  const initSurv = host.loadSurvivors()[0] || null;

  const state = {
    view: 'gift', // 'gift' | 'esoteric' | 'desk' | 'screen'
    anchorTier: 'all', // 'all' | 'low' | 'mid' | 'high'
    // Tab 1: The Gift
    eruditeId: initSurv?.id || '',
    knowledge: 'Water',
    verb: 'bring',
    baseSkill: 12,
    giftLevel: 1,
    knowledgeExpertise: 0,
    precisionMod: 0,
    distanceSd: 5,
    workingNumber: 1,
    hotspotMod: 0,
    hideSmell: false,
    distractionMod: 0,
    matterMult: 1,
    compositionMult: 1,
    volumeM3: 0.25,
    forceMult: 16,
    depthSd: 3,
    currentFP: initSurv?.attributes?.currentFP ?? 10,
    maxFP: initSurv?.attributes?.FP ?? 10,
    eruditeHT: initSurv?.attributes?.HT ?? 10,
    eruditeWill: initSurv?.attributes?.Will ?? 11,
    isFireIgnition: false,
    giftRollResult: '',
    tellRollResult: '',
    hemorrhageResult: '',
    // Smelling the Exchange
    smellSkill: 12,
    smellSame: true,
    smellDist: 10,
    smellHours: 0,
    smellHotspot: 0,
    smellSearching: false,
    smellPurger: false,
    smellPurgerCal: false,
    smellFp: 2,
    smellResult: '',
    // Effects Other Than Damage + Cross the Mark
    obsVol: 12,
    obsSpace: 60,
    obsMatter: 0.1,
    obsComp: 1,
    footVol: 1.8,
    footArea: 9,
    footMatter: 1,
    wallId: 'loose_dirt',
    wallThick: 1,
    markSkill: 14,
    markDays: 1,
    markHotspot: 0,
    markResult: '',
    // Tab 2: Dreams, The Dead & Corruption
    dreamSkill: 11,
    dreamOnirism: 2,
    dreamMissedHrs: 0,
    dreamBonus: 0,
    dreamLocMod: -2,
    dreamJournal: false,
    dreamFolkMod: 0,
    dreamResult: '',
    orbitSkill: 11,
    orbitObjMod: 1,
    orbitA1: 0,
    orbitA2: 0,
    orbitHerbs: false,
    orbitYears: 0,
    orbitSoulSkillCp: 4,
    orbitSoulAttrCp: 0,
    orbitFavor: 'detailed',
    orbitKillMult: 1,
    orbitKillHt: 10,
    orbitKillDmg: 10,
    orbitGuardHrs: 4,
    orbitGuardRisk: 1,
    orbitNegSkill: 12,
    orbitNegMov: 0,
    orbitLying: false,
    orbitResult: '',
    corrWill: 11,
    corrLevel: 1,
    corrResult: '',
    rotDay: 1,
    rotTarget: 10,
    rotResult: '',
    // Tab 3: TT 3d6 Desk
    ttSkill: 12,
    ttLabel: 'General Check',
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
    frightActiveFlags: [],
    frightResult: null,
  };

  function logRoll(actor, check, total, outcome) {
    host.pushRollLog({ actor, check, total, outcome });
  }

  // =========================================================================
  // TAB 1: THE GIFT (BODY OF THE GODS) + EFFECTS + CROSS THE MARK
  // =========================================================================
  function renderGiftView(stage) {
    const survivors = host.loadSurvivors();
    const calc = calculateGiftWorking(state);
    const smell = calculateSmellingExchange({
      skill: state.smellSkill,
      sameElement: state.smellSame,
      distanceSd: state.smellDist,
      hoursAgo: state.smellHours,
      hotspotLevel: state.smellHotspot,
      searching: state.smellSearching,
      thePurger: state.smellPurger,
      purgerCalibrated: state.smellPurgerCal,
      fpSpent: state.smellFp,
    });
    const obs = calculateObscurement({
      volumeM3: state.obsVol,
      spaceM3: state.obsSpace,
      matterMult: state.obsMatter,
      compositionMult: state.obsComp,
    });
    const foot = calculateFooting({
      volumeM3: state.footVol,
      areaM2: state.footArea,
      matterMult: state.footMatter,
    });
    const wall = (giftData.broughtWalls || []).find((w) => w.id === state.wallId) || (giftData.broughtWalls || [])[0];
    const wallDr = wall ? Number((wall.dr * state.wallThick).toFixed(1)) : 0;
    const wallHp = wall ? Number((wall.hp * state.wallThick).toFixed(1)) : 0;
    const mark = calculateCrossTheMark({
      skill: state.markSkill,
      daysInside: state.markDays,
      hotspotLevel: state.markHotspot,
    });

    const drawPct = Math.min(100, Math.round((calc.rawFp / Math.max(0.1, calc.drawLimit)) * 100));
    const allAnchors = giftData.anchors || [];
    const shownAnchors = state.anchorTier === 'all' ? allAnchors : allAnchors.filter((a) => a.tier === state.anchorTier);

    stage.innerHTML = `
      <div class="stack">
        <div class="grid-asym">
          <!-- LEFT COLUMN: RITUAL EQUATION SLATE -->
          <div class="card card-rakmond stack">
            <div class="card-header">
              <div>
                <h3>The Gift — Ritual Equation Slate</h3>
                <div class="muted">5-Question FP Formula · Precision Ladder · Draw Limit · Exhaustion</div>
              </div>
              <span class="badge ${calc.exceedsDrawLimit ? 'danger' : 'ok'}">Eff ${calc.effectiveSkill} · Limit ${calc.drawLimit} FP</span>
            </div>

            <div class="row space-between" style="flex-wrap:wrap; gap:0.45rem;">
              <label class="row" style="font-size:0.82rem;"><strong>Erudite:</strong>
                <select id="g-erudite">
                  <option value="">— Standalone —</option>
                  ${survivors.map((s) => `<option value="${s.id}" ${state.eruditeId === s.id ? 'selected' : ''}>${esc(s.identity.name)} (FP ${s.attributes.currentFP}/${s.attributes.FP})</option>`).join('')}
                </select>
              </label>
              <span class="muted" style="font-size:0.78rem;">FP ${state.currentFP}/${state.maxFP} · HT ${state.eruditeHT}</span>
            </div>

            <!-- Live Equation Display -->
            <div class="inline-panel" style="text-align:center; border-left:2px solid var(--gold);">
              <div class="eyebrow" style="margin-bottom:0.2rem;">Ritual Exchange Equation</div>
              <div class="mono" style="font-size:0.86rem; color:var(--text-bone);">
                ${state.isFireIgnition
                  ? `Fire Ignition Anchor = <strong style="color:var(--gold-bright);">1.0 FP</strong> (flat)`
                  : `Matter (×${state.matterMult}) × Comp (×${state.compositionMult}) × Vol (${state.volumeM3} m³) × ${state.verb === 'return' ? 'Return (×1)' : `Force (×${state.forceMult})`}${state.depthSd > 3 ? ` × Depth (${state.depthSd}/3)` : ''} = <strong style="color:var(--gold-bright);">${calc.rawFp} Raw FP</strong> → <strong>${calc.fpCost} FP</strong>`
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
                  <option value="return" ${state.verb === 'return' ? 'selected' : ''}>To Return (loose only)</option>
                </select>
              </label>
              <label class="field">Precision
                <select id="g-prec">
                  ${(giftData.precisionLadder || []).map((p) => {
                    const shortLbl = String(p.label || '').split('(')[0].trim();
                    return `<option value="${p.mod}" title="${esc(p.label)}" ${state.precisionMod === p.mod ? 'selected' : ''}>${esc(shortLbl)} (${p.mod >= 0 ? '+' : ''}${p.mod})</option>`;
                  }).join('')}
                </select>
              </label>
            </div>

            <div class="grid-2">
              <label class="field">Matter
                <select id="g-matter">
                  <option value="0.1" ${state.matterMult === 0.1 ? 'selected' : ''}>Gas / Air / Vapor (×0.1 ◆)</option>
                  <option value="1" ${state.matterMult === 1 ? 'selected' : ''}>Water / Loose Dirt / Sand (×1)</option>
                  <option value="2" ${state.matterMult === 2 ? 'selected' : ''}>Compacted Dirt (×2)</option>
                  <option value="3" ${state.matterMult === 3 ? 'selected' : ''}>Stone / Rock / Ore (×3)</option>
                </select>
              </label>
              <label class="field">Composition
                <select id="g-comp">
                  <option value="1" ${state.compositionMult === 1 ? 'selected' : ''}>Common (×1)</option>
                  <option value="10" ${state.compositionMult === 10 ? 'selected' : ''}>Particular: gas/smoke/metal (×10 ◆)</option>
                </select>
              </label>
              <label class="field">Force
                <select id="g-force" ${state.verb === 'return' ? 'disabled' : ''}>
                  <option value="1" ${state.forceMult === 1 ? 'selected' : ''}>Drift (×1 — settles)</option>
                  <option value="4" ${state.forceMult === 4 ? 'selected' : ''}>Push (×4 — shove/bruise)</option>
                  <option value="16" ${state.forceMult === 16 ? 'selected' : ''}>Strike (×16 — 1d/FP)</option>
                  <option value="64" ${state.forceMult === 64 ? 'selected' : ''}>Burst (×64 — shatter/upgrade)</option>
                </select>
              </label>
              <label class="field">Volume (m³)<input id="g-vol" type="number" step="0.01" min="0.01" value="${state.volumeM3}" style="width:100%;" /></label>
            </div>

            <div class="row" style="gap:0.5rem;">
              <label class="field">Base Skill<input id="g-skill" type="number" value="${state.baseSkill}" style="width:66px;" /></label>
              <label class="field">The Gift<input id="g-trait" type="number" value="${state.giftLevel}" style="width:60px;" /></label>
              <label class="field">Dist (sd)<input id="g-dist" type="number" min="0" value="${state.distanceSd}" style="width:64px;" /></label>
              <label class="field">Cur FP<input id="g-curfp" type="number" value="${state.currentFP}" style="width:64px;" /></label>
              <div style="flex:1; min-width:130px;">
                <div class="row space-between" style="font-size:0.74rem; margin-bottom:0.25rem;">
                  <span class="muted">Draw Limit</span>
                  <span class="mono"><strong>${calc.rawFp}</strong> / ${calc.drawLimit} FP</span>
                </div>
                <div class="meter-bar">
                  <div class="meter-fill" style="width:${drawPct}%; background:${calc.exceedsDrawLimit ? 'var(--cinnabar-bright)' : drawPct > 75 ? 'var(--gold)' : 'var(--teal)'};"></div>
                </div>
              </div>
            </div>

            <details class="codex-fold" ${state.isFireIgnition || state.hideSmell || state.workingNumber > 1 || state.hotspotMod !== 0 || state.distractionMod !== 0 || state.depthSd > 3 ? 'open' : ''}>
              <summary>Situational &amp; Character Modifiers <span class="badge">Exp +${state.knowledgeExpertise} · Work #${state.workingNumber} · Depth ${state.depthSd} sd</span></summary>
              <div class="codex-fold-body stack" style="gap:0.55rem;">
                <div class="row" style="gap:0.45rem;">
                  <label class="field">Expertise<input id="g-exp" type="number" min="0" value="${state.knowledgeExpertise}" style="width:58px;" /></label>
                  <label class="field">Work #<input id="g-stack" type="number" min="1" value="${state.workingNumber}" style="width:56px;" /></label>
                  <label class="field">Hotspot<input id="g-hot" type="number" min="-4" max="4" value="${state.hotspotMod}" style="width:58px;" /></label>
                  <label class="field">Distract<input id="g-distmod" type="number" max="0" value="${state.distractionMod}" style="width:58px;" /></label>
                  <label class="field">Depth (sd)<input id="g-depth" type="number" min="1" value="${state.depthSd}" style="width:58px;" /></label>
                  <label class="field">Max FP<input id="g-maxfp" type="number" value="${state.maxFP}" style="width:58px;" /></label>
                  <label class="field">HT<input id="g-ht" type="number" value="${state.eruditeHT}" style="width:54px;" /></label>
                </div>
                <div class="row" style="gap:0.85rem;">
                  <label class="row" style="font-size:0.8rem;"><input type="checkbox" id="g-spark" ${state.isFireIgnition ? 'checked' : ''} /> 1 FP Fire Spark</label>
                  <label class="row" style="font-size:0.8rem;"><input type="checkbox" id="g-hide" ${state.hideSmell ? 'checked' : ''} /> Hide Smell (−1)</label>
                </div>
              </div>
            </details>

            <div class="stat-grid">
              <div class="stat-box"><div class="lbl">Eff Skill</div><div class="val">${calc.effectiveSkill}</div></div>
              <div class="stat-box"><div class="lbl">Draw Limit</div><div class="val">${calc.drawLimit}</div></div>
              <div class="stat-box"><div class="lbl">Raw FP</div><div class="val">${calc.rawFp}</div></div>
              <div class="stat-box"><div class="lbl">FP Cost</div><div class="val" style="color:var(--gold-bright);">${calc.fpCost} <span style="font-size:0.68rem; color:var(--text-muted);">(fail ${calc.failFpCost})</span></div></div>
            </div>

            <div class="stack" style="gap:0.4rem;">
              <div class="alert">
                <strong>Effect:</strong> ${esc(calc.effectSummary)}
                <div class="muted" style="font-size:0.78rem; margin-top:0.2rem;">
                  Modifiers → Range ${calc.rangePenalty} · Stacking ${calc.stackingPenalty} · Hotspot ${calc.hotspot >= 0 ? '+' : ''}${calc.hotspot}${calc.hidePenalty ? ' · Hide −1' : ''}${calc.distraction ? ` · Distraction ${calc.distraction}` : ''}
                </div>
              </div>

              ${calc.exceedsDrawLimit ? `<div class="alert danger"><strong>EXCEEDS DRAW LIMIT!</strong> Raw FP (${calc.rawFp}) exceeds Draw Limit (${calc.drawLimit}) — cannot attempt without raising effective skill or reducing working.</div>` : ''}

              ${calc.tellTriggered ? `
                <div class="alert warn">
                  <div class="row space-between">
                    <span><strong>Physical Tell Triggered:</strong> Exceeds 1/3 FP (persists until 2/3 FP recovered).</span>
                    <button class="sm" id="btn-roll-tell">Roll 1d6 Tell</button>
                  </div>
                  ${state.tellRollResult ? `<div style="margin-top:0.3rem; color:var(--gold-bright);"><strong>${esc(state.tellRollResult)}</strong></div>` : ''}
                </div>
              ` : ''}

              ${calc.brainHemorrhageRisk ? `
                <div class="alert danger">
                  <div class="row space-between">
                    <span><strong>BRAIN HEMORRHAGE!</strong> Dropping to ${calc.fpAfterSuccess} FP costs <strong>${calc.negativeDeficit} HP</strong> &amp; requires <code>HT − ${calc.negativeDeficit}</code> (target ${state.eruditeHT - calc.negativeDeficit}).</span>
                    <button class="sm danger" id="btn-roll-hemo">Roll HT − ${calc.negativeDeficit}</button>
                  </div>
                  ${state.hemorrhageResult ? `<div style="margin-top:0.3rem;">${state.hemorrhageResult}</div>` : ''}
                </div>
              ` : ''}
            </div>

            <div class="row space-between">
              <button class="primary" id="btn-roll-gift">Roll 3d6 Working (Target ${calc.effectiveSkill})</button>
              <span class="mono muted">${state.giftRollResult || 'Ready to draw from the Body of the Gods.'}</span>
            </div>
          </div>

          <!-- RIGHT COLUMN: 21 CANONICAL ANCHORS + SMELLING + EFFECTS + CROSS THE MARK -->
          <div class="stack">
            <!-- ALL 21 CANONICAL ANCHORS -->
            <div class="card card-hakkak stack" style="gap:0.55rem;">
              <div class="card-header">
                <div>
                  <h3>Canonical Derived Anchors</h3>
                  <div class="muted">Select any of the 21 TRPG 1.0.0 presets to load its exact exchange equation.</div>
                </div>
                <span class="badge">21 Presets</span>
              </div>
              <label class="field">Load Anchor Preset
                <select id="g-anchor-sel">
                  <option value="">— Choose a canonical working —</option>
                  ${[
                    ['low', 'Low Tier · Eff ≤ 7'],
                    ['mid', 'Mid Tier · Eff 10'],
                    ['high', 'High Tier · Eff 13–16'],
                  ].map(([tier, lbl]) => {
                    const items = allAnchors.map((a, idx) => ({ ...a, idx })).filter((a) => a.tier === tier);
                    if (!items.length) return '';
                    return `<optgroup label="${lbl}">${items.map((a) => `<option value="${a.idx}" ${state.selectedAnchorIdx === a.idx ? 'selected' : ''}>${esc(a.name)} — ${a.fp} FP (Eff ${a.minEff})</option>`).join('')}</optgroup>`;
                  }).join('')}
                </select>
              </label>
              ${typeof state.selectedAnchorIdx === 'number' && allAnchors[state.selectedAnchorIdx] ? `
                <div class="muted" style="font-size:0.8rem; font-style:italic;">${esc(allAnchors[state.selectedAnchorIdx].note)}</div>
              ` : ''}
            </div>

            <!-- SMELLING THE EXCHANGE (Progressive Disclosure Fold) -->
            <details class="codex-fold" ${state.smellResult ? 'open' : ''}>
              <summary>Smelling the Exchange <span class="badge ok">Target: ${smell.target}</span></summary>
              <div class="codex-fold-body stack" style="gap:0.55rem;">
                <div class="muted" style="font-size:0.78rem;">Success: detects recent use · MoS &gt;2: elements · MoS &gt;4: techniques</div>
                <div class="row" style="gap:0.38rem;">
                  <label class="field">Skill<input id="sm-skill" type="number" value="${state.smellSkill}" style="width:54px;" /></label>
                  <label class="field">Dist (sd)<input id="sm-dist" type="number" value="${state.smellDist}" style="width:54px;" /></label>
                  <label class="field">Hrs Ago<input id="sm-hrs" type="number" value="${state.smellHours}" style="width:52px;" /></label>
                  <label class="field">FP Used<input id="sm-fp" type="number" value="${state.smellFp}" style="width:52px;" /></label>
                  <label class="field">Hotspot<input id="sm-hot" type="number" min="0" max="4" value="${state.smellHotspot}" style="width:52px;" /></label>
                </div>
                <div class="row" style="gap:0.65rem; flex-wrap:wrap;">
                  <label class="row" style="font-size:0.78rem;"><input type="checkbox" id="sm-same" ${state.smellSame ? 'checked' : ''} /> Same Element</label>
                  <label class="row" style="font-size:0.78rem;"><input type="checkbox" id="sm-search" ${state.smellSearching ? 'checked' : ''} /> Active Search (+2)</label>
                  <label class="row" style="font-size:0.78rem;"><input type="checkbox" id="sm-purger" ${state.smellPurger ? 'checked' : ''} /> The Purger (+2)</label>
                  <label class="row" style="font-size:0.78rem;"><input type="checkbox" id="sm-pcal" ${state.smellPurgerCal ? 'checked' : ''} /> Calibrated</label>
                </div>
                <div class="row space-between">
                  <button class="sm primary" id="btn-roll-smell">Roll 3d6 Smell (Target ${smell.target})</button>
                  <span class="mono" style="font-size:0.8rem;">${state.smellResult || '<span class="muted">Ready.</span>'}</span>
                </div>
              </div>
            </details>

            <!-- CROSS THE MARK (Progressive Disclosure Fold) -->
            <details class="codex-fold" ${state.markResult ? 'open' : ''}>
              <summary>To Cross the Mark (Enter Body of the Gods) <span class="badge warn">Enter ${mark.enterTarget}</span></summary>
              <div class="codex-fold-body stack" style="gap:0.5rem;">
                <div class="muted" style="font-size:0.78rem;">1 sd inside = 10 sd waking travel · 5 FP · 1d bells · +1 companion per 2 MoS</div>
                <div class="row" style="gap:0.45rem;">
                  <label class="field">Knowledge<input id="mk-skill" type="number" value="${state.markSkill}" style="width:62px;" /></label>
                  <label class="field">Days Inside<input id="mk-days" type="number" min="0" value="${state.markDays}" style="width:62px;" /></label>
                  <label class="field">Hotspot Lvl<input id="mk-hot" type="number" min="0" max="4" value="${state.markHotspot}" style="width:62px;" /></label>
                  <button class="sm primary" id="btn-mark-enter" style="margin-top:0.9rem;">Roll Enter (${mark.enterTarget})</button>
                  <button class="sm accent" id="btn-mark-leave" style="margin-top:0.9rem;">Roll Leave (${mark.leaveTarget})</button>
                </div>
                <div class="muted" style="font-size:0.78rem;">Daily Hotspot hazard: <strong>${mark.dailyHotspotPenalty}</strong> · ${state.markResult || 'Leave mod: +4 (−1/day inside, min −4).'}</div>
              </div>
            </details>
          </div>
        </div>

        <!-- EFFECTS OTHER THAN DAMAGE (Progressive Disclosure Fold) -->
        <details class="codex-fold">
          <summary>Effects Other Than Damage — Obscurement, Footing &amp; Brought Walls</summary>
          <div class="codex-fold-body grid-3">
            <div class="inline-panel stack" style="gap:0.45rem;">
              <div class="row space-between">
                <strong>Obscurement &amp; Choking</strong>
                <span class="badge ${obs.penalty <= -2 ? 'danger' : 'warn'}">Sight ${obs.penalty} (${obs.fpCost} FP)</span>
              </div>
              <div class="row">
                <label class="field">Vol (m³)<input id="obs-vol" type="number" step="1" min="0.5" value="${state.obsVol}" style="width:62px;" /></label>
                <label class="field">Space (m³)<input id="obs-space" type="number" step="5" min="1" value="${state.obsSpace}" style="width:68px;" /></label>
                <label class="field">Comp
                  <select id="obs-comp">
                    <option value="1" ${state.obsComp === 1 ? 'selected' : ''}>Vapor (×1)</option>
                    <option value="10" ${state.obsComp === 10 ? 'selected' : ''}>Smoke (×10)</option>
                  </select>
                </label>
              </div>
              <div class="muted" style="font-size:0.8rem;">Ratio <strong>${obs.ratioLabel}</strong>: ${esc(obs.read)}</div>
              <div class="muted" style="font-size:0.76rem;">${esc(obs.chokingNote)}</div>
            </div>

            <div class="inline-panel stack" style="gap:0.45rem;">
              <div class="row space-between">
                <strong>Footing (Mud / Water)</strong>
                <span class="badge warn">${foot.depth} sd (${foot.fpCost} FP)</span>
              </div>
              <div class="row">
                <label class="field">Vol (m³)<input id="ft-vol" type="number" step="0.2" min="0.1" value="${state.footVol}" style="width:62px;" /></label>
                <label class="field">Area (m²)<input id="ft-area" type="number" step="1" min="1" value="${state.footArea}" style="width:62px;" /></label>
              </div>
              <div style="font-size:0.82rem;"><strong>${esc(foot.band)}</strong></div>
              <div class="muted" style="font-size:0.78rem;">${esc(foot.effect)}</div>
            </div>

            <div class="inline-panel stack" style="gap:0.45rem;">
              <div class="row space-between">
                <strong>Brought Walls &amp; Cover</strong>
                <span class="badge ok">DR ${wallDr} · HP ${wallHp}</span>
              </div>
              <div class="row">
                <label class="field" style="flex:1;">Matter
                  <select id="wl-id">
                    ${(giftData.broughtWalls || []).map((w) => `<option value="${w.id}" ${state.wallId === w.id ? 'selected' : ''}>${esc(w.label)}</option>`).join('')}
                  </select>
                </label>
                <label class="field">Thick (sd)<input id="wl-thick" type="number" step="0.5" min="0.5" value="${state.wallThick}" style="width:58px;" /></label>
              </div>
              <div class="muted" style="font-size:0.78rem;">${esc(wall?.note || '')} · Reverts in <strong>${esc(wall?.residence || '1d bells')}</strong>.</div>
            </div>
          </div>
        </details>
      </div>
    `;

    // Bind Tab 1 Events
    const bindNum = (id, key) => stage.querySelector(id)?.addEventListener('change', (e) => { state[key] = Number(e.target.value) || 0; renderGiftView(stage); });
    const bindVal = (id, key) => stage.querySelector(id)?.addEventListener('change', (e) => { state[key] = e.target.value; renderGiftView(stage); });

    stage.querySelector('#g-erudite')?.addEventListener('change', (e) => {
      state.eruditeId = e.target.value;
      const s = survivors.find((x) => x.id === state.eruditeId);
      if (s) {
        state.currentFP = s.attributes.currentFP;
        state.maxFP = s.attributes.FP;
        state.eruditeHT = s.attributes.HT;
        state.eruditeWill = s.attributes.Will;
      }
      renderGiftView(stage);
    });

    bindVal('#g-knowledge', 'knowledge');
    bindVal('#g-verb', 'verb');
    bindNum('#g-prec', 'precisionMod');
    bindNum('#g-skill', 'baseSkill');
    bindNum('#g-trait', 'giftLevel');
    bindNum('#g-exp', 'knowledgeExpertise');
    bindNum('#g-dist', 'distanceSd');
    bindNum('#g-stack', 'workingNumber');
    bindNum('#g-hot', 'hotspotMod');
    bindNum('#g-distmod', 'distractionMod');
    bindNum('#g-matter', 'matterMult');
    bindNum('#g-comp', 'compositionMult');
    bindNum('#g-force', 'forceMult');
    bindNum('#g-vol', 'volumeM3');
    bindNum('#g-depth', 'depthSd');
    bindNum('#g-curfp', 'currentFP');
    bindNum('#g-maxfp', 'maxFP');
    bindNum('#g-ht', 'eruditeHT');
    stage.querySelector('#g-spark')?.addEventListener('change', (e) => { state.isFireIgnition = e.target.checked; renderGiftView(stage); });
    stage.querySelector('#g-hide')?.addEventListener('change', (e) => { state.hideSmell = e.target.checked; renderGiftView(stage); });

    stage.querySelector('#g-anchor-sel')?.addEventListener('change', (e) => {
      if (e.target.value === '') return;
      const idx = Number(e.target.value);
      const anc = allAnchors[idx];
      if (!anc) return;
      state.selectedAnchorIdx = idx;
      if (anc.preset) Object.assign(state, anc.preset);
      state.depthSd = 3;
      host.toast(`Loaded Anchor: <strong>${esc(anc.name)}</strong> (${anc.fp} FP)`, 'ok');
      renderGiftView(stage);
    });

    stage.querySelector('#btn-roll-gift')?.addEventListener('click', () => {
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
      logRoll(survivors.find((x) => x.id === state.eruditeId)?.identity?.name || 'Erudite', `The Gift (${state.knowledge}, Eff ${calc.effectiveSkill})`, r.total, `${ev.label} (−${spent} FP)`);
      host.toast(`The Gift (${state.knowledge}): ${r.total} → ${ev.label} (−${spent} FP)`, ev.success ? 'ok' : 'danger');
      renderGiftView(stage);
    });

    stage.querySelector('#btn-roll-tell')?.addEventListener('click', () => {
      const d = rollDie(6);
      const tells = giftData.physicalTells || [];
      state.tellRollResult = tells[d - 1] || `Roll ${d}`;
      renderGiftView(stage);
    });

    stage.querySelector('#btn-roll-hemo')?.addEventListener('click', () => {
      const target = state.eruditeHT - calc.negativeDeficit;
      const r = roll3d6();
      const ev = evaluate3d6(target, r.total);
      if (ev.outcome === 'crit_failure') {
        const r2 = roll3d6();
        const ev2 = evaluate3d6(state.eruditeHT - Math.abs(ev.margin), r2.total);
        state.hemorrhageResult = `<strong>CRIT FAIL (${r.total})!</strong> Survival HT−${Math.abs(ev.margin)} roll: ${r2.total} → <strong>${ev2.success ? 'SURVIVES with Brain Hemorrhage (−3 DX/IQ for 1d days)' : 'FATAL — Blood pours from the brain!'}</strong>`;
      } else if (ev.success) {
        state.hemorrhageResult = `Rolled ${r.total} vs ${target} → <strong>Resists Brain Hemorrhage!</strong> (Still takes ${calc.negativeDeficit} HP loss.)`;
      } else {
        const days = rollDie(6);
        state.hemorrhageResult = `Rolled ${r.total} vs ${target} → <strong>BRAIN HEMORRHAGE!</strong> Unconscious 1d hrs, then <strong>−3 DX &amp; IQ for ${days} days</strong>.`;
      }
      logRoll('Erudite', `Brain Hemorrhage (HT−${calc.negativeDeficit})`, r.total, ev.label);
      renderGiftView(stage);
    });

    bindNum('#sm-skill', 'smellSkill');
    bindNum('#sm-dist', 'smellDist');
    bindNum('#sm-hrs', 'smellHours');
    bindNum('#sm-fp', 'smellFp');
    bindNum('#sm-hot', 'smellHotspot');
    stage.querySelector('#sm-same')?.addEventListener('change', (e) => { state.smellSame = e.target.checked; renderGiftView(stage); });
    stage.querySelector('#sm-search')?.addEventListener('change', (e) => { state.smellSearching = e.target.checked; renderGiftView(stage); });
    stage.querySelector('#sm-purger')?.addEventListener('change', (e) => { state.smellPurger = e.target.checked; renderGiftView(stage); });
    stage.querySelector('#sm-pcal')?.addEventListener('change', (e) => { state.smellPurgerCal = e.target.checked; renderGiftView(stage); });

    stage.querySelector('#btn-roll-smell')?.addEventListener('click', () => {
      const r = roll3d6();
      const ev = evaluate3d6(smell.target, r.total);
      let tier = 'Nothing sensed.';
      if (ev.success) {
        if (ev.margin > 4) tier = 'Identifies recent exchange + elements + main techniques!';
        else if (ev.margin > 2) tier = 'Identifies recent exchange + elements used.';
        else tier = 'Detects recent connection to Body of the Gods.';
      }
      state.smellResult = `[${r.dice.join('+')}] = <strong>${r.total}</strong> (${ev.label}) — ${tier}`;
      logRoll('Erudite', `Smelling Exchange (${smell.target})`, r.total, `${ev.label}: ${tier}`);
      renderGiftView(stage);
    });

    bindNum('#mk-skill', 'markSkill');
    bindNum('#mk-days', 'markDays');
    bindNum('#mk-hot', 'markHotspot');
    stage.querySelector('#btn-mark-enter')?.addEventListener('click', () => {
      const r = roll3d6();
      const ev = evaluate3d6(mark.enterTarget, r.total);
      const extra = ev.success ? Math.floor(ev.margin / 2) : 0;
      const bells = rollDie(6);
      state.markResult = `Enter [${r.dice.join('+')}] = ${r.total} → ${ev.label}${ev.success ? ` (${bells} bells, +${extra} companions, 5 FP)` : ''}`;
      logRoll('Erudite', `Cross the Mark Enter (${mark.enterTarget})`, r.total, ev.label);
      renderGiftView(stage);
    });
    stage.querySelector('#btn-mark-leave')?.addEventListener('click', () => {
      const r = roll3d6();
      const ev = evaluate3d6(mark.leaveTarget, r.total);
      state.markResult = `Leave [${r.dice.join('+')}] = ${r.total} → ${ev.label}`;
      logRoll('Erudite', `Cross the Mark Leave (${mark.leaveTarget})`, r.total, ev.label);
      renderGiftView(stage);
    });

    bindNum('#obs-vol', 'obsVol');
    bindNum('#obs-space', 'obsSpace');
    bindNum('#obs-comp', 'obsComp');
    bindNum('#ft-vol', 'footVol');
    bindNum('#ft-area', 'footArea');
    bindVal('#wl-id', 'wallId');
    bindNum('#wl-thick', 'wallThick');
  }

  // =========================================================================
  // TAB 2: BODY OF DREAMS (ONIRISM), BODY OF THE DEAD (ORBIT) & CORRUPTION/ROT
  // =========================================================================
  function renderEsotericView(stage) {
    const dm = calculateDreaming({
      skill: state.dreamSkill,
      onirism: state.dreamOnirism,
      missedSleepHrs: state.dreamMissedHrs,
      ritualBonus: state.dreamBonus,
      landingLocMod: state.dreamLocMod,
      hasJournal: state.dreamJournal,
      landingFolkMod: state.dreamFolkMod,
    });
    const orb = calculateOrbitRitual({
      skill: state.orbitSkill,
      objectMod: state.orbitObjMod,
      assist1Mod: state.orbitA1,
      assist2Mod: state.orbitA2,
      herbs: state.orbitHerbs,
      yearsSinceDeath: state.orbitYears,
      soulSkillCp: state.orbitSoulSkillCp,
      soulAttrDeltaCp: state.orbitSoulAttrCp,
      favorType: state.orbitFavor,
      killTargetMult: state.orbitKillMult,
      killTargetHt: state.orbitKillHt,
      killDesiredDmg: state.orbitKillDmg,
      guardHours: state.orbitGuardHrs,
      guardRiskMult: state.orbitGuardRisk,
      negotiatorMov: state.orbitNegMov,
      lying: state.orbitLying,
    });
    const corrTarget = state.corrWill + 1 - state.corrLevel;
    const rotEff = state.rotDay >= 10 ? state.rotTarget - 5 : state.rotTarget;

    stage.innerHTML = `
      <div class="stack">
        <div class="grid-2" style="align-items:start;">
          <!-- BODY OF DREAMS (ONIRISM 1-4) -->
          <div class="card card-drorn stack">
            <div class="card-header">
              <div>
                <h3>The Body of Dreams (Onirism 1–4)</h3>
                <div class="muted">Cooldown: ${esc(dm.cooldownRange)} · Once per night</div>
              </div>
              <span class="badge warn">Entry ${dm.entryTarget} · Landing ${dm.landingTarget}</span>
            </div>

            <div class="row" style="gap:0.4rem;">
              <label class="field">Dreaming<input id="dm-skill" type="number" value="${state.dreamSkill}" style="width:64px;" /></label>
              <label class="field">Onirism
                <select id="dm-oni">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${state.dreamOnirism === n ? 'selected' : ''}>Lvl ${n}</option>`).join('')}</select>
              </label>
              <label class="field">Missed Sleep (h)<input id="dm-sleep" type="number" min="0" value="${state.dreamMissedHrs}" style="width:62px;" /></label>
              <label class="field">Ritual/Herb +<input id="dm-bonus" type="number" value="${state.dreamBonus}" style="width:62px;" /></label>
            </div>

            <div class="grid-2">
              <label class="field">2nd Roll — Location Familiarity
                <select id="dm-loc">
                  ${(giftData.dreamLandingLocations || []).map((l) => `<option value="${l.mod}" ${state.dreamLocMod === l.mod ? 'selected' : ''}>${esc(l.label)} (${l.mod >= 0 ? '+' : ''}${l.mod})</option>`).join('')}
                </select>
              </label>
              <label class="field">2nd Roll — Target Folk
                <select id="dm-folk">
                  ${(giftData.dreamLandingFolk || []).map((f) => `<option value="${f.mod}" ${state.dreamFolkMod === f.mod ? 'selected' : ''}>${esc(f.label)}</option>`).join('')}
                </select>
              </label>
            </div>

            <label class="row" style="font-size:0.8rem;"><input type="checkbox" id="dm-journal" ${state.dreamJournal ? 'checked' : ''} /> Read Dream Journal before sleep (+1 Landing)</label>

            <div class="row" style="gap:0.4rem;">
              <button class="sm primary" id="btn-dm-entry">Roll Entry (${dm.entryTarget})</button>
              <button class="sm accent" id="btn-dm-land">Roll Landing (${dm.landingTarget})</button>
              <button class="sm" id="btn-dm-cd">Roll Cooldown</button>
            </div>

            ${state.dreamResult ? `<div class="alert">${state.dreamResult}</div>` : ''}

            <div class="inline-panel stack" style="gap:0.3rem; font-size:0.8rem;">
              <div class="eyebrow">Onirism Tiers (TRPG 1.0.0)</div>
              ${(giftData.onirismTiers || []).map((t) => `
                <div style="${t.level === state.dreamOnirism ? 'color:var(--gold-bright); font-weight:600;' : 'color:var(--text-soft);'}">
                  <strong>Lvl ${t.level}${t.reqMos ? ` (MoS ≥${t.reqMos})` : ''}:</strong> ${esc(t.summary)}
                </div>
              `).join('')}
            </div>
          </div>

          <!-- BODY OF THE DEAD (WARLOCKS & ORBIT RITUALS) -->
          <div class="card card-itrax stack">
            <div class="card-header">
              <div>
                <h3>The Body of the Dead (Orbit Rituals)</h3>
                <div class="muted">Voluntary Blood Payment (HP) · Soul Slaver Negotiation (Law 14)</div>
              </div>
              <span class="badge danger">Ritual ${orb.ritualTarget} · ${orb.finalHp} HP Blood</span>
            </div>

            <div class="row" style="gap:0.38rem;">
              <label class="field">Orbit Rituals<input id="ob-skill" type="number" value="${state.orbitSkill}" style="width:60px;" /></label>
              <label class="field" style="flex:1;">Deceased Object
                <select id="ob-obj">
                  ${(giftData.orbitObjects || []).map((o) => `<option value="${o.mod}" ${state.orbitObjMod === o.mod ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
                </select>
              </label>
              <label class="field">Yrs Dead<input id="ob-yrs" type="number" min="0" step="100" value="${state.orbitYears}" style="width:66px;" /></label>
            </div>

            <div class="row" style="gap:0.4rem;">
              <label class="field">Asst 1 Mod
                <select id="ob-a1">${[2, 1, 0, -1, -2].map((v) => `<option value="${v}" ${state.orbitA1 === v ? 'selected' : ''}>${v >= 0 ? '+' : ''}${v}</option>`).join('')}</select>
              </label>
              <label class="field">Asst 2 Mod
                <select id="ob-a2">${[2, 1, 0, -1, -2].map((v) => `<option value="${v}" ${state.orbitA2 === v ? 'selected' : ''}>${v >= 0 ? '+' : ''}${v}</option>`).join('')}</select>
              </label>
              <label class="row" style="font-size:0.78rem; margin-top:0.9rem;"><input type="checkbox" id="ob-herbs" ${state.orbitHerbs ? 'checked' : ''} /> Herbs / Decorum (+1)</label>
            </div>

            <!-- Blood Payment Breakdown -->
            <div class="inline-panel stack" style="gap:0.45rem;">
              <div class="eyebrow">Blood Payment Calculator (Voluntary Cutting / HP)</div>
              <div class="row" style="gap:0.38rem;">
                <label class="field">Soul Skill CP<input id="ob-scp" type="number" min="0" value="${state.orbitSoulSkillCp}" style="width:64px;" /></label>
                <label class="field">Soul Attr ±CP<input id="ob-acp" type="number" value="${state.orbitSoulAttrCp}" style="width:66px;" /></label>
                <label class="field" style="flex:1;">Favor Requested
                  <select id="ob-fav">
                    <option value="simple" ${state.orbitFavor === 'simple' ? 'selected' : ''}>Simple Answer (+1 HP)</option>
                    <option value="detailed" ${state.orbitFavor === 'detailed' ? 'selected' : ''}>Detailed Answer (+3 HP)</option>
                    <option value="conversation" ${state.orbitFavor === 'conversation' ? 'selected' : ''}>Long Conversation ≤2 bells (+5 HP)</option>
                    <option value="guard" ${state.orbitFavor === 'guard' ? 'selected' : ''}>Guarding (1 HP/hr × risk)</option>
                    <option value="kill" ${state.orbitFavor === 'kill' ? 'selected' : ''}>Killing Target (Dmg + HT×Rank)</option>
                  </select>
                </label>
              </div>

              ${state.orbitFavor === 'guard' ? `
                <div class="row" style="gap:0.4rem;">
                  <label class="field">Hours<input id="ob-ghrs" type="number" min="1" value="${state.orbitGuardHrs}" style="width:62px;" /></label>
                  <label class="field" style="flex:1;">Risk Multiplier
                    <select id="ob-grisk">
                      <option value="0.2" ${state.orbitGuardRisk === 0.2 ? 'selected' : ''}>Safe (×0.2)</option>
                      <option value="1" ${state.orbitGuardRisk === 1 ? 'selected' : ''}>Moderate (×1)</option>
                      <option value="2" ${state.orbitGuardRisk === 2 ? 'selected' : ''}>High (×2)</option>
                      <option value="5" ${state.orbitGuardRisk === 5 ? 'selected' : ''}>Siege / Duel (×5)</option>
                    </select>
                  </label>
                </div>
              ` : ''}

              ${state.orbitFavor === 'kill' ? `
                <div class="row" style="gap:0.4rem;">
                  <label class="field">Target Rank
                    <select id="ob-kmult">
                      <option value="1" ${state.orbitKillMult === 1 ? 'selected' : ''}>Commoner (HT×1)</option>
                      <option value="2" ${state.orbitKillMult === 2 ? 'selected' : ''}>Renowned (HT×2)</option>
                      <option value="3" ${state.orbitKillMult === 3 ? 'selected' : ''}>Lord (HT×3)</option>
                      <option value="5" ${state.orbitKillMult === 5 ? 'selected' : ''}>King (HT×5)</option>
                    </select>
                  </label>
                  <label class="field">Target HT<input id="ob-kht" type="number" value="${state.orbitKillHt}" style="width:58px;" /></label>
                  <label class="field">Desired Dmg<input id="ob-kdmg" type="number" value="${state.orbitKillDmg}" style="width:64px;" /></label>
                </div>
              ` : ''}

              <div class="row" style="gap:0.4rem; align-items:flex-end;">
                <label class="field">Law / Pers−2<input id="ob-neg" type="number" value="${state.orbitNegSkill}" style="width:64px;" /></label>
                <label class="field">Discount MoV<input id="ob-mov" type="number" min="0" value="${state.orbitNegMov}" style="width:62px;" /></label>
                <label class="row" style="font-size:0.78rem;"><input type="checkbox" id="ob-lie" ${state.orbitLying ? 'checked' : ''} /> Lying (+20%)</label>
                <button class="sm" id="btn-ob-neg">Contest Soul Slaver (Law 14)</button>
              </div>

              <div class="row space-between" style="font-size:0.84rem; border-top:1px solid var(--slate-border); padding-top:0.4rem;">
                <span>Soul <strong>${orb.soulHp} HP</strong> + Favor <strong>${orb.favorHp} HP</strong> = ${orb.subtotalHp} HP → <strong style="color:var(--cinnabar-bright); font-size:1.05rem;">${orb.finalHp} HP Blood Price</strong></span>
                <button class="sm danger" id="btn-ob-roll">Roll Orbit (${orb.ritualTarget})</button>
              </div>
            </div>

            ${state.orbitResult ? `<div class="alert">${state.orbitResult}</div>` : ''}

            <div class="muted" style="font-size:0.78rem;">
              <strong>Ashes of the Dead (Manifested Spirit):</strong> First witness Fright Check <strong>−5</strong> · −5 Per in dark · silent · slips cracks · all damage <strong>×0.5</strong> EXCEPT <strong>fire ×1.5</strong> · immune to shock/pain · +10 vs Grapple · banished at −1×HP.
            </div>
          </div>
        </div>

        <!-- CORRUPTION & THE ROT (MOON-MADNESS) -->
        <div class="grid-2" style="align-items:start;">
          <div class="card card-rakmond stack">
            <div class="card-header">
              <div>
                <h3>Corruption (Irreversible · 3 Paths)</h3>
                <div class="muted">Yearly Check: <code>Will + 1 − Corruption Level</code></div>
              </div>
              <span class="badge danger">Target: ${corrTarget}</span>
            </div>
            <div class="row" style="gap:0.45rem;">
              <label class="field">Will<input id="cr-will" type="number" value="${state.corrWill}" style="width:62px;" /></label>
              <label class="field">Corruption Lvl
                <select id="cr-lvl">${[1, 2, 3, 4].map((l) => `<option value="${l}" ${state.corrLevel === l ? 'selected' : ''}>Level ${l}</option>`).join('')}</select>
              </label>
              <button class="sm danger" id="btn-cr-roll" style="margin-top:0.9rem;">Roll Yearly Check (${corrTarget})</button>
            </div>
            ${state.corrResult ? `<div class="alert">${state.corrResult}</div>` : ''}
            <div class="table-wrap">
              <table>
                <thead><tr><th>Lvl</th><th>Of Flesh</th><th>Of Mind</th><th>Of Other Bodies</th></tr></thead>
                <tbody>
                  ${(giftData.corruptionPaths || []).map((c) => `
                    <tr class="${c.level === state.corrLevel ? 'is-highlighted' : ''}">
                      <td class="mono"><strong>L${c.level}</strong><br><span class="muted">${esc(c.cost)}</span></td>
                      ${c.general
                        ? `<td colspan="3">${esc(c.general)}</td>`
                        : `<td>${esc(c.flesh)}</td><td>${esc(c.mind)}</td><td>${esc(c.other)}</td>`}
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card card-hakkak stack">
            <div class="card-header">
              <div>
                <h3>The Rot — 10-Day Moon-Madness</h3>
                <div class="muted">Nightly HT / Will check at sunset · Day 10 at <strong>−5</strong> (MoF ≥8 = fatal)</div>
              </div>
              <span class="badge ${state.rotDay >= 10 ? 'danger' : 'warn'}">Day ${state.rotDay} / 10 · Target ${rotEff}</span>
            </div>
            <div class="row" style="gap:0.45rem;">
              <label class="field">Night (1–10)<input id="rot-day" type="number" min="1" max="10" value="${state.rotDay}" style="width:68px;" /></label>
              <label class="field">HT / Will<input id="rot-tgt" type="number" value="${state.rotTarget}" style="width:68px;" /></label>
              <button class="sm danger" id="btn-rot-roll" style="margin-top:0.9rem;">Roll Sunset Check (${rotEff})</button>
            </div>
            ${state.rotResult ? `<div class="alert">${state.rotResult}</div>` : ''}
            <div class="inline-panel stack" style="gap:0.3rem; font-size:0.82rem;">
              <div><strong>Failure (Nights 1–9):</strong> Delusion [−15], Blindness, Obsession (Dancing), and <strong>−(1d+3) FP</strong>.</div>
              <div><strong>Night 10 (−5):</strong> MoF ≥8 causes fatal skull-crushing pain. Survivors keep permanent Delusion [−5].</div>
              <div><strong>Whispers of the First:</strong> Triggered on <em>Critical Failure</em> Dreaming roll — accepting vision forces Will (fail = Moon-Madness; Crit Fail = never wakes) + <em>Hidden Lore (The Rot)</em>.</div>
            </div>
          </div>
        </div>
      </div>
    `;

    const bindNum = (id, key) => stage.querySelector(id)?.addEventListener('change', (e) => { state[key] = Number(e.target.value) || 0; renderEsotericView(stage); });
    const bindVal = (id, key) => stage.querySelector(id)?.addEventListener('change', (e) => { state[key] = e.target.value; renderEsotericView(stage); });

    bindNum('#dm-skill', 'dreamSkill');
    bindNum('#dm-oni', 'dreamOnirism');
    bindNum('#dm-sleep', 'dreamMissedHrs');
    bindNum('#dm-bonus', 'dreamBonus');
    bindNum('#dm-loc', 'dreamLocMod');
    bindNum('#dm-folk', 'dreamFolkMod');
    stage.querySelector('#dm-journal')?.addEventListener('change', (e) => { state.dreamJournal = e.target.checked; renderEsotericView(stage); });

    stage.querySelector('#btn-dm-entry')?.addEventListener('click', () => {
      const r = roll3d6();
      const ev = evaluate3d6(dm.entryTarget, r.total);
      let extra = '';
      if (ev.outcome === 'crit_failure') extra = ' · <strong>WHISPERS OF THE FIRST TRIGGERED!</strong>';
      else if (ev.success && ev.margin >= 4 && state.dreamOnirism >= 4) extra = ' · Qualifies for Astral Projection (Onirism 4)!';
      else if (ev.success && ev.margin >= 2 && state.dreamOnirism >= 2) extra = ' · Enters Body of Dreams voluntarily!';
      state.dreamResult = `Entry [${r.dice.join('+')}] = <strong>${r.total}</strong> → ${ev.label}${extra}`;
      logRoll('Dreamer', `Dreaming Entry (${dm.entryTarget})`, r.total, ev.label);
      renderEsotericView(stage);
    });
    stage.querySelector('#btn-dm-land')?.addEventListener('click', () => {
      const r = roll3d6();
      const ev = evaluate3d6(dm.landingTarget, r.total);
      state.dreamResult = `Landing [${r.dice.join('+')}] = <strong>${r.total}</strong> → ${ev.label}`;
      logRoll('Dreamer', `Dream Landing (${dm.landingTarget})`, r.total, ev.label);
      renderEsotericView(stage);
    });
    stage.querySelector('#btn-dm-cd')?.addEventListener('click', () => {
      const d = rollDie(6);
      const cd = Math.max(0, d - state.dreamOnirism);
      state.dreamResult = `Cooldown rolled 1d6 (${d}) − Onirism ${state.dreamOnirism} = <strong>${cd} day${cd === 1 ? '' : 's'}</strong> before next Dreaming attempt.`;
      renderEsotericView(stage);
    });

    bindNum('#ob-skill', 'orbitSkill');
    bindNum('#ob-obj', 'orbitObjMod');
    bindNum('#ob-yrs', 'orbitYears');
    bindNum('#ob-a1', 'orbitA1');
    bindNum('#ob-a2', 'orbitA2');
    bindNum('#ob-scp', 'orbitSoulSkillCp');
    bindNum('#ob-acp', 'orbitSoulAttrCp');
    bindVal('#ob-fav', 'orbitFavor');
    bindNum('#ob-ghrs', 'orbitGuardHrs');
    bindNum('#ob-grisk', 'orbitGuardRisk');
    bindNum('#ob-kmult', 'orbitKillMult');
    bindNum('#ob-kht', 'orbitKillHt');
    bindNum('#ob-kdmg', 'orbitKillDmg');
    bindNum('#ob-neg', 'orbitNegSkill');
    bindNum('#ob-mov', 'orbitNegMov');
    stage.querySelector('#ob-herbs')?.addEventListener('change', (e) => { state.orbitHerbs = e.target.checked; renderEsotericView(stage); });
    stage.querySelector('#ob-lie')?.addEventListener('change', (e) => { state.orbitLying = e.target.checked; renderEsotericView(stage); });

    stage.querySelector('#btn-ob-neg')?.addEventListener('click', () => {
      const rA = roll3d6();
      const rB = roll3d6();
      const qc = evaluateQuickContest(state.orbitNegSkill, rA.total, 14, rB.total);
      if (qc.winner === 'A') {
        state.orbitNegMov = qc.marginOfVictory;
        state.orbitResult = `Negotiation WON! (${rA.total} vs Soul Slaver ${rB.total}) → <strong>MoV ${qc.marginOfVictory} (${Math.min(50, qc.marginOfVictory * 5)}% blood discount applied)</strong>.`;
      } else {
        state.orbitNegMov = 0;
        state.orbitResult = `Soul Slaver holds firm (${rA.total} vs Law 14 roll ${rB.total}) → 0% discount.`;
      }
      logRoll('Warlock', `Soul Slaver Contest (${state.orbitNegSkill} vs 14)`, rA.total, qc.winner === 'A' ? `Won MoV ${qc.marginOfVictory}` : 'Lost');
      renderEsotericView(stage);
    });

    stage.querySelector('#btn-ob-roll')?.addEventListener('click', () => {
      const r = roll3d6();
      const ev = evaluate3d6(orb.ritualTarget, r.total);
      const hrs = Math.max(0, rollDie(6) - (ev.success ? ev.margin : 0));
      state.orbitResult = `Orbit Ritual [${r.dice.join('+')}] = <strong>${r.total}</strong> → ${ev.label}${ev.success ? ` · Duration: ${hrs > 0 ? hrs + ' hrs' : rollDie(6) + ' min'} · Blood Price: <strong>${orb.finalHp} HP</strong>` : ''}`;
      logRoll('Warlock', `Orbit Ritual (${orb.ritualTarget})`, r.total, ev.label);
      renderEsotericView(stage);
    });

    bindNum('#cr-will', 'corrWill');
    bindNum('#cr-lvl', 'corrLevel');
    stage.querySelector('#btn-cr-roll')?.addEventListener('click', () => {
      const r = roll3d6();
      const ev = evaluate3d6(corrTarget, r.total);
      state.corrResult = `[${r.dice.join('+')}] = <strong>${r.total}</strong> vs ${corrTarget} → ${ev.success ? 'Corruption stays dormant this year.' : `<strong>FAIL!</strong> Corruption advances to Level ${Math.min(5, state.corrLevel + 1)}!`}`;
      logRoll('Survivor', `Corruption Check (${corrTarget})`, r.total, ev.label);
      renderEsotericView(stage);
    });

    bindNum('#rot-day', 'rotDay');
    bindNum('#rot-tgt', 'rotTarget');
    stage.querySelector('#btn-rot-roll')?.addEventListener('click', () => {
      const r = roll3d6();
      const ev = evaluate3d6(rotEff, r.total);
      let detail = ev.success ? 'Endures the night.' : `Loses ${rollDie(6) + 3} FP + Delusion/Blindness/Dancing!`;
      if (!ev.success && state.rotDay >= 10 && Math.abs(ev.margin) >= 8) {
        detail = '<strong>FATAL (MoF ≥8 on Night 10):</strong> Skull-crushing pain kills the victim!';
      }
      state.rotResult = `Night ${state.rotDay} [${r.dice.join('+')}] = <strong>${r.total}</strong> vs ${rotEff} → ${detail}`;
      logRoll('Victim', `Moon-Madness Night ${state.rotDay} (${rotEff})`, r.total, ev.label);
      renderEsotericView(stage);
    });
  }

  // =========================================================================
  // TAB 3: TALE TELLER 3d6 DESK + FRIGHT CHECK CHECKLIST + LIVE ROLL FEED
  // =========================================================================
  function renderDeskView(stage) {
    const survivors = host.loadSurvivors();
    const aidBonus = asymmetricAidingBonus(state.aidingMos);
    const flagModSum = (giftData.frightModifiers || [])
      .filter((f) => state.frightActiveFlags.includes(f.id))
      .reduce((acc, f) => acc + f.mod, 0);
    const totalFrightMod = state.frightMod + flagModSum;
    const rollFeed = (host.getRollLog() || []).slice(0, 15);

    stage.innerHTML = `
      <div class="stack">
        <div class="grid-2" style="align-items:start;">
          <!-- 3d6 RESOLUTION, CONTESTS, INVERTED REACTION & AIDING -->
          <div class="card card-itrax stack">
            <div class="card-header">
              <h3>Tale Teller 3d6 Resolution Desk</h3>
              <span class="badge">TRPG 1.0.0</span>
            </div>

            <div class="row space-between" style="padding-bottom:0.65rem; border-bottom:1px solid var(--slate-border);">
              <div class="row" style="gap:0.4rem;">
                <label class="field">Check Label<input id="tt-lbl" value="${esc(state.ttLabel)}" style="width:130px;" /></label>
                <label class="field">Eff Skill<input id="tt-skill" type="number" value="${state.ttSkill}" style="width:62px;" /></label>
                <button class="primary" id="btn-tt-roll" style="margin-top:0.9rem;">Roll 3d6</button>
              </div>
              <div>${state.ttResult || '<span class="muted">Crits: 3–4 (5 at 15+, 6 at 16+)</span>'}</div>
            </div>

            <div class="row space-between" style="padding-bottom:0.65rem; border-bottom:1px solid var(--slate-border);">
              <div class="row" style="gap:0.4rem;">
                <label class="field">Actor A<input id="qc-a" type="number" value="${state.qcSkillA}" style="width:62px;" /></label>
                <label class="field">Actor B<input id="qc-b" type="number" value="${state.qcSkillB}" style="width:62px;" /></label>
                <button id="btn-qc-roll" style="margin-top:0.9rem;">Quick Contest</button>
              </div>
              <div>${state.qcResult || '<span class="muted">Compare Margins of Success</span>'}</div>
            </div>

            <div class="row space-between" style="padding-bottom:0.65rem; border-bottom:1px solid var(--slate-border);">
              <div class="row" style="gap:0.4rem;">
                <label class="field">Reaction Mod<input id="react-mod" type="number" value="${state.reactMod}" style="width:64px;" /></label>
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

          <!-- FRIGHT CHECK (RULE OF 14) -> THE BASKET -->
          <div class="card card-drorn stack">
            <div class="card-header">
              <h3>Fright Check (Rule of 14) → The Basket</h3>
              <span class="badge">Eff Will Capped at 13</span>
            </div>
            <div class="row" style="gap:0.4rem;">
              <label class="field" style="flex:1;">Survivor
                <select id="fc-surv">
                  <option value="">— Standalone Roll —</option>
                  ${survivors.map((s) => `<option value="${s.id}" ${state.frightTargetId === s.id ? 'selected' : ''}>${esc(s.identity.name)} (Will ${s.attributes.Will}, Basket ${s.basket.points}/${s.attributes.Will * 5})</option>`).join('')}
                </select>
              </label>
              <label class="field">Will<input id="fc-will" type="number" value="${state.frightWill}" style="width:58px;" /></label>
              <label class="field">Extra Mod<input id="fc-mod" type="number" value="${state.frightMod}" style="width:64px;" /></label>
              <button class="danger" id="btn-fright-roll" style="margin-top:0.9rem;">Roll (Mod ${totalFrightMod >= 0 ? '+' : ''}${totalFrightMod})</button>
            </div>

            <!-- Situation Modifier Chips (TRPG 1.0.0 L14679) -->
            <div class="row" style="gap:0.3rem;">
              ${(giftData.frightModifiers || []).map((fm) => {
                const on = state.frightActiveFlags.includes(fm.id);
                return `<button class="sm ${on ? 'accent' : ''}" data-fmod="${fm.id}">${esc(fm.label)} (${fm.mod >= 0 ? '+' : ''}${fm.mod})</button>`;
              }).join('')}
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
            ` : '<div class="muted">Failures add <code>3d6 + MoF</code> directly into The Basket (threshold <code>Will × 5</code>).</div>'}
          </div>
        </div>

        <!-- LIVE SESSION ROLL FEED -->
        <div class="card card-rakmond stack">
          <div class="card-header">
            <div>
              <h3>Live Session Roll Feed</h3>
              <div class="muted">Automatically records Gift, Dreaming, Orbit, Contest, Reaction &amp; Fright rolls across Folio V.</div>
            </div>
            <div class="row" style="gap:0.35rem;">
              <button class="sm accent" id="btn-copy-feed">Copy Markdown</button>
              <button class="sm" id="btn-clear-feed">Clear Log</button>
            </div>
          </div>
          ${rollFeed.length ? `
            <div class="table-wrap">
              <table>
                <thead><tr><th>Time</th><th>Actor</th><th>Check</th><th>3d6</th><th>Outcome</th></tr></thead>
                <tbody>
                  ${rollFeed.map((e) => `
                    <tr>
                      <td class="mono muted">${esc(e.time || '')}</td>
                      <td><strong>${esc(e.actor || 'TT')}</strong></td>
                      <td>${esc(e.check || '')}</td>
                      <td class="mono"><strong>${esc(e.total)}</strong></td>
                      <td>${esc(e.outcome || '')}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : '<div class="muted">No rolls logged yet — roll any check in Folio V to populate the session feed.</div>'}
        </div>
      </div>
    `;

    const bindNum = (id, key) => stage.querySelector(id)?.addEventListener('change', (e) => { state[key] = Number(e.target.value) || 0; renderDeskView(stage); });
    stage.querySelector('#tt-lbl')?.addEventListener('input', (e) => { state.ttLabel = e.target.value; });
    bindNum('#tt-skill', 'ttSkill');
    bindNum('#qc-a', 'qcSkillA');
    bindNum('#qc-b', 'qcSkillB');
    bindNum('#react-mod', 'reactMod');
    bindNum('#aid-mos', 'aidingMos');
    bindNum('#fc-will', 'frightWill');
    bindNum('#fc-mod', 'frightMod');

    stage.querySelector('#fc-surv')?.addEventListener('change', (e) => {
      state.frightTargetId = e.target.value;
      const s = survivors.find((x) => x.id === state.frightTargetId);
      if (s) state.frightWill = s.attributes.Will;
      renderDeskView(stage);
    });

    stage.querySelectorAll('[data-fmod]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.fmod;
        if (state.frightActiveFlags.includes(id)) state.frightActiveFlags = state.frightActiveFlags.filter((x) => x !== id);
        else state.frightActiveFlags.push(id);
        renderDeskView(stage);
      });
    });

    stage.querySelector('#btn-tt-roll')?.addEventListener('click', () => {
      const r = roll3d6();
      const ev = evaluate3d6(state.ttSkill, r.total);
      state.ttResult = `[${r.dice.join('+')}] = <strong>${r.total}</strong> → <span class="badge ${ev.success ? 'ok' : 'danger'}">${ev.label}</span>`;
      logRoll('TT', `${state.ttLabel || 'Check'} (${state.ttSkill})`, r.total, ev.label);
      host.toast(`3d6 vs ${state.ttSkill}: [${r.dice.join('+')}] = ${r.total} (${ev.label})`, ev.success ? 'ok' : 'danger');
      renderDeskView(stage);
    });

    stage.querySelector('#btn-qc-roll')?.addEventListener('click', () => {
      const rA = roll3d6();
      const rB = roll3d6();
      const res = evaluateQuickContest(state.qcSkillA, rA.total, state.qcSkillB, rB.total);
      const winTxt = res.winner === 'tie' ? 'Tie' : `Actor ${res.winner} wins (MoV ${res.marginOfVictory})`;
      state.qcResult = `A: ${rA.total} (${res.a.margin >= 0 ? '+' : ''}${res.a.margin}) vs B: ${rB.total} (${res.b.margin >= 0 ? '+' : ''}${res.b.margin}) → <span class="badge ok">${winTxt}</span>`;
      logRoll('Contest', `A(${state.qcSkillA}) vs B(${state.qcSkillB})`, `${rA.total}/${rB.total}`, winTxt);
      renderDeskView(stage);
    });

    stage.querySelector('#btn-react-roll')?.addEventListener('click', () => {
      const r = roll3d6();
      const ev = evaluateInvertedReaction(r.total, state.reactMod);
      state.reactResult = `[${r.dice.join('+')}] adj <strong>${ev.adjusted}</strong> → <span class="badge">${ev.band}</span> <span class="muted">${ev.desc}</span>`;
      logRoll('NPC', `Inverted Reaction (mod ${state.reactMod >= 0 ? '+' : ''}${state.reactMod})`, ev.adjusted, ev.band);
      renderDeskView(stage);
    });

    stage.querySelector('#btn-fright-roll')?.addEventListener('click', () => {
      state.frightResult = evaluateFrightCheck(state.frightWill, totalFrightMod);
      const targetName = survivors.find((x) => x.id === state.frightTargetId)?.identity?.name || 'Survivor';
      logRoll(targetName, `Fright Check (Eff Will ${state.frightResult.cappedWill})`, state.frightResult.total, state.frightResult.success ? 'Passed' : `Failed (+${state.frightResult.basketAdded} Basket)`);
      renderDeskView(stage);
    });

    stage.querySelector('#btn-push-basket')?.addEventListener('click', () => {
      const surv = survivors.find((x) => x.id === state.frightTargetId);
      if (!surv || !state.frightResult || state.frightResult.success) return;
      const title = stage.querySelector('#fc-event-name')?.value.trim() || `Fright Check (${new Date().toLocaleDateString()})`;
      surv.basket.points = (surv.basket.points || 0) + state.frightResult.basketAdded;
      surv.basket.namedEvents.unshift({ title, points: state.frightResult.basketAdded, discharged: false });
      host.upsertSurvivor(surv);
      host.toast(`Pushed +${state.frightResult.basketAdded} into ${esc(surv.identity.name)}'s Basket.`, 'danger');
      state.frightResult = { ...state.frightResult, summary: `Pushed +${state.frightResult.basketAdded} ("${title}") into ${surv.identity.name}'s Basket!`, success: true };
      renderDeskView(stage);
    });

    stage.querySelector('#btn-copy-feed')?.addEventListener('click', () => {
      const md = rollFeed.map((e) => `- [${e.time}] **${e.actor}** — ${e.check}: \`${e.total}\` → ${e.outcome}`).join('\n');
      navigator.clipboard?.writeText(md || '(Empty log)').catch(() => {});
      host.toast('Copied session roll feed as Markdown.', 'ok');
    });

    stage.querySelector('#btn-clear-feed')?.addEventListener('click', () => {
      host.saveState(host.keys.rollLog, []);
      renderDeskView(stage);
    });
  }

  // =========================================================================
  // TAB 4: TALE TELLER'S QUICK REFERENCE SCREEN (TRPG 1.0.0)
  // =========================================================================
  function renderScreenView(stage) {
    stage.innerHTML = `
      <div class="stack">
        <div class="grid-3">
          <div class="card card-hakkak stack" style="gap:0.4rem; font-size:0.84rem;">
            <div class="eyebrow">Sky Rating (0–4)</div>
            <div><strong>4 Clear:</strong> 0 mod</div>
            <div><strong>3 Veiled:</strong> −1 vis / ranged</div>
            <div><strong>2 Harsh:</strong> −2 vis/ranged, Wet (−5 cold), ½ off-road</div>
            <div><strong>1 Foul:</strong> −4 vis, ½ hearing, −3 Nav, no Hiking, −5 fire</div>
            <div><strong>0 Tempest:</strong> ≤¼ speed, cold in tents, Fright Check</div>
          </div>
          <div class="card card-rakmond stack" style="gap:0.4rem; font-size:0.84rem;">
            <div class="eyebrow">Coinage, Units &amp; Living (TL3)</div>
            <div><code>1 gp = 5 sp = 25 bp</code> · <code>1 sp = 5 bp</code></div>
            <div>Start Wealth: <strong>25 sp (125 bp)</strong> · Annual: <strong>850 bp</strong></div>
            <div>Units: <code>1 sd = 1 yd</code> · <code>1 Beer = 1 km</code> · <code>10 Beers = 1 Vino</code> · <code>10 Vinos = 1 Whiskey</code></div>
            <div>Time: <code>4 bells (campanadas) = 1 hour</code></div>
            <div>Session XP: <strong>1–5 CP</strong> per played session (§15804).</div>
          </div>
          <div class="card card-runsdar stack" style="gap:0.4rem; font-size:0.84rem;">
            <div class="eyebrow">First Aid, Bleeding &amp; Healing</div>
            <div><strong>First Aid:</strong> 10d sec + bandage stops external bleed (Crit +1 HP).</div>
            <div><strong>Internal Bleed:</strong> FA−4 pauses 1d hrs; requires Surgery (2d×10 min).</div>
            <div><strong>Natural Heal:</strong> Daily HT (−4 trail to +4 bed/fire): +1 HP.</div>
            <div><strong>Inverted Reaction:</strong> 3–4 Exc · 5–7 Good · 8–12 Neut · 13–15 Poor · 16–18 V.Bad.</div>
            <div><strong>Hidden Lore Sanity Toll:</strong> Every 10 CP grants −5 Mental Disadvantage themed to that Body.</div>
          </div>
        </div>

        <div class="grid-2" style="align-items:start;">
          <div class="card stack">
            <h3>The Draw Limit Ladder (Gift Chapter v3.1)</h3>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Effective Skill</th><th>Max Raw FP</th><th>Benchmark Example</th></tr></thead>
                <tbody>
                  ${(giftData.drawLimitRungs || []).map((r) => `
                    <tr>
                      <td class="mono"><strong>${esc(r.label)}</strong></td>
                      <td class="mono" style="color:var(--gold-bright);"><strong>${r.limit} FP</strong></td>
                      <td class="muted">${esc(r.example || '')}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="stack">
            <div class="card card-itrax stack">
              <h3>Absolute Limits of The Gift</h3>
              <ul style="margin:0; padding-left:1.2rem; display:flex; flex-direction:column; gap:0.32rem; font-size:0.86rem;">
                ${(giftData.absoluteLimits || []).map((lim) => `<li>${esc(lim)}</li>`).join('')}
              </ul>
            </div>

            <div class="card card-drorn stack">
              <h3>Physical Tell Table (1d6 — &gt;1/3 FP Spent)</h3>
              <div class="grid-2" style="gap:0.35rem; font-size:0.84rem;">
                ${(giftData.physicalTells || []).map((t) => `<div class="inline-panel" style="padding:0.4rem 0.6rem;">${esc(t)}</div>`).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // PERSISTENT SHELL
  // =========================================================================
  function renderView() {
    root.querySelectorAll('[data-gt-view]').forEach((b) => {
      b.classList.toggle('active', b.dataset.gtView === state.view);
    });
    const stage = root.querySelector('#gt-stage');
    if (!stage) return;
    if (state.view === 'esoteric') renderEsotericView(stage);
    else if (state.view === 'desk') renderDeskView(stage);
    else if (state.view === 'screen') renderScreenView(stage);
    else renderGiftView(stage);
  }

  function renderShell() {
    root.innerHTML = `
      <div class="stack">
        <div class="folio-header">
          <div>
            <div class="eyebrow">Folio V · Gift Chapter v3.1 &amp; TRPG 1.0.0</div>
            <h2>The Gift, Four Bodies &amp; Tale Teller’s Desk</h2>
          </div>
          <span class="badge warn">21 Anchors · Onirism · Orbit Rituals · 3d6 Desk</span>
        </div>

        <div class="tabs">
          <button class="tab ${state.view === 'gift' ? 'active' : ''}" data-gt-view="gift">I. The Gift (Body of Gods)</button>
          <button class="tab ${state.view === 'esoteric' ? 'active' : ''}" data-gt-view="esoteric">II. Dreams, Dead &amp; Corruption</button>
          <button class="tab ${state.view === 'desk' ? 'active' : ''}" data-gt-view="desk">III. TT 3d6 Desk &amp; Roll Feed</button>
          <button class="tab ${state.view === 'screen' ? 'active' : ''}" data-gt-view="screen">IV. TT Quick Screen</button>
        </div>

        <div id="gt-stage"></div>
      </div>
    `;

    root.querySelectorAll('[data-gt-view]').forEach((b) => {
      b.addEventListener('click', () => {
        state.view = b.dataset.gtView;
        renderView();
      });
    });

    renderView();
  }

  renderShell();
  return () => {};
}
