// The end of an import (apps/settings-ringtone.js): which seconds of the
// sound to keep, on its picture, and its name.

function cutTone(panel, body, { name, samples }, onChange) {
  const { RATE, encode, toBase64, keep } = PhoneSoundsKit.ownRingtones;
  const kept = Math.min(samples.length, Math.round((Phone.state.ownRingtones.seconds || 20) * RATE));
  const spare = samples.length - kept;
  const title = String(name || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 30);
  let start = 0;

  body.innerHTML = `
    <div class="tone-cut">
      <canvas class="tone-wave" ${spare ? `role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="${Math.round(spare / RATE)}" aria-label="${escapeHtml(t('ringtone.excerpt', { n: Math.round(kept / RATE) }))}"` : 'aria-hidden="true"'}></canvas>
      <div class="tone-times"><span></span><button type="button" class="tone-play" data-act="play"></button><span></span></div>
      ${spare ? `<p class="import-hint">${t('ringtone.excerpt', { n: Math.round(kept / RATE) })}</p>` : ''}
    </div>
    <div class="sheet-group"><label class="sheet-row">${sheetIcon('bell')}<span>${t('ringtone.name')}<input id="toneName" maxlength="30" placeholder="${t('ringtone.namePlaceholder')}" autocomplete="off" data-enter="[data-act=save]"></span></label></div>
    <p class="import-status" role="status" aria-live="polite"></p>
    <button type="button" class="sheet-go is-touched" data-act="save">${t('common.save')}</button>`;

  const canvas = body.querySelector('canvas');
  const input = body.querySelector('#toneName');
  const status = body.querySelector('.import-status');
  const play = body.querySelector('[data-act="play"]');
  const [from, to] = body.querySelectorAll('.tone-times span');
  input.value = title;
  let playing = 0;

  // One bar for so many samples: the loudest of them.
  const BARS = 72;
  const bars = Array.from({ length: BARS }, (_, i) => {
    let peak = 0;
    const end = Math.floor((i + 1) * samples.length / BARS);
    for (let j = Math.floor(i * samples.length / BARS); j < end; j += 7) peak = Math.max(peak, Math.abs(samples[j]));
    return peak;
  });
  const tallest = Math.max(...bars, 0.01);
  const clock = (count) => `${Math.floor(count / RATE / 60)}:${String(Math.floor(count / RATE) % 60).padStart(2, '0')}`;

  function draw() {
    const w = canvas.width = canvas.clientWidth * 2;
    const h = canvas.height = canvas.clientHeight * 2;
    const g = canvas.getContext('2d');
    const style = getComputedStyle(canvas);
    const a = start / samples.length * w;
    const b = (start + kept) / samples.length * w;
    g.fillStyle = style.getPropertyValue('--wave-window');
    g.beginPath();
    if (g.roundRect) g.roundRect(a, 0, b - a, h, 20); else g.rect(a, 0, b - a, h);
    g.fill();
    bars.forEach((peak, i) => {
      const x = (i + 0.5) * w / BARS;
      const tall = Math.max(6, peak / tallest * (h - 36));
      g.fillStyle = style.getPropertyValue(x >= a && x <= b ? '--wave-on' : '--wave-off');
      g.fillRect(x - 2.5, (h - tall) / 2, 5, tall);
    });
    from.textContent = clock(start);
    to.textContent = clock(start + kept);
    if (spare) canvas.setAttribute('aria-valuenow', String(Math.round(start / RATE)));
  }

  function setPlaying(on) {
    clearTimeout(playing);
    playing = on ? setTimeout(() => setPlaying(false), kept / RATE * 1000 + 200) : 0;
    play.innerHTML = `${sheetIcon(on ? 'tone-stop' : 'tone-play')}<span>${t(on ? 'ringtone.stop' : 'settings.listen')}</span>`;
    if (on) PhoneSounds.previewSamples(samples.slice(start, start + kept));
    else PhoneSounds.stopPreview();
  }

  function moveTo(value) {
    start = Math.max(0, Math.min(spare, Math.round(value)));
    if (playing) setPlaying(false);
    draw();
  }

  if (spare) {
    let grabbed = null;
    const at = (event) => { const box = canvas.getBoundingClientRect(); return (event.clientX - box.left) / box.width * samples.length; };
    canvas.onpointerdown = (event) => {
      canvas.setPointerCapture(event.pointerId);
      // Beside the window, it comes under the finger; on it, it follows.
      const x = at(event);
      if (x < start || x > start + kept) moveTo(x - kept / 2);
      grabbed = x - start;
    };
    canvas.onpointermove = (event) => { if (grabbed !== null) moveTo(at(event) - grabbed); };
    canvas.onpointerup = canvas.onpointercancel = () => { grabbed = null; };
    canvas.onkeydown = (event) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -5, ArrowUp: 5 }[event.key];
      if (!step) return;
      event.preventDefault();
      moveTo(start + step * RATE);
    };
  }

  play.onclick = () => setPlaying(!playing);

  body.onclick = async (event) => {
    const button = event.target.closest('[data-act="save"]');
    if (!button || button.disabled) return;
    const fail = (text) => { status.textContent = text; status.className = 'import-status is-error'; button.disabled = false; };
    const wanted = input.value.trim();
    if (!wanted) { input.focus(); return fail(t('ringtone.error.name')); }
    const cut = samples.slice(start, start + kept);
    const peak = cut.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
    if (peak < 0.004) return fail(t('ringtone.error.silent'));
    for (let i = 0; i < cut.length; i++) cut[i] *= 0.95 / peak;

    button.disabled = true;
    setPlaying(false);
    status.textContent = t('notes.saving');
    status.className = 'import-status is-busy';
    const res = await nuiRequest('ringtones:add', { name: wanted, data: toBase64(encode(cut)) }, { quiet: true });
    if (!res.ok) return fail(res.error || t('common.saveFailed'));
    keep(res.data.code, cut);
    await loadOwnTones();
    chooseRingtone(res.data.code);
    onChange();
    if (body.isConnected) openRingtoneSheet(panel, onChange);
  };

  whenGone(canvas, () => { clearTimeout(playing); PhoneSounds.stopPreview(); });
  setPlaying(false);
  draw();
}

registerIcons(`
  <symbol id="icon-tone-plus" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M12 5v14M5 12h14"/></symbol>
  <symbol id="icon-tone-play" viewBox="0 0 24 24"><path fill="currentColor" d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2Z"/></symbol>
  <symbol id="icon-tone-stop" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2.6" fill="currentColor"/></symbol>
`);
