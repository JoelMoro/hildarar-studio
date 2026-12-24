// Hildarar Naval Combat V2 (Audit Revision, 23 Dec 2026) — Complete Core Engine
// Hex Math, Bounded Grid, Dead Calm, Oar-Raking, Spur/Ram Impacts, Collisions,
// Fleet-Aware Volleys, Sea Weapons, Part VII Boarding Group Exchanges, Damage Control & Morale

import { evaluate3d6, evaluateQuickContest } from './dice.js';

// 6 Hex directions (flat-top axial coordinates q, r):
// 0: N (0,-1), 1: NE (1,-1), 2: SE (1,0), 3: S (0,1), 4: SW (-1,1), 5: NW (-1,0)
export const HEX_DIRS = [
  { id: 0, label: 'N', dq: 0, dr: -1, angleDeg: -90 },
  { id: 1, label: 'NE', dq: 1, dr: -1, angleDeg: -30 },
  { id: 2, label: 'SE', dq: 1, dr: 0, angleDeg: 30 },
  { id: 3, label: 'S', dq: 0, dr: 1, angleDeg: 90 },
  { id: 4, label: 'SW', dq: -1, dr: 1, angleDeg: 150 },
  { id: 5, label: 'NW', dq: -1, dr: 0, angleDeg: -150 },
];

export function stepHex(q, r, dirIndex) {
  const d = HEX_DIRS[((dirIndex % 6) + 6) % 6];
  return { q: q + d.dq, r: r + d.dr };
}

export function isInsideHexGrid(q, r, cols = 8, rows = 5) {
  if (q < 0 || q >= cols) return false;
  const rOff = r + Math.floor(q / 2);
  return rOff >= 0 && rOff < rows;
}

export function hexDistance(a, b) {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2;
}

export function windEffectOnSail(prowDir, windBlowingTowardDir) {
  const diff = (((prowDir - windBlowingTowardDir) % 6) + 6) % 6;
  if (diff === 0 || diff === 1 || diff === 5) return 1;
  return -1;
}

export function getHeightDefenseMod(boardDiff) {
  const d = Math.abs(Number(boardDiff) || 0);
  if (d <= 0) return { mod: 0, label: 'Level (0)' };
  if (d <= 0.5) return { mod: 1, label: '≤0.5 sd (±1)' };
  if (d <= 1.0) return { mod: 2, label: '≤1 sd (±2)' };
  if (d <= 2.0) return { mod: 3, label: '≤2 sd (±3)' };
  return { mod: 99, label: '>2 sd (No Melee!)' };
}

export function computeEffectiveShipStats(ship, windDir, skyRating, { deadCalm = false } = {}) {
  const leaks = Math.max(0, Number(ship.leaks) || 0);
  // §5.1 Oar-Rake = -2 per shattered bank; §5.2 Spur MoS 4-6 = -1 per damaged bank (track exact oarPenalty directly or via damagedOarBanks)
  const oarPenalty = Number(ship.oarPenalty ?? (ship.damagedOarBanks || 0) * 2) || 0;
  const rowersSpent = ship.drive === 'Oars' && (ship.sprintRounds || 0) >= 8;
  const crewRatio = ship.crewNeeded > 0 ? (ship.crewAtOarsOrSails ?? ship.crewNeeded) / ship.crewNeeded : 1;
  const missingQuarters = crewRatio < 1 ? Math.ceil((1 - crewRatio) * 4) : 0;
  const crewDrifting = crewRatio < 0.5 || Boolean(ship.rowersCommitted);

  let skySpeedMod = 0;
  let skyHandlingMod = 0;
  if (skyRating === 2 && ship.drive === 'Oars' && ship.board <= 1) skySpeedMod = -1;
  if (skyRating === 1) {
    if (ship.drive === 'Oars' && ship.board <= 1) {
      skySpeedMod = -2;
      skyHandlingMod = -2;
    } else if (ship.drive === 'Sail') {
      skyHandlingMod = -1;
    }
  }

  const sailLostPen = ship.sailBurned ? -2 : 0;
  let speed = (rowersSpent ? 0 : ship.speed) - leaks - oarPenalty - missingQuarters + skySpeedMod + sailLostPen;
  let handling = ship.handling - leaks - oarPenalty - missingQuarters + skyHandlingMod;

  let move = Math.max(0, 2 + speed);
  if (ship.drive === 'Sail') {
    if (deadCalm && !(ship.giftBonus > 0)) {
      move = 0;
    } else if (!ship.sailBurned) {
      move = Math.max(0, move + windEffectOnSail(ship.facing, windDir));
    }
  }
  if (ship.lashedLine && move > 0) {
    move = Math.max(1, Math.floor(move / 2));
  }
  if (crewDrifting || ship.hullOpen || (ship.drive === 'Oars' && oarPenalty >= 4) || ship.grappledLocked || ship.aground) {
    move = 0;
  }

  const drifting = move === 0;
  const sinking = leaks >= ship.hull || Boolean(ship.hullOpen);

  // §6.7 Morale thresholds based on total combat crew (soldiers + deckhands)
  const initialCombat = Math.max(1, Number(ship.initialCombatCrew ?? ((ship.initialSoldiers || 0) + (ship.initialDeckhands || 0))) || 1);
  const currentCombat = Math.max(0, (Number(ship.soldiers) || 0) + (Number(ship.deckhands) || 0));
  const lostPct = Math.round(((initialCombat - currentCombat) / initialCombat) * 100);
  let moraleMod = 0;
  let moraleBand = '';
  if (lostPct >= 75) { moraleMod = -6; moraleBand = '75% Lost (−6)'; }
  else if (lostPct >= 50) { moraleMod = -3; moraleBand = '50% Lost (−3)'; }
  else if (lostPct >= 25) { moraleMod = 0; moraleBand = '25% Lost (Check 0)'; }
  if (ship.captainFallen) moraleMod -= 3;

  return { speed, handling, move, drifting, sinking, rowersSpent, lostPct, moraleMod, moraleBand };
}

