async function messagesStart(ctx) {
  const { renderList, root } = ctx;
  Object.assign(ctx, { load });
    async function load() {
      const [contactsRes, messagesRes, groupsRes] = await Promise.all([
        nuiRequest('contacts:list'),
        nuiRequest('messages:list'),
        nuiRequest('groups:list', {}, { quiet: true })
      ]);
      ctx.contacts = contactsRes.ok ? (contactsRes.data || []) : [];
      ctx.messages = messagesRes.ok ? (messagesRes.data || []) : [];
      ctx.groups = groupsRes.ok ? (groupsRes.data || []) : [];
    }

    // Reload and redraw whatever is showing, without the slide animation. A
    // conversation stays a conversation - including a new one still being
    // addressed - and whatever is half-typed survives the redraw, since a
    // reply arriving mid-sentence must not eat the sentence.
    messagesRedraw = async () => {
      const onThread = !!root.querySelector('#conversationBody');
      const onGroup = !!root.querySelector('#groupBody');
      // A group's page (07-group-info.js) is left as it is, being edited.
      if (root.querySelector('.group-info')) return;
      const draftTo = root.querySelector('#smsTo')?.value || '';
      const draftText = root.querySelector('#smsText')?.value || '';

      await load();
      if (onGroup) await ctx.renderGroup(activeGroupId);
      else if (onThread) ctx.renderThread(activeSmsNumber);
      else renderList();

      const to = root.querySelector('#smsTo');
      const text = root.querySelector('#smsText');
      if (to && draftTo && !activeSmsNumber) to.value = draftTo;
      if (text && draftText) text.value = draftText;
    };
    onAppTeardown(() => { messagesRedraw = null; });

    await load();
    activeGroupId = 0;
    if (activeSmsNumber) ctx.renderThread(activeSmsNumber);
    else renderList();
}
