// Tool 1 (v1.1): Survivor Ledger, Live Basket Tracker, Native .xlsx Bridge & Hall of the Dead Folk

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

  function render() {
    const survivors = host.loadSurvivors();
    if (!survivors.find((s) => s.id === activeId)) {
      activeId = survivors[0]?.id || null;
    }
    const active = survivors.find((s) => s.id === activeId) || null;
    const deadFolk = host.loadDeadFolk();

    root.innerHTML = `
      <div class="stack">
        <div class="row space-between">
          <div class="row">
            <button class="${subTab === 'ledger' ? 'primary' : ''}" data-subtab="ledger">Living Survivors (${survivors.length})</button>
            <button class="${subTab === 'deadfolk' ? 'primary' : ''}" data-subtab="deadfolk">Hall of the Dead Folk (${deadFolk.length})</button>
          </div>
          <div class="row">
            <button class="accent" id="btn-new-survivor">+ New Survivor</button>
            <label class="btn" style="cursor:pointer;">
              Import .xlsx / .json
              <input type="file" id="file-import" accept=".xlsx,.json" style="display:none;" />
            </label>
          </div>
        </div>

        <div class="dropzone" id="surv-dropzone">
          <strong>Drag &amp; Drop</strong> any Hildarar <code>.xlsx</code> sheet (<code>PLANTILLA_V2</code> or compact) or <code>.hildarar.json</code> here — parsed 100% offline in your browser.
        </div>

        ${lastRollBanner ? `<div class="alert ok">${lastRollBanner}</div>` : ''}

        ${subTab === 'deadfolk' ? renderDeadFolk(deadFolk) : renderLedger(survivors, active)}
      </div>
    `;

    bindEvents(survivors, active);
  }

  function renderDeadFolk(list) {
    return `
      <div class="card card-drorn stack">
        <div class="card-header">
          <div>
            <h2>Hall of the Dead Folk</h2>
            <div class="muted">Fallen Survivors exported from the Ledger. Add exported JSON entries to <code>data/dead_folk.json</code> on GitHub to enshrine them globally for all players.</div>
          </div>
        </div>
        <div class="grid-2">
          ${list.map((d) => `
            <div class="card" style="background: var(--bg-parchment);">
              <div class="row space-between">
                <h3>${esc(d.name)}</h3>
                <span class="badge">${esc(d.era || '3400s ATG')}</span>
              </div>
              <div class="muted">${esc(d.race || 'Mule')} · ${esc(d.origin || 'Unknown')} · Lived ${esc(d.survivedYears || '?')} years</div>
              <p style="font-family:var(--serif); font-style:italic; margin:0.5rem 0;">“${esc(d.epitaph)}”</p>
              <div style="font-size:0.84rem;"><strong>Fate:</strong> ${esc(d.causeOfDeath)}</div>
              ${d.namedEvents?.length ? `<div class="muted" style="margin-top:0.35rem;"><strong>Carried in The Basket:</strong> ${d.namedEvents.map(esc).join(' · ')}</div>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderLedger(survivors, active) {
    if (!active) {
      return `<div class="card"><p class="muted">No Survivors yet. Create one or drop an <code>.xlsx</code> sheet above.</p></div>`;
    }
    const a = active.attributes;
    const bl = calcBasicLift(a.ST);
    const speed = calcBasicSpeed(a.DX, a.HT);
    const enc = calcEncumbrance(a.ST, active.gearWeightKg || 0);
    const basketMax = calcBasketThreshold(a.Will);
    const basketPct = Math.min(100, Math.round(((active.basket.points || 0) / Math.max(1, basketMax)) * 100));
    const totalBp = coinsToBp(active.currency.gp, active.currency.sp, active.currency.bp);

    return `
      <div class="grid-sidebar">
        <div class="card card-hakkak stack">
          <div class="card-header"><h3>Roster</h3><span class="badge">Local</span></div>
          ${survivors.map((s) => `
            <div class="row space-between" style="padding:0.5rem 0.6rem; border:1px solid ${s.id === active.id ? 'var(--itrax)' : 'var(--border)'}; background:${s.id === active.id ? 'var(--bg-inset)' : 'transparent'}; border-radius:4px; cursor:pointer;" data-select-surv="${s.id}">
              <div>
                <strong>${esc(s.identity.name)}</strong>
                <div class="muted" style="font-size:0.75rem;">${esc(s.identity.race)} · ${esc(s.identity.origin || 'Road')}</div>
              </div>
              <span class="badge">${s.attributes.currentHP}/${s.attributes.HP} HP</span>
            </div>
          `).join('')}
        </div>

        <div class="stack">
          <div class="card card-itrax stack">
            <div class="card-header">
              <div>
                <h2>${esc(active.identity.name)}</h2>
                <div class="muted">${esc(active.identity.race)} · Age ${esc(active.identity.age)} · ${esc(active.identity.origin || 'Unknown')} ${active.identity.warden ? `· Warden: ${esc(active.identity.warden)}` : ''}</div>
              </div>
              <div class="row">
                <button class="sm primary" id="btn-export-json">Export .json</button>
                <button class="sm" id="btn-export-md">Export .md</button>
                <button class="sm danger" id="btn-toggle-fallen">Mark Fallen</button>
                <button class="sm" id="btn-delete-surv">Delete</button>
              </div>
            </div>

            ${showFallenForm ? `
              <div class="inline-panel stack">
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
                  <div class="lbl">${k}</div>
                  <input type="number" data-attr="${k}" value="${a[k]}" style="width:58px; text-align:center; font-weight:700; min-height:30px;" />
                </div>
              `).join('')}
              <div class="stat-box"><div class="lbl">Basic Lift</div><div class="val">${bl} kg</div></div>
              <div class="stat-box"><div class="lbl">Speed</div><div class="val">${speed}</div></div>
              <div class="stat-box"><div class="lbl">Encumb.</div><div class="val" style="font-size:0.86rem;">${enc.name} (${enc.dodgeMod})</div></div>
            </div>

            <div class="grid-2">
              <div class="inline-panel stack">
                <div class="row space-between">
                  <strong>Vitality (HP &amp; FP)</strong>
                  <label class="row" style="font-size:0.78rem;">Gear kg <input type="number" step="0.5" id="inp-weight" value="${active.gearWeightKg || 0}" style="width:65px; min-height:28px;" /></label>
                </div>
                <div class="row space-between">
                  <div class="row">
                    <span class="badge danger">HP ${a.currentHP} / ${a.HP}</span>
                    <button class="sm" data-delta-hp="-1">-1</button>
                    <button class="sm" data-delta-hp="1">+1</button>
                  </div>
                  <div class="row">
                    <span class="badge ok">FP ${a.currentFP} / ${a.FP}</span>
                    <button class="sm" data-delta-fp="-1">-1</button>
                    <button class="sm" data-delta-fp="1">+1</button>
                  </div>
                </div>
              </div>

              <div class="inline-panel stack">
                <div class="row space-between">
                  <strong>Purse (1 gp = 5 sp = 25 bp)</strong>
                  <span class="badge">${totalBp} bp total</span>
                </div>
                <div class="row">
                  <label style="font-size:0.78rem;">gp <input type="number" data-coin="gp" value="${active.currency.gp}" style="width:52px; min-height:28px;" /></label>
                  <label style="font-size:0.78rem;">sp <input type="number" data-coin="sp" value="${active.currency.sp}" style="width:52px; min-height:28px;" /></label>
                  <label style="font-size:0.78rem;">bp <input type="number" data-coin="bp" value="${active.currency.bp}" style="width:52px; min-height:28px;" /></label>
                  <button class="sm" data-bp-delta="-1">-1b</button>
                  <button class="sm" data-bp-delta="1">+1b</button>
                  <button class="sm" data-bp-delta="5">+1s</button>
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
                <div class="meter-fill" style="width:${basketPct}%; background:${basketPct >= 100 ? 'var(--itrax)' : basketPct >= 70 ? 'var(--hakkak)' : 'var(--drorn)'};"></div>
              </div>
              ${basketPct >= 100 ? `<div class="alert danger">Threshold reached! Risk of <strong>-1 permanent Will</strong> unless Named Events are discharged.</div>` : ''}
              <div class="row">
                <input id="inp-event-title" placeholder="Add Named Event..." style="flex:1;" />
                <input id="inp-event-pts" type="number" value="6" style="width:62px;" title="Basket points" />
                <button class="sm primary" id="btn-add-event">Add</button>
              </div>
              <div class="stack">
                ${(active.basket.namedEvents || []).map((ev, i) => `
                  <div class="inline-panel stack" style="padding:0.45rem 0.6rem;">
                    <div class="row space-between" style="font-size:0.84rem;">
                      <span><strong>${esc(ev.title)}</strong> <span class="badge">${ev.points || 0} pts</span> ${ev.discharged ? `<span class="badge ok">${esc(ev.method)}</span>` : ''}</span>
                      ${!ev.discharged ? `<button class="sm" data-open-discharge="${i}">Discharge</button>` : ''}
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
                `).join('') || '<div class="muted">No Named Events recorded yet.</div>'}
              </div>
            </div>

            <div class="card card-rakmond stack">
              <div class="card-header">
                <h3>Skills (1-Click 3d6 Roll-Under)</h3>
                <button class="sm" id="btn-toggle-skill">${showAddSkill ? 'Close' : '+ Skill'}</button>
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
                        <td>${esc(sk.name)}</td>
                        <td class="muted">${esc(sk.att || 'IQ')}</td>
                        <td class="mono"><strong>${esc(sk.eff)}</strong></td>
                        <td><button class="sm" data-roll-skill="${idx}">Roll 3d6</button></td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function bindEvents(survivors, active) {
    root.querySelectorAll('[data-subtab]').forEach((btn) => {
      btn.addEventListener('click', () => { subTab = btn.dataset.subtab; render(); });
    });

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
      host.toast('Created new Survivor.', 'ok');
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
      host.toast(`Added "${esc(title)}" (+${pts}) to The Basket.`);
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

  render();
  return () => {};
}
