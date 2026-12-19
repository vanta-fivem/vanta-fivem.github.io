// The rest of the app icons (19-app-art.js has the first, and the helpers),
// then the sprite they all go into, and the one function the screens ask.

APP_ART.market = {
  bg: 'linear-gradient(160deg, #40e3c9, #0a8c9c)',
  art: `<defs>${artLinear('ap-mk-bg', [[0, '#40e3c9'], [1, '#0a8c9c']], 10, 0, 50, 60)}${artLinear('ap-mk-tag', [[0, '#ffe36e'], [1, '#ffb400']], 0, 18, 0, 42)}</defs>
    <rect width="60" height="60" fill="url(#ap-mk-bg)"/>
    <g transform="translate(30 30) scale(.92) translate(-30 -30) translate(1 1.2) rotate(40 30 30)">
      <path d="M10 30 18.5 18H46a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H18.5Z" fill="#000" opacity=".16" stroke="#000" stroke-width="3" stroke-linejoin="round" transform="translate(1.2 1.2)"/>
      <path d="M10 30 18.5 18H46a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H18.5Z" fill="url(#ap-mk-tag)" stroke="#ffc61a" stroke-width="3" stroke-linejoin="round"/>
      <path d="M19.6 20.6H45.6a2 2 0 0 1 2 2v14.8a2 2 0 0 1-2 2H19.6L13.4 30Z" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".9" stroke-dasharray="1.8 1.5" stroke-linejoin="round"/>
      <circle cx="19.5" cy="30" r="2.8" fill="#0d9aa5"/>
      <text x="35" y="35.4" text-anchor="middle" font-size="15" font-weight="800" fill="#0d8f9c" font-family="-apple-system,Segoe UI,sans-serif">$</text>
    </g>
    <path d="M23.6 24.8c-3.6-2.4-6.4-6.6-9-11.6-1.4-2.8-3.4-5.4-6.4-7.6" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none"/>`
};

APP_ART.services = {
  bg: 'linear-gradient(180deg, #ffffff, #e2e2e7)',
  art: `<defs>${artLinear('ap-sv-bg', [[0, '#ffffff'], [1, '#e2e2e7']])}${artLinear('ap-sv-dot', [[0, '#7a78f5'], [1, '#4644c9']], 0, 20, 0, 40)}</defs>
    <rect width="60" height="60" fill="url(#ap-sv-bg)"/>
    <g fill="none" stroke="#5856d6" stroke-width="2.6"><circle cx="30" cy="30" r="24" opacity=".22"/><circle cx="30" cy="30" r="18.5" opacity=".45"/><circle cx="30" cy="30" r="13.4" opacity=".75"/></g>
    <circle cx="30" cy="30" r="9.4" fill="url(#ap-sv-dot)"/>
    <path fill="#fff" transform="translate(22.6 22.6) scale(.62)" d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2Z"/>`
};

APP_ART.home = {
  bg: 'linear-gradient(180deg, #ffffff, #e2e2e7)',
  art: `<defs>${artLinear('ap-hm-bg', [[0, '#ffffff'], [1, '#e2e2e7']])}${artLinear('ap-hm-house', [[0, '#a578ff'], [1, '#7a45f0']], 0, 12, 0, 50)}</defs>
    <rect width="60" height="60" fill="url(#ap-hm-bg)"/>
    <rect x="38" y="13" width="5" height="10" rx="1.2" fill="#6a35e0"/>
    <path fill="url(#ap-hm-house)" d="M13 27 30 13l17 14v20a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3Z"/>
    <path d="M7 29.5 30 10.5l23 19" stroke="#6a35e0" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path fill="#f1ebff" d="M25.5 50V39.5a4.5 4.5 0 0 1 9 0V50Z"/>
    <circle cx="30" cy="28.5" r="3.4" fill="#f1ebff"/>`
};