// §5.1 Oar-Raking Quick Contest (Oared ships only)
export function resolveOarRake({
  attackerSeafarer = 12,
  attackerHandling = 0,
  defenderSeafarer = 12,
  defenderHandling = 0,
  defenderManeuver = false,
  rollA = 10,
  rollB = 10,
}) {
  const skillA = Math.floor(Number(attackerSeafarer) || 10) + Math.floor(Number(attackerHandling) || 0);
  const skillB = Math.floor(Number(defenderSeafarer) || 10) + Math.floor(Number(defenderHandling) || 0) + (defenderManeuver ? 2 : 0);
  const qc = evaluateQuickContest(skillA, rollA, skillB, rollB);
  if (qc.a.outcome === 'crit_failure') {
    return { ...qc, skillA, skillB, outcome: 'collision', summary: 'CRITICAL FAILURE! Unintentional collision — resolve on Waterline Ram table!' };
  }
  if (qc.winner === 'A') {
    return { ...qc, skillA, skillB, outcome: 'shatter', summary: `OAR BANK SHATTERED (MoV ${qc.marginOfVictory})! Target loses −2 Speed & −2 Handling (2nd bank = drifting). Ships pass cleanly.` };
  }
  return { ...qc, skillA, skillB, outcome: 'avoided', summary: 'Target pulls its oars in time — ships pass cleanly.' };
}

export function resolveImpact({
  attackerImpact,
  targetHull,
  sideEntered = 'Flank', // 'Bow' | 'Stern' | 'Flank'
  defenderManeuver = false,
  defenderLashed = false,
  bowType = 'Spur', // 'Spur' | 'Ram' | 'None'
  giftImpactBonus = 0,
  rollTotal = 10,
}) {
  // §9.2 Lashed Line denies +2 Flank impact bonus
  const sideMod = sideEntered === 'Bow' ? -2 : sideEntered === 'Flank' ? (defenderLashed ? 0 : 2) : 0;
  const manMod = defenderManeuver ? -2 : 0;
  const nonePenalty = bowType === 'None' ? -2 : 0;
  const targetNum = 10 + Number(attackerImpact || 0) - Number(targetHull || 0) + sideMod + manMod + nonePenalty + (Number(giftImpactBonus) || 0);
  const mos = targetNum - rollTotal;

  if (bowType === 'Spur') {
    if (mos >= 7) {
      return {
        targetNum, mos, leaksAdded: 2, oarPenAdded: 0, hullOpen: targetHull <= 3, spurBridge: true, stuck: 'Stuck at −4 (Bridge active). Dragged +1 leak if target sinks.',
        damage: targetHull <= 3 ? 'Target springs 2 leaks → HULL OPEN (Hull ≤3), sinks in 3d min!' : 'Target springs 2 leaks.',
      };
    }
    if (mos >= 4) {
      return {
        targetNum, mos, leaksAdded: 1, oarPenAdded: 1, hullOpen: false, spurBridge: true, stuck: 'Stuck (Bridge active). Back free with Seafarer + Handling.',
        damage: 'Target springs 1 leak (and if oared, 1 oar bank damaged: −1 Speed & Handling).',
      };
    }
    if (mos >= 0) {
      return {
        targetNum, mos, leaksAdded: 0, oarPenAdded: 0, hullOpen: false, spurBridge: true, stuck: 'Spur bridges rail (1 fixed grapple, −1 target Board height).',
        damage: 'Rail splintered.',
      };
    }
    if (mos >= -4) return { targetNum, mos, leaksAdded: 0, oarPenAdded: 0, hullOpen: false, spurBridge: false, damage: 'Contact only.', stuck: 'No.' };
    return { targetNum, mos, leaksAdded: 0, oarPenAdded: 0, hullOpen: false, spurBridge: false, attackerSelfDamage: true, damage: 'Attacker spur snaps (Impact −2) OR attacker springs 1 leak.', stuck: 'No.' };
  }

  // Waterline Ram (also used by BowType None at -2 and Reefs/Cliffs)
  if (mos >= 7) return { targetNum, mos, leaksAdded: targetHull, oarPenAdded: 0, hullOpen: true, spurBridge: false, damage: 'Target SPLITS and sinks in 1d minutes!', stuck: 'Stuck at −4. Dragged +1 leak if target sinks.' };
  if (mos >= 4) return { targetNum, mos, leaksAdded: 2, oarPenAdded: 0, hullOpen: true, spurBridge: false, damage: 'HULL OPEN! Cannot move, sinks in 3d minutes.', stuck: 'Stuck. Free with Seafarer + Handling.' };
  if (mos >= 0) return { targetNum, mos, leaksAdded: 1, oarPenAdded: 0, hullOpen: false, spurBridge: false, damage: 'Target springs 1 leak.', stuck: 'No. Ships may part freely.' };
  if (mos >= -4) return { targetNum, mos, leaksAdded: 0, oarPenAdded: 0, hullOpen: false, spurBridge: false, damage: 'Contact only (for rocks: scrapes and stops).', stuck: 'No.' };
  return { targetNum, mos, leaksAdded: 0, oarPenAdded: 0, hullOpen: false, spurBridge: false, attackerSelfDamage: true, damage: 'Rammer springs 1 leak (ignored for rocks).', stuck: 'No.' };
}

