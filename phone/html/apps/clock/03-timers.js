/* Clock: the Chronomètre and Minuteur tabs. What counts lives in Clock
   (01-engine.js), so both keep going with the app closed; these only draw. */

// The dial's circle: 2 x pi x 54.
const CLOCK_DIAL = 339.29;

function clockTimersView(ctx) {
  const UNITS = [['h', 23, 3600000], ['m', 59, 60000], ['s', 59, 1000]];

  function drawTimer() {
    const host = ctx.page.querySelector('.clock-timer');
    if (!host) return;
    if (!clockTimerActive()) {
      const last = Clock.timer.last;
      host.innerHTML = `
        <div class="clock-pick">${UNITS.map(([unit, max, size]) => `
          <label>
            <input type="number" min="0" max="${max}" value="${Math.floor(last / size) % (max + 1)}" data-unit="${size}" aria-label="${t(`clock.unit.${unit}`)}">
            <span aria-hidden="true">${t(`clock.unitShort.${unit}`)}</span>
          </label>`).join('')}
        </div>
        <div class="clock-presets">${[1, 3, 5, 10, 15, 30].map(min => `
          <button class="clock-preset" data-min="${min}">${t('clock.minutes', { n: min })}</button>`).join('')}
        </div>
        <p class="clock-error" role="alert"></p>
        <div class="clock-buttons clock-buttons--single"><button class="clock-round-btn is-go" data-act="start">${t('clock.start')}</button></div>
      `;
      return;
    }
    host.innerHTML = `
      <div class="clock-dial">
        <svg viewBox="0 0 120 120" aria-hidden="true"><circle class="clock-dial__track" cx="60" cy="60" r="54"/><circle class="clock-dial__fill" cx="60" cy="60" r="54"/></svg>
        <strong class="clock-dial__left" role="timer"></strong>
      </div>
      <div class="clock-buttons">
        <button class="clock-round-btn" data-act="cancel">${t('common.cancel')}</button>
        <button class="clock-round-btn ${Clock.timer.paused ? 'is-go' : 'is-pause'}" data-act="pause">${t(Clock.timer.paused ? 'clock.resume' : 'clock.pause')}</button>
      </div>
    `;
    tickTimer();
  }

  function tickTimer() {
    const left = ctx.page.querySelector('.clock-dial__left');
    if (!left) return;
    const ms = clockTimerLeft();
    left.textContent = clockDuration(Math.ceil(ms / 1000) * 1000);
    const share = Clock.timer.total ? ms / Clock.timer.total : 0;
    ctx.page.querySelector('.clock-dial__fill').style.strokeDashoffset = String(CLOCK_DIAL * (1 - share));
  }

  ctx.views.timer = (page) => {
    page.innerHTML = `
      <div class="ios-large-title"><span>${t('clock.tab.timer')}</span></div>
      <div class="clock-timer"></div>
    `;
    page.querySelector('.clock-timer').onclick = (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.min) clockTimerStart(Number(button.dataset.min) * 60000);
      if (button.dataset.act === 'start') {
        const ms = [...page.querySelectorAll('[data-unit]')]
          .reduce((sum, input) => sum + Math.max(0, Math.floor(Number(input.value) || 0)) * Number(input.dataset.unit), 0);
        if (!ms) {
          page.querySelector('.clock-error').textContent = t('clock.error.duration');
          return;
        }
        clockTimerStart(ms);
      }
      if (button.dataset.act === 'cancel') clockTimerCancel();
      if (button.dataset.act === 'pause') clockTimerPause(!Clock.timer.paused);
      drawTimer();
    };
    drawTimer();
  };

  /* --- Chronomètre -------------------------------------------------------- */

  function drawWatch() {
    const watch = Clock.stopwatch;
    const host = ctx.page.querySelector('.clock-watch-host');
    if (!host) return;
    // Each lap's own time: what it adds to the one before it.
    const laps = watch.laps.map((total, i) => total - (watch.laps[i + 1] || 0));
    host.innerHTML = `
      <strong class="clock-watch" role="timer"></strong>
      <div class="clock-buttons">
        <button class="clock-round-btn" data-act="lap" ${!watch.running && !watch.elapsed ? 'disabled' : ''}>${t(watch.running || !watch.elapsed ? 'clock.lap' : 'clock.reset')}</button>
        <button class="clock-round-btn ${watch.running ? 'is-stop' : 'is-go'}" data-act="toggle">${t(watch.running ? 'clock.stop' : 'clock.start')}</button>
      </div>
      ${laps.length ? `<ol class="ios-list clock-laps">${laps.map((lap, i) => `
        <li><span>${t('clock.lapN', { n: laps.length - i })}</span><span>${clockDuration(lap, true)}</span></li>`).join('')}</ol>` : ''}
    `;
    tickWatch();
  }

  function tickWatch() {
    const text = ctx.page.querySelector('.clock-watch');
    if (text) text.textContent = clockDuration(clockWatchElapsed(), true);
  }

  ctx.views.stopwatch = (page) => {
    page.innerHTML = `
      <div class="ios-large-title"><span>${t('clock.tab.stopwatch')}</span></div>
      <div class="clock-watch-host"></div>
    `;
    page.querySelector('.clock-watch-host').onclick = (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.act === 'toggle') clockWatchToggle();
      if (button.dataset.act === 'lap') clockWatchLap();
      drawWatch();
    };
    drawWatch();
    // Hundredths move faster than the engine's second.
    ctx.fast = setInterval(() => { if (Clock.stopwatch.running) tickWatch(); }, 50);
  };

  ctx.redraw.timer = drawTimer;
  ctx.redraw.stopwatch = drawWatch;
  ctx.ticks.timer = tickTimer;
}