APP_ART.garage = {
  bg: 'linear-gradient(180deg, #ffffff, #e2e2e7)',
  art: `<defs>${artLinear('ap-gr-bg', [[0, '#ffffff'], [1, '#e2e2e7']])}${artLinear('ap-gr-house', [[0, '#3d95ff'], [1, '#1d6ff2']], 0, 10, 0, 51)}</defs>
    <rect width="60" height="60" fill="url(#ap-gr-bg)"/>
    <path fill="url(#ap-gr-house)" d="M30 10.5c1 0 1.9.3 2.6.9l17 13.8c1 .8 1.6 2 1.6 3.3V47a3.5 3.5 0 0 1-3.5 3.5H12.3A3.5 3.5 0 0 1 8.8 47V28.5c0-1.3.6-2.5 1.6-3.3l17-13.8c.7-.6 1.6-.9 2.6-.9Z"/>
    <path fill="#fff" d="M17 50.5V31a2 2 0 0 1 2-2h22a2 2 0 0 1 2 2v19.5Z"/>
    <g stroke="#bcd5ff" stroke-width="1.6"><path d="M17 33.6h26M17 38.2h26M17 42.8h26M17 47.4h26"/></g>`
};

APP_ART.darkchat = {
  bg: 'radial-gradient(circle at 50% 40%, #12341d, #020403 72%)',
  art: `<defs>${artRadial('ap-dc-bg', [[0, '#12341d'], [1, '#020403']], 30, 24, 40)}
      <pattern id="ap-dc-scan" width="60" height="3" patternUnits="userSpaceOnUse"><rect width="60" height="1" fill="#38f27a" opacity=".07"/></pattern></defs>
    <rect width="60" height="60" fill="url(#ap-dc-bg)"/><rect width="60" height="60" fill="url(#ap-dc-scan)"/>
    <g fill="none" stroke="#38f27a" stroke-linejoin="round">
      <path stroke-width="5" opacity=".16" d="M30 13c-9.7 0-17.5 6.5-17.5 14.5 0 4.6 2.6 8.7 6.7 11.4-.4 2.2-1.5 4.3-3.4 6 3.2.2 6.3-.9 8.6-2.6 1.8.5 3.7.8 5.6.8 9.7 0 17.5-6.5 17.5-14.6S39.7 13 30 13Z"/>
      <path stroke-width="2.2" fill="#38f27a" fill-opacity=".08" d="M30 13c-9.7 0-17.5 6.5-17.5 14.5 0 4.6 2.6 8.7 6.7 11.4-.4 2.2-1.5 4.3-3.4 6 3.2.2 6.3-.9 8.6-2.6 1.8.5 3.7.8 5.6.8 9.7 0 17.5-6.5 17.5-14.6S39.7 13 30 13Z"/>
      <path stroke-width="2.6" stroke-linecap="round" d="m21.5 23.2 5.2 4.6-5.2 4.6M29.5 33h9"/>
    </g>`
};

APP_ART.appstore = {
  bg: 'linear-gradient(180deg, #3cbcff, #0a66ff)',
  art: `<defs>${artLinear('ap-as-bg', [[0, '#3cbcff'], [1, '#0a66ff']])}${artLinear('ap-as-tile', [[0, '#fff'], [1, '#d9e9ff']], 0, 13, 0, 47)}</defs>
    <rect width="60" height="60" fill="url(#ap-as-bg)"/>
    <g fill="#000" opacity=".14" transform="translate(0 1.2)"><rect x="13" y="13" width="14.5" height="14.5" rx="4.2"/><rect x="32.5" y="13" width="14.5" height="14.5" rx="4.2"/><rect x="13" y="32.5" width="14.5" height="14.5" rx="4.2"/></g>
    <g fill="url(#ap-as-tile)"><rect x="13" y="13" width="14.5" height="14.5" rx="4.2"/><rect x="32.5" y="13" width="14.5" height="14.5" rx="4.2"/><rect x="13" y="32.5" width="14.5" height="14.5" rx="4.2"/></g>
    <rect x="32.5" y="32.5" width="14.5" height="14.5" rx="4.2" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.3" stroke-dasharray="2.2 1.8"/>
    <path d="M39.75 35.6v8.3M35.6 39.75h8.3" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>`
};

