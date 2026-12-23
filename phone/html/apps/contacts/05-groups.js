// The groups contacts are sorted into, shared by the Contacts app and the
// Phone app's Contacts tab: the A-Z / Groupes switch, the list by group, and
// the sheet where a group is made (name, colour, people, their order). Kept
// per SIM by the server (server/requests/24-contact-groups.lua).

// Each colour: on a dark background, then a sheet's band and its dark end.
const CONTACT_COLORS = {
  blue: ['#4da3ff', '#0a6cb8', '#063c70'],
  green: ['#4fd67f', '#14803a', '#0a4720'],
  orange: ['#ffa24d', '#b04f00', '#662c00'],
  red: ['#ff7a70', '#c6281f', '#7a130d'],
  pink: ['#ff85b5', '#b8386a', '#6b1c3c'],
  purple: ['#b394ff', '#6246c9', '#312076'],
  teal: ['#45d3cd', '#0a7480', '#053d47'],
  grey: ['#b0b0b8', '#55555e', '#26262b']
};
const groupColors = (color) => CONTACT_COLORS[color] || CONTACT_COLORS.blue;
const contactsByName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), I18n.lang);
const contactsGrouped = () => (Phone.state.settings || {}).contactsView === 'groups';
const contactMatches = (contact, query) => !query || `${contact.name} ${contact.number}`.toLowerCase().includes(query);

function contactsViewTabs() {
  const grouped = contactsGrouped();
  return `
    <div class="ios-tabs slide-tabs contacts-view${grouped ? ' is-second' : ''}" role="tablist" aria-label="${t('contacts.view')}">
      ${[['az', 'contacts.viewAz'], ['groups', 'contacts.viewGroups']].map(([view, label]) => `
        <button role="tab" data-view="${view}" class="${(view === 'groups') === grouped ? 'active' : ''}" aria-selected="${(view === 'groups') === grouped}">${t(label)}</button>`).join('')}
    </div>`;
}

// The choice is the SIM's, for both apps.
function wireContactsView(host, redraw) {
  const tabs = host.querySelector('.contacts-view');
  tabs.onclick = (event) => {
    const tab = event.target.closest('[data-view]');
    if (!tab || (tab.dataset.view === 'groups') === contactsGrouped()) return;
    Phone.state.settings = { ...Phone.state.settings, contactsView: tab.dataset.view };
    nuiRequest('settings:save', { settings: Phone.state.settings }, { quiet: true });
    tabs.classList.toggle('is-second', contactsGrouped());
    tabs.querySelectorAll('button').forEach(button => {
      button.classList.toggle('active', button === tab);
      button.setAttribute('aria-selected', String(button === tab));
    });
    redraw();
  };
}

// The groups in their order, each with its people in theirs, then the people
// in none, from A to Z.
function contactSections(contacts, groups) {
  const known = new Set(groups.map(group => Number(group.id)));
  const people = [...contacts].sort(contactsByName);
  return [
    ...groups.map(group => {
      const inside = people.filter(contact => Number(contact.group_id) === Number(group.id));
      if (Number(group.manual)) inside.sort((a, b) => Number(a.position || 0) - Number(b.position || 0));
      return { group, people: inside };
    }),
    { group: null, people: people.filter(contact => !known.has(Number(contact.group_id))) }
  ];
}

// rowHtml(contact) draws a person the way the app showing the list does.
function contactGroupsHtml(contacts, groups, query, rowHtml) {
  const sections = contactSections(contacts.filter(contact => contactMatches(contact, query)), groups)
    .filter(({ group, people }) => people.length || (group && !query));
  if (query && !sections.length) return emptyState({ glyph: 'search', title: t('common.noResults'), subtitle: t('common.noResultsHint'), compact: true });
  return `
    ${query ? '' : `<button type="button" class="group-new" data-group-edit="">${sheetIcon('people')}<span><strong>${t('contacts.groupNew')}</strong>${groups.length ? '' : `<small>${t('contacts.groupsHint')}</small>`}</span></button>`}
    ${sections.map(({ group, people }) => `
      <div class="group-head" style="--group:${group ? groupColors(group.color)[0] : 'var(--ios-faint)'}">
        <span class="group-head__dot"></span><strong>${group ? escapeHtml(group.name) : t('contacts.noGroup')}</strong><small>${people.length}</small>
        ${group ? `<button type="button" class="group-head__edit" data-group-edit="${Number(group.id)}" aria-label="${escapeHtml(t('contacts.groupEditOf', { name: group.name }))}"><span class="row-more" aria-hidden="true"><i></i><i></i><i></i></span></button>` : ''}
      </div>
      ${people.map(rowHtml).join('') || `<button type="button" class="group-empty" data-group-edit="${Number(group.id)}">${t('contacts.groupAddPeople')}</button>`}`).join('')}`;
}

