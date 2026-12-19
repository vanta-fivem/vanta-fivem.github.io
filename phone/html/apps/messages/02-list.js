function messagesList(ctx) {
  const { holder, clean, displayName, otherNumber, previewOf, isUnread, ownSimId } = ctx;
  Object.assign(ctx, { renderList });
    function groupedThreads() {
      const map = new Map();
      ctx.messages.forEach(message => {
        const number = otherNumber(message);
        if (!number) return;
        const current = map.get(number);
        if (!current || Number(message.id || 0) > Number(current.id || 0)) {
          map.set(number, message);
        }
      });
      return [...map.entries()].sort((a, b) => Number(b[1].id || 0) - Number(a[1].id || 0));
    }

    // Texts and groups in one list, the latest first (by time: their ids come
    // from two tables).
    const whenOf = (stamp) => { const d = parseMessageDate(stamp); return d ? d.getTime() : 0; };

    function groupRow(group) {
      const row = document.createElement('button');
      const unread = Number(group.unread) > 0;
      const who = Number(group.last_from) === ownSimId() ? t('messages.you') : displayName(group.last_number || '');
      const last = group.last_id ? `${who} : ${previewOf({ type: group.last_type, content: group.last_content })}` : t('messages.groupFirst');
      row.className = `ios-row thread-row${unread ? ' is-unread' : ''}`;
      row.innerHTML = `
        <span class="thread-dot" aria-hidden="true"></span>
        <span class="contact-avatar group-avatar"><svg class="i" viewBox="0 0 24 24"><use href="#icon-person"></use></svg></span>
        <span class="ios-row-main">
          <strong>${escapeHtml(ctx.groupTitle(group))}</strong>
          <small class="row-preview">${unread ? `<span class="sr-only">${t('messages.unread')}</span>` : ''}${escapeHtml(last)}</small>
        </span>
        <span class="thread-side"><span class="row-stamp">${group.last_time ? escapeHtml(threadStamp(group.last_time)) : ''}</span><svg class="i thread-chevron" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-chevron-right"></use></svg></span>
      `;
      row.onclick = () => ctx.renderGroup(group.id, 'forward');
      return row;
    }

    function renderList(direction) {
      activeSmsNumber = '';
      activeGroupId = 0;
      renderView(holder, (view) => {
      view.innerHTML = `
        <div class="ios-large-title">
          <span>${t('app.messages')}</span>
          <button id="newSms" class="msg-compose-btn" aria-label="${t('messages.new')}" title="${t('messages.new')}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-compose"></use></svg></button>
        </div>
        <label class="msg-search">
          <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-search"></use></svg>
          <input id="messageSearch" class="ios-search" type="search" placeholder="${t('common.search')}" aria-label="${t('common.search')}">
        </label>
        <div id="threadList" class="ios-list msg-threads"></div>
      `;

      const list = view.querySelector('#threadList');
      const search = view.querySelector('#messageSearch');

      function redraw() {
        const query = search.value.toLowerCase().trim();
        const threads = groupedThreads().filter(([number, message]) => {
          const name = displayName(number);
          return !query || `${name} ${number} ${message.content}`.toLowerCase().includes(query);
        });
        const groups = ctx.groups.filter(group => !query
          || `${ctx.groupTitle(group)} ${(group.members || []).map(displayName).join(' ')} ${group.last_content || ''}`.toLowerCase().includes(query));
        const items = [
          ...threads.map(([number, message]) => ({ at: whenOf(message.timestamp), number, message })),
          ...groups.map(group => ({ at: whenOf(group.last_time || group.created_at), group }))
        ].sort((a, b) => b.at - a.at);

        list.innerHTML = '';
        if (!items.length) {
          list.innerHTML = `
            <div class="ios-empty tall">
              <svg class="i empty-glyph" viewBox="0 0 24 24"><use href="#icon-messages"></use></svg>
              <strong>${query ? t('common.noResults') : t('messages.none')}</strong>
              <span>${query ? t('common.noResultsHint') : t('messages.noneHint')}</span>
            </div>
          `;
          return;
        }

        // Each row's place, for the cascade it comes in with (64-messages.css).
        const placed = (row, index) => { row.style.setProperty('--i', Math.min(index, 10)); return row; };
        items.forEach(({ number, message: lastMessage, group }, index) => {
          if (group) return list.appendChild(placed(groupRow(group), index));
          const unread = ctx.messages.some(message => isUnread(message) && clean(otherNumber(message)) === clean(number));
          const row = document.createElement('button');
          row.className = `ios-row thread-row${unread ? ' is-unread' : ''}`;
          row.innerHTML = `
            <span class="thread-dot" aria-hidden="true"></span>
            <span class="contact-avatar">${escapeHtml(displayName(number).slice(0, 1).toUpperCase())}</span>
            <span class="ios-row-main">
              <strong>${escapeHtml(displayName(number))}</strong>
              <small class="row-preview">${unread ? `<span class="sr-only">${t('messages.unread')}</span>` : ''}${escapeHtml(previewOf(lastMessage))}</small>
            </span>
            <span class="thread-side"><span class="row-stamp">${escapeHtml(threadStamp(lastMessage.timestamp))}</span><svg class="i thread-chevron" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-chevron-right"></use></svg></span>
          `;
          row.onclick = () => ctx.renderThread(number, 'forward');
          list.appendChild(placed(row, index));
        });
      }

      view.querySelector('#newSms').onclick = () => ctx.renderThread('', 'forward');
      search.oninput = redraw;
      // The rows come in one after the other when the list is opened, not
      // on every letter typed in the search.
      // Nor when a text arriving redraws it.
      if (direction || !ctx.listEntered) {
        ctx.listEntered = true;
        list.classList.add('is-entering');
        setTimeout(() => list.classList.remove('is-entering'), 700);
      }
      redraw();
      }, direction);
    }

}
