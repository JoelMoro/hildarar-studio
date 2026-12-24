// Hildarar TRPG 1.0.0 — Pure Character Creation, CP Accounting & PLANTILLA_DEC2026 Validation Engine (v0.13)

import { calcPer, calcBasicLift, calcBasicSpeed, calcEncumbrance, bpToCoins } from './survivor.js';

// Official GURPS/Hildarar Skill Relative Level from CP spent & Difficulty (E/A/H/VH)
// Verified 1:1 against Pol's PLANTILLA_DEC2026 ATT SKILLS I2:M15 matrix
export function calcSkillRelativeLevel(pts, diff) {
  const p = Math.max(0, Number(pts) || 0);
  const d = (diff || 'A').toUpperCase();
  const baseOffset = d === 'E' ? 0 : d === 'A' ? -1 : d === 'H' ? -2 : -3;
  if (p <= 0) return baseOffset - 4;
  if (p === 1) return baseOffset;
  if (p < 4) return baseOffset + 1;
  return baseOffset + 1 + Math.floor(p / 4);
}

export function calcSkillEffective(skill, attrs) {
  const rel = calcSkillRelativeLevel(skill.pts, skill.diff);
  const attVal = Number(attrs[skill.att]) || 10;
  return { rel, eff: attVal + rel };
}

export function lookupThrustSwing(st, damageTable = []) {
  const s = Math.max(1, Math.round(Number(st) || 10));
  let best = { st: 10, thr: '1d-2', sw: '1d' };
  for (const row of damageTable) {
    if (row.st <= s) best = row;
    else break;
  }
  return { thr: best.thr, sw: best.sw };
}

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
  return bpToCoins(Math.round(125 * m));
}

// Compute Aging Threshold Stage (1st / 2nd / 3rd threshold) for an age given race aging bands
export function getAgingThresholdLabel(age, aging = [50, 70, 90]) {
  const a = Number(age) || 16;
  if (a >= aging[2]) return '3rd threshold';
  if (a >= aging[1]) return '2nd threshold';
  if (a >= aging[0]) return '1st threshold';
  return '';
}

// Exact Special Way Entry Calculation matching Pol's Hoja1 P26:P43 + Ways Notes + TRPG 1.0.0
export function calcWayEntryTarget(ws, draft, derivedAttrs) {
  if (!ws) return { mode: 'auto', target: null, label: 'Auto', note: '' };

  // 1) Lord – Lord: requires Social Status >= 2, enters without roll
  if (ws.way === 'Lord') {
    const st = Number(draft.social?.status) || 0;
    return st >= 2
      ? { mode: 'auto', target: null, label: `Auto (Status ${st} ≥ 2)`, note: 'Enters Lord without rolling.' }
      : { mode: 'blocked', target: null, label: `Blocked (Needs Status ≥ 2; current ${st})`, note: 'Raise Social Status to 2+ in Step 5 or via Noble Son.' };
  }

  // 2) Wanderer / Prisoner: No entry roll
  if (ws.enterAttr === '—' || ws.enterAttr === '-' || !ws.enterAttr) {
    return {
      mode: 'auto',
      target: null,
      label: ws.way === 'Prisoner' ? 'Event-Gated (No Roll)' : 'Auto (No Entry Roll)',
      note: ws.notes || '',
    };
  }

  // 3) Scutier: Only before Age 20 (16–19 term), Enter = IQ + 1 + Status (+2 if Religious Order background)
  if (ws.way === 'Scutier') {
    const age = Number(draft.identity?.age) || 16;
    if (age >= 20) {
      return { mode: 'blocked', target: null, label: `Blocked (Age ${age} ≥ 20)`, note: 'Scutier is only available before age 20 (16–19 term).' };
    }
    const status = Number(draft.social?.status) || 0;
    const orderBonus = (draft.identity?.background || '').startsWith('Religious Order') ? 2 : 0;
    const target = (derivedAttrs.IQ || 10) + 1 + status + orderBonus;
    return {
      mode: 'roll',
      target,
      label: `IQ+1${status ? (status > 0 ? `+${status}` : status) : ''}${orderBonus ? '+2(Order)' : ''} (${target})`,
      note: 'Success in How It Fared grants +2 to enter Pawn of a God next term.',
    };
  }

  // 4) Standard Ways (plus Hoja1 P27:P43 Scutier -> Pawn of a God +2 bonus!)
  const prevTerm = (draft.lifepath || [])[draft.lifepath.length - 1];
  const scutierBonus = (ws.way === 'Pawn of a God' && prevTerm && prevTerm.way?.startsWith('Scutier') && prevTerm.surv === 'Survived') ? 2 : 0;
  const baseVal = derivedAttrs[ws.enterAttr] ?? 10;
  const totalMod = (Number(ws.enterMod) || 0) + scutierBonus;
  const target = baseVal + totalMod;
  return {
    mode: 'roll',
    target,
    label: `${ws.enterAttr}${totalMod >= 0 ? `+${totalMod}` : totalMod} (${target})${scutierBonus ? ' ★Scutier +2' : ''}`,
    note: ws.notes || '',
  };
}

