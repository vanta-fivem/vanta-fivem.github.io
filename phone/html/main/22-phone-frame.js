// The colour of the phone's frame (17/11/2026): Settings > Couleur du
// téléphone. The colours of the recent iPhones, or one of your own on three
// bars - hue, intensity, lightness. Kept on this PC, like the phone's size
// (client/03-open-close.lua, "phoneFrame"): the phone in your hand, not the
// SIM. From one colour come the shades the titanium band and the buttons are
// drawn in (07-iphone-pass.css, 60-phone-keys.css: --fr-*).

const FRAME_DEFAULT = '#45474f';
const FRAME_PRESETS = [
  ['blackTitanium', '#45474f'], ['whiteTitanium', '#dcdbd6'], ['naturalTitanium', '#b3ada2'], ['desertTitanium', '#bfa486'],
  ['cosmicOrange', '#e2712f'], ['deepBlue', '#2e3b58'], ['silver', '#cfd1d4'], ['skyBlue', '#9dbcd8'],
  ['lavender', '#b9a9d6'], ['sage', '#a6b597'], ['lightGold', '#d9c39d'], ['black', '#2a2a2d']
];
let frameColor = FRAME_DEFAULT;

const frameHex = (value) => (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : null);
const hexRgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const rgbHex = (rgb) => `#${rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
const mixHex = (hex, to, amount) => {
  const a = hexRgb(hex);
  const b = hexRgb(to);
  return rgbHex(a.map((v, i) => v + (b[i] - v) * amount));
};

function hslHex(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbHex([f(0) * 255, f(8) * 255, f(4) * 255]);
}

function hexHsl(hex) {
  const [r, g, b] = hexRgb(hex).map(v => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, Math.round(l * 100)];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = Math.round(h * 60);
  return [h < 0 ? h + 360 : h, Math.round(s * 100), Math.round(l * 100)];
}

// The shades of one colour. A light frame is shaded less than a dark one, or
// white titanium would come out grey.
function frameShades(hex) {
  const [r, g, b] = hexRgb(hex);
  const light = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return {
    '--fr-shine': mixHex(hex, '#ffffff', 0.55),
    '--fr-key': mixHex(hex, '#ffffff', 0.3),
    '--fr-light': mixHex(hex, '#ffffff', 0.18),
    '--fr-base': hex,
    '--fr-dark': mixHex(hex, '#000000', 0.2 + 0.15 * (1 - light)),
    '--fr-deep': mixHex(hex, '#000000', 0.35 + 0.2 * (1 - light)),
    '--fr-antenna': mixHex(hex, '#000000', 0.45)
  };
}

function applyFrameColor(hex) {
  frameColor = frameHex(hex) || FRAME_DEFAULT;
  Object.entries(frameShades(frameColor)).forEach(([name, value]) => phoneEl.style.setProperty(name, value));
}

// save: false while a bar is dragged, true when it is let go.
function setFrameColor(hex, save) {
  applyFrameColor(hex);
  if (!save) return;
  if (isDemoMode) {
    try { localStorage.setItem('phoneFrame', frameColor); } catch (err) { /* storage off */ }
  } else {
    nuiPost('phoneFrame', { color: frameColor });
  }
}

async function loadFrameColor() {
  let saved = null;
  if (isDemoMode) {
    try { saved = localStorage.getItem('phoneFrame'); } catch (err) { /* storage off */ }
  } else {
    const res = await nuiPost('phoneFrame', {}).catch(() => ({}));
    saved = res && res.color;
  }
  applyFrameColor(saved);
}

function frameColorName(hex) {
  const preset = FRAME_PRESETS.find(([, color]) => color === hex);
  return t(preset ? `frame.c.${preset[0]}` : 'frame.custom');
}

// A swatch: a little disc of the band's metal.
function frameSwatchStyle(hex) {
  const v = frameShades(hex);
  return `background: linear-gradient(135deg, ${v['--fr-shine']}, ${v['--fr-base']} 45%, ${v['--fr-deep']})`;
}

// The sheet over Settings. onChange(hex) tells Settings to redraw its row.
function openFrameColorSheet(panel, onChange) {
  presentSheet(panel, () => {
    panel.innerHTML = sheetHtml('frame', {
      title: t('settings.frameColor'),
      sub: t('frame.sheetHint'),
      cls: 'fc-sheet',
      body: `
        <div class="fc-grid">
          ${FRAME_PRESETS.map(([id, hex]) => `
            <button type="button" class="fc-swatch" data-color="${hex}" aria-label="${t(`frame.c.${id}`)}">
              <span class="fc-swatch__dot" style="${frameSwatchStyle(hex)}"></span>
              <small>${t(`frame.c.${id}`)}</small>
            </button>`).join('')}
        </div>
        <div class="fc-custom">
          <div class="fc-custom__head"><strong>${t('frame.custom')}</strong><span class="fc-swatch__dot fc-preview"></span></div>
          ${['hue', 'saturation', 'lightness'].map((bar, i) => `
            <label class="fc-bar"><span>${t(`frame.${bar}`)}</span>
              <input type="range" class="fc-range fc-range--${bar}" data-bar="${i}" min="${i === 2 ? 10 : 0}" max="${i === 0 ? 360 : i === 2 ? 90 : 100}" step="1"></label>`).join('')}
        </div>
        <button type="button" class="sheet-go" data-sheet-close>${t('frame.done')}</button>`
    });
    // The little phone of the band wears the colour being tried.
    const worn = panel.querySelector('.sheet-top__icon');
    const bars = [...panel.querySelectorAll('.fc-range')];
    const preview = panel.querySelector('.fc-preview');

    // The bars' own colours follow the colour: each shows where it would go.
    function paintBars(h, s, l) {
      bars[0].style.background = `linear-gradient(90deg, ${[0, 60, 120, 180, 240, 300, 360].map(x => hslHex(x, Math.max(s, 35), 50)).join(', ')})`;
      bars[1].style.background = `linear-gradient(90deg, ${hslHex(h, 0, l)}, ${hslHex(h, 100, l)})`;
      bars[2].style.background = `linear-gradient(90deg, ${hslHex(h, s, 10)}, ${hslHex(h, s, 50)}, ${hslHex(h, s, 90)})`;
    }

    function show(hex, fromBars) {
      const [h, s, l] = hexHsl(hex);
      if (!fromBars) [h, s, Math.max(10, Math.min(90, l))].forEach((v, i) => { bars[i].value = String(v); });
      paintBars(Number(bars[0].value), Number(bars[1].value), Number(bars[2].value));
      preview.setAttribute('style', frameSwatchStyle(hex));
      worn.style.color = hex;
      panel.querySelectorAll('.fc-swatch').forEach(el => {
        const on = el.dataset.color === hex;
        el.classList.toggle('is-on', on);
        el.setAttribute('aria-pressed', String(on));
      });
      onChange(hex);
    }

    panel.querySelector('.fc-grid').onclick = (event) => {
      const swatch = event.target.closest('.fc-swatch');
      if (!swatch) return;
      setFrameColor(swatch.dataset.color, true);
      show(frameColor, false);
    };
    const fromBars = () => hslHex(Number(bars[0].value), Number(bars[1].value), Number(bars[2].value));
    bars.forEach(bar => {
      bar.addEventListener('input', () => { setFrameColor(fromBars(), false); show(frameColor, true); });
      bar.addEventListener('change', () => setFrameColor(fromBars(), true));
    });
    show(frameColor, false);
  });
}

loadFrameColor();
