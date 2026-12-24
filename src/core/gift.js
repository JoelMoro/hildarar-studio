// Hildarar TRPG 1.0.0 — The Gift (Body of the Gods) & Naval Gift Calculator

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

export function calculateGiftWorking({
  knowledge = 'Water',
  verb = 'bring',
  baseSkill = 12,
  giftLevel = 0,
  knowledgeExpertise = 0,
  precisionMod = 0,
  distanceSd = 0,
  workingNumber = 1,
  matterMult = 1,
  compositionMult = 1,
  volumeM3 = 1,
  forceMult = 1,
  depthSd = 3,
  currentFP = 10,
  maxFP = 10,
  isFireIgnition = false,
}) {
  const rangePenalty = -Math.floor(Math.max(0, Number(distanceSd) || 0) / 10);
  const stackingPenalty = getStackingPenalty(workingNumber);
  const effectiveSkill =
    Math.floor(Number(baseSkill) || 0) +
    Math.floor(Number(giftLevel) || 0) +
    Math.floor(Number(precisionMod) || 0) +
    rangePenalty +
    stackingPenalty;

  const drawLimit = getDrawLimit(effectiveSkill, knowledgeExpertise);

  let rawFp = 1;
  let fpCost = 1;
  if (isFireIgnition) {
    rawFp = 1;
    fpCost = 1;
  } else {
    const depthFactor = Number(depthSd) > 3 ? Number(depthSd) / 3 : 1;
    const effForce = verb === 'return' ? 1 : Number(forceMult) || 1;
    rawFp =
      (Number(matterMult) || 1) *
      (Number(compositionMult) || 1) *
      Math.max(0.01, Number(volumeM3) || 0.1) *
      effForce *
      depthFactor;
    fpCost = rawFp <= 1 ? 1 : Math.ceil(rawFp);
  }

  const exceedsDrawLimit = rawFp > drawLimit;
  const failFpCost = Math.ceil(fpCost / 2);
  const fpAfterSuccess = Number(currentFP) - fpCost;
  const tellTriggered = fpCost > (Number(maxFP) || 10) / 3 || fpAfterSuccess < ((Number(maxFP) || 10) * 2) / 3;
  const negativeDeficit = fpAfterSuccess < 0 ? Math.abs(fpAfterSuccess) : 0;
  const brainHemorrhageRisk = fpAfterSuccess <= 0;

  let effectSummary = 'Matter shifted or manifested.';
  if (isFireIgnition) {
    effectSummary = 'Ignition spark (1 FP flat; counts as 2nd working for stacking). Ignites reactive gas for 1d ex per FP of gas.';
  } else if (verb === 'return') {
    effectSummary = `Returns ${volumeM3} m³ of loose/fluid matter to the Body of the Gods (Drift force).`;
  } else if (forceMult >= 64) {
    effectSummary = `Burst: ${fpCost}d damage, upgraded wound type / shatters rigid matter.`;
  } else if (forceMult >= 16) {
    effectSummary = `Strike: ${fpCost}d lethal damage (or ${fpCost}d ex if Fire reactive gas).`;
  } else if (forceMult >= 4) {
    effectSummary = `Push: shoves/bruises (${knowledge === 'Wind' || knowledge === 'Water' ? `${fpCost * 4}d knockback` : 'heavy shove'}).`;
  } else {
    effectSummary = `Drift: settles gently (${volumeM3} m³).`;
  }

  return {
    effectiveSkill,
    rangePenalty,
    stackingPenalty,
    drawLimit,
    rawFp: Number(rawFp.toFixed(2)),
    fpCost,
    failFpCost,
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
  fpSpent = 1,
}) {
  const elemMod = sameElement ? 0 : -2;
  const distMod = -Math.floor(Math.max(0, Number(distanceSd) || 0) / 20);
  const timeMod = -Math.floor(Math.max(0, Number(hoursAgo) || 0));
  const hotMod = -(Math.max(0, Number(hotspotLevel) || 0) * 2);
  const searchMod = searching ? 2 : 0;
  const fpMod = Math.floor(Math.max(0, Number(fpSpent) || 0) / 2);
  const target = Math.floor(Number(skill) || 10) + elemMod + distMod + timeMod + hotMod + searchMod + fpMod;
  return { target, breakdown: { elemMod, distMod, timeMod, hotMod, searchMod, fpMod } };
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
