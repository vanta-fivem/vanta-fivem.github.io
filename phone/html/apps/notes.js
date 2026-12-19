/* Notes: plain text notes kept per SIM (server/requests/10-notes.lua). The
   list carries the start of each note; the whole text is asked for when one
   is opened, and saved as it is typed - there is no Save button. */

registerIcons(`
  <symbol id="icon-notes" viewBox="0 0 24 24"><rect x="5" y="3.5" width="14" height="17" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.4 8.6h7.2M8.4 12h7.2M8.4 15.4h4.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></symbol>
  <symbol id="icon-thumbtack" viewBox="0 0 24 24"><path d="M9 3.6h6M10.2 3.6v5.3L7 12.6h10l-3.2-3.7V3.6M12 12.6v7.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></symbol>
`);

const NOTES_MAX = 4000;
// Typing stops for this long before the note is saved.
const NOTES_SAVE_DELAY = 900;
// The server takes one save every half second (Config.EventCooldownMs).
const NOTES_SAVE_GAP = 650;

registerPhoneApp('notes', {
  icon: 'notes',

  render(root) {
    root.innerHTML = `
      <div class="ios-app notes-app">
        <div class="notes-holder"></div>
        <div class="notes-panel"></div>
      </div>
    `;
    const holder = root.querySelector('.notes-holder');
    const panel = root.querySelector('.notes-panel');
    const state = { notes: [], query: '', editor: null };

    // The first line with something on it is the title; the rest, the preview.
    function splitNote(text) {
      const lines = String(text || '').split('\n').map(line => line.trim()).filter(Boolean);
      return { title: lines[0] || '', preview: lines.slice(1).join(' ') };
    }

    const noteDate = (seconds) => new Date((Number(seconds) || 0) * 1000);
    const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;

    function row(note) {
      const { title, preview } = splitNote(note.excerpt);
      return `
        <button class="ios-row note-row" data-id="${Number(note.id)}">
          <span class="ios-row-main">
            <strong>${escapeHtml(title || t('notes.untitled'))}</strong>
            <small><time>${escapeHtml(threadStamp(noteDate(note.updated)))}</time> ${escapeHtml(preview || t('notes.noText'))}</small>
          </span>
        </button>`;
    }

    function drawList() {
      const body = holder.querySelector('.notes-body');
      if (!body) return;
      const query = state.query.toLowerCase();
      const shown = state.notes.filter(note => !query || String(note.excerpt || '').toLowerCase().includes(query));
      const pinned = shown.filter(note => note.pinned);
      const others = shown.filter(note => !note.pinned);
      if (!shown.length) {
        body.innerHTML = emptyState(query
          ? { glyph: 'search', title: t('common.noResults'), subtitle: t('notes.noMatchHint'), compact: true }
          : { glyph: 'notes', title: t('notes.none'), subtitle: t('notes.noneHint'), compact: true });
      } else {
        body.innerHTML = `
          ${pinned.length ? `<h2 class="notes-heading">${t('notes.pinned')}</h2><div class="ios-list">${pinned.map(row).join('')}</div>` : ''}
          ${others.length ? `${pinned.length ? `<h2 class="notes-heading">${t('app.notes')}</h2>` : ''}<div class="ios-list">${others.map(row).join('')}</div>` : ''}`;
      }
      holder.querySelector('.notes-total').textContent = state.notes.length ? tn('notes.count', state.notes.length) : '';
    }

    async function load() {
      const res = await nuiRequest('notes:list');
      state.notes = res.ok ? (res.data || []) : [];
      drawList();
    }

    function showList(direction) {
      renderView(holder, (view) => {
        view.innerHTML = `
          <div class="ios-large-title">
            <span>${t('app.notes')}</span>
            <button class="ios-circle-btn notes-new" data-act="new" aria-label="${t('notes.new')}">${icon('pencil')}</button>
          </div>
          <input class="ios-search" value="${escapeHtml(state.query)}" placeholder="${t('common.search')}" aria-label="${t('common.search')}">
          <div class="notes-body"></div>
          <p class="notes-total"></p>
        `;
        view.querySelector('.ios-search').oninput = (event) => {
          state.query = event.target.value.trim();
          drawList();
        };
        view.querySelector('[data-act="new"]').onclick = () => openEditor(0);
        view.querySelector('.notes-body').onclick = (event) => {
          const button = event.target.closest('.note-row');
          if (button) openEditor(Number(button.dataset.id));
        };
      }, direction);
      drawList();
    }

    function openEditor(id) {
      const editor = { id, saved: '', pinned: false, updated: 0, timer: null, chain: Promise.resolve(), lastSave: 0, closed: false };
      state.editor = editor;
      const view = renderView(holder, (el) => {
        el.innerHTML = `
          <div class="notes-editor">
            <div class="notes-bar">
              <button class="notes-back" data-act="back" data-view-back>${icon('chevron-left')}<span>${t('app.notes')}</span></button>
              <span class="notes-status" role="status" aria-live="polite"></span>
              <button class="notes-tool" data-act="pin" aria-pressed="false" aria-label="${t('notes.pin')}">${icon('thumbtack')}</button>
              <button class="notes-tool" data-act="delete" aria-label="${t('notes.delete')}">${icon('trash')}</button>
            </div>
            <time class="notes-date"></time>
            <textarea class="notes-text" maxlength="${NOTES_MAX}" aria-label="${t('notes.text')}" placeholder="${t('notes.placeholder')}"></textarea>
            <small class="notes-left"></small>
          </div>
        `;
      }, 'forward');
      const text = view.querySelector('.notes-text');
      const status = view.querySelector('.notes-status');
      const pinButton = view.querySelector('[data-act="pin"]');

      const setStatus = (key) => { status.textContent = key ? t(key) : ''; };
      const drawDate = () => {
        view.querySelector('.notes-date').textContent = (editor.updated ? noteDate(editor.updated) : new Date())
          .toLocaleString(dateLocale(), { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      };
      const drawPin = () => {
        pinButton.classList.toggle('is-on', editor.pinned);
        pinButton.setAttribute('aria-pressed', String(editor.pinned));
        pinButton.setAttribute('aria-label', t(editor.pinned ? 'notes.unpin' : 'notes.pin'));
      };
      // Said only near the limit, where it matters.
      const drawLeft = () => {
        const left = NOTES_MAX - text.value.length;
        view.querySelector('.notes-left').textContent = left <= 400 ? t('notes.left', { n: left }) : '';
      };

      // One save at a time, in order, and far enough apart for the server: a
      // new note must have its id before the next save, or it would be made twice.
      function save() {
        clearTimeout(editor.timer);
        editor.chain = editor.chain.then(async () => {
          const wait = editor.lastSave + NOTES_SAVE_GAP - Date.now();
          if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
          const content = text.value;
          if (content === editor.saved || (!editor.id && !content.trim())) return;
          setStatus('notes.saving');
          editor.lastSave = Date.now();
          const res = await nuiRequest('notes:save', { id: editor.id, content });
          if (!res.ok) return setStatus('notes.notSaved');
          editor.id = res.data.id || editor.id;
          editor.saved = content;
          editor.updated = res.data.updated || editor.updated;
          setStatus('notes.saved');
          drawDate();
        });
        return editor.chain;
      }
      editor.save = save;

      // Back to the list at once; the last save and, for a note emptied out,
      // its removal finish behind it.
      function back() {
        if (editor.closed) return;
        editor.closed = true;
        state.editor = null;
        const done = save().then(() => {
          if (editor.id && !text.value.trim()) return nuiRequest('notes:delete', { id: editor.id }, { quiet: true });
        });
        const listed = state.notes.find(note => note.id === editor.id);
        if (listed) listed.excerpt = text.value.slice(0, 160);
        showList('back');
        done.then(load);
      }

      function confirmDelete() {
        presentSheet(panel, () => {
          panel.innerHTML = `
            <div class="ios-sheet" role="dialog" aria-label="${t('notes.deleteTitle')}">
              <div class="ios-sheet__bar"></div>
              <div class="ios-large-title compact">${t('notes.deleteTitle')}</div>
              <p class="muted">${t('notes.deleteText')}</p>
              <div class="ios-list inset">
                <button class="ios-row danger" data-act="confirm">${t('common.delete')}</button>
                <button class="ios-row" data-act="cancel">${t('common.cancel')}</button>
              </div>
            </div>
          `;
          panel.querySelector('[data-act="cancel"]').onclick = () => dismissSheet(panel);
          panel.querySelector('[data-act="confirm"]').onclick = async () => {
            dismissSheet(panel);
            clearTimeout(editor.timer);
            editor.closed = true;
            state.editor = null;
            await editor.chain;
            if (editor.id) await nuiRequest('notes:delete', { id: editor.id });
            state.notes = state.notes.filter(note => note.id !== editor.id);
            showList('back');
            load();
          };
        });
      }

      text.addEventListener('input', () => {
        setStatus('');
        drawLeft();
        clearTimeout(editor.timer);
        editor.timer = setTimeout(save, NOTES_SAVE_DELAY);
      });
      view.querySelector('[data-act="back"]').onclick = back;
      view.querySelector('[data-act="delete"]').onclick = confirmDelete;
      pinButton.onclick = async () => {
        // A new note is made first; an empty one has nothing to pin.
        if (!editor.id) await save();
        if (!editor.id) return;
        const res = await nuiRequest('notes:pin', { id: editor.id, on: !editor.pinned });
        if (!res.ok) return;
        editor.pinned = !editor.pinned;
        drawPin();
      };

      drawDate();
      if (!id) {
        text.focus();
        return;
      }
      // Read-only until the text is in, so nothing typed meanwhile is lost.
      text.readOnly = true;
      nuiRequest('notes:get', { id }).then(res => {
        if (state.editor !== editor) return;
        if (!res.ok) {
          state.editor = null;
          showList('back');
          return load();
        }
        text.value = editor.saved = res.data.content || '';
        editor.pinned = res.data.pinned === true;
        editor.updated = res.data.updated;
        text.readOnly = false;
        drawPin();
        drawDate();
        drawLeft();
      });
    }

    // Leaving the app mid-note keeps what was typed.
    onAppTeardown(() => {
      if (state.editor && !state.editor.closed) state.editor.save();
    });

    showList();
    load();
  }
});
