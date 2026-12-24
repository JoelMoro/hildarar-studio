// Tool 4 (v1.1): Unified Armour Builder (v1.0.0), Bag/Burden Workshop & Weapon Mods

import { calcEncumbrance, bpToCoins } from '../core/survivor.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function mountEquipmentWorkshop(root, host) {
  const eq = host.data.equipmentV1 || { locations: [], armorTypes: [], burdenUnits: [], premadeBags: [], weaponUpgrades: [] };
  const survivors = host.loadSurvivors();

  const state = {
    subTab: 'armour',
    st: survivors[0]?.attributes?.ST || 10,
    selectedSurvId: survivors[0]?.id || '',
    loadout: {
      torso: { outer: 'light_mail', inner: 'padded' },
      head: { outer: 'hard_leather', inner: 'none' },
      neck: { outer: 'none', inner: 'none' },
      arms: { outer: 'med_leather', inner: 'none' },
      hands: { outer: 'none', inner: 'none' },
      legs: { outer: 'med_leather', inner: 'none' },
      feet: { outer: 'med_leather', inner: 'none' },
    },
    bagId: 'soldier_burden',
    bagItems: [
      { name: 'Waterskin', slots: 4, weightKg: 1.0 },
      { name: 'Rations (3 days)', slots: 12, weightKg: 1.5 },
      { name: 'Bandages & Blackroot', slots: 4, weightKg: 0.3 },
      { name: 'Lantern & Oil', slots: 16, weightKg: 1.2 },
    ],
    selectedMods: ['grip', 'handguard'],
  };

  function calcArmourTotals() {
    let totalWeight = 0;
    let totalCostBp = 0;
    let layeredPenalty = false;
    let reactionPenalty = 0;
    const rows = eq.locations.map((loc) => {
      const pick = state.loadout[loc.id] || { outer: 'none', inner: 'none' };
      const outer = eq.armorTypes.find((a) => a.id === pick.outer) || eq.armorTypes[0];
      const inner = eq.armorTypes.find((a) => a.id === pick.inner) || eq.armorTypes[0];
      const wt = (outer.weightKg + inner.weightKg) * loc.mult;
      const cost = (outer.costBp + inner.costBp) * loc.mult;
      totalWeight += wt;
      totalCostBp += cost;
      if (outer.id !== 'none' && inner.id !== 'none' && loc.id !== 'head') layeredPenalty = true;
      if (!outer.flexible && loc.reactionRigid) reactionPenalty += loc.reactionRigid;
      return {
        loc,
        outer,
        inner,
        drTotal: outer.dr + inner.dr,
        wt: Number(wt.toFixed(2)),
        cost: Number(cost.toFixed(1)),
      };
    });
    return { rows, totalWeight: Number(totalWeight.toFixed(2)), totalCostBp: Math.round(totalCostBp), layeredPenalty, reactionPenalty };
  }

  function render() {
    const survs = host.loadSurvivors();
    const armour = calcArmourTotals();
    const bag = eq.premadeBags.find((b) => b.id === state.bagId) || eq.premadeBags[0];
    const usedSlots = state.bagItems.reduce((acc, it) => acc + (Number(it.slots) || 0), 0);
    const bagItemsWeight = state.bagItems.reduce((acc, it) => acc + (Number(it.weightKg) || 0), 0);
    const totalGearKg = Number((armour.totalWeight + (bag?.weightKg || 0) + bagItemsWeight).toFixed(2));
    const enc = calcEncumbrance(state.st, totalGearKg);
    const coins = bpToCoins(armour.totalCostBp + (bag?.costBp || 0));

    root.innerHTML = `
      <div class="stack">
        <div class="card card-hakkak">
          <div class="row space-between">
            <div class="row">
              <button class="${state.subTab === 'armour' ? 'primary' : ''}" data-eqtab="armour">Armour Builder (v1.0.0)</button>
              <button class="${state.subTab === 'bags' ? 'primary' : ''}" data-eqtab="bags">Storage &amp; Burden Workshop</button>
              <button class="${state.subTab === 'weapons' ? 'primary' : ''}" data-eqtab="weapons">Weapon Upgrades ♦</button>
            </div>
            <div class="row">
              <label class="row" style="font-size:0.82rem;">Link Survivor:
                <select id="eq-surv">
                  <option value="">Custom ST</option>
                  ${survs.map((s) => `<option value="${s.id}" ${state.selectedSurvId === s.id ? 'selected' : ''}>${esc(s.identity.name)} (ST ${s.attributes.ST})</option>`).join('')}
                </select>
              </label>
              <label class="row" style="font-size:0.82rem;">ST <input id="eq-st" type="number" value="${state.st}" style="width:58px;" /></label>
              <span class="badge ${enc.level >= 3 ? 'danger' : enc.level >= 1 ? 'warn' : 'ok'}">${totalGearKg} kg · ${enc.name} (Dodge ${enc.dodgeMod})</span>
              ${state.selectedSurvId ? `<button class="sm accent" id="btn-sync-weight">Sync Weight</button>` : ''}
            </div>
          </div>
        </div>

        ${state.subTab === 'armour' ? renderArmour(armour, coins) : state.subTab === 'bags' ? renderBags(bag, usedSlots, bagItemsWeight) : renderWeapons()}
      </div>
    `;

    bindEvents(survs, totalGearKg);
  }

  function renderArmour(armour, coins) {
    return `
      <div class="card card-itrax stack">
        <div class="card-header">
          <div>
            <h2>Hildarar Armour Builder (TRPG 1.0.0)</h2>
            <div class="muted">Upgraded from WoS v0.7.3. Inner layer must be flexible (*) &amp; concealable; layering adds DR and imposes -1 DX (except head).</div>
          </div>
          <div class="row">
            <span class="badge">Armour: ${armour.totalWeight} kg</span>
            <span class="badge">${armour.totalCostBp} bp (${coins.gp}g ${coins.sp}s ${coins.bp}b)</span>
          </div>
        </div>

        <div class="stat-grid">
          ${armour.rows.map((r) => `
            <div class="stat-box">
              <div class="lbl">${esc(r.loc.name.split(' ')[0])}</div>
              <div class="val" style="color:${r.drTotal > 0 ? 'var(--ink)' : 'var(--ink-muted)'};">DR ${r.drTotal}</div>
            </div>
          `).join('')}
        </div>

        <div class="row">
          ${armour.layeredPenalty ? `<span class="badge warn">Layered Armour: -1 DX</span>` : `<span class="badge ok">No Layering DX Penalty</span>`}
          ${armour.reactionPenalty < 0 ? `<span class="badge warn">Non-Combat Reaction: ${armour.reactionPenalty} (rigid torso/helm)</span>` : `<span class="badge ok">No Rigid Reaction Penalty</span>`}
        </div>

        <div class="table-wrap">
          <table>
            <thead><tr><th>Location</th><th>Mult</th><th>Outer Layer</th><th>Inner Layer (Flexible*)</th><th>Total DR</th><th>Wt (kg)</th><th>Cost (bp)</th></tr></thead>
            <tbody>
              ${armour.rows.map((r) => `
                <tr>
                  <td><strong>${esc(r.loc.name)}</strong></td>
                  <td class="mono muted">${Math.round(r.loc.mult * 100)}%</td>
                  <td>
                    <select data-arm-loc="${r.loc.id}" data-arm-slot="outer">
                      ${eq.armorTypes.map((a) => `<option value="${a.id}" ${r.outer.id === a.id ? 'selected' : ''}>${esc(a.name)} (DR ${a.drSplit || a.dr}, TL${a.tl})</option>`).join('')}
                    </select>
                  </td>
                  <td>
                    <select data-arm-loc="${r.loc.id}" data-arm-slot="inner">
                      ${eq.armorTypes.filter((a) => a.flexible).map((a) => `<option value="${a.id}" ${r.inner.id === a.id ? 'selected' : ''}>${esc(a.name)} (DR ${a.dr})</option>`).join('')}
                    </select>
                  </td>
                  <td class="mono"><strong>DR ${r.drTotal}</strong></td>
                  <td class="mono">${r.wt}</td>
                  <td class="mono">${r.cost}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderBags(bag, usedSlots, bagItemsWeight) {
    const pct = Math.min(100, Math.round((usedSlots / Math.max(1, bag.capacity)) * 100));
    const over = usedSlots > bag.capacity;
    return `
      <div class="grid-2">
        <div class="card card-rakmond stack">
          <div class="card-header">
            <h2>Storage &amp; Burden Workshop</h2>
            <span class="badge ${over ? 'danger' : 'ok'}">${usedSlots} / ${bag.capacity} Burden Slots</span>
          </div>
          <label class="field">Premade Container (TRPG 1.0.0)
            <select id="sel-bag">
              ${eq.premadeBags.map((b) => `<option value="${b.id}" ${b.id === bag.id ? 'selected' : ''}>${esc(b.name)} — ${b.capacity} slots (${b.costBp} bp, ${b.weightKg} kg, Ready ${b.readyTurns}s)</option>`).join('')}
            </select>
          </label>
          <div class="muted">${esc(bag.note)} · Ready time: <strong>${bag.readyTurns} turns</strong> · Empty weight: <strong>${bag.weightKg} kg</strong></div>
          <div class="meter-bar">
            <div class="meter-fill" style="width:${pct}%; background:${over ? 'var(--itrax)' : 'var(--runsdar)'};"></div>
          </div>
          ${over ? `<div class="alert danger">Overstuffed by ${usedSlots - bag.capacity} slots! Choose a larger pack or drop gear.</div>` : ''}

          <div class="row">
            <input id="inp-item-name" placeholder="Item name (e.g. Rope, Torch, Tome)" style="flex:1;" />
            <select id="inp-item-slots">
              ${eq.burdenUnits.map((u) => `<option value="${u.slots}">${u.size} (${u.slots})</option>`).join('')}
            </select>
            <input id="inp-item-wt" type="number" step="0.1" value="0.5" style="width:64px;" title="kg" />
            <button class="sm primary" id="btn-add-item">+ Pack</button>
          </div>

          <div class="table-wrap">
            <table>
              <thead><tr><th>Packed Item</th><th>Slots</th><th>Wt (kg)</th><th></th></tr></thead>
              <tbody>
                ${state.bagItems.map((it, i) => `
                  <tr>
                    <td>${esc(it.name)}</td>
                    <td class="mono">${it.slots}</td>
                    <td class="mono">${it.weightKg}</td>
                    <td><button class="sm" data-del-item="${i}">✕</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <div class="muted">Contents weight: <strong>${bagItemsWeight.toFixed(2)} kg</strong> + Bag (${bag.weightKg} kg)</div>
        </div>

        <div class="card card-hakkak stack">
          <h3>Burden Slot Reference (4× per step)</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Size</th><th>Slots</th><th>Typical Hildarar Items</th></tr></thead>
              <tbody>
                ${eq.burdenUnits.map((u) => `<tr><td><strong>${esc(u.size)}</strong></td><td class="mono">${u.slots}</td><td class="muted">${esc(u.examples)}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderWeapons() {
    return `
      <div class="card card-itrax stack">
        <div class="card-header">
          <div>
            <h2>1H Melee &amp; Polearm Upgrades (Playtest Draft ♦)</h2>
            <div class="muted">From <code>TRPG Requests.md</code> — every modification carries a grounded drawback so no weapon stacks everything freely.</div>
          </div>
        </div>
        <div class="grid-2">
          ${eq.weaponUpgrades.map((m) => {
            const on = state.selectedMods.includes(m.id);
            return `
              <div class="card" style="background:${on ? 'var(--warn-bg)' : 'var(--bg-parchment)'}; cursor:pointer;" data-toggle-mod="${m.id}">
                <div class="row space-between">
                  <strong>${esc(m.name)}</strong>
                  <span class="badge ${on ? 'ok' : ''}">${on ? 'Fitted' : 'Click to Fit'}</span>
                </div>
                <div style="font-size:0.84rem; margin-top:0.35rem;"><strong style="color:var(--runsdar);">Benefit:</strong> ${esc(m.benefit)}</div>
                <div style="font-size:0.82rem; margin-top:0.2rem;"><strong style="color:var(--itrax);">Drawback:</strong> ${esc(m.drawback)}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function bindEvents(survs, totalGearKg) {
    root.querySelectorAll('[data-eqtab]').forEach((b) => {
      b.addEventListener('click', () => { state.subTab = b.dataset.eqtab; render(); });
    });
    root.querySelector('#eq-surv')?.addEventListener('change', (e) => {
      state.selectedSurvId = e.target.value;
      const s = survs.find((x) => x.id === state.selectedSurvId);
      if (s) state.st = s.attributes.ST;
      render();
    });
    root.querySelector('#eq-st')?.addEventListener('change', (e) => { state.st = Math.max(1, Number(e.target.value) || 10); render(); });
    root.querySelector('#btn-sync-weight')?.addEventListener('click', () => {
      const s = survs.find((x) => x.id === state.selectedSurvId);
      if (!s) return;
      s.gearWeightKg = totalGearKg;
      host.upsertSurvivor(s);
      host.toast(`Synced ${totalGearKg} kg to <strong>${esc(s.identity.name)}</strong>.`, 'ok');
    });

    root.querySelectorAll('[data-arm-loc]').forEach((sel) => {
      sel.addEventListener('change', () => {
        state.loadout[sel.dataset.armLoc][sel.dataset.armSlot] = sel.value;
        render();
      });
    });

    root.querySelector('#sel-bag')?.addEventListener('change', (e) => { state.bagId = e.target.value; render(); });
    root.querySelector('#btn-add-item')?.addEventListener('click', () => {
      const name = root.querySelector('#inp-item-name')?.value.trim();
      if (!name) return;
      state.bagItems.push({
        name,
        slots: Number(root.querySelector('#inp-item-slots').value) || 4,
        weightKg: Number(root.querySelector('#inp-item-wt').value) || 0.2,
      });
      render();
    });
    root.querySelectorAll('[data-del-item]').forEach((b) => {
      b.addEventListener('click', () => { state.bagItems.splice(Number(b.dataset.delItem), 1); render(); });
    });
    root.querySelectorAll('[data-toggle-mod]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.dataset.toggleMod;
        if (state.selectedMods.includes(id)) state.selectedMods = state.selectedMods.filter((x) => x !== id);
        else state.selectedMods.push(id);
        render();
      });
    });
  }

  render();
  return () => {};
}