// §5.4 Reef / Cliff Collision Resolver
export function resolveHazardCollision({ hazardImpact = 6, hexesMoved = 1, targetHull = 5, rollTotal = 10 }) {
  const targetNum = 10 + Number(hazardImpact) + Math.max(0, Number(hexesMoved) || 0) - Number(targetHull);
  const mos = targetNum - rollTotal;
  if (mos < 0) return { targetNum, mos, damage: 'Scrapes and stops (no hull breach).', hullOpen: false, leaksAdded: 0 };
  if (mos >= 7) return { targetNum, mos, damage: 'SHIP SPLITS on the rock and sinks in 1d minutes!', hullOpen: true, leaksAdded: targetHull };
  if (mos >= 4) return { targetNum, mos, damage: 'HULL OPEN! Cannot move, sinks in 3d minutes.', hullOpen: true, leaksAdded: 2 };
  return { targetNum, mos, damage: 'Target springs 1 leak and stops.', hullOpen: false, leaksAdded: 1 };
}

export function resolveVolley({
  isArmoredShooters = true,
  smallGroup = false, // 5-9 men (-2)
  headOfShootersBonus = 0, // +0, +1, +2
  lashedLine = false, // +1
  quicklimed = false, // -2
  rangeHexes = 1,
  targetHigherBy = 0,
  hasPavises = false,
  skyRating = 4,
  stance = 'hold', // 'hold' | 'cover' | 'jump'
  targetUnarmored = false,
  rollTotal = 10,
}) {
  if (skyRating === 0) return { targetNum: 0, casualties: 0, note: 'Tempest: organized battle impossible.' };
  if (skyRating === 1 && rangeHexes > 0) return { targetNum: 0, casualties: 0, note: 'Foul weather: NO shooting beyond Same Hex.' };
  if (!isArmoredShooters && rangeHexes > 0) return { targetNum: 0, casualties: 0, note: 'Unarmored deckhands can only throw/shoot in Same Hex.' };

  const base = isArmoredShooters ? 12 : 10;
  const distMod = rangeHexes === 0 ? 0 : rangeHexes === 4 ? -8 : -(rangeHexes * 2);
  const heightMod = -Math.max(0, Math.floor(Number(targetHigherBy) || 0));
  const paviseMod = hasPavises ? -2 : 0;
  const skyMod = skyRating === 3 && rangeHexes > 1 ? -1 : skyRating === 2 ? -2 : skyRating === 1 ? -4 : 0;
  const groupMod = smallGroup ? -2 : 0;
  const leaderMod = Math.max(0, Math.min(2, Number(headOfShootersBonus) || 0));
  const lashedMod = lashedLine ? 1 : 0;
  const limeMod = quicklimed ? -2 : 0;

  const targetNum = base + distMod + heightMod + paviseMod + skyMod + groupMod + leaderMod + lashedMod + limeMod;
  const ev = evaluate3d6(targetNum, rollTotal);
  const mos = ev.margin;

  let casualties = 0;
  let critWaste = '';
  if (ev.outcome === 'crit_failure') {
    casualties = 0;
    critWaste = 'CRITICAL FAILURE! Group wastes 1 extra round of ready bolts (or hits own men if firing into boarding)!';
  } else if (rangeHexes === 0) {
    if (mos >= 0) casualties = 2 + Math.floor(mos / 2);
    else if (mos >= -2) casualties = 1;
    else casualties = 0;
  } else {
    casualties = mos >= 0 ? 1 + Math.floor(mos / 2) : 0;
  }

  if (targetUnarmored && casualties > 0) casualties = Math.ceil(casualties * 1.5);
  if (rangeHexes === 0 && stance === 'cover') casualties = Math.floor(casualties / 4);

  const pcHitWarning = mos >= 5 ? 'MoS 5+: One exposed PC is struck at (defends vs 1d+4 imp bolt)!' : '';
  return {
    targetNum,
    mos,
    casualties,
    pcHitWarning,
    critWaste,
    note: rangeHexes === 0 ? `Close Volley (${stance})` : `Long Volley (${rangeHexes} hex)`,
  };
}

