/* Clock: alarms (kept per SIM, server/requests/11-clock.lua), a timer and a
   stopwatch. This file is the part that runs with the app closed - and with
   the phone put away: it watches the player's own clock, rings, and keeps
   what is counting. The app's screens draw from it (apps/clock/02-03). */

// An alarm nobody answers stops after a minute, and says it was missed.
const CLOCK_RING_MS = 60000;
const CLOCK_SNOOZE_MIN = 9;

const Clock = {
  alarms: [],
  fired: {},       // alarm id -> the minute it last rang, so it rings once
  snoozes: [],     // { at, alarm }
  ringing: null,   // { kind: 'alarm' | 'timer', alarm }
  timer: { endAt: 0, left: 0, total: 0, paused: false, last: 300000 },
  stopwatch: { startedAt: 0, elapsed: 0, running: false, laps: [] },
  tab: 'alarms',
  app: null        // the open Clock app, told when something changes
};

// Monday is bit 0, as in the table; Date.getDay() starts on Sunday.
const clockDayBit = (date) => 1 << ((date.getDay() + 6) % 7);

function clockTimeText(minutes) {
  return new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60)
    .toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' });
}

// 4:05:09 for a timer, 04:05,09 for a stopwatch (with hundredths).
function clockDuration(ms, hundredths) {
  const total = Math.max(0, ms);
  const pad = (n) => String(n).padStart(2, '0');
  const h = Math.floor(total / 3600000);
  const text = `${h ? `${h}:` : ''}${pad(Math.floor(total / 60000) % 60)}:${pad(Math.floor(total / 1000) % 60)}`;
  if (!hundredths) return text;
  const separator = (1.5).toLocaleString(dateLocale()).charAt(1);
  return `${text}${separator}${pad(Math.floor(total / 10) % 100)}`;
}

function clockChanged() {
  if (Clock.app) Clock.app.changed();
}

async function clockLoadAlarms() {
  const res = await nuiRequest('clock:alarms', {}, { quiet: true });
  if (!res.ok) {
    // No SIM: the last SIM's alarms must not ring.
    if (!Phone.state.sim) Clock.alarms = [];
    return false;
  }
  Clock.alarms = (res.data || []).map(alarm => ({
    ...alarm,
    minutes: Number(alarm.minutes) || 0,
    days: Number(alarm.days) || 0,
    enabled: alarm.enabled === true || Number(alarm.enabled) === 1
  }));
  clockChanged();
  return true;
}

async function clockSetEnabled(alarm, on) {
  alarm.enabled = on;
  const res = await nuiRequest('clock:toggleAlarm', { id: alarm.id, on }, { quiet: true });
  // Refused (sent too fast after another): the list says what the server has.
  if (!res.ok) await clockLoadAlarms();
  else clockChanged();
}

// Rings like a call - the phone peeks out, the notification stays - until it
// is stopped, snoozed or left a minute.
function clockRing(kind, alarm) {
  if (typeof PhoneSounds !== 'undefined') PhoneSounds.ring((Phone.state.settings || {}).ringtone);
  const ringing = { kind, alarm };
  Clock.ringing = ringing;
  const away = phoneEl.classList.contains('hidden') || !!Notify.peek;
  const title = t(kind === 'timer' ? 'clock.timerDone' : 'clock.alarm');
  const body = kind === 'timer' ? t('clock.timerDoneHint') : [clockTimeText(alarm.minutes), alarm.label].filter(Boolean).join(' · ');
  push(title, body, { app: 'clock', sticky: true, key: 'clock', hint: away ? t('clock.stopHint', { key: Phone.openKey || 'M' }) : '' });
  clockChanged();
  setTimeout(() => {
    if (Clock.ringing !== ringing) return;
    clockStop();
    push(t(kind === 'timer' ? 'clock.timerDone' : 'clock.missedAlarm'), body, { app: 'clock', keep: true });
  }, CLOCK_RING_MS);
}

function clockStop() {
  if (!Clock.ringing) return;
  Clock.ringing = null;
  if (typeof PhoneSounds !== 'undefined') PhoneSounds.stopCall();
  dropBanner('clock');
  clockChanged();
}

function clockSnooze() {
  const ringing = Clock.ringing;
  if (!ringing || ringing.kind !== 'alarm') return;
  clockStop();
  const at = Date.now() + CLOCK_SNOOZE_MIN * 60000;
  Clock.snoozes.push({ at, alarm: ringing.alarm });
  push(t('clock.alarm'), t('clock.snoozed', { time: new Date(at).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' }) }), { app: 'clock' });
}

/* --- The timer and the stopwatch ------------------------------------------ */

const clockTimerActive = () => !!(Clock.timer.endAt || Clock.timer.paused);
const clockTimerLeft = () => (Clock.timer.paused ? Clock.timer.left : Math.max(0, Clock.timer.endAt - Date.now()));

function clockTimerStart(ms) {
  Object.assign(Clock.timer, { endAt: Date.now() + ms, left: 0, total: ms, paused: false, last: ms });
}

function clockTimerPause(paused) {
  const timer = Clock.timer;
  if (paused) Object.assign(timer, { left: clockTimerLeft(), endAt: 0, paused: true });
  else Object.assign(timer, { endAt: Date.now() + timer.left, paused: false });
}

function clockTimerCancel() {
  Object.assign(Clock.timer, { endAt: 0, left: 0, total: 0, paused: false });
}

const clockWatchElapsed = () => Clock.stopwatch.elapsed + (Clock.stopwatch.running ? Date.now() - Clock.stopwatch.startedAt : 0);

function clockWatchToggle() {
  const watch = Clock.stopwatch;
  if (watch.running) Object.assign(watch, { elapsed: clockWatchElapsed(), running: false });
  else Object.assign(watch, { startedAt: Date.now(), running: true });
}

// Running: a lap. Stopped: back to zero.
function clockWatchLap() {
  const watch = Clock.stopwatch;
  if (watch.running) watch.laps.unshift(clockWatchElapsed());
  else Object.assign(watch, { elapsed: 0, laps: [] });
}

/* --- Every second ------------------------------------------------------------ */

function clockTick() {
  const now = new Date();
  const minute = now.getHours() * 60 + now.getMinutes();
  const stamp = `${now.toDateString()} ${minute}`;
  Clock.alarms.forEach(alarm => {
    if (!alarm.enabled || alarm.minutes !== minute || Clock.fired[alarm.id] === stamp) return;
    if (alarm.days && !(alarm.days & clockDayBit(now))) return;
    Clock.fired[alarm.id] = stamp;
    // An alarm set for once is spent once it has rung.
    if (!alarm.days) clockSetEnabled(alarm, false);
    clockRing('alarm', alarm);
  });
  const due = Clock.snoozes.find(snooze => snooze.at <= now.getTime());
  if (due) {
    Clock.snoozes = Clock.snoozes.filter(snooze => snooze !== due);
    clockRing('alarm', due.alarm);
  }
  if (Clock.timer.endAt && Clock.timer.endAt <= now.getTime()) {
    clockTimerCancel();
    clockRing('timer');
  }
  if (Clock.app) Clock.app.tick();
}

setInterval(clockTick, 1000);

// The SIM's alarms, as soon as the server can say whose phone this is.
I18n.ready.then(async function load() {
  if (!(await clockLoadAlarms())) setTimeout(load, 30000);
});
