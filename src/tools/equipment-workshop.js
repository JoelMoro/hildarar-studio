// Tool 4 (Pre-Release v0.19 — Wave 1 Armour, Custom Storage Crafter, 144-Item Codex & Weapon Mods):
// Full Restoration of Pol's Armour Builder (31 Armours, Groin, 5 Helmet Types + Padding + 6 Face Mods, Split-DR)
// + Pol's 4-Step Custom Bag Crafter (Materials, Complexity, Reinforce/Expand, Warnings, Ready Table)
// + 144-Item Searchable Equipment Codex + Weapon Quality & 7 Playtest Mods ♦ (Auto-saved in localStorage)

import { calcEncumbrance, bpToCoins } from '../core/survivor.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const EQUIP_STORAGE_KEY = 'hildarar_studio_equipment_v019';
const SIZE_ORD = { T: 0, S: 1, M: 2, L: 3, H: 4 };
const TINY_EQ = { T: 1, S: 4, M: 16, L: 64, H: 256 };

function drFill(dr) {
  if (dr >= 6) return '#c8aa6e';
  if (dr >= 4) return '#2f82a6';
  if (dr >= 2) return '#7c6648';
  if (dr >= 1) return '#43586e';
  return '#243547';
}

function round05(x) {
  return Math.round(x / 0.05) * 0.05;
}

function formatSplitDr(main, other, isFlex) {
  if (main <= 0) return '0';
  const base = main === other ? String(main) : `${main}/${other}`;
  return isFlex ? `${base}*` : base;
}

