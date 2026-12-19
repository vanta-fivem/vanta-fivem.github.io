registerPhoneApp('appstore', {
  icon: 'appstore',
  async render(root, Phone) {
    root.innerHTML = `
      <div class="ios-app store-app">
        <div class="ios-large-title"><span>${t('app.appstore')}</span></div>
        <div id="storeBody"></div>
      </div>
    `;

    const body = root.querySelector('#storeBody');

    async function redraw() {
      const res = await nuiRequest('apps:list');

      if (!res.ok) {
        renderView(body, (view) => {
          view.innerHTML = `
            <div class="ios-empty tall">
              <svg class="i empty-glyph" viewBox="0 0 24 24"><use href="#icon-appstore"></use></svg>
              <strong>${t('store.unavailable')}</strong>
              <span>${escapeHtml(res.error || t('store.needSim'))}</span>
            </div>
          `;
        });
        return;
      }

      applyPhoneState(res.data || {});
      setTheme();
      renderHome();

      const installed = Phone.state.installed || [];
      // Config.DefaultApps, as the server sends it: Mail is one of them.
      const baseApps = Phone.state.baseApps || ['phone', 'contacts', 'messages', 'mail', 'settings'];
      const apps = Phone.state.appStore || [];

      renderView(body, (view) => {
        if (!apps.length) {
          view.innerHTML = `
            <div class="ios-empty tall">
              <svg class="i empty-glyph" viewBox="0 0 24 24"><use href="#icon-appstore"></use></svg>
              <strong>${t('store.noApps')}</strong>
              <span>${t('store.empty')}</span>
            </div>
          `;
          return;
        }

        view.innerHTML = '<div class="store-list"></div>';
        const list = view.querySelector('.store-list');

        apps.forEach(app => {
          const appId = app.appID;
          const isInstalled = installed.includes(appId);
          const isBase = baseApps.includes(appId);
          // Reuse the exact glyph + tile colour the home screen draws, so a
          // store row and the installed icon are visibly the same thing.
          const glyph = glyphs[appId];
          const iconClass = Phone.apps[appId] && Phone.apps[appId].icon;
          // The phone's own apps are named in its language; an app added to
          // Config.AppStore by hand keeps the name and line given there.
          const known = appId in labels && !app.external;
          const name = known ? labels[appId] : app.name;
          const description = known ? t(`store.desc.${appId}`) : app.description;

          const row = document.createElement('div');
          row.className = 'store-row';
          // An app another resource added draws its own icon (main/18-external-apps.js).
          const iconMarkup = app.external
            ? externalGlyph({ icon: app.icon, color: app.color, label: name }, 'store-icon')
            : appArtTile(appId, 'store-icon') || `<span class="store-icon glyph-${escapeHtml(iconClass || 'appstore')}">
              ${glyph ? `<svg class="i" viewBox="0 0 24 24"><use href="#icon-${escapeHtml(glyph)}"></use></svg>` : escapeHtml(String(name || '?').charAt(0).toUpperCase())}
            </span>`;
          row.innerHTML = `
            ${iconMarkup}
            <span class="store-row__main">
              <strong>${escapeHtml(name)}</strong>
              <small>${escapeHtml(description)}</small>
            </span>
            <button class="store-get ${isInstalled ? 'installed' : ''}" ${isBase ? 'disabled' : ''}>${t(isBase ? 'store.system' : (isInstalled ? 'store.remove' : 'store.get'))}</button>
          `;

          row.querySelector('button').onclick = async () => {
            if (isBase) return;
            const action = isInstalled ? 'apps:uninstall' : 'apps:install';
            const result = await nuiRequest(action, { app_id: appId });
            if (result.ok) {
              push(t('app.appstore'), t(isInstalled ? 'store.removed' : 'store.installed', { name }));
              await redraw();
            }
          };

          list.appendChild(row);
        });
      });
    }

    await redraw();
  }
});
