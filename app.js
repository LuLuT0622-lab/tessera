/* 年度打卡 · Habit Year
 * 纯前端、零依赖。数据保存在 localStorage，可导出/导入 JSON 备份。
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'nianduka.v1';
  const APP_VERSION = '1.0.0';

  const PALETTE = [
    '#34c759', '#ff3b30', '#ff9500', '#ffcc00', '#00c7be', '#30b0c7',
    '#007aff', '#5856d6', '#af52de', '#ff2d55', '#a2845e', '#8e8e93',
  ];
  const EMOJIS = [
    '🏃', '📖', '💪', '🧘', '💧', '🥗', '😴', '✍️', '🎸', '🎹', '🎨', '💻',
    '🚴', '🏊', '🧹', '🌱', '💊', '🧠', '🗣️', '📝', '🍎', '🚭', '☀️', '⭐',
  ];
  const SUGGESTIONS = [
    { emoji: '🏃', name: '跑步', color: '#34c759' },
    { emoji: '📖', name: '阅读', color: '#ff9500' },
    { emoji: '💪', name: '健身', color: '#ff3b30' },
    { emoji: '🧘', name: '冥想', color: '#af52de' },
    { emoji: '💧', name: '喝够水', color: '#30b0c7' },
    { emoji: '😴', name: '早睡', color: '#5856d6' },
    { emoji: '✍️', name: '写日记', color: '#a2845e' },
    { emoji: '🗣️', name: '学英语', color: '#007aff' },
  ];
  const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六'];

  const ICONS = {
    grid: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    auto: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>',
  };

  /* ---------------- Utilities ---------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`; // m: 0-11
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const HEX_RE = /^#[0-9a-f]{6}$/i;
  const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const daysInYear = (y) => (isLeap(y) ? 366 : 365);
  const uid = () => 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function now() { return new Date(); }
  function todayKey() { const t = now(); return keyOf(t.getFullYear(), t.getMonth(), t.getDate()); }
  function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
  function dayOfYear(d) {
    return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 1)) / 86400000) + 1;
  }
  function fmtDate(k, withWeekday = true) {
    const d = parseKey(k);
    const s = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
    return withWeekday ? `${s} 周${WEEKDAY_NAMES[d.getDay()]}` : s;
  }
  function fmtShort(k) { const d = parseKey(k); return `${d.getMonth() + 1}月${d.getDate()}日`; }
  function fmtDateTime(ts) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  function firstGrapheme(str) {
    const s = String(str || '').trim();
    if (!s) return '';
    if (window.Intl && Intl.Segmenter) {
      const it = new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(s)[Symbol.iterator]().next();
      return it.value ? it.value.segment : s;
    }
    return Array.from(s)[0];
  }
  /** Text colour (dark/white) that reads well on a given background. */
  function inkFor(hex) {
    const n = parseInt(hex.slice(1), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    const L = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
    return L > 0.45 ? 'rgba(0,0,0,.72)' : '#fff';
  }
  function fillFor(colors) {
    if (colors.length === 1) return colors[0];
    const step = 100 / colors.length;
    return `conic-gradient(${colors.map((c, i) => `${c} ${(i * step).toFixed(2)}% ${((i + 1) * step).toFixed(2)}%`).join(', ')})`;
  }

  /* ---------------- Data ---------------- */
  function defaultData() {
    return {
      version: 1,
      habits: [],
      records: {},
      settings: {
        theme: 'system',
        weekStart: 1,
        selected: 'all',
        lastBackupAt: null,
        backupSnoozeUntil: null,
        createdAt: Date.now(),
      },
    };
  }

  /** Validate + clean any data object (from storage or an imported file). */
  function normalize(raw) {
    const base = defaultData();
    if (!raw || typeof raw !== 'object') return base;
    const out = { version: 1, habits: [], records: {}, settings: { ...base.settings, ...(raw.settings || {}) } };
    const seen = new Set();
    (Array.isArray(raw.habits) ? raw.habits : []).forEach((h) => {
      if (!h || h.id == null) return;
      const id = String(h.id);
      if (seen.has(id)) return;
      seen.add(id);
      const goal = Math.floor(Number(h.goal));
      out.habits.push({
        id,
        name: String(h.name || '未命名').trim().slice(0, 20) || '未命名',
        emoji: firstGrapheme(h.emoji) || '⭐',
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
    if (s.selected !== 'all' && !out.habits.some((h) => h.id === s.selected)) s.selected = 'all';
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? normalize(JSON.parse(raw)) : defaultData();
    } catch (e) {
      console.error('读取数据失败', e);
      return defaultData();
    }
  }

  let data = load();

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error(e);
      toast('⚠️ 保存失败：浏览器存储不可用');
    }
  }

  const habitById = (id) => data.habits.find((h) => h.id === id);
  const isDone = (hid, k) => !!(data.records[hid] && data.records[hid][k]);
  function selected() {
    const s = data.settings.selected;
    return s !== 'all' && habitById(s) ? s : 'all';
  }
  function monthlyCounts(hid, y) {
    const arr = new Array(12).fill(0);
    const prefix = y + '-';
    for (const k in data.records[hid] || {}) if (k.startsWith(prefix)) arr[+k.slice(5, 7) - 1]++;
    return arr;
  }
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  const yearCount = (hid, y) => sum(monthlyCounts(hid, y));
  function countInRange(hid, fromKey, toKey) {
    let n = 0;
    for (const k in data.records[hid] || {}) if (k >= fromKey && k <= toKey) n++;
    return n;
  }
  function totalRecords() {
    return data.habits.reduce((n, h) => n + Object.keys(data.records[h.id] || {}).length, 0);
  }

  /* ---------------- UI state ---------------- */
  const ui = {
    view: 'year', // 'year' | 'month'
    year: now().getFullYear(),
    month: now().getMonth(),
    pulse: null,
    flash: null,
    editingId: null,
    editColor: PALETTE[0],
    dayKey: null,
    dragId: null,
  };
  let currentToday = todayKey();

  const el = {
    calendar: $('#calendar'),
    stats: $('#stats'),
    habitBar: $('#habitBar'),
    period: $('#periodLabel'),
    themeBtn: $('#themeBtn'),
    installBtn: $('#installBtn'),
    banner: $('#backupBanner'),
    bannerText: $('#backupBannerText'),
    habitDialog: $('#habitDialog'),
    dayDialog: $('#dayDialog'),
    settingsDialog: $('#settingsDialog'),
    confirmDialog: $('#confirmDialog'),
    importFile: $('#importFile'),
    toast: $('#toast'),
  };

  function weekLabels() {
    const ws = data.settings.weekStart;
    return Array.from({ length: 7 }, (_, i) => WEEKDAY_NAMES[(i + ws) % 7]);
  }
  function monthOffset(y, m) {
    const first = new Date(y, m, 1).getDay();
    return (first - data.settings.weekStart + 7) % 7;
  }

  /* ---------------- Rendering ---------------- */
  function renderAll() {
    applyTheme();
    renderHeader();
    renderHabitBar();
    renderCalendar();
    renderStats();
    renderBanner();
  }

  function renderHeader() {
    el.period.textContent = ui.view === 'year' ? `${ui.year}` : `${ui.year}年${ui.month + 1}月`;
    el.period.title = ui.view === 'year' ? '' : '返回全年';
  }

  function renderHabitBar() {
    const sel = selected();
    const y = ui.year;
    const allCount = data.habits.reduce((n, h) => n + yearCount(h.id, y), 0);
    let html = '';
    if (data.habits.length) {
      html += `<button class="chip chip-all ${sel === 'all' ? 'active' : ''}" data-habit="all" title="总览所有事项（快捷键 0）">${ICONS.grid}<span class="chip-name">全部</span><span class="chip-count">${allCount}</span></button>`;
    }
    data.habits.forEach((h, i) => {
      const hint = `${h.name} · 双击编辑 · 拖动排序${i < 9 ? ` · 快捷键 ${i + 1}` : ''}`;
      html += `<button class="chip ${sel === h.id ? 'active' : ''}" data-habit="${h.id}" draggable="true" style="--c:${h.color};--ink:${inkFor(h.color)}" title="${esc(hint)}">`
        + `<span class="chip-emoji">${esc(h.emoji)}</span><span class="chip-name">${esc(h.name)}</span><span class="chip-count">${yearCount(h.id, y)}</span></button>`;
    });
    html += `<button class="chip chip-add" data-action="add-habit">＋ 新建事项</button>`;
    el.habitBar.innerHTML = html;
  }

  function dayCell(k, d, sel, tk, kind) {
    const future = k > tk;
    let cls = `day ${kind}`;
    let style = '';
    let inner = `<span class="num">${d}</span>`;
    let title = fmtDate(k);

    if (sel === 'all') {
      const done = data.habits.filter((h) => isDone(h.id, k));
      if (done.length) {
        title += ' · ' + done.map((h) => h.emoji + h.name).join('、');
        if (kind === 'mini') {
          cls += ' done' + (done.length > 1 ? ' multi' : '');
          style = `--fill:${fillFor(done.map((h) => h.color))};--ink:${done.length === 1 ? inkFor(done[0].color) : '#fff'}`;
        } else {
          cls += ' has-marks';
          inner += `<span class="marks">${done.map((h) => `<span class="mark" style="--c:${h.color}">${esc(h.emoji)}</span>`).join('')}</span>`;
        }
      }
    } else {
      const h = habitById(sel);
      if (isDone(sel, k)) {
        cls += ' done';
        style = `--fill:${h.color};--ink:${inkFor(h.color)}`;
        title += ` · 已打卡 ${h.name}`;
        if (kind === 'big') inner += `<span class="marks"><span class="mark-solo">${esc(h.emoji)}</span></span>`;
      }
    }
    if (k === tk) { cls += ' today'; title += ' · 今天'; }
    if (future) { cls += ' future'; title += ' · 还没到'; }
    if (ui.pulse === k) cls += ' pulse';
    if (ui.flash === k) cls += ' flash';
    return `<button class="${cls}" data-date="${k}" style="${style}" title="${esc(title)}"${future ? ' disabled' : ''}>${inner}</button>`;
  }

  function hintHTML(sel) {
    if (sel === 'all') {
      return `<div class="cal-hint">${ICONS.grid}<span><strong>全部事项总览</strong> · 点击日期，选择当天完成了哪些事项</span></div>`;
    }
    const h = habitById(sel);
    return `<div class="cal-hint" style="--c:${h.color}"><span class="dot"></span><span>正在为 <strong>${esc(h.emoji)} ${esc(h.name)}</strong> 打卡 · 点击日期打卡，再点一次取消 · 漏打的日子随时可以补</span></div>`;
  }

  function renderCalendar() {
    const focusedDate = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.date : null;
    if (!data.habits.length) {
      el.calendar.innerHTML = emptyHTML();
      return;
    }
    const sel = selected();
    el.calendar.innerHTML = hintHTML(sel) + (ui.view === 'year' ? yearHTML(sel) : monthHTML(sel));
    if (focusedDate) {
      const btn = el.calendar.querySelector(`[data-date="${focusedDate}"]`);
      if (btn) btn.focus({ preventScroll: true });
    }
    ui.pulse = null;
    ui.flash = null;
  }

  function monthCount(sel, y, m) {
    if (sel === 'all') return data.habits.reduce((n, h) => n + monthlyCounts(h.id, y)[m], 0);
    return monthlyCounts(sel, y)[m];
  }

  function yearHTML(sel) {
    const y = ui.year;
    const tk = currentToday;
    const t = now();
    const labels = weekLabels().map((w) => `<span>${w}</span>`).join('');
    const counts = sel === 'all'
      ? data.habits.reduce((acc, h) => monthlyCounts(h.id, y).map((v, i) => v + acc[i]), new Array(12).fill(0))
      : monthlyCounts(sel, y);
    let html = '<div class="year-grid">';
    for (let m = 0; m < 12; m++) {
      const isCur = y === t.getFullYear() && m === t.getMonth();
      html += `<div class="mini-month${isCur ? ' current' : ''}">`
        + `<button class="mini-title" data-goto-month="${m}" title="查看 ${m + 1} 月大日历"><span>${m + 1}月</span>${counts[m] ? `<span class="mini-count">${counts[m]}</span>` : ''}</button>`
        + `<div class="mini-week">${labels}</div><div class="mini-days">`;
      const off = monthOffset(y, m);
      for (let i = 0; i < off; i++) html += '<span></span>';
      const dim = daysInMonth(y, m);
      for (let d = 1; d <= dim; d++) html += dayCell(keyOf(y, m, d), d, sel, tk, 'mini');
      html += '</div></div>';
    }
    return html + '</div>';
  }

  function monthHTML(sel) {
    const y = ui.year, m = ui.month, tk = currentToday;
    const cnt = monthCount(sel, y, m);
    let html = `<div class="month-head"><button class="ghost-btn" data-action="back-year">‹ 全年</button>`
      + `<h2>${m + 1}月</h2><span class="month-count">${sel === 'all' ? '共 ' : ''}${cnt} 次</span></div>`
      + `<div class="month-week">${weekLabels().map((w) => `<span>${w}</span>`).join('')}</div><div class="month-days">`;
    const off = monthOffset(y, m);
    for (let i = 0; i < off; i++) html += '<span></span>';
    const dim = daysInMonth(y, m);
    for (let d = 1; d <= dim; d++) html += dayCell(keyOf(y, m, d), d, sel, tk, 'big');
    return html + '</div>';
  }

  function emptyHTML() {
    return `<div class="empty">
      <div class="empty-emoji">🗓️</div>
      <h2>开始你的年度打卡</h2>
      <p>先添加一件想坚持的事，然后每天在日历上点一下就算打卡。</p>
      <div class="suggestions">${SUGGESTIONS.map((s, i) => `<button class="chip" style="--c:${s.color}" data-suggest="${i}"><span class="chip-emoji">${s.emoji}</span>${s.name}</button>`).join('')}</div>
      <button class="btn primary" data-action="add-habit">＋ 自定义事项</button>
    </div>`;
  }

  /* ---------------- Stats ---------------- */
  function chartHTML(series) {
    const y = ui.year;
    const t = now();
    const totals = new Array(12).fill(0).map((_, m) => series.reduce((s, x) => s + x.counts[m], 0));
    const max = Math.max(1, ...totals);
    let html = '<div class="chart">';
    for (let m = 0; m < 12; m++) {
      const segs = series.filter((x) => x.counts[m])
        .map((x) => `<span class="seg" style="height:${((x.counts[m] / max) * 100).toFixed(2)}%;background:${x.color}"></span>`).join('');
      const cur = y === t.getFullYear() && m === t.getMonth();
      html += `<button class="bar-col${cur ? ' current' : ''}" data-goto-month="${m}" title="${m + 1}月：${totals[m]} 次">`
        + `<span class="bar-val">${totals[m] || ''}</span><span class="bar-track">${segs}</span><span class="bar-label">${m + 1}</span></button>`;
    }
    return html + '</div>';
  }

  /** Progress info for a habit's yearly goal. */
  function goalInfo(h, total) {
    if (!h.goal) return null;
    const y = ui.year;
    const t = now();
    const pct = Math.min(100, (total / h.goal) * 100);
    const info = { pct, total, goal: h.goal, lines: [], pacePct: null };
    if (total >= h.goal) {
      info.lines.push(`🎉 目标已达成！${total > h.goal ? `超额 ${total - h.goal} 次` : ''}`);
      return info;
    }
    const remaining = h.goal - total;
    if (y === t.getFullYear()) {
      const doy = dayOfYear(t), diy = daysInYear(y);
      const expected = (h.goal * doy) / diy;
      const diff = Math.round(total - expected);
      const daysLeft = diy - doy + 1; // 含今天
      const projected = Math.round((total / doy) * diy);
      info.pacePct = (doy / diy) * 100;
      const badge = diff > 0 ? `<span class="badge ahead">领先计划 ${diff} 次</span>`
        : diff < 0 ? `<span class="badge behind">落后计划 ${-diff} 次</span>`
        : `<span class="badge ahead">刚好跟上计划</span>`;
      info.lines.push(`${badge}`);
      info.lines.push(`还差 ${remaining} 次，剩 ${daysLeft} 天${remaining > daysLeft ? '（已无法全部完成）' : remaining / daysLeft > 0 ? `，约每 ${Math.max(1, Math.round((daysLeft / remaining) * 10) / 10)} 天一次` : ''}`);
      info.lines.push(`按当前节奏，年底预计约 ${projected} 次`);
    } else if (y < t.getFullYear()) {
      info.lines.push(`当年完成 ${Math.round(pct)}%，差 ${remaining} 次`);
    } else {
      info.lines.push('这一年还没开始');
    }
    return info;
  }

  function goalBoxHTML(h, total) {
    const g = goalInfo(h, total);
    if (!g) {
      return `<div class="goal-box"><span class="muted small">还没有设置年度目标。</span> <button class="link-btn small" data-action="edit-habit" data-id="${h.id}">设置目标</button></div>`;
    }
    return `<div class="goal-box" style="--c:${h.color}">
      <div class="goal-top"><span><b>${g.total}</b> / ${g.goal} 次</span><b>${Math.floor(g.pct)}%</b></div>
      <div class="progress"><span style="width:${g.pct.toFixed(2)}%"></span>${g.pacePct != null ? `<i class="pace-mark" style="left:${g.pacePct.toFixed(2)}%" title="按计划今天应完成到这里"></i>` : ''}</div>
      <div class="goal-note">${g.lines.map((l) => `<span>${l}</span>`).join('')}</div>
    </div>`;
  }

  function periodSubStats(hid) {
    const y = ui.year;
    const t = now();
    const counts = monthlyCounts(hid, y);
    if (y === t.getFullYear()) {
      const monthNow = counts[t.getMonth()];
      const wsOffset = (t.getDay() - data.settings.weekStart + 7) % 7;
      const ws = new Date(t.getFullYear(), t.getMonth(), t.getDate() - wsOffset);
      const weekNow = countInRange(hid, keyOf(ws.getFullYear(), ws.getMonth(), ws.getDate()), currentToday);
      return `<span>本月 <b>${monthNow}</b> 次</span><span>本周 <b>${weekNow}</b> 次</span>`;
    }
    const total = sum(counts);
    const best = counts.indexOf(Math.max(...counts));
    return `<span>月均 <b>${(total / 12).toFixed(1)}</b> 次</span>${total ? `<span>最多 <b>${best + 1}月</b>（${counts[best]} 次）</span>` : ''}`;
  }

  function renderStats() {
    if (!data.habits.length) {
      el.stats.innerHTML = `<div class="section-title" style="margin-top:0">怎么用</div>
        <ol class="muted small steps">
          <li>新建一个事项，选好图标和颜色；</li>
          <li>在左边日历上点日期，格子变色就是打卡成功；</li>
          <li>这里会显示全年次数、每月柱状图和目标进度。</li>
        </ol>`;
      return;
    }
    const sel = selected();
    const y = ui.year;
    if (sel === 'all') {
      const rows = data.habits.map((h) => ({ h, counts: monthlyCounts(h.id, y) }));
      const total = rows.reduce((n, r) => n + sum(r.counts), 0);
      el.stats.innerHTML = `
        <div class="stat-head"><div class="stat-emoji" style="--c:var(--text)">${ICONS.grid}</div><div><h3>全部事项</h3><p>${y} 年</p></div></div>
        <div class="big-number"><span class="num">${total}</span><span class="unit">次打卡</span></div>
        <div class="sub-stats"><span><b>${data.habits.length}</b> 个事项</span></div>
        <div class="section-title">各事项</div>
        <div class="habit-rows">${rows.map(({ h, counts }) => {
          const n = sum(counts);
          const pct = h.goal ? Math.min(100, (n / h.goal) * 100) : null;
          return `<button class="habit-row" data-habit="${h.id}" style="--c:${h.color}" title="查看 ${esc(h.name)}">
            <span class="hr-emoji">${esc(h.emoji)}</span><span class="hr-name">${esc(h.name)}</span>
            <span class="hr-count">${n}${h.goal ? `<small> / ${h.goal}</small>` : ''}</span>
            ${pct != null ? `<span class="progress"><span style="width:${pct.toFixed(2)}%"></span></span>` : ''}
          </button>`;
        }).join('')}</div>
        <div class="section-title">每月次数</div>
        ${chartHTML(rows.map((r) => ({ color: r.h.color, counts: r.counts })))}`;
      return;
    }
    const h = habitById(sel);
    const counts = monthlyCounts(h.id, y);
    const total = sum(counts);
    el.stats.innerHTML = `
      <div class="stat-head" style="--c:${h.color}">
        <div class="stat-emoji">${esc(h.emoji)}</div>
        <div><h3>${esc(h.name)}</h3><p>${y} 年</p></div>
        <button class="ghost-btn" data-action="edit-habit" data-id="${h.id}">编辑</button>
      </div>
      <div class="big-number" style="--c:${h.color}"><span class="num">${total}</span><span class="unit">次</span></div>
      <div class="sub-stats">${periodSubStats(h.id)}</div>
      <div class="section-title">年度目标</div>
      ${goalBoxHTML(h, total)}
      <div class="section-title">每月次数</div>
      ${chartHTML([{ color: h.color, counts }])}`;
  }

  function renderBanner() {
    const s = data.settings;
    const t = Date.now();
    let show = false, days = 0;
    if (totalRecords() >= 5 && !(s.backupSnoozeUntil && t < s.backupSnoozeUntil)) {
      const ref = s.lastBackupAt || s.createdAt || t;
      days = Math.floor((t - ref) / 86400000);
      show = s.lastBackupAt ? days >= 30 : days >= 14;
    }
    el.banner.hidden = !show;
    if (show) {
      el.bannerText.textContent = s.lastBackupAt
        ? `💾 距离上次备份已经 ${days} 天了，导出一份更安心。`
        : '💾 你还没有备份过打卡数据，建议导出一份放到网盘里。';
    }
  }

  /* ---------------- Theme ---------------- */
  const darkMQ = window.matchMedia('(prefers-color-scheme: dark)');
  function resolvedTheme() {
    const t = data.settings.theme;
    return t === 'system' ? (darkMQ.matches ? 'dark' : 'light') : t;
  }
  function applyTheme() {
    const r = resolvedTheme();
    document.documentElement.dataset.theme = r;
    $('#themeColor').setAttribute('content', r === 'dark' ? '#0c0c0d' : '#f5f5f7');
    const t = data.settings.theme;
    el.themeBtn.innerHTML = t === 'system' ? ICONS.auto : t === 'dark' ? ICONS.moon : ICONS.sun;
    el.themeBtn.title = `主题：${{ system: '跟随系统', light: '浅色', dark: '深色' }[t]}（点击切换）`;
    $$('#themeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.themeSet === t));
    $$('#weekSeg button').forEach((b) => b.classList.toggle('on', Number(b.dataset.week) === data.settings.weekStart));
  }
  darkMQ.addEventListener('change', () => { if (data.settings.theme === 'system') applyTheme(); });

  /* ---------------- Actions ---------------- */
  function selectHabit(id) {
    data.settings.selected = id;
    save();
    $$('[data-habit]', el.habitBar).forEach((c) => c.classList.toggle('active', c.dataset.habit === selected()));
    renderCalendar();
    renderStats();
  }

  function toggle(hid, k) {
    if (k > currentToday || !habitById(hid)) return;
    const rec = (data.records[hid] = data.records[hid] || {});
    const added = !rec[k];
    if (added) rec[k] = 1; else delete rec[k];
    save();
    if (added) ui.pulse = k;
    renderHabitBar();
    renderCalendar();
    renderStats();
    renderBanner();
    if (k !== currentToday) {
      const h = habitById(hid);
      toast(added ? `已补打卡 · ${h.emoji} ${fmtShort(k)}` : `已取消 · ${h.emoji} ${fmtShort(k)}`);
    }
    return added;
  }

  function onDayClick(k) {
    if (k > currentToday) return;
    const sel = selected();
    if (sel !== 'all') { toggle(sel, k); return; }
    if (data.habits.length === 1) { toggle(data.habits[0].id, k); return; }
    openDayDialog(k);
  }

  function goToMonth(m) {
    ui.view = 'month';
    ui.month = m;
    renderHeader();
    renderCalendar();
  }
  function backToYear() {
    ui.view = 'year';
    renderHeader();
    renderCalendar();
  }
  function step(dir) {
    if (ui.view === 'year') {
      ui.year += dir;
    } else {
      ui.month += dir;
      if (ui.month < 0) { ui.month = 11; ui.year--; }
      if (ui.month > 11) { ui.month = 0; ui.year++; }
    }
    renderAll();
  }
  function goToday() {
    const t = now();
    ui.year = t.getFullYear();
    if (ui.view === 'month') ui.month = t.getMonth();
    ui.flash = currentToday;
    renderAll();
    const cell = el.calendar.querySelector(`[data-date="${currentToday}"]`);
    if (cell) cell.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  /* ---------------- Habit dialog ---------------- */
  function openHabitDialog(id = null, preset = null) {
    const h = id ? habitById(id) : null;
    ui.editingId = h ? h.id : null;
    const usedColors = new Set(data.habits.map((x) => x.color));
    ui.editColor = h ? h.color : (preset && preset.color) || PALETTE.find((c) => !usedColors.has(c)) || PALETTE[0];
    $('#habitDialogTitle').textContent = h ? '编辑事项' : '新建事项';
    $('#hfName').value = h ? h.name : (preset && preset.name) || '';
    $('#hfEmoji').value = h ? h.emoji : (preset && preset.emoji) || EMOJIS[data.habits.length % EMOJIS.length];
    $('#hfGoal').value = h && h.goal ? h.goal : '';
    $('#hfDelete').hidden = !h;
    $('#emojiGrid').innerHTML = EMOJIS.map((e) => `<button type="button" data-emoji="${e}">${e}</button>`).join('');
    renderColorGrid();
    updateHabitPreview();
    el.habitDialog.showModal();
    setTimeout(() => $('#hfName').focus(), 30);
  }

  function renderColorGrid() {
    const custom = !PALETTE.includes(ui.editColor);
    $('#colorGrid').innerHTML = PALETTE.map((c) => `<button type="button" class="swatch${c === ui.editColor ? ' sel' : ''}" style="--c:${c}" data-color="${c}" aria-label="颜色 ${c}"></button>`).join('')
      + `<label class="swatch custom${custom ? ' sel' : ''}" style="--c:${custom ? ui.editColor : 'transparent'}" title="自定义颜色"><input type="color" id="hfColor" value="${ui.editColor}"></label>`;
  }

  function updateHabitPreview() {
    const emoji = firstGrapheme($('#hfEmoji').value) || '⭐';
    $('#hpEmoji').textContent = emoji;
    $('#hpName').textContent = $('#hfName').value.trim() || '事项名称';
    $('#habitPreview').style.setProperty('--c', ui.editColor);
    $$('#emojiGrid button').forEach((b) => b.classList.toggle('sel', b.dataset.emoji === emoji));
  }

  function submitHabit(e) {
    e.preventDefault();
    const name = $('#hfName').value.trim().slice(0, 20);
    if (!name) {
      $('#hfName').focus();
      toast('请先填写事项名称');
      return;
    }
    const emoji = firstGrapheme($('#hfEmoji').value) || '⭐';
    const goalNum = Math.floor(Number($('#hfGoal').value));
    const goal = goalNum > 0 ? Math.min(goalNum, 9999) : null;
    if (ui.editingId) {
      Object.assign(habitById(ui.editingId), { name, emoji, color: ui.editColor, goal });
    } else {
      const h = { id: uid(), name, emoji, color: ui.editColor, goal, createdAt: Date.now() };
      data.habits.push(h);
      data.records[h.id] = {};
      data.settings.selected = h.id;
    }
    save();
    el.habitDialog.close();
    renderAll();
    toast(ui.editingId ? '已保存' : `已添加「${emoji} ${name}」，点日历开始打卡吧`);
  }

  async function deleteHabit() {
    const h = habitById(ui.editingId);
    if (!h) return;
    const n = Object.keys(data.records[h.id] || {}).length;
    const ok = await confirmBox({
      title: `删除「${h.emoji} ${h.name}」？`,
      message: `这个事项的 ${n} 条打卡记录（包括往年）会一起删除，无法恢复。\n如果不确定，可以先在「设置」里导出备份。`,
      buttons: [{ label: '取消', value: false }, { label: '删除', value: true, kind: 'danger solid' }],
    });
    if (!ok) return;
    data.habits = data.habits.filter((x) => x.id !== h.id);
    delete data.records[h.id];
    if (data.settings.selected === h.id) data.settings.selected = 'all';
    save();
    el.habitDialog.close();
    renderAll();
    toast('已删除');
  }

  function quickAdd(s) {
    const h = { id: uid(), name: s.name, emoji: s.emoji, color: s.color, goal: null, createdAt: Date.now() };
    data.habits.push(h);
    data.records[h.id] = {};
    data.settings.selected = h.id;
    save();
    renderAll();
    toast(`已添加「${s.emoji} ${s.name}」，点日历开始打卡吧`);
  }

  /* ---------------- Day dialog (All view) ---------------- */
  function openDayDialog(k) {
    ui.dayKey = k;
    renderDayDialog();
    el.dayDialog.showModal();
  }
  function renderDayDialog() {
    const k = ui.dayKey;
    $('#dayDialogTitle').textContent = fmtDate(k);
    $('#dayDialogHint').textContent = k === currentToday ? '今天完成了哪些？点一下打卡，再点取消。' : '补打卡：点一下打卡，再点取消。';
    $('#dayDialogList').innerHTML = data.habits.map((h) => {
      const on = isDone(h.id, k);
      return `<button class="day-item${on ? ' on' : ''}" data-toggle-habit="${h.id}" style="--c:${h.color};--ink:${inkFor(h.color)}">
        <span class="di-emoji">${esc(h.emoji)}</span><span class="di-name">${esc(h.name)}</span><span class="di-check">${ICONS.check}</span></button>`;
    }).join('');
  }

  /* ---------------- Confirm ---------------- */
  function confirmBox({ title, message, buttons }) {
    return new Promise((resolve) => {
      const d = el.confirmDialog;
      d.innerHTML = `<div class="dialog-body"><h3>${esc(title)}</h3><p>${esc(message)}</p>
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
      app: 'nianduka',
      version: 1,
      exportedAt: new Date().toISOString(),
      habits: data.habits,
      records: Object.fromEntries(data.habits.map((h) => [h.id, Object.keys(data.records[h.id] || {}).sort()])),
      settings: { theme: data.settings.theme, weekStart: data.settings.weekStart },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    const t = now();
    a.href = URL.createObjectURL(blob);
    a.download = `年度打卡备份-${t.getFullYear()}${pad(t.getMonth() + 1)}${pad(t.getDate())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    data.settings.lastBackupAt = Date.now();
    data.settings.backupSnoozeUntil = null;
    save();
    renderBanner();
    renderSettings();
    toast('备份文件已下载 💾');
  }

  async function importFile(file) {
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (e) {
      toast('无法读取：这不是有效的 JSON 文件');
      return;
    }
    if (!parsed || !Array.isArray(parsed.habits)) {
      toast('无法导入：文件里没有找到打卡数据');
      return;
    }
    const incoming = normalize({ habits: parsed.habits, records: parsed.records, settings: {} });
    const nRec = incoming.habits.reduce((n, h) => n + Object.keys(incoming.records[h.id]).length, 0);
    const choice = await confirmBox({
      title: '导入备份',
      message: `文件包含 ${incoming.habits.length} 个事项、${nRec} 条打卡记录。\n\n「合并」：保留现有数据，把文件中的记录加进来；\n「覆盖」：用文件内容替换现在的所有数据。`,
      buttons: [{ label: '取消', value: null }, { label: '覆盖', value: 'replace', kind: 'danger' }, { label: '合并', value: 'merge', kind: 'primary' }],
    });
    if (!choice) return;
    if (choice === 'replace') {
      data.habits = incoming.habits;
      data.records = incoming.records;
      data.settings.selected = 'all';
    } else {
      incoming.habits.forEach((h) => {
        if (!habitById(h.id)) { data.habits.push(h); data.records[h.id] = {}; }
        Object.assign(data.records[h.id], incoming.records[h.id]);
      });
    }
    save();
    el.settingsDialog.close();
    renderAll();
    toast(choice === 'replace' ? '已用备份覆盖当前数据' : '已合并备份数据');
  }

  async function resetAll() {
    const ok = await confirmBox({
      title: '清空所有数据？',
      message: '所有事项和打卡记录都会被删除，无法恢复。\n建议先导出备份。',
      buttons: [{ label: '取消', value: false }, { label: '全部清空', value: true, kind: 'danger solid' }],
    });
    if (!ok) return;
    const keep = { theme: data.settings.theme, weekStart: data.settings.weekStart };
    data = defaultData();
    Object.assign(data.settings, keep);
    save();
    el.settingsDialog.close();
    ui.view = 'year';
    renderAll();
    toast('已清空');
  }

  function renderSettings() {
    const s = data.settings;
    $('#lastBackupText').textContent = s.lastBackupAt ? `上次备份：${fmtDateTime(s.lastBackupAt)}` : '还没有备份过。';
    $('#versionText').textContent = `年度打卡 v${APP_VERSION}`;
    applyTheme();
  }

  /* ---------------- Toast ---------------- */
  let toastTimer = null;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2200);
  }

  /* ---------------- Events ---------------- */
  // Calendar + stats (delegated)
  function onMainClick(e) {
    const day = e.target.closest('[data-date]');
    if (day && !day.disabled) return onDayClick(day.dataset.date);
    const gm = e.target.closest('[data-goto-month]');
    if (gm) return goToMonth(Number(gm.dataset.gotoMonth));
    const hab = e.target.closest('[data-habit]');
    if (hab) return selectHabit(hab.dataset.habit);
    const sug = e.target.closest('[data-suggest]');
    if (sug) return quickAdd(SUGGESTIONS[Number(sug.dataset.suggest)]);
    const act = e.target.closest('[data-action]');
    if (!act) return;
    switch (act.dataset.action) {
      case 'back-year': return backToYear();
      case 'add-habit': return openHabitDialog();
      case 'edit-habit': return openHabitDialog(act.dataset.id);
    }
  }
  el.calendar.addEventListener('click', onMainClick);
  el.stats.addEventListener('click', onMainClick);

  // Habit bar
  el.habitBar.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="add-habit"]')) return openHabitDialog();
    const chip = e.target.closest('[data-habit]');
    if (chip) selectHabit(chip.dataset.habit);
  });
  el.habitBar.addEventListener('dblclick', (e) => {
    const chip = e.target.closest('[data-habit]');
    if (chip && chip.dataset.habit !== 'all') openHabitDialog(chip.dataset.habit);
  });
  el.habitBar.addEventListener('contextmenu', (e) => {
    const chip = e.target.closest('[data-habit]');
    if (chip && chip.dataset.habit !== 'all') { e.preventDefault(); openHabitDialog(chip.dataset.habit); }
  });
  // Drag to reorder
  el.habitBar.addEventListener('dragstart', (e) => {
    const chip = e.target.closest('[data-habit]');
    if (!chip || chip.dataset.habit === 'all') return;
    ui.dragId = chip.dataset.habit;
    chip.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', ui.dragId);
  });
  el.habitBar.addEventListener('dragover', (e) => {
    if (!ui.dragId) return;
    const chip = e.target.closest('[data-habit]');
    if (!chip || chip.dataset.habit === 'all') return;
    e.preventDefault();
    $$('.chip.drop-target', el.habitBar).forEach((c) => c !== chip && c.classList.remove('drop-target'));
    if (chip.dataset.habit !== ui.dragId) chip.classList.add('drop-target');
  });
  el.habitBar.addEventListener('drop', (e) => {
    if (!ui.dragId) return;
    const chip = e.target.closest('[data-habit]');
    e.preventDefault();
    if (chip && chip.dataset.habit !== 'all' && chip.dataset.habit !== ui.dragId) {
      const from = data.habits.findIndex((h) => h.id === ui.dragId);
      const [moved] = data.habits.splice(from, 1);
      const to = data.habits.findIndex((h) => h.id === chip.dataset.habit);
      data.habits.splice(from <= to ? to + 1 : to, 0, moved);
      save();
    }
  });
  el.habitBar.addEventListener('dragend', () => {
    ui.dragId = null;
    renderHabitBar();
    renderStats();
  });

  // Header
  $('#prevBtn').addEventListener('click', () => step(-1));
  $('#nextBtn').addEventListener('click', () => step(1));
  $('#todayBtn').addEventListener('click', goToday);
  el.period.addEventListener('click', () => { if (ui.view === 'month') backToYear(); });
  el.themeBtn.addEventListener('click', () => {
    const order = ['system', 'light', 'dark'];
    data.settings.theme = order[(order.indexOf(data.settings.theme) + 1) % order.length];
    save();
    applyTheme();
    toast(`主题：${{ system: '跟随系统', light: '浅色', dark: '深色' }[data.settings.theme]}`);
  });
  $('#settingsBtn').addEventListener('click', () => { renderSettings(); el.settingsDialog.showModal(); });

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

  // Habit dialog
  $('#habitForm').addEventListener('submit', submitHabit);
  $('#hfName').addEventListener('input', updateHabitPreview);
  $('#hfEmoji').addEventListener('input', updateHabitPreview);
  $('#hfDelete').addEventListener('click', deleteHabit);
  $('#emojiGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-emoji]');
    if (!b) return;
    $('#hfEmoji').value = b.dataset.emoji;
    updateHabitPreview();
  });
  $('#colorGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-color]');
    if (!b) return;
    ui.editColor = b.dataset.color;
    renderColorGrid();
    updateHabitPreview();
  });
  $('#colorGrid').addEventListener('input', (e) => {
    if (e.target.id !== 'hfColor') return;
    ui.editColor = e.target.value.toLowerCase();
    const label = e.target.parentElement;
    label.style.setProperty('--c', ui.editColor);
    $$('#colorGrid .swatch').forEach((s) => s.classList.toggle('sel', s === label));
    updateHabitPreview();
  });

  // Day dialog
  $('#dayDialogList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-toggle-habit]');
    if (!b) return;
    toggle(b.dataset.toggleHabit, ui.dayKey);
    renderDayDialog();
  });

  // Settings dialog
  el.settingsDialog.addEventListener('click', (e) => {
    const th = e.target.closest('[data-theme-set]');
    if (th) { data.settings.theme = th.dataset.themeSet; save(); applyTheme(); return; }
    const wk = e.target.closest('[data-week]');
    if (wk) { data.settings.weekStart = Number(wk.dataset.week); save(); renderAll(); return; }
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

  // Generic dialog closing: [data-close] buttons and backdrop clicks
  [el.habitDialog, el.dayDialog, el.settingsDialog].forEach((d) => {
    d.addEventListener('click', (e) => {
      if (e.target === d || e.target.closest('[data-close]')) d.close();
    });
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    if (e.target.matches('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (k === 'ArrowRight') { e.preventDefault(); step(1); }
    else if (k === 't' || k === 'T') goToday();
    else if (k === 'Escape' && ui.view === 'month') backToYear();
    else if (k === '0' && data.habits.length) selectHabit('all');
    else if (/^[1-9]$/.test(k) && data.habits[Number(k) - 1]) selectHabit(data.habits[Number(k) - 1].id);
  });

  // Keep multiple windows/tabs in sync
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return;
    data = load();
    renderAll();
  });

  // Day rollover (the app may stay open in the taskbar for days)
  function checkDayChange() {
    const tk = todayKey();
    if (tk === currentToday) return;
    const prevYear = Number(currentToday.slice(0, 4));
    currentToday = tk;
    const t = now();
    if (ui.year === prevYear && t.getFullYear() !== prevYear) { ui.year = t.getFullYear(); ui.month = t.getMonth(); }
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
  window.addEventListener('appinstalled', () => {
    el.installBtn.hidden = true;
    toast('安装成功！可以在任务栏图标上右键固定 📌');
  });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch((err) => console.warn('SW 注册失败', err)));
  }
  // Ask the browser not to evict our data under storage pressure.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  /* ---------------- Boot ---------------- */
  renderAll();
})();
