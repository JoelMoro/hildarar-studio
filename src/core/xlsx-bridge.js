// Zero-Dependency Native Browser .xlsx Parser for Hildarar Character Sheets
// Supports BOTH PLANTILLA_V2 (ST at row 10) AND compact templates (ST at row 6).
// Uses browser-native DecompressionStream('deflate-raw') + DOMParser — 100% offline.

import { calcPer, normalizeSurvivor } from './survivor.js';

async function inflateRaw(uint8) {
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  writer.write(uint8);
  writer.close();
  const res = new Response(ds.readable);
  return new Uint8Array(await res.arrayBuffer());
}

async function unzipEntries(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  const bytes = new Uint8Array(arrayBuffer);
  const decoder = new TextDecoder('utf-8');

  // Locate End of Central Directory (EOCD: 0x06054b50)
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Invalid .xlsx archive (ZIP EOCD not found).');

  const cdEntries = view.getUint16(eocdOffset + 10, true);
  let ptr = view.getUint32(eocdOffset + 16, true);
  const files = {};

  for (let i = 0; i < cdEntries; i++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const compression = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localOffset = view.getUint32(ptr + 42, true);
    const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    const lNameLen = view.getUint16(localOffset + 26, true);
    const lExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + compSize);

    if (compression === 0) {
      files[name] = rawSlice;
    } else if (compression === 8) {
      files[name] = await inflateRaw(rawSlice);
    }
  }
  return files;
}

function parseXml(uint8) {
  const text = new TextDecoder('utf-8').decode(uint8);
  return new DOMParser().parseFromString(text, 'application/xml');
}

function numVal(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) && v !== '' ? Math.round(n) : fallback;
}

export async function parseHildararXlsx(file) {
  const buf = await file.arrayBuffer();
  const entries = await unzipEntries(buf);

  // Shared strings
  const shared = [];
  if (entries['xl/sharedStrings.xml']) {
    const ssDoc = parseXml(entries['xl/sharedStrings.xml']);
    for (const si of ssDoc.getElementsByTagName('si')) {
      let s = '';
      for (const t of si.getElementsByTagName('t')) s += t.textContent || '';
      shared.push(s);
    }
  }

  // Pick first worksheet (usually sheet1.xml)
  const sheetKey = entries['xl/worksheets/sheet1.xml']
    ? 'xl/worksheets/sheet1.xml'
    : Object.keys(entries).find((k) => k.startsWith('xl/worksheets/sheet') && k.endsWith('.xml'));
  if (!sheetKey) throw new Error('No worksheet found inside .xlsx.');

  const shDoc = parseXml(entries[sheetKey]);
  const rows = {};
  for (const rowEl of shDoc.getElementsByTagName('row')) {
    const r = Number(rowEl.getAttribute('r')) || 0;
    const rmap = {};
    for (const cEl of rowEl.getElementsByTagName('c')) {
      const ref = cEl.getAttribute('r') || '';
      const m = ref.match(/^([A-Z]+)/);
      if (!m) continue;
      const col = m[1];
      const t = cEl.getAttribute('t') || '';
      const vEl = cEl.getElementsByTagName('v')[0];
      const isEl = cEl.getElementsByTagName('is')[0];
      let val = '';
      if (t === 's' && vEl) val = shared[Number(vEl.textContent)] ?? '';
      else if (t === 'inlineStr' && isEl) val = isEl.textContent || '';
      else if (vEl) val = vEl.textContent || '';
      val = val.trim();
      if (val !== '') rmap[col] = val;
    }
    if (Object.keys(rmap).length) rows[r] = rmap;
  }

  const cell = (r, c) => rows[r]?.[c] ?? '';

  // Auto-detect layout: PLANTILLA_V2 has ST at row 10; compact template has ST at row 6
  const isV2 = cell(10, 'A').toUpperCase() === 'ST' || (numVal(cell(10, 'B'), 0) >= 5 && numVal(cell(11, 'B'), 0) >= 5);
  const fileBaseName = file.name.replace(/\.xlsx$/i, '');

  let name = fileBaseName;
  let age = 22;
  let race = 'Mule';
  let origin = '';
  let warden = '';
  let description = '';
  let ST = 10, DX = 10, IQ = 10, HT = 10, HP = 10, Per = 10, Will = 10, FP = 10;
  const skills = [];
  const traits = [];
  const currency = { gp: 0, sp: 0, bp: 0 };

  if (isV2) {
    name = cell(2, 'B') || fileBaseName;
    age = numVal(cell(3, 'B'), 22);
    race = cell(4, 'B') || 'Mule';
    origin = cell(6, 'B') || cell(7, 'B') || '';
    warden = cell(8, 'B') || '';
    description = cell(9, 'B') || '';
    ST = numVal(cell(10, 'B'), 10);
    DX = numVal(cell(11, 'B'), 10);
    IQ = numVal(cell(12, 'B'), 10);
    HT = numVal(cell(13, 'B'), 10);
    HP = numVal(cell(10, 'I'), ST);
    Per = numVal(cell(11, 'I'), calcPer(IQ, DX));
    Will = numVal(cell(12, 'I'), IQ);
    FP = numVal(cell(13, 'I'), HT);

    for (let r = 14; r <= 16; r++) {
      const lbl = cell(r, 'N').toUpperCase();
      const v = numVal(cell(r, 'O'), 0);
      if (lbl === 'G') currency.gp = v;
      if (lbl === 'S') currency.sp = v;
      if (lbl === 'B') currency.bp = v;
    }

    for (const rStr of Object.keys(rows)) {
      const r = Number(rStr);
      if (r < 24) continue;
      const sk = cell(r, 'A');
      if (sk && !sk.startsWith('»')) {
        skills.push({
          name: sk,
          pts: numVal(cell(r, 'C'), 1),
          att: cell(r, 'D') || 'IQ',
          eff: numVal(cell(r, 'G'), 10),
        });
      }
      const tr = cell(r, 'H');
      if (tr) traits.push({ name: tr, pts: numVal(cell(r, 'J'), 0) });
    }
  } else {
    // Compact template (e.g., Edric, The Peace-Keeper.xlsx: ST/DX/IQ/HT at B6:B9)
    ST = numVal(cell(6, 'B'), 10);
    DX = numVal(cell(7, 'B'), 10);
    IQ = numVal(cell(8, 'B'), 10);
    HT = numVal(cell(9, 'B'), 10);
    HP = ST;
    Per = calcPer(IQ, DX);
    Will = IQ;
    FP = HT;
    for (const rStr of Object.keys(rows)) {
      const r = Number(rStr);
      if (r < 17) continue;
      const sk = cell(r, 'A');
      const pts = numVal(cell(r, 'C'), 0);
      if (sk && pts > 0) {
        skills.push({ name: sk, pts, att: 'IQ', eff: numVal(cell(r, 'G'), 10 + Math.min(4, pts - 1)) });
      }
    }
  }

  return normalizeSurvivor({
    identity: { name, age, race, origin, warden, description },
    attributes: { ST, DX, IQ, HT, HP, currentHP: HP, Per, Will, FP, currentFP: FP },
    currency,
    skills: skills.length ? skills : undefined,
    traits,
    notes: `Imported from ${file.name} (${isV2 ? 'PLANTILLA_V2' : 'Compact Template'}).`,
  });
}
