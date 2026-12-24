// Hildarar TRPG 1.0.0 — The Gift (Body of the Gods), Four-Bodies Esoteric & Naval Gift Engine
// Forensic Alignment with TRPG_1_0_0_light.md (L13213-14690)

const DRAW_LIMIT_RUNGS = [
  { maxSkill: 3, limit: 0.1 },
  { maxSkill: 6, limit: 0.5 },
  { maxSkill: 9, limit: 1 },
  { maxSkill: 12, limit: 3 },
  { maxSkill: 15, limit: 8 },
  { maxSkill: 18, limit: 20 },
  { maxSkill: 21, limit: 50 },
  { maxSkill: 999, limit: 100 },
];

export function getDrawLimit(effectiveSkill, knowledgeExpertise = 0) {
  const eff = Math.floor(Number(effectiveSkill) || 0);
  let idx = DRAW_LIMIT_RUNGS.findIndex((r) => eff <= r.maxSkill);
  if (idx < 0) idx = DRAW_LIMIT_RUNGS.length - 1;
  const shiftedIdx = Math.min(DRAW_LIMIT_RUNGS.length - 1, idx + Math.max(0, Math.floor(Number(knowledgeExpertise) || 0)));
  return DRAW_LIMIT_RUNGS[shiftedIdx].limit;
}

export function getStackingPenalty(workingNumberInTurn = 1) {
  const n = Math.max(1, Math.floor(Number(workingNumberInTurn) || 1));
  if (n === 1) return 0;
  return -(2 * n - 3); // 1->0, 2->-1, 3->-3, 4->-5, 5->-7
}

// Canon TRPG 1.0.0 (L13892): -1 from 1 to 10 sd, -2 from 11 to 20 sd, -3 from 21 to 30 sd (0 at 0 sd)
export function getGiftRangePenalty(distanceSd = 0) {
  const d = Math.max(0, Number(distanceSd) || 0);
  if (d <= 0) return 0;
  return -Math.ceil(d / 10);
}

