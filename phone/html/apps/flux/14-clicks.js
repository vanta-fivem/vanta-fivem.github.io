function fluxClicks(ctx) {
  const { bx, fab, state, top, call, push, back, setTab, pageThread, pageProfile, pageFollows, pageNewMessage, pageConversation, pageBookmarks, pageSettings, pageBlocks, pagePassword, pageEditProfile, pageAuth, closeLayer, openDrawer, menu, confirmBox, openCompose, openViewer, openShare, openAccounts, toggle, followAccount, setBlock, postMenu } = ctx;
  Object.assign(ctx, { onLive });
  /* --- Clicks --------------------------------------------------------------- */

  const ACTS = {
    back,
    tab: (el) => setTab(el.dataset.tab),
    drawer: openDrawer,
    'close-layer': (el) => closeLayer(el.dataset.layerName),
    retry: ctx.loadMe,
    fab: () => {
      const page = top();
      if (page && page.fab === 'dm') push(pageNewMessage());
      else openCompose();
    },
    'new-dm': () => push(pageNewMessage()),
    'home-tab': (el) => {
      if (state.homeTab === el.dataset.tab) return;
      state.homeTab = el.dataset.tab;
      const page = top();
      page.el.querySelector('.bx-feed').innerHTML = bxLoading();
      page.load();
    },
    fresh: () => {
      const page = top();
      page.scroller.scrollTop = 0;
      page.load();
    },
    'open-post': (el, id) => {
      const page = top();
      if (!id || (page && page.thread === id)) return;
      push(pageThread(id));
    },
    profile: (el) => push(pageProfile({ id: Number(el.dataset.id) })),
    mention: (el) => push(pageProfile({ handle: el.dataset.handle })),
    tag: (el) => push(ctx.pageSearch(`#${el.dataset.tag}`)),
    follows: (el) => push(pageFollows(Number(el.dataset.id), el.dataset.kind)),
    'follows-tab': (el) => {
      const page = top();
      page.kind = el.dataset.tab;
      page.load();
    },
    'profile-tab': (el) => top().switchTab(el.dataset.tab),
    'notif-tab': (el) => {
      const page = top();
      page.notifTab = el.dataset.tab;
      page.load();
    },
    reply: (el, id) => openCompose({ replyTo: id }),
    repost: (el, id) => {
      const post = Flux.posts[id];
      if (!post) return;
      menu([
        { icon: 'bx-repost', label: post.reposted ? t('flux.undoRepost') : t('flux.repost'), run: () => toggle(id, 'reposted', 'reposts', 'flux:repost', !post.reposted) },
        { icon: 'pencil', label: t('flux.quote'), run: () => openCompose({ quoteOf: id }) }
      ]);
    },
    like: (el, id) => {
      const post = Flux.posts[id];
      if (post) toggle(id, 'liked', 'likes', 'flux:like', !post.liked);
    },
    bookmark: async (el, id) => {
      const post = Flux.posts[id];
      if (!post) return;
      const on = !post.bookmarked;
      if (await toggle(id, 'bookmarked', null, 'flux:bookmark', on)) {
        ctx.toast(on ? t('flux.bookmarked') : t('flux.unbookmarked'), on ? { label: t('flux.view'), run: () => push(pageBookmarks()) } : null);
      }
    },
    share: (el, id) => Flux.posts[id] && openShare(Flux.posts[id]),
    'post-menu': (el, id) => Flux.posts[id] && postMenu(Flux.posts[id]),
    photo: (el) => {
      const post = Flux.posts[Number(el.dataset.post)];
      if (post) openViewer(bxList(post.media), Number(el.dataset.index) || 0);
    },
    'dm-photo': (el) => {
      const img = el.querySelector('img');
      if (img) openViewer([Number(img.dataset.media)], 0);
    },
    follow: async (el) => {
      const id = Number(el.dataset.id);
      const account = bxAccount(id) || { id, handle: '' };
      const on = el.dataset.on !== '1';
      if (!on) {
        const yes = await confirmBox({ title: t('flux.unfollowTitle', { handle: account.handle }), text: t('flux.unfollowText'), confirm: t('flux.unfollowConfirm'), danger: false });
        if (!yes) return;
      }
      if (!(await followAccount(id, on))) return;
      const page = top();
      if (page && page.account && page.account.id === id) {
        page.account.followed = on;
        page.account.followers += on ? 1 : -1;
        page.redraw();
      } else {
        bx.querySelectorAll(`[data-act="follow"][data-id="${id}"]`).forEach(button => {
          button.outerHTML = bxFollowButton({ id, followed: on });
        });
      }
    },
    unblock: async (el) => {
      const id = Number(el.dataset.id);
      const account = bxAccount(id) || { id, handle: '' };
      const kind = Flux.muted.has(id) && !Flux.blocked.has(id) ? 'mute' : 'block';
      await setBlock(account, kind, false);
    },
    'profile-menu': () => {
      const page = top();
      const account = page && page.account;
      if (!account) return;
      menu([
        account.muted
          ? { icon: 'bx-mute', label: t('flux.unmuteUser', { handle: account.handle }), run: () => setBlock(account, 'mute', false) }
          : { icon: 'bx-mute', label: t('flux.muteUser', { handle: account.handle }), run: () => setBlock(account, 'mute', true) },
        account.blocked
          ? { icon: 'bx-block', label: t('flux.unblockUser', { handle: account.handle }), run: () => setBlock(account, 'block', false) }
          : { icon: 'bx-block', label: t('flux.blockUser', { handle: account.handle }), danger: true, run: async () => {
            const yes = await confirmBox({ title: t('flux.blockTitle', { handle: account.handle }), text: t('flux.blockText'), confirm: t('flux.block') });
            if (yes) setBlock(account, 'block', true);
          } }
      ]);
    },
    dm: (el) => push(pageConversation(Number(el.dataset.id))),
    'edit-profile': () => push(pageEditProfile()),
    password: () => push(pagePassword()),
    blocks: () => push(pageBlocks()),
    accounts: () => {
      closeLayer('drawer');
      openAccounts();
    },
    switch: async (el) => {
      closeLayer('drawer');
      closeLayer('sheet');
      const id = Number(el.dataset.id);
      if (id === Flux.me.active) return;
      const res = await call('flux:switch', { id });
      if (!res.ok) return;
      ctx.applyMe(res.data);
      const me = bxMe();
      if (me) ctx.toast(t('flux.usingAccount', { handle: me.handle }));
    },
    logout: async () => {
      const me = bxMe();
      if (!me) return;
      const yes = await confirmBox({ title: t('flux.logoutTitle'), text: t('flux.logoutText', { handle: me.handle }), confirm: t('flux.logout') });
      if (!yes) return;
      const res = await call('flux:logout', { id: me.id });
      if (res.ok) ctx.applyMe(res.data);
    },
    auth: (el) => {
      closeLayer('sheet');
      const page = pageAuth(el.dataset.mode, el.dataset.adding === '1' || (top() && top().adding));
      // Switching between signing up and signing in replaces the form.
      if (el.dataset.replace === '1') {
        const current = ctx.stack.pop();
        current.el.remove();
      }
      push(page);
    },
    'drawer-go': (el) => {
      closeLayer('drawer');
      const me = bxMe();
      const go = el.dataset.go;
      if (go === 'messages') return setTab('messages');
      if (go === 'accounts') return openAccounts();
      if (go === 'profile') return push(pageProfile({ id: me.id }));
      if (go === 'bookmarks') return push(pageBookmarks());
      if (go === 'settings') return push(pageSettings());
      if (go === 'following' || go === 'followers') return push(pageFollows(me.id, go));
    }
  };

  function onClick(event) {
    const el = event.target.closest('[data-act]');
    if (!el || !bx.contains(el)) return;
    const fn = ACTS[el.dataset.act];
    if (!fn) return;
    // A link inside a post is not a tap on the post.
    const holder = el.closest('[data-post-id]');
    const id = Number(el.dataset.post || (holder && holder.dataset.postId)) || 0;
    event.preventDefault();
    fn(el, id, event);
  }
  bx.addEventListener('click', onClick);

  /* --- Live ----------------------------------------------------------------- */

  function onLive(data) {
    const page = top();
    if (!page || !Flux.me || !Flux.me.active) return;
    if (data.type === 'post') {
      const author = Number(data.author);
      const mine = bxList(Flux.me.accounts).some(account => account.id === author);
      if (mine || Flux.blocked.has(author) || Flux.muted.has(author)) return;
      if (state.tab === 'home' && page.showFresh && !state.fresh.some(fresh => fresh.author === author)) {
        state.fresh.push({ author, av: Number(data.av) || 0 });
        page.showFresh();
      } else if (state.tab === 'home' && page.showFresh) {
        page.showFresh();
      }
      return;
    }
    if (data.type === 'notify' && page.notifTab) page.load();
    if (data.type === 'dm') {
      if (page.dmWith && Number(data.from) === page.dmWith) page.load();
      else if (page.fab === 'dm') page.load();
    }
  }

  ctx.loadMe();
}