// panel: where the sheet goes; data(): what is on screen now; refresh(): after
// a change.
function wireContactGroups(list, panel, data, refresh) {
  list.querySelectorAll('[data-group-edit]').forEach(button => {
    button.onclick = () => {
      const { contacts, groups } = data();
      openContactGroup(panel, { contacts, groups, refresh, group: groups.find(group => String(group.id) === button.dataset.groupEdit) || null });
    };
  });
}

function openContactGroup(panel, { group, contacts, groups, refresh }) {
  const section = group ? contactSections(contacts, groups).find(entry => entry.group === group) : { people: [] };
  const draft = { color: group ? group.color : Object.keys(CONTACT_COLORS)[groups.length % 8], manual: !!(group && Number(group.manual)), members: section.people.map(person => Number(person.id)) };
  const byId = new Map(contacts.map(contact => [Number(contact.id), contact]));
  const at = group ? groups.indexOf(group) : -1;

  presentSheet(panel, () => {
    panel.innerHTML = sheetHtml('people', {
      title: t(group ? 'contacts.groupEdit' : 'contacts.groupNew'),
      sub: t('contacts.groupHint'),
      cls: 'group-sheet',
      body: `
        <div class="sheet-group">
          <label class="sheet-row">${sheetIcon('pencil')}<span>${t('contacts.groupName')}<input id="groupName" maxlength="24" autocomplete="off" placeholder="${t('contacts.groupExample')}" value="${escapeHtml(group ? group.name : '')}"></span></label>
        </div>
        <div class="group-colors" role="radiogroup" aria-label="${t('contacts.groupColor')}">
          ${Object.entries(CONTACT_COLORS).map(([id, [shade]]) => `<button type="button" role="radio" data-color="${id}" style="--group:${shade}" aria-label="${t(`contacts.color.${id}`)}"></button>`).join('')}
        </div>
        <div class="ios-tabs slide-tabs" role="tablist" aria-label="${t('contacts.order')}">
          <button type="button" role="tab" data-manual="0">${t('contacts.orderAz')}</button>
          <button type="button" role="tab" data-manual="1">${t('contacts.orderMine')}</button>
        </div>
        <p class="group-tip"></p>
        <div class="sheet-group group-people"></div>
        ${group ? `
          <div class="sheet-pair">
            <button type="button" class="sheet-more" data-move="-1" ${at <= 0 ? 'disabled' : ''}>${t('contacts.groupUp')}</button>
            <button type="button" class="sheet-more" data-move="1" ${at >= groups.length - 1 ? 'disabled' : ''}>${t('contacts.groupDown')}</button>
          </div>
          <button type="button" class="sheet-more is-danger" id="groupDelete">${t('contacts.groupDelete')}</button>` : ''}
        <div class="group-sheet__foot"><button type="button" class="sheet-go" id="groupSave">${t('common.save')}</button></div>`
    });
    const sheet = panel.querySelector('.group-sheet');
    const people = sheet.querySelector('.group-people');
    const name = sheet.querySelector('#groupName');
    const save = sheet.querySelector('#groupSave');
    // Nothing chosen here is lost to a tap beside the sheet (nav.js).
    const touched = () => sheet.classList.add('is-touched');

    const row = (contact, inside) => {
      const other = !inside && groups.find(entry => entry !== group && Number(entry.id) === Number(contact.group_id));
      return `
        <div class="group-person${inside ? ' is-in' : ''}" data-person="${Number(contact.id)}">
          <button type="button" class="group-person__pick" role="checkbox" aria-checked="${inside}">
            <span class="group-tick"></span>${contactAvatar(contact)}
            <span class="ios-row-main"><strong>${escapeHtml(contact.name)}</strong><small>${escapeHtml(contact.number)}${other ? ` · ${escapeHtml(other.name)}` : ''}</small></span>
          </button>
          ${inside && draft.manual ? `<button type="button" class="group-person__grip" data-own-drag aria-label="${escapeHtml(t('contacts.groupMove', { name: contact.name }))}"><i></i><i></i><i></i></button>` : ''}
        </div>`;
    };

    function draw() {
      const inside = draft.members.map(id => byId.get(id)).filter(Boolean);
      if (!draft.manual) inside.sort(contactsByName);
      const others = contacts.filter(contact => !draft.members.includes(Number(contact.id))).sort(contactsByName);
      people.innerHTML = [...inside.map(person => row(person, true)), ...others.map(person => row(person, false))].join('')
        || emptyState({ glyph: 'person', title: t('contacts.none'), compact: true });
      const [, from, to] = groupColors(draft.color);
      sheet.style.setProperty('--sheet-a', from);
      sheet.style.setProperty('--sheet-b', to);
      sheet.style.setProperty('--sheet-c', groupColors(draft.color)[0]);
      sheet.querySelectorAll('[data-color]').forEach(dot => dot.setAttribute('aria-checked', String(dot.dataset.color === draft.color)));
      sheet.querySelector('.slide-tabs').classList.toggle('is-second', draft.manual);
      sheet.querySelectorAll('[data-manual]').forEach(tab => {
        const on = (tab.dataset.manual === '1') === draft.manual;
        tab.classList.toggle('active', on);
        tab.setAttribute('aria-selected', String(on));
      });
      sheet.querySelector('.group-tip').textContent = t(draft.manual ? 'contacts.orderMineTip' : 'contacts.orderAzTip');
      save.disabled = !name.value.trim();
    }

    name.oninput = () => { save.disabled = !name.value.trim(); };
    sheet.querySelector('.group-colors').onclick = (event) => {
      const dot = event.target.closest('[data-color]');
      if (dot) { draft.color = dot.dataset.color; touched(); draw(); }
    };
    sheet.querySelector('.slide-tabs').onclick = (event) => {
      const tab = event.target.closest('[data-manual]');
      if (!tab || (tab.dataset.manual === '1') === draft.manual) return;
      draft.manual = !draft.manual;
      // One's own order starts from the one on screen.
      if (draft.manual) draft.members = draft.members.map(id => byId.get(id)).filter(Boolean).sort(contactsByName).map(person => Number(person.id));
      touched();
      draw();
    };
    people.onclick = (event) => {
      const pick = event.target.closest('.group-person__pick');
      if (!pick) return;
      const id = Number(pick.parentNode.dataset.person);
      draft.members = draft.members.includes(id) ? draft.members.filter(other => other !== id) : [...draft.members, id];
      touched();
      draw();
    };
    orderByDrag(people, (ids) => { draft.members = ids; touched(); draw(); });

    async function send(action, payload) {
      const res = await nuiRequest(action, payload);
      if (!res.ok) return false;
      dismissSheet(panel);
      await refresh();
      return true;
    }
    save.onclick = async () => {
      save.disabled = true;
      const done = await send('contacts:saveGroup', { id: group ? group.id : 0, name: name.value.trim(), color: draft.color, manual: draft.manual, members: draft.members });
      if (!done) save.disabled = false;
    };
    sheet.querySelectorAll('[data-move]').forEach(button => {
      button.onclick = () => {
        const ids = groups.map(entry => entry.id);
        ids.splice(at + Number(button.dataset.move), 0, ids.splice(at, 1)[0]);
        send('contacts:orderGroups', { ids });
      };
    });
    if (group) {
      sheet.querySelector('#groupDelete').onclick = () => confirmSheet(panel, {
        title: t('contacts.groupDeleteTitle', { name: group.name }),
        text: t('contacts.groupDeleteText'),
        confirm: t('contacts.groupDelete'),
        onConfirm: () => send('contacts:deleteGroup', { id: group.id })
      });
    }
    draw();
  });
}
