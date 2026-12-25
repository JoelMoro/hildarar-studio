// Hildarar Studio v0.21 — Cel de Hildarar (WebGL Observatory, Editable Star Atlas & Sacred Deck Bridge)
// Zero-loss superset of Pol Chacón's Cel_de_Hildarar.html:
//   - Fixes Earth bgStars toggle, antipode toLocal() blow-up, off-horizon label wrap, and Southern latitude Sea Star math
//   - Adds Undo/Redo (Ctrl+Z/Y), Line Editor mode, Add/Delete Star, Star B-V Color Temperature, Sea Star editor & Rise/Set time jump
//   - Adds 1-to-1 Sacred Deck & 12-Month Calendar lore bridge, Latitude Reference Presets (◆), God-Season Sky Clock (◆),
//     House Isolation filter, Smooth Camera Fly-To, Live Az/Alt/RA/Dec HUD, Night-Vision Red mode, Sky-View PNG + House-Legend Chart PNG, and .json file I/O

const GODC = {
  Hakkak: ['#B08458', '#E6CAA6'],
  Rakmond: ['#5E8EC8', '#B4D0F2'],
  Itrax: ['#C8442E', '#F49E88'],
  Runsdar: ['#4FA064', '#A8DDB2'],
  "Drornruk'ja": ['#8A6CC8', '#CDBAF2'],
};
const GODS = Object.keys(GODC);
const KEY = 'hildarar-sky-v2';
const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const C8 = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];

// Provisional observatory latitude reference bands (tagged ◆ pending Pol & Joel ratification)
const LAT_PRESETS = [
  { id: 'glacpatrum', label: 'Nord / Glacpatrum', lat: 60 },
  { id: 'sinazo', label: 'Torea / Sinazo', lat: 45 },
  { id: 'caun', label: 'Caún / Sud', lat: 32 },
  { id: 'isjavanar', label: 'Isjavanar', lat: 18 },
  { id: 'equator', label: 'Equador', lat: 0 },
];

const NIGHT_OFFSETS = [
  { id: 'dusk', label: 'Posta (−3h)', dh: -3 },
  { id: 'midnight', label: 'Mitjanit (0h)', dh: 0 },
  { id: 'dawn', label: 'Alba (+3h)', dh: 3 },
];

const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FSRC = `precision highp float;uniform sampler2D T;uniform vec2 R;uniform float mode,lat,lst,az0,k,ra0,dec0,sc,atm,eb;
const float D=0.017453292519943295;
float hrz(float az){return 0.7+0.9*sin(az*0.035+0.5)+0.6*sin(az*0.093+1.7)+0.25*sin(az*0.23);}
void main(){vec2 f=vec2(gl_FragCoord.x,gl_FragCoord.y);float ra,dec,el=90.,az=0.;
 if(mode<0.5){az=az0+(f.x-R.x*0.5)*k;el=eb+f.y*k;float a=az*D,e=el*D,p=lat*D;
  float sd=sin(p)*sin(e)+cos(p)*cos(e)*cos(a);dec=asin(clamp(sd,-1.,1.))/D;
  float h=atan(-sin(a)*cos(e),cos(p)*sin(e)-sin(p)*cos(e)*cos(a))/D;ra=lst*15.-h;}
 else{ra=ra0-(f.x-R.x*0.5)/sc;dec=dec0+(f.y-R.y*0.5)/sc;}
 dec=clamp(dec,-89.99,89.99);
 float t=texture2D(T,vec2(fract(ra/360.),(90.-dec)/180.)).r;float x=pow(10.,t*5.-2.5);
 float v;
 if(mode<0.5){
  float elc=max(el,0.5);float X=1./(sin(elc*D)+0.15*pow(elc+3.885,-1.253));
  float ag=1./sqrt(1.-pow(6371./6461.,2.)*pow(cos(max(el,0.)*D),2.))*pow(10.,-0.4*0.2*X*0.6);
  if(atm>0.5){x=x*pow(10.,-0.4*0.2*X)+ag;}else{x=x+0.35;}
  if(el<hrz(az)){x=0.16;}
  v=0.9*x/(x+10.);
 } else {x=x+0.25;v=0.9*x/(x+4.);}
 v=pow(v,1.0)+(fract(sin(dot(f,vec2(12.9898,78.233)))*43758.5453)-0.5)/255.;
 gl_FragColor=vec4(vec3(v),1.);}`;

function fmtHours(h) {
  const norm = ((h % 24) + 24) % 24;
  const hh = Math.floor(norm);
  const mm = Math.round((norm - hh) * 60);
  if (mm === 60) return `${(hh + 1) % 24}h00`;
  return `${hh}h${String(mm).padStart(2, '0')}`;
}

function fmtLat(v) {
  if (v > 0) return `${v}° N`;
  if (v < 0) return `${Math.abs(v)}° S`;
  return '0° Eq';
}

function bvLabel(bv) {
  if (bv < 0.0) return 'Blau-blanc (O/B)';
  if (bv < 0.35) return 'Blanc (A)';
  if (bv < 0.65) return 'Blanc-groc (F)';
  if (bv < 0.95) return 'Groc solar (G)';
  if (bv < 1.35) return 'Taronja (K)';
  return 'Vermell (M)';
}

function romanNum(n) {
  return ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][n] || String(n);
}