// §7.4 Group Boarding 5-Turn Exchange Quick Contest
export function resolveBoardingExchange({
  attSoldiers = 20,
  attDeckhands = 10,
  defSoldiers = 10,
  defDeckhands = 8,
  defRailFrontage = 10,
  boardDiff = 1, // defender.board - attacker.board
  spurBridged = false,
  alreadyAboard = false,
  attPcActs = 0,
  defPcActs = 0,
  defQuicklimed = false,
  defSoaped = false,
  defLashed = false,
  rollA = 10,
  rollB = 10,
}) {
  const effDiff = alreadyAboard ? 0 : Math.max(0, Number(boardDiff || 0) - (spurBridged ? 1 : 0));
  const hInfo = getHeightDefenseMod(effDiff);
  if (!alreadyAboard && hInfo.mod >= 99) {
    return { blocked: true, summary: 'Board difference >2 shields — no melee across rail without ladder, rope, mast, or Spur bridge!' };
  }

  const attTotal = Math.max(0, Number(attSoldiers) + Number(attDeckhands));
  const defTotal = Math.max(0, Number(defSoldiers) + Number(defDeckhands));

  const baseAtt = attSoldiers >= 5 ? 12 : 10;
  const baseDef = defSoldiers >= 5 ? 12 : 10;

  // Height penalty while attackers are still below rail: doubled if ≥half rail held by armored soldiers
  const halfRailArmored = defSoldiers >= Math.ceil(defRailFrontage / 2);
  const attHeightPen = alreadyAboard ? 0 : -(halfRailArmored ? hInfo.mod * 2 : hInfo.mod);

  // Numbers & Rail Frontage
  const packedArmoredRail = !alreadyAboard && defSoldiers >= defRailFrontage;
  let attNumBonus = 0;
  let defNumBonus = 0;
  if (!packedArmoredRail && defTotal > 0 && attTotal > 0) {
    if (attTotal >= defTotal * 2) attNumBonus = 4;
    else if (attTotal >= defTotal * 1.5) attNumBonus = 2;
    else if (defTotal >= attTotal * 2) defNumBonus = 4;
    else if (defTotal >= attTotal * 1.5) defNumBonus = 2;
  }

  const attTarget = baseAtt + attHeightPen + attNumBonus + Math.min(4, Math.max(0, Number(attPcActs) || 0));
  const defTarget =
    baseDef +
    defNumBonus +
    Math.min(4, Math.max(0, Number(defPcActs) || 0)) +
    (defQuicklimed ? -2 : 0) +
    (defSoaped ? -2 : 0) +
    (defLashed ? 1 : 0);

  const qc = evaluateQuickContest(attTarget, rollA, defTarget, rollB);
  let attLoss = 2;
  let defLoss = 2;
  if (qc.winner === 'A') {
    defLoss = 3 + qc.marginOfVictory;
    attLoss = 2;
  } else if (qc.winner === 'B') {
    attLoss = 3 + qc.marginOfVictory;
    defLoss = 2;
  }

  return {
    blocked: false,
    attTarget,
    defTarget,
    attHeightPen,
    attNumBonus,
    defNumBonus,
    packedArmoredRail,
    halfRailArmored,
    winner: qc.winner,
    mov: qc.marginOfVictory,
    attLoss,
    defLoss,
    summary:
      qc.winner === 'A'
        ? `ATTACKERS WIN (MoV ${qc.marginOfVictory})! Defenders lose ${defLoss} men; Attackers lose ${attLoss}.`
        : qc.winner === 'B'
          ? `DEFENDERS HOLD (MoV ${qc.marginOfVictory})! Attackers lose ${attLoss} men; Defenders lose ${defLoss}.`
          : `BLOODY TIE! Both sides lose 2 men.`,
  };
}