// Compute full CP Accounting, ALIVE/DEAD survival status & ALL Hoja1 O10:O13 / U10:U13 / I1 / A1 formulas!
export function evaluateDraftAccounting(draft, creatorData) {
  const budget = Number(draft.budget) || 95;
  const a = draft.attributes;
  const race = (creatorData.races || []).find((r) => r.name === draft.identity.race) || creatorData.races?.[0];
  const raceAging = race?.aging || [50, 70, 90];

  // Primary & Secondary Attributes (Hoja1 C10:C16, J10:J13)
  const stCost = (a.ST - 10) * 10;
  const dxCost = (a.DX - 10) * 20;
  const iqCost = (a.IQ - 10) * 20;
  const htCost = (a.HT - 10) * 10;

  const hpBought = Number(a.hpBought) || 0;
  const perBought = Number(a.perBought) || 0;
  const fpBought = Number(a.fpBought) || 0;
  const speedBought = Number(a.speedBought) || 0;
  const moveBought = Number(a.moveBought) || 0;

  const HP = a.ST + hpBought;
  const Per = calcPer(a.IQ, a.DX) + perBought;
  const Will = Number(a.Will) || 10;
  const FP = a.HT + fpBought;
  const basicSpeed = Number((calcBasicSpeed(a.DX, a.HT) + speedBought * 0.25).toFixed(2));
  const basicMove = Math.max(1, Math.floor(basicSpeed) + moveBought);

  const hpCost = hpBought * 2;
  const perCost = perBought * 5;
  const willCost = (Will - 10) * 4; // Exact Hoja1 J12: (Will - 10) * 4
  const fpCost = fpBought * 3;
  const speedCost = speedBought * 5;
  const moveCost = moveBought * 5;

  const attrCosts = [stCost, dxCost, iqCost, htCost, hpCost, perCost, willCost, fpCost, speedCost, moveCost];
  const attrTotal = attrCosts.reduce((s, n) => s + n, 0);

  // Background Social Status deduplication (Exact Hoja1 M14 & N10: (Status - bgStatus) * 5)
  const bgStatusPts = (draft.traits || [])
    .filter((t) => t.source === 'background' && /social status/i.test(t.name))
    .reduce((s, t) => s + (Number(t.pts) || 0), 0);
  const bgStatusLevels = Math.round(bgStatusPts / 5);

  const wealthRec = (creatorData.wealthLevels || []).find((w) => w.name === draft.social.wealth) || { name: 'Average', level: 0, pts: 0 };
  const statusVal = Number(draft.social.status) || 0;
  const rankVal = Number(draft.social.rank) || 0;
  const statusCost = (statusVal - bgStatusLevels) * 5;
  const wealthCost = Number(wealthRec.pts) || 0;
  const rankCost = rankVal * 5;
  const socialTotal = statusCost + wealthCost + rankCost;

  // Languages & Writing Literacy Checks (Exact Hoja1 T10:U13)
  const langPtsMap = Object.fromEntries((creatorData.languageLevels || []).map((l) => [l.name, l.pts]));
  const writingSkill = (draft.skills || []).find((s) => s.name.toLowerCase() === 'writing');
  const writingRel = writingSkill ? calcSkillRelativeLevel(writingSkill.pts, writingSkill.diff) : null;
  let langTotal = 0;
  const langChecks = [];

  function checkWritten(writtenLvl, label) {
    if (!writtenLvl || writtenLvl === 'None') return;
    if (writingRel === null) {
      langChecks.push(`${label} written (${writtenLvl}) requires the Writing skill.`);
    } else if (writtenLvl === 'Accented' && writingRel < 0) {
      langChecks.push(`${label} Accented written requires Writing at IQ+0 or better (currently IQ${writingRel}).`);
    } else if (writtenLvl === 'Native' && writingRel < 1) {
      langChecks.push(`${label} Native written requires Writing at IQ+1 or better (currently IQ${writingRel >= 0 ? '+' : ''}${writingRel}).`);
    }
  }

  langTotal += langPtsMap[draft.languages.nativeWritten] || 0;
  checkWritten(draft.languages.nativeWritten, 'Native');

  for (const lg of draft.languages.extra || []) {
    let spPts = langPtsMap[lg.spoken] || 0;
    // Exact Hoja1 T11: Accent of Native defaults 1 level below Native Spoken (= Accented = 3 CP free!)
    if (lg.accentOfNative && spPts > 0) spPts = Math.max(0, spPts - 3);
    const wrPts = langPtsMap[lg.written || 'None'] || 0;
    langTotal += spPts + wrPts;
    checkWritten(lg.written, lg.name);
  }

  // Traits & Racial traits (Racial disadvantages are exempt from 50% cap per TRPG L2014 & Hoja1 I1)
  const raceTraitsCost = (race?.traits || []).reduce((s, t) => s + (Number(t.pts) || 0), 0);
  const customTraits = draft.traits || [];
  const customTraitsTotal = customTraits.reduce((s, t) => s + (Number(t.pts) || 0), 0);

  // Skills total
  const skillsTotal = (draft.skills || []).reduce((s, sk) => s + (Number(sk.pts) || 0), 0);

  const spentCP = attrTotal + socialTotal + langTotal + raceTraitsCost + customTraitsTotal + skillsTotal;
  const remainingCP = budget - spentCP;

  // Negative points & Trauma cap (Hoja1 A1 & I1)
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

  const post16PosPts = customTraits
    .filter((t) => t.source === 'lifepath' && (Number(t.pts) || 0) > 0)
    .reduce((s, t) => s + (Number(t.pts) || 0), 0);
  const maxPost16Pos = Number((budget * 0.3).toFixed(1));

  const skillsOver15 = (draft.skills || []).filter((s) => (Number(s.pts) || 0) > 15).map((s) => s.name);

  // ALIVE / DEAD check (exact Hoja1 A1)
  const deathReasons = [];
  if (Math.min(a.ST, a.DX, a.IQ, a.HT) < 7) deathReasons.push('A base attribute (ST/DX/IQ/HT) fell below 7!');
  if (totalNegPts > maxNegPts) deathReasons.push(`Total negative points (${totalNegPts}) exceed 50% cap (${maxNegPts})!`);
  if (traumaNegPts > maxTraumaPts) deathReasons.push(`Wound/Illness/Mental disadvantages (${traumaNegPts}) exceed 35% cap (${maxTraumaPts})!`);

  // Hoja1 O10:O13 & CC Limits warnings
  const warnings = [...langChecks];
  const wasLord = (draft.lifepath || []).some((lp) => lp.way === 'Lord – Lord');
  if (!wasLord && statusVal - bgStatusLevels > Math.floor(rankVal / 2)) {
    warnings.push(`Social Status +${statusVal - bgStatusLevels} above Background exceeds +1 per 2 Rank levels (non-Lords).`);
  }
  if (statusVal > 2 && wealthRec.level < statusVal / 2) {
    warnings.push(`Social Status ${statusVal} requires Wealth level ≥ ${statusVal / 2}.`);
  }
  if (rankVal > 6) warnings.push('Max total Rank from lifepath is 6.');
  else if (rankVal === 6) warnings.push('Rank 6 is only possible by mixing separate organisation ranks.');
  else if (rankVal > 3) warnings.push('Rank above 3 is only gained through lifepath events.');
  if (draft.social.rankType === 'Religious' || draft.social.rankType === 'Military') {
    warnings.push(`${draft.social.rankType} Rank is exclusive — no other organisation ranks permitted.`);
  }
  if (skillsOver15.length) warnings.push(`Skills over 15 CP cap: ${skillsOver15.join(', ')}.`);
  if (post16PosPts > maxPost16Pos) warnings.push(`Post-16 positive traits (${post16PosPts} CP) exceed 30% limit (${maxPost16Pos} CP).`);
  const ageStage = getAgingThresholdLabel(draft.identity.age, raceAging);
  if (ageStage) {
    warnings.push(`Age ${draft.identity.age} reached Aging ${ageStage} (${raceAging.join('/')}) — roll Aging HT checks!`);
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
    bgStatusLevels,
    aging: raceAging,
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
    bgGrantedSkills: [],
    waySteps: {},
    traits: [],
    skills: [],
    lifepath: [],
    namedEvents: [],
  };
}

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

  // Automatically include Hoja1 R24-R25 Native Language & Cultural Familiarity traits [0]
  const nativeTrait = {
    name: `(${draft.identity.nativeTo}) Spoken/Native Written/${draft.languages.nativeWritten || 'None'}`,
    pts: 0,
    cat: 'Language',
  };
  const cfTrait = {
    name: `Cultural Familiarity: ${draft.identity.nativeTo}`,
    pts: 0,
    cat: 'Culture',
  };

  const allTraits = [
    nativeTrait,
    cfTrait,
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

export function exportDraftToPlantillaTsv(draft, creatorData) {
  const acc = evaluateDraftAccounting(draft, creatorData);
  const d = acc.derivedAttrs;
  const race = (creatorData.races || []).find((r) => r.name === draft.identity.race);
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
    `(${draft.identity.nativeTo}) Spoken/Native Written/${draft.languages.nativeWritten}\t0\tLanguage`,
    `Cultural Familiarity: ${draft.identity.nativeTo}\t0\tCulture`,
    ...(race?.traits || []).map((t) => `${t.name}\t${t.pts}\tRacial`),
    ...(draft.traits || []).map((t) => `${t.name}\t${t.pts}\t${t.cat || 'Trait'}`),
    '',
    'AGE\tWAY & SPEC\tSTEP\tSURVIVAL\tAGING\tEVENT & OUTCOME',
    ...(draft.lifepath || []).map((lp) => `${lp.age}\t${lp.way}\t${lp.rank}\t${lp.surv}\t${lp.agingStage || ''}\t${lp.description}`),
  ];
  return lines.join('\n');
}