export function calculateGiftWorking({
  knowledge = 'Water',
  verb = 'bring',
  baseSkill = 12,
  giftLevel = 0,
  knowledgeExpertise = 0,
  precisionMod = 0,
  distanceSd = 0,
  workingNumber = 1,
  hotspotMod = 0,
  hideSmell = false,
  distractionMod = 0,
  matterMult = 1,
  compositionMult = 1,
  volumeM3 = 1,
  forceMult = 1,
  depthSd = 3,
  currentFP = 10,
  maxFP = 10,
  isFireIgnition = false,
}) {
  const rangePenalty = getGiftRangePenalty(distanceSd);
  const stackingPenalty = getStackingPenalty(workingNumber);
  const hidePenalty = hideSmell ? -1 : 0;
  const hotspot = Math.floor(Number(hotspotMod) || 0);
  const distraction = Math.floor(Number(distractionMod) || 0);

  const effectiveSkill =
    Math.floor(Number(baseSkill) || 0) +
    Math.floor(Number(giftLevel) || 0) +
    Math.floor(Number(precisionMod) || 0) +
    rangePenalty +
    stackingPenalty +
    hotspot +
    hidePenalty +
    distraction;

  const drawLimit = getDrawLimit(effectiveSkill, knowledgeExpertise);

  let rawFp = 1;
  let fpCost = 1;
  let strikeRawFp = 0;
  const depthFactor = Number(depthSd) > 3 ? Number(depthSd) / 3 : 1;
  const vol = Math.max(0.01, Number(volumeM3) || 0.1);
  const mMult = Number(matterMult) || 1;
  const cMult = Number(compositionMult) || 1;

  if (isFireIgnition) {
    rawFp = 1;
    fpCost = 1;
  } else {
    const effForce = verb === 'return' ? 1 : Number(forceMult) || 1;
    rawFp = mMult * cMult * vol * effForce * depthFactor;
    fpCost = rawFp <= 1 ? 1 : Math.ceil(rawFp);
    strikeRawFp = mMult * cMult * vol * 16 * depthFactor;
  }

  // Canon L13684: Wounding dice = 1d per full FP of its cost AT STRIKE (rounded up), whether Strike or Burst!
  const strikeDice = Math.max(1, Math.ceil(strikeRawFp));
  const exceedsDrawLimit = rawFp > drawLimit;
  const failFpCost = Math.ceil(fpCost / 2);
  const fpAfterSuccess = Number(currentFP) - fpCost;
  const maxFpSafe = Math.max(1, Number(maxFP) || 10);
  const tellTriggered = fpCost > maxFpSafe / 3 || fpAfterSuccess < (maxFpSafe * 2) / 3;
  const negativeDeficit = fpAfterSuccess < 0 ? Math.abs(fpAfterSuccess) : 0;
  // Canon L13577: Brain Hemorrhage triggers ONLY when going below 0 FP (negative FP)!
  const brainHemorrhageRisk = fpAfterSuccess < 0;

  let effectSummary = 'Matter shifted or manifested.';
  if (isFireIgnition) {
    effectSummary = 'Ignition spark (1 FP flat; counts as 2nd working for stacking). Ignites reactive gas for 1d ex per full FP of gas.';
  } else if (verb === 'return') {
    effectSummary = `Returns ${vol} m³ of loose/fluid matter to the Body of the Gods (Drift force; never bound stone, metal, wood, ice, or living tissue).`;
  } else if (knowledge === 'Fire' && cMult >= 10 && Number(forceMult) === 1) {
    effectSummary = `Reactive Fire Gas (Drift): ${fpCost}d ex once lit by a separate 1 FP Spark working. Residence: 2d beats.`;
  } else if (Number(forceMult) >= 64) {
    effectSummary = `Burst: ${strikeDice}d damage (Strike-cost dice — Burst upgrades wound type to imp/ex or shatters rigid matter; costs ${fpCost} FP).`;
  } else if (Number(forceMult) >= 16) {
    if (knowledge === 'Wind' || knowledge === 'Water') {
      effectSummary = `Strike (Knockback): ${fpCost * 4}d knockback only (1 FP → 4d kb; no wounding).`;
    } else {
      effectSummary = `Strike: ${strikeDice}d lethal damage (weapon force).`;
    }
  } else if (Number(forceMult) >= 4) {
    effectSummary = `Push: shoves, unbalances, or bruises (${knowledge === 'Wind' || knowledge === 'Water' ? `${fpCost * 4}d knockback` : 'heavy shove; does not open a body'}).`;
  } else {
    const res = mMult <= 0.1 ? '2d beats' : knowledge === 'Water' ? '8d beats' : '1d bells';
    effectSummary = `Drift: ${vol} m³ arrives and settles gently. Natural residence: ${res}.`;
  }

  return {
    effectiveSkill,
    rangePenalty,
    stackingPenalty,
    hotspot,
    hidePenalty,
    distraction,
    drawLimit,
    rawFp: Number(rawFp.toFixed(2)),
    fpCost,
    failFpCost,
    strikeDice,
    exceedsDrawLimit,
    fpAfterSuccess,
    tellTriggered,
    negativeDeficit,
    brainHemorrhageRisk,
    effectSummary,
  };
}

export function calculateSmellingExchange({
  skill = 12,
  sameElement = true,
  distanceSd = 0,
  hoursAgo = 0,
  hotspotLevel = 0,
  searching = false,
  thePurger = false,
  purgerCalibrated = false,
  fpSpent = 1,
}) {
  const elemMod = sameElement ? 0 : -2;
  const distMod = -Math.floor(Math.max(0, Number(distanceSd) || 0) / 20);
  const timeMod = -Math.floor(Math.max(0, Number(hoursAgo) || 0));
  const hotMod = purgerCalibrated ? 0 : -(Math.max(0, Number(hotspotLevel) || 0) * 2);
  const searchMod = searching || thePurger ? 2 : 0; // Purger grants conscious +2 automatically
  const purgerBonus = thePurger ? 2 : 0; // Canon L12679: +2 to Smelling the Exchange
  const fpMod = Math.floor(Math.max(0, Number(fpSpent) || 0) / 2);
  const target = Math.floor(Number(skill) || 10) + elemMod + distMod + timeMod + hotMod + searchMod + purgerBonus + fpMod;
  return {
    target,
    breakdown: { elemMod, distMod, timeMod, hotMod, searchMod, purgerBonus, fpMod },
  };
}

