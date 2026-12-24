// Hildarar TRPG 1.0.0 — Pure Character Creation, CP Accounting & PLANTILLA_DEC2026 Validation Engine

import { calcPer, calcBasicLift, calcBasicSpeed, calcEncumbrance, bpToCoins } from './survivor.js';

// Official GURPS/Hildarar Skill Relative Level from CP spent & Difficulty (E/A/H/VH)
export function calcSkillRelativeLevel(pts, diff) {
  const p = Math.max(0, Number(pts) || 0);
  const d = (diff || 'A').toUpperCase();
  const baseOffset = d === 'E' ? 0 : d === 'A' ? -1 : d === 'H' ? -2 : -3;
  if (p <= 0) return baseOffset - 4; // default
  if (p === 1) return baseOffset;
  if (p === 2) return baseOffset + 1;
  if (p < 4) return baseOffset + 1;
  return baseOffset + 1 + Math.floor(p / 4);
}

// Compute exact Effective Skill from Survivor attributes + skill record
export function calcSkillEffective(skill, attrs) {
  const rel = calcSkillRelativeLevel(skill.pts, skill.diff);
  const attVal = Number(attrs[skill.att]) || 10;
  return { rel, eff: attVal + rel };
}

// Lookup Thrust / Swing from PLANTILLA ATT SKILLS damageTable
export function lookupThrustSwing(st, damageTable = []) {
  const s = Math.max(1, Math.round(Number(st) || 10));
  let best = { st: 10, thr: '1d-2', sw: '1d' };
  for (const row of damageTable) {
    if (row.st <= s) best = row;
    else break;
  }
  return { thr: best.thr, sw: best.sw };
}

// Wealth multiplier for TL3 Starting Silver (25 sp = 125 bp baseline)
export function calcStartingCoinage(wealthName) {
  const mults = {
    'Dead Broke': 0,
    Poor: 0.25,
    Struggling: 0.5,
    Average: 1,
    Comfortable: 2,
    Wealthy: 5,
    'Very Wealthy': 20,
    'Filthy Rich': 100,
  };
  const m = mults[wealthName] ?? 1;
  const totalBp = Math.round(125 * m);
  return bpToCoins(totalBp);
}

