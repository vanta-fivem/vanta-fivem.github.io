// Settings > Ringtone: the phone's own and the player's, heard as they are
// chosen, and the import of a new one - a file pasted from the PC or a link,
// of which a few seconds are kept (server/requests/25-ringtones.lua).

SHEET_KINDS.ringtone = ['bell', '#a11d8f', '#4f0d52', '#ff86ea'];

const SOUND_MAX_FILE = 20 * 1024 * 1024;
const OwnTones = { list: [], saving: 0 };

async function loadOwnTones() {
  if (!Phone.state.ownRingtones || !Phone.state.ownRingtones.enabled) return (OwnTones.list = []);
  const res = await nuiRequest('ringtones:list', {}, { quiet: true });
  if (res.ok) OwnTones.list = Array.isArray(res.data) ? res.data : [];
  return OwnTones.list;
}

// The one in use: a ringtone the server took out, or one deleted since,
// leaves its place to the first.
function ringtoneInUse() {
  const id = (Phone.state.settings || {}).ringtone;
  const own = OwnTones.list.find(tone => tone.code === id);
  if (own) return { id, label: own.name };
  const tones = Phone.state.ringtones || [];
  const tone = tones.find(entry => entry.id === id) || tones[0] || { id: '', label: '' };
  return { id: tone.id, label: tone.label || tone.id };
}

// Going down the list to hear each one: saved once the player stops.
function chooseRingtone(id) {
  setupSettings({ ringtone: id });
  clearTimeout(OwnTones.saving);
  OwnTones.saving = setTimeout(() => ccSaveSettings({ ringtone: id }), 700);
}

// fn() once el has left the page, however it did.
function whenGone(el, fn) {
  const watch = new MutationObserver(() => {
    if (el.isConnected) return;
    watch.disconnect();
    fn();
  });
  watch.observe(phoneEl, { childList: true, subtree: true });
}

function openRingtoneSheet(panel, onChange) {
  presentSheet(panel, () => {
    panel.innerHTML = sheetHtml('ringtone', { title: t('settings.ringtone'), sub: t('ringtone.hint'), cls: 'tone-sheet', body: '' });
    const body = panel.querySelector('.sheet-body');
    whenGone(body, () => PhoneSounds.stopPreview());

    function draw() {
      const chosen = ringtoneInUse().id;
      const lead = `<i class="setup-lead">${sheetIcon('speaker')}</i>`;
      const { enabled } = Phone.state.ownRingtones || {};
      body.innerHTML = `
        ${enabled ? `
          <h4 class="tone-title">${t('ringtone.mine')}</h4>
          <div class="setup-list">
            ${OwnTones.list.map(tone => `<div class="tone-own">${setupRow(tone.code, tone.code === chosen, tone.name, lead)}<button type="button" class="tone-delete" data-delete="${escapeHtml(tone.code)}" aria-label="${escapeHtml(t('ringtone.delete', { name: tone.name }))}">${sheetIcon('trash')}</button></div>`).join('')}
            <button type="button" class="setup-row tone-import" data-act="import"><i class="setup-lead">${sheetIcon('tone-plus')}</i><span>${t('ringtone.import')}</span></button>
          </div>
          <h4 class="tone-title">${t('ringtone.phone')}</h4>` : ''}
        <div class="setup-list">${(Phone.state.ringtones || []).map(tone => setupRow(tone.id, tone.id === chosen, tone.label || tone.id, lead)).join('')}</div>`;
    }

    body.onclick = (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.act === 'import') return openToneImport(panel, onChange);
      if (button.dataset.delete) {
        const code = button.dataset.delete;
        return confirmSheet(panel, {
          title: t('ringtone.deleteTitle'), text: t('ringtone.deleteText'), confirm: t('common.delete'),
          onConfirm: async () => {
            const used = (Phone.state.settings || {}).ringtone === code;
            const res = await nuiRequest('ringtones:delete', { code });
            if (!res.ok) return;
            await loadOwnTones();
            if (used) chooseRingtone(ringtoneInUse().id);
            onChange();
            openRingtoneSheet(panel, onChange);
          }
        });
      }
      const id = button.dataset.pick;
      if (id === undefined) return;
      chooseRingtone(id);
      PhoneSounds.preview(id);
      body.querySelectorAll('[data-pick]').forEach(row => {
        row.classList.toggle('is-on', row.dataset.pick === id);
        row.setAttribute('aria-pressed', String(row.dataset.pick === id));
      });
      onChange();
    };

    draw();
    loadOwnTones().then(() => { if (body.isConnected) draw(); });
  });
}

// --- Importing ------------------------------------------------------------------

// The whole sound on one channel, at the rate ringtones are kept in.
async function readSound(buffer) {
  const { RATE } = PhoneSoundsKit.ownRingtones;
  let sound;
  try {
    sound = await new OfflineAudioContext(1, RATE, RATE).decodeAudioData(buffer);
  } catch (err) {
    throw new Error(t('ringtone.error.unreadable'));
  }
  if (sound.duration < 0.5) throw new Error(t('ringtone.error.tooShort'));
  const samples = new Float32Array(sound.length);
  for (let c = 0; c < sound.numberOfChannels; c++) {
    const channel = sound.getChannelData(c);
    for (let i = 0; i < channel.length; i++) samples[i] += channel[i] / sound.numberOfChannels;
  }
  return samples;
}

