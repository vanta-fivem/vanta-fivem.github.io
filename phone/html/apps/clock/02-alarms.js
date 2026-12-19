/* Clock: the Alarmes tab - the list, each with its switch, and the sheet that
   sets one: time, days, name. */

function clockAlarmsView(ctx) {
  const WEEK = [0, 1, 2, 3, 4, 5, 6];
  // 1 January 2024 was a Monday: day i of the week, in the phone's language.
  const dayName = (i, style) => new Date(2024, 0, 1 + i).toLocaleDateString(dateLocale(), { weekday: style });

  function repeatText(days) {
    if (!days) return t('clock.once');
    if (days === 127) return t('clock.everyDay');
    if (days === 31) return t('clock.weekdays');
    if (days === 96) return t('clock.weekend');
    return WEEK.filter(i => days & (1 << i)).map(i => dayName(i, 'short')).join(', ');
  }

  function draw() {
    const host = ctx.page.querySelector('.clock-alarms');
    if (!host) return;
    const alarms = [...Clock.alarms].sort((a, b) => a.minutes - b.minutes);
    host.innerHTML = !alarms.length
      ? emptyState({ glyph: 'alarm', title: t('clock.noAlarms'), subtitle: t('clock.noAlarmsHint'), compact: true })
      : `<div class="ios-list">${alarms.map(alarm => `
          <div class="ios-row clock-alarm ${alarm.enabled ? '' : 'is-off'}">
            <button class="clock-alarm__main" data-edit="${Number(alarm.id)}">
              <strong>${clockTimeText(alarm.minutes)}</strong>
              <small>${escapeHtml(alarm.label || t('clock.alarm'))}, ${escapeHtml(repeatText(alarm.days))}</small>
            </button>
            <input type="checkbox" data-toggle="${Number(alarm.id)}" ${alarm.enabled ? 'checked' : ''} aria-label="${escapeHtml(t('clock.enable', { time: clockTimeText(alarm.minutes) }))}">
          </div>`).join('')}</div>`;
  }

  function edit(alarm) {
    const draft = alarm ? { ...alarm } : { id: 0, minutes: 7 * 60, label: '', days: 0 };
    const pad = (n) => String(n).padStart(2, '0');
    const panel = ctx.panel;
    presentSheet(panel, () => {
      panel.innerHTML = `
        <div class="ios-sheet clock-sheet" role="dialog" aria-label="${t(alarm ? 'clock.editAlarm' : 'clock.newAlarm')}">
          <div class="ios-sheet__bar"></div>
          <div class="ios-large-title compact">${t(alarm ? 'clock.editAlarm' : 'clock.newAlarm')}</div>
          <label class="clock-field">
            <span>${t('clock.time')}</span>
            <input type="time" class="clock-time-input" value="${pad(Math.floor(draft.minutes / 60))}:${pad(draft.minutes % 60)}">
          </label>
          <div class="clock-field">
            <span>${t('clock.repeat')}</span>
            <div class="clock-days">${WEEK.map(i => `
              <button type="button" class="clock-day" data-day="${i}" aria-pressed="${!!(draft.days & (1 << i))}" aria-label="${escapeHtml(dayName(i, 'long'))}">${escapeHtml(dayName(i, 'narrow'))}</button>`).join('')}
            </div>
          </div>
          <label class="clock-field">
            <span>${t('clock.label')}</span>
            <input class="input clock-label" maxlength="40" value="${escapeHtml(draft.label)}" placeholder="${t('clock.alarm')}">
          </label>
          <p class="clock-error" role="alert"></p>
          <div class="row">
            <button class="ios-btn primary" data-act="save">${t('common.save')}</button>
            <button class="ios-btn" data-act="cancel">${t('common.cancel')}</button>
          </div>
          ${alarm ? `<div class="ios-list inset"><button class="ios-row danger" data-act="delete">${t('clock.deleteAlarm')}</button></div>` : ''}
        </div>
      `;
      const time = panel.querySelector('.clock-time-input');
      const error = panel.querySelector('.clock-error');
      panel.querySelector('.clock-days').onclick = (event) => {
        const day = event.target.closest('[data-day]');
        if (!day) return;
        draft.days ^= 1 << Number(day.dataset.day);
        day.setAttribute('aria-pressed', String(!!(draft.days & (1 << Number(day.dataset.day)))));
      };
      panel.querySelector('[data-act="cancel"]').onclick = () => dismissSheet(panel);
      const save = panel.querySelector('[data-act="save"]');
      save.onclick = async () => {
        const [hours, minutes] = String(time.value || '').split(':').map(Number);
        if (!Number.isInteger(hours) || !Number.isInteger(minutes)) {
          error.textContent = t('clock.error.time');
          return time.focus();
        }
        save.disabled = true;
        const res = await nuiRequest('clock:saveAlarm', {
          id: draft.id, minutes: hours * 60 + minutes, days: draft.days, label: panel.querySelector('.clock-label').value.trim()
        });
        save.disabled = false;
        if (!res.ok) return;
        dismissSheet(panel);
        await clockLoadAlarms();
      };
      const remove = panel.querySelector('[data-act="delete"]');
      if (remove) {
        remove.onclick = async () => {
          const res = await nuiRequest('clock:deleteAlarm', { id: draft.id });
          if (!res.ok) return;
          dismissSheet(panel);
          await clockLoadAlarms();
        };
      }
    });
  }

  ctx.views.alarms = (page) => {
    page.innerHTML = `
      <div class="ios-large-title">
        <span>${t('clock.tab.alarms')}</span>
        <button class="ios-circle-btn clock-add" data-act="add" aria-label="${t('clock.newAlarm')}">+</button>
      </div>
      <div class="clock-alarms"></div>
    `;
    page.querySelector('[data-act="add"]').onclick = () => edit(null);
    const host = page.querySelector('.clock-alarms');
    host.onclick = (event) => {
      const row = event.target.closest('[data-edit]');
      if (row) edit(Clock.alarms.find(alarm => alarm.id === Number(row.dataset.edit)));
    };
    host.onchange = (event) => {
      const alarm = Clock.alarms.find(item => item.id === Number(event.target.dataset.toggle));
      if (alarm) clockSetEnabled(alarm, event.target.checked);
    };
    draw();
  };
  ctx.redraw.alarms = draw;
}
