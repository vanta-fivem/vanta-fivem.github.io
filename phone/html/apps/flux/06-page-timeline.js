function fluxPageTimeline(ctx) {
  const { fab, state, call, makePage, subHeader, drawItems } = ctx;
  Object.assign(ctx, { pageHome, pageThread, pageProfile });
  /* Home: "Pour toi" and "Abonnements". */
  function pageHome() {
    const page = makePage('bx-page--home', `
      <header class="bx-head bx-head--home">
        <button class="bx-head__me" data-act="drawer" aria-label="${t('flux.openMenu')}">${bxAvatar(bxMe(), 'sm')}</button>
        <svg class="bx-logo" viewBox="0 0 24 24" role="img" aria-label="Flux"><use href="#icon-flux"></use></svg>
        <div class="bx-head__right"></div>
      </header>
      <div class="bx-tabs" role="tablist">
        <button role="tab" data-act="home-tab" data-tab="foryou">${t('flux.forYou')}</button>
        <button role="tab" data-act="home-tab" data-tab="following">${t('flux.followingTab')}</button>
      </div>
      <div class="bx-scroll"><div class="bx-feed">${bxLoading()}</div></div>
      <button class="bx-fresh" data-act="fresh" hidden></button>
    `, { fab: 'post', tab: 'home' });

    const feed = page.el.querySelector('.bx-feed');

    function markTabs() {
      page.el.querySelectorAll('.bx-tabs [data-tab]').forEach(button => {
        const on = button.dataset.tab === state.homeTab;
        button.classList.toggle('is-active', on);
        button.setAttribute('aria-selected', String(on));
      });
    }

    page.load = async () => {
      markTabs();
      state.fresh = [];
      drawFresh();
      const wanted = state.homeTab;
      const res = await call('flux:feed', { tab: wanted });
      if (!res.ok || wanted !== state.homeTab || !page.el.isConnected) return;
      bxAbsorb(res.data);
      drawItems(feed, res.data.items, wanted === 'following'
        ? bxEmpty(t('flux.welcomeFeed'), t('flux.welcomeFeedHint'), `<button class="bx-btn bx-btn--primary" data-act="tab" data-tab="search">${t('flux.findAccounts')}</button>`)
        : bxEmpty(t('flux.nothingYet'), t('flux.beFirst')));
    };

    page.showFresh = drawFresh;
    function drawFresh() {
      const pill = page.el.querySelector('.bx-fresh');
      if (!state.fresh.length) {
        pill.hidden = true;
        return;
      }
      const authors = state.fresh.slice(0, 3).map(fresh => bxAvatar({ id: fresh.author, av: fresh.av, name: (bxAccount(fresh.author) || {}).name || '?' }, 'xs')).join('');
      pill.innerHTML = `${bxIcon('bx-back', 'bx-fresh__arrow')}<span class="bx-fresh__faces">${authors}</span><span>${state.fresh.length > 1 ? t('flux.freshMany') : t('flux.freshOne')}</span>`;
      pill.hidden = false;
      bxHydrate(pill);
    }

    return page;
  }

  /* A post and its conversation. */
  function pageThread(id) {
    const page = makePage('bx-page--thread', `${subHeader('Post')}<div class="bx-scroll"><div class="bx-thread">${bxLoading()}</div></div>`, { thread: id });
    const body = page.el.querySelector('.bx-thread');

    page.load = async () => {
      const res = await call('flux:thread', { id });
      if (!res.ok) {
        body.innerHTML = bxEmpty(t('flux.postGoneTitle'), '');
        return;
      }
      bxAbsorb(res.data);
      const ancestors = bxList(res.data.ancestors);
      const replies = bxList(res.data.replies);
      const focus = Flux.posts[id];
      const me = bxMe();
      body.innerHTML = `
        ${ancestors.map((ancestor, index) => bxPostHtml(Flux.posts[ancestor], { up: index > 0, down: true })).join('')}
        ${bxFocusHtml(focus, ancestors.length > 0)}
        ${focus && !focus.deleted ? `<button class="bx-replybar" data-act="reply" data-post="${id}">${bxAvatar(me, 'sm')}<span>${t('flux.replyPrompt')}</span></button>` : ''}
        ${replies.map(reply => bxPostHtml(Flux.posts[reply], { inThread: true })).join('')}
      `;
      bxHydrate(body);
    };
    page.onReturn = page.load;
    return page;
  }

  /* A profile. target: { id } or { handle }. */
  function pageProfile(target) {
    const page = makePage('bx-page--profile', `
      <div class="bx-scroll">
        <div class="bx-profile">${bxLoading()}</div>
      </div>
      <button class="bx-float-back" data-act="back" aria-label="${t('flux.back')}">${bxIcon('bx-back')}</button>
    `, { profileTab: 'posts' });
    const box = page.el.querySelector('.bx-profile');

    page.load = async () => {
      const res = await call('flux:profile', target);
      if (!res.ok) {
        box.innerHTML = `<div class="bx-banner"></div>${bxEmpty(t('flux.noAccount'), t('flux.noAccountHint'))}`;
        return;
      }
      bxAbsorb(res.data);
      const account = res.data.account;
      page.account = account;
      target = { id: account.id };
      drawProfile(account, res.data.pinned);
    };

    function drawProfile(account, pinned) {
      const banner = bxSafeImage(account.banner);
      const joined = account.joined ? bxDate(account.joined).toLocaleDateString(dateLocale(), { month: 'long', year: 'numeric' }) : '';
      let buttons = '';
      if (account.me) {
        buttons = `<button class="bx-btn bx-btn--outline bx-btn--sm" data-act="edit-profile">${t('flux.editProfile')}</button>`;
      } else if (!account.blocks_me && !account.suspended) {
        buttons = `
          <button class="bx-round" data-act="profile-menu" aria-label="${t('flux.moreOptions')}">${bxIcon('bx-more')}</button>
          ${account.blocked ? '' : `<button class="bx-round" data-act="dm" data-id="${account.id}" aria-label="${t('flux.sendMessage')}">${bxIcon('bx-mail')}</button>`}
          ${account.blocked
            ? `<button class="bx-btn bx-btn--danger bx-btn--sm" data-act="unblock" data-id="${account.id}">${t('flux.blockedBadge')}</button>`
            : bxFollowButton(account)}`;
      }

      const tabs = [['posts', t('flux.tab.posts')], ['replies', t('flux.tab.replies')], ['media', t('flux.tab.media')]];
      if (account.me) tabs.push(['likes', t('flux.tab.likes')]);

      let feed = '<div class="bx-feed"></div>';
      if (account.suspended) feed = bxEmpty(t('flux.suspended'), t('flux.suspendedHint'));
      else if (account.blocks_me) feed = bxEmpty(t('flux.blocksYou', { handle: account.handle }), t('flux.blocksYouHint'));
      else if (account.blocked) feed = bxEmpty(t('flux.youBlocked', { handle: account.handle }), t('flux.youBlockedHint'));

      box.innerHTML = `
        <div class="bx-banner"${banner ? ` style="background-image:url('${banner}')"` : ''}></div>
        <div class="bx-profile__card">
          <div class="bx-profile__top">
            ${bxAvatar(account, 'xl')}
            <div class="bx-profile__buttons">${buttons}</div>
          </div>
          <h2 class="bx-profile__name">${bxName(account)}</h2>
          <div class="bx-profile__handle"><span class="bx-handle">@${escapeHtml(account.handle)}</span>${account.follows_me ? `<span class="bx-chip">${t('flux.followsYou')}</span>` : ''}</div>
          ${account.bio ? `<p class="bx-profile__bio">${bxText(account.bio)}</p>` : ''}
          ${joined ? `<div class="bx-profile__meta">${bxIcon('bx-calendar')}<span>${escapeHtml(t('flux.joined', { date: joined }))}</span></div>` : ''}
          <div class="bx-profile__counts">
            <button data-act="follows" data-kind="following" data-id="${account.id}"><strong>${bxCount(account.following)}</strong> ${t('flux.followingCount')}</button>
            <button data-act="follows" data-kind="followers" data-id="${account.id}"><strong>${bxCount(account.followers)}</strong> ${tn('flux.followers', account.followers)}</button>
          </div>
        </div>
        ${account.blocked || account.blocks_me || account.suspended ? '' : `
          <div class="bx-tabs is-scroll" role="tablist">
            ${tabs.map(([key, label]) => `<button role="tab" data-act="profile-tab" data-tab="${key}" class="${key === page.profileTab ? 'is-active' : ''}" aria-selected="${key === page.profileTab}">${label}</button>`).join('')}
          </div>`}
        ${pinned && page.profileTab === 'posts' ? `<div class="bx-pinned">${bxPostHtml(Flux.posts[pinned], { pinned: true })}</div>` : ''}
        ${feed}
      `;
      page.pinned = pinned;
      bxHydrate(box);
      if (!account.blocked && !account.blocks_me && !account.suspended) loadTab();
    }

    async function loadTab() {
      const list = box.querySelector('.bx-feed');
      if (!list || !page.account) return;
      const tab = page.profileTab;
      list.innerHTML = bxLoading();
      const res = await call('flux:profilePosts', { id: page.account.id, tab });
      if (!res.ok || tab !== page.profileTab || !list.isConnected) return;
      bxAbsorb(res.data);
      const empties = {
        posts: [t('flux.noPosts'), page.account.me ? t('flux.noPostsMine') : t('flux.noPostsOther', { handle: page.account.handle })],
        replies: [t('flux.noReplies'), t('flux.noRepliesHint')],
        media: [t('flux.noMedia'), t('flux.noMediaHint')],
        likes: [t('flux.noLikes'), t('flux.noLikesHint')]
      };
      drawItems(list, res.data.items, bxEmpty(...empties[tab]));
    }

    page.switchTab = (tab) => {
      page.profileTab = tab;
      box.querySelectorAll('.bx-tabs [data-tab]').forEach(button => {
        const on = button.dataset.tab === tab;
        button.classList.toggle('is-active', on);
        button.setAttribute('aria-selected', String(on));
      });
      const pinnedBox = box.querySelector('.bx-pinned');
      if (pinnedBox) pinnedBox.hidden = tab !== 'posts';
      loadTab();
    };
    page.redraw = () => page.account && drawProfile(page.account, page.pinned);
    return page;
  }

}
