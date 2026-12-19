registerPhoneApp('services', {
  icon: 'briefcase',
  async render(root) {
    root.innerHTML = `
      <div class="ios-app services-app">
        <div class="ios-large-title"><span>${t('app.services')}</span></div>
        <div id="servicesBody"></div>
      </div>
    `;

    const body = root.querySelector('#servicesBody');
    const res = await nuiRequest('services:list');
    const services = res.ok ? (res.data || []) : [];

    renderView(body, (view) => {
      if (!services.length) {
        view.innerHTML = `
          <div class="ios-empty tall">
            <svg class="i empty-glyph" viewBox="0 0 24 24"><use href="#icon-briefcase"></use></svg>
            <strong>${t('services.none')}</strong>
            <span>${t('services.noneHint')}</span>
          </div>
        `;
        return;
      }

      view.innerHTML = '<div class="asset-list"></div>';
      const list = view.querySelector('.asset-list');

      services.forEach(service => {
        const coords = parseJson(service.coords, null);
        const open = String(service.status || '').toLowerCase() === 'open';
        const name = service.name || 'Service';

        const row = document.createElement('div');
        row.className = 'asset service';
        row.innerHTML = `
          <span class="asset__icon logo" ${service.logo ? `style="background-image:url('${escapeHtml(service.logo)}')"` : ''}>
            ${service.logo ? '' : escapeHtml(String(name).charAt(0).toUpperCase())}
          </span>
          <span class="asset__main">
            <strong>${escapeHtml(name)}</strong>
            <small>${escapeHtml(service.description || service.number || '')}</small>
          </span>
          <span class="asset__side">
            <span class="status-pill ${open ? 'ok' : 'off'}">${service.line ? t(open ? 'lines.available' : 'lines.unavailable') : t(open ? 'services.open' : 'services.closed')}</span>
            <span class="asset__buttons">
              <button class="icon-btn call" data-action="call" title="${t('services.call')}" aria-label="${t('services.call')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-phone"></use></svg></button>
              ${service.line ? `<button class="icon-btn" data-action="text" title="${t('services.message')}" aria-label="${t('services.message')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-messages"></use></svg></button>` : ''}
              ${coords ? '<button class="icon-btn" data-action="waypoint" title="GPS"><svg class="i" viewBox="0 0 24 24"><use href="#icon-pin"></use></svg></button>' : ''}
            </span>
          </span>
        `;

        row.querySelector('[data-action="call"]').onclick = () => callFromApp(service.number);
        // A job line can be texted too (server/calls/07-lines.lua).
        const textButton = row.querySelector('[data-action="text"]');
        if (textButton) textButton.onclick = () => openMessagesTo(service.number);

        const waypointButton = row.querySelector('[data-action="waypoint"]');
        if (waypointButton) {
          waypointButton.onclick = () => {
            nuiPost('setWaypoint', { coords });
            push(t('app.services'), t('common.locationOf', { name }));
          };
        }

        list.appendChild(row);
      });
    });
  }
});