export function mountCelHildarar(root, host) {
  const celBundle = host.data.celHildarar;
  if (!celBundle || !celBundle.defaultSky) {
    root.innerHTML = `<div class="card"><div class="alert danger">No s'han pogut carregar les dades del Cel de Hildarar.</div></div>`;
    return () => {};
  }

  const DEFAULT = celBundle.defaultSky;
  const bgStars = celBundle.bgStars || [];
  const GALDEF = DEFAULT.galaxies || [];
  let EARTH = host.data.earthSky || null;
  let earthLoading = false;
  let disposed = false;

  // Build 1-to-1 Sacred Decks + 12-Month Chronicle lookup
  const wardenLore = new Map();
  const godLore = new Map();
  (host.data.sacredDecks?.gods || []).forEach((g) => {
    godLore.set(g.name, g);
    (g.wardens || []).forEach((w) => {
      wardenLore.set(`${g.name}::${w.name.toLowerCase()}`, { ...w, godObj: g });
    });
  });

  const months12 = host.data.chronicleTimeline?.months12 || [];
  const monthByConstName = new Map();
  months12.forEach((m) => {
    const key = m.name.toLowerCase();
    monthByConstName.set(key, m);
    if (key === 'the burned') monthByConstName.set('the burnt', m);
  });

  let data = JSON.parse(JSON.stringify(DEFAULT));
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.constellations) data = parsed;
    }
  } catch (_) {}

  // Undo / Redo ring stack (up to 40 snapshots)
  const undoStack = [];
  const redoStack = [];
  function pushUndo() {
    undoStack.push(JSON.stringify(data));
    if (undoStack.length > 40) undoStack.shift();
    redoStack.length = 0;
    syncUndoBtns();
  }
  function doUndo() {
    if (!undoStack.length) return;
    redoStack.push(JSON.stringify(data));
    data = JSON.parse(undoStack.pop());
    if (st.sel && !selC()) { st.sel = null; st.selStar = null; }
    syncUndoBtns();
    buildList();
    buildSel();
    changed(false);
    msg('Canvi desfet.');
  }
  function doRedo() {
    if (!redoStack.length) return;
    undoStack.push(JSON.stringify(data));
    data = JSON.parse(redoStack.pop());
    syncUndoBtns();
    buildList();
    buildSel();
    changed(false);
    msg('Canvi refet.');
  }

  const st = {
    sky: 'hild',
    mode: 'sky',
    edit: 'con', // 'con' | 'star' | 'line'
    lat: 45,
    lst: 4,
    fov: 140,
    az0: 200,
    ra0: 120,
    dec0: 10,
    scale: 4,
    sel: null,
    selStar: null,
    selSea: false,
    lineStart: null, // { cId, idx } when connecting edges in 'line' mode
    houseFilter: 'all',
    searchQuery: '',
    play: false,
    playSpeed: 1,
    nightVision: false,
    selectedMonth: '',
    nightOffset: 0,
    hover: null, // { ra, dec, az, el, label }
  };

  root.innerHTML = `
    <div class="cel-app" data-cel="app">
      <div class="cel-stage" data-cel="stage">
        <canvas data-cel="gl"></canvas>
        <canvas data-cel="ov"></canvas>

        <div class="cel-top-wrap">
          <div class="cel-top">
            <h1>Cel de Hildarar</h1>
            <div class="cel-seg" role="group" aria-label="Vista">
              <button type="button" data-cel="mSky" class="on">Des de terra</button>
              <button type="button" data-cel="mChart">Carta</button>
            </div>
            <div class="cel-seg" role="group" aria-label="Cel">
              <button type="button" data-cel="kH" class="on">Hildarar</button>
              <button type="button" data-cel="kE">Terra</button>
            </div>
            <div class="cel-seg" role="group" aria-label="Edició" data-cel="eSeg">
              <button type="button" data-cel="eCon" class="on" title="Arrossegar mou la constel·lació sencera">Constel·lació</button>
              <button type="button" data-cel="eStar" title="Arrossegar mou una sola estrella (o Alt/Shift+arrossegar)">Estrella</button>
              <button type="button" data-cel="eLine" title="Clica dues estrelles de la mateixa constel·lació per connectar o desconnectar una línia">Línies</button>
            </div>
            <div class="cel-seg" role="group" aria-label="Historial" data-cel="uSeg">
              <button type="button" data-cel="bUndo" title="Desfer (Ctrl+Z)" disabled>↶</button>
              <button type="button" data-cel="bRedo" title="Refer (Ctrl+Y)" disabled>↷</button>
            </div>
            <button type="button" class="cel-btn cel-btn-glass" data-cel="bSnap" title="Captura PNG exacta de la vista actual">Vista PNG</button>
            <button type="button" class="cel-btn cel-btn-glass" data-cel="bDl" title="Descarrega carta celeste equirectangular completa (3600×2000)">Carta PNG</button>
          </div>
          <div class="cel-hint" data-cel="hint">Arrossega el cel per girar la mirada · roda o pessic per fer zoom · arrossega una estrella per moure la seva constel·lació</div>
        </div>

        <div class="cel-hud-bottom">
          <div class="cel-telemetry" data-cel="telemetry">Passa el cursor pel cel per veure coordenades…</div>
          <div class="cel-hud-actions">
            <button type="button" class="cel-pill-btn" data-cel="bNight" title="Filtre vermell d'astrònom per taula nocturna">Visió nocturna</button>
            <button type="button" class="cel-pill-btn" data-cel="bHelp" title="Dreceres de teclat i guia">?</button>
          </div>
        </div>
      </div>

      <aside class="cel-side">
        <h2>Observador</h2>
        <div class="cel-row"><label>Latitud</label><input data-cel="lat" type="range" min="-60" max="70" step="1" value="45"><output data-cel="latO"></output></div>
        <select class="cel-mini-sel" data-cel="latPresetSel" style="width:100%; margin:4px 0 6px;" title="Latituds de referència provisionals (◆ pendents de ratificació)">
          <option value="">— Latituds de referència ◆ —</option>
          ${LAT_PRESETS.map((p) => `<option value="${p.lat}">${p.label} (${p.lat}° ◆)</option>`).join('')}
        </select>

        <div class="cel-clock-box">
          <div class="cel-clock-head">
            <span>Rellotge dels 12 Mesos <span class="cel-prov" title="Alineació basada en el pas pel meridià de la constel·lació del mes a mitjanit">◆</span></span>
          </div>
          <div class="cel-clock-grid">
            <select data-cel="monthSel" aria-label="Mes de Hildarar">
              <option value="">— Selecciona mes canònic —</option>
              ${months12.map((m) => `<option value="${m.index}">${romanNum(m.index)}. ${m.name} (${m.season})</option>`).join('')}
            </select>
            <select data-cel="nightSel" aria-label="Moment de la nit">
              ${NIGHT_OFFSETS.map((o) => `<option value="${o.dh}" ${o.dh === 0 ? 'selected' : ''}>${o.label}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="cel-row"><label>Hora sideral</label><input data-cel="lst" type="range" min="0" max="24" step="0.05" value="4"><output data-cel="lstO"></output></div>
        <div class="cel-row"><label>Camp de visió</label><input data-cel="fov" type="range" min="40" max="180" step="1" value="140"><output data-cel="fovO"></output></div>
        <div class="cel-btns">
          <button type="button" class="cel-btn" data-cel="play">Fer girar el cel</button>
          <select class="cel-mini-sel" data-cel="speedSel" title="Velocitat de rotació">
            <option value="1">1×</option>
            <option value="3">3×</option>
            <option value="8">8×</option>
          </select>
          <button type="button" class="cel-btn" data-cel="lookSea">Mirar al SO</button>
        </div>

        <h2>Mostrar</h2>
        <div class="cel-chk">
          <label><input type="checkbox" data-cel="tLines" checked> Línies</label>
          <label><input type="checkbox" data-cel="tNames" checked> Noms</label>
          <label><input type="checkbox" data-cel="tGrid"> Quadrícula</label>
          <label><input type="checkbox" data-cel="tBg" checked> Estrelles fons</label>
          <label><input type="checkbox" data-cel="tAtm" checked> Atmosfera</label>
          <label><input type="checkbox" data-cel="tMerid"> Meridià</label>
        </div>

        <div data-cel="houseWrap" style="margin-top:8px;">
          <select class="cel-mini-sel" data-cel="houseSel" style="width:100%;" aria-label="Filtrar per Casa / Déu">
            <option value="all">Totes les Cases (25 constel·lacions)</option>
            ${GODS.map((g) => `<option value="${g}">Casa de ${g}</option>`).join('')}
          </select>
        </div>

        <p class="cel-muted" data-cel="earthNote" hidden>Cel de la Terra: 5.044 estrelles fins a magnitud 6, les 88 constel·lacions IAU (89 segments incl. Serpens Caput/Cauda) i la Via Làctia. Només es pot observar, no editar.</p>

        <div data-cel="hOnly">
          <h2>The Sea Star &amp; Galàxies</h2>
          <div class="cel-sea" data-cel="seaInfo"></div>
          <div class="cel-chips" style="margin-top:6px;" data-cel="galChips"></div>

          <h2>Selecció</h2>
          <div class="cel-sel" data-cel="selBox"><span class="cel-muted">Toca una constel·lació, estrella o The Sea Star al cel o a la llista.</span></div>

          <h2>Constel·lacions <span class="cel-muted" data-cel="visCount" style="font-family:var(--font-mono);font-size:11px;font-weight:400;"></span></h2>
          <input type="search" class="cel-search" data-cel="search" placeholder="Cercar constel·lació o Casa…" />
          <div data-cel="list"></div>

          <h2>Dades i Còpia</h2>
          <div class="cel-btns">
            <button type="button" class="cel-btn" data-cel="bCopy">Copiar JSON</button>
            <button type="button" class="cel-btn" data-cel="bImp">Importar</button>
            <button type="button" class="cel-btn" data-cel="bDlJson">Desar .json</button>
            <button type="button" class="cel-btn" data-cel="bUpJson">Carregar .json</button>
            <button type="button" class="cel-btn cel-btn-danger" data-cel="bReset">Restablir</button>
          </div>
          <input type="file" data-cel="fileJson" accept=".json,application/json" hidden />
        </div>

        <p class="cel-muted" data-cel="msg" style="margin-top:10px;">Els canvis es guarden automàticament en aquest navegador (clau <code>hildarar-sky-v2</code>).</p>
      </aside>

      <dialog class="cel-dlg" data-cel="dlg">
        <form method="dialog">
          <h3 style="margin-bottom:8px">Importar JSON del Cel</h3>
          <p class="cel-muted">Enganxa aquí un JSON copiat abans amb «Copiar JSON».</p>
          <textarea data-cel="impTxt" spellcheck="false"></textarea>
          <div class="cel-btns" style="margin-top:8px">
            <button type="submit" class="cel-btn" data-cel="impOk" value="ok">Importar</button>
            <button type="submit" class="cel-btn" value="cancel">Cancel·lar</button>
          </div>
        </form>
      </dialog>

      <dialog class="cel-dlg" data-cel="helpDlg">
        <form method="dialog">
          <h3 style="margin-bottom:8px">Dreceres de l'Observatori</h3>
          <ul class="cel-help-list">
            <li><strong>Arrossegar cel:</strong> girar la mirada o moure la Carta</li>
            <li><strong>Roda / Pessic:</strong> zoom (Camp de visió o escala)</li>
            <li><strong>Alt / Shift + Arrossegar estrella:</strong> moure una sola estrella sense canviar de mode</li>
            <li><strong>Mode Línies:</strong> clica una estrella i després una altra de la mateixa constel·lació per afegir o treure una línia</li>
            <li><strong><code>R</code> / <code>Shift+R</code>:</strong> rotar la constel·lació seleccionada ±5°</li>
            <li><strong><code>+</code> / <code>−</code>:</strong> escalar la mida de la constel·lació</li>
            <li><strong><code>Ctrl+Z</code> / <code>Ctrl+Y</code>:</strong> desfer / refer canvis (fins a 40 passos)</li>
            <li><strong><code>Espai</code>:</strong> iniciar o aturar la rotació del cel</li>
          </ul>
          <div class="cel-btns" style="margin-top:10px"><button type="submit" class="cel-btn" value="ok">Tancar</button></div>
        </form>
      </dialog>
    </div>
  `;

  const $ = (name) => root.querySelector(`[data-cel="${name}"]`);
  const stage = $('stage');
  const glc = $('gl');
  const ov = $('ov');
  const cx = ov.getContext('2d');
  let W = 0;
  let H = 0;
  let DPR = 1;
  let FS = 1;

  function syncUndoBtns() {
    const u = $('bUndo'), r = $('bRedo');
    if (u) u.disabled = undoStack.length === 0;
    if (r) r.disabled = redoStack.length === 0;
  }

  // ---------- spherical helpers ----------
  function toLocal(c, ra, dec) {
    const a0 = c.ra * RAD, d0 = c.dec * RAD, a = ra * RAD, d = dec * RAD;
    // Clamp cosine of angular distance to prevent antipodal NaN/Infinity blow-up
    const cc = Math.max(0.15, Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a - a0));
    const xi = Math.cos(d) * Math.sin(a - a0) / cc;
    const eta = (Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a - a0)) / cc;
    const s = Math.max(0.5, c.size) * RAD, r = c.rot * RAD, X = -xi / s, Y = eta / s;
    const lx = X * Math.cos(r) + Y * Math.sin(r);
    const ly = -X * Math.sin(r) + Y * Math.cos(r);
    return [Math.max(-4.5, Math.min(4.5, lx)), Math.max(-4.5, Math.min(4.5, ly))];
  }
  function starRD(c, p) {
    const s = c.size * RAD, r = c.rot * RAD;
    const xi = -(p.x * Math.cos(r) - p.y * Math.sin(r)) * s;
    const eta = (p.x * Math.sin(r) + p.y * Math.cos(r)) * s;
    const a0 = c.ra * RAD, d0 = c.dec * RAD, rho = Math.hypot(xi, eta);
    if (rho < 1e-12) return [c.ra, c.dec];
    const cz = Math.atan(rho);
    const dec = Math.asin(Math.max(-1, Math.min(1, Math.cos(cz) * Math.sin(d0) + eta * Math.sin(cz) * Math.cos(d0) / rho)));
    const ra = a0 + Math.atan2(xi * Math.sin(cz), rho * Math.cos(d0) * Math.cos(cz) - eta * Math.sin(d0) * Math.sin(cz));
    return [((ra * DEG) % 360 + 360) % 360, dec * DEG];
  }
  function rd2hor(ra, dec) {
    const Hr = (st.lst * 15 - ra) * RAD, d = dec * RAD, p = st.lat * RAD;
    const el = Math.asin(Math.max(-1, Math.min(1, Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(Hr))));
    const az = Math.atan2(-Math.cos(d) * Math.sin(Hr), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(Hr));
    return [((az * DEG) % 360 + 360) % 360, el * DEG];
  }
  function hor2rd(az, el) {
    const a = az * RAD, e = el * RAD, p = st.lat * RAD;
    const dec = Math.asin(Math.max(-1, Math.min(1, Math.sin(p) * Math.sin(e) + Math.cos(p) * Math.cos(e) * Math.cos(a))));
    const Hh = Math.atan2(-Math.sin(a) * Math.cos(e), Math.cos(p) * Math.sin(e) - Math.sin(p) * Math.cos(e) * Math.cos(a));
    return [(((st.lst * 15 - Hh * DEG) % 360) + 360) % 360, dec * DEG];
  }
  const elBot = () => -8;
  function kpx() { return W > 0 ? st.fov / W : 0.1; }
  function wrap180(x) { return ((x + 540) % 360) - 180; }

  function project(ra, dec) {
    if (st.mode === 'sky') {
      const [az, el] = rd2hor(ra, dec);
      const x = W / 2 + wrap180(az - st.az0) / kpx();
      const y = H - (el - elBot()) / kpx();
      return [x, y, el, az];
    }
    const x = W / 2 - wrap180(ra - st.ra0) * st.scale;
    const y = H / 2 - (dec - st.dec0) * st.scale;
    return [x, y, 90, 0];
  }
  function unproject(x, y) {
    if (st.mode === 'sky') {
      const az = st.az0 + (x - W / 2) * kpx();
      const el = elBot() + (H - y) * kpx();
      return hor2rd(((az % 360) + 360) % 360, Math.max(-89.9, Math.min(89.9, el)));
    }
    return [(((st.ra0 - (x - W / 2) / st.scale) % 360) + 360) % 360, Math.max(-89.9, Math.min(89.9, st.dec0 + (H / 2 - y) / st.scale))];
  }

  // Smooth Camera Fly-To Animation
  let flyAnim = null;
  function flyTo(target) {
    const from = { az0: st.az0, ra0: st.ra0, dec0: st.dec0, lst: st.lst };
    const start = performance.now();
    const dur = 460;
    flyAnim = { from, to: target, start, dur };
    const step = (now) => {
      if (!flyAnim || disposed) return;
      const t = Math.min(1, (now - flyAnim.start) / flyAnim.dur);
      const ease = 1 - Math.pow(1 - t, 3);
      if (flyAnim.to.az0 != null) {
        const dAz = wrap180(flyAnim.to.az0 - flyAnim.from.az0);
        st.az0 = ((flyAnim.from.az0 + dAz * ease) % 360 + 360) % 360;
      }
      if (flyAnim.to.ra0 != null) {
        const dRa = wrap180(flyAnim.to.ra0 - flyAnim.from.ra0);
        st.ra0 = ((flyAnim.from.ra0 + dRa * ease) % 360 + 360) % 360;
      }
      if (flyAnim.to.dec0 != null) {
        st.dec0 = flyAnim.from.dec0 + (flyAnim.to.dec0 - flyAnim.from.dec0) * ease;
      }
      if (flyAnim.to.lst != null) {
        let dL = ((flyAnim.to.lst - flyAnim.from.lst + 36) % 24) - 12;
        st.lst = ((flyAnim.from.lst + dL * ease) % 24 + 24) % 24;
        $('lst').value = st.lst;
        $('lstO').textContent = fmtHours(st.lst);
      }
      draw();
      if (t < 1) requestAnimationFrame(step);
      else {
        flyAnim = null;
        seaInfo();
        updateListVisibility();
      }
    };
    requestAnimationFrame(step);
  }

  // ---------- WebGL background ----------
  const gl = glc.getContext('webgl', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  let prog = null;
  let quadBuf = null;
  const uni = {};
  const TEX = {};
  const texRequested = {};

  function compileShader(type, src) {
    const o = gl.createShader(type);
    gl.shaderSource(o, src);
    gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o));
    return o;
  }

  function loadSkyTexture(key) {
    if (!gl || texRequested[key]) return;
    texRequested[key] = true;
    const src = key === 'hild'
      ? (host.data.skyHildDataUrl || './assets/sky_hildarar.webp?v=0.21')
      : (host.data.skyEarthDataUrl || './assets/sky_earth.webp?v=0.21');
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (disposed || !gl) return;
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      TEX[key] = t;
      draw();
    };
    img.onerror = () => {
      if (!disposed) $('hint').textContent = "No s'ha pogut carregar el fons del cel.";
    };
    img.src = src;
  }

  if (gl) {
    prog = gl.createProgram();
    const vs = compileShader(gl.VERTEX_SHADER, VS);
    const fs = compileShader(gl.FRAGMENT_SHADER, FSRC);
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.useProgram(prog);
    quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ['T', 'R', 'mode', 'lat', 'lst', 'az0', 'k', 'ra0', 'dec0', 'sc', 'atm', 'eb'].forEach((n) => {
      uni[n] = gl.getUniformLocation(prog, n);
    });
    loadSkyTexture('hild');
  }

  function drawGL() {
    if (!gl || disposed) return;
    gl.viewport(0, 0, glc.width, glc.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const tx = TEX[st.sky];
    if (!tx) return;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.uniform1i(uni.T, 0);
    gl.uniform2f(uni.R, glc.width, glc.height);
    gl.uniform1f(uni.mode, st.mode === 'sky' ? 0 : 1);
    gl.uniform1f(uni.lat, st.lat);
    gl.uniform1f(uni.lst, st.lst);
    gl.uniform1f(uni.az0, st.az0);
    gl.uniform1f(uni.k, kpx() / DPR);
    gl.uniform1f(uni.ra0, st.ra0);
    gl.uniform1f(uni.dec0, st.dec0);
    gl.uniform1f(uni.sc, st.scale * DPR);
    gl.uniform1f(uni.atm, $('tAtm').checked ? 1 : 0);
    gl.uniform1f(uni.eb, elBot());
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // ---------- overlay ----------
  const sprite = (() => {
    const s = document.createElement('canvas');
    s.width = s.height = 64;
    const g = s.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.12, 'rgba(255,255,255,.9)');
    r.addColorStop(0.3, 'rgba(255,255,255,.25)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return s;
  })();

  function bvCol(bv) {
    const t = Math.max(-0.3, Math.min(1.8, bv));
    const r = t < 0.4 ? 200 + t * 100 : 255;
    const gg = t < 0.4 ? 220 + t * 60 : 255 - (t - 0.4) * 55;
    const b = t < 0.4 ? 255 : 255 - (t - 0.4) * 120;
    return [r, gg, b];
  }
  function hrzJS(az) {
    return 0.7 + 0.9 * Math.sin(az * 0.035 + 0.5) + 0.6 * Math.sin(az * 0.093 + 1.7) + 0.25 * Math.sin(az * 0.23);
  }
  const tcache = {};
  function tinted(c) {
    const k = c.map((v) => Math.round(v / 16)).join();
    if (tcache[k]) return tcache[k];
    const s = document.createElement('canvas');
    s.width = s.height = 64;
    const g = s.getContext('2d');
    g.drawImage(sprite, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = `rgb(${c.map(Math.round)})`;
    g.fillRect(0, 0, 64, 64);
    return (tcache[k] = s);
  }
  function drawStar(x, y, m, bv, el, az, alphaMul = 1) {
    if (x < -20 || y < -20 || x > W + 20 || y > H + 20) return;
    let mm = m;
    if (st.mode === 'sky') {
      if (el < hrzJS(az || 0)) return;
      if ($('tAtm').checked) {
        const e = Math.max(el, 0.5);
        mm += 0.2 / (Math.sin(e * RAD) + 0.15 * Math.pow(e + 3.885, -1.253));
      }
    }
    if (mm > 6.7) return;
    const f = Math.pow(10, -0.4 * (mm - 6.5));
    const a = Math.min(1, 0.12 + 0.4 * Math.log10(f + 1)) * alphaMul;
    const r = (1.4 + Math.max(0, 3.5 - mm) * 1.7) * FS;
    const c = bvCol(bv);
    const sat = mm < 1.5 ? Math.min(0.5, (1.5 - mm) * 0.3) : 0;
    const col = [255 + (c[0] - 255) * sat, 255 + (c[1] - 255) * sat, 255 + (c[2] - 255) * sat];
    cx.globalAlpha = a;
    cx.drawImage(tinted(col), x - r * 2, y - r * 2, r * 4, r * 4);
    cx.globalAlpha = 1;
  }
  function cStars(c) {
    return c.stars.map((p) => {
      const [ra, dec] = starRD(c, p);
      const [x, y, el, az] = project(ra, dec);
      return { x, y, el, az, ra, dec, p };
    });
  }

  function drawGrid() {
    cx.strokeStyle = 'rgba(200,190,160,.16)';
    cx.lineWidth = FS;
    const line = (fn, n) => {
      cx.beginPath();
      let pv = null;
      for (let i = 0; i <= n; i++) {
        const [ra, dec] = fn(i / n);
        const [x, y, el] = project(ra, dec);
        if (pv && Math.abs(x - pv[0]) < W * 0.5 && (st.mode !== 'sky' || el > -2)) cx.lineTo(x, y);
        else cx.moveTo(x, y);
        pv = [x, y];
      }
      cx.stroke();
    };
    for (let ra = 0; ra < 360; ra += 30) line((t) => [ra, -85 + 170 * t], 120);
    for (let d = -60; d <= 75; d += 15) line((t) => [360 * t, d], 240);
    cx.strokeStyle = 'rgba(207,227,238,.3)';
    line((t) => [360 * t, 0], 240);
  }

  function drawMeridian() {
    cx.save();
    cx.strokeStyle = 'rgba(232,213,168,.35)';
    cx.setLineDash([5 * FS, 5 * FS]);
    cx.lineWidth = 1.1 * FS;
    if (st.mode === 'sky') {
      // Meridian at Az = 180 (South) and Az = 0 (North)
      [0, 180].forEach((az) => {
        const x = W / 2 + wrap180(az - st.az0) / kpx();
        if (x < -10 || x > W + 10) return;
        const yBot = H - (hrzJS(az) - elBot()) / kpx();
        cx.beginPath();
        cx.moveTo(x, 0);
        cx.lineTo(x, yBot);
        cx.stroke();
      });
    } else {
      const mRa = ((st.lst * 15) % 360 + 360) % 360;
      const x = W / 2 - wrap180(mRa - st.ra0) * st.scale;
      if (x >= -10 && x <= W + 10) {
        cx.beginPath();
        cx.moveTo(x, 0);
        cx.lineTo(x, H);
        cx.stroke();
      }
    }
    cx.restore();
  }

  function drawCompass() {
    cx.font = `600 ${14 * FS}px Cinzel, Georgia, serif`;
    cx.textAlign = 'center';
    for (let i = 0; i < 8; i++) {
      const az = i * 45;
      const x = W / 2 + wrap180(az - st.az0) / kpx();
      if (x < -20 || x > W + 20) continue;
      const y = H - (-4 - elBot()) / kpx();
      cx.fillStyle = i === 5 ? '#cfe3ee' : '#8f8a7a';
      cx.fillText(C8[i], x, y + 5 * FS);
    }
  }

  function drawEarth() {
    if (!EARTH) return;
    // Fixed original bug: honor Estrelles de fons checkbox in Earth mode too!
    if ($('tBg').checked) {
      for (const s of EARTH.stars) {
        const [x, y, el, az] = project(s[0], s[1]);
        drawStar(x, y, s[2], s[3], el, az);
      }
    }
    cx.globalCompositeOperation = 'source-over';
    if ($('tLines').checked) {
      cx.strokeStyle = 'rgba(170,182,198,.5)';
      cx.lineWidth = 1.1 * FS;
      for (const c of EARTH.constellations) {
        for (const seg of c.lines) {
          cx.beginPath();
          let pv = null;
          for (const p of seg) {
            const [x, y, el] = project(p[0], p[1]);
            if (pv && Math.abs(x - pv[0]) < W * 0.5 && (st.mode !== 'sky' || (el > -1 && pv[2] > -1))) {
              const dx = x - pv[0], dy = y - pv[1], L = Math.hypot(dx, dy);
              if (L > 9 * FS) {
                const g = 4 * FS / L;
                cx.moveTo(pv[0] + dx * g, pv[1] + dy * g);
                cx.lineTo(x - dx * g, y - dy * g);
              }
            }
            pv = [x, y, el];
          }
          cx.stroke();
        }
      }
    }
    if ($('tNames').checked) {
      cx.font = `${12 * FS}px Cinzel, Georgia, serif`;
      cx.textAlign = 'center';
      cx.fillStyle = 'rgba(190,200,214,.75)';
      for (const c of EARTH.constellations) {
        if (c.ra == null) continue;
        const [x, y, el] = project(c.ra, c.dec);
        if (st.mode === 'sky' && el < 2) continue;
        cx.fillText(c.name, x, y);
      }
    }
  }

  function drawOverlay() {
    if (disposed || W <= 0 || H <= 0) return;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx.clearRect(0, 0, W, H);
    if ($('tGrid').checked) drawGrid();
    if ($('tMerid').checked) drawMeridian();
    cx.globalCompositeOperation = 'lighter';
    if (st.sky === 'earth') {
      drawEarth();
      cx.globalCompositeOperation = 'source-over';
      if (st.mode === 'sky') drawCompass();
      return;
    }
    if ($('tBg').checked) {
      for (const s of bgStars) {
        const [x, y, el, az] = project(s[0], s[1]);
        drawStar(x, y, s[2], s[3], el, az);
      }
    }
    const P = data.constellations.map(cStars);
    data.constellations.forEach((c, i) => {
      const dim = st.houseFilter !== 'all' && c.god !== st.houseFilter;
      P[i].forEach((q) => drawStar(q.x, q.y, q.p.m, q.p.bv, q.el, q.az, dim ? 0.25 : 1));
    });
    const ss = data.seaStar;
    const [sx, sy, se, saz] = project(ss.ra, ss.dec);
    drawStar(sx, sy, ss.m, ss.bv, se, saz);

    cx.globalCompositeOperation = 'source-over';
    const showL = $('tLines').checked;
    const showN = $('tNames').checked;

    data.constellations.forEach((c, i) => {
      const q = P[i];
      const on = st.sel === c.id;
      const dimmed = st.houseFilter !== 'all' && c.god !== st.houseFilter && !on;
      const col = GODC[c.god] || ['#e8dcb4', '#ffffff'];
      if (showL || on) {
        cx.strokeStyle = on ? col[1] : col[0];
        cx.globalAlpha = dimmed ? 0.12 : (on ? 0.96 : 0.58);
        cx.lineWidth = (on ? 1.9 : 1.15) * FS;
        cx.beginPath();
        for (const [a, b] of c.lines) {
          const A = q[a], B = q[b];
          if (!A || !B) continue;
          if (Math.abs(A.x - B.x) > W * 0.6) continue;
          if (st.mode === 'sky' && (A.el < -1 || B.el < -1)) continue;
          const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy);
          if (L < 9 * FS) continue;
          const g = 4 * FS / L;
          cx.moveTo(A.x + dx * g, A.y + dy * g);
          cx.lineTo(B.x - dx * g, B.y - dy * g);
        }
        cx.stroke();
        cx.globalAlpha = 1;
      }

      // Highlight selected star (and line-anchor star in 'line' edit mode)
      if (on && st.selStar != null && q[st.selStar]) {
        const s = q[st.selStar];
        cx.strokeStyle = col[1];
        cx.lineWidth = 1.5 * FS;
        cx.beginPath();
        cx.arc(s.x, s.y, 9 * FS, 0, Math.PI * 2);
        cx.stroke();
      }
      if (st.edit === 'line' && st.lineStart && st.lineStart.cId === c.id && q[st.lineStart.idx]) {
        const ls = q[st.lineStart.idx];
        cx.save();
        cx.strokeStyle = '#4fd1e3';
        cx.lineWidth = 1.8 * FS;
        cx.setLineDash([4 * FS, 3 * FS]);
        cx.beginPath();
        cx.arc(ls.x, ls.y, 13 * FS, 0, Math.PI * 2);
        cx.stroke();
        cx.restore();
      }

      if ((showN || on) && !dimmed) {
        const [lx, ly, le] = project(c.ra, c.dec);
        if (st.mode === 'sky' && le < 2) return;
        // Fixed label placement: only consider stars near the constellation's on-screen center
        const nearY = q.filter((s) => Math.abs(s.x - lx) < W * 0.45 && (st.mode !== 'sky' || s.el > -4)).map((s) => s.y);
        const ys = nearY.length ? Math.max(...nearY) : ly;
        cx.font = `${on ? 600 : 400} ${(on ? 15 : 13) * FS}px Cinzel, Georgia, serif`;
        cx.textAlign = 'center';
        cx.fillStyle = on ? col[1] : col[0];
        cx.globalAlpha = on ? 1 : 0.82;
        cx.fillText(c.name, lx, Math.min(ys + 22 * FS, ly + Math.max(30 * FS, c.size * 1.3 / (st.mode === 'sky' ? kpx() : 1 / st.scale))));
        cx.globalAlpha = 1;
      }
    });

    if (se > -1 || st.mode !== 'sky') {
      cx.strokeStyle = st.selSea ? '#ffffff' : '#9fc3d6';
      cx.globalAlpha = st.selSea ? 1 : 0.82;
      cx.lineWidth = (st.selSea ? 1.8 : 1.1) * FS;
      cx.beginPath();
      cx.arc(sx, sy, 12 * FS, 0, Math.PI * 2);
      cx.stroke();
      cx.font = `600 ${13 * FS}px Cinzel, Georgia, serif`;
      cx.fillStyle = '#cfe3ee';
      cx.textAlign = 'left';
      cx.fillText('The Sea Star', sx + 16 * FS, sy + 4 * FS);
      cx.globalAlpha = 1;
    }

    if ($('tNames').checked) {
      (data.galaxies || GALDEF).forEach((g) => {
        const [x, y, el] = project(g.ra, g.dec);
        if (st.mode === 'sky' && el < 2) return;
        if (x < -100 || x > W + 100 || y < -20 || y > H + 20) return;
        cx.font = `italic ${16 * FS}px Georgia, serif`;
        cx.textAlign = 'center';
        cx.fillStyle = 'rgba(232,226,208,.78)';
        cx.fillText(g.name, x, y);
      });
    }
    if (st.mode === 'sky') drawCompass();
  }

  let raf = 0;
  function draw() {
    if (raf || disposed) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (disposed) return;
      drawGL();
      drawOverlay();
    });
  }

  function resize() {
    if (disposed) return;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = stage.clientWidth;
    H = stage.clientHeight;
    if (W <= 0 || H <= 0) return;
    for (const c of [glc, ov]) {
      c.width = Math.round(W * DPR);
      c.height = Math.round(H * DPR);
    }
    draw();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(stage);

  // ---------- Sea Star ephemeris & quick jumps ----------
  const c8 = (a) => C8[Math.round((((a % 360) + 360) % 360) / 45) % 8];

  function computeSeaEphemeris() {
    const s = data.seaStar;
    const p = st.lat * RAD, d = s.dec * RAD;
    const cosP = Math.cos(p);
    const cA = Math.abs(cosP) < 1e-6 ? (Math.sin(p) * Math.sin(d) > 0 ? 2 : -2) : Math.sin(d) / cosP;
    const mx = 90 - Math.abs(st.lat - s.dec);
    const cosH0 = -Math.tan(p) * Math.tan(d);
    const transitLst = s.ra / 15;
    let riseLst = null, setLst = null, riseAz = null, setAz = null;
    if (cosH0 > -1 && cosH0 < 1 && cA > -1 && cA < 1) {
      const H0h = (Math.acos(cosH0) * DEG) / 15;
      riseLst = ((transitLst - H0h) % 24 + 24) % 24;
      setLst = ((transitLst + H0h) % 24 + 24) % 24;
      riseAz = Math.acos(cA) * DEG;
      setAz = 360 - riseAz;
    }
    return { cA, mx, transitLst, riseLst, setLst, riseAz, setAz };
  }

  function seaInfo() {
    const s = data.seaStar;
    const ep = computeSeaEphemeris();
    let html = `<b>The Sea Star</b> · AR ${s.ra.toFixed(1)}° (${fmtHours(s.ra / 15)}), dec ${s.dec.toFixed(1)}°, mag ${s.m.toFixed(1)}<br>`;
    if (ep.cA <= -1) {
      html += `A ${fmtLat(st.lat)} no surt mai: resta sota l'horitzó.`;
    } else if (ep.cA >= 1) {
      html += `A ${fmtLat(st.lat)} és circumpolar (no es pon mai). Culminació a ${fmtHours(ep.transitLst)} (${ep.mx.toFixed(0)}°).`;
    } else {
      html += `A ${fmtLat(st.lat)} surt pel ${c8(ep.riseAz)} (${ep.riseAz.toFixed(0)}°, <b>${fmtHours(ep.riseLst)}</b>) i es pon pel <b style="font-family:inherit">${c8(ep.setAz)}</b> (${ep.setAz.toFixed(0)}°, <b>${fmtHours(ep.setLst)}</b>). Alçada màx. ${ep.mx.toFixed(0)}°.`;
    }
    const limN = Math.min(90, 90 + s.dec);
    html += `<br><span class="cel-muted">Visible fins a ${limN.toFixed(0)}° N.</span>`;
    if (ep.riseLst != null) {
      html += `<div class="cel-chips" style="margin-top:6px;">
        <button type="button" class="cel-chip" data-sea-jump="rise">Sortida (${fmtHours(ep.riseLst)})</button>
        <button type="button" class="cel-chip" data-sea-jump="transit">Culminació (${fmtHours(ep.transitLst)})</button>
        <button type="button" class="cel-chip" data-sea-jump="set">Posta ${c8(ep.setAz)} (${fmtHours(ep.setLst)})</button>
        <button type="button" class="cel-chip" data-sea-jump="edit">Editar</button>
      </div>`;
    }
    $('seaInfo').innerHTML = html;
    $('seaInfo').querySelectorAll('[data-sea-jump]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.dataset.seaJump;
        if (act === 'edit') { selectSea(); return; }
        setMode('sky');
        if (act === 'rise') flyTo({ lst: (ep.riseLst + 0.35) % 24, az0: ep.riseAz });
        if (act === 'transit') flyTo({ lst: ep.transitLst, az0: st.lat >= s.dec ? 180 : 0 });
        if (act === 'set') flyTo({ lst: (ep.setLst - 0.35 + 24) % 24, az0: ep.setAz });
      };
    });
  }

  function buildGalaxyChips() {
    const wrap = $('galChips');
    const gals = data.galaxies || GALDEF;
    wrap.innerHTML = gals.map((g, idx) => `<button type="button" class="cel-chip" data-gal="${idx}">✦ ${g.name}${gals.filter((x) => x.name === g.name).length > 1 ? (g.dec > 0 ? ' (N)' : ' (S)') : ''}</button>`).join('');
    wrap.querySelectorAll('[data-gal]').forEach((b) => {
      b.onclick = () => {
        const g = gals[+b.dataset.gal];
        if (!g) return;
        if (st.mode === 'chart') flyTo({ ra0: g.ra, dec0: g.dec });
        else {
          const [az, el] = rd2hor(g.ra, g.dec);
          if (el > 4) flyTo({ az0: az });
          else {
            const targetLst = g.ra / 15;
            const targetAz = st.lat >= g.dec ? 180 : 0;
            flyTo({ lst: targetLst, az0: targetAz });
            msg(`Centrant ${g.name} a la seva culminació (${fmtHours(targetLst)}).`);
          }
        }
      };
    });
  }

  // ---------- side panel ----------
  function selC() { return data.constellations.find((c) => c.id === st.sel); }
  function msg(t) { $('msg').textContent = t; }

  function updateListVisibility() {
    let visibleCount = 0;
    const btns = $('list').querySelectorAll('[data-cid]');
    btns.forEach((b) => {
      const c = data.constellations.find((x) => x.id === b.dataset.cid);
      if (!c) return;
      const [, el] = rd2hor(c.ra, c.dec);
      const badge = b.querySelector('.cel-alt');
      if (el > 1) {
        visibleCount++;
        if (badge) { badge.textContent = `▲ ${Math.round(el)}°`; badge.className = 'cel-alt up'; }
      } else {
        if (badge) { badge.textContent = '—'; badge.className = 'cel-alt down'; }
      }
    });
    const vc = $('visCount');
    if (vc) vc.textContent = `(${visibleCount}/25 visibles)`;
  }

  function buildList() {
    const L = $('list');
    L.innerHTML = '';
    const q = st.searchQuery.trim().toLowerCase();
    GODS.forEach((g) => {
      if (st.houseFilter !== 'all' && st.houseFilter !== g) return;
      const items = data.constellations.filter((c) => c.god === g && (!q || c.name.toLowerCase().includes(q) || g.toLowerCase().includes(q)));
      if (!items.length) return;
      const h = document.createElement('div');
      h.className = 'cel-god';
      h.innerHTML = `<i style="background:${GODC[g][0]}"></i><span>${g}</span>`;
      L.appendChild(h);
      items.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.cid = c.id;
        b.className = 'cel-con' + (st.sel === c.id ? ' on' : '');
        const mInfo = monthByConstName.get(c.name.toLowerCase());
        const mTag = mInfo ? `<span class="cel-mtag" title="Mes ${romanNum(mInfo.index)} (${mInfo.season})">${romanNum(mInfo.index)}</span>` : '';
        b.innerHTML = `<span class="cel-con-nm">${c.name} ${mTag}</span><span class="cel-alt"></span>`;
        b.onclick = () => select(c.id, null, true);
        L.appendChild(b);
      });
    });
    updateListVisibility();
  }

  function selectSea() {
    st.sel = null;
    st.selStar = null;
    st.selSea = true;
    st.lineStart = null;
    buildList();
    buildSel();
    draw();
  }

  function buildSel() {
    const B = $('selBox');
    if (st.selSea) {
      const ss = data.seaStar;
      B.innerHTML = `
        <div class="cel-nm" style="color:#cfe3ee;">The Sea Star</div>
        <div class="cel-muted" data-cel="seaPos"></div>
        <div class="cel-row"><label>Magnitud</label><input data-cel="seaMag" type="range" min="-2.0" max="4.0" step="0.05"><output data-cel="seaMagO"></output></div>
        <div class="cel-row"><label>Color B-V</label><input data-cel="seaBv" type="range" min="-0.3" max="1.8" step="0.05"><output data-cel="seaBvO"></output></div>
        <p class="cel-muted" style="margin:6px 0 0;">Arrossega The Sea Star directament al cel per recol·locar-la.</p>
      `;
      const upd = () => {
        $('seaPos').textContent = `AR ${ss.ra.toFixed(1)}° (${fmtHours(ss.ra / 15)}), dec ${ss.dec.toFixed(1)}° · ${bvLabel(ss.bv)}`;
        $('seaMagO').textContent = ss.m.toFixed(2);
        $('seaBvO').textContent = ss.bv.toFixed(2);
      };
      $('seaMag').value = ss.m;
      $('seaBv').value = ss.bv;
      upd();
      let pushed = false;
      $('seaMag').oninput = (e) => { if (!pushed) { pushUndo(); pushed = true; } ss.m = +e.target.value; upd(); changed(); };
      $('seaMag').onchange = () => { pushed = false; };
      $('seaBv').oninput = (e) => { if (!pushed) { pushUndo(); pushed = true; } ss.bv = +e.target.value; upd(); changed(); };
      $('seaBv').onchange = () => { pushed = false; };
      return;
    }

    const c = selC();
    if (!c) {
      B.innerHTML = '<span class="cel-muted">Toca una constel·lació, estrella o The Sea Star al cel o a la llista.</span>';
      return;
    }
    const s = st.selStar != null ? c.stars[st.selStar] : null;
    const wl = wardenLore.get(`${c.god}::${c.name.toLowerCase()}`);
    const ml = monthByConstName.get(c.name.toLowerCase());
    const col = GODC[c.god] || ['#e8dcb4', '#ffffff'];

    const loreHtml = wl ? `
      <div class="cel-lore-card" style="border-left-color:${col[0]};">
        <div class="cel-lore-meta">
          <span>Carta ${romanNum(wl.num)} · ${c.god}</span>
          ${ml ? `<span class="cel-mtag-lg">Mes ${romanNum(ml.index)} · ${ml.season}</span>` : ''}
        </div>
        <div class="cel-lore-omen">«${wl.omen}»</div>
        <div class="cel-lore-dream">Terra de Somnis: <strong>${wl.dreamPlace}</strong> · <em>${wl.godObj.motto}</em></div>
        <button type="button" class="cel-link-btn" data-cel="goDecks">Obrir a Folio IX · Sacred Decks →</button>
      </div>
    ` : '';

    B.innerHTML = `
      <div class="cel-nm" style="color:${col[1]}"></div>
      <div class="cel-muted" data-cel="sPos"></div>
      ${loreHtml}
      <div class="cel-row"><label>Rotació</label><input data-cel="sRot" type="range" min="-180" max="180" step="1"><output data-cel="sRotO"></output></div>
      <div class="cel-row"><label>Mida</label><input data-cel="sSize" type="range" min="3" max="20" step="0.25"><output data-cel="sSizeO"></output></div>
      ${s ? `
        <div class="cel-star-box">
          <div class="cel-muted" style="margin-bottom:4px;">Estrella #${st.selStar + 1} · <span data-cel="sBvTxt">${bvLabel(s.bv)}</span></div>
          <div class="cel-row"><label>Magnitud</label><input data-cel="sMag" type="range" min="-1.5" max="6" step="0.05"><output data-cel="sMagO"></output></div>
          <div class="cel-row"><label>Color B-V</label><input data-cel="sBv" type="range" min="-0.3" max="1.8" step="0.05"><output data-cel="sBvO"></output></div>
        </div>
      ` : '<p class="cel-muted" style="margin:6px 0 0;">Toca una estrella per ajustar-ne magnitud i color B-V.</p>'}
      <div class="cel-chips" style="margin-top:8px;">
        <button type="button" class="cel-chip" data-cel="bAddStar">+ Afegir estrella</button>
        ${s ? `<button type="button" class="cel-chip cel-chip-danger" data-cel="bDelStar">Eliminar estrella #${st.selStar + 1}</button>` : ''}
        <button type="button" class="cel-chip" data-cel="bCulm">Portar al meridià</button>
      </div>
    `;

    B.querySelector('.cel-nm').textContent = `${c.name} · ${c.god}`;
    const upd = () => {
      $('sPos').textContent = `Centre: AR ${c.ra.toFixed(1)}° (${fmtHours(c.ra / 15)}), dec ${c.dec.toFixed(1)}° · ${c.stars.length} ★ · ${c.lines.length} línies`;
      $('sRotO').textContent = `${c.rot.toFixed(0)}°`;
      $('sSizeO').textContent = `${(c.size * 2).toFixed(0)}°`;
      if (s) {
        $('sMagO').textContent = s.m.toFixed(2);
        $('sBvO').textContent = s.bv.toFixed(2);
        $('sBvTxt').textContent = bvLabel(s.bv);
      }
    };
    $('sRot').value = c.rot;
    $('sSize').value = c.size;
    if (s) { $('sMag').value = s.m; $('sBv').value = s.bv; }
    upd();

    let sliderUndoPushed = false;
    const bindSlider = (el, fn) => {
      el.oninput = (e) => {
        if (!sliderUndoPushed) { pushUndo(); sliderUndoPushed = true; }
        fn(+e.target.value);
        upd();
        changed();
      };
      el.onchange = () => { sliderUndoPushed = false; };
    };
    bindSlider($('sRot'), (v) => { c.rot = v; });
    bindSlider($('sSize'), (v) => { c.size = v; });
    if (s) {
      bindSlider($('sMag'), (v) => { s.m = v; });
      bindSlider($('sBv'), (v) => { s.bv = v; });
    }

    const goDecks = $('goDecks');
    if (goDecks) goDecks.onclick = () => host.navigate('decks', { god: c.god, warden: c.name });

    $('bAddStar').onclick = () => {
      pushUndo();
      c.stars.push({ x: (Math.random() - 0.5) * 0.4, y: (Math.random() - 0.5) * 0.4, m: 2.2, bv: 0.35 });
      st.selStar = c.stars.length - 1;
      buildSel();
      changed();
      msg(`Estrella #${c.stars.length} afegida a ${c.name}. Arrossega-la en mode Estrella.`);
    };

    const delBtn = $('bDelStar');
    if (delBtn && s) {
      delBtn.onclick = () => {
        if (c.stars.length <= 2) { msg('Una constel·lació necessita almenys 2 estrelles.'); return; }
        pushUndo();
        const idx = st.selStar;
        c.stars.splice(idx, 1);
        c.lines = c.lines
          .filter(([a, b]) => a !== idx && b !== idx)
          .map(([a, b]) => [a > idx ? a - 1 : a, b > idx ? b - 1 : b]);
        st.selStar = null;
        st.lineStart = null;
        buildSel();
        changed();
        msg(`Estrella eliminada de ${c.name}.`);
      };
    }

    $('bCulm').onclick = () => {
      const targetLst = c.ra / 15;
      if (st.mode === 'chart') flyTo({ ra0: c.ra, dec0: c.dec });
      else flyTo({ lst: targetLst, az0: st.lat >= c.dec ? 180 : 0 });
      msg(`${c.name} al meridià (${fmtHours(targetLst)}).`);
    };
  }

  function select(id, star, center) {
    st.sel = id;
    st.selStar = star;
    st.selSea = false;
    buildList();
    buildSel();
    if (center) {
      const c = selC();
      if (c) {
        if (st.mode === 'chart') {
          flyTo({ ra0: c.ra, dec0: c.dec });
        } else {
          const [az, el] = rd2hor(c.ra, c.dec);
          if (el > -5) flyTo({ az0: az });
          else msg(`${c.name} ara és sota l'horitzó (${Math.round(el)}°): clica «Portar al meridià» o mira la Carta.`);
        }
      }
    }
    draw();
  }

  let saveT = 0;
  function changed(persist = true) {
    draw();
    if (persist) {
      clearTimeout(saveT);
      saveT = setTimeout(() => {
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (_) {}
      }, 350);
    }
    seaInfo();
    updateListVisibility();
  }

  // ---------- controls ----------
  const bind = (id, key, fmt) => {
    const el = $(id), o = $(id + 'O');
    el.value = st[key];
    const f = () => {
      st[key] = +el.value;
      o.textContent = fmt(st[key]);
      draw();
      seaInfo();
      if (key === 'lat' || key === 'lst') updateListVisibility();
    };
    el.oninput = f;
    f();
  };
  bind('lat', 'lat', fmtLat);
  bind('lst', 'lst', fmtHours);
  bind('fov', 'fov', (v) => `${v}°`);

  // Latitude preset dropdown (replaces 5-button wall per R2)
  const latSel = $('latPresetSel');
  if (latSel) {
    latSel.onchange = () => {
      if (latSel.value === '') return;
      $('lat').value = latSel.value;
      $('lat').oninput();
      const lbl = latSel.options[latSel.selectedIndex]?.textContent || `${latSel.value}°`;
      msg(`Latitud ajustada a ${lbl}.`);
    };
  }

  // 12-Month God-Season Sky Clock
  function applyMonthClock() {
    const idx = +$('monthSel').value;
    if (!idx) return;
    const m = months12.find((x) => x.index === idx);
    if (!m) return;
    const matchName = m.name.toLowerCase() === 'the burned' ? 'the burnt' : m.name.toLowerCase();
    const con = data.constellations.find((c) => c.name.toLowerCase() === matchName);
    if (!con) return;
    const dh = +$('nightSel').value || 0;
    const targetLst = ((con.ra / 15 + dh) % 24 + 24) % 24;
    flyTo({ lst: targetLst, az0: st.lat >= con.dec ? 180 : 0 });
    select(con.id, null, false);
    msg(`Mes ${romanNum(m.index)} (${m.name}) · ${con.name} dominant el cel (${fmtHours(targetLst)}).`);
  }
  $('monthSel').onchange = applyMonthClock;
  $('nightSel').onchange = applyMonthClock;

  // House Isolation Dropdown (replaces 6-button wall per R2)
  const houseSel = $('houseSel');
  if (houseSel) {
    houseSel.onchange = () => {
      st.houseFilter = houseSel.value;
      buildList();
      draw();
    };
  }

  ['tLines', 'tNames', 'tGrid', 'tBg', 'tAtm', 'tMerid'].forEach((i) => { $(i).onchange = draw; });

  function updateHint() {
    if (st.sky === 'earth') {
      $('hint').textContent = st.mode === 'sky'
        ? 'Cel de la Terra · arrossega per girar la mirada · roda o pessic per fer zoom'
        : 'Cel de la Terra · carta equirectangular · AR creix cap a l\'esquerra';
      return;
    }
    if (st.edit === 'line') {
      $('hint').textContent = st.lineStart
        ? 'Mode Línies: clica una segona estrella de la mateixa constel·lació per connectar/desconnectar la línia (Esc per cancel·lar)'
        : 'Mode Línies: clica una primera estrella per començar o esborrar una línia de constel·lació';
      return;
    }
    $('hint').textContent = st.mode === 'sky'
      ? (st.edit === 'star'
        ? 'Mode Estrella: arrossega qualsevol estrella per moure-la individualment · roda o pessic per fer zoom'
        : 'Arrossega el cel per girar la mirada · roda o pessic per fer zoom · arrossega una estrella per moure la seva constel·lació')
      : "Arrossega per desplaçar la carta · roda o pessic per fer zoom · AR creix cap a l'esquerra, com mirant amunt";
  }

  function setMode(m) {
    st.mode = m;
    $('mSky').classList.toggle('on', m === 'sky');
    $('mChart').classList.toggle('on', m === 'chart');
    updateHint();
    draw();
  }
  $('mSky').onclick = () => setMode('sky');
  $('mChart').onclick = () => setMode('chart');

  function setEdit(m) {
    st.edit = m;
    st.lineStart = null;
    $('eCon').classList.toggle('on', m === 'con');
    $('eStar').classList.toggle('on', m === 'star');
    $('eLine').classList.toggle('on', m === 'line');
    updateHint();
    draw();
  }
  $('eCon').onclick = () => setEdit('con');
  $('eStar').onclick = () => setEdit('star');
  $('eLine').onclick = () => setEdit('line');

  $('bUndo').onclick = doUndo;
  $('bRedo').onclick = doRedo;

  $('bNight').onclick = () => {
    st.nightVision = !st.nightVision;
    $('app').classList.toggle('cel-night-vision', st.nightVision);
    $('bNight').classList.toggle('on', st.nightVision);
  };
  $('bHelp').onclick = () => $('helpDlg').showModal();

  $('search').oninput = (e) => {
    st.searchQuery = e.target.value;
    buildList();
  };

  let playRaf = 0;
  let last = 0;
  $('speedSel').onchange = (e) => { st.playSpeed = +e.target.value || 1; };
  function tick(t) {
    if (!st.play || disposed) return;
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    st.lst = (st.lst + dt * 0.4 * st.playSpeed) % 24;
    $('lst').value = st.lst;
    $('lstO').textContent = fmtHours(st.lst);
    draw();
    playRaf = requestAnimationFrame(tick);
  }
  function togglePlay() {
    st.play = !st.play;
    $('play').textContent = st.play ? 'Aturar' : 'Fer girar el cel';
    last = 0;
    if (st.play) playRaf = requestAnimationFrame(tick);
    else { seaInfo(); updateListVisibility(); }
  }
  $('play').onclick = togglePlay;

  async function ensureEarthLoaded() {
    loadSkyTexture('earth');
    if (EARTH || earthLoading) return;
    earthLoading = true;
    msg('Carregant el catàleg del cel de la Terra (5.044 estrelles)…');
    try {
      const res = await fetch('./data/earth_sky.json?v=0.21');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      EARTH = await res.json();
      host.data.earthSky = EARTH;
      if (!disposed) {
        msg('Cel de la Terra carregat.');
        draw();
      }
    } catch (_) {
      if (!disposed) msg("No s'ha pogut carregar el catàleg de la Terra.");
    } finally {
      earthLoading = false;
    }
  }

  function setSky(k) {
    st.sky = k;
    st.lineStart = null;
    $('kH').classList.toggle('on', k === 'hild');
    $('kE').classList.toggle('on', k === 'earth');
    $('hOnly').hidden = k === 'earth';
    $('houseWrap').hidden = k === 'earth';
    $('earthNote').hidden = k !== 'earth';
    $('eSeg').style.display = k === 'earth' ? 'none' : '';
    $('uSeg').style.display = k === 'earth' ? 'none' : '';
    $('lookSea').style.display = k === 'earth' ? 'none' : '';
    if (k === 'earth') ensureEarthLoaded();
    updateHint();
    draw();
  }
  $('kH').onclick = () => setSky('hild');
  $('kE').onclick = () => setSky('earth');

  // High-res 3600x2000 Equirectangular Chart PNG Export (with Elder God House Legend)
  function exportChart() {
    const sv = { W, H, DPR, mode: st.mode, ra0: st.ra0, dec0: st.dec0, scale: st.scale, grid: $('tGrid').checked, houseFilter: st.houseFilter };
    const CW = 3600, CH = 1800, TOP = 110, BOT = 120;
    W = CW; H = CH; DPR = 1; FS = 2;
    st.mode = 'chart'; st.ra0 = 180; st.dec0 = 0; st.scale = 10; $('tGrid').checked = true; st.houseFilter = 'all';
    glc.width = CW; glc.height = CH; ov.width = CW; ov.height = CH;
    drawGL(); drawOverlay();
    const out = document.createElement('canvas');
    out.width = CW; out.height = CH + TOP + BOT;
    const o = out.getContext('2d');
    o.fillStyle = '#050507';
    o.fillRect(0, 0, out.width, out.height);
    o.drawImage(glc, 0, TOP);
    o.drawImage(ov, 0, TOP);
    o.fillStyle = '#e8dcb4';
    o.font = '600 54px Cinzel, Georgia, serif';
    o.textAlign = 'left';
    o.fillText(st.sky === 'earth' ? 'El cel de la Terra' : 'Cel de Hildarar', 40, 74);
    o.font = 'italic 28px Georgia, serif';
    o.fillStyle = '#a39d8a';
    o.textAlign = 'right';
    o.fillText("Carta celeste completa · l'ascensió recta creix cap a l'esquerra, com mirant amunt", CW - 40, 70);
    o.font = '26px Georgia, serif';
    o.fillStyle = '#a39d8a';
    o.textAlign = 'center';
    for (let h = 0; h < 24; h += 2) {
      const x = CW / 2 - wrap180(h * 15 - 180) * 10;
      o.fillText(`${h}h`, x, CH + TOP + 42);
    }
    o.textAlign = 'left';
    for (let d = -60; d <= 75; d += 15) {
      o.fillText((d > 0 ? '+' : '') + d + '°', 12, TOP + CH / 2 - d * 10 - 8);
    }
    // Elder God House Legend on Hildarar chart
    if (st.sky === 'hild') {
      let lx = 44;
      const ly = CH + TOP + 92;
      o.font = '600 24px Cinzel, Georgia, serif';
      GODS.forEach((g) => {
        o.fillStyle = GODC[g][0];
        o.beginPath();
        o.arc(lx, ly - 8, 9, 0, Math.PI * 2);
        o.fill();
        o.fillStyle = GODC[g][1];
        o.fillText(g, lx + 18, ly);
        lx += o.measureText(g).width + 72;
      });
    }
    W = sv.W; H = sv.H; DPR = sv.DPR; FS = 1;
    st.mode = sv.mode; st.ra0 = sv.ra0; st.dec0 = sv.dec0; st.scale = sv.scale; $('tGrid').checked = sv.grid; st.houseFilter = sv.houseFilter;
    resize(); drawGL(); drawOverlay();
    return out;
  }

  // Current Sky-Dome / Viewport Snapshot PNG Export
  function exportCurrentView() {
    drawGL(); drawOverlay();
    const out = document.createElement('canvas');
    out.width = glc.width;
    out.height = glc.height;
    const o = out.getContext('2d');
    o.fillStyle = '#050507';
    o.fillRect(0, 0, out.width, out.height);
    o.drawImage(glc, 0, 0);
    o.drawImage(ov, 0, 0);
    // Subtle archival caption stamp in bottom-left
    o.fillStyle = 'rgba(232,220,180,.78)';
    o.font = `600 ${Math.round(16 * DPR)}px Cinzel, Georgia, serif`;
    o.textAlign = 'left';
    const stamp = st.mode === 'sky'
      ? `${st.sky === 'earth' ? 'Terra' : 'Cel de Hildarar'} · ${fmtLat(st.lat)} · LST ${fmtHours(st.lst)} · Az ${Math.round(st.az0)}°`
      : `${st.sky === 'earth' ? 'Terra' : 'Cel de Hildarar'} · Carta AR ${st.ra0.toFixed(0)}° Dec ${st.dec0.toFixed(0)}°`;
    o.fillText(stamp, Math.round(16 * DPR), out.height - Math.round(16 * DPR));
    return out;
  }

  function saveBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    msg(`Descarregada ${name}.`);
    host.toast(`Descarregada ${name}`, 'ok');
  }

  $('bDl').onclick = () => {
    msg('Generant la carta 3600×2030…');
    const c = exportChart();
    c.toBlob((b) => {
      if (b) saveBlob(b, st.sky === 'earth' ? 'Cel_de_la_Terra.png' : 'Cel_de_Hildarar.png');
    }, 'image/png');
  };

  $('bSnap').onclick = () => {
    const c = exportCurrentView();
    c.toBlob((b) => {
      if (b) saveBlob(b, st.sky === 'earth' ? 'Vista_Cel_Terra.png' : 'Vista_Cel_Hildarar.png');
    }, 'image/png');
  };

  $('lookSea').onclick = () => {
    setMode('sky');
    flyTo({ az0: 225 });
  };

  // ---------- pointer & hover telemetry ----------
  let drag = null;
  const ptrs = new Map();
  function hit(x, y) {
    if (st.sky === 'earth') return null;
    let best = null, bd = 15;
    data.constellations.forEach((c) => {
      if (st.houseFilter !== 'all' && c.god !== st.houseFilter) return;
      cStars(c).forEach((q, i) => {
        if (st.mode === 'sky' && q.el < 0) return;
        const d = Math.hypot(q.x - x, q.y - y);
        if (d < bd) { bd = d; best = { c, i, q }; }
      });
    });
    const [sx, sy, se] = project(data.seaStar.ra, data.seaStar.dec);
    if (Math.hypot(sx - x, sy - y) < bd && (st.mode !== 'sky' || se > 0)) best = { sea: true };
    return best;
  }

  function updateTelemetry(x, y) {
    const [ra, dec] = unproject(x, y);
    const h = hit(x, y);
    stage.style.cursor = h ? (st.edit === 'line' ? 'crosshair' : 'pointer') : (drag ? 'grabbing' : 'grab');
    let extra = '';
    if (h?.sea) extra = ` · <strong style="color:#cfe3ee;">The Sea Star</strong> (mag ${data.seaStar.m.toFixed(1)})`;
    else if (h?.c) extra = ` · <strong style="color:${GODC[h.c.god][1]};">${h.c.name}</strong> ★#${h.i + 1} (mag ${h.c.stars[h.i].m.toFixed(2)})`;
    else if (st.sky === 'hild') {
      // Check galaxy proximity
      const gal = (data.galaxies || GALDEF).find((g) => {
        const [gx, gy, el] = project(g.ra, g.dec);
        return (st.mode !== 'sky' || el > 0) && Math.hypot(gx - x, gy - y) < 28;
      });
      if (gal) extra = ` · <em>${gal.name}</em>`;
    }
    if (st.mode === 'sky') {
      const az = ((st.az0 + (x - W / 2) * kpx()) % 360 + 360) % 360;
      const el = elBot() + (H - y) * kpx();
      $('telemetry').innerHTML = `Az ${az.toFixed(0)}° (${c8(az)}) · Alt ${el >= 0 ? '+' : ''}${el.toFixed(0)}° · AR ${fmtHours(ra / 15)} · Dec ${dec >= 0 ? '+' : ''}${dec.toFixed(1)}°${extra}`;
    } else {
      $('telemetry').innerHTML = `AR ${ra.toFixed(1)}° (${fmtHours(ra / 15)}) · Dec ${dec >= 0 ? '+' : ''}${dec.toFixed(1)}°${extra}`;
    }
  }

  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.cel-top') || e.target.closest('.cel-hud-bottom')) return;
    flyAnim = null;
    stage.setPointerCapture(e.pointerId);
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    ptrs.set(e.pointerId, [x, y]);
    if (ptrs.size === 2) {
      drag = {
        pinch: Math.hypot(...[...ptrs.values()].reduce((a, b) => [a[0] - b[0], a[1] - b[1]])),
        fov: st.fov,
        scale: st.scale,
      };
      return;
    }
    const h = hit(x, y);
    const [ra, dec] = unproject(x, y);

    // Line-Editor mode: click star A -> click star B in same constellation to toggle edge
    if (st.edit === 'line' && h && h.c) {
      select(h.c.id, h.i, false);
      if (!st.lineStart || st.lineStart.cId !== h.c.id) {
        st.lineStart = { cId: h.c.id, idx: h.i };
        updateHint();
        draw();
      } else if (st.lineStart.idx === h.i) {
        st.lineStart = null;
        updateHint();
        draw();
      } else {
        const a = st.lineStart.idx, b = h.i;
        pushUndo();
        const existing = h.c.lines.findIndex(([u, v]) => (u === a && v === b) || (u === b && v === a));
        if (existing >= 0) {
          h.c.lines.splice(existing, 1);
          msg(`Línia esborrada a ${h.c.name}.`);
        } else {
          h.c.lines.push([a, b]);
          msg(`Línia connectada a ${h.c.name} (#${a + 1}–#${b + 1}).`);
        }
        st.lineStart = null;
        updateHint();
        buildSel();
        changed();
      }
      return;
    }

    if (h && h.sea) {
      selectSea();
      drag = { sea: true, undoDone: false };
    } else if (h) {
      const star = st.edit === 'star' || e.altKey || e.shiftKey;
      select(h.c.id, h.i, false);
      drag = star
        ? { star: h.i, c: h.c, undoDone: false }
        : { con: h.c, ra, dec, cra: h.c.ra, cdec: h.c.dec, undoDone: false };
    } else {
      drag = { pan: true, x, y, az0: st.az0, ra0: st.ra0, dec0: st.dec0 };
    }
  });

  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (!drag) {
      updateTelemetry(x, y);
      return;
    }
    ptrs.set(e.pointerId, [x, y]);
    if (drag.pinch && ptrs.size === 2) {
      const d = Math.hypot(...[...ptrs.values()].reduce((a, b) => [a[0] - b[0], a[1] - b[1]]));
      const f = drag.pinch / d;
      if (st.mode === 'sky') {
        st.fov = Math.max(40, Math.min(180, drag.fov * f));
        $('fov').value = st.fov;
        $('fovO').textContent = `${Math.round(st.fov)}°`;
      } else {
        st.scale = Math.max(1.5, Math.min(40, drag.scale / f));
      }
      draw();
      return;
    }
    const [ra, dec] = unproject(x, y);
    if (drag.pan) {
      if (st.mode === 'sky') st.az0 = ((drag.az0 - (x - drag.x) * kpx()) % 360 + 360) % 360;
      else {
        st.ra0 = ((drag.ra0 + (x - drag.x) / st.scale) % 360 + 360) % 360;
        st.dec0 = Math.max(-80, Math.min(80, drag.dec0 + (y - drag.y) / st.scale));
      }
      draw();
    } else if (drag.sea) {
      if (!drag.undoDone) { pushUndo(); drag.undoDone = true; }
      data.seaStar.ra = ra;
      data.seaStar.dec = dec;
      buildSel();
      changed();
    } else if (drag.con) {
      if (!drag.undoDone) { pushUndo(); drag.undoDone = true; }
      const c = drag.con;
      c.ra = ((drag.cra + wrap180(ra - drag.ra)) % 360 + 360) % 360;
      c.dec = Math.max(-85, Math.min(85, drag.cdec + (dec - drag.dec)));
      buildSel();
      changed();
    } else if (drag.star != null) {
      if (!drag.undoDone) { pushUndo(); drag.undoDone = true; }
      const c = drag.c;
      const [lx, ly] = toLocal(c, ra, dec);
      c.stars[drag.star].x = lx;
      c.stars[drag.star].y = ly;
      changed();
    }
    updateTelemetry(x, y);
  });

  const endPtr = (e) => {
    ptrs.delete(e.pointerId);
    if (ptrs.size === 0) drag = null;
  };
  stage.addEventListener('pointerup', endPtr);
  stage.addEventListener('pointercancel', endPtr);

  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const f = Math.exp(e.deltaY * 0.001);
    if (st.mode === 'sky') {
      st.fov = Math.max(40, Math.min(180, st.fov * f));
      $('fov').value = st.fov;
      $('fovO').textContent = `${Math.round(st.fov)}°`;
    } else {
      st.scale = Math.max(1.5, Math.min(40, st.scale / f));
    }
    draw();
  }, { passive: false });

  const onKeyDown = (e) => {
    if (e.target.matches('input,textarea,select')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) doRedo();
      else doUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      doRedo();
      return;
    }
    if (e.key === 'Escape' && st.lineStart) {
      st.lineStart = null;
      updateHint();
      draw();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      togglePlay();
      return;
    }
    const c = selC();
    if (!c) return;
    if (e.key === 'r' || e.key === 'R') { pushUndo(); c.rot += e.shiftKey ? -5 : 5; buildSel(); changed(); }
    if (e.key === '+' || e.key === '=') { pushUndo(); c.size = Math.min(20, c.size + 0.25); buildSel(); changed(); }
    if (e.key === '-') { pushUndo(); c.size = Math.max(3, c.size - 0.25); buildSel(); changed(); }
  };
  window.addEventListener('keydown', onKeyDown);

  // ---------- data I/O ----------
  $('bCopy').onclick = async () => {
    const t = JSON.stringify(data, null, 1);
    try {
      await navigator.clipboard.writeText(t);
      msg("JSON copiat. Enganxa'l on vulguis o envia-me'l per fer els renders.");
      host.toast('JSON del cel copiat al porta-retalls', 'ok');
    } catch (_) {
      $('impTxt').value = t;
      $('dlg').showModal();
      msg('El navegador no deixa copiar directament: selecciona el text del quadre.');
    }
  };
  $('bImp').onclick = () => {
    $('impTxt').value = '';
    $('dlg').showModal();
  };
  $('impOk').onclick = () => {
    try {
      const d = JSON.parse($('impTxt').value);
      if (!d.constellations || !d.seaStar) throw new Error('invalid');
      pushUndo();
      data = d;
      st.sel = null;
      st.selStar = null;
      st.selSea = false;
      buildList();
      buildSel();
      buildGalaxyChips();
      changed();
      msg('Importat.');
      host.toast('Configuració del cel importada', 'ok');
    } catch (_) {
      msg('Aquest text no és un JSON del cel vàlid.');
    }
  };
  $('bDlJson').onclick = () => {
    host.exportJson('cel-de-hildarar.json', data);
    msg('Arxiu cel-de-hildarar.json descarregat.');
  };
  $('bUpJson').onclick = () => $('fileJson').click();
  $('fileJson').onchange = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!d.constellations || !d.seaStar) throw new Error('invalid');
      pushUndo();
      data = d;
      st.sel = null;
      st.selStar = null;
      st.selSea = false;
      buildList();
      buildSel();
      buildGalaxyChips();
      changed();
      msg(`Importat des de ${f.name}.`);
      host.toast(`Carregat ${f.name}`, 'ok');
    } catch (_) {
      msg("L'arxiu seleccionat no és un JSON vàlid del Cel de Hildarar.");
    }
    e.target.value = '';
  };
  $('bReset').onclick = () => {
    pushUndo();
    data = JSON.parse(JSON.stringify(DEFAULT));
    st.sel = null;
    st.selStar = null;
    st.selSea = false;
    st.lineStart = null;
    buildList();
    buildSel();
    buildGalaxyChips();
    changed();
    msg('Constel·lacions restablertes a la proposta inicial (pots fer Ctrl+Z per desfer).');
  };

  buildGalaxyChips();
  buildList();
  buildSel();
  seaInfo();
  syncUndoBtns();
  resize();

  // Consume cross-folio navigation (e.g. from Folio IX Sacred Decks -> Warden Constellation)
  const navPayload = typeof host.consumeNav === 'function' ? host.consumeNav() : null;
  if (navPayload?.warden) {
    const target = data.constellations.find((c) => c.name.toLowerCase() === String(navPayload.warden).toLowerCase());
    if (target) {
      select(target.id, null, false);
      const targetLst = target.ra / 15;
      flyTo({ lst: targetLst, az0: st.lat >= target.dec ? 180 : 0 });
      msg(`Centrant ${target.name} (${target.god}) al meridià (${fmtHours(targetLst)}).`);
    }
  }

  return () => {
    disposed = true;
    st.play = false;
    flyAnim = null;
    clearTimeout(saveT);
    if (raf) cancelAnimationFrame(raf);
    if (playRaf) cancelAnimationFrame(playRaf);
    ro.disconnect();
    window.removeEventListener('keydown', onKeyDown);
    if (gl) {
      Object.values(TEX).forEach((t) => gl.deleteTexture(t));
      if (quadBuf) gl.deleteBuffer(quadBuf);
      if (prog) gl.deleteProgram(prog);
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    }
  };
}
