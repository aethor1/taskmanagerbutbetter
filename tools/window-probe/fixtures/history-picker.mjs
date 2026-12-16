// Writes ../steps/history-picker.json: the picker opened from the range pill
// over made-up hours (62 days) and events, compact and with the overview. The
// hours and events are counted back from the fixture sample's time, so the
// steps are generated; edit them here.
//
//   node tools/window-probe/fixtures/history-picker.mjs           rewrite the steps
//   node tools/window-probe/fixtures/history-picker.mjs --check   fail when they are out of date
import fs from 'node:fs';
const fixture = JSON.parse(fs.readFileSync(new URL('desktop.json', import.meta.url), 'utf8'));
const NOW = fixture.snapshot.timestamp;
const HOUR = 3600e3, DAY = 24 * HOUR, MIN = 60e3;
const TZ = 8 * HOUR; // the steps run on a UTC+8 machine; hours still map by timestamp
const midnight = (t) => Math.floor((t + TZ) / DAY) * DAY - TZ;
const from = midnight(NOW) - 61 * DAY;
let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const ts = [], span = [], frame = [], peak = [];
const cpu = [], gpu = [], memUsed = [], memTotal = [], temp = [], net = [];
for (let t = from; t < NOW; t += HOUR) {
  const day = Math.floor((t - from) / DAY);
  const hour = Math.floor(((t + TZ) % DAY) / HOUR);
  // Off at night most days, a week away in the middle, and the first days unrecorded.
  const asleep = (hour < 8 && day % 3) || (day >= 20 && day < 26) || day < 4;
  if (asleep) continue;
  const busy = hour >= 9 && hour <= 23 ? 1 : 0.4;
  ts.push(t); span.push(HOUR); frame.push(t + 5000); peak.push(t + 5000);
  cpu.push(+(4 + busy * 18 * rand() + (hour === 21 ? 30 : 0)).toFixed(1));
  gpu.push(+(busy * 30 * rand()).toFixed(1));
  memTotal.push(32 * 2 ** 30);
  memUsed.push(Math.round((12 + 10 * busy * rand()) * 2 ** 30));
  temp.push(+(45 + busy * 25 * rand()).toFixed(1));
  net.push(Math.round(busy * 3e6 * rand()));
}
const col = (mean) => ({ mean, low: mean, high: mean });
const historyDays = {
  bucket: HOUR, ts, span, frame, peak, gaps: [], settled: NOW, mergedDays: [],
  series: { cpu: col(cpu), gpu: col(gpu), memUsed: col(memUsed), memTotal: col(memTotal), cpuTemp: col(temp), netReceive: col(net) },
};
const ago = (h, m = 0) => NOW - h * HOUR - m * MIN;
const historyEvents = {
  truncated: false,
  events: [
    { kind: 'cpu', from: ago(1, 30), to: ago(1, 18), peak: 98.5, peakAt: ago(1, 24), top: { name: 'rustc.exe', share: 0.62, mean: 41.3 } },
    { kind: 'temp', from: ago(1, 28), to: ago(1, 24), peak: 92, peakAt: ago(1, 26), top: { name: 'rustc.exe', share: 0.58, mean: 39.1 } },
    { kind: 'net', from: ago(3, 10), to: ago(3, 2), peak: 48e6, peakAt: ago(3, 5), top: { name: 'chrome.exe', share: 0.91, mean: 21e6 } },
    { kind: 'gap', reason: 'sleep', from: ago(9), to: ago(7, 30) },
    { kind: 'mem', from: ago(26), to: ago(25, 54), peak: 91, peakAt: ago(25, 57), top: { name: 'Code.exe', share: 0.34, mean: 3.1e9 } },
    { kind: 'gpu', from: ago(30), to: ago(29, 20), peak: 97, peakAt: ago(29, 40), top: { name: 'Steam.exe', share: 0.8, mean: 71 } },
    { kind: 'disk', from: ago(50), to: ago(49, 50), peak: 410e6, peakAt: ago(49, 55), top: { name: 'MsMpEng.exe', share: 0.7, mean: 180e6 } },
  ],
};
// Many events in the day shown: the list scrolls inside its column.
const kinds = ['cpu', 'net', 'disk', 'temp', 'gpu', 'mem'];
const manyEvents = {
  truncated: false,
  events: Array.from({ length: 30 }, (_, i) => ({
    kind: kinds[i % kinds.length],
    from: ago(0, 20 + i * 20),
    to: ago(0, 10 + i * 20),
    peak: [99, 88e6, 350e6, 91, 95, 90][i % 6],
    peakAt: ago(0, 15 + i * 20),
    top: { name: ['rustc.exe', 'System', 'bili-media.exe', 'rustc.exe', 'Steam.exe', 'Code.exe'][i % 6], share: 0.5, mean: 10 },
  })),
};
const steps = {
  about: 'The time range of the History page: the dropdown of quick ranges with keyboard selection, the custom range dialog, and the overview with a 30-day heat map and the event list; in the minimum window (640×480) the quick ranges, calendar and events stack downward and the dialog scrolls to show everything. Then, without changing the window size, at 100%, 150% and 125% interface scaling in turn, scrolls with `reveal` to the first event (anchor `history-event-first`), the last selectable day in the rightmost column (`history-day-right`) and today (`history-day-today`) and clicks each; the check field `history.pickerState` verifies that the range changes accordingly (the pending range `range`, the column of its first day in the calendar `column`, whether it waits for the last day `picking`, whether the overview is shown `overview`): clicking today ends the selection, the event list lists the events from the first day of the range, and at the next scale an event of today can still be clicked; when zoomed in, the seven calendar columns narrow equally. Finally restores 100%, clicks "Show 30-day overview and events" (`history-picker-overview`) to collapse the overview, and captures the dialog with only the calendar. The 62 days of hourly data and events are derived from the time of the mock snapshot and generated by fixtures/history-picker.mjs; do not edit this file by hand.',
  window: [1280, 900],
  steps: [
    // ui-shots waits for the instance to settle after each step; only the
    // theme switch waits for the system backdrop's transition.
    { control: { page: 'history', pointerOutside: true, preference: { 'history.overview': false } } },
    { control: { data: { historyDays, historyEvents } } },
    { control: { clickAnchor: 'history-range' }, inspect: 'layout', label: 'range-menu', capture: 'range-menu', expect: { 'history.ranges': 0 } },
    { crop: { from: 'range-menu', name: 'range-menu-crop', region: [0, 380, 260, 260], scale: 2 } },
    { control: { keys: ['down', 'down', 'down', 'down'] }, inspect: 'layout', label: 'range-keys', capture: 'range-keys', expect: { 'history.ranges': 4 } },
    { control: { keys: ['enter'] }, inspect: 'layout', label: 'picker', capture: 'picker',
      expect: { 'history.picker': true, 'history.ranges': null } },
    { control: { keys: ['escape'] }, inspect: 'layout', label: 'closed', expect: { 'history.picker': false } },
    { control: { preference: { 'history.overview': true } } },
    { control: { clickAnchor: 'history-range' } },
    { control: { keys: ['end', 'enter'] }, capture: 'overview' },
    { control: { data: { historyEvents: manyEvents } }, capture: 'overview-many' },
    { control: { theme: 'light' }, wait: 700, capture: 'overview-light' },
    // In the smallest window the ranges, the calendar and the events go one
    // under another, all of them in reach by scrolling the dialog.
    { probe: 'size 640 480', wait: 700, capture: 'overview-smallest' },
    { control: { wheel: { x: 150, y: 150, lines: -600 } }, capture: 'overview-smallest-end' },
    // There, and zoomed in, where the calendar's seven columns narrow alike:
    // the first event, the last day that can be chosen in the last column
    // and today take a click. Today, the second day, ends the range there; the events listed
    // are those from the range's first day, so the next scale's list holds
    // today's again.
    ...[100, 150, 125].flatMap((scale) => [
      ...(scale === 100 ? [] : [{ control: { uiScale: scale, pointerOutside: true }, capture: `overview-smallest-${scale}` }]),
      { control: { reveal: 'history-event-first' } },
      { control: { clickAnchor: 'history-event-first' }, inspect: 'layout', label: `event-${scale}`,
        expect: { 'history.pickerState.range': [NOW - 35 * MIN, NOW] } },
      { control: { reveal: 'history-day-right' } },
      { control: { clickAnchor: 'history-day-right' }, inspect: 'layout', label: `day-${scale}`,
        expect: { 'history.pickerState.column': 6, 'history.pickerState.picking': true } },
      { control: { reveal: 'history-day-today' } },
      { control: { clickAnchor: 'history-day-today' }, inspect: 'layout', label: `today-${scale}`,
        expect: { 'history.pickerState.column': 6, 'history.pickerState.picking': false } },
    ]),
    { control: { pointerOutside: true }, capture: 'overview-smallest-125-days' },
    // Folded there, without leaving the smallest window, the calendar alone.
    { control: { uiScale: 100, pointerOutside: true } },
    { control: { reveal: 'history-picker-overview' } },
    { control: { clickAnchor: 'history-picker-overview' }, inspect: 'layout', label: 'folded',
      expect: { 'history.picker': true, 'history.pickerState.overview': false } },
    { control: { wheel: { x: 150, y: 150, lines: 600 } } },
    { control: { pointerOutside: true }, inspect: 'layout', label: 'picker-smallest', capture: 'picker-smallest',
      expect: { 'history.picker': true } },
    { control: { wheel: { x: 150, y: 150, lines: -600 } }, capture: 'picker-smallest-end' },
  ],
};
const file = new URL('../steps/history-picker.json', import.meta.url);
const text = JSON.stringify(steps) + '\n';
const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
if (process.argv.includes('--check')) {
  if (current !== text) {
    console.error('history-picker.json differs from what history-picker.mjs writes');
    process.exit(1);
  }
  console.log('history-picker.json is up to date');
} else if (current !== text) {
  fs.writeFileSync(file, text);
  console.log(`history-picker.json: rewrote ${ts.length} hours`);
} else {
  console.log('history-picker.json: nothing to change');
}
