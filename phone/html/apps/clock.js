/* Clock (apps/clock/): alarms, stopwatch and timer, and the screen of an alarm
   ringing. Opening the phone while one rings comes straight here
   (main/08-boot.js), the way a call does. */

registerIcons(`
  <symbol id="icon-alarm" viewBox="0 0 24 24"><circle cx="12" cy="13" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 9.6V13l2.4 1.6M4.6 5.6 7 3.4M19.4 5.6 17 3.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></symbol>
  <symbol id="icon-stopwatch" viewBox="0 0 24 24"><circle cx="12" cy="13.6" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 13.6V10M10 2.9h4M12 2.9v3.7M18.3 7.3l1.4-1.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></symbol>
  <symbol id="icon-hourglass" viewBox="0 0 24 24"><path d="M7 3.5h10M7 20.5h10M8.2 3.5c0 4.2 3.8 5.3 3.8 8.5s-3.8 4.3-3.8 8.5M15.8 3.5c0 4.2-3.8 5.3-3.8 8.5s3.8 4.3 3.8 8.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></symbol>
`);

const CLOCK_TABS = [['alarms', 'alarm'], ['stopwatch', 'stopwatch'], ['timer', 'hourglass']];

registerPhoneApp('clock', {
  icon: 'clock',

  render(root) {
    root.innerHTML = `
      <div class="ios-app clock-app">
        <div class="clock-page"></div>
        <nav class="clock-tabs" aria-label="${t('common.navigation')}">${CLOCK_TABS.map(([tab, glyph]) => `
          <button class="clock-tab" data-tab="${tab}">
            <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-${glyph}"></use></svg>
            <span>${t(`clock.tab.${tab}`)}</span>
          </button>`).join('')}
        </nav>
        <div class="clock-ring-host"></div>
        <div class="clock-panel"></div>
      </div>
    `;
    const app = root.querySelector('.clock-app');
    const ctx = { root, page: root.querySelector('.clock-page'), panel: root.querySelector('.clock-panel'), views: {}, redraw: {}, ticks: {}, fast: null };
    clockAlarmsView(ctx);
    clockTimersView(ctx);

    function show(tab) {
      clearInterval(ctx.fast);
      ctx.fast = null;
      Clock.tab = tab;
      app.querySelectorAll('.clock-tab').forEach(button => {
        button.setAttribute('aria-current', button.dataset.tab === tab ? 'page' : 'false');
      });
      ctx.views[tab](ctx.page);
    }

    // An alarm or the timer ringing covers the tabs until it is answered.
    function drawRinging() {
      const ringing = Clock.ringing;
      const host = root.querySelector('.clock-ring-host');
      app.classList.toggle('is-ringing', !!ringing);
      if (!ringing) {
        host.innerHTML = '';
        return;
      }
      const alarm = ringing.alarm;
      const kind = t(alarm ? 'clock.alarm' : 'clock.timerDone');
      host.innerHTML = `
        <div class="clock-ringing" role="alertdialog" aria-label="${kind}">
          <span class="clock-ringing__kind">${kind}</span>
          <strong class="clock-ringing__time">${alarm ? clockTimeText(alarm.minutes) : clockDuration(0)}</strong>
          <span class="clock-ringing__label">${escapeHtml(alarm ? alarm.label : t('clock.timerDoneHint'))}</span>
          ${alarm ? `<button class="clock-ringing__snooze" data-act="snooze">${t('clock.snooze', { n: CLOCK_SNOOZE_MIN })}</button>` : ''}
          <button class="clock-ringing__stop" data-act="stop">${t('clock.stop')}</button>
        </div>
      `;
      host.querySelector('[data-act="stop"]').onclick = clockStop;
      const snooze = host.querySelector('[data-act="snooze"]');
      if (snooze) snooze.onclick = clockSnooze;
    }

    Clock.app = {
      changed() {
        drawRinging();
        if (ctx.redraw[Clock.tab]) ctx.redraw[Clock.tab]();
      },
      tick() {
        if (ctx.ticks[Clock.tab]) ctx.ticks[Clock.tab]();
      }
    };
    onAppTeardown(() => {
      clearInterval(ctx.fast);
      Clock.app = null;
    });

    app.querySelector('.clock-tabs').onclick = (event) => {
      const button = event.target.closest('.clock-tab');
      if (button) show(button.dataset.tab);
    };
    show(Clock.tab);
    drawRinging();
  }
});
