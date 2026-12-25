// Tool 1 (v0.12): Survivor Ledger, Guided Lifepath Creator, Vitality Thresholds, Encumbrance, Live Basket, .xlsx Bridge & Dead Folk

import { roll3d6, evaluate3d6 } from '../core/dice.js';
import {
  calcPer,
  calcBasicLift,
  calcBasicSpeed,
  calcEncumbrance,
  calcBasketThreshold,
  coinsToBp,
  bpToCoins,
  createBlankSurvivor,
  survivorToDeadFolkEntry,
} from '../core/survivor.js';
import { renderGuidedCreator } from './survivor-creator.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function mountSurvivorLedger(root, host) {
  let subTab = 'ledger';
  let activeId = host.loadSurvivors()[0]?.id || null;
  let lastRollBanner = '';
  let showAddSkill = false;
  let showFallenForm = false;
  let dischargeIdx = -1;

  let pendingCreatorSeed = null;
  const navTarget = typeof host.consumeNav === 'function' ? host.consumeNav() : null;
  if (navTarget?.createFromName) {
    pendingCreatorSeed = { name: navTarget.createFromName, origin: navTarget.origin || '' };
    subTab = 'creator';
    host.toast(`Pre-filled Guided Creator with <strong>${esc(navTarget.createFromName)}</strong>.`, 'ok');
  }

  function render() {
    const survivors = host.loadSurvivors();
    if (!survivors.find((s) => s.id === activeId)) {
      activeId = survivors[0]?.id || null;
    }
    const active = survivors.find((s) => s.id === activeId) || null;
    const deadFolk = host.loadDeadFolk();
    const recentRolls = (host.loadState(host.keys.rollLog, []) || []).slice(0, 5);

    root.innerHTML = `
      <div class="stack">
        <div class="folio-header">
          <div>
            <div class="eyebrow">Folio IV · TRPG 1.0.0 Roster</div>
            <h2>Survivors &amp; Hall of the Dead Folk</h2>
          </div>
          <div class="row" style="gap:0.45rem;">
            <button class="sm" id="btn-new-survivor">+ Quick Blank</button>
            <label class="btn sm" style="cursor:pointer;">
              Import .xlsx / .json
              <input type="file" id="file-import" accept=".xlsx,.json" style="display:none;" />
            </label>
          </div>
        </div>

        <div class="tabs">
          <button class="tab ${subTab === 'ledger' ? 'active' : ''}" data-subtab="ledger">Living Survivors (${survivors.length})</button>
          <button class="tab ${subTab === 'creator' ? 'active' : ''}" data-subtab="creator">Guided Creator (Lifepath)</button>
          <button class="tab ${subTab === 'deadfolk' ? 'active' : ''}" data-subtab="deadfolk">Dead Folk (${deadFolk.length})</button>
        </div>

        ${lastRollBanner && subTab === 'ledger' ? `<div class="alert ok">${lastRollBanner}</div>` : ''}

        ${subTab === 'creator'
          ? `<div id="creator-mount-slot"></div>`
          : subTab === 'deadfolk'
            ? renderDeadFolk(deadFolk)
            : renderLedger(survivors, active, recentRolls)}
      </div>
    `;

    bindEvents(survivors, active);
  }

  function renderDeadFolk(list) {
    return `
      <div class="card card-drorn stack">
        <div class="card-header">
          <div>
            <h3>Hall of the Dead Folk</h3>
            <div class="muted">Fallen Survivors exported from the Ledger. Commit exported JSON entries to <code>data/dead_folk.json</code> on GitHub to enshrine them permanently.</div>
          </div>
          <span class="badge">${list.length} Enshrined</span>
        </div>
        <div class="grid-2">
          ${list.map((d) => `
            <div class="inline-panel stack" style="gap:0.4rem; border-left:2px solid var(--dusk);">
              <div class="row space-between">
                <h3 style="margin:0;">† ${esc(d.name)}</h3>
                <span class="badge">${esc(d.era || '3400s ATG')}</span>
              </div>
              <div class="muted">${esc(d.race || 'Mule')} · ${esc(d.origin || 'Unknown')} · Lived ${esc(d.survivedYears || '?')} years</div>
              <p style="font-style:italic; margin:0.2rem 0; color:var(--text-bone);">“${esc(d.epitaph)}”</p>
              <div style="font-size:0.84rem; color:var(--text-soft);"><strong style="color:var(--cinnabar-bright);">Fate:</strong> ${esc(d.causeOfDeath)}</div>
              ${d.namedEvents?.length ? `<div class="muted" style="font-size:0.78rem;"><strong>Carried in The Basket:</strong> ${d.namedEvents.map(esc).join(' · ')}</div>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderLedger(survivors, active, recentRolls) {
    if (!active) {
      return `<div class="card"><p class="muted">No Survivors inscribed yet. Create one or drop an <code>.xlsx</code> sheet above.</p></div>`;
    }
    const a = active.attributes;
    const bl = calcBasicLift(a.ST);
    const speed = calcBasicSpeed(a.DX, a.HT);
    const enc = calcEncumbrance(a.ST, active.gearWeightKg || 0);
    const basketMax = calcBasketThreshold(a.Will);
    const basketPct = Math.min(100, Math.round(((active.basket.points || 0) / Math.max(1, basketMax)) * 100));
    const totalBp = coinsToBp(active.currency.gp, active.currency.sp, active.currency.bp);
    const hpPct = Math.max(0, Math.min(100, Math.round((a.currentHP / Math.max(1, a.HP)) * 100)));
    const fpPct = Math.max(0, Math.min(100, Math.round((a.currentFP / Math.max(1, a.FP)) * 100)));

    // Hildarar TRPG 1.0.0 Injury Thresholds
    const thirdHp = Math.floor(a.HP / 3);
    const stHealthy = a.currentHP > thirdHp;
    const stReeling = a.currentHP <= thirdHp && a.currentHP > 0;
    const stCollapse = a.currentHP <= 0 && a.currentHP > -a.HP;
    const stDeath = a.currentHP <= -a.HP;

    const encTiers = [
      { lvl: 0, name: 'None', max: bl, dodge: 0 },
      { lvl: 1, name: 'Light', max: Number((bl * 2).toFixed(1)), dodge: -1 },
      { lvl: 2, name: 'Med', max: Number((bl * 3).toFixed(1)), dodge: -2 },
      { lvl: 3, name: 'Heavy', max: Number((bl * 6).toFixed(1)), dodge: -3 },
      { lvl: 4, name: 'X-Heavy', max: Number((bl * 10).toFixed(1)), dodge: -4 },
    ];

    return `
      <div class="grid-sidebar">
        <div class="stack" style="gap:1.15rem;">
          <div class="stack" style="gap:0.25rem;">
            <div class="row space-between" style="padding-bottom:0.4rem; border-bottom:1px solid var(--brass-line);">
              <span class="eyebrow">Roster</span>
              <span class="badge">Local</span>
            </div>
            ${survivors.map((s) => `
              <div class="roster-row ${s.id === active.id ? 'is-active' : ''}" data-select-surv="${s.id}">
                <div>
                  <strong style="color:${s.id === active.id ? '#f5ead2' : '#d8d1c3'}; font-weight:500;">${esc(s.identity.name)}</strong>
                  <div class="muted" style="font-size:0.74rem;">${esc(s.identity.race)} · ${esc(s.identity.origin || 'The Road')}</div>
                </div>
                <span class="badge ${s.attributes.currentHP <= 0 ? 'danger' : ''}">${s.attributes.currentHP}/${s.attributes.HP}</span>
              </div>
            `).join('')}
          </div>

          <div class="dropzone" id="surv-dropzone" title="Supports PLANTILLA_V2, Dec 2026 PLANTILLA .xlsx, and .hildarar.json">
            Drop <code>.xlsx</code> or <code>.json</code> sheet
          </div>

          ${recentRolls.length ? `
            <div class="stack" style="gap:0.45rem; padding-top:0.65rem; border-top:1px solid var(--brass-line-soft);">
              <div class="eyebrow">Recent Fate Rolls</div>
              ${recentRolls.map((r) => `
                <div style="font-size:0.77rem; padding-bottom:0.4rem; border-bottom:1px solid var(--brass-line-soft);">
                  <div><strong>${esc(r.actor || r.label || 'Fate Roll')}</strong>${r.check ? ` · ${esc(r.check)}` : ''}</div>
                  <div class="mono muted">${r.total !== undefined ? `3d6 = <strong style="color:var(--text-bone);">${r.total}</strong> → ${esc(r.outcome || '')}` : esc(r.detail || r.outcome || '')}</div>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>

        <div class="stack">
          <div class="card card-itrax stack" style="border-top:0 !important; padding-top:0.15rem !important;">
            <div class="card-header">
              <div>
                <h2 style="margin:0; font-size:2rem;">${esc(active.identity.name)}</h2>
                <div class="muted">${esc(active.identity.race)} · Age ${esc(active.identity.age)} · ${esc(active.identity.origin || 'Unknown')} ${active.identity.warden ? `· Warden: ${esc(active.identity.warden)}` : ''}</div>
              </div>
              <div class="row" style="gap:0.4rem;">
                <button class="sm primary" id="btn-export-json">Export .json</button>
                <button class="sm link-action" id="btn-export-md">Export .md</button>
                <button class="sm link-action danger" id="btn-toggle-fallen">Mark Fallen</button>
                <button class="sm link-action" id="btn-delete-surv">Delete</button>
              </div>
            </div>

            ${showFallenForm ? `
              <div class="inline-panel stack" style="border-left:2px solid var(--cinnabar);">
                <strong>Enshrine ${esc(active.identity.name)} in Hall of the Dead Folk</strong>
                <div class="row">
                  <input id="inp-fallen-cause" placeholder="Cause of death (e.g. Fell in Hugh Moldhur)..." style="flex:1;" />
                  <input id="inp-fallen-era" value="3422 ATG" style="width:110px;" />
                  <button class="sm danger" id="btn-confirm-fallen">Enshrine &amp; Export</button>
                  <button class="sm" id="btn-cancel-fallen">Cancel</button>
                </div>
              </div>
            ` : ''}

            <div class="grid-3">
              <label class="field">Name<input id="inp-name" value="${esc(active.identity.name)}" /></label>
              <label class="field">Origin / City<input id="inp-origin" value="${esc(active.identity.origin)}" /></label>
              <label class="field">Race<select id="inp-race">
                ${['Mule', 'Statue', 'Pristine', 'Ondor'].map((r) => `<option ${active.identity.race === r ? 'selected' : ''}>${r}</option>`).join('')}
              </select></label>
            </div>

            <div class="stat-grid">
              ${['ST', 'DX', 'IQ', 'HT', 'Will', 'Per'].map((k) => `
                <div class="stat-box">
                  <div class="lbl" style="cursor:pointer;" data-roll-attr="${k}" title="Click to roll 3d6 vs ${k}">${k} ⚄</div>
                  <input type="number" data-attr="${k}" value="${a[k]}" style="width:58px; text-align:center; font-weight:700; min-height:28px; margin-top:0.2rem;" />
                </div>
              `).join('')}
              <div class="stat-box"><div class="lbl">Basic Lift</div><div class="val">${bl} kg</div></div>
              <div class="stat-box"><div class="lbl">Speed</div><div class="val">${speed}</div></div>
              <div class="stat-box"><div class="lbl">Dodge</div><div class="val">${Math.floor(speed) + 3 + enc.dodgeMod}</div></div>
            </div>

            <div class="grid-2">
              <div class="inline-panel stack" style="gap:0.55rem;">
                <div class="row space-between">
                  <span class="eyebrow">Vitality &amp; Wound Thresholds</span>
                  <span class="badge ${a.currentHP <= 0 ? 'danger' : a.currentHP <= thirdHp ? 'warn' : 'ok'}">HP ${a.currentHP}/${a.HP} · FP ${a.currentFP}/${a.FP}</span>
                </div>
                <div class="row space-between">
                  <div class="row" style="gap:0.35rem;">
                    <span class="mono" style="font-size:0.78rem; width:24px;">HP</span>
                    <button class="sm" data-delta-hp="-1">−1</button>
                    <button class="sm" data-delta-hp="1">+1</button>
                  </div>
                  <div style="flex:1;" class="meter-bar">
                    <div class="meter-fill" style="width:${hpPct}%; background:${stDeath || stCollapse ? 'var(--cinnabar-bright)' : stReeling ? 'var(--gold)' : 'var(--moss)'};"></div>
                  </div>
                </div>
                <div class="row space-between">
                  <div class="row" style="gap:0.35rem;">
                    <span class="mono" style="font-size:0.78rem; width:24px;">FP</span>
                    <button class="sm" data-delta-fp="-1">−1</button>
                    <button class="sm" data-delta-fp="1">+1</button>
                  </div>
                  <div style="flex:1;" class="meter-bar">
                    <div class="meter-fill" style="width:${fpPct}%; background:${a.currentFP <= 0 ? 'var(--cinnabar)' : 'var(--slate)'};"></div>
                  </div>
                </div>
                <div class="wound-track">
                  <div class="wound-stage ${stHealthy ? 'active-ok' : ''}">Healthy</div>
                  <div class="wound-stage ${stReeling ? 'active-warn' : ''}">≤${thirdHp} ½Mv</div>
                  <div class="wound-stage ${stCollapse ? 'active-danger' : ''}">≤0 Uncon</div>
                  <div class="wound-stage ${stDeath ? 'active-danger' : ''}">≤-${a.HP} Death</div>
                </div>
              </div>

              <div class="inline-panel stack" style="gap:0.55rem;">
                <div class="row space-between">
                  <span class="eyebrow">Purse &amp; Encumbrance</span>
                  <span class="badge warn">${totalBp} bp</span>
                </div>
                <div class="row">
                  <label style="font-size:0.76rem;">gp <input type="number" data-coin="gp" value="${active.currency.gp}" style="width:52px; min-height:27px;" /></label>
                  <label style="font-size:0.76rem;">sp <input type="number" data-coin="sp" value="${active.currency.sp}" style="width:52px; min-height:27px;" /></label>
                  <label style="font-size:0.76rem;">bp <input type="number" data-coin="bp" value="${active.currency.bp}" style="width:52px; min-height:27px;" /></label>
                  <button class="sm" data-bp-delta="-1">−1b</button>
                  <button class="sm" data-bp-delta="1">+1b</button>
                  <button class="sm" data-bp-delta="5">+1s</button>
                </div>
                <div class="row space-between" style="border-top:1px solid var(--hairline); padding-top:0.45rem;">
                  <label class="row" style="font-size:0.78rem;">Gear kg <input type="number" step="0.5" id="inp-weight" value="${active.gearWeightKg || 0}" style="width:66px; min-height:27px;" /></label>
                  <span class="badge ${enc.level >= 3 ? 'danger' : enc.level >= 1 ? 'warn' : 'ok'}">${enc.name} (Mod ${enc.dodgeMod})</span>
                </div>
                <div style="display:grid; grid-template-columns:repeat(5, minmax(0, 1fr)); gap:2px;">
                  ${encTiers.map((t) => `
                    <div class="wound-stage ${enc.level === t.lvl ? (t.lvl >= 3 ? 'active-danger' : t.lvl >= 1 ? 'active-warn' : 'active-ok') : ''}" style="font-size:0.62rem; padding:0.16rem 0.1rem; overflow:hidden;">
                      ${t.name}<br/>≤${t.max}k
                    </div>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="grid-2">
            <div class="card card-drorn stack">
              <div class="card-header">
                <h3>The Basket (Trauma &amp; Tales)</h3>
                <span class="badge ${basketPct >= 100 ? 'danger' : basketPct >= 70 ? 'warn' : ''}">${active.basket.points} / ${basketMax} (Will×5)</span>
              </div>
              <div class="meter-bar">
                <div class="meter-fill" style="width:${basketPct}%; background:${basketPct >= 100 ? 'var(--cinnabar-bright)' : basketPct >= 70 ? 'var(--gold)' : 'var(--dusk)'};"></div>
              </div>
              ${basketPct >= 100 ? `<div class="alert danger">Threshold reached! Risk of <strong>−1 permanent Will</strong> unless Named Events are discharged.</div>` : ''}
              <div class="row">
                <input id="inp-event-title" placeholder="Inscribe Named Event..." style="flex:1;" />
                <input id="inp-event-pts" type="number" value="6" style="width:62px;" title="Basket points" />
                <button class="sm primary" id="btn-add-event">Add</button>
              </div>
              <div class="stack" style="gap:0.45rem;">
                ${(active.basket.namedEvents || []).map((ev, i) => `
                  <div class="inline-panel stack" style="padding:0.48rem 0.65rem; gap:0.4rem;">
                    <div class="row space-between" style="font-size:0.84rem;">
                      <span><strong>${esc(ev.title)}</strong> <span class="badge">${ev.points || 0} pts</span> ${ev.discharged ? `<span class="badge ok">${esc(ev.method)}</span>` : ''}</span>
                      ${!ev.discharged ? `<button class="sm accent" data-open-discharge="${i}">Discharge</button>` : ''}
                    </div>
                    ${dischargeIdx === i ? `
                      <div class="row">
                        <select id="sel-discharge-method">
                          <option>Tell (Campfire / Tavern)</option>
                          <option>Write (Chronicle / Letter)</option>
                          <option>Sing (Ballad)</option>
                          <option>Shape (Carving / Craft)</option>
                        </select>
                        <button class="sm primary" data-confirm-discharge="${i}">Confirm</button>
                        <button class="sm" id="btn-cancel-discharge">Cancel</button>
                      </div>
                    ` : ''}
                  </div>
                `).join('') || '<div class="muted">No Named Events carried yet.</div>'}
              </div>
            </div>

            <div class="card card-rakmond stack">
              <div class="card-header">
                <h3>Skills (1-Click 3d6 Roll-Under)</h3>
                <button class="sm accent" id="btn-toggle-skill">${showAddSkill ? 'Close' : '+ Skill'}</button>
              </div>
              ${showAddSkill ? `
                <div class="inline-panel row">
                  <input id="inp-new-skill-name" placeholder="Skill (e.g. Seafarer)" style="flex:1;" />
                  <select id="inp-new-skill-att"><option>DX</option><option>IQ</option><option>Per</option><option>Will</option><option>HT</option></select>
                  <input id="inp-new-skill-eff" type="number" value="11" style="width:60px;" />
                  <button class="sm primary" id="btn-confirm-skill">Add</button>
                </div>
              ` : ''}
              <div class="table-wrap">
                <table>
                  <thead><tr><th>Skill</th><th>Att</th><th>Eff</th><th>Test Fate</th></tr></thead>
                  <tbody>
                    ${(active.skills || []).map((sk, idx) => `
                      <tr>
                        <td><strong>${esc(sk.name)}</strong></td>
                        <td class="muted">${esc(sk.att || 'IQ')}</td>
                        <td class="mono"><strong style="color:var(--gold-bright);">${esc(sk.eff)}</strong></td>
                        <td><button class="sm" data-roll-skill="${idx}">Roll 3d6</button></td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          ${(active.traits?.length || active.lifepath?.length) ? `
            <div class="grid-2">
              <div class="card card-hakkak stack">
                <div class="card-header"><h3>Traits, Heritage &amp; Order Vows</h3><span class="badge">${active.traits?.length || 0}</span></div>
                <div class="row" style="gap:0.35rem;">
                  ${(active.traits || []).map((t) => `<span class="badge ${t.pts < 0 ? 'danger' : t.pts > 0 ? 'ok' : ''}">${esc(t.name)} [${t.pts >= 0 ? '+' : ''}${t.pts}]</span>`).join('') || '<span class="muted">None recorded.</span>'}
                </div>
              </div>
              <div class="card card-runsdar stack">
                <div class="card-header"><h3>Lifepath Chronicle</h3><span class="badge">${active.lifepath?.length || 0} Terms</span></div>
                <div class="stack" style="gap:0.4rem;">
                  ${(active.lifepath || []).map((lp) => `
                    <div class="inline-panel" style="padding:0.48rem 0.65rem; font-size:0.82rem;">
                      <div class="row space-between"><strong>${esc(lp.age)} · ${esc(lp.way)}</strong><span class="badge ${lp.surv === 'Survived' ? 'ok' : 'danger'}">${esc(lp.rank || lp.surv)}</span></div>
                      <div class="muted" style="margin-top:0.2rem;">${esc(lp.description)}</div>
                    </div>
                  `).join('') || '<span class="muted">No 3-year terms recorded.</span>'}
                </div>
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  function bindEvents(survivors, active) {
    root.querySelectorAll('[data-subtab]').forEach((btn) => {
      btn.addEventListener('click', () => { subTab = btn.dataset.subtab; render(); });
    });

    if (subTab === 'creator') {
      const slot = root.querySelector('#creator-mount-slot');
      if (slot) {
        const seed = pendingCreatorSeed;
        pendingCreatorSeed = null;
        renderGuidedCreator(slot, host, {
          initialSeed: seed,
          onComplete: (newSurv) => {
            activeId = newSurv.id;
            subTab = 'ledger';
            render();
          },
        });
      }
      return;
    }

    const dz = root.querySelector('#surv-dropzone');
    const fileInput = root.querySelector('#file-import');

    async function handleFiles(files) {
      if (!files?.length) return;
      try {
        const res = await host.importFile(files[0]);
        if (res?._deadFolk) {
          subTab = 'deadfolk';
          host.toast(`Imported Dead Folk: <strong>${esc(res.entry.name)}</strong>`, 'ok');
        } else if (res?.id) {
          activeId = res.id;
          subTab = 'ledger';
          host.toast(`Imported Survivor: <strong>${esc(res.identity.name)}</strong> (${res.skills.length} skills)`, 'ok');
        }
        render();
      } catch (err) {
        host.toast(`Import failed: ${esc(err.message)}`, 'danger');
      }
    }

    if (fileInput) fileInput.addEventListener('change', (e) => handleFiles(e.target.files));
    if (dz) {
      dz.addEventListener('click', () => fileInput?.click());
      dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
      dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
      dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('dragover'); handleFiles(e.dataTransfer.files); });
    }

    root.querySelector('#btn-new-survivor')?.addEventListener('click', () => {
      const s = host.upsertSurvivor(createBlankSurvivor('New Survivor'));
      activeId = s.id;
      subTab = 'ledger';
      host.toast('Inscribed new Survivor.', 'ok');
      render();
    });

    root.querySelectorAll('[data-select-surv]').forEach((el) => {
      el.addEventListener('click', () => { activeId = el.dataset.selectSurv; showFallenForm = false; showAddSkill = false; dischargeIdx = -1; render(); });
    });

    if (!active) return;

    const saveActive = () => { host.upsertSurvivor(active); render(); };

    root.querySelector('#inp-name')?.addEventListener('change', (e) => { active.identity.name = e.target.value; saveActive(); });
    root.querySelector('#inp-origin')?.addEventListener('change', (e) => { active.identity.origin = e.target.value; saveActive(); });
    root.querySelector('#inp-race')?.addEventListener('change', (e) => { active.identity.race = e.target.value; saveActive(); });
    root.querySelector('#inp-weight')?.addEventListener('change', (e) => { active.gearWeightKg = Number(e.target.value) || 0; saveActive(); });

    root.querySelectorAll('[data-roll-attr]').forEach((lbl) => {
      lbl.addEventListener('click', () => {
        const k = lbl.dataset.rollAttr;
        const target = active.attributes[k] || 10;
        const r = roll3d6();
        const ev = evaluate3d6(target, r.total);
        lastRollBanner = `<strong>${esc(active.identity.name)}</strong> tests <strong>${k} (${target})</strong>: [${r.dice.join('+')}] = <strong>${r.total}</strong> → <span class="badge ${ev.success ? 'ok' : 'danger'}">${ev.label}</span>`;
        host.pushRollLog({ actor: active.identity.name, check: `${k} (${target})`, total: r.total, outcome: ev.label });
        host.toast(`${k} (${target}): [${r.dice.join('+')}] = ${r.total} (${ev.label})`, ev.success ? 'ok' : 'danger');
        render();
      });
    });

    root.querySelectorAll('[data-attr]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const k = inp.dataset.attr;
        const v = Number(inp.value) || 10;
        active.attributes[k] = v;
        if (k === 'ST') active.attributes.HP = v;
        if (k === 'HT') active.attributes.FP = v;
        if (k === 'IQ' || k === 'DX') active.attributes.Per = calcPer(active.attributes.IQ, active.attributes.DX);
        saveActive();
      });
    });

    root.querySelectorAll('[data-delta-hp]').forEach((b) => {
      b.addEventListener('click', () => { active.attributes.currentHP += Number(b.dataset.deltaHp); saveActive(); });
    });
    root.querySelectorAll('[data-delta-fp]').forEach((b) => {
      b.addEventListener('click', () => { active.attributes.currentFP += Number(b.dataset.deltaFp); saveActive(); });
    });

    root.querySelectorAll('[data-coin]').forEach((inp) => {
      inp.addEventListener('change', () => { active.currency[inp.dataset.coin] = Number(inp.value) || 0; saveActive(); });
    });
    root.querySelectorAll('[data-bp-delta]').forEach((b) => {
      b.addEventListener('click', () => {
        const cur = coinsToBp(active.currency.gp, active.currency.sp, active.currency.bp);
        const next = bpToCoins(Math.max(0, cur + Number(b.dataset.bpDelta)));
        active.currency = { gp: next.gp, sp: next.sp, bp: next.bp };
        saveActive();
      });
    });

    root.querySelector('#btn-add-event')?.addEventListener('click', () => {
      const title = root.querySelector('#inp-event-title')?.value.trim();
      const pts = Number(root.querySelector('#inp-event-pts')?.value) || 0;
      if (!title) return;
      active.basket.namedEvents.unshift({ title, points: pts, discharged: false });
      active.basket.points = (active.basket.points || 0) + pts;
      host.toast(`Inscribed "${esc(title)}" (+${pts}) into The Basket.`);
      saveActive();
    });

    root.querySelectorAll('[data-open-discharge]').forEach((b) => {
      b.addEventListener('click', () => { dischargeIdx = Number(b.dataset.openDischarge); render(); });
    });
    root.querySelector('#btn-cancel-discharge')?.addEventListener('click', () => { dischargeIdx = -1; render(); });
    root.querySelectorAll('[data-confirm-discharge]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.confirmDischarge);
        const ev = active.basket.namedEvents[idx];
        const method = root.querySelector('#sel-discharge-method')?.value || 'Tell';
        if (ev) {
          ev.discharged = true;
          ev.method = method;
          active.basket.points = Math.max(0, (active.basket.points || 0) - (ev.points || 0));
          dischargeIdx = -1;
          host.toast(`Discharged "${esc(ev.title)}" via ${esc(method)}.`, 'ok');
          saveActive();
        }
      });
    });

    root.querySelector('#btn-toggle-skill')?.addEventListener('click', () => { showAddSkill = !showAddSkill; render(); });
    root.querySelector('#btn-confirm-skill')?.addEventListener('click', () => {
      const name = root.querySelector('#inp-new-skill-name')?.value.trim();
      const att = root.querySelector('#inp-new-skill-att')?.value || 'IQ';
      const eff = Number(root.querySelector('#inp-new-skill-eff')?.value) || 10;
      if (!name) return;
      active.skills.push({ name, att, eff, pts: 2 });
      showAddSkill = false;
      host.toast(`Added skill ${esc(name)} (${eff}).`, 'ok');
      saveActive();
    });

    root.querySelectorAll('[data-roll-skill]').forEach((b) => {
      b.addEventListener('click', () => {
        const sk = active.skills[Number(b.dataset.rollSkill)];
        const r = roll3d6();
        const ev = evaluate3d6(sk.eff, r.total);
        lastRollBanner = `<strong>${esc(active.identity.name)}</strong> rolls <strong>${esc(sk.name)} (${sk.eff})</strong>: [${r.dice.join('+')}] = <strong>${r.total}</strong> → <span class="badge ${ev.success ? 'ok' : 'danger'}">${ev.label}</span>`;
        host.pushRollLog({ actor: active.identity.name, check: `${sk.name} (${sk.eff})`, total: r.total, outcome: ev.label });
        host.toast(`${esc(sk.name)}: [${r.dice.join('+')}] = ${r.total} (${ev.label})`, ev.success ? 'ok' : 'danger');
        render();
      });
    });

    root.querySelector('#btn-export-json')?.addEventListener('click', () => {
      const safe = active.identity.name.replace(/[^a-z0-9_-]+/gi, '_');
      host.exportJson(`${safe}.hildarar.json`, active);
      host.toast(`Exported ${safe}.hildarar.json`, 'ok');
    });

    root.querySelector('#btn-export-md')?.addEventListener('click', () => {
      const a = active.attributes;
      const md = `# ${active.identity.name}\n- **Race / Origin:** ${active.identity.race} · ${active.identity.origin}\n- **Stats:** ST ${a.ST} | DX ${a.DX} | IQ ${a.IQ} | HT ${a.HT} | Will ${a.Will} | Per ${a.Per}\n- **Vitality:** HP ${a.currentHP}/${a.HP} | FP ${a.currentFP}/${a.FP}\n- **Purse:** ${active.currency.gp} gp, ${active.currency.sp} sp, ${active.currency.bp} bp\n- **The Basket:** ${active.basket.points}/${a.Will * 5}\n- **Skills:** ${active.skills.map((s) => `${s.name} ${s.eff}`).join(', ')}\n`;
      const safe = active.identity.name.replace(/[^a-z0-9_-]+/gi, '_');
      host.exportText(`${safe}_summary.md`, md);
      host.toast(`Exported ${safe}_summary.md`, 'ok');
    });

    root.querySelector('#btn-toggle-fallen')?.addEventListener('click', () => { showFallenForm = !showFallenForm; render(); });
    root.querySelector('#btn-cancel-fallen')?.addEventListener('click', () => { showFallenForm = false; render(); });
    root.querySelector('#btn-confirm-fallen')?.addEventListener('click', () => {
      const cause = root.querySelector('#inp-fallen-cause')?.value.trim() || 'Fell on the road';
      const era = root.querySelector('#inp-fallen-era')?.value.trim() || '3422 ATG';
      const entry = survivorToDeadFolkEntry(active, cause, era);
      host.addLocalDeadFolk(entry);
      const safe = active.identity.name.replace(/[^a-z0-9_-]+/gi, '_');
      host.exportJson(`DEAD_FOLK_${safe}.json`, entry);
      showFallenForm = false;
      subTab = 'deadfolk';
      host.toast(`Enshrined ${esc(active.identity.name)} & exported DEAD_FOLK_${safe}.json`, 'ok');
      render();
    });

    root.querySelector('#btn-delete-surv')?.addEventListener('click', () => {
      host.deleteSurvivor(active.id);
      host.toast(`Removed ${esc(active.identity.name)} from local roster.`, 'danger');
      render();
    });
  }

  const unsubRoll = typeof host.on === 'function'
    ? host.on((evt) => { if (evt === 'roll:added' && subTab === 'ledger') render(); })
    : () => {};

  render();
  return () => { if (typeof unsubRoll === 'function') unsubRoll(); };
}
