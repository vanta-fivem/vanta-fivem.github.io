/* Messages: the new matches in a row along the top (no message yet), then
   the conversations, the latest first. */

function emberMessages(ctx) {
  ctx.pages.messages = async (page) => {
    page.innerHTML = `
      <div class="sk-scroll">
        <div class="sk-loading"><span class="sk-spinner"></span></div>
      </div>
    `;
    // Held before asking: if another tab is drawn meanwhile, this one is gone
    // and its answer must not land in the new tab.
    const scroll = page.querySelector('.sk-scroll');
    const res = await ctx.call('ember:matches');
    if (!scroll.isConnected || !res.ok) return;

    const matches = skList(res.data.matches);
    const fresh = matches.filter(match => !match.last);
    const talks = matches.filter(match => match.last).sort((a, b) => (b.last.ts || 0) - (a.last.ts || 0));
    const likes = (Phone.state.badges && Phone.state.badges.emberLikes) || 0;

    scroll.innerHTML = `
      <h2 class="sk-section">${t('ember.newMatches')}</h2>
      <div class="sk-fresh">
        ${likes ? `
          <button class="sk-fresh__item sk-fresh__likes" data-act="likes" aria-label="${tn('ember.likesWaiting', likes)}">
            <span class="sk-fresh__pic"><span class="sk-fresh__count">${likes > 99 ? '99+' : likes}</span>${skIcon('sk-likes')}</span>
            <span class="sk-fresh__name">${t('ember.tab.likes')}</span>
          </button>` : ''}
        ${fresh.map(match => `
          <button class="sk-fresh__item" data-match="${Number(match.id)}">
            <span class="sk-fresh__pic ${match.seen ? '' : 'is-new'}" style="${skTint(match.profile)}"${skList(match.profile.photos)[0] ? ` data-pic="${Number(skList(match.profile.photos)[0])}" data-size="thumb"` : ''}>${skList(match.profile.photos)[0] ? '' : escapeHtml(skInitial(match.profile.name))}</span>
            <span class="sk-fresh__name">${escapeHtml(match.profile.name)}</span>
          </button>`).join('')}
        ${!likes && !fresh.length ? `<p class="sk-fresh__none">${t('ember.noFresh')}</p>` : ''}
      </div>
      <h2 class="sk-section">${t('ember.tab.messages')}</h2>
      ${talks.length ? `<ul class="sk-talks">${talks.map(talkRow).join('')}</ul>` : `
        <div class="sk-empty sk-empty--flat">
          <div class="sk-empty__icon">${skIcon('sk-chat')}</div>
          <h3>${t('ember.noTalks')}</h3>
          <p>${t('ember.noTalksHint')}</p>
        </div>`}
    `;
    skHydrate(scroll);

    scroll.addEventListener('click', (event) => {
      if (event.target.closest('[data-act="likes"]')) return ctx.setTab('likes');
      const item = event.target.closest('[data-match]');
      if (!item) return;
      const match = matches.find(entry => entry.id === Number(item.dataset.match));
      if (match) ctx.openChat(match.id, match.profile);
    });
  };

  function talkRow(match) {
    const last = match.last;
    const preview = last.photo && !last.text ? t('ember.photo') : last.text;
    return `
      <li>
        <button class="sk-talk ${match.unread ? 'is-unread' : ''}" data-match="${Number(match.id)}">
          ${skAvatar(match.profile, 'sk-avatar--lg')}
          <span class="sk-talk__main">
            <span class="sk-talk__name">${escapeHtml(match.profile.name)}${skVerified(match.profile)}</span>
            <span class="sk-talk__last">${last.mine ? `<i>${t('ember.you')}</i> ` : ''}${escapeHtml(preview)}</span>
          </span>
          <span class="sk-talk__side">
            <small>${escapeHtml(threadStamp(skDate(last.ts)))}</small>
            ${match.unread ? `<span class="sk-dot" aria-label="${tn('ember.unread', match.unread)}"></span>` : ''}
            ${!match.unread && !last.mine ? `<span class="sk-turn">${t('ember.yourTurn')}</span>` : ''}
          </span>
        </button>
      </li>`;
  }
}