// Compute full CP Accounting, ALIVE/DEAD survival status & CC Limits matching Pol's Hoja1 formulas!
export function evaluateDraftAccounting(draft, creatorData) {
  const budget = Number(draft.budget) || 95;
  const a = draft.attributes;
  const race = (creatorData.races || []).find((r) => r.name === draft.identity.race) || creatorData.races?.[0];
  const raceStMod = race?.statMods?.ST || 0;
  const raceIqMod = race?.statMods?.IQ || 0;

  // Base attributes cost (racial ST+1 / IQ+1 is paid in race template, or included cleanly via base offset)
  const stCost = (a.ST - 10) * 10;
  const dxCost = (a.DX - 10) * 20;
  const iqCost = (a.IQ - 10) * 20;
  const htCost = (a.HT - 10) * 10;

  const hpBought = Number(a.hpBought) || 0;
  const perBought = Number(a.perBought) || 0;
  const fpBought = Number(a.fpBought) || 0;
  const speedBought = Number(a.speedBought) || 0; // in 0.25 steps
  const moveBought = Number(a.moveBought) || 0;

  const HP = a.ST + hpBought;
  const Per = calcPer(a.IQ, a.DX) + perBought;
  const Will = Number(a.Will) || a.IQ;
  const FP = a.HT + fpBought;
  const basicSpeed = Number((calcBasicSpeed(a.DX, a.HT) + speedBought * 0.25).toFixed(2));
  const basicMove = Math.max(1, Math.floor(basicSpeed) + moveBought);

  const hpCost = hpBought * 2;
  const perCost = perBought * 5;
  const willCost = (Will - 10) * 4; // Hildarar custom rule: Will ±4 pts/lvl (Hoja1 J12)
  const fpCost = fpBought * 3;
  const speedCost = speedBought * 5;
  const moveCost = moveBought * 5;

  const attrCosts = [stCost, dxCost, iqCost, htCost, hpCost, perCost, willCost, fpCost, speedCost, moveCost];
  const attrTotal = attrCosts.reduce((s, n) => s + n, 0);

  // Social Standing (Hoja1 L10:N13)
  const wealthRec = (creatorData.wealthLevels || []).find((w) => w.name === draft.social.wealth) || { name: 'Average', level: 0, pts: 0 };
  const statusCost = (Number(draft.social.status) || 0) * 5;
  const wealthCost = Number(wealthRec.pts) || 0;
  const rankCost = (Number(draft.social.rank) || 0) * 5;
  const socialTotal = statusCost + wealthCost + rankCost;

  // Languages (Hoja1 P10:T13)
  const langPtsMap = Object.fromEntries((creatorData.languageLevels || []).map((l) => [l.name, l.pts]));
  const writingSkill = (draft.skills || []).find((s) => s.name.toLowerCase() === 'writing');
  const writingRel = writingSkill ? calcSkillRelativeLevel(writingSkill.pts, writingSkill.diff) : null;
  let langTotal = 0;
  const langChecks = [];

  // Native written literacy
  const nativeWrittenCost = langPtsMap[draft.languages.nativeWritten] || 0;
  langTotal += nativeWrittenCost;
  if (draft.languages.nativeWritten === 'Accented' && (writingRel === null || writingRel < 0)) {
    langChecks.push('Accented written literacy requires Writing at IQ+0 or better.');
  }
  if (draft.languages.nativeWritten === 'Native' && (writingRel === null || writingRel < 1)) {
    langChecks.push('Native written literacy requires Writing at IQ+1 or better.');
  }

  for (const lg of draft.languages.extra || []) {
    let spPts = langPtsMap[lg.spoken] || 0;
    if (lg.accentOfNative && spPts > 0) spPts = Math.max(0, spPts - 2);
    const wrPts = langPtsMap[lg.written] || 0;
    langTotal += spPts + wrPts;
  }

  // Traits & Racial traits (Note: racial disadvantages do NOT count toward the 50% disadvantage cap per TRPG L2014!)
  const raceTraitsCost = (race?.traits || []).reduce((s, t) => s + (Number(t.pts) || 0), 0);
  const customTraits = draft.traits || [];
  const customTraitsTotal = customTraits.reduce((s, t) => s + (Number(t.pts) || 0), 0);

  // Skills total
  const skillsTotal = (draft.skills || []).reduce((s, sk) => s + (Number(sk.pts) || 0), 0);

  const spentCP = attrTotal + socialTotal + langTotal + raceTraitsCost + customTraitsTotal + skillsTotal;
  const remainingCP = budget - spentCP;

  // Negative points & Trauma cap (Hoja1 A1 & I1 formulas!)
  const negAttrs = attrCosts.filter((n) => n < 0).reduce((s, n) => s + Math.abs(n), 0);
  const negSocial = [statusCost, wealthCost, rankCost].filter((n) => n < 0).reduce((s, n) => s + Math.abs(n), 0);
  const negCustomTraits = customTraits.filter((t) => (Number(t.pts) || 0) < 0).reduce((s, t) => s + Math.abs(Number(t.pts) || 0), 0);
  const totalNegPts = negAttrs + negSocial + negCustomTraits;
  const maxNegPts = budget * 0.5;
  const negPtsLeft = Number((maxNegPts - totalNegPts).toFixed(1));

  const traumaNegPts = customTraits
    .filter((t) => ['Wound', 'Illness', 'Mental'].includes(t.cat) && (Number(t.pts) || 0) < 0)
    .reduce((s, t) => s + Math.abs(Number(t.pts) || 0), 0);
  const maxTraumaPts = Number((budget * 0.35).toFixed(1));

  // Post-16 positive traits cap (30% of budget, Hoja1 L17:N17)
  const post16PosPts = customTraits
    .filter((t) => t.source === 'lifepath' && (Number(t.pts) || 0) > 0)
    .reduce((s, t) => s + (Number(t.pts) || 0), 0);
  const maxPost16Pos = Number((budget * 0.3).toFixed(1));

  const skillsOver15 = (draft.skills || []).filter((s) => (Number(s.pts) || 0) > 15).map((s) => s.name);

  // ALIVE / DEAD check (exact Hoja1 A1 formula!)
  const deathReasons = [];
  if (Math.min(a.ST, a.DX, a.IQ, a.HT) < 7) deathReasons.push('A base attribute (ST/DX/IQ/HT) fell below 7!');
  if (totalNegPts > maxNegPts) deathReasons.push(`Total negative points (${totalNegPts}) exceed 50% cap (${maxNegPts})!`);
  if (traumaNegPts > maxTraumaPts) deathReasons.push(`Wound/Illness/Mental disadvantages (${traumaNegPts}) exceed 35% cap (${maxTraumaPts})!`);

  const warnings = [...langChecks];
  if (draft.social.status > 2 && wealthRec.level < draft.social.status / 2) {
    warnings.push(`Social Status ${draft.social.status} requires Wealth level ≥ ${draft.social.status / 2}.`);
  }
  if (draft.social.rank > 6) warnings.push('Max combined Rank from lifepath is 6.');
  if (skillsOver15.length) warnings.push(`Skills over 15 CP cap: ${skillsOver15.join(', ')}.`);
  if (post16PosPts > maxPost16Pos) warnings.push(`Post-16 positive traits (${post16PosPts} CP) exceed 30% limit (${maxPost16Pos} CP).`);
  if (race && draft.identity.age >= (race.aging?.[0] || 50)) {
    warnings.push(`Age ${draft.identity.age} reached aging threshold (${race.aging.join('/')}) — roll Aging HT checks!`);
  }

  const bl = calcBasicLift(a.ST);
  const dmg = lookupThrustSwing(a.ST, creatorData.damageTable);
  const derivedAttrs = {
    ST: a.ST,
    DX: a.DX,
    IQ: a.IQ,
    HT: a.HT,
    HP,
    currentHP: HP,
    Per,
    Will,
    FP,
    currentFP: FP,
    basicLift: bl,
    basicSpeed,
    basicMove,
    dodge: Math.floor(basicSpeed) + 3,
    thrust: dmg.thr,
    swing: dmg.sw,
    raceStMod,
    raceIqMod,
  };

  return {
    status: deathReasons.length ? 'DEAD' : 'ALIVE',
    deathReasons,
    warnings,
    budget,
    spentCP,
    remainingCP,
    totalNegPts,
    maxNegPts,
    negPtsLeft,
    traumaNegPts,
    maxTraumaPts,
    post16PosPts,
    maxPost16Pos,
    breakdown: {
      attributes: attrTotal,
      race: raceTraitsCost,
      traits: customTraitsTotal,
      social: socialTotal,
      languages: langTotal,
      skills: skillsTotal,
    },
    derivedAttrs,
    encumbrance: calcEncumbrance(a.ST, 0),
  };
}

