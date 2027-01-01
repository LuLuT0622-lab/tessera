/* Tessera — every day is a tile, a year becomes a mosaic.
 * 纯前端、零依赖。数据保存在 localStorage，可导出/导入 JSON 备份。
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'tessera.v1';
  const LEGACY_KEY = 'nianduka.v1';
  const APP_VERSION = '2.0.0';

  const ICONS = window.TESSERA_ICONS || {};
  const HABIT_ICONS = window.TESSERA_HABIT_ICONS || ['star'];
  const PALETTE = [
    '#34c759', '#00c7be', '#30b0c7', '#007aff', '#5856d6', '#af52de',
    '#ff2d55', '#ff3b30', '#ff9500', '#ffcc00', '#a2845e', '#8e8e93',
  ];
  const SUGGESTIONS = [
    { icon: 'footprints', name: '跑步', color: '#34c759' },
    { icon: 'book-open', name: '阅读', color: '#ff9500' },
    { icon: 'dumbbell', name: '健身', color: '#ff3b30' },
    { icon: 'flower-2', name: '冥想', color: '#af52de' },
    { icon: 'droplet', name: '喝水', color: '#30b0c7' },
    { icon: 'moon', name: '早睡', color: '#5856d6' },
    { icon: 'notebook-pen', name: '日记', color: '#a2845e' },
    { icon: 'languages', name: '英语', color: '#007aff' },
  ];
  // Map habits created with the old emoji version onto line icons.
  const EMOJI_MAP = {
    '🏃': 'footprints', '📖': 'book-open', '💪': 'dumbbell', '🧘': 'flower-2', '💧': 'droplet', '🥗': 'salad',
    '😴': 'moon', '✍️': 'pen-line', '🎸': 'guitar', '🎹': 'piano', '🎨': 'palette', '💻': 'laptop',
    '🚴': 'bike', '🏊': 'waves', '🧹': 'brush-cleaning', '🌱': 'sprout', '💊': 'pill', '🧠': 'brain',
    '🗣️': 'languages', '📝': 'notebook-pen', '🍎': 'apple', '🚭': 'cigarette-off', '☀️': 'sun', '⭐': 'star',
  };
  const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六'];

  /* ---------------- Utilities ---------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`; // m: 0-11
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const HEX_RE = /^#[0-9a-f]{6}$/i;
  const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
  const uid = () => 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const now = () => new Date();
  const todayKey = () => { const t = now(); return keyOf(t.getFullYear(), t.getMonth(), t.getDate()); };
  const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const fmtDay = (k) => { const d = parseKey(k); return `${d.getMonth() + 1}月${d.getDate()}日 周${WEEKDAY_NAMES[d.getDay()]}`; };
  const fmtDateTime = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

  function icon(name, cls = '') {
    return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.star || ''}</svg>`;
  }
  function inkFor(hex) {
    const n = parseInt(hex.slice(1), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2] > 0.45 ? 'rgba(0,0,0,.75)' : '#fff';
  }
  function wavePathV(x, amp, invert = false) {
    const a = invert ? -amp : amp;
    return `M${x},0 C${x - a},25 ${x + a},25 ${x},50 C${x - a},75 ${x + a},75 ${x},100 C${x - a},125 ${x + a},125 ${x},150 C${x - a},175 ${x + a},175 ${x},200 L100,200 L100,0 Z`;
  }
  function waveHTML(colors) {
    const n = colors.length;
    const amp = n === 2 ? 6 : Math.max(3, Math.round(10 / n));
    let layers = '';
    for (let i = 1; i < n; i++) {
      const x = (i / n) * 100;
      layers += `<svg class="wave-svg back" viewBox="0 0 100 200" preserveAspectRatio="none"><path d="${wavePathV(x - 2.6, amp * 0.85, true)}" fill="${colors[i]}" opacity="0.42"/></svg>`
        + `<svg class="wave-svg front" viewBox="0 0 100 200" preserveAspectRatio="none"><path d="${wavePathV(x, amp, false)}" fill="${colors[i]}"/></svg>`;
    }
    return `<span class="wave-bg" aria-hidden="true">${layers}</span>`;
  }
  function seasonOf(m) {
    if (m >= 2 && m <= 4) return 'spring';
    if (m >= 5 && m <= 7) return 'summer';
    if (m >= 8 && m <= 10) return 'autumn';
    return 'winter';
  }
  const tile = (h, size = '', solid = false) =>
    `<span class="tile ${size}${solid ? ' solid' : ''}" style="--c:${h.color};--ink:${inkFor(h.color)}">${icon(h.icon)}</span>`;
  const allTile = (size = '') => `<span class="tile ${size}">${icon('layout-grid')}</span>`;

  /* ---------------- Data ---------------- */
  function defaultData() {
    return {
      version: 2,
      habits: [],
      records: {},
      settings: { theme: 'system', weekStart: 1, seasonFx: true, locked: false, selected: 'all', lastBackupAt: null, backupSnoozeUntil: null, createdAt: Date.now() },
    };
  }

  function normalize(raw) {
    const base = defaultData();
    if (!raw || typeof raw !== 'object') return base;
    const out = { version: 2, habits: [], records: {}, settings: { ...base.settings, ...(raw.settings || {}) } };
    const seen = new Set();
    (Array.isArray(raw.habits) ? raw.habits : []).forEach((h) => {
      if (!h || h.id == null || seen.has(String(h.id))) return;
      const id = String(h.id);
      seen.add(id);
      const goal = Math.floor(Number(h.goal));
      let ic = HABIT_ICONS.includes(h.icon) ? h.icon : EMOJI_MAP[String(h.emoji || '').trim()] || 'star';
      out.habits.push({
        id,
        name: String(h.name || '未命名').trim().slice(0, 20) || '未命名',
        icon: ic,
        color: HEX_RE.test(h.color) ? h.color.toLowerCase() : PALETTE[0],
        goal: goal > 0 ? Math.min(goal, 9999) : null,
        createdAt: Number(h.createdAt) || Date.now(),
      });
    });
    const recs = raw.records || {};
    out.habits.forEach((h) => {
      const src = recs[h.id];
      const obj = {};
      if (Array.isArray(src)) src.forEach((k) => { if (DATE_RE.test(k)) obj[k] = 1; });
      else if (src && typeof src === 'object') Object.keys(src).forEach((k) => { if (src[k] && DATE_RE.test(k)) obj[k] = 1; });
      out.records[h.id] = obj;
    });
    const s = out.settings;
    if (!['system', 'light', 'dark'].includes(s.theme)) s.theme = 'system';
    s.weekStart = Number(s.weekStart) === 0 ? 0 : 1;
    s.seasonFx = s.seasonFx !== false;
    s.locked = !!s.locked;
    if (s.selected !== 'all' && !out.habits.some((h) => h.id === s.selected)) s.selected = 'all';
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
      return raw ? normalize(JSON.parse(raw)) : defaultData();
    } catch (e) {
      console.error('读取数据失败', e);
      return defaultData();
    }
  }
  let data = load();
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) { toast('保存失败'); }
  }

  const habitById = (id) => data.habits.find((h) => h.id === id);
  const isDone = (hid, k) => !!(data.records[hid] && data.records[hid][k]);
  const selected = () => { const s = data.settings.selected; return s !== 'all' && habitById(s) ? s : 'all'; };
  function monthlyCounts(hid, y) {
    const arr = new Array(12).fill(0);
    const prefix = y + '-';
    for (const k in data.records[hid] || {}) if (k.startsWith(prefix)) arr[+k.slice(5, 7) - 1]++;
    return arr;
  }
  function seriesFor(sel, y) {
    return sel === 'all'
      ? data.habits.reduce((acc, h) => monthlyCounts(h.id, y).map((v, i) => v + acc[i]), new Array(12).fill(0))
      : monthlyCounts(sel, y);
  }
  const totalRecords = () => data.habits.reduce((n, h) => n + Object.keys(data.records[h.id] || {}).length, 0);

  /* ---------------- UI state ---------------- */
  const ui = {
    mode: 'month', // 打开时总是月视图
    year: now().getFullYear(),
    month: now().getMonth(),
    editingId: null,
    editColor: PALETTE[0],
    editIcon: 'star',
    popKind: null,
    popDay: null,
    dragId: null,
  };
  let currentToday = todayKey();

  const el = {
    view: $('#view'),
    habitList: $('#habitList'),
    picker: $('#habitPicker'),
    period: $('#periodLabel'),
    modeSwitch: $('#modeSwitch'),
    lockBtn: $('#lockBtn'),
    themeBtn: $('#themeBtn'),
    installBtn: $('#installBtn'),
    banner: $('#backupBanner'),
    bannerText: $('#backupBannerText'),
    habitDialog: $('#habitDialog'),
    settingsDialog: $('#settingsDialog'),
    confirmDialog: $('#confirmDialog'),
    importFile: $('#importFile'),
    popover: $('#popover'),
    fx: $('#fx'),
    toast: $('#toast'),
  };

  const weekOrder = () => Array.from({ length: 7 }, (_, i) => (i + data.settings.weekStart) % 7);
  const monthOffset = (y, m) => (new Date(y, m, 1).getDay() - data.settings.weekStart + 7) % 7;
  const periodCount = (hid) => (ui.mode === 'month' ? monthlyCounts(hid, ui.year)[ui.month] : sum(monthlyCounts(hid, ui.year)));

  /* ---------------- Rendering ---------------- */
  function renderAll(anim) {
    applyTheme();
    renderSidebar();
    renderPicker();
    renderHeader();
    renderView(anim);
    renderBanner();
  }

  function renderHeader() {
    el.period.textContent = ui.mode === 'month' ? `${ui.year}年${ui.month + 1}月` : `${ui.year}`;
    el.modeSwitch.dataset.mode = ui.mode;
    $$('button', el.modeSwitch).forEach((b) => b.classList.toggle('on', b.dataset.mode === ui.mode));
  }

  function renderSidebar() {
    const sel = selected();
    if (!data.habits.length) { el.habitList.innerHTML = ''; return; }
    el.habitList.innerHTML =
      `<button class="habit-item all${sel === 'all' ? ' active' : ''}" data-habit="all">${allTile()}<span class="hi-name">全部</span></button>`
      + data.habits.map((h) => `<button class="habit-item${sel === h.id ? ' active' : ''}" data-habit="${h.id}" draggable="true" style="--c:${h.color}" title="${esc(h.name)}">`
        + `${tile(h)}<span class="hi-name">${esc(h.name)}</span><span class="hi-count">${periodCount(h.id)}</span></button>`).join('');
  }

  function renderPicker() {
    const h = habitById(selected());
    el.picker.innerHTML = h
      ? `${tile(h)}<span class="hp-name">${esc(h.name)}</span>${icon('chevron-down', 'chev')}`
      : `${allTile()}<span class="hp-name">全部</span>${icon('chevron-down', 'chev')}`;
  }

  function renderView(anim) {
    if (!data.habits.length) {
      el.view.innerHTML = emptyHTML();
    } else {
      const sel = selected();
      el.view.innerHTML = headHTML(sel) + statsHTML(sel) + (ui.mode === 'month' ? monthHTML(sel) : yearHTML(sel));
    }
    if (anim) {
      el.view.classList.remove('enter-fade', 'enter-left', 'enter-right');
      void el.view.offsetWidth;
      el.view.classList.add('enter-' + anim);
    }
  }

  function headHTML(sel) {
    if (sel === 'all') return `<div class="view-head">${allTile('md')}<h1>全部</h1></div>`;
    const h = habitById(sel);
    return `<div class="view-head">${tile(h, 'md')}<h1>${esc(h.name)}</h1><button class="icon-btn" data-action="edit-habit" data-id="${h.id}" aria-label="编辑">${icon('pencil')}</button></div>`;
  }

  /* ----- Stat strip ----- */
  function stat(label, value, opts = {}) {
    return `<div class="stat panel"${opts.color ? ` style="--c:${opts.color}"` : ''}>
      <div class="stat-line"><span class="stat-label">${label}</span>${opts.badge || ''}</div>
      <span class="stat-num${opts.tint ? ' tint' : ''}"${opts.bump ? ' data-bump' : ''}>${value}</span>${opts.extra || ''}</div>`;
  }

  function goalStat(h, total) {
    if (!h.goal) return '';
    const pct = Math.min(100, (total / h.goal) * 100);
    const badge = total >= h.goal
      ? `<span class="badge up">达成 ✓</span>`
      : `<span class="badge neutral">${Math.floor(pct)}%</span>`;
    return stat('年度目标', `${total}<small>/ ${h.goal}</small>`, {
      color: h.color, badge,
      extra: `<div class="progress"><span style="width:${pct.toFixed(2)}%"></span></div>`,
    });
  }

  function statsHTML(sel) {
    if (sel === 'all') return '';
    const y = ui.year;
    const series = seriesFor(sel, y);
    const yearTotal = sum(series);
    const h = habitById(sel);
    let html = '';
    if (ui.mode === 'month') {
      html += stat('本月', series[ui.month], { color: h.color, tint: true, bump: true });
      html += stat(`${y} 全年`, yearTotal);
      html += goalStat(h, yearTotal);
    } else {
      const best = yearTotal ? series.indexOf(Math.max(...series)) : -1;
      html += stat(`${y} 全年`, yearTotal, { color: h.color, tint: true, bump: true });
      html += goalStat(h, yearTotal);
      html += stat('最佳月份', best >= 0 ? `${best + 1}<small>月 · ${series[best]} 次</small>` : '—');
    }
    return `<div class="stats-strip">${html}</div>`;
  }

  /* ----- Day cells ----- */
  function dayCell(k, d, sel, kind) {
    const future = k > currentToday;
    let cls = `day ${kind}`, style = '', inner = `<span class="num">${d}</span>`, title = fmtDay(k);
    if (sel === 'all') {
      const done = data.habits.filter((h) => isDone(h.id, k));
      if (done.length === 1) {
        title += ' · ' + done[0].name;
        cls += ' done';
        style = `--fill:${done[0].color};--ink:${inkFor(done[0].color)}`;
      } else if (done.length > 1) {
        title += ' · ' + done.map((h) => h.name).join('、');
        cls += ' done multi';
        style = `--fill:${done[0].color};--ink:${kind === 'big' ? inkFor(done[0].color) : '#fff'}`;
        inner += waveHTML(done.map((h) => h.color));
      }
    } else if (isDone(sel, k)) {
      const h = habitById(sel);
      cls += ' done';
      style = `--fill:${h.color};--ink:${inkFor(h.color)}`;
    }
    if (k === currentToday) cls += ' today';
    if (future) cls += ' future';
    return `<button class="${cls}" data-date="${k}" style="${style}" title="${esc(title)}"${future ? ' disabled' : ''}>${inner}</button>`;
  }

  function monthHTML(sel) {
    const y = ui.year, m = ui.month;
    const wd = weekOrder().map((i) => `<span class="${i === 0 || i === 6 ? 'we' : ''}">${WEEKDAY_NAMES[i]}</span>`).join('');
    let cells = '';
    for (let i = 0; i < monthOffset(y, m); i++) cells += '<span></span>';
    for (let d = 1; d <= daysInMonth(y, m); d++) cells += dayCell(keyOf(y, m, d), d, sel, 'big');
    return `<section class="panel month-card"><div class="weekdays">${wd}</div><div class="month-grid">${cells}</div></section>`;
  }

  function yearHTML(sel) {
    const y = ui.year, t = now();
    const counts = seriesFor(sel, y);
    const labels = weekOrder().map((i) => `<span>${WEEKDAY_NAMES[i]}</span>`).join('');
    let grid = '';
    for (let m = 0; m < 12; m++) {
      const cur = y === t.getFullYear() && m === t.getMonth();
      const countTag = sel === 'all' ? '' : `<span class="mini-count">${counts[m] || ''}</span>`;
      grid += `<div class="mini-month${cur ? ' current' : ''}"><button class="mini-title" data-goto-month="${m}"><span>${m + 1}月</span>${countTag}</button>`
        + `<div class="mini-week">${labels}</div><div class="mini-days">`;
      for (let i = 0; i < monthOffset(y, m); i++) grid += '<span></span>';
      for (let d = 1; d <= daysInMonth(y, m); d++) grid += dayCell(keyOf(y, m, d), d, sel, 'mini');
      grid += '</div></div>';
    }
    if (sel === 'all') {
      const rows = data.habits.map((h) => ({ h, n: sum(monthlyCounts(h.id, y)) })).sort((a, b) => b.n - a.n);
      const strip = `<section class="rank-strip">${rows.map(({ h, n }) => {
        const pct = h.goal ? Math.min(100, (n / h.goal) * 100) : null;
        return `<button class="panel rank-card-item" data-habit="${h.id}" style="--c:${h.color}">${tile(h)}<span class="rr-name">${esc(h.name)}</span>`
          + `<span class="rr-count">${n}${h.goal ? `<small> / ${h.goal}</small>` : ''}</span>`
          + `${pct != null ? `<span class="progress"><span style="width:${pct.toFixed(2)}%"></span></span>` : ''}</button>`;
      }).join('')}</section>`;
      return `${strip}<section class="panel year-card"><div class="year-grid">${grid}</div></section>`;
    }
    return `<section class="panel year-card"><div class="year-grid">${grid}</div></section>`;
  }

  function emptyHTML() {
    return `<section class="panel empty"><h2>添加第一个习惯</h2>
      <div class="suggestions">${SUGGESTIONS.map((s, i) => `<button class="suggestion" style="--c:${s.color}" data-suggest="${i}">${tile(s, 'md')}<span>${s.name}</span></button>`).join('')}</div>
      <button class="btn primary" data-action="add-habit">自定义</button></section>`;
  }

  function renderBanner() {
    const s = data.settings, t = Date.now();
    let show = false, days = 0;
    if (totalRecords() >= 5 && !(s.backupSnoozeUntil && t < s.backupSnoozeUntil)) {
      days = Math.floor((t - (s.lastBackupAt || s.createdAt || t)) / 86400000);
      show = s.lastBackupAt ? days >= 30 : days >= 14;
    }
    el.banner.hidden = !show;
    if (show) el.bannerText.textContent = s.lastBackupAt ? `已 ${days} 天未备份` : '还没有备份过数据';
  }

  /* ---------------- Theme & Seasons ---------------- */
  const darkMQ = window.matchMedia('(prefers-color-scheme: dark)');
  const resolvedTheme = () => (data.settings.theme === 'system' ? (darkMQ.matches ? 'dark' : 'light') : data.settings.theme);
  function syncSeason() {
    if (!window.TesseraSeasons) return;
    const m = ui.mode === 'month' ? ui.month : now().getMonth();
    window.TesseraSeasons.set({ season: seasonOf(m), theme: resolvedTheme(), enabled: data.settings.seasonFx });
  }
  function applyLock() {
    const locked = !!data.settings.locked;
    document.documentElement.dataset.locked = locked ? '1' : '0';
    el.lockBtn.innerHTML = icon(locked ? 'lock' : 'lock-open');
    el.lockBtn.classList.toggle('locked', locked);
    el.lockBtn.setAttribute('aria-pressed', String(locked));
    el.lockBtn.title = locked ? '已锁定（点击解锁）' : '锁定打卡（防误触）';
  }
  function nudgeLock() {
    el.lockBtn.classList.remove('shake');
    void el.lockBtn.offsetWidth;
    el.lockBtn.classList.add('shake');
    toast('已锁定，点击右上角小锁解锁');
  }
  function toggleLock() {
    data.settings.locked = !data.settings.locked;
    save();
    if (data.settings.locked) closePopover();
    applyLock();
    toast(data.settings.locked ? '已锁定，防止误触' : '已解锁');
  }
  function applyTheme() {
    const r = resolvedTheme();
    document.documentElement.dataset.theme = r;
    $('#themeColor').setAttribute('content', r === 'dark' ? '#111114' : '#f5f2eb');
    el.themeBtn.innerHTML = icon(r === 'dark' ? 'moon' : 'sun');
    $$('#weekSeg button').forEach((b) => b.classList.toggle('on', Number(b.dataset.week) === data.settings.weekStart));
    $$('#seasonSeg button').forEach((b) => b.classList.toggle('on', (b.dataset.seasonFx === '1') === data.settings.seasonFx));
    applyLock();
    syncSeason();
  }
  darkMQ.addEventListener('change', () => { if (data.settings.theme === 'system') applyTheme(); });

  /* ---------------- Effects ---------------- */
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function centerOf(node) { const r = node.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }

  /** Ring + particle burst at (x, y). */
  function burst(x, y, color, scale = 1) {
    if (reduceMotion.matches || !el.fx.animate) return;
    const ring = document.createElement('span');
    const r = 20 * scale;
    ring.className = 'ring';
    ring.style.cssText = `--c:${color};width:${r * 2}px;height:${r * 2}px;transform:translate(${x - r}px,${y - r}px)`;
    el.fx.appendChild(ring);
    ring.animate(
      [{ transform: `translate(${x - r}px,${y - r}px) scale(.3)`, opacity: 0.9 }, { transform: `translate(${x - r}px,${y - r}px) scale(2)`, opacity: 0 }],
      { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)' }
    ).onfinish = () => ring.remove();

    const n = Math.round(14 * scale);
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      const size = (4 + Math.random() * 5) * Math.sqrt(scale);
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const dist = (26 + Math.random() * 34) * scale;
      const c = i % 3 === 0 ? `color-mix(in srgb, ${color} 50%, white)` : color;
      p.className = 'pt' + (i % 2 ? ' round' : '');
      p.style.cssText = `--c:${c};width:${size}px;height:${size}px`;
      el.fx.appendChild(p);
      const x0 = x - size / 2, y0 = y - size / 2;
      p.animate(
        [
          { transform: `translate(${x0}px,${y0}px) rotate(0deg) scale(1)`, opacity: 1 },
          { transform: `translate(${x0 + Math.cos(a) * dist}px,${y0 + Math.sin(a) * dist}px) rotate(${Math.random() * 360}deg) scale(.2)`, opacity: 0 },
        ],
        { duration: 550 + Math.random() * 300, easing: 'cubic-bezier(.15,.75,.3,1)' }
      ).onfinish = () => p.remove();
    }
    if (navigator.vibrate) navigator.vibrate(8);
  }

  /** Full-screen confetti when a yearly goal is reached. */
  function celebrate(color) {
    if (reduceMotion.matches || !el.fx.animate) return;
    const W = innerWidth, H = innerHeight;
    const colors = [color, '#34c759', '#007aff', '#ff9500', '#ff2d55', '#ffcc00', '#af52de'];
    for (let i = 0; i < 90; i++) {
      const p = document.createElement('span');
      const w = 6 + Math.random() * 6, h = w * (0.5 + Math.random());
      p.className = 'pt';
      p.style.cssText = `--c:${colors[i % colors.length]};width:${w}px;height:${h}px`;
      el.fx.appendChild(p);
      const x0 = W / 2, y0 = H * 0.4;
      const a = Math.random() * Math.PI * 2;
      const v = 120 + Math.random() * 260;
      const dx = Math.cos(a) * v, dy = Math.sin(a) * v - 120;
      p.animate(
        [
          { transform: `translate(${x0}px,${y0}px) rotate(0)`, opacity: 1 },
          { transform: `translate(${x0 + dx}px,${y0 + dy}px) rotate(${Math.random() * 540}deg)`, opacity: 1, offset: 0.45 },
          { transform: `translate(${x0 + dx * 1.3}px,${y0 + dy + H * 0.55}px) rotate(${Math.random() * 900}deg)`, opacity: 0 },
        ],
        { duration: 1600 + Math.random() * 900, easing: 'cubic-bezier(.2,.6,.4,1)' }
      ).onfinish = () => p.remove();
    }
  }

  function bumpStats() {
    $$('[data-bump]', el.view).forEach((n) => { n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); });
  }

  /* ---------------- Actions ---------------- */
  function selectHabit(id) {
    if (selected() === id && data.settings.selected === id) return;
    data.settings.selected = id;
    save();
    renderSidebar();
    renderPicker();
    renderView('fade');
  }

  function toggle(hid, k) {
    const h = habitById(hid);
    if (data.settings.locked || k > currentToday || !h) return;
    const rec = (data.records[hid] = data.records[hid] || {});
    const added = !rec[k];
    if (added) rec[k] = 1; else delete rec[k];
    save();
    renderSidebar();
    renderView();
    renderBanner();
    const cell = el.view.querySelector(`[data-date="${k}"]`);
    if (cell) {
      cell.classList.add(added ? 'pop' : 'unpop');
      if (added) {
        const [x, y] = centerOf(cell);
        burst(x, y, h.color, cell.classList.contains('mini') ? 0.6 : 1.15);
      }
    }
    bumpStats();
    if (added && h.goal && sum(monthlyCounts(hid, Number(k.slice(0, 4)))) === h.goal) {
      setTimeout(() => celebrate(h.color), 180);
      toast(`${h.name} · ${k.slice(0, 4)} 年度目标达成`);
    }
    return added;
  }

  function onDayClick(k, cell) {
    if (k > currentToday) return;
    if (data.settings.locked) { nudgeLock(); return; }
    const sel = selected();
    if (sel !== 'all') return toggle(sel, k);
    if (data.habits.length === 1) return toggle(data.habits[0].id, k);
    openDayPopover(cell, k);
  }

  function setMode(mode) {
    if (ui.mode === mode) return;
    ui.mode = mode;
    closePopover();
    renderSidebar();
    renderHeader();
    renderView('fade');
    syncSeason();
  }
  function goToMonth(m) {
    ui.month = m;
    ui.mode = 'month';
    closePopover();
    renderSidebar();
    renderHeader();
    renderView('fade');
    syncSeason();
  }
  function step(dir) {
    closePopover();
    if (ui.mode === 'year') ui.year += dir;
    else {
      ui.month += dir;
      if (ui.month < 0) { ui.month = 11; ui.year--; }
      if (ui.month > 11) { ui.month = 0; ui.year++; }
    }
    renderSidebar();
    renderHeader();
    renderView(dir < 0 ? 'left' : 'right');
    syncSeason();
  }
  function goToday() {
    const t = now();
    const same = ui.year === t.getFullYear() && (ui.mode === 'year' || ui.month === t.getMonth());
    ui.year = t.getFullYear();
    ui.month = t.getMonth();
    closePopover();
    renderSidebar();
    renderHeader();
    if (!same) renderView('fade');
    syncSeason();
    const cell = el.view.querySelector(`[data-date="${currentToday}"]`);
    if (cell) {
      cell.classList.remove('flash'); void cell.offsetWidth; cell.classList.add('flash');
      cell.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  /* ---------------- Popover ---------------- */
  function openPopover(anchor, html, kind) {
    const p = el.popover;
    p.innerHTML = html;
    p.hidden = false;
    ui.popKind = kind;
    const r = anchor.getBoundingClientRect();
    const pw = p.offsetWidth, ph = p.offsetHeight;
    const left = clamp(r.left + r.width / 2 - pw / 2, 8, innerWidth - pw - 8);
    let top = r.bottom + 8, below = true;
    if (top + ph > innerHeight - 8) { top = r.top - ph - 8; below = false; }
    p.style.left = `${left}px`;
    p.style.top = `${Math.max(8, top)}px`;
    p.style.setProperty('--ox', `${r.left + r.width / 2 - left}px`);
    p.style.setProperty('--oy', below ? '0%' : '100%');
    p.style.animation = 'none'; void p.offsetWidth; p.style.animation = '';
  }
  function closePopover() {
    el.popover.hidden = true;
    ui.popKind = null;
    ui.popDay = null;
  }

  function dayPopoverHTML(k) {
    return `<div class="pop-title">${fmtDay(k)}</div>` + data.habits.map((h) =>
      `<button class="pop-item${isDone(h.id, k) ? ' on' : ''}" data-toggle-habit="${h.id}" style="--c:${h.color};--ink:${inkFor(h.color)}">`
      + `${tile(h)}<span class="pi-name">${esc(h.name)}</span><span class="check">${icon('check')}</span></button>`).join('');
  }
  function openDayPopover(cell, k) {
    ui.popDay = k;
    openPopover(cell, dayPopoverHTML(k), 'day');
  }
  function openPickerPopover() {
    const sel = selected();
    const html = `<button class="pop-item${sel === 'all' ? ' active' : ''}" data-pick="all">${allTile()}<span class="pi-name">全部</span></button>`
      + data.habits.map((h) => `<button class="pop-item${sel === h.id ? ' active' : ''}" data-pick="${h.id}" style="--c:${h.color}">${tile(h)}<span class="pi-name">${esc(h.name)}</span></button>`).join('')
      + `<div class="pop-sep"></div><button class="pop-item" data-pick="__add"><span class="tile">${icon('plus')}</span><span class="pi-name">新建事项</span></button>`;
    openPopover(el.picker, html, 'picker');
  }

  /* ---------------- Habit dialog ---------------- */
  function openHabitDialog(id = null) {
    closePopover();
    const h = id ? habitById(id) : null;
    const used = new Set(data.habits.map((x) => x.color));
    ui.editingId = h ? h.id : null;
    ui.editColor = h ? h.color : PALETTE.find((c) => !used.has(c)) || PALETTE[0];
    ui.editIcon = h ? h.icon : HABIT_ICONS[data.habits.length % HABIT_ICONS.length];
    $('#hfName').value = h ? h.name : '';
    $('#hfGoal').value = h && h.goal ? h.goal : '';
    $('#hfDelete').hidden = !h;
    $('#iconGrid').innerHTML = HABIT_ICONS.map((n) => `<button type="button" data-icon-pick="${n}" aria-label="${n}">${icon(n)}</button>`).join('');
    renderColorGrid();
    updatePreview();
    el.habitDialog.showModal();
    const selBtn = $('#iconGrid .sel');
    if (selBtn) selBtn.scrollIntoView({ block: 'nearest' });
    setTimeout(() => $('#hfName').focus(), 40);
  }
  function renderColorGrid() {
    const custom = !PALETTE.includes(ui.editColor);
    $('#colorGrid').innerHTML = PALETTE.map((c) => `<button type="button" class="swatch${c === ui.editColor ? ' sel' : ''}" style="--c:${c}" data-color="${c}" aria-label="${c}"></button>`).join('')
      + `<label class="swatch custom${custom ? ' sel' : ''}" style="--c:${custom ? ui.editColor : 'transparent'}"><input type="color" id="hfColor" value="${ui.editColor}"></label>`;
  }
  function updatePreview(bounce) {
    const t = $('#hpTile');
    t.style.setProperty('--c', ui.editColor);
    t.style.setProperty('--ink', inkFor(ui.editColor));
    t.classList.add('solid');
    t.innerHTML = icon(ui.editIcon);
    if (bounce) { t.classList.remove('bounce'); void t.offsetWidth; t.classList.add('bounce'); }
    $$('#iconGrid button').forEach((b) => {
      const on = b.dataset.iconPick === ui.editIcon;
      b.classList.toggle('sel', on);
      b.style.setProperty('--c', ui.editColor);
      b.style.setProperty('--ink', inkFor(ui.editColor));
    });
  }
  function submitHabit(e) {
    e.preventDefault();
    const input = $('#hfName');
    const name = input.value.trim().slice(0, 20);
    if (!name) {
      input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake');
      input.focus();
      return;
    }
    const g = Math.floor(Number($('#hfGoal').value));
    const goal = g > 0 ? Math.min(g, 9999) : null;
    if (ui.editingId) {
      Object.assign(habitById(ui.editingId), { name, icon: ui.editIcon, color: ui.editColor, goal });
    } else {
      const h = { id: uid(), name, icon: ui.editIcon, color: ui.editColor, goal, createdAt: Date.now() };
      data.habits.push(h);
      data.records[h.id] = {};
      data.settings.selected = h.id;
    }
    save();
    el.habitDialog.close();
    renderAll('fade');
  }
  async function deleteHabit() {
    const h = habitById(ui.editingId);
    if (!h) return;
    const n = Object.keys(data.records[h.id] || {}).length;
    const ok = await confirmBox({
      title: `删除「${h.name}」？`,
      message: `${n} 条打卡记录将一并删除。`,
      buttons: [{ label: '取消', value: false }, { label: '删除', value: true, kind: 'danger solid' }],
    });
    if (!ok) return;
    data.habits = data.habits.filter((x) => x.id !== h.id);
    delete data.records[h.id];
    if (data.settings.selected === h.id) data.settings.selected = 'all';
    save();
    el.habitDialog.close();
    renderAll('fade');
  }
  function quickAdd(s) {
    const h = { id: uid(), name: s.name, icon: s.icon, color: s.color, goal: null, createdAt: Date.now() };
    data.habits.push(h);
    data.records[h.id] = {};
    data.settings.selected = h.id;
    save();
    renderAll('fade');
  }

  /* ---------------- Confirm ---------------- */
  function confirmBox({ title, message, buttons }) {
    return new Promise((resolve) => {
      const d = el.confirmDialog;
      d.innerHTML = `<div class="dialog-body"><h3>${esc(title)}</h3>${message ? `<p>${esc(message)}</p>` : ''}
        <div class="dialog-actions">${buttons.map((b, i) => `<button class="btn ${b.kind || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div></div>`;
      let done = false;
      const finish = (v) => { if (done) return; done = true; if (d.open) d.close(); resolve(v); };
      d.onclick = (e) => {
        if (e.target === d) return finish(null);
        const b = e.target.closest('[data-i]');
        if (b) finish(buttons[+b.dataset.i].value);
      };
      d.oncancel = () => finish(null);
      d.showModal();
      const last = d.querySelector('[data-i]:last-child');
      if (last) last.focus();
    });
  }

  /* ---------------- Backup ---------------- */
  function exportData() {
    const payload = {
      app: 'tessera',
      version: 2,
      exportedAt: new Date().toISOString(),
      habits: data.habits,
      records: Object.fromEntries(data.habits.map((h) => [h.id, Object.keys(data.records[h.id] || {}).sort()])),
      settings: { weekStart: data.settings.weekStart, seasonFx: data.settings.seasonFx },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    const t = now();
    a.href = URL.createObjectURL(blob);
    a.download = `tessera-backup-${t.getFullYear()}${pad(t.getMonth() + 1)}${pad(t.getDate())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    data.settings.lastBackupAt = Date.now();
    data.settings.backupSnoozeUntil = null;
    save();
    renderBanner();
    renderSettings();
    toast('已导出备份');
  }
  async function importFile(file) {
    let parsed;
    try { parsed = JSON.parse(await file.text()); } catch (e) { toast('文件格式不正确'); return; }
    if (!parsed || !Array.isArray(parsed.habits)) { toast('文件中没有打卡数据'); return; }
    const incoming = normalize({ habits: parsed.habits, records: parsed.records, settings: parsed.settings });
    const nRec = incoming.habits.reduce((n, h) => n + Object.keys(incoming.records[h.id]).length, 0);
    const choice = await confirmBox({
      title: '导入备份',
      message: `${incoming.habits.length} 个事项 · ${nRec} 条记录`,
      buttons: [{ label: '取消', value: null }, { label: '覆盖', value: 'replace', kind: 'danger' }, { label: '合并', value: 'merge', kind: 'primary' }],
    });
    if (!choice) return;
    if (choice === 'replace') {
      data.habits = incoming.habits;
      data.records = incoming.records;
      data.settings.selected = 'all';
      if (parsed.settings && typeof parsed.settings.seasonFx === 'boolean') data.settings.seasonFx = parsed.settings.seasonFx;
    } else {
      incoming.habits.forEach((h) => {
        if (!habitById(h.id)) { data.habits.push(h); data.records[h.id] = {}; }
        Object.assign(data.records[h.id], incoming.records[h.id]);
      });
    }
    save();
    el.settingsDialog.close();
    renderAll('fade');
    toast(choice === 'replace' ? '已覆盖' : '已合并');
  }
  async function resetAll() {
    const ok = await confirmBox({
      title: '清空所有数据？',
      message: '此操作无法恢复。',
      buttons: [{ label: '取消', value: false }, { label: '清空', value: true, kind: 'danger solid' }],
    });
    if (!ok) return;
    const keep = { theme: data.settings.theme, weekStart: data.settings.weekStart, seasonFx: data.settings.seasonFx, locked: false };
    data = defaultData();
    Object.assign(data.settings, keep);
    save();
    el.settingsDialog.close();
    ui.mode = 'month';
    renderAll('fade');
  }
  function renderSettings() {
    const s = data.settings;
    $('#lastBackupText').textContent = s.lastBackupAt ? `上次 ${fmtDateTime(s.lastBackupAt)}` : '';
    applyTheme();
  }

  /* ---------------- Toast ---------------- */
  let toastTimer = null;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2000);
  }

  /* ---------------- Events ---------------- */
  el.view.addEventListener('click', (e) => {
    const day = e.target.closest('[data-date]');
    if (day && !day.disabled) return onDayClick(day.dataset.date, day);
    const gm = e.target.closest('[data-goto-month]');
    if (gm) return goToMonth(Number(gm.dataset.gotoMonth));
    const hab = e.target.closest('[data-habit]');
    if (hab) return selectHabit(hab.dataset.habit);
    const sug = e.target.closest('[data-suggest]');
    if (sug) return quickAdd(SUGGESTIONS[Number(sug.dataset.suggest)]);
    const act = e.target.closest('[data-action]');
    if (act && act.dataset.action === 'add-habit') return openHabitDialog();
    if (act && act.dataset.action === 'edit-habit') return openHabitDialog(act.dataset.id);
  });

  // Sidebar
  $('.sidebar').addEventListener('click', (e) => {
    if (e.target.closest('[data-action="add-habit"]')) return openHabitDialog();
    const item = e.target.closest('[data-habit]');
    if (item) selectHabit(item.dataset.habit);
  });
  el.habitList.addEventListener('dblclick', (e) => {
    const item = e.target.closest('[data-habit]');
    if (item && item.dataset.habit !== 'all') openHabitDialog(item.dataset.habit);
  });
  el.habitList.addEventListener('contextmenu', (e) => {
    const item = e.target.closest('[data-habit]');
    if (item && item.dataset.habit !== 'all') { e.preventDefault(); openHabitDialog(item.dataset.habit); }
  });
  // Drag to reorder
  const clearDrop = () => $$('.drop-before, .drop-after', el.habitList).forEach((n) => n.classList.remove('drop-before', 'drop-after'));
  el.habitList.addEventListener('dragstart', (e) => {
    const item = e.target.closest('[data-habit]');
    if (!item || item.dataset.habit === 'all') return;
    ui.dragId = item.dataset.habit;
    item.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', ui.dragId);
  });
  el.habitList.addEventListener('dragover', (e) => {
    if (!ui.dragId) return;
    const item = e.target.closest('[data-habit]');
    if (!item || item.dataset.habit === 'all' || item.dataset.habit === ui.dragId) return;
    e.preventDefault();
    clearDrop();
    const r = item.getBoundingClientRect();
    item.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
  });
  el.habitList.addEventListener('drop', (e) => {
    if (!ui.dragId) return;
    e.preventDefault();
    const item = e.target.closest('[data-habit]');
    if (item && item.dataset.habit !== 'all' && item.dataset.habit !== ui.dragId) {
      const after = item.classList.contains('drop-after');
      const [moved] = data.habits.splice(data.habits.findIndex((h) => h.id === ui.dragId), 1);
      const to = data.habits.findIndex((h) => h.id === item.dataset.habit);
      data.habits.splice(after ? to + 1 : to, 0, moved);
      save();
    }
  });
  el.habitList.addEventListener('dragend', () => {
    ui.dragId = null;
    clearDrop();
    renderSidebar();
    renderView();
  });

  // Header
  $('#prevBtn').addEventListener('click', () => step(-1));
  $('#nextBtn').addEventListener('click', () => step(1));
  $('#todayBtn').addEventListener('click', goToday);
  el.modeSwitch.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (b) setMode(b.dataset.mode);
  });
  el.lockBtn.addEventListener('click', toggleLock);
  el.themeBtn.addEventListener('click', () => {
    data.settings.theme = resolvedTheme() === 'dark' ? 'light' : 'dark';
    save();
    el.themeBtn.classList.add('spin');
    setTimeout(() => { applyTheme(); el.themeBtn.classList.remove('spin'); }, 160);
  });
  $('#settingsBtn').addEventListener('click', () => { closePopover(); renderSettings(); el.settingsDialog.showModal(); });
  el.picker.addEventListener('click', () => {
    if (ui.popKind === 'picker') closePopover(); else openPickerPopover();
  });

  // Banner
  el.banner.addEventListener('click', (e) => {
    const a = e.target.closest('[data-action]');
    if (!a) return;
    if (a.dataset.action === 'export') exportData();
    if (a.dataset.action === 'snooze-backup') {
      data.settings.backupSnoozeUntil = Date.now() + 7 * 86400000;
      save();
      renderBanner();
    }
  });

  // Popover
  el.popover.addEventListener('click', (e) => {
    const tg = e.target.closest('[data-toggle-habit]');
    if (tg && ui.popDay) {
      const hid = tg.dataset.toggleHabit;
      const added = toggle(hid, ui.popDay);
      el.popover.innerHTML = dayPopoverHTML(ui.popDay);
      if (added) {
        const chk = el.popover.querySelector(`[data-toggle-habit="${hid}"] .check`);
        if (chk) { const [x, y] = centerOf(chk); burst(x, y, habitById(hid).color, 0.55); }
      }
      return;
    }
    const pk = e.target.closest('[data-pick]');
    if (pk) {
      closePopover();
      if (pk.dataset.pick === '__add') openHabitDialog(); else selectHabit(pk.dataset.pick);
    }
  });
  document.addEventListener('pointerdown', (e) => {
    if (el.popover.hidden || el.popover.contains(e.target) || e.target.closest('#habitPicker')) return;
    closePopover();
  }, true);
  window.addEventListener('resize', closePopover);
  window.addEventListener('scroll', () => { if (ui.popKind === 'day') closePopover(); }, { passive: true });

  // Habit dialog
  $('#habitForm').addEventListener('submit', submitHabit);
  $('#hfDelete').addEventListener('click', deleteHabit);
  $('#iconGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-icon-pick]');
    if (!b) return;
    ui.editIcon = b.dataset.iconPick;
    updatePreview(true);
  });
  $('#colorGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-color]');
    if (!b) return;
    ui.editColor = b.dataset.color;
    renderColorGrid();
    updatePreview(true);
  });
  $('#colorGrid').addEventListener('input', (e) => {
    if (e.target.id !== 'hfColor') return;
    ui.editColor = e.target.value.toLowerCase();
    const label = e.target.parentElement;
    label.style.setProperty('--c', ui.editColor);
    $$('#colorGrid .swatch').forEach((s) => s.classList.toggle('sel', s === label));
    updatePreview();
  });

  // Settings
  el.settingsDialog.addEventListener('click', (e) => {
    const wk = e.target.closest('[data-week]');
    if (wk) { data.settings.weekStart = Number(wk.dataset.week); save(); renderAll(); return; }
    const sx = e.target.closest('[data-season-fx]');
    if (sx) { data.settings.seasonFx = sx.dataset.seasonFx === '1'; save(); applyTheme(); return; }
    const a = e.target.closest('[data-action]');
    if (!a) return;
    if (a.dataset.action === 'export') exportData();
    if (a.dataset.action === 'import') el.importFile.click();
    if (a.dataset.action === 'reset-all') resetAll();
  });
  el.importFile.addEventListener('change', () => {
    const f = el.importFile.files[0];
    el.importFile.value = '';
    if (f) importFile(f);
  });

  [el.habitDialog, el.settingsDialog].forEach((d) => {
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  });

  // Keyboard
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape' && ui.popKind) return closePopover();
    if (e.target.matches('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (k === 'ArrowRight') { e.preventDefault(); step(1); }
    else if (k === 't' || k === 'T') goToday();
    else if (k === 'm' || k === 'M') setMode('month');
    else if (k === 'y' || k === 'Y') setMode('year');
    else if (k === 'l' || k === 'L') toggleLock();
    else if (k === '0' && data.habits.length) selectHabit('all');
    else if (/^[1-9]$/.test(k) && data.habits[Number(k) - 1]) selectHabit(data.habits[Number(k) - 1].id);
  });

  // Sync between windows/tabs
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return;
    data = load();
    renderAll();
  });

  // Day rollover (app may stay open in the taskbar for days)
  function checkDayChange() {
    const tk = todayKey();
    if (tk === currentToday) return;
    const prev = parseKey(currentToday);
    currentToday = tk;
    const t = now();
    const wasCurrent = ui.year === prev.getFullYear() && (ui.mode === 'year' || ui.month === prev.getMonth());
    if (wasCurrent) { ui.year = t.getFullYear(); ui.month = t.getMonth(); }
    renderAll();
  }
  setInterval(checkDayChange, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDayChange(); });

  /* ---------------- PWA ---------------- */
  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstall = e;
    el.installBtn.hidden = false;
  });
  el.installBtn.addEventListener('click', async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    await deferredInstall.userChoice;
    deferredInstall = null;
    el.installBtn.hidden = true;
  });
  window.addEventListener('appinstalled', () => { el.installBtn.hidden = true; });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch((err) => console.warn('SW', err)));
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  /* ---------------- Boot ---------------- */
  $$('[data-icon]').forEach((n) => { n.innerHTML = icon(n.dataset.icon); });
  renderAll('fade');
})();
