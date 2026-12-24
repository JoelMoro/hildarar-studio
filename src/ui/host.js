// HildararHost — Unified Storage, File Interchange & Toast Notification Adapter
// Works identically in the Unified GitHub Pages PWA AND in Standalone Single-File HTML builds.

import { normalizeSurvivor, createBlankSurvivor } from '../core/survivor.js';
import { parseHildararXlsx } from '../core/xlsx-bridge.js';

const STORAGE_KEYS = {
  survivors: 'hildarar_studio_survivors_v1',
  deadFolkLocal: 'hildarar_studio_dead_folk_v1',
  navalState: 'hildarar_studio_naval_v2',
  rollLog: 'hildarar_studio_roll_log_v1',
};

export function createHildararHost(embeddedData = {}) {
  const listeners = new Set();

  function emit(event, payload) {
    for (const fn of listeners) {
      try { fn(event, payload); } catch (e) { console.error(e); }
    }
  }

  function toast(message, kind = 'info', durationMs = 3400) {
    let shelf = document.getElementById('hildarar-toast-shelf');
    if (!shelf) {
      shelf = document.createElement('div');
      shelf.id = 'hildarar-toast-shelf';
      shelf.className = 'toast-shelf';
      document.body.appendChild(shelf);
    }
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = message;
    shelf.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, durationMs);
  }

  function loadSurvivors() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.survivors);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) return arr.map(normalizeSurvivor);
      }
    } catch (_) {}
    const starter = createBlankSurvivor('Garrick of Palus');
    starter.identity.origin = 'Palus';
    starter.identity.background = 'River Caravan Guard';
    starter.identity.description = 'Broad-shouldered Mule with salt-stained wool and a notched bronze dirk.';
    starter.attributes.ST = 11;
    starter.attributes.DX = 11;
    starter.attributes.IQ = 10;
    starter.attributes.HT = 11;
    starter.attributes.HP = 11;
    starter.attributes.currentHP = 11;
    starter.attributes.FP = 11;
    starter.attributes.currentFP = 11;
    starter.attributes.Per = 10;
    starter.attributes.Will = 11;
    starter.skills = [
      { name: 'Melee Weapon (Spear)', att: 'DX', eff: 12, pts: 4 },
      { name: 'Seafarer (Riverboat)', att: 'IQ', eff: 11, pts: 2 },
      { name: 'Survival', att: 'Per', eff: 11, pts: 2 },
      { name: 'Merchant', att: 'IQ', eff: 10, pts: 2 },
      { name: 'First Aid', att: 'IQ', eff: 10, pts: 1 },
    ];
    saveSurvivors([starter]);
    return [starter];
  }

  function saveSurvivors(list) {
    localStorage.setItem(STORAGE_KEYS.survivors, JSON.stringify(list));
    emit('survivors:changed', list);
  }

  function upsertSurvivor(survivor) {
    const norm = normalizeSurvivor(survivor);
    const list = loadSurvivors();
    const idx = list.findIndex((s) => s.id === norm.id);
    if (idx >= 0) list[idx] = norm;
    else list.unshift(norm);
    saveSurvivors(list);
    return norm;
  }

  function deleteSurvivor(id) {
    const list = loadSurvivors().filter((s) => s.id !== id);
    saveSurvivors(list);
  }

  function loadDeadFolk() {
    const seeded = Array.isArray(embeddedData.deadFolk) ? embeddedData.deadFolk : [];
    let local = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.deadFolkLocal);
      if (raw) local = JSON.parse(raw);
    } catch (_) {}
    return [...local, ...seeded];
  }

  function addLocalDeadFolk(entry) {
    let local = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.deadFolkLocal);
      if (raw) local = JSON.parse(raw);
    } catch (_) {}
    local.unshift(entry);
    localStorage.setItem(STORAGE_KEYS.deadFolkLocal, JSON.stringify(local));
    emit('deadfolk:changed', loadDeadFolk());
  }

  function exportJson(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportText(filename, text, mime = 'text/markdown') {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function importFile(file) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.xlsx')) {
      const surv = await parseHildararXlsx(file);
      return upsertSurvivor(surv);
    }
    if (lower.endsWith('.json')) {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        const added = parsed.map((item) => upsertSurvivor(item));
        return added[0];
      }
      if (parsed.causeOfDeath && !parsed.attributes) {
        addLocalDeadFolk(parsed);
        return { _deadFolk: true, entry: parsed };
      }
      return upsertSurvivor(parsed);
    }
    throw new Error('Unsupported file type. Drop a .hildarar.json or .xlsx character sheet.');
  }

  function loadState(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveState(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function pushRollLog(entry) {
    const log = loadState(STORAGE_KEYS.rollLog, []);
    log.unshift({ ...entry, time: new Date().toLocaleTimeString() });
    if (log.length > 30) log.length = 30;
    saveState(STORAGE_KEYS.rollLog, log);
    emit('roll:added', log);
  }

  function getRollLog() {
    return loadState(STORAGE_KEYS.rollLog, []);
  }

  let routerFn = null;
  let pendingNav = null;

  function registerRouter(fn) {
    routerFn = fn;
  }

  function navigate(tab, payload = null) {
    if (routerFn) {
      pendingNav = payload;
      routerFn(tab, payload);
      return true;
    }
    toast('Cross-folio jump is available in the unified Hildarar Studio app.', 'info');
    return false;
  }

  function consumeNav() {
    const out = pendingNav;
    pendingNav = null;
    return out;
  }

  return {
    data: embeddedData,
    keys: STORAGE_KEYS,
    on: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    toast,
    registerRouter,
    navigate,
    consumeNav,
    loadSurvivors,
    saveSurvivors,
    upsertSurvivor,
    deleteSurvivor,
    loadDeadFolk,
    addLocalDeadFolk,
    exportJson,
    exportText,
    importFile,
    loadState,
    saveState,
    pushRollLog,
    getRollLog,
  };
}
