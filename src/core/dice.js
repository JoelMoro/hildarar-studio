// Hildarar TRPG 1.0.0 — Core 3d6 Resolution, Contests, Reactions, Aiding & Fright/Basket

export function rollDie(sides = 6) {
  return Math.floor(Math.random() * sides) + 1;
}

export function roll3d6() {
  const dice = [rollDie(6), rollDie(6), rollDie(6)];
  return { dice, total: dice[0] + dice[1] + dice[2] };
}

export function evaluate3d6(effectiveSkill, total, { isActiveDefense = false } = {}) {
  const eff = Math.floor(Number(effectiveSkill) || 0);
  const roll = Math.floor(Number(total) || 0);

  if (eff < 3 && !isActiveDefense) {
    return {
      effectiveSkill: eff,
      total: roll,
      margin: eff - roll,
      outcome: 'impossible',
      label: 'Cannot Attempt (Effective Skill < 3)',
      success: false,
      isCrit: false,
    };
  }

  const isCritSuccess =
    roll <= 4 || (roll === 5 && eff >= 15) || (roll === 6 && eff >= 16);

  const isCritFailure =
    roll === 18 ||
    (roll === 17 && eff <= 15) ||
    roll >= eff + 10;

  const margin = eff - roll;

  if (isCritSuccess) {
    return { effectiveSkill: eff, total: roll, margin, outcome: 'crit_success', label: 'Critical Success', success: true, isCrit: true };
  }
  if (isCritFailure) {
    return { effectiveSkill: eff, total: roll, margin, outcome: 'crit_failure', label: 'Critical Failure', success: false, isCrit: true };
  }
  if (roll <= eff) {
    return { effectiveSkill: eff, total: roll, margin, outcome: 'success', label: `Success (MoS +${margin})`, success: true, isCrit: false };
  }
  return { effectiveSkill: eff, total: roll, margin, outcome: 'failure', label: `Failure (MoF ${Math.abs(margin)})`, success: false, isCrit: false };
}

export function evaluateQuickContest(skillA, rollA, skillB, rollB) {
  const a = evaluate3d6(skillA, rollA);
  const b = evaluate3d6(skillB, rollB);
  const diff = a.margin - b.margin;
  let winner = 'tie';
  if (a.success && !b.success) winner = 'A';
  else if (b.success && !a.success) winner = 'B';
  else if (diff > 0) winner = 'A';
  else if (diff < 0) winner = 'B';
  return { a, b, winner, marginOfVictory: Math.abs(diff) };
}

// Hildarar Inverted Reaction Roll (TRPG 1.0.0): Lower is Better!
export function evaluateInvertedReaction(total, modifier = 0) {
  // Positive modifier helps (lowers the 3d6 result in Hildarar inverted reaction)
  const adjusted = total - modifier;
  let band = 'Neutral';
  let desc = 'Guarded indifference; normal TL3 caution.';
  if (adjusted <= 4) {
    band = 'Excellent';
    desc = 'Warmth, generous hospitality, or eager cooperation.';
  } else if (adjusted <= 7) {
    band = 'Good';
    desc = 'Favorable disposition; willing to deal or assist fairly.';
  } else if (adjusted <= 12) {
    band = 'Neutral';
    desc = 'Ordinary caution; expects fair bronze or clear reason.';
  } else if (adjusted <= 15) {
    band = 'Poor';
    desc = 'Suspicion, sharp prices, cold shoulder, or veiled hostility.';
  } else {
    band = 'Very Bad';
    desc = 'Open hostility, refusal, betrayal, or immediate threat.';
  }
  return { raw: total, modifier, adjusted, band, desc };
}

// Hildarar Asymmetric Aiding Roll
export function asymmetricAidingBonus(mos) {
  if (mos >= 8) return 4;
  if (mos >= 4) return 2;
  if (mos >= 0) return 0;
  if (mos >= -2) return -2;
  if (mos >= -4) return -4;
  return -6;
}

// Hildarar Fright Check (Rule of 14: effective Will capped at 13) + The Basket
export function evaluateFrightCheck(will, modifier = 0, total = null, basketRollTotal = null) {
  const cappedWill = Math.min(13, Math.floor(Number(will) || 10) + Math.floor(Number(modifier) || 0));
  const checkRoll = total !== null ? { dice: [], total } : roll3d6();
  const res = evaluate3d6(cappedWill, checkRoll.total);
  if (res.success) {
    return {
      ...res,
      cappedWill,
      dice: checkRoll.dice,
      basketAdded: 0,
      basketDice: [],
      summary: `Passed Fright Check (Effective Will ${cappedWill}, rolled ${checkRoll.total}). Steadies nerve.`,
    };
  }
  const mof = Math.abs(res.margin);
  const bRoll = basketRollTotal !== null ? { dice: [], total: basketRollTotal } : roll3d6();
  const basketAdded = bRoll.total + mof;
  return {
    ...res,
    cappedWill,
    dice: checkRoll.dice,
    basketAdded,
    basketDice: bRoll.dice,
    summary: `Failed by ${mof}! Adds ${bRoll.total} + ${mof} = +${basketAdded} to The Basket.`,
  };
}
