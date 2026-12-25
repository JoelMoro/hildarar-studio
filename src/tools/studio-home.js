// Hildarar Studio v0.30 — The Open Codex Frontispiece (Unboxed Hero + Archival Plates + Editorial Book Index)

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const CHRONICLE_ENGRAVING_SVG = `<svg class="home-tile-svg" viewBox="0 0 360 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <g fill="none" stroke="rgba(228,214,180,0.34)" stroke-width="0.9">
    <circle cx="272" cy="54" r="64" stroke-dasharray="2 4"/>
    <circle cx="272" cy="54" r="44"/>
    <circle cx="272" cy="54" r="22" stroke-opacity="0.5"/>
    <line x1="200" y1="54" x2="344" y2="54" stroke-opacity="0.45"/>
    <line x1="272" y1="-12" x2="272" y2="122" stroke-opacity="0.45"/>
    <line x1="24" y1="84" x2="336" y2="84" stroke="rgba(228,214,180,0.42)"/>
    <circle cx="64" cy="84" r="3" fill="#e4d6b4"/>
    <circle cx="148" cy="84" r="2.5" fill="#e4d6b4" fill-opacity="0.7"/>
    <circle cx="232" cy="84" r="4" fill="#e4d6b4"/>
    <circle cx="294" cy="84" r="2.5" fill="#e4d6b4" fill-opacity="0.8"/>
    <line x1="64" y1="68" x2="64" y2="84"/>
    <line x1="232" y1="62" x2="232" y2="84"/>
  </g>
  <g fill="rgba(228,214,180,0.5)" font-family="Cormorant Garamond, serif" font-size="10.5" letter-spacing="1.4">
    <text x="50" y="62">0 ATG</text>
    <text x="206" y="55">2500 · THE FALL</text>
    <text x="278" y="102">3468</text>
  </g>
</svg>`;

const TONGUES_ENGRAVING_SVG = `<svg class="home-tile-svg" viewBox="0 0 360 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <g fill="none" stroke="rgba(228,214,180,0.32)" stroke-width="0.9">
    <path d="M46,46 C114,46 132,34 196,34 C252,34 274,48 326,48"/>
    <path d="M46,46 C112,46 140,76 204,76 C258,76 282,68 328,68"/>
    <path d="M124,58 C164,64 184,106 248,106 C284,106 304,98 330,98" stroke-dasharray="3 3"/>
    <circle cx="46" cy="46" r="3.5" fill="#e4d6b4"/>
    <circle cx="196" cy="34" r="2.5" fill="#e4d6b4"/>
    <circle cx="204" cy="76" r="2.5" fill="#e4d6b4"/>
    <circle cx="248" cy="106" r="2.5" fill="#e4d6b4" fill-opacity="0.7"/>
  </g>
  <g fill="rgba(228,214,180,0.48)" font-family="Cormorant Garamond, serif" font-style="italic" font-size="13.5">
    <text x="30" y="34">Hakk’</text>
    <text x="174" y="25">Mountain</text>
    <text x="256" y="41">Low West</text>
    <text x="260" y="61">Low East</text>
    <text x="264" y="91">Coarse</text>
  </g>
</svg>`;

const WORLD_TILES = [
  {
    tab: 'atlas',
    roman: 'Folio I',
    title: 'World & Dream Atlas',
    short: '61 canon places · Dreamlands · routes & travel',
    bg: './assets/hildarar_map_wash.webp',
    svg: '',
  },
  {
    tab: 'sky',
    roman: '✦ Observatory',
    title: 'Cel de Hildarar',
    short: 'WebGL night sky · 25 constellations · Sea Star',
    bg: './assets/sky_hildarar.webp',
    svg: '',
  },
  {
    tab: 'chronicle',
    roman: 'Folio II',
    title: 'Chronicle & Eras',
    short: '3,821 years · 9 sessions · 12-month calendar',
    bg: '',
    svg: CHRONICLE_ENGRAVING_SVG,
  },
  {
    tab: 'names',
    roman: 'Folio III',
    title: 'Tongues & Name Forge',
    short: '8 tongues · 86 roots · phonological evolution',
    bg: '',
    svg: TONGUES_ENGRAVING_SVG,
  },
];

