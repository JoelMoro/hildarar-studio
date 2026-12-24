// Hildarar TRPG 1.0.0 — Survivor Model, Secondary Stats, Currency & The Basket

export function calcPer(iq, dx) {
  return Math.floor(((Number(iq) || 10) + (Number(dx) || 10)) / 2);
}

export function calcBasicLift(st) {
  const s = Number(st) || 10;
  const raw = (s * s) / 10;
  // Matches TRPG 1.0.0 L1428 & Pol's Hoja1 B14: round to nearest integer if >= 5 kg
  return raw >= 5 ? Math.round(raw) : Number(raw.toFixed(1));
}

export function calcBasicSpeed(dx, ht) {
  return Number((((Number(dx) || 10) + (Number(ht) || 10)) / 4).toFixed(2));
}

export function calcEncumbrance(st, weightKg = 0) {
  const bl = calcBasicLift(st);
  const w = Number(weightKg) || 0;
  if (w <= bl) return { level: 0, name: 'None', moveMult: 1.0, dodgeMod: 0, maxKg: bl };
  if (w <= bl * 2) return { level: 1, name: 'Light', moveMult: 0.8, dodgeMod: -1, maxKg: Number((bl * 2).toFixed(2)) };
  if (w <= bl * 3) return { level: 2, name: 'Medium', moveMult: 0.6, dodgeMod: -2, maxKg: Number((bl * 3).toFixed(2)) };
  if (w <= bl * 6) return { level: 3, name: 'Heavy', moveMult: 0.4, dodgeMod: -3, maxKg: Number((bl * 6).toFixed(2)) };
  if (w <= bl * 10) return { level: 4, name: 'Extra-Heavy', moveMult: 0.2, dodgeMod: -4, maxKg: Number((bl * 10).toFixed(2)) };
  return { level: 5, name: 'Overloaded', moveMult: 0, dodgeMod: -5, maxKg: Number((bl * 10).toFixed(2)) };
}

export function calcBasketThreshold(will) {
  return (Number(will) || 10) * 5;
}

// 1 gp = 5 sp = 25 bp
export function coinsToBp(gp = 0, sp = 0, bp = 0) {
  return Math.round((Number(gp) || 0) * 25 + (Number(sp) || 0) * 5 + (Number(bp) || 0));
}

export function bpToCoins(totalBp = 0) {
  const sign = totalBp < 0 ? -1 : 1;
  let rem = Math.abs(Math.round(Number(totalBp) || 0));
  const gp = Math.floor(rem / 25);
  rem %= 25;
  const sp = Math.floor(rem / 5);
  const bp = rem % 5;
  return { gp: gp * sign, sp: sp * sign, bp: bp * sign, totalBp: Math.round(Number(totalBp) || 0) };
}

export function createBlankSurvivor(name = 'Unnamed Survivor') {
  return {
    schemaVersion: 1,
    id: `surv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    status: 'alive',
    identity: {
      name,
      age: 22,
      race: 'Mule',
      origin: 'Palus',
      warden: '',
      order: 'None',
      background: '',
      description: '',
    },
    attributes: {
      ST: 10,
      DX: 10,
      IQ: 10,
      HT: 10,
      Will: 10,
      Per: 10,
      HP: 10,
      currentHP: 10,
      FP: 10,
      currentFP: 10,
    },
    basket: {
      points: 0,
      namedEvents: [],
    },
    currency: { gp: 0, sp: 25, bp: 0 }, // TL3 default: 25 sp = 125 bp
    cp: { total: 100, unspent: 0 },
    gearWeightKg: 0,
    skills: [
      { name: 'Brawling', att: 'DX', eff: 10, pts: 1 },
      { name: 'First Aid', att: 'IQ', eff: 10, pts: 1 },
      { name: 'Survival', att: 'Per', eff: 10, pts: 2 },
      { name: 'Merchant', att: 'IQ', eff: 10, pts: 2 },
    ],
    traits: [],
    lifepath: [],
    notes: '',
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeSurvivor(raw) {
  const base = createBlankSurvivor(raw?.identity?.name || 'Imported Survivor');
  const attrs = { ...base.attributes, ...(raw?.attributes || {}) };
  attrs.ST = Number(attrs.ST) || 10;
  attrs.DX = Number(attrs.DX) || 10;
  attrs.IQ = Number(attrs.IQ) || 10;
  attrs.HT = Number(attrs.HT) || 10;
  attrs.Will = Number(attrs.Will) || attrs.IQ;
  attrs.Per = Number(attrs.Per) || calcPer(attrs.IQ, attrs.DX);
  attrs.HP = Number(attrs.HP) || attrs.ST;
  attrs.currentHP = raw?.attributes?.currentHP !== undefined ? Number(raw.attributes.currentHP) : attrs.HP;
  attrs.FP = Number(attrs.FP) || attrs.HT;
  attrs.currentFP = raw?.attributes?.currentFP !== undefined ? Number(raw.attributes.currentFP) : attrs.FP;

  return {
    ...base,
    ...raw,
    schemaVersion: 1,
    identity: { ...base.identity, ...(raw?.identity || {}) },
    attributes: attrs,
    basket: {
      points: Number(raw?.basket?.points) || 0,
      namedEvents: Array.isArray(raw?.basket?.namedEvents) ? raw.basket.namedEvents : [],
    },
    currency: {
      gp: Number(raw?.currency?.gp) || 0,
      sp: Number(raw?.currency?.sp) || 0,
      bp: Number(raw?.currency?.bp) || 0,
    },
    cp: {
      total: Number(raw?.cp?.total) || 100,
      unspent: Number(raw?.cp?.unspent) || 0,
    },
    skills: Array.isArray(raw?.skills) ? raw.skills : base.skills,
    traits: Array.isArray(raw?.traits) ? raw.traits : [],
    lifepath: Array.isArray(raw?.lifepath) ? raw.lifepath : [],
    updatedAt: new Date().toISOString(),
  };
}

export function survivorToDeadFolkEntry(survivor, causeOfDeath = 'Fell on the road', era = '3422 ATG') {
  return {
    id: `dead-${survivor.id}`,
    name: survivor.identity.name,
    epitaph: survivor.identity.description || `${survivor.identity.race} of ${survivor.identity.origin || 'Hildarar'}.`,
    era,
    origin: survivor.identity.origin || 'Unknown',
    race: survivor.identity.race || 'Mule',
    causeOfDeath,
    survivedYears: Number(survivor.identity.age) || 20,
    notableScars: (survivor.traits || []).slice(0, 5).map((t) => (typeof t === 'string' ? t : t.name)),
    namedEvents: (survivor.basket?.namedEvents || []).map((e) => (typeof e === 'string' ? e : e.title)),
  };
}