export function mountEquipmentWorkshop(root, host) {
  const eq = host.data.equipmentV1 || {
    locations: [],
    helmetTypes: [],
    faceMods: [],
    armorTypes: [],
    burdenUnits: [],
    storageSlots: {},
    storageMaterials: [],
    storageComplexity: [],
    readyManeuvers: [],
    premadeBags: [],
    weaponQualities: [],
    weaponUpgrades: [],
    codexItems: [],
  };
  const initSurv = host.loadSurvivors()[0] || null;

  const defaultState = {
    subTab: 'armour', // 'armour' | 'bags' | 'codex' | 'weapons'
    st: initSurv?.attributes?.ST || 10,
    selectedSurvId: initSurv?.id || '',
    activeZone: 'torso',
    loadout: {
      torso: { outer: 'light_mail', inner: 'padded' },
      groin: { outer: 'none', inner: 'none' },
      neck: { outer: 'none', inner: 'none' },
      arms: { outer: 'med_leather', inner: 'none' },
      hands: { outer: 'none', inner: 'none' },
      legs: { outer: 'med_leather', inner: 'none' },
      feet: { outer: 'med_leather', inner: 'none' },
    },
    headgear: {
      baseArmorId: 'hard_leather',
      helmetId: 'pot',
      padded: true,
      faceMods: ['nasal'],
    },
    bag: {
      presetId: 'soldier_burden',
      name: "Soldier's Burden",
      slots: [
        { id: 1, size: 'L', tag: 'main' },
        { id: 2, size: 'L', tag: 'main' },
        { id: 3, size: 'S', tag: 'attached' },
        { id: 4, size: 'S', tag: 'attached' },
      ],
      material: 'canvas',
      complexity: 'multi',
      limb: false,
      reinforce: 0,
      expansions: 0,
      expandSize: 'S',
      artisanMos: 0,
    },
    bagItems: [
      { name: 'Wineskin', size: 'S', slots: 4, weightKg: 0.25, costBp: 10, qty: 1 },
      { name: 'Lantern', size: 'M', slots: 16, weightKg: 1.0, costBp: 15, qty: 1 },
      { name: 'Oil (per pint)', size: 'S', slots: 4, weightKg: 1.0, costBp: 2, qty: 1 },
      { name: 'Bandages', size: 'T', slots: 1, weightKg: 0, costBp: 5, qty: 2 },
      { name: 'Rope (per 10 shields)', size: 'S', slots: 4, weightKg: 0.75, costBp: 5, qty: 1 },
    ],
    codexSearch: '',
    codexCat: 'All',
    codexSize: 'All',
    codexSort: 'name',
    weaponBaseName: 'Broadsword',
    weaponQuality: 'good',
    selectedMods: ['grip', 'handguard'],
  };

  let saved = host.loadState(EQUIP_STORAGE_KEY, null);
  const state = saved && saved.loadout && saved.bag ? { ...defaultState, ...saved } : defaultState;
  if (!state.headgear) state.headgear = defaultState.headgear;
  if (!state.loadout.groin) state.loadout.groin = { outer: 'none', inner: 'none' };
  let nextSlotUid = Math.max(10, ...(state.bag.slots || []).map((s) => s.id || 0)) + 1;

  function persist() {
    host.saveState(EQUIP_STORAGE_KEY, state);
  }

  function findArmor(id) {
    return eq.armorTypes.find((a) => a.id === id) || eq.armorTypes[0];
  }

  // =========================================================================
  // ARMOUR & HEADGEAR CALCULATOR (Pol's Exact Rules + Split-DR Layering)
  // =========================================================================
  function calcArmourTotals() {
    let totalWeight = 0;
    let totalCostBp = 0;
    let totalDonTime = 0;
    let layeredPenalty = false;
    let reactionPenalty = 0;
    const disadvantages = new Set();
    const byId = {};

    const bodyLocs = eq.locations.filter((l) => l.id !== 'head');
    const rows = bodyLocs.map((loc) => {
      const pick = state.loadout[loc.id] || { outer: 'none', inner: 'none' };
      const outer = findArmor(pick.outer);
      const inner = findArmor(pick.inner);
      const wt = (outer.weightKg + inner.weightKg) * loc.mult;
      const cost = (outer.costBp + inner.costBp) * loc.mult;
      const drMain = outer.dr + inner.dr;
      const drOther = (outer.drOther ?? outer.dr) + (inner.drOther ?? inner.dr);
      const allFlex = outer.flexible && inner.flexible;
      const donSec = (outer.id !== 'none' ? (outer.donTimeSec || 0) : 0) + (inner.id !== 'none' ? (inner.donTimeSec || 0) : 0);

      totalWeight += wt;
      totalCostBp += cost;
      totalDonTime += donSec;
      if (outer.id !== 'none' && inner.id !== 'none') layeredPenalty = true;
      if (outer.id !== 'none' && !outer.flexible && loc.reactionRigid) reactionPenalty += loc.reactionRigid;

      const row = {
        loc,
        outer,
        inner,
        drMain,
        drOther,
        drDisplay: formatSplitDr(drMain, drOther, allFlex && drMain > 0),
        wt: Number(wt.toFixed(2)),
        cost: Number(cost.toFixed(1)),
        donSec,
      };
      byId[loc.id] = row;
      return row;
    });

    // Headgear Calculation (5 Helmet Types + Padding + 6 Face Mods)
    const hg = state.headgear;
    const hBase = findArmor(hg.baseArmorId);
    const hType = eq.helmetTypes.find((h) => h.id === hg.helmetId) || eq.helmetTypes[0];
    let headDrMain = 0;
    let headDrOther = 0;
    let headWt = 0;
    let headCost = 0;
    let headDon = 0;
    let faceCoverage = hType.faceChance || '0';
    let headSummary = 'Bare head';

    if (hBase.id !== 'none' && hType.id !== 'none') {
      headCost = hBase.costBp * hType.mult;
      headWt = hBase.weightKg * hType.mult;
      headDrMain = hBase.dr;
      headDrOther = hBase.drOther ?? hBase.dr;
      headDon = hBase.donTimeSec || 15;

      if (hg.padded && hType.id !== 'greathelm') {
        headCost += hType.paddingCost;
        headWt += hType.paddingWt;
        headDrMain += 1;
        headDrOther += 1;
      }

      (hType.disadvantages || []).forEach((d) => {
        if (d.includes('if padded') && !hg.padded) return;
        disadvantages.add(d);
      });

      let faceMult = 0;
      const activeFaces = [];
      if (!hType.noFaceMods) {
        const hasVisor = (hg.faceMods || []).includes('visor');
        for (const fm of eq.faceMods) {
          if (hasVisor && fm.id !== 'visor') continue;
          if ((hg.faceMods || []).includes(fm.id)) {
            faceMult += fm.mult;
            activeFaces.push(`${fm.name} (${fm.coverage})`);
            (fm.disad || []).forEach((d) => disadvantages.add(d));
          }
        }
        headCost *= 1 + faceMult;
        headWt *= 1 + faceMult;
      }

      if (hType.id === 'full' || (hg.faceMods || []).includes('visor') || hType.id === 'greathelm') {
        reactionPenalty -= 2; // Covered face non-combat reaction penalty
      }

      if (activeFaces.length) faceCoverage = activeFaces.join(', ');
      headSummary = `${hType.name} (${hBase.name})${hg.padded && hType.id !== 'greathelm' ? ' + Padding' : ''}`;
      totalWeight += headWt;
      totalCostBp += headCost;
      totalDonTime += headDon;
    }

    byId.head = {
      drMain: headDrMain,
      drOther: headDrOther,
      drDisplay: formatSplitDr(headDrMain, headDrOther, hBase.flexible && !hg.padded && headDrMain > 0),
      wt: Number(headWt.toFixed(2)),
      cost: Number(headCost.toFixed(1)),
      donSec: headDon,
      summary: headSummary,
      locations: hType.locations,
      faceCoverage,
      note: hType.note || '',
    };

    return {
      rows,
      byId,
      totalWeight: Number(totalWeight.toFixed(2)),
      totalCostBp: Math.round(totalCostBp),
      totalDonTime,
      layeredPenalty,
      reactionPenalty,
      disadvantages: [...disadvantages],
    };
  }

  // =========================================================================
  // POL'S 4-STEP CUSTOM STORAGE CALCULATOR
  // =========================================================================
  function calcCustomBag() {
    const b = state.bag;
    const mat = eq.storageMaterials.find((m) => m.id === b.material) || eq.storageMaterials[1];
    const comp = eq.storageComplexity.find((c) => c.id === b.complexity) || eq.storageComplexity[0];
    if (!b.slots.length) {
      return {
        empty: true, dr: 0, hp: 0, wt: 0, cost: 0, finalCost: 0, tiny: 0, largest: 'S',
        drCap: 0, usedReinf: 0, wastedReinf: 0, warnings: ['Add at least one slot (S / M / L / H).'],
      };
    }
    let cost = 0;
    let wt = 0;
    let largest = 'S';
    for (const s of b.slots) {
      const sb = eq.storageSlots[s.size] || eq.storageSlots.S;
      cost += sb.cost;
      wt += sb.wt;
      if (SIZE_ORD[s.size] > SIZE_ORD[largest]) largest = s.size;
    }
    const baseHP = eq.storageSlots[largest].hp;
    const baseDR = eq.storageSlots[largest].dr;
    cost *= mat.c;
    wt *= mat.w;
    const hp = Math.floor(baseHP * mat.h + 0.5);
    let dr = baseDR + mat.d;
    cost *= comp.cm;
    wt *= comp.wm;
    wt += comp.wa;
    const craftedCost = cost;
    const craftedWt = wt;
    cost += b.expansions * 0.4 * craftedCost;
    wt += b.expansions * 0.2 * craftedWt;
    const drCap = 2 * baseDR;
    const allowedReinf = Math.max(0, drCap - dr);
    const usedReinf = Math.min(b.reinforce, allowedReinf);
    const wastedReinf = b.reinforce - usedReinf;
    cost += b.reinforce * 0.5 * craftedCost;
    dr += usedReinf;

    const rawCost = Math.ceil(cost - 1e-9);
    const mosDiscount = Math.min(0.5, Math.max(0, Number(b.artisanMos) || 0) * 0.1);
    const finalCost = Math.max(1, Math.ceil(rawCost * (1 - mosDiscount)));
    const fWt = Number(round05(wt).toFixed(2));
    const tiny = b.slots.reduce((a, s) => a + (TINY_EQ[s.size] || 0), 0) + b.expansions * (TINY_EQ[b.expandSize] || 0);

    const warnings = [];
    if (b.limb && !(b.slots.length === 1 && b.slots[0].size === 'S')) {
      warnings.push('Limb-worn storage may be ONE Small slot only.');
    }
    const mains = b.slots.filter((s) => s.tag === 'main' || s.tag === 'hidden').length;
    if (b.complexity === 'multi' && (mains < 2 || mains > 5)) {
      warnings.push(`Multi-slot means 2–5 separated sections; current build has ${mains}.`);
    }
    if (b.complexity === 'hidden' && !b.slots.some((s) => s.tag === 'hidden')) {
      warnings.push('Paying for Hidden compartment, but no slot is marked hidden.');
    }
    if (b.slots.some((s) => s.tag === 'hidden') && b.complexity !== 'hidden') {
      warnings.push('A slot is marked hidden, but Hidden Complexity modifier is not selected.');
    }
    if (b.complexity === 'attached' && !b.slots.some((s) => s.tag === 'attached')) {
      warnings.push('Paying for Attached slots, but no slot is marked attached.');
    }
    if (wastedReinf > 0) {
      warnings.push(`DR caps at 2× largest slot's base DR (${drCap}). ${wastedReinf} reinforcement step(s) add cost but no DR.`);
    }
    if (b.expansions > 0 && SIZE_ORD[b.expandSize] > SIZE_ORD[largest]) {
      warnings.push(`Expansion slot must be ≤ largest bag slot (${eq.storageSlots[largest].name}).`);
    }

    return {
      empty: false, dr, hp, wt: fWt, cost: rawCost, finalCost, tiny, largest,
      drCap, usedReinf, wastedReinf, repairBp: Math.ceil(rawCost * 0.1), warnings,
    };
  }

  function getPackTotals() {
    let usedSlots = 0;
    let itemsKg = 0;
    let itemsBp = 0;
    let totalQty = 0;
    for (const it of state.bagItems) {
      const q = Math.max(1, Number(it.qty) || 1);
      usedSlots += (Number(it.slots) || 0) * q;
      itemsKg += (Number(it.weightKg) || 0) * q;
      if (it.costBp > 0) itemsBp += it.costBp * q;
      totalQty += q;
    }
    return { usedSlots, itemsKg: Number(itemsKg.toFixed(2)), itemsBp, totalQty };
  }

  function addItemToPack(item) {
    const existing = state.bagItems.find((x) => x.name === item.name);
    if (existing) {
      existing.qty = (existing.qty || 1) + 1;
    } else {
      state.bagItems.push({
        name: item.name,
        size: item.size || 'S',
        slots: TINY_EQ[item.size] || 4,
        weightKg: Number(item.weightKg) || 0,
        costBp: Number(item.costBp) || 0,
        qty: 1,
      });
    }
    persist();
    updateTopBar();
  }

  function updateTopBar() {
    const bar = root.querySelector('#eq-enc-badge');
    if (!bar) return;
    const armour = calcArmourTotals();
    const bagCalc = calcCustomBag();
    const pack = getPackTotals();
    const totalGearKg = Number((armour.totalWeight + bagCalc.wt + pack.itemsKg).toFixed(2));
    const enc = calcEncumbrance(state.st, totalGearKg);
    bar.className = `badge ${enc.level >= 3 ? 'danger' : enc.level >= 1 ? 'warn' : 'ok'}`;
    bar.textContent = `Total Kit: ${totalGearKg} kg · ${enc.name} (Dodge ${enc.dodgeMod})`;
    const packCount = root.querySelector('#eq-pack-count');
    if (packCount) packCount.textContent = String(pack.totalQty);
  }

  // =========================================================================
  // TAB 1: ARMOUR BUILDER & 8-ZONE DR ANATOMY + POL'S HEADGEAR WORKSHOP
  // =========================================================================
  function renderBodyDoll(byId) {
    const z = (id) => byId[id]?.drMain ?? 0;
    const lbl = (id) => byId[id]?.drDisplay ?? '0';
    const cls = (id) => `body-zone ${state.activeZone === id ? 'is-active' : ''}`;
    return `
      <div class="body-svg-wrap">
        <div class="eyebrow" style="margin-bottom:0.35rem;">8-Zone DR Anatomy</div>
        <svg viewBox="0 0 200 326" width="192" height="312">
          <!-- Head -->
          <circle cx="100" cy="34" r="21" class="${cls('head')}" data-zone="head" fill="${drFill(z('head'))}" stroke="#8c7a5b" stroke-width="1.2"/>
          <text x="100" y="38" text-anchor="middle" font-size="10.5" font-weight="700" fill="#f5efe2" pointer-events="none">${esc(lbl('head'))}</text>
          <!-- Neck -->
          <rect x="89" y="57" width="22" height="14" rx="2" class="${cls('neck')}" data-zone="neck" fill="${drFill(z('neck'))}" stroke="#8c7a5b" stroke-width="1.1"/>
          <text x="100" y="68" text-anchor="middle" font-size="8.8" font-weight="700" fill="#f5efe2" pointer-events="none">${esc(lbl('neck'))}</text>
          <!-- Torso -->
          <path d="M68,74 L132,74 L126,154 L74,154 Z" class="${cls('torso')}" data-zone="torso" fill="${drFill(z('torso'))}" stroke="#8c7a5b" stroke-width="1.2"/>
          <text x="100" y="118" text-anchor="middle" font-size="12.5" font-weight="700" fill="#f5efe2" pointer-events="none">DR ${esc(lbl('torso'))}</text>
          <!-- Groin -->
          <polygon points="75,156 125,156 112,176 88,176" class="${cls('groin')}" data-zone="groin" fill="${drFill(z('groin'))}" stroke="#8c7a5b" stroke-width="1.1"/>
          <text x="100" y="169" text-anchor="middle" font-size="8.5" font-weight="700" fill="#f5efe2" pointer-events="none">${esc(lbl('groin'))}</text>
          <!-- Arms -->
          <rect x="42" y="76" width="22" height="74" rx="5" class="${cls('arms')}" data-zone="arms" fill="${drFill(z('arms'))}" stroke="#8c7a5b" stroke-width="1.1"/>
          <rect x="136" y="76" width="22" height="74" rx="5" class="${cls('arms')}" data-zone="arms" fill="${drFill(z('arms'))}" stroke="#8c7a5b" stroke-width="1.1"/>
          <text x="53" y="116" text-anchor="middle" font-size="9.5" font-weight="700" fill="#f5efe2" pointer-events="none">${esc(lbl('arms'))}</text>
          <text x="147" y="116" text-anchor="middle" font-size="9.5" font-weight="700" fill="#f5efe2" pointer-events="none">${esc(lbl('arms'))}</text>
          <!-- Hands -->
          <circle cx="53" cy="164" r="11" class="${cls('hands')}" data-zone="hands" fill="${drFill(z('hands'))}" stroke="#8c7a5b" stroke-width="1.1"/>
          <circle cx="147" cy="164" r="11" class="${cls('hands')}" data-zone="hands" fill="${drFill(z('hands'))}" stroke="#8c7a5b" stroke-width="1.1"/>
          <text x="53" y="168" text-anchor="middle" font-size="9" font-weight="700" fill="#f5efe2" pointer-events="none">${esc(lbl('hands'))}</text>
          <text x="147" y="168" text-anchor="middle" font-size="9" font-weight="700" fill="#f5efe2" pointer-events="none">${esc(lbl('hands'))}</text>
          <!-- Legs -->
          <rect x="74" y="180" width="23" height="100" rx="4" class="${cls('legs')}" data-zone="legs" fill="${drFill(z('legs'))}" stroke="#8c7a5b" stroke-width="1.2"/>
          <rect x="103" y="180" width="23" height="100" rx="4" class="${cls('legs')}" data-zone="legs" fill="${drFill(z('legs'))}" stroke="#8c7a5b" stroke-width="1.2"/>
          <text x="85.5" y="232" text-anchor="middle" font-size="10.5" font-weight="700" fill="#f5efe2" pointer-events="none">${esc(lbl('legs'))}</text>
          <text x="114.5" y="232" text-anchor="middle" font-size="10.5" font-weight="700" fill="#f5efe2" pointer-events="none">${esc(lbl('legs'))}</text>
          <!-- Feet -->
          <rect x="70" y="284" width="27" height="18" rx="3" class="${cls('feet')}" data-zone="feet" fill="${drFill(z('feet'))}" stroke="#8c7a5b" stroke-width="1.1"/>
          <rect x="103" y="284" width="27" height="18" rx="3" class="${cls('feet')}" data-zone="feet" fill="${drFill(z('feet'))}" stroke="#8c7a5b" stroke-width="1.1"/>
          <text x="83.5" y="297" text-anchor="middle" font-size="9" font-weight="700" fill="#f5efe2" pointer-events="none">${esc(lbl('feet'))}</text>
          <text x="116.5" y="297" text-anchor="middle" font-size="9" font-weight="700" fill="#f5efe2" pointer-events="none">${esc(lbl('feet'))}</text>
        </svg>
        <div class="muted" style="font-size:0.72rem; margin-top:0.25rem; text-align:center;">Click any zone to highlight</div>
      </div>
    `;
  }

  function renderArmorOptions(selectedId, flexOnly = false) {
    const pool = flexOnly ? eq.armorTypes.filter((a) => a.flexible) : eq.armorTypes;
    return pool.map((a) => {
      const drTxt = a.id === 'none' ? '0' : (a.drSplit || String(a.dr));
      return `<option value="${a.id}" ${selectedId === a.id ? 'selected' : ''}>${a.id === 'none' ? '— Unarmored —' : `TL${a.tl} · ${esc(a.name)} (DR ${drTxt})`}</option>`;
    }).join('');
  }

  function renderArmourView(stage) {
    const armour = calcArmourTotals();
    const coins = bpToCoins(armour.totalCostBp);
    const hg = state.headgear;
    const hType = eq.helmetTypes.find((h) => h.id === hg.helmetId) || eq.helmetTypes[0];

    stage.innerHTML = `
      <div class="stack">
        <div class="grid-sidebar">
          ${renderBodyDoll(armour.byId)}

          <div class="stack">
            <!-- BODY ARMOUR TABLE (ALL 31 ARMOURS + SPLIT-DR + GROIN) -->
            <div class="card card-itrax stack">
              <div class="card-header">
                <div>
                  <h3>Body Armour Builder (31 Canonical TL0–TL4 Armours)</h3>
                  <div class="muted">Inner layer must be flexible (*) &amp; concealable · Layering adds DR &amp; imposes −1 DX (except head).</div>
                </div>
                <div class="row" style="gap:0.35rem;">
                  <span class="badge">Wt: ${armour.totalWeight} kg</span>
                  <span class="badge warn">${armour.totalCostBp} bp (${coins.gp}g ${coins.sp}s ${coins.bp}b)</span>
                  <span class="badge">Don: ${armour.totalDonTime}s</span>
                  <button class="sm accent" id="btn-copy-armour">Copy Block</button>
                </div>
              </div>

              <div class="row" style="gap:0.38rem; flex-wrap:wrap;">
                ${armour.layeredPenalty ? `<span class="badge warn">Layered Armour: −1 DX</span>` : `<span class="badge ok">No Layering DX Penalty</span>`}
                ${armour.reactionPenalty < 0 ? `<span class="badge warn">Non-Combat Reaction: ${armour.reactionPenalty}</span>` : `<span class="badge ok">No Rigid Reaction Penalty</span>`}
                ${armour.disadvantages.length ? `<span class="badge danger">Helmet Disads: ${esc(armour.disadvantages.join(', '))}</span>` : ''}
              </div>

              <div class="table-wrap">
                <table>
                  <thead><tr><th>Location</th><th>Mult</th><th>Outer Layer (31 Armours)</th><th>Inner (Flex*)</th><th>DR (Cut/Other)</th><th>Wt</th><th>bp</th><th>Don</th></tr></thead>
                  <tbody>
                    ${armour.rows.map((r) => `
                      <tr class="${state.activeZone === r.loc.id ? 'is-highlighted' : ''}" data-arm-row="${r.loc.id}">
                        <td><strong>${esc(r.loc.name)}</strong></td>
                        <td class="mono muted">${Math.round(r.loc.mult * 100)}%</td>
                        <td>
                          <select data-arm-loc="${r.loc.id}" data-arm-slot="outer" style="max-width:195px; width:100%;">
                            ${renderArmorOptions(r.outer.id, false)}
                          </select>
                        </td>
                        <td>
                          <select data-arm-loc="${r.loc.id}" data-arm-slot="inner" style="max-width:155px; width:100%;">
                            ${renderArmorOptions(r.inner.id, true)}
                          </select>
                        </td>
                        <td class="mono"><strong style="color:var(--gold-bright);">${esc(r.drDisplay)}</strong></td>
                        <td class="mono">${r.wt}</td>
                        <td class="mono">${r.cost}</td>
                        <td class="mono muted">${r.donSec}s</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>

            <!-- POL'S HEADGEAR & FACE PROTECTION WORKSHOP -->
            <div class="card card-rakmond stack ${state.activeZone === 'head' ? 'is-highlighted' : ''}">
              <div class="card-header">
                <div>
                  <h3>Headgear &amp; Face Protection Workshop</h3>
                  <div class="muted">${esc(armour.byId.head.summary)} · Covers: <strong>${esc(armour.byId.head.locations)}</strong> · Face: <strong>${esc(armour.byId.head.faceCoverage)}</strong></div>
                </div>
                <div class="row" style="gap:0.35rem;">
                  <span class="badge warn">DR ${esc(armour.byId.head.drDisplay)}</span>
                  <span class="badge">${armour.byId.head.wt} kg · ${armour.byId.head.cost} bp</span>
                </div>
              </div>

              <div class="grid-2">
                <label class="field">Base Helmet Material
                  <select id="hg-base">${renderArmorOptions(hg.baseArmorId, false)}</select>
                </label>
                <label class="field">Helmet Type
                  <select id="hg-type">
                    ${eq.helmetTypes.map((h) => `<option value="${h.id}" ${hg.helmetId === h.id ? 'selected' : ''}>${esc(h.name)} — ×${h.mult.toFixed(2)} (${esc(h.locations)})</option>`).join('')}
                  </select>
                </label>
              </div>

              <div class="row space-between" style="flex-wrap:wrap; gap:0.5rem;">
                <label class="row" style="font-size:0.82rem;">
                  <input type="checkbox" id="hg-pad" ${hg.padded ? 'checked' : ''} ${hType.id === 'greathelm' ? 'disabled' : ''} />
                  Add Cloth Padding (+1 DR${hType.paddingCost ? `, +${hType.paddingCost} bp, +${hType.paddingWt} kg` : ''})
                </label>
                ${armour.byId.head.note ? `<span class="muted" style="font-size:0.78rem;">${esc(armour.byId.head.note)}</span>` : ''}
              </div>

              ${!hType.noFaceMods && hType.id !== 'none' ? `
                <div class="inline-panel stack" style="gap:0.4rem;">
                  <div class="eyebrow">Face Protection Additions (Visor replaces individual pieces)</div>
                  <div class="row" style="gap:0.38rem;">
                    ${eq.faceMods.map((fm) => {
                      const on = (hg.faceMods || []).includes(fm.id);
                      return `<button class="sm ${on ? 'accent' : ''}" data-facemod="${fm.id}" title="${esc(fm.coverage)}">${esc(fm.name)} (+${Math.round(fm.mult * 100)}%)</button>`;
                    }).join('')}
                  </div>
                </div>
              ` : ''}
            </div>
          </div>
        </div>
      </div>
    `;

    stage.querySelectorAll('[data-zone],[data-arm-row]').forEach((el) => {
      el.addEventListener('click', () => { state.activeZone = el.dataset.zone || el.dataset.armRow; renderView(); });
    });
    stage.querySelectorAll('[data-arm-loc]').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        e.stopPropagation();
        state.activeZone = sel.dataset.armLoc;
        state.loadout[sel.dataset.armLoc][sel.dataset.armSlot] = sel.value;
        persist();
        updateTopBar();
        renderView();
      });
    });
    stage.querySelector('#hg-base')?.addEventListener('change', (e) => { state.headgear.baseArmorId = e.target.value; persist(); updateTopBar(); renderView(); });
    stage.querySelector('#hg-type')?.addEventListener('change', (e) => { state.headgear.helmetId = e.target.value; persist(); updateTopBar(); renderView(); });
    stage.querySelector('#hg-pad')?.addEventListener('change', (e) => { state.headgear.padded = e.target.checked; persist(); updateTopBar(); renderView(); });
    stage.querySelectorAll('[data-facemod]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.facemod;
        if (id === 'visor') {
          state.headgear.faceMods = state.headgear.faceMods.includes('visor') ? [] : ['visor'];
        } else {
          let next = (state.headgear.faceMods || []).filter((x) => x !== 'visor');
          if (next.includes(id)) next = next.filter((x) => x !== id);
          else next.push(id);
          state.headgear.faceMods = next;
        }
        persist();
        updateTopBar();
        renderView();
      });
    });

    stage.querySelector('#btn-copy-armour')?.addEventListener('click', () => {
      const lines = [
        `Hildarar Armour Loadout (${armour.totalCostBp} bp, ${armour.totalWeight} kg, Don ${armour.totalDonTime}s)`,
        `Head: ${armour.byId.head.summary} — DR ${armour.byId.head.drDisplay} (Face: ${armour.byId.head.faceCoverage})`,
        ...armour.rows.filter((r) => r.drMain > 0).map((r) => `${r.loc.name}: ${r.outer.name}${r.inner.id !== 'none' ? ' / ' + r.inner.name : ''} — DR ${r.drDisplay} (${r.wt} kg)`),
        armour.layeredPenalty ? 'Penalty: −1 DX (layered)' : 'Penalty: None',
        armour.disadvantages.length ? `Disadvantages: ${armour.disadvantages.join(', ')}` : '',
      ].filter(Boolean);
      navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
      host.toast('Copied armour loadout record!', 'ok');
    });
  }

  // =========================================================================
  // TAB 2: POL'S 4-STEP CUSTOM STORAGE CRAFTER + ACTIVE TRAVELLING PACK
  // =========================================================================
  function renderBagsView(stage) {
    const b = state.bag;
    const bagCalc = calcCustomBag();
    const pack = getPackTotals();
    const pct = bagCalc.tiny > 0 ? Math.min(100, Math.round((pack.usedSlots / bagCalc.tiny) * 100)) : 0;
    const over = !bagCalc.empty && pack.usedSlots > bagCalc.tiny;
    const palette = ['#c8aa6e', '#1da6bd', '#43a36d', '#9b7ee0', '#c94b36'];

    stage.innerHTML = `
      <div class="stack">
        <div class="grid-2" style="align-items:start;">
          <!-- LEFT: POL'S 4-STEP CUSTOM STORAGE CRAFTER -->
          <div class="card card-rakmond stack">
            <div class="card-header">
              <div>
                <h3>Pol's 4-Step Custom Storage Workshop</h3>
                <div class="muted">Load any premade bag or craft from scratch · HP &amp; DR derive from the largest slot.</div>
              </div>
              <button class="sm accent" id="btn-copy-bag">Copy Bag Sheet</button>
            </div>

            <div class="grid-2">
              <label class="field">Begin From a Known Bag
                <select id="bg-preset">
                  <option value="">Blank Workbench (Build from scratch)</option>
                  ${eq.premadeBags.map((pb) => `<option value="${pb.id}" ${b.presetId === pb.id ? 'selected' : ''}>${esc(pb.name)} (${pb.costBp} bp · ${pb.capacity} tiny)</option>`).join('')}
                </select>
              </label>
              <label class="field">Container Name
                <input id="bg-name" value="${esc(b.name)}" />
              </label>
            </div>

            <!-- STEP I: SLOTS -->
            <div class="inline-panel stack" style="gap:0.45rem;">
              <div class="row space-between">
                <span class="eyebrow">I. Slots (Add &amp; Tag Compartments)</span>
                <div class="row" style="gap:0.25rem;">
                  <button class="sm primary" data-add-slot="S">+ S (4)</button>
                  <button class="sm primary" data-add-slot="M">+ M (16)</button>
                  <button class="sm primary" data-add-slot="L">+ L (64)</button>
                  <button class="sm primary" data-add-slot="H">+ H (256)</button>
                </div>
              </div>

              <div class="row" style="gap:0.35rem;">
                ${b.slots.map((s) => `
                  <div class="eq-slot-chip tag-${s.tag}">
                    <strong>${s.size}</strong>
                    <select data-slot-tag="${s.id}" style="min-height:22px; padding:0.05rem 0.25rem; font-size:0.74rem;">
                      <option value="main" ${s.tag === 'main' ? 'selected' : ''}>comp.</option>
                      <option value="attached" ${s.tag === 'attached' ? 'selected' : ''}>att</option>
                      <option value="hidden" ${s.tag === 'hidden' ? 'selected' : ''}>hidden</option>
                      <option value="strap" ${s.tag === 'strap' ? 'selected' : ''}>strap</option>
                    </select>
                    <button class="sm" data-rm-slot="${s.id}" style="min-height:20px; padding:0 5px;">✕</button>
                  </div>
                `).join('') || '<span class="muted" style="font-size:0.8rem;">No slots yet — click +S / +M / +L / +H above.</span>'}
                ${Array.from({ length: b.expansions }).map(() => `<div class="eq-slot-chip tag-expansion"><strong>${b.expandSize}</strong> <span>exp.</span></div>`).join('')}
              </div>

              <label class="row" style="font-size:0.78rem;"><input type="checkbox" id="bg-limb" ${b.limb ? 'checked' : ''} /> Worn on a limb (thigh / forearm — 1 Small slot max)</label>
            </div>

            <!-- STEP II & III: MATERIAL & COMPLEXITY -->
            <div class="grid-2">
              <label class="field">II. Material
                <select id="bg-mat">
                  ${eq.storageMaterials.map((m) => `<option value="${m.id}" ${b.material === m.id ? 'selected' : ''}>${esc(m.name)} (×${m.c} bp, ×${m.w} wt, DR+${m.d})</option>`).join('')}
                </select>
              </label>
              <label class="field">III. Complexity
                <select id="bg-comp">
                  ${eq.storageComplexity.map((c) => `<option value="${c.id}" ${b.complexity === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
                </select>
              </label>
            </div>

            <!-- STEP IV: ARTISAN REINFORCE & EXPAND -->
            <div class="inline-panel stack" style="gap:0.4rem;">
              <span class="eyebrow">IV. Artisan Reinforce &amp; Expand</span>
              <div class="row" style="gap:0.45rem; flex-wrap:wrap;">
                <label class="field">Reinforce (+1 DR)<input id="bg-reinf" type="number" min="0" max="6" value="${b.reinforce}" style="width:58px;" /></label>
                <label class="field">Expansions<input id="bg-exp" type="number" min="0" max="6" value="${b.expansions}" style="width:58px;" /></label>
                <label class="field">Exp. Size
                  <select id="bg-expsz">${['S', 'M', 'L', 'H'].map((z) => `<option ${b.expandSize === z ? 'selected' : ''}>${z}</option>`).join('')}</select>
                </label>
                <label class="field">Artisan MoS (−10%/pt)<input id="bg-mos" type="number" min="0" max="5" value="${b.artisanMos}" style="width:66px;" /></label>
              </div>
            </div>

            <div class="stat-grid">
              <div class="stat-box"><div class="lbl">Bag DR</div><div class="val">${bagCalc.dr}</div></div>
              <div class="stat-box"><div class="lbl">Bag HP</div><div class="val">${bagCalc.hp}</div></div>
              <div class="stat-box"><div class="lbl">Tiny Cap</div><div class="val">${bagCalc.tiny}</div></div>
              <div class="stat-box"><div class="lbl">Cost / Wt</div><div class="val" style="font-size:0.95rem; color:var(--gold-bright);">${bagCalc.finalCost} bp · ${bagCalc.wt} kg</div></div>
            </div>

            <div class="muted" style="font-size:0.78rem;">Repair: <strong>${bagCalc.repairBp || 1} bp</strong> restores 1 HP. At 0 HP the storage is destroyed and spills.</div>
            ${bagCalc.warnings.map((w) => `<div class="alert warn" style="font-size:0.8rem;">⚑ ${esc(w)}</div>`).join('')}
          </div>

          <!-- RIGHT: TRAVELLING PACK + READY MANEUVERS -->
          <div class="stack">
            <div class="card card-hakkak stack">
              <div class="card-header">
                <div>
                  <h3>Travelling Pack Contents</h3>
                  <div class="muted">Add items from Tab III (144-Item Codex) or pack custom gear below.</div>
                </div>
                <span class="badge ${over ? 'danger' : 'ok'}">${pack.usedSlots} / ${bagCalc.tiny} Tiny Spots</span>
              </div>

              <div class="meter-bar" style="height:14px; display:flex;">
                ${state.bagItems.map((it, idx) => {
                  const totalS = (Number(it.slots) || 0) * (Number(it.qty) || 1);
                  const w = bagCalc.tiny > 0 ? Math.min(100, (totalS / bagCalc.tiny) * 100) : 0;
                  return `<div title="${esc(it.name)} ×${it.qty || 1} (${totalS} tiny)" style="width:${w}%; height:100%; background:${over ? 'var(--cinnabar-bright)' : palette[idx % palette.length]}; border-right:1px solid #0c141d;"></div>`;
                }).join('')}
              </div>
              <div class="row space-between" style="font-size:0.78rem;">
                <span class="${over ? 'danger' : 'muted'}">${over ? `Overstuffed by ${pack.usedSlots - bagCalc.tiny} Tiny spots!` : `Packing density: ${pct}% (${Math.max(0, bagCalc.tiny - pack.usedSlots)} Tiny free)`}</span>
                <span class="mono">Contents: <strong>${pack.itemsKg} kg</strong> · <strong>${pack.itemsBp} bp</strong></span>
              </div>

              <div class="row" style="gap:0.35rem;">
                <input id="inp-item-name" placeholder="Custom item (e.g. Blackroot, Torch)..." style="flex:1;" />
                <select id="inp-item-size">${['T', 'S', 'M', 'L', 'H'].map((z) => `<option value="${z}">${z} (${TINY_EQ[z]})</option>`).join('')}</select>
                <input id="inp-item-wt" type="number" step="0.1" value="0.5" style="width:58px;" title="kg" />
                <button class="sm primary" id="btn-add-item">+ Pack</button>
              </div>

              <div class="table-wrap">
                <table>
                  <thead><tr><th>Item</th><th>Size</th><th>Qty</th><th>Wt</th><th></th></tr></thead>
                  <tbody>
                    ${state.bagItems.map((it, i) => `
                      <tr>
                        <td><strong>${esc(it.name)}</strong></td>
                        <td class="mono">${esc(it.size || 'S')} (${(it.slots || 4) * (it.qty || 1)})</td>
                        <td style="white-space:nowrap;">
                          <button class="sm" data-qty-d="${i}:-1" style="min-height:20px; padding:0 5px;">−</button>
                          <span class="mono" style="margin:0 4px;">${it.qty || 1}</span>
                          <button class="sm" data-qty-d="${i}:1" style="min-height:20px; padding:0 5px;">+</button>
                        </td>
                        <td class="mono">${((it.weightKg || 0) * (it.qty || 1)).toFixed(2)}</td>
                        <td><button class="sm danger" data-del-item="${i}" style="min-height:20px; padding:0 5px;">✕</button></td>
                      </tr>
                    `).join('') || `<tr><td colspan="5" class="muted" style="text-align:center;">Pack is empty.</td></tr>`}
                  </tbody>
                </table>
              </div>
              <div class="row space-between">
                <button class="sm accent" id="btn-copy-pack">Copy Pack Record</button>
                <button class="sm" id="btn-open-codex">Browse 144-Item Codex →</button>
              </div>
            </div>

            <details class="codex-fold">
              <summary>Getting at Your Gear (Ready Maneuvers Reference)</summary>
              <div class="codex-fold-body stack" style="gap:0.5rem;">
                <div class="table-wrap">
                  <table>
                    <thead><tr><th>Source</th><th>Ready Turns</th></tr></thead>
                    <tbody>
                      ${(eq.readyManeuvers || []).map((rm) => `<tr><td>${esc(rm.source)}</td><td class="mono"><strong>${esc(rm.ready)}</strong></td></tr>`).join('')}
                    </tbody>
                  </table>
                </div>
                <div class="muted" style="font-size:0.76rem;">Fast-Draw reduces a weapon, arrow, or single small item by 1 (min 1; Crit = free). Never for items packed inside a bag.</div>
              </div>
            </details>
          </div>
        </div>
      </div>
    `;

    stage.querySelector('#bg-preset')?.addEventListener('change', (e) => {
      const id = e.target.value;
      if (!id) {
        state.bag = { ...state.bag, presetId: '', name: 'Custom Storage', slots: [], material: 'leather', complexity: 'simple', limb: false, reinforce: 0, expansions: 0 };
      } else {
        const p = eq.premadeBags.find((x) => x.id === id);
        if (p) {
          state.bag = {
            ...state.bag,
            presetId: p.id,
            name: p.name,
            slots: (p.slots || []).map(([size, tag]) => ({ id: ++nextSlotUid, size, tag })),
            material: p.mat || 'leather',
            complexity: p.comp || 'simple',
            limb: Boolean(p.limb),
            reinforce: 0,
            expansions: 0,
          };
        }
      }
      persist();
      updateTopBar();
      renderView();
    });

    stage.querySelector('#bg-name')?.addEventListener('input', (e) => { state.bag.name = e.target.value; persist(); });
    stage.querySelectorAll('[data-add-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.bag.slots.push({ id: ++nextSlotUid, size: btn.dataset.addSlot, tag: 'main' });
        persist();
        updateTopBar();
        renderView();
      });
    });
    stage.querySelectorAll('[data-slot-tag]').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        const s = state.bag.slots.find((x) => x.id === Number(sel.dataset.slotTag));
        if (s) s.tag = e.target.value;
        persist();
        renderView();
      });
    });
    stage.querySelectorAll('[data-rm-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.bag.slots = state.bag.slots.filter((x) => x.id !== Number(btn.dataset.rmSlot));
        persist();
        updateTopBar();
        renderView();
      });
    });
    stage.querySelector('#bg-limb')?.addEventListener('change', (e) => { state.bag.limb = e.target.checked; persist(); renderView(); });
    stage.querySelector('#bg-mat')?.addEventListener('change', (e) => { state.bag.material = e.target.value; persist(); updateTopBar(); renderView(); });
    stage.querySelector('#bg-comp')?.addEventListener('change', (e) => { state.bag.complexity = e.target.value; persist(); updateTopBar(); renderView(); });
    stage.querySelector('#bg-reinf')?.addEventListener('change', (e) => { state.bag.reinforce = Math.max(0, Number(e.target.value) || 0); persist(); updateTopBar(); renderView(); });
    stage.querySelector('#bg-exp')?.addEventListener('change', (e) => { state.bag.expansions = Math.max(0, Number(e.target.value) || 0); persist(); updateTopBar(); renderView(); });
    stage.querySelector('#bg-expsz')?.addEventListener('change', (e) => { state.bag.expandSize = e.target.value; persist(); renderView(); });
    stage.querySelector('#bg-mos')?.addEventListener('change', (e) => { state.bag.artisanMos = Math.max(0, Number(e.target.value) || 0); persist(); renderView(); });

    stage.querySelector('#btn-add-item')?.addEventListener('click', () => {
      const name = stage.querySelector('#inp-item-name')?.value.trim();
      if (!name) return;
      const sz = stage.querySelector('#inp-item-size').value;
      addItemToPack({ name, size: sz, weightKg: Number(stage.querySelector('#inp-item-wt').value) || 0.2, costBp: 0 });
      renderView();
    });
    stage.querySelectorAll('[data-qty-d]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [idx, d] = btn.dataset.qtyD.split(':').map(Number);
        const it = state.bagItems[idx];
        if (!it) return;
        it.qty = (it.qty || 1) + d;
        if (it.qty <= 0) state.bagItems.splice(idx, 1);
        persist();
        updateTopBar();
        renderView();
      });
    });
    stage.querySelectorAll('[data-del-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.bagItems.splice(Number(btn.dataset.delItem), 1);
        persist();
        updateTopBar();
        renderView();
      });
    });
    stage.querySelector('#btn-open-codex')?.addEventListener('click', () => { state.subTab = 'codex'; renderView(); });
    stage.querySelector('#btn-copy-bag')?.addEventListener('click', () => {
      const slotDesc = b.slots.map((s) => `${s.size}${s.tag !== 'main' ? ` (${s.tag})` : ''}`).join(', ');
      const txt = `${b.name}\nSlots: ${slotDesc}${b.expansions ? ` + ${b.expansions}×${b.expandSize} exp.` : ''}\nDR ${bagCalc.dr} | HP ${bagCalc.hp} | Capacity ${bagCalc.tiny} Tiny | ${bagCalc.wt} kg empty | ${bagCalc.finalCost} bp`;
      navigator.clipboard?.writeText(txt).catch(() => {});
      host.toast('Copied custom bag record!', 'ok');
    });
    stage.querySelector('#btn-copy-pack')?.addEventListener('click', () => {
      const lines = [`Travelling Pack (${b.name})`, ...state.bagItems.map((it) => `- ${it.qty || 1}× ${it.name} (${it.size}) — ${((it.weightKg || 0) * (it.qty || 1)).toFixed(2)} kg`), `Total: ${pack.itemsKg} kg · ${pack.usedSlots}/${bagCalc.tiny} Tiny · ${pack.itemsBp} bp`];
      navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
      host.toast('Copied travelling pack record!', 'ok');
    });
  }

  // =========================================================================
  // TAB 3: POL'S 144-ITEM SEARCHABLE EQUIPMENT CODEX (ZERO FOCUS LOSS!)
  // =========================================================================
  function renderCodexRows() {
    const tbody = root.querySelector('#cx-tbody');
    const countEl = root.querySelector('#cx-count');
    if (!tbody) return;
    const q = state.codexSearch.trim().toLowerCase();
    const list = (eq.codexItems || []).filter((it) => {
      if (state.codexCat !== 'All' && it.cat !== state.codexCat) return false;
      if (state.codexSize !== 'All' && it.size !== state.codexSize) return false;
      if (q && !`${it.name} ${it.cat} ${it.sub} ${it.notes}`.toLowerCase().includes(q)) return false;
      return true;
    });

    list.sort((a, b) => {
      if (state.codexSort === 'cost') return a.costBp - b.costBp;
      if (state.codexSort === 'wt') return a.weightKg - b.weightKg;
      if (state.codexSort === 'tl') return a.tl - b.tl;
      if (state.codexSort === 'size') return (SIZE_ORD[a.size] ?? 9) - (SIZE_ORD[b.size] ?? 9);
      return a.name.localeCompare(b.name);
    });

    if (countEl) countEl.textContent = `${list.length} / ${(eq.codexItems || []).length} items`;

    tbody.innerHTML = list.map((it) => {
      const packed = state.bagItems.find((x) => x.name === it.name);
      const costStr = it.costBp === -2 ? '◆ Artifact' : it.costBp === -1 ? 'TL×100 bp' : `${it.costBp} bp`;
      const wtStr = it.weightKg > 0 ? `${it.weightKg.toFixed(2)} kg` : 'neg.';
      return `
        <tr>
          <td><button class="sm ${packed ? 'accent' : 'primary'}" data-pack-codex="${esc(it.name)}">${packed ? `+ (${packed.qty})` : '+ Pack'}</button></td>
          <td><strong>${esc(it.name)}</strong></td>
          <td><span class="badge">${esc(it.cat)}</span> <span class="muted" style="font-size:0.75rem;">${esc(it.sub)}</span></td>
          <td class="mono">TL${it.tl}</td>
          <td class="mono">LC${it.lc}</td>
          <td class="mono">${costStr}</td>
          <td class="mono">${wtStr}</td>
          <td class="mono">${esc(it.size)} (${TINY_EQ[it.size] || 0})</td>
          <td class="muted" style="font-size:0.8rem;">${esc(it.notes)}</td>
        </tr>
      `;
    }).join('') || `<tr><td colspan="9" class="muted" style="text-align:center;">No items match your filter.</td></tr>`;

    tbody.querySelectorAll('[data-pack-codex]').forEach((b) => {
      b.addEventListener('click', () => {
        const it = (eq.codexItems || []).find((x) => x.name === b.dataset.packCodex);
        if (!it) return;
        addItemToPack(it);
        host.toast(`Packed <strong>${esc(it.name)}</strong> into ${esc(state.bag.name)}.`, 'ok');
        renderCodexRows();
      });
    });
  }

  function renderCodexView(stage) {
    const cats = ['All', ...new Set((eq.codexItems || []).map((i) => i.cat))];
    stage.innerHTML = `
      <div class="card card-rakmond stack">
        <div class="card-header">
          <div>
            <h3>Hildarar Equipment Codex (144 Canonical Items)</h3>
            <div class="muted">Restored from Pol's <code>hildarar-bag-builder_deff.html</code> · Click <strong>+ Pack</strong> to add straight to your Travelling Pack.</div>
          </div>
          <span class="badge" id="cx-count"></span>
        </div>

        <div class="row" style="gap:0.45rem; flex-wrap:wrap;">
          <input id="cx-search" value="${esc(state.codexSearch)}" placeholder="Search weapon, lantern, rope, herb, kit, artifact..." style="flex:1; min-width:220px;" />
          <select id="cx-size">
            <option value="All" ${state.codexSize === 'All' ? 'selected' : ''}>Size: All</option>
            ${['T', 'S', 'M', 'L', 'H'].map((z) => `<option value="${z}" ${state.codexSize === z ? 'selected' : ''}>Size: ${z} (${TINY_EQ[z]})</option>`).join('')}
          </select>
          <select id="cx-sort">
            <option value="name" ${state.codexSort === 'name' ? 'selected' : ''}>Sort: Name</option>
            <option value="cost" ${state.codexSort === 'cost' ? 'selected' : ''}>Sort: Cost</option>
            <option value="wt" ${state.codexSort === 'wt' ? 'selected' : ''}>Sort: Weight</option>
            <option value="size" ${state.codexSort === 'size' ? 'selected' : ''}>Sort: Size</option>
            <option value="tl" ${state.codexSort === 'tl' ? 'selected' : ''}>Sort: TL</option>
          </select>
        </div>

        <div class="row" style="gap:0.3rem;">
          ${cats.map((c) => `<button class="sm ${state.codexCat === c ? 'primary' : ''}" data-cx-cat="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>

        <div class="table-wrap">
          <table>
            <thead><tr><th>Pack</th><th>Item</th><th>Category</th><th>TL</th><th>LC</th><th>Cost</th><th>Weight</th><th>Size (Tiny)</th><th>Notes</th></tr></thead>
            <tbody id="cx-tbody"></tbody>
          </table>
        </div>
      </div>
    `;

    renderCodexRows();

    stage.querySelector('#cx-search')?.addEventListener('input', (e) => { state.codexSearch = e.target.value; renderCodexRows(); });
    stage.querySelector('#cx-size')?.addEventListener('change', (e) => { state.codexSize = e.target.value; renderCodexRows(); });
    stage.querySelector('#cx-sort')?.addEventListener('change', (e) => { state.codexSort = e.target.value; renderCodexRows(); });
    stage.querySelectorAll('[data-cx-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        state.codexCat = b.dataset.cxCat;
        stage.querySelectorAll('[data-cx-cat]').forEach((x) => x.classList.toggle('primary', x.dataset.cxCat === state.codexCat));
        renderCodexRows();
      });
    });
  }

  // =========================================================================
  // TAB 4: WEAPON QUALITY (TRPG 1.0.0) & 7 PLAYTEST UPGRADES ♦
  // =========================================================================
  function renderWeaponsView(stage) {
    const meleeList = (eq.codexItems || []).filter((i) => i.cat === 'Melee Weapon');
    const baseW = meleeList.find((w) => w.name === state.weaponBaseName) || meleeList[0] || { name: 'Broadsword', costBp: 300, weightKg: 1.5, size: 'M', tl: 2 };
    const qual = (eq.weaponQualities || []).find((q) => q.id === state.weaponQuality) || { id: 'good', name: 'Good', costMult: 1, dmgMod: 0, breakMod: 'Normal', note: '' };

    let costMult = qual.costMult;
    let extraWt = 0;
    if (state.selectedMods.includes('grip')) costMult *= 1.1;
    if (state.selectedMods.includes('tl4_core')) costMult *= 4;
    if (state.selectedMods.includes('handguard')) extraWt += 0.25;
    if (state.selectedMods.includes('round_pommel')) extraWt += 0.2;
    if (state.selectedMods.includes('extra_range')) extraWt += 0.5;

    const finalCost = Math.round(baseW.costBp * costMult);
    const finalWt = Number((baseW.weightKg + extraWt).toFixed(2));
    const coins = bpToCoins(finalCost);

    stage.innerHTML = `
      <div class="stack">
        <div class="card card-itrax stack">
          <div class="card-header">
            <div>
              <h3>Weapon Smithy — TRPG 1.0.0 Quality &amp; Playtest Mods ♦</h3>
              <div class="muted">Every playtest upgrade carries a grounded drawback so no weapon stacks everything freely.</div>
            </div>
            <div class="row" style="gap:0.35rem;">
              <span class="badge warn">${finalCost} bp (${coins.gp}g ${coins.sp}s ${coins.bp}b)</span>
              <span class="badge">${finalWt} kg</span>
              <button class="sm primary" id="btn-pack-weapon">+ Pack Custom Weapon</button>
              <button class="sm accent" id="btn-copy-weapon">Copy Block</button>
            </div>
          </div>

          <div class="grid-2">
            <label class="field">Base Melee Weapon (from Codex)
              <select id="wp-base">
                ${meleeList.map((w) => `<option value="${esc(w.name)}" ${w.name === baseW.name ? 'selected' : ''}>${esc(w.name)} (TL${w.tl}, ${w.costBp} bp, ${w.weightKg} kg)</option>`).join('')}
              </select>
            </label>
            <label class="field">Forging Quality (TRPG 1.0.0)
              <select id="wp-qual">
                ${(eq.weaponQualities || []).map((q) => `<option value="${q.id}" ${q.id === qual.id ? 'selected' : ''}>${esc(q.name)} (×${q.costMult} bp, ${esc(q.breakMod)}${q.dmgMod ? `, +${q.dmgMod} dmg` : ''})</option>`).join('')}
              </select>
            </label>
          </div>

          <div class="alert" style="font-size:0.86rem;">
            <strong>${esc(qual.name)} ${esc(baseW.name)}</strong> — ${esc(qual.note)}${state.selectedMods.length ? ` · Fitted: <strong>${state.selectedMods.map((id) => eq.weaponUpgrades.find((m) => m.id === id)?.name).filter(Boolean).join(', ')}</strong>` : ''}
          </div>

          <div class="grid-2">
            ${(eq.weaponUpgrades || []).map((m) => {
              const on = state.selectedMods.includes(m.id);
              return `
                <div class="inline-panel" style="border-color:${on ? 'var(--gold)' : 'var(--slate-border)'}; cursor:pointer;" data-toggle-mod="${m.id}">
                  <div class="row space-between">
                    <strong style="color:${on ? 'var(--gold-bright)' : 'var(--text-bone)'};">${esc(m.name)}</strong>
                    <span class="badge ${on ? 'ok' : ''}">${on ? 'Fitted' : 'Click to Fit'}</span>
                  </div>
                  <div style="font-size:0.84rem; margin-top:0.35rem;"><strong style="color:#95d3a4;">Benefit:</strong> ${esc(m.benefit)}</div>
                  <div style="font-size:0.82rem; margin-top:0.18rem;"><strong style="color:#f09585;">Drawback:</strong> ${esc(m.drawback)}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    stage.querySelector('#wp-base')?.addEventListener('change', (e) => { state.weaponBaseName = e.target.value; persist(); renderView(); });
    stage.querySelector('#wp-qual')?.addEventListener('change', (e) => { state.weaponQuality = e.target.value; persist(); renderView(); });
    stage.querySelectorAll('[data-toggle-mod]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.dataset.toggleMod;
        if (state.selectedMods.includes(id)) state.selectedMods = state.selectedMods.filter((x) => x !== id);
        else state.selectedMods.push(id);
        persist();
        renderView();
      });
    });
    stage.querySelector('#btn-pack-weapon')?.addEventListener('click', () => {
      const label = `${qual.id !== 'good' ? qual.name + ' ' : ''}${baseW.name}${state.selectedMods.length ? ` [${state.selectedMods.length} mods]` : ''}`;
      addItemToPack({ name: label, size: baseW.size || 'M', weightKg: finalWt, costBp: finalCost });
      host.toast(`Packed <strong>${esc(label)}</strong> (${finalWt} kg) into ${esc(state.bag.name)}.`, 'ok');
    });
    stage.querySelector('#btn-copy-weapon')?.addEventListener('click', () => {
      const mods = state.selectedMods.map((id) => eq.weaponUpgrades.find((m) => m.id === id)?.name).filter(Boolean);
      const txt = `${qual.name} ${baseW.name} — ${finalCost} bp, ${finalWt} kg${mods.length ? ` | Mods: ${mods.join(', ')}` : ''}`;
      navigator.clipboard?.writeText(txt).catch(() => {});
      host.toast('Copied weapon build!', 'ok');
    });
  }

  // =========================================================================
  // PERSISTENT SHELL
  // =========================================================================
  function renderView() {
    root.querySelectorAll('[data-eqtab]').forEach((b) => {
      b.classList.toggle('primary', b.dataset.eqtab === state.subTab);
    });
    const stage = root.querySelector('#eq-stage');
    if (!stage) return;
    if (state.subTab === 'bags') renderBagsView(stage);
    else if (state.subTab === 'codex') renderCodexView(stage);
    else if (state.subTab === 'weapons') renderWeaponsView(stage);
    else renderArmourView(stage);
    updateTopBar();
  }

  function renderShell() {
    const survs = host.loadSurvivors();
    root.innerHTML = `
      <div class="stack">
        <div class="folio-header">
          <div>
            <div class="eyebrow">Folio VII · TRPG 1.0.0 Kit &amp; Quartermaster</div>
            <h2>Armour, Custom Storage, Codex &amp; Weapon Mods</h2>
          </div>
          <span class="badge warn">31 Armours · Custom Bags · 144 Items</span>
        </div>

        <div class="card card-hakkak">
          <div class="row space-between" style="flex-wrap:wrap; gap:0.5rem;">
            <div class="row" style="gap:0.45rem;">
              <label class="row" style="font-size:0.82rem;">Link Survivor:
                <select id="eq-surv">
                  <option value="">Custom ST</option>
                  ${survs.map((s) => `<option value="${s.id}" ${state.selectedSurvId === s.id ? 'selected' : ''}>${esc(s.identity.name)} (ST ${s.attributes.ST})</option>`).join('')}
                </select>
              </label>
              <label class="row" style="font-size:0.82rem;">ST <input id="eq-st" type="number" value="${state.st}" style="width:58px;" /></label>
            </div>
            <div class="row" style="gap:0.4rem;">
              <span class="badge" id="eq-enc-badge">Calculating...</span>
              <button class="sm accent" id="btn-sync-weight">Sync Weight to Sheet</button>
            </div>
          </div>
        </div>

        <div class="row space-between ct-subnav">
          <div class="row" style="gap:0.38rem;">
            <button class="sm ${state.subTab === 'armour' ? 'primary' : ''}" data-eqtab="armour">I. Armour &amp; Headgear (31)</button>
            <button class="sm ${state.subTab === 'bags' ? 'primary' : ''}" data-eqtab="bags">II. Custom Bag &amp; Pack (<span id="eq-pack-count">0</span>)</button>
            <button class="sm ${state.subTab === 'codex' ? 'primary' : ''}" data-eqtab="codex">III. Equipment Codex (144)</button>
            <button class="sm ${state.subTab === 'weapons' ? 'primary' : ''}" data-eqtab="weapons">IV. Weapon Smithy ♦</button>
          </div>
          <span class="muted" style="font-size:0.78rem;">Auto-saved locally · 1 gp = 5 sp = 25 bp</span>
        </div>

        <div id="eq-stage"></div>
      </div>
    `;

    root.querySelectorAll('[data-eqtab]').forEach((b) => {
      b.addEventListener('click', () => { state.subTab = b.dataset.eqtab; persist(); renderView(); });
    });
    root.querySelector('#eq-surv')?.addEventListener('change', (e) => {
      state.selectedSurvId = e.target.value;
      const s = host.loadSurvivors().find((x) => x.id === state.selectedSurvId);
      if (s) {
        state.st = s.attributes.ST;
        const stInp = root.querySelector('#eq-st');
        if (stInp) stInp.value = String(state.st);
      }
      persist();
      updateTopBar();
    });
    root.querySelector('#eq-st')?.addEventListener('change', (e) => {
      state.st = Math.max(1, Number(e.target.value) || 10);
      persist();
      updateTopBar();
    });
    root.querySelector('#btn-sync-weight')?.addEventListener('click', () => {
      const s = host.loadSurvivors().find((x) => x.id === state.selectedSurvId);
      if (!s) {
        host.toast('Select a Linked Survivor first to sync total weight.', 'info');
        return;
      }
      const totalGearKg = Number((calcArmourTotals().totalWeight + calcCustomBag().wt + getPackTotals().itemsKg).toFixed(2));
      s.gearWeightKg = totalGearKg;
      host.upsertSurvivor(s);
      host.toast(`Synced ${totalGearKg} kg to <strong>${esc(s.identity.name)}</strong>.`, 'ok');
    });

    renderView();
  }

  renderShell();
  return () => {};
}
