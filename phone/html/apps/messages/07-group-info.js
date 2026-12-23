// A group's page (its title in the conversation): its name, who is in it,
// adding someone, leaving. And the contact picker that fills the "To" of a
// new message (03-thread.js) or adds a member here. The server checks each
// change against membership (server/requests/21-message-groups.lua).
function messagesGroupInfo(ctx) {
  const { holder, panel, displayName, renderList } = ctx;
  Object.assign(ctx, { renderGroupInfo, pickContacts });

  function renderGroupInfo(group) {
    renderView(holder, (view) => {
      view.innerHTML = `
        <div class="group-info">
          <button type="button" class="group-info__back" data-act="back" data-view-back><svg class="i" viewBox="0 0 24 24"><use href="#icon-chevron-left"></use></svg><span>${t('common.back')}</span></button>
          <div class="group-info__head">
            <span class="contact-avatar large group-avatar"><svg class="i" viewBox="0 0 24 24"><use href="#icon-person"></use></svg></span>
            <strong>${escapeHtml(ctx.groupTitle(group))}</strong>
            <small>${t('messages.groupCount', { n: (group.members || []).length })}</small>
          </div>
          <div class="ios-list inset">
            <label class="ios-row group-info__name">
              <span class="ios-row-main"><small>${t('messages.groupName')}</small></span>
              <input id="groupName" class="input" maxlength="48" placeholder="${t('messages.groupNamePlaceholder')}" value="${escapeHtml(group.name || '')}">
            </label>
          </div>
          <div class="group-info__section">${t('messages.groupMembers')}</div>
          <div class="ios-list inset" id="groupMembers"></div>
          <div class="ios-list inset">
            <button type="button" class="ios-row group-info__action" data-act="add"><strong>${t('messages.groupAdd')}</strong></button>
            <button type="button" class="ios-row group-info__action is-danger" data-act="leave"><strong>${t('messages.groupLeave')}</strong></button>
          </div>
        </div>
      `;

      const mine = String(Phone.state.sim?.number || '');
      view.querySelector('#groupMembers').innerHTML = (group.members || []).map(number => `
        <div class="ios-row">
          <span class="contact-avatar">${escapeHtml((number === mine ? t('messages.you') : displayName(number)).slice(0, 1).toUpperCase())}</span>
          <span class="ios-row-main"><strong>${escapeHtml(number === mine ? t('messages.you') : displayName(number))}</strong><small>${escapeHtml(number)}</small></span>
        </div>
      `).join('');

      const back = () => ctx.renderGroup(group.id, 'back');
      const name = view.querySelector('#groupName');
      // Kept when the field is left or Enter is pressed, if it changed.
      const saveName = async () => {
        const value = name.value.trim();
        if (value === (group.name || '')) return;
        const res = await nuiRequest('groups:rename', { id: group.id, name: value });
        if (res.ok) group.name = value;
      };
      name.onchange = saveName;
      name.onkeydown = (event) => { if (event.key === 'Enter') name.blur(); };

      view.querySelector('.group-info').addEventListener('click', async (event) => {
        const act = event.target.closest('[data-act]');
        if (!act) return;
        if (act.dataset.act === 'back') {
          await saveName();
          await ctx.load();
          return back();
        }
        if (act.dataset.act === 'add') {
          pickContacts([], async (numbers) => {
            for (const number of numbers) await nuiRequest('groups:add', { id: group.id, number });
            await ctx.load();
            const fresh = ctx.groups.find(item => Number(item.id) === Number(group.id));
            if (fresh) renderGroupInfo(fresh);
          }, group.members || []);
        }
        if (act.dataset.act === 'leave') {
          const res = await nuiRequest('groups:leave', { id: group.id });
          if (!res.ok) return;
          activeGroupId = 0;
          await ctx.load();
          renderList('back');
        }
      });
    }, 'forward');
  }

  // Contacts to tick, or a number typed in; done(numbers) with what is chosen.
  // hide: numbers already there (a group's members), not offered.
  function pickContacts(selected, done, hide = []) {
    const chosen = new Set(selected);
    const skip = new Set(hide);
    presentSheet(panel, () => {
      const people = ctx.contacts.filter(contact => contact.number && !skip.has(contact.number));
      panel.innerHTML = sheetHtml('group', {
        title: t('messages.pickContacts'),
        sub: t('messages.pickHint'),
        cls: 'pick-contacts',
        body: `
          <div class="sheet-group">
            <label class="sheet-row">${sheetIcon('phone')}<span>${t('messages.pickOther')}<input id="pickNumber" placeholder="${numberExample()}"></span></label>
          </div>
          <div class="sheet-group pick-contacts__list">
            ${people.length ? people.map(contact => `
              <label class="ios-row">
                ${contactAvatar(contact)}
                <span class="ios-row-main"><strong>${escapeHtml(contact.name || contact.number)}</strong><small>${escapeHtml(contact.number)}</small></span>
                <input type="checkbox" value="${escapeHtml(contact.number)}" ${chosen.has(contact.number) ? 'checked' : ''}>
              </label>
            `).join('') : `<div class="ios-empty"><span>${t('contacts.none')}</span></div>`}
          </div>
          <button type="button" class="sheet-go" data-act="done"></button>`
      });
      const other = panel.querySelector('#pickNumber');
      const choose = panel.querySelector('[data-act="done"]');
      const typed = () => other.value.split(/[,;]+/).map(n => n.trim()).filter(Boolean);
      // How many it would take, on the button itself.
      const count = () => {
        const total = new Set([...chosen, ...typed()]).size;
        choose.disabled = !total;
        choose.textContent = total ? t('messages.pickUse', { n: total }) : t('messages.pickDone');
      };
      panel.querySelectorAll('.pick-contacts__list input').forEach(box => {
        box.onchange = () => { box.checked ? chosen.add(box.value) : chosen.delete(box.value); count(); };
      });
      other.oninput = count;
      count();
      choose.onclick = () => {
        typed().forEach(number => chosen.add(number));
        dismissSheet(panel);
        done([...chosen]);
      };
    });
  }
}