const isSoundFile = (file) => !!file && (/^audio\//.test(file.type) || /\.(mp3|ogg|oga|opus|wav|flac|m4a|webm)$/i.test(file.name || ''));

async function fileSound(file) {
  if (!isSoundFile(file)) throw new Error(t('ringtone.error.notFile'));
  if (file.size > SOUND_MAX_FILE) throw new Error(t('ringtone.error.fileHeavy'));
  return { name: file.name, samples: await readSound(await new Response(file).arrayBuffer()) };
}

async function linkSound(link) {
  if (!/^https?:\/\//i.test(link)) throw new Error(t('import.needHttp'));
  const res = await nuiRequest('ringtones:import', { url: link }, { quiet: true });
  if (!res.ok) throw new Error(res.error || t('import.failed'));
  const data = String((res.data || {}).audio || '');
  let name = '';
  try { name = decodeURIComponent(new URL(link).pathname.split('/').pop() || ''); } catch (err) { /* no name in it */ }
  return { name, samples: await readSound(PhoneSoundsKit.ownRingtones.fromBase64(data.slice(data.indexOf(',') + 1)).buffer) };
}

function openToneImport(panel, onChange) {
  PhoneSounds.stopPreview();
  presentSheet(panel, () => {
    panel.innerHTML = sheetHtml('ringtone', {
      title: t('ringtone.import'),
      sub: t('import.sheetHint'),
      cls: 'tone-sheet',
      body: `
        <button type="button" id="soundFile" class="import-option">
          <span class="import-option__icon"><svg class="i" viewBox="0 0 24 24">${IMPORT_ICONS.file}</svg></span>
          <span class="import-option__text"><strong>${t('import.fromPc')}</strong><small>${t('ringtone.fromPcHint')}</small></span>
        </button>
        <input id="soundFileInput" type="file" accept="audio/*" hidden>
        <div class="import-or"><span>${t('common.or')}</span></div>
        <div class="sheet-group">
          <label class="sheet-row"><svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IMPORT_ICONS.link}</svg><span>${t('ringtone.link')}<input id="soundLink" type="url" placeholder="https://..." autocomplete="off" spellcheck="false" data-enter="#soundLinkGo"></span></label>
        </div>
        <button type="button" id="soundLinkGo" class="sheet-go">${t('import.linkGo')}</button>
        <p class="import-status" role="status" aria-live="polite"></p>
        <p class="import-hint">${t('ringtone.formats')}</p>`
    });
    const body = panel.querySelector('.sheet-body');
    const status = body.querySelector('.import-status');
    const link = body.querySelector('#soundLink');
    const file = body.querySelector('#soundFileInput');
    let busy = false;

    const show = (text, kind) => { status.textContent = text; status.className = `import-status is-${kind}`; };

    async function run(getSound) {
      if (busy) return;
      busy = true;
      show(t('ringtone.reading'), 'busy');
      try {
        const sound = await getSound();
        if (body.isConnected) cutTone(panel, body, sound, onChange);
      } catch (err) {
        show((err && err.message) || t('import.failed'), 'error');
      }
      busy = false;
    }

    // A file copied on the PC and pasted here; a pasted link goes to its field.
    function onPaste(event) {
      if (!link.isConnected) return;
      const pasted = [...((event.clipboardData && event.clipboardData.files) || [])];
      if (!pasted.length) return;
      event.preventDefault();
      run(() => fileSound(pasted.find(isSoundFile) || pasted[0]));
    }
    document.addEventListener('paste', onPaste);
    whenGone(link, () => document.removeEventListener('paste', onPaste));

    // The game blocks Windows' file dialog (main/10-image-import.js).
    body.querySelector('#soundFile').onclick = () => {
      if (isDemoMode) return file.click();
      link.focus();
      show(t('ringtone.pcHelp'), 'info');
    };
    file.onchange = () => { if (file.files[0]) run(() => fileSound(file.files[0])); };
    body.querySelector('#soundLinkGo').onclick = () => {
      const value = link.value.trim();
      if (value) return run(() => linkSound(value));
      show(t('ringtone.pasteLinkFirst'), 'error');
      link.focus();
    };
  });
}

// The preview has no server: the sounds imported live here.
const demoTones = [];
function demoRingtones(action, payload) {
  if (action === 'ringtones:list') return { ok: true, data: demoTones.map(({ code, name }) => ({ code, name })) };
  if (action === 'ringtones:data') { const tone = demoTones.find(x => x.code === payload.code); return tone ? { ok: true, data: { data: tone.data } } : { ok: false, error: t('ringtone.error.gone') }; }
  if (action === 'ringtones:delete') { demoTones.splice(demoTones.findIndex(x => x.code === payload.code), 1); return { ok: true, data: {} }; }
  if (action === 'ringtones:add') {
    if (demoTones.length >= 5) return { ok: false, error: t('ringtone.error.max', { max: 5 }) };
    const tone = { code: `own_${String(Date.now()).padStart(16, '0')}`, name: payload.name, data: payload.data };
    demoTones.unshift(tone);
    return { ok: true, data: { code: tone.code, name: tone.name } };
  }
  return { ok: false, error: t('ringtone.error.notAudio') };
}