const TABLE_TILES = [
  { tab: 'survivor', roman: 'IV', title: 'Survivors & Dead Folk', short: 'Guided lifepath creator · sheets · .xlsx bridge' },
  { tab: 'gift', roman: 'V', title: 'The Gift & TT Desk', short: 'Four Bodies · 21 anchors · 3d6 · Fright & Basket' },
  { tab: 'naval', roman: 'VI', title: 'Naval Combat V2', short: 'Torean hex chart · ram & volley · boarding' },
  { tab: 'equipment', roman: 'VII', title: 'Armour, Bags & Mods', short: '31 armours · custom packs · 144-item codex' },
  { tab: 'combat', roman: 'VIII', title: 'Combat & Wounds', short: 'Hit locations · crits · active defenses · tracker' },
  { tab: 'decks', roman: 'IX', title: 'Sacred Decks & Fate', short: '50 cards · 5 editions · 6d6 chalk circle' },
];

export function mountStudioHome(root, host) {
  const lastTab = host.loadState('hildarar_last_folio_v1', null);
  const lastMeta = [...WORLD_TILES, ...TABLE_TILES].find((t) => t.tab === lastTab);

  root.innerHTML = `
    <div class="home-wrap">
      <!-- Unboxed Atmospheric Frontispiece (Zero Duplicate Search Bar) -->
      <section class="home-hero">
        <div class="home-hero-bg" style="background-image:url('./assets/hildarar_map_wash.webp');"></div>
        <div class="home-hero-scrim"></div>
        <div class="home-hero-inner">
          <div class="eyebrow">Hildarar · ${esc(host.data.meta?.releaseStage || 'Pre-Release')}</div>
          <h1 class="home-title">The Cartographer’s Desk</h1>
          <div class="home-ornament"><span>✦</span></div>
          <p class="home-sub">Atlas, starlight, chronicle, and table instruments — kept quietly in your browser.</p>

          <div class="row" style="gap:0.75rem; margin-top:0.65rem;">
            ${lastMeta
              ? `<button type="button" class="primary" data-go="${lastMeta.tab}">Continue · ${esc(lastMeta.title)}</button>`
              : `<button type="button" class="primary" data-go="atlas">Open the World Atlas</button>`}
            <button type="button" class="link-action" id="home-open-palette">Index search (Ctrl K) →</button>
          </div>
        </div>
      </section>

      <!-- Wing I: Archival Plates -->
      <section class="home-section">
        <div class="home-sec-head">
          <h2>The World</h2>
          <span class="muted">Maps, starlight, eras &amp; tongues</span>
        </div>
        <div class="home-world-grid">
          ${WORLD_TILES.map((t) => `
            <button type="button" class="home-tile home-tile-visual" data-go="${t.tab}">
              ${t.bg ? `<div class="home-tile-bg" style="background-image:url('${t.bg}');"></div>` : '<div class="home-tile-bg home-tile-bg-grad"></div>'}
              ${t.svg || ''}
              <div class="home-tile-scrim"></div>
              <div class="home-tile-body">
                <span class="home-tile-roman">${t.roman}</span>
                <div class="home-tile-title">${esc(t.title)}</div>
                <div class="home-tile-short">${esc(t.short)}</div>
              </div>
            </button>
          `).join('')}
        </div>
      </section>

      <!-- Wing II: Editorial Book Index (Zero Rectangular Cards!) -->
      <section class="home-section">
        <div class="home-sec-head">
          <h2>At the Table</h2>
          <span class="muted">TRPG 1.0.0 · Gift v3.1 · Naval V2</span>
        </div>
        <div class="home-index-grid">
          ${TABLE_TILES.map((t) => `
            <button type="button" class="home-index-row" data-go="${t.tab}">
              <span class="home-index-roman">${t.roman}</span>
              <div>
                <div class="home-index-title">${esc(t.title)}</div>
                <div class="home-index-short">${esc(t.short)}</div>
              </div>
              <span class="home-index-arrow" aria-hidden="true">→</span>
            </button>
          `).join('')}
        </div>
      </section>

      <!-- Quiet Colophon -->
      <footer class="home-footer">
        <span class="muted">100% Local-First · Private browser storage</span>
        <button type="button" class="link-action" data-go="offline">Download offline .html editions →</button>
      </footer>
    </div>
  `;

  root.querySelectorAll('[data-go]').forEach((b) => {
    b.addEventListener('click', () => host.navigate(b.dataset.go));
  });
  root.querySelector('#home-open-palette')?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('hildarar:open-palette'));
  });

  return () => {};
}
