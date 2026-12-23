// Settings > Language, and the way back into the first start's assistant
// (main/24-setup.js). Added to Settings from here, which is full.

SHEET_KINDS.language = ['globe', '#6246c9', '#312076', '#b09bff'];

// Settings drawn again on the spot, where it was scrolled to: another
// language, or back from the assistant.
async function redrawSettings() {
  const at = appContent.scrollTop;
  appTitle.textContent = labels.settings;
  await Phone.apps.settings.render(appContent, Phone);
  syncBackLabel();
  appContent.scrollTop = at;
}

(() => {
  const baseRender = Phone.apps.settings.render;

  Phone.apps.settings.render = async function render(root, phone) {
    await baseRender.call(this, root, phone);
    const before = root.querySelector('#lockRow') || root.querySelector('#airplane');
    const list = before && before.closest('.ios-list');
    if (!list) return;
    list.insertAdjacentHTML('beforebegin', `
      <div class="ios-list inset">
        ${I18n.languages.length > 1 ? `
          <button type="button" id="languageRow" class="ios-row settings-row">
            <span class="settings-glyph settings-glyph--violet">${sheetIcon('globe')}</span>
            <span class="ios-row-main"><strong>${t('settings.language')}</strong></span>
            <span class="settings-value">${escapeHtml(languageName())}</span>
          </button>` : ''}
        <button type="button" id="setupRow" class="ios-row settings-row">
          <span class="settings-glyph settings-glyph--orange">${sheetIcon('palette')}</span>
          <span class="ios-row-main"><strong>${t('settings.setupAgain')}</strong><small>${t('settings.setupAgainHint')}</small></span>
        </button>
      </div>`);
    root.querySelector('#setupRow').onclick = () => showSetup(true);
    const row = root.querySelector('#languageRow');
    if (row) row.onclick = () => openLanguageSheet(root.querySelector('#settingsPanel'));
  };

  function openLanguageSheet(panel) {
    presentSheet(panel, () => {
      panel.innerHTML = sheetHtml('language', {
        title: t('settings.language'),
        sub: t('settings.languageHint'),
        body: `<div class="setup-list">${I18n.languages.map(l => setupRow(l.id, l.id === I18n.lang, l.label)).join('')}</div>`
      });
      panel.querySelector('.setup-list').onclick = async (event) => {
        const pick = event.target.closest('[data-pick]');
        if (!pick) return;
        if (pick.dataset.pick === I18n.lang) return dismissSheet(panel);
        if (await useLanguage(pick.dataset.pick)) redrawSettings();
      };
    });
  }
})();