APP_ART.calculator = {
  bg: 'linear-gradient(180deg, #3a3a3d, #0a0a0b)',
  art: `<defs>${artLinear('ap-cl-bg', [[0, '#3a3a3d'], [1, '#0a0a0b']])}${artLinear('ap-cl-or', [[0, '#ffb340'], [1, '#ff8a00']], 0, 10, 0, 50)}</defs>
    <rect width="60" height="60" fill="url(#ap-cl-bg)"/>
    <g fill="#a5a5aa"><circle cx="17" cy="17" r="5.6"/><circle cx="30" cy="17" r="5.6"/></g>
    <g fill="#505055"><circle cx="17" cy="30" r="5.6"/><circle cx="30" cy="30" r="5.6"/><circle cx="17" cy="43" r="5.6"/><circle cx="30" cy="43" r="5.6"/></g>
    <g fill="url(#ap-cl-or)"><circle cx="43" cy="17" r="5.6"/><circle cx="43" cy="30" r="5.6"/><circle cx="43" cy="43" r="5.6"/></g>
    <g stroke="#fff" stroke-width="1.5" stroke-linecap="round"><path d="M41 15l4 4M45 15l-4 4M43 27.2v5.6M40.2 30h5.6M40.2 41.6h5.6M40.2 44.4h5.6"/></g>`
};

APP_ART.notes = {
  bg: 'linear-gradient(180deg, #ffd84d 0 30%, #fbfbfd 30%)',
  art: `<defs>${artLinear('ap-nt-top', [[0, '#ffe470'], [1, '#ffc61f']], 0, 0, 0, 18)}${artLinear('ap-nt-paper', [[0, '#fff'], [1, '#f1f1f4']], 0, 18, 0, 60)}</defs>
    <rect width="60" height="60" fill="url(#ap-nt-paper)"/>
    <rect width="60" height="18" fill="url(#ap-nt-top)"/><rect y="18" width="60" height="1.4" fill="#000" opacity=".07"/>
    <path d="M6 21.6h48" stroke="#c7c7cc" stroke-width="1.1" stroke-linecap="round" stroke-dasharray=".1 2.6"/>
    <circle cx="11.5" cy="29" r="3" fill="#ffc61f"/><path d="m10.1 29 1 1 1.9-2" stroke="#fff" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <g stroke-width="2.2" stroke-linecap="round"><path d="M18 29h30" stroke="#3a3a3c"/><path d="M8.5 37h39M8.5 44h43M8.5 51h26" stroke="#d1d1d6"/></g>`
};

// The clock tells the time, as iOS's does: its hands are turned below.
APP_ART.clock = {
  bg: 'linear-gradient(180deg, #1c1c1e, #000)',
  art: `<defs>${artLinear('ap-ck-bg', [[0, '#1c1c1e'], [1, '#000']])}${artLinear('ap-ck-face', [[0, '#fff'], [1, '#e9e9ee']], 0, 6, 0, 54)}</defs>
    <rect width="60" height="60" fill="url(#ap-ck-bg)"/>
    <circle cx="30" cy="30" r="25" fill="url(#ap-ck-face)"/>
    ${artTicks(6, 22.2, 23.4, 'stroke="#8e8e93" stroke-width=".55"')}
    <g font-size="5.4" font-weight="600" fill="#1c1c1e" text-anchor="middle" font-family="-apple-system,Segoe UI,sans-serif">
      ${Array.from({ length: 12 }, (_, i) => {
        const a = (i + 1) * Math.PI / 6;
        return `<text x="${(30 + 17.6 * Math.sin(a)).toFixed(2)}" y="${(31.9 - 17.6 * Math.cos(a)).toFixed(2)}">${i + 1}</text>`;
      }).join('')}
    </g>
    <line id="ap-ck-h" x1="30" y1="30" x2="30" y2="19" stroke="#1c1c1e" stroke-width="2.6" stroke-linecap="round" transform="rotate(305 30 30)"/>
    <line id="ap-ck-m" x1="30" y1="30" x2="30" y2="13.5" stroke="#1c1c1e" stroke-width="1.9" stroke-linecap="round" transform="rotate(60 30 30)"/>
    <line id="ap-ck-s" x1="30" y1="34.5" x2="30" y2="11" stroke="#ff9f0a" stroke-width=".9" stroke-linecap="round" transform="rotate(200 30 30)"/>
    <circle cx="30" cy="30" r="1.7" fill="#ff9f0a"/><circle cx="30" cy="30" r=".7" fill="#fff"/>`
};

