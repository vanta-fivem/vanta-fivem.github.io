/* Importing a picture the phone did not take: a file from the computer, an
 * image pasted from the clipboard, or a link. Whatever it comes from, it goes
 * through prepareShot like a capture - a full copy and a thumbnail, both JPEG
 * - before gallery:add stores it. A link is downloaded by the server
 * (gallery:import): the page may show another site's picture but not read it.
 *
 * Photos uses it for its Importer button, the camera for "Coller une image". */

const IMPORT_MAX_FILE = 15 * 1024 * 1024;   // before it is shrunk
const IMPORT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !IMPORT_TYPES.includes(file.type)) {
      reject(new Error(t('import.notImage')));
      return;
    }
    if (file.size > IMPORT_MAX_FILE) {
      reject(new Error(t('import.tooHeavy')));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(t('import.readFailed')));
    reader.readAsDataURL(file);
  });
}

async function fetchImageLink(link) {
  const value = String(link || '').trim();
  if (value.startsWith('data:image/')) return value;
  if (!/^https?:\/\//i.test(value)) throw new Error(t('import.needHttp'));
  const res = await nuiRequest('gallery:import', { url: value }, { quiet: true });
  if (!res.ok) throw new Error(res.error || t('import.failed'));
  return String((res.data || {}).image || '');
}

// prepareShot hands back what it was given when the browser cannot decode
// it, so getting a JPEG out is the proof the picture was actually read.
// Photos on their way to the Gallery: a gallery:add still sending (a photo
// is a few hundred KB, sent in pieces). The camera's thumbnail opens Photos
// at once; Photos shows a waiting square for them, then draws itself again
// when each one lands (phone:gallery-saved), instead of never showing it
// until it is reopened (15/12/2026).
const GallerySaves = new Set();

function trackGallerySave(request) {
  GallerySaves.add(request);
  request.finally(() => {
    GallerySaves.delete(request);
    window.dispatchEvent(new CustomEvent('phone:gallery-saved'));
  });
  return request;
}

async function saveImportedImage(dataUri, filter = 'normal') {
  const prepared = await prepareShot(dataUri, filter);
  if (!String(prepared.full || '').startsWith('data:image/jpeg')) {
    throw new Error(t('import.unreadable'));
  }
  const saved = await trackGallerySave(nuiRequest('gallery:add', { image_data: prepared.full, thumb_data: prepared.thumb, filter }, { quiet: true }));
  if (!saved.ok) throw new Error(saved.error || t('common.saveFailed'));
  return prepared;
}

const IMPORT_ICONS = {
  file: '<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M12 15V4.5M7.8 8.7 12 4.5l4.2 4.2M5 14v4.2A1.8 1.8 0 0 0 6.8 20h10.4a1.8 1.8 0 0 0 1.8-1.8V14"/>',
  link: '<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M10.2 13.8a3.6 3.6 0 0 0 5.1 0l3-3a3.6 3.6 0 0 0-5.1-5.1l-1 1M13.8 10.2a3.6 3.6 0 0 0-5.1 0l-3 3a3.6 3.6 0 0 0 5.1 5.1l1-1"/>'
};

// The sheet. onSaved(prepared) runs once the picture is in the gallery and
// the sheet has gone.
function openImportSheet(panel, { filter = 'normal', onSaved } = {}) {
  presentSheet(panel, (host) => {
    host.innerHTML = `
      <div class="ios-sheet ember-sheet import-sheet">
        <div class="ios-sheet__bar"></div>
        <div class="ember-sheet__head">
          <strong>${t('import.title')}</strong>
          <button id="importClose" class="ember-sheet__close" aria-label="${t('common.close')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-close"></use></svg></button>
        </div>
        <button id="importFile" class="import-option">
          <span class="import-option__icon"><svg class="i" viewBox="0 0 24 24">${IMPORT_ICONS.file}</svg></span>
          <span class="import-option__text"><strong>${t('import.fromPc')}</strong><small>${t('import.fromPcHint')}</small></span>
        </button>
        <input id="importFileInput" type="file" accept="${IMPORT_TYPES.join(',')}" hidden>
        <div class="import-or"><span>${t('common.or')}</span></div>
        <label class="ember-field">
          <span>${t('import.link')}</span>
          <div class="import-link">
            <svg class="i" viewBox="0 0 24 24">${IMPORT_ICONS.link}</svg>
            <input id="importLink" type="url" placeholder="https://..." autocomplete="off" spellcheck="false" data-enter="#importLinkGo">
          </div>
        </label>
        <button id="importLinkGo" class="ios-btn primary">${t('import.linkGo')}</button>
        <p class="import-hint">${t('import.hint')}</p>
        <p id="importStatus" class="import-status" role="status" aria-live="polite"></p>
      </div>
    `;

    const sheet = host.querySelector('.import-sheet');
    const status = host.querySelector('#importStatus');
    const fileInput = host.querySelector('#importFileInput');
    const linkInput = host.querySelector('#importLink');
    const buttons = [host.querySelector('#importFile'), host.querySelector('#importLinkGo')];
    let busy = false;

    function show(text, kind = '') {
      status.textContent = text;
      status.className = `import-status${kind ? ` is-${kind}` : ''}`;
    }

    // One import at a time; whatever it came from, the same ending.
    async function run(getImage) {
      if (busy) return;
      busy = true;
      buttons.forEach(button => { button.disabled = true; });
      show(t('import.busy'), 'busy');
      try {
        const image = await getImage();
        const prepared = await saveImportedImage(image, filter);
        document.removeEventListener('paste', onPaste);
        dismissSheet(panel);
        if (onSaved) onSaved(prepared);
      } catch (err) {
        show(err && err.message ? err.message : t('import.failed'), 'error');
      } finally {
        busy = false;
        buttons.forEach(button => { button.disabled = false; });
      }
    }

    // An image copied elsewhere and pasted here. Text pastes are left alone:
    // that is a link going into its field.
    function onPaste(event) {
      if (!sheet.isConnected) {
        document.removeEventListener('paste', onPaste);
        return;
      }
      const items = [...((event.clipboardData && event.clipboardData.items) || [])];
      const item = items.find(entry => entry.kind === 'file' && IMPORT_TYPES.includes(entry.type));
      if (!item) return;
      event.preventDefault();
      run(() => readImageFile(item.getAsFile()));
    }
    document.addEventListener('paste', onPaste);

    host.querySelector('#importClose').onclick = () => {
      document.removeEventListener('paste', onPaste);
      dismissSheet(panel);
    };
    // The game blocks Windows' file dialog for its pages: in game this points
    // at pasting instead - the field takes the focus, so the page gets the
    // keyboard and Ctrl+V lands here. The browser preview can still pick one.
    host.querySelector('#importFile').onclick = () => {
      if (isDemoMode) {
        fileInput.click();
        return;
      }
      linkInput.focus();
      show(t('import.pcHelp'), 'info');
    };
    fileInput.onchange = () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (file) run(() => readImageFile(file));
    };
    host.querySelector('#importLinkGo').onclick = () => {
      const link = linkInput.value.trim();
      if (!link) {
        show(t('import.pasteLinkFirst'), 'error');
        linkInput.focus();
        return;
      }
      run(() => fetchImageLink(link));
    };
    // No drag and drop: tried in game, FiveM does not pass a file dropped
    // on its window to the page. Pasting is the way in from the PC.
  });
}