export function createBlankDraft(creatorData) {
  return {
    step: 1,
    budget: creatorData?.defaultBudget || 95,
    identity: {
      name: '',
      age: 16,
      race: 'Mule',
      background: 'Farmhand',
      origin: 'Palus',
      nativeTo: 'Sinazo-Floris (Low West — Soft)',
      warden: '',
      description: '',
    },
    attributes: {
      ST: 10,
      DX: 10,
      IQ: 10,
      HT: 10,
      Will: 10,
      hpBought: 0,
      perBought: 0,
      fpBought: 0,
      speedBought: 0,
      moveBought: 0,
    },
    social: {
      status: 0,
      wealth: 'Average',
      rank: 0,
      rankType: 'None',
    },
    languages: {
      nativeWritten: 'None',
      extra: [],
    },
    backgroundChoices: {},
    backgroundApplied: false,
    traits: [],
    skills: [],
    lifepath: [],
    namedEvents: [],
  };
}

// Convert finished Creator Draft into a full Living Survivor compatible with Survivor Ledger + JSON/MD/TSV exports
export function finalizeDraftToSurvivor(draft, creatorData) {
  const acc = evaluateDraftAccounting(draft, creatorData);
  const d = acc.derivedAttrs;
  const race = (creatorData.races || []).find((r) => r.name === draft.identity.race);
  const coins = calcStartingCoinage(draft.social.wealth);

  const computedSkills = (draft.skills || []).map((sk) => {
    const res = calcSkillEffective(sk, d);
    return {
      name: sk.name,
      att: sk.att,
      diff: sk.diff,
      pts: sk.pts,
      rel: res.rel,
      eff: res.eff,
    };
  });

  const allTraits = [
    ...(race?.traits || []).map((t) => ({ name: t.name, pts: t.pts, cat: 'Racial' })),
    ...(draft.traits || []).map((t) => ({ name: t.name, pts: t.pts, cat: t.cat || 'Trait' })),
  ];

  const basketPts = (draft.namedEvents || []).reduce((s, e) => s + (Number(e.points) || 0), 0);

  return {
    id: `surv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    schemaVersion: 1,
    budgetCP: draft.budget,
    spentCP: acc.spentCP,
    identity: {
      name: draft.identity.name.trim() || 'Unnamed Survivor',
      age: draft.identity.age,
      race: draft.identity.race,
      background: draft.identity.background,
      origin: draft.identity.origin,
      nativeTo: draft.identity.nativeTo,
      warden: draft.identity.warden,
      description: draft.identity.description,
    },
    attributes: {
      ST: d.ST,
      DX: d.DX,
      IQ: d.IQ,
      HT: d.HT,
      HP: d.HP,
      currentHP: d.HP,
      Will: d.Will,
      Per: d.Per,
      FP: d.FP,
      currentFP: d.FP,
    },
    social: { ...draft.social },
    languages: JSON.parse(JSON.stringify(draft.languages)),
    currency: { gp: coins.gp, sp: coins.sp, bp: coins.bp },
    gearWeightKg: 0,
    basket: {
      points: basketPts,
      namedEvents: (draft.namedEvents || []).map((e) => ({ title: e.title, points: e.points, discharged: false })),
    },
    traits: allTraits,
    skills: computedSkills,
    lifepath: [...(draft.lifepath || [])],
    notes: `Created with Hildarar Guided Creator (${acc.spentCP}/${draft.budget} CP, ${acc.status}).`,
  };
}

// Generate Tab-Separated Values matching Pol's Hoja1 layout for easy paste into Google Sheets / Excel
export function exportDraftToPlantillaTsv(draft, creatorData) {
  const acc = evaluateDraftAccounting(draft, creatorData);
  const d = acc.derivedAttrs;
  const lines = [
    `Status\t${acc.status}\tBudget CP\t${draft.budget}\tSpent CP\t${acc.spentCP}\tNeg Left\t${acc.negPtsLeft}`,
    `Name\t${draft.identity.name}\tAge\t${draft.identity.age}\tRace\t${draft.identity.race}\tBackground\t${draft.identity.background}`,
    `Origin\t${draft.identity.origin}\tNative To\t${draft.identity.nativeTo}\tWarden\t${draft.identity.warden}`,
    `ST\t${d.ST}\tDX\t${d.DX}\tIQ\t${d.IQ}\tHT\t${d.HT}`,
    `HP\t${d.HP}\tPer\t${d.Per}\tWill\t${d.Will}\tFP\t${d.FP}`,
    `Basic Lift\t${d.basicLift}\tBasic Speed\t${d.basicSpeed}\tBasic Move\t${d.basicMove}\tThrust\t${d.thrust}\tSwing\t${d.swing}`,
    `Social Status\t${draft.social.status}\tWealth\t${draft.social.wealth}\tRank\t${draft.social.rank} (${draft.social.rankType})`,
    '',
    'SKILL\tPTS\tATT\tDIFF\tREL\tEFF',
    ...(draft.skills || []).map((sk) => {
      const r = calcSkillEffective(sk, d);
      return `${sk.name}\t${sk.pts}\t${sk.att}\t${sk.diff}\t${r.rel >= 0 ? '+' : ''}${r.rel}\t${r.eff}`;
    }),
    '',
    'TRAIT\tPTS\tCATEGORY',
    ...(draft.traits || []).map((t) => `${t.name}\t${t.pts}\t${t.cat || 'Trait'}`),
    '',
    'AGE\tWAY & SPEC\tSTEP\tSURVIVAL\tEVENT & OUTCOME',
    ...(draft.lifepath || []).map((lp) => `${lp.age}\t${lp.way}\t${lp.rank}\t${lp.surv}\t${lp.description}`),
  ];
  return lines.join('\n');
}
