// Hildarar Studio — Cel de Hildarar (Interactive WebGL Night-Sky Simulator & Editable Star Atlas)
// Ported with 100% feature parity from Pol Chacón's Cel_de_Hildarar.html, optimized with WebP textures & lazy Earth catalog.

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

  let data = JSON.parse(JSON.stringify(DEFAULT));
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.constellations) data = parsed;
    }
  } catch (_) {}

  const st = {
    sky: 'hild',
    mode: 'sky',
    edit: 'con',
    lat: 45,
    lst: 4,
    fov: 140,
    az0: 200,
    ra0: 120,
    dec0: 10,
    scale: 4,
    sel: null,
    selStar: null,
    play: false,
  };

  root.innerHTML = `
    <div class="cel-app">
      <div class="cel-stage" data-cel="stage">
        <canvas data-cel="gl"></canvas>
        <canvas data-cel="ov"></canvas>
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
          <div class="cel-seg" role="group" aria-label="Arrossegar" data-cel="eSeg">
            <button type="button" data-cel="eCon" class="on" title="Arrossegar mou la constel·lació sencera">Moure constel·lació</button>
            <button type="button" data-cel="eStar" title="Arrossegar mou una sola estrella">Moure estrella</button>
          </div>
          <button type="button" class="cel-btn cel-btn-glass" data-cel="bDl">Descarregar carta</button>
        </div>
        <div class="cel-hint" data-cel="hint">Arrossega el cel per girar la mirada · roda o pessic per fer zoom · arrossega una estrella per moure la seva constel·lació</div>
      </div>

      <aside class="cel-side">
        <h2>Observador</h2>
        <div class="cel-row"><label>Latitud</label><input data-cel="lat" type="range" min="0" max="70" step="1" value="45"><output data-cel="latO"></output></div>
        <div class="cel-row"><label>Hora sideral</label><input data-cel="lst" type="range" min="0" max="24" step="0.05" value="4"><output data-cel="lstO"></output></div>
        <div class="cel-row"><label>Camp de visió</label><input data-cel="fov" type="range" min="40" max="180" step="1" value="140"><output data-cel="fovO"></output></div>
        <div class="cel-btns">
          <button type="button" class="cel-btn" data-cel="play">Fer girar el cel</button>
          <button type="button" class="cel-btn" data-cel="lookSea">Mirar al sud-oest</button>
        </div>

        <h2>Mostrar</h2>
        <div class="cel-chk">
          <label><input type="checkbox" data-cel="tLines" checked> Línies</label>
          <label><input type="checkbox" data-cel="tNames" checked> Noms</label>
          <label><input type="checkbox" data-cel="tGrid"> Quadrícula</label>
          <label><input type="checkbox" data-cel="tBg" checked> Estrelles de fons</label>
          <label><input type="checkbox" data-cel="tAtm" checked> Atmosfera</label>
        </div>

        <p class="cel-muted" data-cel="earthNote" hidden>Cel de la Terra: 5.044 estrelles fins a magnitud 6, les 88 constel·lacions amb les línies habituals i la Via Làctia. Només es pot mirar, no editar.</p>

        <div data-cel="hOnly">
          <h2>The Sea Star</h2>
          <div class="cel-sea" data-cel="seaInfo"></div>

          <h2>Selecció</h2>
          <div class="cel-sel" data-cel="selBox"><span class="cel-muted">Toca una constel·lació al cel o a la llista.</span></div>

          <h2>Constel·lacions</h2>
          <div data-cel="list"></div>

          <h2>Dades</h2>
          <div class="cel-btns">
            <button type="button" class="cel-btn" data-cel="bCopy">Copiar JSON</button>
            <button type="button" class="cel-btn" data-cel="bImp">Importar JSON</button>
            <button type="button" class="cel-btn" data-cel="bReset">Restablir</button>
          </div>
        </div>

        <p class="cel-muted" data-cel="msg">Els canvis es guarden en aquest navegador. Copia el JSON per desar-los o enviar-me'ls.</p>
      </aside>

      <dialog class="cel-dlg" data-cel="dlg">
        <form method="dialog">
          <h3 style="margin-bottom:8px">Importar JSON</h3>
          <p class="cel-muted">Enganxa aquí un JSON copiat abans amb «Copiar JSON».</p>
          <textarea data-cel="impTxt" spellcheck="false"></textarea>
          <div class="cel-btns" style="margin-top:8px">
            <button type="submit" class="cel-btn" data-cel="impOk" value="ok">Importar</button>
            <button type="submit" class="cel-btn" value="cancel">Cancel·lar</button>
          </div>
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

  // ---------- spherical helpers ----------
  function toLocal(c, ra, dec) {
    const a0 = c.ra * RAD, d0 = c.dec * RAD, a = ra * RAD, d = dec * RAD;
    const cc = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a - a0);
    const xi = Math.cos(d) * Math.sin(a - a0) / cc;
    const eta = (Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a - a0)) / cc;
    const s = c.size * RAD, r = c.rot * RAD, X = -xi / s, Y = eta / s;
    return [X * Math.cos(r) + Y * Math.sin(r), -X * Math.sin(r) + Y * Math.cos(r)];
  }
  function starRD(c, p) {
    const s = c.size * RAD, r = c.rot * RAD;
    const xi = -(p.x * Math.cos(r) - p.y * Math.sin(r)) * s;
    const eta = (p.x * Math.sin(r) + p.y * Math.cos(r)) * s;
    const a0 = c.ra * RAD, d0 = c.dec * RAD, rho = Math.hypot(xi, eta);
    if (rho < 1e-12) return [c.ra, c.dec];
    const cz = Math.atan(rho);
    const dec = Math.asin(Math.cos(cz) * Math.sin(d0) + eta * Math.sin(cz) * Math.cos(d0) / rho);
    const ra = a0 + Math.atan2(xi * Math.sin(cz), rho * Math.cos(d0) * Math.cos(cz) - eta * Math.sin(d0) * Math.sin(cz));
    return [((ra * DEG) % 360 + 360) % 360, dec * DEG];
  }
  function rd2hor(ra, dec) {
    const Hr = (st.lst * 15 - ra) * RAD, d = dec * RAD, p = st.lat * RAD;
    const el = Math.asin(Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(Hr));
    const az = Math.atan2(-Math.cos(d) * Math.sin(Hr), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(Hr));
    return [((az * DEG) % 360 + 360) % 360, el * DEG];
  }
  function hor2rd(az, el) {
    const a = az * RAD, e = el * RAD, p = st.lat * RAD;
    const dec = Math.asin(Math.sin(p) * Math.sin(e) + Math.cos(p) * Math.cos(e) * Math.cos(a));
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
    return [x, y, 90];
  }
  function unproject(x, y) {
    if (st.mode === 'sky') {
      const az = st.az0 + (x - W / 2) * kpx();
      const el = elBot() + (H - y) * kpx();
      return hor2rd(((az % 360) + 360) % 360, Math.max(-89.9, Math.min(89.9, el)));
    }
    return [(((st.ra0 - (x - W / 2) / st.scale) % 360) + 360) % 360, Math.max(-89.9, Math.min(89.9, st.dec0 + (H / 2 - y) / st.scale))];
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
      ? (host.data.skyHildDataUrl || './assets/sky_hildarar.webp?v=0.20')
      : (host.data.skyEarthDataUrl || './assets/sky_earth.webp?v=0.20');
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
  function drawStar(x, y, m, bv, el, az) {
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
    const a = Math.min(1, 0.12 + 0.4 * Math.log10(f + 1));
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

  function drawCompass() {
    cx.font = '600 14px Cinzel, Georgia, serif';
    cx.textAlign = 'center';
    for (let i = 0; i < 8; i++) {
      const az = i * 45;
      const x = W / 2 + wrap180(az - st.az0) / kpx();
      if (x < -20 || x > W + 20) continue;
      const y = H - (-4 - elBot()) / kpx();
      cx.fillStyle = i === 5 ? '#cfe3ee' : '#8f8a7a';
      cx.fillText(C8[i], x, y + 5);
    }
  }

  function drawEarth() {
    if (!EARTH) return;
    for (const s of EARTH.stars) {
      const [x, y, el, az] = project(s[0], s[1]);
      drawStar(x, y, s[2], s[3], el, az);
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
    data.constellations.forEach((c, i) => P[i].forEach((q) => drawStar(q.x, q.y, q.p.m, q.p.bv, q.el, q.az)));
    const ss = data.seaStar;
    const [sx, sy, se, saz] = project(ss.ra, ss.dec);
    drawStar(sx, sy, ss.m, ss.bv, se, saz);

    cx.globalCompositeOperation = 'source-over';
    const showL = $('tLines').checked;
    const showN = $('tNames').checked;
    data.constellations.forEach((c, i) => {
      const q = P[i];
      const on = st.sel === c.id;
      const col = GODC[c.god] || ['#e8dcb4', '#ffffff'];
      if (showL || on) {
        cx.strokeStyle = on ? col[1] : col[0];
        cx.globalAlpha = on ? 0.95 : 0.55;
        cx.lineWidth = (on ? 1.8 : 1.1) * FS;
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
      if (on && st.selStar != null && q[st.selStar]) {
        const s = q[st.selStar];
        cx.strokeStyle = col[1];
        cx.lineWidth = 1.4;
        cx.beginPath();
        cx.arc(s.x, s.y, 9, 0, 7);
        cx.stroke();
      }
      if (showN || on) {
        const [lx, ly, le] = project(c.ra, c.dec);
        if (st.mode === 'sky' && le < 2) return;
        const ys = Math.max(...q.map((s) => s.y));
        cx.font = `${on ? 600 : 400} ${(on ? 15 : 13) * FS}px Cinzel, Georgia, serif`;
        cx.textAlign = 'center';
        cx.fillStyle = on ? col[1] : col[0];
        cx.globalAlpha = on ? 1 : 0.8;
        cx.fillText(c.name, lx, Math.min(ys + 22 * FS, ly + Math.max(30, c.size * 1.3 / (st.mode === 'sky' ? kpx() : 1 / st.scale))));
        cx.globalAlpha = 1;
      }
    });

    if (se > -1 || st.mode !== 'sky') {
      cx.strokeStyle = '#9fc3d6';
      cx.globalAlpha = 0.8;
      cx.lineWidth = FS;
      cx.beginPath();
      cx.arc(sx, sy, 12 * FS, 0, 7);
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
        cx.fillStyle = 'rgba(232,226,208,.75)';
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

  // ---------- Sea Star info ----------
  const c8 = (a) => C8[Math.round((((a % 360) + 360) % 360) / 45) % 8];
  function seaInfo() {
    const s = data.seaStar, p = st.lat * RAD, d = s.dec * RAD, cA = Math.sin(d) / Math.cos(p);
    let html = `<b>The Sea Star</b> · AR ${s.ra.toFixed(1)}°, dec ${s.dec.toFixed(1)}°, magnitud ${s.m.toFixed(1)}<br>`;
    const mx = 90 - st.lat + s.dec;
    if (cA <= -1) html += `A ${st.lat}° N no surt mai: queda sota l'horitzó.`;
    else if (cA >= 1) html += `A ${st.lat}° N no es pon mai.`;
    else {
      const A = Math.acos(cA) * DEG;
      html += `A ${st.lat}° N surt pel ${c8(A)} (azimut ${A.toFixed(0)}°) i es pon pel <b style="font-family:inherit">${c8(360 - A)}</b> (azimut ${(360 - A).toFixed(0)}°). Alçada màxima ${mx.toFixed(0)}°.`;
    }
    const lim = 90 + s.dec;
    html += `<br><span class="cel-muted">Visible fins a ${lim.toFixed(0)}° N.</span>`;
    $('seaInfo').innerHTML = html;
  }

  // ---------- side panel ----------
  function selC() { return data.constellations.find((c) => c.id === st.sel); }
  function msg(t) { $('msg').textContent = t; }

  function buildList() {
    const L = $('list');
    L.innerHTML = '';
    GODS.forEach((g) => {
      const h = document.createElement('div');
      h.className = 'cel-god';
      h.innerHTML = `<i style="background:${GODC[g][0]}"></i>`;
      h.append(g);
      L.appendChild(h);
      data.constellations.filter((c) => c.god === g).forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cel-con' + (st.sel === c.id ? ' on' : '');
        b.textContent = c.name;
        b.onclick = () => select(c.id, null, true);
        L.appendChild(b);
      });
    });
  }

  function buildSel() {
    const c = selC();
    const B = $('selBox');
    if (!c) {
      B.innerHTML = '<span class="cel-muted">Toca una constel·lació al cel o a la llista.</span>';
      return;
    }
    const s = st.selStar != null ? c.stars[st.selStar] : null;
    B.innerHTML = `
      <div class="cel-nm" style="color:${GODC[c.god][1]}"></div>
      <div class="cel-muted" data-cel="sPos"></div>
      <div class="cel-row"><label>Rotació</label><input data-cel="sRot" type="range" min="-180" max="180" step="1"><output data-cel="sRotO"></output></div>
      <div class="cel-row"><label>Mida</label><input data-cel="sSize" type="range" min="3" max="20" step="0.25"><output data-cel="sSizeO"></output></div>
      ${s
        ? `<div class="cel-row"><label>Magnitud estrella</label><input data-cel="sMag" type="range" min="-1.5" max="6" step="0.05"><output data-cel="sMagO"></output></div>`
        : '<p class="cel-muted" style="margin:6px 0 0;">Toca una estrella per canviar-ne la brillantor.</p>'}
    `;
    B.querySelector('.cel-nm').textContent = `${c.name} · ${c.god}`;
    const upd = () => {
      $('sPos').textContent = `Centre: AR ${c.ra.toFixed(1)}°, dec ${c.dec.toFixed(1)}° · ${c.stars.length} estrelles`;
      $('sRotO').textContent = `${c.rot.toFixed(0)}°`;
      $('sSizeO').textContent = `${(c.size * 2).toFixed(0)}°`;
      if (s) $('sMagO').textContent = s.m.toFixed(2);
    };
    $('sRot').value = c.rot;
    $('sSize').value = c.size;
    if (s) $('sMag').value = s.m;
    upd();
    $('sRot').oninput = (e) => { c.rot = +e.target.value; upd(); changed(); };
    $('sSize').oninput = (e) => { c.size = +e.target.value; upd(); changed(); };
    if (s) $('sMag').oninput = (e) => { s.m = +e.target.value; upd(); changed(); };
  }

  function select(id, star, center) {
    st.sel = id;
    st.selStar = star;
    buildList();
    buildSel();
    if (center) {
      const c = selC();
      if (c) {
        if (st.mode === 'chart') {
          st.ra0 = c.ra;
          st.dec0 = c.dec;
        } else {
          const [az, el] = rd2hor(c.ra, c.dec);
          if (el > -5) st.az0 = az;
          else msg(`${c.name} ara és sota l'horitzó: canvia l'hora sideral o mira la Carta.`);
        }
      }
    }
    draw();
  }

  let saveT = 0;
  function changed() {
    draw();
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (_) {}
    }, 400);
    seaInfo();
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
    };
    el.oninput = f;
    f();
  };
  bind('lat', 'lat', (v) => `${v}° N`);
  bind('lst', 'lst', (v) => {
    const h = Math.floor(v), m = Math.round((v - h) * 60);
    return `${h}h${String(m).padStart(2, '0')}`;
  });
  bind('fov', 'fov', (v) => `${v}°`);

  ['tLines', 'tNames', 'tGrid', 'tBg', 'tAtm'].forEach((i) => { $(i).onchange = draw; });

  function setMode(m) {
    st.mode = m;
    $('mSky').classList.toggle('on', m === 'sky');
    $('mChart').classList.toggle('on', m === 'chart');
    $('hint').textContent = m === 'sky'
      ? 'Arrossega el cel per girar la mirada · roda o pessic per fer zoom · arrossega una estrella per moure la seva constel·lació'
      : "Arrossega per desplaçar la carta · roda o pessic per fer zoom · AR creix cap a l'esquerra, com mirant amunt";
    draw();
  }
  $('mSky').onclick = () => setMode('sky');
  $('mChart').onclick = () => setMode('chart');

  function setEdit(m) {
    st.edit = m;
    $('eCon').classList.toggle('on', m === 'con');
    $('eStar').classList.toggle('on', m === 'star');
  }
  $('eCon').onclick = () => setEdit('con');
  $('eStar').onclick = () => setEdit('star');

  let playRaf = 0;
  let last = 0;
  function tick(t) {
    if (!st.play || disposed) return;
    const dt = last ? (t - last) / 1000 : 0;
    last = t;
    st.lst = (st.lst + dt * 0.4) % 24;
    $('lst').value = st.lst;
    $('lst').oninput();
    playRaf = requestAnimationFrame(tick);
  }
  $('play').onclick = () => {
    st.play = !st.play;
    $('play').textContent = st.play ? 'Aturar' : 'Fer girar el cel';
    last = 0;
    if (st.play) playRaf = requestAnimationFrame(tick);
  };

  async function ensureEarthLoaded() {
    loadSkyTexture('earth');
    if (EARTH || earthLoading) return;
    earthLoading = true;
    msg('Carregant el catàleg del cel de la Terra (5.044 estrelles)…');
    try {
      const res = await fetch('./data/earth_sky.json?v=0.20');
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
    $('kH').classList.toggle('on', k === 'hild');
    $('kE').classList.toggle('on', k === 'earth');
    $('hOnly').hidden = k === 'earth';
    $('earthNote').hidden = k !== 'earth';
    $('eSeg').style.display = k === 'earth' ? 'none' : '';
    $('lookSea').style.display = k === 'earth' ? 'none' : '';
    if (k === 'earth') ensureEarthLoaded();
    draw();
  }
  $('kH').onclick = () => setSky('hild');
  $('kE').onclick = () => setSky('earth');

  function exportChart() {
    const sv = { W, H, DPR, mode: st.mode, ra0: st.ra0, dec0: st.dec0, scale: st.scale, grid: $('tGrid').checked };
    const CW = 3600, CH = 1800, TOP = 110, BOT = 90;
    W = CW; H = CH; DPR = 1; FS = 2;
    st.mode = 'chart'; st.ra0 = 180; st.dec0 = 0; st.scale = 10; $('tGrid').checked = true;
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
      o.fillText(`${h}h`, x, CH + TOP + 48);
    }
    o.textAlign = 'left';
    for (let d = -60; d <= 75; d += 15) {
      o.fillText((d > 0 ? '+' : '') + d + '°', 12, TOP + CH / 2 - d * 10 - 8);
    }
    W = sv.W; H = sv.H; DPR = sv.DPR; FS = 1;
    st.mode = sv.mode; st.ra0 = sv.ra0; st.dec0 = sv.dec0; st.scale = sv.scale; $('tGrid').checked = sv.grid;
    resize(); drawGL(); drawOverlay();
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
    msg('Carta generada.');
    host.toast(`Descarregada ${name}`, 'ok');
  }

  $('bDl').onclick = () => {
    msg('Generant la carta…');
    const c = exportChart();
    c.toBlob((b) => {
      if (b) saveBlob(b, st.sky === 'earth' ? 'Cel_de_la_Terra.png' : 'Cel_de_Hildarar.png');
    }, 'image/png');
  };

  $('lookSea').onclick = () => {
    setMode('sky');
    st.az0 = 225;
    draw();
  };

  // ---------- pointer ----------
  let drag = null;
  const ptrs = new Map();
  function hit(x, y) {
    if (st.sky === 'earth') return null;
    let best = null, bd = 14;
    data.constellations.forEach((c) => cStars(c).forEach((q, i) => {
      if (st.mode === 'sky' && q.el < 0) return;
      const d = Math.hypot(q.x - x, q.y - y);
      if (d < bd) { bd = d; best = { c, i }; }
    }));
    const [sx, sy, se] = project(data.seaStar.ra, data.seaStar.dec);
    if (Math.hypot(sx - x, sy - y) < bd && (st.mode !== 'sky' || se > 0)) best = { sea: true };
    return best;
  }

  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.cel-top')) return;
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
    if (h && h.sea) drag = { sea: true };
    else if (h) {
      const star = st.edit === 'star' || e.altKey || e.shiftKey;
      select(h.c.id, h.i, false);
      drag = star ? { star: h.i, c: h.c } : { con: h.c, ra, dec, cra: h.c.ra, cdec: h.c.dec };
    } else {
      drag = { pan: true, x, y, az0: st.az0, ra0: st.ra0, dec0: st.dec0 };
    }
  });

  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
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
      data.seaStar.ra = ra;
      data.seaStar.dec = dec;
      changed();
    } else if (drag.con) {
      const c = drag.con;
      c.ra = ((drag.cra + wrap180(ra - drag.ra)) % 360 + 360) % 360;
      c.dec = Math.max(-85, Math.min(85, drag.cdec + (dec - drag.dec)));
      buildSel();
      changed();
    } else if (drag.star != null) {
      const c = drag.c;
      const [lx, ly] = toLocal(c, ra, dec);
      c.stars[drag.star].x = lx;
      c.stars[drag.star].y = ly;
      changed();
    }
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
    const c = selC();
    if (!c || e.target.matches('input,textarea,select')) return;
    if (e.key === 'r' || e.key === 'R') { c.rot += e.shiftKey ? -5 : 5; buildSel(); changed(); }
    if (e.key === '+' || e.key === '=') { c.size = Math.min(20, c.size + 0.25); buildSel(); changed(); }
    if (e.key === '-') { c.size = Math.max(3, c.size - 0.25); buildSel(); changed(); }
  };
  window.addEventListener('keydown', onKeyDown);

  // ---------- data ----------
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
      data = d;
      st.sel = null;
      st.selStar = null;
      buildList();
      buildSel();
      changed();
      msg('Importat.');
      host.toast('Configuració del cel importada', 'ok');
    } catch (_) {
      msg('Aquest text no és un JSON del cel vàlid.');
    }
  };
  $('bReset').onclick = () => {
    data = JSON.parse(JSON.stringify(DEFAULT));
    st.sel = null;
    st.selStar = null;
    buildList();
    buildSel();
    changed();
    msg('Constel·lacions restablertes a la proposta inicial.');
  };

  buildList();
  buildSel();
  seaInfo();
  resize();

  return () => {
    disposed = true;
    st.play = false;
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
