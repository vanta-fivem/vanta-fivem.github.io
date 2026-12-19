// The phone's own app icons, drawn in full (17/11/2026): a picture in the
// manner of iOS's icons - gradients, depth, several colours - where each used
// to be one white sign on a coloured tile. Ours, every one of them: the look of
// an iPhone's home screen, not its pictures.
//
// Each icon is { bg, art }. art is the drawing, on a 60 x 60 square that the
// tile's rounded corners cut. bg is the tile's own background in CSS, as near
// to the drawing's as can be: the app opens from the icon in that colour
// (nav-bubble.js reads it). The drawings go once into a sprite of their own
// (20-app-art-2.js), and every icon - home screen, dock, Store, banners - is a
// <use> of it, so a gradient's id is never written twice.
//
// An app with no drawing here (one added by another resource) keeps its sign
// on a tile, as before.

const APP_ART = {};

// A gradient across the square (or along x1 y1 - x2 y2), its stops as
// [offset, colour] pairs.
function artLinear(id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 60) {
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${artStops(stops)}</linearGradient>`;
}

function artRadial(id, stops, cx, cy, r) {
  return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">${artStops(stops)}</radialGradient>`;
}

function artStops(stops) {
  return stops.map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`).join('');
}

// A toothed wheel around cx cy: n teeth from radius inner out to outer.
function artGear(cx, cy, outer, inner, n) {
  const step = Math.PI * 2 / n;
  const at = (angle, r) => `${(cx + r * Math.cos(angle)).toFixed(2)} ${(cy + r * Math.sin(angle)).toFixed(2)}`;
  const points = [];
  for (let i = 0; i < n; i++) {
    const a = i * step - Math.PI / 2;
    points.push(at(a - step * .28, inner), at(a - step * .16, outer), at(a + step * .16, outer), at(a + step * .28, inner));
  }
  return `M${points.join('L')}Z`;
}

// Lines out from the centre of the square, every `every` degrees, from radius
// r1 to r2: a dial's marks.
function artTicks(every, r1, r2, attrs) {
  let out = '';
  for (let deg = 0; deg < 360; deg += every) {
    const a = deg * Math.PI / 180;
    const x = (r) => (30 + r * Math.sin(a)).toFixed(2);
    const y = (r) => (30 - r * Math.cos(a)).toFixed(2);
    out += `<line x1="${x(r1)}" y1="${y(r1)}" x2="${x(r2)}" y2="${y(r2)}" ${attrs}/>`;
  }
  return out;
}

// The white signs, a shade under them: the same shape, a little lower, dark.
function artShade(shape, dy = 1.2, opacity = .16) {
  return `<g transform="translate(0 ${dy})" fill="#000" opacity="${opacity}">${shape}</g>`;
}

const ART_HANDSET = '<path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2Z" transform="translate(10.4 10.4) scale(1.62)"/>';

APP_ART.phone = {
  bg: 'linear-gradient(180deg, #6cf583, #0bb52b)',
  art: `<defs>${artLinear('ap-phone-bg', [[0, '#6cf583'], [1, '#0bb52b']])}${artLinear('ap-phone-fg', [[0, '#fff'], [1, '#e6f8ea']], 0, 12, 0, 48)}</defs>
    <rect width="60" height="60" fill="url(#ap-phone-bg)"/>
    ${artShade(ART_HANDSET)}<g fill="url(#ap-phone-fg)">${ART_HANDSET}</g>`
};

const ART_BUBBLE = '<path d="M30 12.5c-10.2 0-18.4 6.8-18.4 15.2 0 4.9 2.8 9.2 7.1 12-.4 2.3-1.6 4.5-3.6 6.3 3.4.2 6.6-.9 9-2.7 1.9.5 3.9.8 5.9.8 10.2 0 18.4-6.8 18.4-15.3S40.2 12.5 30 12.5Z"/>';

APP_ART.messages = {
  bg: 'linear-gradient(180deg, #6ef06f, #10bd33)',
  art: `<defs>${artLinear('ap-msg-bg', [[0, '#6ef06f'], [1, '#10bd33']])}${artLinear('ap-msg-fg', [[0, '#fff'], [1, '#e9f9ec']], 0, 12, 0, 47)}</defs>
    <rect width="60" height="60" fill="url(#ap-msg-bg)"/>
    ${artShade(ART_BUBBLE)}<g fill="url(#ap-msg-fg)">${ART_BUBBLE}</g>`
};

APP_ART.contacts = {
  bg: 'linear-gradient(180deg, #ffffff, #e2e2e7)',
  art: `<defs>${artLinear('ap-ct-bg', [[0, '#ffffff'], [1, '#e2e2e7']])}${artLinear('ap-ct-front', [[0, '#26aef0'], [1, '#0a7fd6']], 0, 16, 0, 50)}</defs>
    <rect width="60" height="60" fill="url(#ap-ct-bg)"/>
    <g fill="#a3d8f7"><circle cx="40" cy="20.5" r="6.2"/><path d="M28.6 44c0-6.8 5.1-11.6 11.4-11.6S51.4 37.2 51.4 44a1.8 1.8 0 0 1-1.8 1.8H30.4a1.8 1.8 0 0 1-1.8-1.8Z"/></g>
    <g fill="url(#ap-ct-front)" stroke="#f1f1f4" stroke-width="2.6" paint-order="stroke">
      <circle cx="25" cy="24" r="7.8"/><path d="M11 48c0-8.3 6.3-14 14-14s14 5.7 14 14a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2Z"/></g>`
};

APP_ART.settings = {
  bg: 'linear-gradient(180deg, #a7a7ad, #5c5c63)',
  art: `<defs>${artLinear('ap-st-bg', [[0, '#a7a7ad'], [1, '#5c5c63']])}${artLinear('ap-st-metal', [[0, '#f2f2f5'], [.55, '#b9b9bf'], [1, '#86868d']], 0, 6, 0, 54)}
      ${artLinear('ap-st-dark', [[0, '#2a2a2e'], [1, '#4a4a50']], 0, 12, 0, 48)}${artLinear('ap-st-hub', [[0, '#e9e9ed'], [1, '#9b9ba2']], 0, 24, 0, 36)}</defs>
    <rect width="60" height="60" fill="url(#ap-st-bg)"/>
    <path d="${artGear(30, 31, 25, 22, 30)}" fill="#000" opacity=".18"/>
    <path d="${artGear(30, 30, 25, 22, 30)}" fill="url(#ap-st-metal)"/>
    <circle cx="30" cy="30" r="18.6" fill="url(#ap-st-dark)"/>
    <path d="${artGear(30, 30, 16, 13.4, 12)}" fill="url(#ap-st-metal)"/>
    <circle cx="30" cy="30" r="10.6" fill="url(#ap-st-dark)"/>
    <g stroke="url(#ap-st-metal)" stroke-width="3" stroke-linecap="round"><path d="M30 30V20.5M30 30l8.2 4.8M30 30l-8.2 4.8"/></g>
    <circle cx="30" cy="30" r="4.6" fill="url(#ap-st-hub)"/><circle cx="30" cy="30" r="1.8" fill="#55555b"/>`
};

APP_ART.bank = {
  bg: 'linear-gradient(180deg, #2c2c2f, #0d0d0f)',
  art: `<defs>${artLinear('ap-bk-bg', [[0, '#2c2c2f'], [1, '#0d0d0f']])}${artLinear('ap-bk-c1', [[0, '#ffe066'], [1, '#f5b800']], 0, 12, 0, 36)}
      ${artLinear('ap-bk-c2', [[0, '#3d9bff'], [1, '#1663e0']], 0, 19, 0, 43)}${artLinear('ap-bk-c3', [[0, '#3ee08c'], [1, '#08a05b']], 0, 26, 0, 50)}
      ${artLinear('ap-bk-chip', [[0, '#fff1b8'], [1, '#e0b13a']], 0, 31, 0, 37)}</defs>
    <rect width="60" height="60" fill="url(#ap-bk-bg)"/>
    <rect x="10" y="12" width="40" height="24" rx="4" fill="url(#ap-bk-c1)"/>
    <rect x="10" y="17.6" width="40" height="24" rx="4" fill="#000" opacity=".3"/>
    <rect x="10" y="19" width="40" height="24" rx="4" fill="url(#ap-bk-c2)"/>
    <rect x="10" y="24.6" width="40" height="24" rx="4" fill="#000" opacity=".3"/>
    <rect x="10" y="26" width="40" height="24" rx="4" fill="url(#ap-bk-c3)"/>
    <rect x="15" y="31" width="8" height="6" rx="1.5" fill="url(#ap-bk-chip)"/>
    <g fill="#fff" opacity=".75"><rect x="15" y="42.5" width="5" height="2" rx="1"/><rect x="22" y="42.5" width="5" height="2" rx="1"/><rect x="29" y="42.5" width="5" height="2" rx="1"/><rect x="36" y="42.5" width="5" height="2" rx="1"/></g>`
};

APP_ART.maps = {
  bg: 'linear-gradient(180deg, #eef1e4, #e3e8d6)',
  art: `<defs>${artLinear('ap-mp-pin', [[0, '#ff6f61'], [1, '#d9261c']], 0, 10, 0, 38)}</defs>
    <rect width="60" height="60" fill="#eef0e5"/>
    <path d="M0 0h27c-2 8.5-8 13.5-16 15.5S0 23 0 27Z" fill="#bfe3a6"/>
    <path d="M60 33c-8 2-13.5 8-14.5 16S42 60 40 60h20Z" fill="#9dd5f6"/>
    <g stroke="#fff" stroke-width="2.6" fill="none"><path d="M0 35 60 44M41 0 33 60M0 50l20-10"/></g>
    <path d="M-3 52C17 46 29 31 63 13" stroke="#fff" stroke-width="9" fill="none"/>
    <path d="M-3 52C17 46 29 31 63 13" stroke="#f9c33f" stroke-width="5.6" fill="none"/>
    <ellipse cx="36" cy="38.4" rx="4.6" ry="1.5" fill="#000" opacity=".2"/>
    <path d="M36 11c-5.6 0-9.8 4.3-9.8 9.7 0 7 9.8 16.6 9.8 16.6s9.8-9.6 9.8-16.6C45.8 15.3 41.6 11 36 11Z" fill="url(#ap-mp-pin)"/>
    <circle cx="36" cy="20.8" r="3.7" fill="#fff"/>`
};

APP_ART.camera = {
  bg: 'linear-gradient(180deg, #4a4a4f, #1b1b1e)',
  art: `<defs>${artLinear('ap-cm-bg', [[0, '#4a4a4f'], [1, '#1b1b1e']])}${artLinear('ap-cm-ring', [[0, '#a1a1a6'], [.5, '#4a4a4e'], [1, '#232325']], 0, 10, 0, 50)}
      ${artRadial('ap-cm-glass', [[0, '#4a5ce8'], [.45, '#151b58'], [1, '#020309']], 25.5, 25, 15)}${artRadial('ap-cm-flash', [[0, '#fffaf0'], [1, '#e2c27f']], 46, 12, 4)}</defs>
    <rect width="60" height="60" fill="url(#ap-cm-bg)"/>
    <circle cx="30" cy="31.4" r="19.5" fill="#000" opacity=".3"/>
    <circle cx="30" cy="30" r="19.5" fill="url(#ap-cm-ring)"/>
    <circle cx="30" cy="30" r="19.1" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width=".8"/>
    <circle cx="30" cy="30" r="16" fill="#09090b"/>
    <circle cx="30" cy="30" r="12.8" fill="url(#ap-cm-glass)"/>
    <circle cx="30" cy="30" r="7.6" fill="none" stroke="#7d8cff" stroke-opacity=".35"/>
    <circle cx="30" cy="30" r="3.4" fill="#04050c"/>
    <ellipse cx="25" cy="24.6" rx="4.4" ry="2.2" fill="#fff" opacity=".4" transform="rotate(-38 25 24.6)"/>
    <circle cx="35.6" cy="35.2" r="1.4" fill="#a9b6ff" opacity=".45"/>
    <circle cx="47" cy="13" r="3.6" fill="url(#ap-cm-flash)" stroke="#2c2c2e" stroke-width="1"/>`
};

APP_ART.gallery = {
  bg: 'linear-gradient(180deg, #ffffff, #e2e2e7)',
  art: `<defs>${artLinear('ap-gl-bg', [[0, '#ffffff'], [1, '#e2e2e7']])}${artLinear('ap-gl-sky', [[0, '#ffc95e'], [.6, '#ff7a6b'], [1, '#e2508f']], 0, 9, 0, 29)}
      ${artLinear('ap-gl-sea', [[0, '#7fdcff'], [1, '#0a7bff']], 0, 31, 0, 51)}${artLinear('ap-gl-wood', [[0, '#5fe08c'], [1, '#0f9f55']], 0, 31, 0, 51)}
      <clipPath id="ap-gl-top"><rect x="9" y="9" width="42" height="20" rx="4"/></clipPath></defs>
    <rect width="60" height="60" fill="url(#ap-gl-bg)"/>
    <g clip-path="url(#ap-gl-top)"><rect x="9" y="9" width="42" height="20" fill="url(#ap-gl-sky)"/><circle cx="40" cy="16" r="3.6" fill="#fff4c9"/>
      <path d="M9 29 20 18.5l7 6.5 5-4.5L51 29Z" fill="#7c4fe6"/></g>
    <rect x="9" y="31" width="20" height="20" rx="4" fill="url(#ap-gl-sea)"/>
    <path d="M12 44.5c2-1.4 3.6-1.4 5.6 0s3.6 1.4 5.6 0 3.6-1.4 3.8-.6M12 48.5c2-1.4 3.6-1.4 5.6 0s3.6 1.4 5.6 0" stroke="#fff" stroke-opacity=".75" stroke-width="1.3" stroke-linecap="round" fill="none"/>
    <circle cx="22.5" cy="37" r="2.6" fill="#fff4c9"/>
    <rect x="31" y="31" width="20" height="20" rx="4" fill="url(#ap-gl-wood)"/>
    <path d="m41 34.5 5.4 9H35.6Zm0 4.4 6.6 9.6H34.4Z" fill="#fff" opacity=".9"/><rect x="40.1" y="47.4" width="1.8" height="2" fill="#fff" opacity=".9"/>`
};

APP_ART.flux = {
  bg: 'radial-gradient(circle at 30% 18%, #2c3138, #000 72%)',
  art: `<defs>${artRadial('ap-bd-bg', [[0, '#2c3138'], [1, '#000']], 18, 10, 52)}${artRadial('ap-bd-glow', [[0, 'rgba(29,155,240,.45)'], [1, 'rgba(29,155,240,0)']], 30, 31, 24)}${artLinear('ap-bd-fg', [[0, '#fff'], [1, '#cfe8ff']], 0, 14, 0, 46)}</defs>
    <rect width="60" height="60" fill="url(#ap-bd-bg)"/><circle cx="30" cy="31" r="24" fill="url(#ap-bd-glow)"/>
    <circle cx="35.8" cy="21.3" r="2.4" fill="#1d9bf0"/>
    <path fill="url(#ap-bd-fg)" fill-rule="evenodd" transform="translate(10.8 9.8) scale(1.6)" d="M14.6 3.6a4.6 4.6 0 0 1 4.5 3.7l3.2 1.2-3.2 1.3a8.6 8.6 0 0 1-8.4 8.7H5.4l-3.6 2.8 1.7-4A8.2 8.2 0 0 1 10.2 7a4.6 4.6 0 0 1 4.4-3.4Zm1 2.5a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2ZM7.4 12.2c1.7 2.4 4.3 3.4 7.2 2.6-1.4-1.9-4.1-3-7.2-2.6Z"/>`
};

APP_ART.ember = {
  bg: 'linear-gradient(180deg, #2a1646, #1c0f31)',
  art: `<defs>${artLinear('ap-em-bg', [[0, '#2a1646'], [1, '#1c0f31']])}</defs>
    <rect width="60" height="60" fill="url(#ap-em-bg)"/>
    <g transform="translate(30 30) scale(1.1) translate(-30 -29)">
      <path fill="#a463ff" d="M30 48.5C22 48.5 16.6 43 16.6 35.6C16.6 30.4 18.2 26 19.5 22C20.6 25.4 22.4 27.4 24.6 28.2C23.8 20.6 27.2 14.2 31 9.5C31.6 15.2 34.4 19.6 37.2 23.2C38.6 22.4 40.4 21.4 41.5 20C43.2 24.6 43.6 29.4 43.4 33.6C43.2 42.6 37.6 48.5 30 48.5Z"/>
      <path fill="#ff9ce0" d="M30 47.2C24.4 47.2 21 43.2 21 38.2C21 33.6 23.6 30.2 25.8 27.6C26.2 30.4 27.4 32 29 32.6C28.4 27.4 29.4 23 30.8 19.4C32.6 24.4 36.6 28 38.4 32.6C39.4 35 39.4 37 39.2 38.6C38.6 43.8 34.8 47.2 30 47.2Z"/></g>`
};
