// Tool 1: Survivor Ledger, Live Basket Tracker, Native .xlsx Bridge & Hall of the Dead Folk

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
  let subTab = 'ledger'; // 'ledger' | 'deadfolk'
  let activeId = host.loadSurvivors()[0]?.id || null;
  let lastRollBanner = '';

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
          <strong>Drag &amp; Drop</strong> any Hildarar <code>.xlsx</code> sheet (<code>PLANTILLA_V2</code> or compact) or exported <code>.hildarar.json</code> here — parsed 100% offline in your browser.
        </div>

        ${lastRollBanner ? `<div class="alert ok">${lastRollBanner}</div>` : ''}

        ${subTab === 'deadfolk' ? renderDeadFolk(deadFolk) : renderLedger(survivors, active)}
      </div>
    `;

    bindEvents(survivors, active);
  }

  function renderDeadFolk(list) {
    return `
      <div class="card card-drorn">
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
      return `<div class="card"><p class="muted">No Survivors yet. Create one or import an <code>.xlsx</code> sheet.</p></div>`;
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
            <div class="row space-between" style="padding:0.45rem; border:1px solid ${s.id === active.id ? 'var(--itrax)' : 'var(--border)'}; background:${s.id === active.id ? 'var(--bg-inset)' : 'transparent'}; border-radius:3px; cursor:pointer;" data-select-surv="${s.id}">
              <div>
                <strong>${esc(s.identity.name)}</strong>
                <div class="muted" style="font-size:0.75rem;">${esc(s.identity.race)} · ${esc(s.identity.origin || 'Road')}</div>
              </div>
              <span class="badge">${s.attributes.currentHP}/${s.attributes.HP} HP</span>
            </div>
          `).join('')}
        </div>

        <div class="stack">
          <div class="card card-itrax">
            <div class="card-header">
              <div>
                <h2>${esc(active.identity.name)}</h2>
                <div class="muted">${esc(active.identity.race)} · Age ${esc(active.identity.age)} · ${esc(active.identity.origin || 'Unknown')} ${active.identity.warden ? `· Warden: ${esc(active.identity.warden)}` : ''}</div>
              </div>
              <div class="row">
                <button class="sm primary" id="btn-export-json">Export .hildarar.json</button>
                <button class="sm danger" id="btn-enshrine-dead">Mark Fallen (Dead Folk)</button>
                <button class="sm" id="btn-delete-surv">Delete</button>
              </div>
            </div>

            <div class="grid-3" style="margin-bottom:0.75rem;">
              <label class="field">Name<input id="inp-name" value="${esc(active.identity.name)}" /></label>
              <label class="field">Origin / City<input id="inp-origin" value="${esc(active.identity.origin)}" /></label>
              <label class="field">Race<select id="inp-race">
                ${['Mule', 'Statue', 'Pristine', 'Ondor'].map((r) => `<option ${active.identity.race === r ? 'selected' : ''}>${r}</option>`).join('')}
              </select></label>
            </div>

            <div class="stat-grid" style="margin-bottom:0.75rem;">
              ${['ST', 'DX', 'IQ', 'HT', 'Will', 'Per'].map((k) => `
                <div class="stat-box">
                  <div class="lbl">${k}</div>
                  <input type="number" data-attr="${k}" value="${a[k]}" style="width:58px; text-align:center; font-weight:700;" />
                </div>
              `).join('')}
              <div class="stat-box"><div class="lbl">Basic Lift</div><div class="val">${bl} kg</div></div>
              <div class="stat-box"><div class="lbl">Speed</div><div class="val">${speed}</div></div>
              <div class="stat-box"><div class="lbl">Encumbrance</div><div class="val" style="font-size:0.85rem;">${enc.name} (${enc.dodgeMod})</div></div>
            </div>

            <div class="grid-2">
              <div class="card" style="background:var(--bg-parchment);">
                <div class="row space-between">
                  <strong>Vitality (HP &amp; FP)</strong>
                  <label class="row" style="font-size:0.78rem;">Gear kg <input type="number" step="0.5" id="inp-weight" value="${active.gearWeightKg || 0}" style="width:65px;" /></label>
                </div>
                <div class="row" style="margin-top:0.5rem;">
                  <span class="badge danger">HP ${a.currentHP} / ${a.HP}</span>
                  <button class="sm" data-delta-hp="-1">-1</button>
                  <button class="sm" data-delta-hp="1">+1</button>
                  <span class="badge ok" style="margin-left:0.5rem;">FP ${a.currentFP} / ${a.FP}</span>
                  <button class="sm" data-delta-fp="-1">-1</button>
                  <button class="sm" data-delta-fp="1">+1</button>
                </div>
              </div>

              <div class="card" style="background:var(--bg-parchment);">
                <div class="row space-between">
                  <strong>Purse (1 gp = 5 sp = 25 bp)</strong>
                  <span class="badge">${totalBp} bp total</span>
                </div>
                <div class="row" style="margin-top:0.5rem;">
                  <label style="font-size:0.78rem;">gp <input type="number" data-coin="gp" value="${active.currency.gp}" style="width:54px;" /></label>
                  <label style="font-size:0.78rem;">sp <input type="number" data-coin="sp" value="${active.currency.sp}" style="width:54px;" /></label>
                  <label style="font-size:0.78rem;">bp <input type="number" data-coin="bp" value="${active.currency.bp}" style="width:54px;" /></label>
                  <button class="sm" data-bp-delta="-1">-1b</button>
                  <button class="sm" data-bp-delta="1">+1b</button>
                  <button class="sm" data-bp-delta="5">+1s</button>
                </div>
              </div>
            </div>
          </div>

          <div class="grid-2">
            <div class="card card-drorn">
              <div class="card-header">
                <h3>The Basket (Trauma &amp; Tales)</h3>
                <span class="badge ${basketPct >= 100 ? 'danger' : basketPct >= 70 ? 'warn' : ''}">${active.basket.points} / ${basketMax} (Will×5)</span>
              </div>
              <div class="meter-bar" style="margin-bottom:0.5rem;">
                <div class="meter-fill" style="width:${basketPct}%; background:${basketPct >= 100 ? 'var(--itrax)' : basketPct >= 70 ? 'var(--hakkak)' : 'var(--drorn)'};"></div>
              </div>
              ${basketPct >= 100 ? `<div class="alert danger" style="margin-bottom:0.5rem;">Threshold reached! Risk of <strong>-1 permanent Will</strong> unless Named Events are discharged.</div>` : ''}
              <div class="row" style="margin-bottom:0.6rem;">
                <input id="inp-event-title" placeholder="Add Named Event (e.g. The Thing Below Moldhur)..." style="flex:1;" />
                <input id="inp-event-pts" type="number" value="6" style="width:62px;" title="Basket points" />
                <button class="sm primary" id="btn-add-event">Add</button>
              </div>
              <div class="stack">
                ${(active.basket.namedEvents || []).map((ev, i) => `
                  <div class="row space-between" style="padding:0.35rem 0.5rem; background:var(--bg-inset); border-radius:3px; font-size:0.84rem;">
                    <span><strong>${esc(ev.title)}</strong> <span class="badge">${ev.points || 0} pts</span> ${ev.discharged ? `<span class="badge ok">Discharged (${esc(ev.method)})</span>` : ''}</span>
                    ${!ev.discharged ? `<button class="sm" data-discharge="${i}">Tell / Write / Sing</button>` : ''}
                  </div>
                `).join('') || '<div class="muted">No Named Events recorded yet.</div>'}
              </div>
            </div>

            <div class="card card-rakmond">
              <div class="card-header">
                <h3>Skills (1-Click 3d6 Roll-Under)</h3>
                <button class="sm" id="btn-add-skill">+ Skill</button>
              </div>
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
          lastRollBanner = `Imported Dead Folk entry: <strong>${esc(res.entry.name)}</strong>.`;
        } else if (res?.id) {
          activeId = res.id;
          subTab = 'ledger';
          lastRollBanner = `Imported Survivor: <strong>${esc(res.identity.name)}</strong> (${res.skills.length} skills).`;
        }
        render();
      } catch (err) {
        lastRollBanner = `Import failed: ${esc(err.message)}`;
        render();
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
      render();
    });

    root.querySelectorAll('[data-select-surv]').forEach((el) => {
      el.addEventListener('click', () => { activeId = el.dataset.selectSurv; render(); });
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
      saveActive();
    });

    root.querySelectorAll('[data-discharge]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.discharge);
        const ev = active.basket.namedEvents[idx];
        if (!ev) return;
        const method = prompt('How did the Survivor discharge this event? (Tell / Write / Sing / Shape)', 'Told by campfire') || 'Told';
        ev.discharged = true;
        ev.method = method;
        active.basket.points = Math.max(0, (active.basket.points || 0) - (ev.points || 0));
        saveActive();
      });
    });

    root.querySelector('#btn-add-skill')?.addEventListener('click', () => {
      const name = prompt('Skill name (e.g. Seafarer, Herbalism, Orbit Rituals):');
      if (!name) return;
      const eff = Number(prompt('Effective Skill Level:', '11')) || 10;
      active.skills.push({ name: name.trim(), att: 'IQ', eff, pts: 2 });
      saveActive();
    });

    root.querySelectorAll('[data-roll-skill]').forEach((b) => {
      b.addEventListener('click', () => {
        const sk = active.skills[Number(b.dataset.rollSkill)];
        const r = roll3d6();
        const ev = evaluate3d6(sk.eff, r.total);
        lastRollBanner = `<strong>${esc(active.identity.name)}</strong> rolls <strong>${esc(sk.name)} (${sk.eff})</strong>: [${r.dice.join('+')}] = <strong>${r.total}</strong> → <span class="badge ${ev.success ? 'ok' : 'danger'}">${ev.label}</span>`;
        host.pushRollLog({ actor: active.identity.name, check: `${sk.name} (${sk.eff})`, total: r.total, outcome: ev.label });
        render();
      });
    });

    root.querySelector('#btn-export-json')?.addEventListener('click', () => {
      const safe = active.identity.name.replace(/[^a-z0-9_-]+/gi, '_');
      host.exportJson(`${safe}.hildarar.json`, active);
    });

    root.querySelector('#btn-enshrine-dead')?.addEventListener('click', () => {
      const cause = prompt(`How did ${active.identity.name} meet their end?`, 'Fell in cold ruins');
      if (!cause) return;
      const era = prompt('Year (ATG):', '3422 ATG') || '3422 ATG';
      const entry = survivorToDeadFolkEntry(active, cause, era);
      host.addLocalDeadFolk(entry);
      const safe = active.identity.name.replace(/[^a-z0-9_-]+/gi, '_');
      host.exportJson(`DEAD_FOLK_${safe}.json`, entry);
      subTab = 'deadfolk';
      lastRollBanner = `<strong>${esc(active.identity.name)}</strong> enshrined locally &amp; exported as <code>DEAD_FOLK_${safe}.json</code> (ready to upload to GitHub or Drive).`;
      render();
    });

    root.querySelector('#btn-delete-surv')?.addEventListener('click', () => {
      if (confirm(`Delete ${active.identity.name} from local storage?`)) {
        host.deleteSurvivor(active.id);
        render();
      }
    });
  }

  render();
  return () => {};
}