// Gift v3.1: Obscurement (Density = Volume / Space) — Forward & Reverse
export function calculateObscurement({ volumeM3 = 12, spaceM3 = 60, matterMult = 0.1, compositionMult = 1 }) {
  const space = Math.max(0.5, Number(spaceM3) || 60);
  const vol = Math.max(0.05, Number(volumeM3) || 1);
  const ratio = space / vol; // "1 in X"
  let penalty = 0;
  let read = 'Clear / below haze threshold.';
  if (ratio <= 1.25) { penalty = -4; read = 'You cannot see your own hand (Aim disabled).'; }
  else if (ratio <= 2.5) { penalty = -3; read = 'Thick — you know a man is there by his noise (Aim disabled).'; }
  else if (ratio <= 5) { penalty = -2; read = 'Proper fog — a man is lost at 10 shields (Aim disabled).'; }
  else if (ratio <= 10) { penalty = -1; read = 'Thin mist — shapes soften at 20 shields (Aim disabled).'; }
  else if (ratio <= 20) { penalty = 0; read = 'Visible haze — atmosphere, nothing more.'; }
  const rawFp = vol * matterMult * compositionMult;
  const fpCost = rawFp <= 1 ? 1 : Math.ceil(rawFp);
  return {
    ratioLabel: `1 in ${ratio.toFixed(1)}`,
    penalty,
    read,
    chokingNote: penalty < 0 ? `If smoke/dust/ash/poison: HT ${penalty} each turn or −1 FP & −2 DX.` : 'No choking penalty.',
    rawFp: Number(rawFp.toFixed(2)),
    fpCost,
  };
}

// Gift v3.1: Footing Depth (Volume / Area)
export function calculateFooting({ volumeM3 = 1.8, areaM2 = 9, matterMult = 1 }) {
  const area = Math.max(0.5, Number(areaM2) || 9);
  const vol = Math.max(0.05, Number(volumeM3) || 0.5);
  const depth = vol / area;
  let band = 'Film / Sole';
  let effect = 'No mechanical effect on foot. Horses at −1 DX on stone.';
  if (depth >= 1.0) {
    band = 'To the Waist (≥1.0 sd) ◆';
    effect = 'Move quartered, −2 to all attacks, and DX roll to stay upright if pushed or struck.';
  } else if (depth >= 0.5) {
    band = 'To the Knee (≥0.5 sd) ◆';
    effect = 'Bad Footing (+2 MP/hex) and Move is halved.';
  } else if (depth >= 0.2) {
    band = 'To the Ankle (≥0.2 sd)';
    effect = 'Bad Footing (+2 movement points per hex).';
  }
  const rawFp = vol * matterMult;
  return { depth: Number(depth.toFixed(2)), band, effect, fpCost: rawFp <= 1 ? 1 : Math.ceil(rawFp) };
}

// Gift v3.1: Cross the Mark (Entering / Leaving the Body of the Gods)
export function calculateCrossTheMark({ skill = 14, daysInside = 1, hotspotLevel = 0 }) {
  const enterTarget = Math.floor(Number(skill) || 10) - 8;
  const days = Math.max(0, Math.floor(Number(daysInside) || 0));
  const leaveMod = Math.max(-4, 4 - days);
  const leaveTarget = Math.floor(Number(skill) || 10) + leaveMod;
  const dailyHotspotPenalty = -(Math.max(0, Math.floor(Number(hotspotLevel) || 0)) * 3);
  return { enterTarget, enterFp: 5, leaveMod, leaveTarget, dailyHotspotPenalty };
}