// The preview has no server: groups live here (main/04-demo-request.js).
const DemoGroups = { list: [], messages: [], nextId: 1, nextMsg: 1 };
function demoGroups(action, payload) {
  const me = demoState.sim?.number || '555-1234';
  const group = DemoGroups.list.find(g => g.id === Number(payload.id));
  if (action === 'groups:list') {
    return { ok: true, data: DemoGroups.list.map(g => {
      const mine = DemoGroups.messages.filter(m => m.group_id === g.id);
      const last = mine[mine.length - 1] || {};
      return { ...g, unread: 0, last_id: last.id, last_from: last.from_sim, last_type: last.type, last_time: last.timestamp, last_content: last.content, last_number: last.from_number };
    }) };
  }
  if (action === 'groups:create') {
    const members = [me, ...new Set((payload.numbers || []).filter(n => n !== me))];
    if (members.length < 3) return { ok: false, error: t('messages.error.groupFew') };
    const g = { id: DemoGroups.nextId++, name: '', members };
    DemoGroups.list.push(g);
    return { ok: true, data: { id: g.id } };
  }
  if (!group) return { ok: false, error: t('messages.error.notInGroup') };
  if (action === 'groups:messages') return { ok: true, data: DemoGroups.messages.filter(m => m.group_id === group.id) };
  if (action === 'groups:send') {
    DemoGroups.messages.push({ id: DemoGroups.nextMsg++, group_id: group.id, from_sim: demoState.sim?.sim_id || 1, from_number: me, type: payload.type || 'text', content: payload.content || '', timestamp: new Date().toISOString() });
    return { ok: true, data: {} };
  }
  if (action === 'groups:rename') group.name = String(payload.name || '').slice(0, 48);
  if (action === 'groups:add' && !group.members.includes(payload.number)) group.members.push(payload.number);
  if (action === 'groups:leave') DemoGroups.list.splice(DemoGroups.list.indexOf(group), 1);
  return { ok: true, data: {} };
}
