const KEY = 'habits-v1';
const app = document.getElementById('app');
let data = { habits: [], ticks: {} }, locked = false;

const valid = d => d && Array.isArray(d.habits) && d.ticks && typeof d.ticks === 'object' &&
  d.habits.every(h => h && typeof h.id === 'string' && typeof h.name === 'string');
try {
  const raw = localStorage.getItem(KEY);
  if (raw) { const d = JSON.parse(raw); if (!valid(d)) throw 0; data = d; }
} catch { locked = true; alert('Saved data could not be read. Nothing will be overwritten.'); }

function save() {
  if (locked) return;
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch { alert('Could not save. Check your phone’s storage.'); }
}

const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const today = () => add(new Date(), 0);
const state = (d, id) => data.ticks[key(d)]?.[id] || 0;
const MARK = ['', '✓', '✗'];
const sorted = () => [...data.habits].sort((a, b) => !!b.star - !!a.star);

let tab = 'day', day = today(), month = today(), lastToday = key(today());

function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}
const btn = (text, onclick, props = {}) => el('button', { textContent: text, onclick, ...props });

function streak(id) {
  let d = day, n = 0;
  if (!state(d, id)) d = add(d, -1); // an unmarked day doesn't break the streak yet
  while (state(d, id) === 1) { n++; d = add(d, -1); }
  return n;
}

function arrows(title, move, atEnd) {
  return el('div', { className: 'bar' },
    btn('‹', () => { move(-1); render(); }, { ariaLabel: 'Previous' }),
    el('h1', { textContent: title }),
    btn('›', () => { move(1); render(); }, { ariaLabel: 'Next', disabled: atEnd }));
}

function tip() {
  const stars = data.habits.filter(h => h.star);
  if (!stars.length) return 'Tip: star 3 focus habits in the Habits tab.';
  const count = h => [...Array(7)].filter((_, i) => state(add(today(), -i), h.id) === 1).length;
  const h = stars.reduce((a, b) => count(b) < count(a) ? b : a);
  return `Focus on “${h.name}”: ✓ ${count(h)} of the last 7 days.`;
}

function dayView() {
  const isToday = key(day) === key(today());
  const title = isToday ? 'Today' : day.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  app.append(arrows(title, n => day = add(day, n), isToday));
  if (!data.habits.length) {
    app.append(el('p', { textContent: 'No habits yet.' }),
      btn('Add your first habit', () => { tab = 'habits'; render(); }, { className: 'primary' }));
    return;
  }
  const done = data.habits.filter(h => state(day, h.id) === 1).length;
  app.append(el('div', { className: 'sum', textContent: `${done} of ${data.habits.length} done` }),
    el('p', { className: 'tip', textContent: tip() }));
  for (const h of sorted()) {
    const s = state(day, h.id);
    app.append(el('button', {
      className: `habit s${s}`,
      ariaLabel: `${h.name}: ${['empty', 'done', 'missed'][s]}`,
      onclick: () => {
        const t = data.ticks[key(day)] ||= {};
        const next = (s + 1) % 3;
        if (next) t[h.id] = next; else delete t[h.id];
        save(); render();
      }
    }, el('span', {}, (h.star ? '★ ' : '') + h.name, el('small', { textContent: `Streak: ${streak(h.id)}` })),
       el('span', { className: 'mark', textContent: MARK[s] })));
  }
}

function monthView() {
  const y = month.getFullYear(), m = month.getMonth(), now = today();
  app.append(arrows(month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
    n => month = new Date(y, m + n, 1), y === now.getFullYear() && m === now.getMonth()));
  if (!data.habits.length) return app.append(el('p', { textContent: 'Add habits to see your month.' }));
  const days = [...Array(new Date(y, m + 1, 0).getDate())].map((_, i) => new Date(y, m, i + 1));
  const cls = d => key(d) === key(now) ? 'now' : '';
  const head = el('tr', {}, el('th', { textContent: 'Habit' }),
    ...days.map(d => el('th', { textContent: d.getDate(), className: cls(d) })), el('th', { textContent: '✓' }));
  const rows = sorted().map(h => el('tr', {},
    el('th', { textContent: (h.star ? '★ ' : '') + h.name }),
    ...days.map(d => el('td', { textContent: MARK[state(d, h.id)], className: cls(d) })),
    el('td', { textContent: days.filter(d => state(d, h.id) === 1).length })));
  const box = el('div', { className: 'scroll' }, el('table', {}, el('thead', {}, head), el('tbody', {}, ...rows)));
  app.append(box);
  const cur = box.querySelector('thead .now');
  if (cur) box.scrollLeft = cur.offsetLeft - 180;
}

function habitsView() {
  const input = el('input', { placeholder: 'New habit', maxLength: 60, ariaLabel: 'New habit' });
  const create = () => {
    const name = input.value.trim();
    if (!name) return;
    data.habits.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, star: false });
    save(); render();
  };
  input.onkeydown = e => e.key === 'Enter' && create();
  app.append(el('h1', { textContent: 'Habits' }), el('p'),
    el('div', { className: 'row' }, input, btn('Add', create, { className: 'primary' })));
  for (const h of sorted()) {
    app.append(el('div', { className: 'row' },
      btn(h.star ? '★' : '☆', () => { h.star = !h.star; save(); render(); }, { ariaLabel: 'Star ' + h.name }),
      el('span', { textContent: h.name }),
      btn('Rename', () => {
        const name = prompt('Rename habit', h.name)?.trim();
        if (name) { h.name = name.slice(0, 60); save(); render(); }
      }),
      btn('Delete', () => {
        if (!confirm(`Delete “${h.name}” and all its history?`)) return;
        data.habits = data.habits.filter(x => x !== h);
        Object.values(data.ticks).forEach(t => delete t[h.id]);
        save(); render();
      })));
  }
  const text = el('textarea', { placeholder: 'Backup text appears here. To restore, paste it here.', ariaLabel: 'Backup text' });
  app.append(el('h2', { textContent: 'Backup and restore' }), text, el('div', { className: 'row' },
    btn('Back up', () => {
      text.value = JSON.stringify(data); text.select();
      navigator.clipboard?.writeText(text.value).then(() => alert('Backup copied.'), () => {});
    }),
    btn('Restore', () => {
      let d;
      try { d = JSON.parse(text.value); } catch {}
      if (!valid(d)) return alert('That is not a valid backup. Paste the whole text.');
      if (!confirm('Replace everything here with this backup?')) return;
      data = d; locked = false; save(); render();
    })));
}

function render() {
  app.replaceChildren();
  ({ day: dayView, month: monthView, habits: habitsView })[tab]();
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });

// Move to the new day if the app was left open past midnight
document.addEventListener('visibilitychange', () => {
  if (document.hidden || key(today()) === lastToday) return;
  if (key(day) === lastToday) day = month = today();
  lastToday = key(today()); render();
});

render();
navigator.serviceWorker?.register('sw.js');
navigator.storage?.persist?.();