// Body of Dreams: Onirism 1-4 & 2nd-Roll Landing Calculator
export function calculateDreaming({
  skill = 11,
  onirism = 2,
  missedSleepHrs = 0,
  ritualBonus = 0,
  landingLocMod = -2,
  hasJournal = false,
  landingFolkMod = 0,
}) {
  const base = Math.floor(Number(skill) || 10);
  const sleepPen = -2 * Math.max(0, Math.floor(Number(missedSleepHrs) || 0));
  const entryTarget = base + sleepPen + Math.floor(Number(ritualBonus) || 0);
  const journalBonus = hasJournal ? 1 : 0;
  const landingTarget = base + Number(landingLocMod || 0) + journalBonus + Number(landingFolkMod || 0);
  const minCooldown = Math.max(0, 1 - Number(onirism || 1));
  const maxCooldown = Math.max(0, 6 - Number(onirism || 1));
  return { entryTarget, landingTarget, sleepPen, journalBonus, cooldownRange: `${minCooldown}–${maxCooldown} days (1d − ${onirism})` };
}

// Body of the Dead: Orbit Rituals & Voluntary Blood Payment (HP) Calculator
export function calculateOrbitRitual({
  skill = 11,
  objectMod = 1,
  assist1Mod = 0,
  assist2Mod = 0,
  herbs = false,
  yearsSinceDeath = 0,
  soulSkillCp = 0,
  soulAttrDeltaCp = 0,
  favorType = 'detailed', // 'simple' | 'detailed' | 'conversation' | 'kill' | 'guard'
  killTargetMult = 1, // 1 commoner, 2 renowned, 3 lord, 5 king
  killTargetHt = 10,
  killDesiredDmg = 10,
  guardHours = 4,
  guardRiskMult = 1, // 0.2 safe, 1 mod, 2 high, 5 siege
  negotiatorMov = 0,
  lying = false,
}) {
  const agePen = -Math.floor(Math.max(0, Number(yearsSinceDeath) || 0) / 500);
  const ritualTarget =
    Math.floor(Number(skill) || 10) +
    Number(objectMod || 0) +
    Number(assist1Mod || 0) +
    Number(assist2Mod || 0) +
    (herbs ? 1 : 0) +
    agePen;

  const soulHp = Math.max(0, Math.ceil((Number(soulSkillCp) || 0) / 2) + Math.trunc((Number(soulAttrDeltaCp) || 0) / 10));
  let favorHp = 0;
  if (favorType === 'simple') favorHp = 1;
  else if (favorType === 'detailed') favorHp = 3;
  else if (favorType === 'conversation') favorHp = 5;
  else if (favorType === 'kill') favorHp = Math.max(0, Number(killDesiredDmg) || 0) + (Number(killTargetHt) || 10) * (Number(killTargetMult) || 1);
  else if (favorType === 'guard') favorHp = Math.ceil(Math.max(1, Number(guardHours) || 1) * (Number(guardRiskMult) || 1));

  const subtotalHp = soulHp + favorHp;
  const discountFactor = 1 - Math.max(0, Math.min(0.5, (Number(negotiatorMov) || 0) * 0.05));
  const lieFactor = lying ? 1.2 : 1;
  const finalHp = Math.max(1, Math.ceil(subtotalHp * discountFactor * lieFactor));

  return { ritualTarget, agePen, soulHp, favorHp, subtotalHp, finalHp };
}

export function calculateNavalGift({ knowledge = 'Wind', fp = 1, seafarerSkill = 10, atImpact = false }) {
  const spent = Math.max(1, Math.min(4, Math.floor(Number(fp) || 1)));
  const minSkill = spent === 1 ? 7 : spent <= 3 ? 10 : 13;
  let baseBonus = 0;
  let special = '';
  if (knowledge === 'Wind') {
    baseBonus = spent;
    special = 'Requires raised sail (works even in dead calm).';
  } else {
    if (spent === 1) {
      baseBonus = 0;
      special = 'Steady helm (negates -1 leak/current/sky penalty) OR fights fire as 5 men in Step 8.';
    } else {
      baseBonus = spent - 1;
      special = 'Works on any ship, under oars or in calm.';
    }
  }
  let synergy = 0;
  if (baseBonus >= 1) {
    if (seafarerSkill >= 15) synergy = 2;
    else if (seafarerSkill >= 12) synergy = 1;
  }
  const totalBonus = Math.min(5, baseBonus + synergy);
  const impactBonus = atImpact && totalBonus >= 1 ? Math.max(1, Math.floor(totalBonus / 2)) : 0;
  return { spent, minSkill, baseBonus, synergy, totalBonus, impactBonus, special };
}
