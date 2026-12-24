// Hildarar Naval Combat V2 — Hex Math, Ship Round Engine, Impacts & Volleys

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

export function hexDistance(a, b) {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2;
}

export function windEffectOnSail(prowDir, windBlowingTowardDir) {
  const diff = (((prowDir - windBlowingTowardDir) % 6) + 6) % 6;
  // Wind entering through Stern or rear Flanks = blowing in same or adjacent direction as prow
  if (diff === 0 || diff === 1 || diff === 5) return 1;
  // Wind ahead (Bow or forward Flanks)
  return -1;
}

export function computeEffectiveShipStats(ship, windDir, skyRating) {
  const leaks = Math.max(0, Number(ship.leaks) || 0);
  const oarPenalty = (ship.damagedOarBanks || 0) * 2;
  const rowersSpent = ship.drive === 'Oars' && (ship.sprintRounds || 0) >= 8;
  const crewRatio = ship.crewNeeded > 0 ? (ship.crewAtOarsOrSails ?? ship.crewNeeded) / ship.crewNeeded : 1;
  const missingQuarters = crewRatio < 1 ? Math.ceil((1 - crewRatio) * 4) : 0;
  const crewDrifting = crewRatio < 0.5;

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

  let speed = (rowersSpent ? 0 : ship.speed) - leaks - oarPenalty - missingQuarters + skySpeedMod;
  let handling = ship.handling - leaks - oarPenalty - missingQuarters + skyHandlingMod;

  let move = Math.max(0, 2 + speed);
  if (ship.drive === 'Sail') {
    move = Math.max(0, move + windEffectOnSail(ship.facing, windDir));
  }
  if (crewDrifting || ship.hullOpen || (ship.drive === 'Oars' && (ship.damagedOarBanks || 0) >= 2)) {
    move = 0;
  }

  const drifting = move === 0;
  const sinking = leaks >= ship.hull || ship.hullOpen;

  return { speed, handling, move, drifting, sinking, rowersSpent };
}

export function resolveImpact({
  attackerImpact,
  targetHull,
  sideEntered = 'Flank', // 'Bow' | 'Stern' | 'Flank'
  defenderManeuver = false,
  bowType = 'Spur', // 'Spur' | 'Ram' | 'None'
  giftImpactBonus = 0,
  rollTotal = 10,
}) {
  const sideMod = sideEntered === 'Bow' ? -2 : sideEntered === 'Flank' ? 2 : 0;
  const manMod = defenderManeuver ? -2 : 0;
  const nonePenalty = bowType === 'None' ? -2 : 0;
  const targetNum = 10 + attackerImpact - targetHull + sideMod + manMod + nonePenalty + (Number(giftImpactBonus) || 0);
  const mos = targetNum - rollTotal;

  if (bowType === 'Spur') {
    if (mos >= 7) return { targetNum, mos, damage: 'Target springs 2 leaks (if Hull ≤ 3: Hull Open, sinks in 3d min).', stuck: 'Stuck at -4 (Bridge active). Dragged +1 leak if target sinks.' };
    if (mos >= 4) return { targetNum, mos, damage: 'Target springs 1 leak (and if oared, 1 oar bank damaged: -1 Speed & Handling).', stuck: 'Stuck (Bridge active). Back free with Seafarer + Handling.' };
    if (mos >= 0) return { targetNum, mos, damage: 'Rail splintered.', stuck: 'Spur bridges rail (1 fixed grapple, -1 target Board height).' };
    if (mos >= -4) return { targetNum, mos, damage: 'Contact only.', stuck: 'No.' };
    return { targetNum, mos, damage: 'Attacker spur snaps (Impact -2) OR attacker springs 1 leak.', stuck: 'No.' };
  }

  // Waterline Ram (also used by BowType None at -2 and Rocks)
  if (mos >= 7) return { targetNum, mos, damage: 'Target SPLITS and sinks in 1d minutes!', stuck: 'Stuck at -4. Dragged +1 leak if target sinks.' };
  if (mos >= 4) return { targetNum, mos, damage: 'Hull Open! Cannot move, sinks in 3d minutes.', stuck: 'Stuck. Free with Seafarer + Handling.' };
  if (mos >= 0) return { targetNum, mos, damage: 'Target springs 1 leak.', stuck: 'No. Ships may part freely.' };
  if (mos >= -4) return { targetNum, mos, damage: 'Contact only.', stuck: 'No.' };
  return { targetNum, mos, damage: 'Rammer springs 1 leak.', stuck: 'No.' };
}

export function resolveVolley({
  isArmoredShooters = true,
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
  const targetNum = base + distMod + heightMod + paviseMod + skyMod;
  const mos = targetNum - rollTotal;

  let casualties = 0;
  if (rangeHexes === 0) {
    if (mos >= 0) casualties = 2 + Math.floor(mos / 2);
    else if (mos >= -2) casualties = 1;
    else casualties = 0;
  } else {
    casualties = mos >= 0 ? 1 + Math.floor(mos / 2) : 0;
  }

  if (targetUnarmored && casualties > 0) casualties = Math.ceil(casualties * 1.5);
  if (rangeHexes === 0 && stance === 'cover') casualties = Math.floor(casualties / 4);

  const pcHitWarning = mos >= 5 ? 'MoS 5+: One exposed PC is struck at (defends vs 1d+4 imp bolt)!' : '';
  return { targetNum, mos, casualties, pcHitWarning, note: rangeHexes === 0 ? `Close Volley (${stance})` : `Long Volley (${rangeHexes} hex)` };
}