APP_ART.mail = {
  bg: 'linear-gradient(180deg, #33c6ff, #0a66ff)',
  art: `<defs>${artLinear('ap-ml-bg', [[0, '#33c6ff'], [1, '#0a66ff']])}${artLinear('ap-ml-env', [[0, '#fff'], [1, '#e6eefc']], 0, 16, 0, 45)}
      ${artLinear('ap-ml-flap', [[0, '#fafcff'], [1, '#dbe5f6']], 0, 16, 0, 33)}</defs>
    <rect width="60" height="60" fill="url(#ap-ml-bg)"/>
    <rect x="9" y="17.2" width="42" height="29" rx="4" fill="#000" opacity=".15"/>
    <rect x="9" y="16" width="42" height="29" rx="4" fill="url(#ap-ml-env)"/>
    <path d="M10.6 43.6 25 31.2M49.4 43.6 35 31.2" stroke="#c6d4ec" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M10.4 17.4 28.4 32a2.6 2.6 0 0 0 3.2 0l18-14.6" fill="#0a3c8c" opacity=".12" transform="translate(0 1.3)"/>
    <path d="M10.4 17.4 28.4 32a2.6 2.6 0 0 0 3.2 0l18-14.6c-.6-.9-1.6-1.4-2.6-1.4H13c-1 0-2 .5-2.6 1.4Z" fill="url(#ap-ml-flap)"/>`
};

APP_ART.announces = {
  bg: 'linear-gradient(180deg, #ff6a5c, #e3241b)',
  art: `<defs>${artLinear('ap-an-bg', [[0, '#ff6a5c'], [1, '#e3241b']])}${artLinear('ap-an-fg', [[0, '#fff'], [1, '#ffe4e1']], 0, 15, 0, 47)}</defs>
    <rect width="60" height="60" fill="url(#ap-an-bg)"/>
    <g fill="#000" opacity=".16" transform="translate(0 1.3)"><path d="M20 24 38.4 15.6a2 2 0 0 1 2.8 1.8v25.2a2 2 0 0 1-2.8 1.8L20 36Z"/><rect x="11" y="23.5" width="10" height="13" rx="3.2"/></g>
    <g fill="url(#ap-an-fg)">
      <path d="M20 24 38.4 15.6a2 2 0 0 1 2.8 1.8v25.2a2 2 0 0 1-2.8 1.8L20 36Z"/>
      <rect x="11" y="23.5" width="10" height="13" rx="3.2"/>
      <path d="M15.6 37.5h5.6l2.4 7.1a1.6 1.6 0 0 1-1.5 2.1h-2.2a1.8 1.8 0 0 1-1.7-1.2Z"/>
    </g>
    <g stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none"><path d="M45.4 24.6a7.6 7.6 0 0 1 0 10.8"/><path d="M49.2 20.6a13 13 0 0 1 0 18.8" opacity=".7"/></g>`
};

// The sprite: every drawing once, as a <symbol>, in an SVG of no size (not
// display: none - a gradient in a hidden SVG does not paint).
(function putAppArt() {
  const symbols = Object.entries(APP_ART)
    .map(([id, icon]) => `<symbol id="app-art-${id}" viewBox="0 0 60 60">${icon.art}</symbol>`).join('');
  const sprite = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  sprite.setAttribute('aria-hidden', 'true');
  sprite.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
  sprite.innerHTML = symbols;
  document.body.prepend(sprite);
})();

// The icon of one of the phone's own apps, for a tile of class `cls` (which
// also gets glyph-<icon> for the old tile's colours, the jiggle and badges).
// '' for an app that has no drawing: the caller draws its sign as before.
function appArtTile(appId, cls) {
  const icon = APP_ART[appId];
  if (!icon) return '';
  const tile = (Phone.apps[appId] && Phone.apps[appId].icon) || appId;
  return `<span class="${cls} has-art glyph-${escapeHtml(tile)}" style="background:${icon.bg}">`
    + `<svg class="art" viewBox="0 0 60 60" aria-hidden="true"><use href="#app-art-${appId}"></use></svg></span>`;
}

// The clock icon's hands, on the phone's own time (main/08-boot.js shows the
// same): one set in the sprite turns every icon of it at once. Only while the
// home screen is up, where the second hand can be seen.
(function turnClockArt() {
  const hand = (id, deg) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute('transform', `rotate(${deg.toFixed(1)} 30 30)`);
  };
  const tick = () => {
    const d = new Date();
    const s = d.getSeconds();
    const m = d.getMinutes() + s / 60;
    hand('ap-ck-s', s * 6);
    hand('ap-ck-m', m * 6);
    hand('ap-ck-h', (d.getHours() % 12 + m / 60) * 30);
  };
  tick();
  setInterval(() => {
    const home = document.getElementById('homeScreen');
    if (home && !home.classList.contains('hidden')) tick();
  }, 1000);
})();
