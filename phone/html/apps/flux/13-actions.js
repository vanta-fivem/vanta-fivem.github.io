function fluxActions(ctx) {
  const { top, call, back, menu, confirmBox, openCompose } = ctx;
  Object.assign(ctx, { toggle, followAccount, setBlock, postMenu });
  /* --- Acting on posts --------------------------------------------------- */

  // Redraws a post's buttons and numbers wherever it is drawn, pages behind
  // the current one included.
  function refreshPost(id) {
    const post = Flux.posts[id];
    if (!post) return;
    ctx.stack.forEach(page => {
      page.el.querySelectorAll(`[data-actions="${id}"]`).forEach(bar => {
        bar.outerHTML = bxActionsHtml(post, bar.classList.contains('is-big'));
      });
      page.el.querySelectorAll(`[data-stats="${id}"]`).forEach(stats => { stats.innerHTML = bxStatsHtml(post); });
    });
  }

  // Like, repost, bookmark: shown at once, put back if the server says no.
  async function toggle(id, field, countField, action, on) {
    const post = Flux.posts[id];
    if (!post) return;
    const before = { on: post[field], count: countField ? post[countField] : 0 };
    post[field] = on;
    if (countField) post[countField] = Math.max(0, post[countField] + (on ? 1 : -1));
    refreshPost(id);
    const res = await call(action, { id, on });
    if (!res.ok) {
      post[field] = before.on;
      if (countField) post[countField] = before.count;
    } else if (countField && res.data) {
      post[countField] = Number(res.data.count) || 0;
    }
    refreshPost(id);
    return res.ok;
  }

  function followAccount(id, on) {
    return call('flux:follow', { id, on }).then(res => {
      if (res.ok && Flux.accounts[id]) Flux.accounts[id].followed = on;
      return res.ok;
    });
  }

  async function setBlock(account, kind, on) {
    const res = await call('flux:block', { id: account.id, kind, on });
    if (!res.ok) return;
    const set = kind === 'mute' ? Flux.muted : Flux.blocked;
    if (on) set.add(account.id); else set.delete(account.id);
    if (on && kind === 'block' && Flux.accounts[account.id]) Flux.accounts[account.id].followed = false;
    ctx.toast(on
      ? t(kind === 'mute' ? 'flux.muted' : 'flux.blocked', { handle: account.handle })
      : t(kind === 'mute' ? 'flux.unmuted' : 'flux.unblocked', { handle: account.handle }));
    const page = top();
    if (page && page.load) page.load();
  }

  function postMenu(post) {
    const author = bxAccount(post.account_id) || { id: post.account_id, handle: '' };
    const items = [];
    if (post.mine) {
      if (!post.reply_to) {
        const listed = bxList(Flux.me.accounts).find(account => account.id === post.account_id) || {};
        const pinned = listed.pinned === post.id;
        items.push({
          icon: 'bx-pin',
          label: pinned ? t('flux.unpin') : t('flux.pin'),
          run: async () => {
            const res = await call('flux:pin', { id: post.id, on: !pinned });
            if (!res.ok) return;
            listed.pinned = res.data.on ? post.id : null;
            ctx.toast(res.data.on ? t('flux.pinnedToast') : t('flux.unpinnedToast'));
            const page = top();
            if (page && page.account) page.load();
          }
        });
      }
      if (post.editable) items.push({ icon: 'pencil', label: t('flux.edit'), run: () => openCompose({ edit: post.id }) });
      items.push({
        icon: 'trash',
        label: t('flux.delete'),
        danger: true,
        run: async () => {
          const yes = await confirmBox({ title: t('flux.deleteTitle'), text: t('flux.deleteText'), confirm: t('flux.delete') });
          if (!yes) return;
          const res = await call('flux:delete', { id: post.id });
          if (!res.ok) return;
          post.deleted = true;
          ctx.toast(t('flux.deleted'));
          const page = top();
          if (page && page.thread === post.id) back();
          else if (page && page.load) page.load();
        }
      });
    } else {
      items.push(author.followed
        ? { icon: 'bx-user', label: t('flux.unfollowUser', { handle: author.handle }), run: async () => { if (await followAccount(author.id, false)) ctx.toast(t('flux.unfollowed', { handle: author.handle })); } }
        : { icon: 'bx-user', label: t('flux.followUser', { handle: author.handle }), run: async () => { if (await followAccount(author.id, true)) ctx.toast(t('flux.followed', { handle: author.handle })); } });
      items.push({ icon: 'bx-mute', label: t('flux.muteUser', { handle: author.handle }), run: () => setBlock(author, 'mute', true) });
      items.push({
        icon: 'bx-block',
        label: t('flux.blockUser', { handle: author.handle }),
        danger: true,
        run: async () => {
          const yes = await confirmBox({ title: t('flux.blockTitle', { handle: author.handle }), text: t('flux.blockText'), confirm: t('flux.block') });
          if (yes) setBlock(author, 'block', true);
        }
      });
      items.push({
        icon: 'bx-flag',
        label: t('flux.report'),
        run: async () => {
          const res = await call('flux:report', { id: post.id });
          if (res.ok) ctx.toast(t('flux.reported'));
        }
      });
    }
    menu(items);
  }

}
