/* Tessera — Four Seasons ambient background canvas (winter snow, spring petals, summer fireflies/motes, autumn leaves).
 * Tasteful, lightweight, auto-pauses when hidden, respects prefers-reduced-motion.
 */
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const state = {
    season: 'winter',
    theme: 'light',
    enabled: true,
    canvas: null,
    ctx: null,
    w: 0,
    h: 0,
    dpr: 1,
    particles: [],
    raf: 0,
    lastTime: 0,
    running: false,
    resizeTimer: 0,
    fadeTimer: 0,
  };

  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const CONFIG = {
    winter: { count: 38 },
    spring: { count: 26 },
    summer: { count: 28 },
    autumn: { count: 22 },
  };

  const SPRING_COLORS = ['#f0a7bc', '#f5c2d1', '#e88da8', '#f9d9e3'];
  const AUTUMN_COLORS = ['#d97b29', '#c9542c', '#dfa634', '#b84435'];
  const SUMMER_DARK = ['#f5df7a', '#d9f080', '#ffeaa0'];
  const SUMMER_LIGHT = ['#d6a244', '#e3b963', '#c8943e'];

  function makeParticle(season, scatterY = false) {
    const w = state.w || window.innerWidth || 1280;
    const h = state.h || window.innerHeight || 800;
    const y = scatterY ? rand(-40, h + 40) : (season === 'summer' ? h + rand(10, 60) : rand(-60, -14));

    if (season === 'winter') {
      const star = Math.random() < 0.34;
      const r = star ? rand(4.2, 7.2) : rand(2.0, 4.4);
      return {
        kind: 'snow',
        star,
        x: rand(-20, w + 20),
        y,
        r,
        vy: rand(18, 42) * (0.7 + r * 0.08),
        vx: rand(4, 14),
        swayAmp: rand(12, 32),
        swayFreq: rand(0.4, 0.9),
        phase: rand(0, Math.PI * 2),
        rot: rand(0, Math.PI * 2),
        rotSpeed: rand(-0.45, 0.45),
        alpha: rand(0.42, 0.86),
      };
    }

    if (season === 'spring') {
      const size = rand(5.5, 9.5);
      return {
        kind: 'petal',
        x: rand(-40, w + 40),
        y,
        size,
        color: pick(SPRING_COLORS),
        vy: rand(22, 44),
        vx: rand(10, 26),
        swayAmp: rand(18, 44),
        swayFreq: rand(0.55, 1.1),
        phase: rand(0, Math.PI * 2),
        rot: rand(0, Math.PI * 2),
        rotSpeed: rand(-0.9, 0.9),
        tumble: rand(0, Math.PI * 2),
        tumbleSpeed: rand(0.8, 1.8),
        alpha: rand(0.45, 0.8),
      };
    }

    if (season === 'summer') {
      const r = rand(2.2, 4.4);
      return {
        kind: 'mote',
        x: rand(0, w),
        y,
        r,
        colorDark: pick(SUMMER_DARK),
        colorLight: pick(SUMMER_LIGHT),
        vy: -rand(8, 22),
        vx: rand(-10, 10),
        swayAmp: rand(16, 40),
        swayFreq: rand(0.35, 0.75),
        phase: rand(0, Math.PI * 2),
        pulseFreq: rand(0.9, 1.8),
        pulsePhase: rand(0, Math.PI * 2),
        alpha: rand(0.35, 0.78),
      };
    }

    // autumn
    const ginkgo = Math.random() < 0.46;
    const size = ginkgo ? rand(8.5, 13.5) : rand(8.0, 13.0);
    return {
      kind: 'leaf',
      ginkgo,
      x: rand(-40, w + 40),
      y,
      size,
      color: pick(AUTUMN_COLORS),
      vy: rand(22, 46),
      vx: rand(-8, 18),
      swayAmp: rand(28, 62),
      swayFreq: rand(0.5, 0.95),
      phase: rand(0, Math.PI * 2),
      rot: rand(0, Math.PI * 2),
      rotSpeed: rand(-0.7, 0.7),
      tumble: rand(0, Math.PI * 2),
      tumbleSpeed: rand(0.65, 1.4),
      alpha: rand(0.48, 0.82),
    };
  }

  function buildParticles(season) {
    const count = (CONFIG[season] || CONFIG.winter).count;
    state.particles = Array.from({ length: count }, () => makeParticle(season, true));
  }

  function resize() {
    if (!state.canvas) return;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.w = window.innerWidth;
    state.h = window.innerHeight;
    state.canvas.width = Math.max(1, Math.round(state.w * state.dpr));
    state.canvas.height = Math.max(1, Math.round(state.h * state.dpr));
    if (state.ctx) state.ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  function drawSnowflake(ctx, p, dark) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.star) {
      ctx.rotate(p.rot);
      const color = dark
        ? `rgba(240, 246, 255, ${(p.alpha * 0.9).toFixed(3)})`
        : `rgba(145, 168, 196, ${(p.alpha * 0.72).toFixed(3)})`;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.15;
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -p.r);
        const branchY = -p.r * 0.58;
        const branchLen = p.r * 0.34;
        ctx.moveTo(0, branchY);
        ctx.lineTo(-branchLen * 0.72, branchY - branchLen * 0.72);
        ctx.moveTo(0, branchY);
        ctx.lineTo(branchLen * 0.72, branchY - branchLen * 0.72);
        ctx.stroke();
        ctx.restore();
      }
      if (!dark) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(p.alpha * 0.75).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.r * 1.4);
      if (dark) {
        grad.addColorStop(0, `rgba(244, 248, 255, ${p.alpha.toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(220, 234, 252, ${(p.alpha * 0.45).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(220, 234, 252, 0)');
      } else {
        grad.addColorStop(0, `rgba(255, 255, 255, ${(p.alpha * 0.95).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(145, 168, 196, ${(p.alpha * 0.6).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(145, 168, 196, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPetal(ctx, p, dark) {
    const s = p.size;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(Math.max(0.28, Math.abs(Math.cos(p.tumble))), 1);
    ctx.globalAlpha = dark ? p.alpha * 0.85 : p.alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.72);
    ctx.bezierCurveTo(s * 0.86, s * 0.36, s * 0.88, -s * 0.62, s * 0.22, -s * 0.82);
    ctx.lineTo(0, -s * 0.56);
    ctx.lineTo(-s * 0.22, -s * 0.82);
    ctx.bezierCurveTo(-s * 0.88, -s * 0.62, -s * 0.86, s * 0.36, 0, s * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawMote(ctx, p, dark, t) {
    const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * p.pulseFreq + p.pulsePhase));
    const a = p.alpha * pulse;
    const rad = p.r * (dark ? 3.4 : 2.6);
    const hex = dark ? p.colorDark : p.colorLight;
    const n = parseInt(hex.slice(1), 16);
    const cr = (n >> 16) & 255;
    const cg = (n >> 8) & 255;
    const cb = n & 255;

    ctx.save();
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
    grad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${Math.min(1, a * (dark ? 1.1 : 0.88)).toFixed(3)})`);
    grad.addColorStop(0.35, `rgba(${cr}, ${cg}, ${cb}, ${(a * 0.42).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
    ctx.fill();

    if (dark) {
      ctx.fillStyle = `rgba(255, 252, 224, ${(a * 0.95).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLeaf(ctx, p, dark) {
    const s = p.size;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(Math.max(0.3, Math.abs(Math.cos(p.tumble))), 1);
    ctx.globalAlpha = dark ? p.alpha * 0.88 : p.alpha;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = dark ? 'rgba(40, 20, 10, 0.35)' : 'rgba(110, 48, 18, 0.32)';
    ctx.lineWidth = 0.9;
    ctx.lineCap = 'round';

    if (p.ginkgo) {
      // Fan-shaped ginkgo leaf silhouette
      ctx.beginPath();
      ctx.moveTo(0, s * 0.52);
      ctx.quadraticCurveTo(s * 0.78, s * 0.05, s * 0.72, -s * 0.48);
      ctx.quadraticCurveTo(s * 0.28, -s * 0.82, 0, -s * 0.42);
      ctx.quadraticCurveTo(-s * 0.28, -s * 0.82, -s * 0.72, -s * 0.48);
      ctx.quadraticCurveTo(-s * 0.78, s * 0.05, 0, s * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, s * 0.52);
      ctx.lineTo(0, s * 0.92);
      ctx.stroke();
    } else {
      // Slender pointed leaf with central vein
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.92);
      ctx.bezierCurveTo(s * 0.56, -s * 0.35, s * 0.56, s * 0.35, 0, s * 0.82);
      ctx.bezierCurveTo(-s * 0.56, s * 0.35, -s * 0.56, -s * 0.35, 0, -s * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.72);
      ctx.lineTo(0, s * 1.05);
      ctx.stroke();
    }
    ctx.restore();
  }

  function stepAndDraw(ts) {
    if (!state.running || !state.ctx) return;
    if (!state.lastTime) state.lastTime = ts;
    const dt = Math.min(0.05, (ts - state.lastTime) / 1000);
    state.lastTime = ts;
    const t = ts / 1000;

    const ctx = state.ctx;
    ctx.clearRect(0, 0, state.w, state.h);

    const dark = state.theme === 'dark';
    const w = state.w;
    const h = state.h;

    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      const sway = Math.sin(t * p.swayFreq + p.phase) * p.swayAmp;
      p.x += (p.vx + sway * 0.45) * dt;
      p.y += p.vy * dt;
      if (p.rotSpeed) p.rot += p.rotSpeed * dt;
      if (p.tumbleSpeed) p.tumble += p.tumbleSpeed * dt;

      if (p.kind === 'mote') {
        if (p.y < -30) { p.y = h + rand(10, 40); p.x = rand(0, w); }
      } else {
        if (p.y > h + 40) {
          state.particles[i] = makeParticle(state.season, false);
          continue;
        }
      }
      if (p.x > w + 50) p.x = -40;
      else if (p.x < -50) p.x = w + 40;

      if (p.kind === 'snow') drawSnowflake(ctx, p, dark);
      else if (p.kind === 'petal') drawPetal(ctx, p, dark);
      else if (p.kind === 'mote') drawMote(ctx, p, dark, t);
      else drawLeaf(ctx, p, dark);
    }

    state.raf = window.requestAnimationFrame(stepAndDraw);
  }

  function start() {
    if (state.running || !state.canvas || !state.enabled || reduceMotion.matches || document.hidden) return;
    state.running = true;
    state.lastTime = 0;
    state.raf = window.requestAnimationFrame(stepAndDraw);
  }

  function stop() {
    state.running = false;
    if (state.raf) {
      window.cancelAnimationFrame(state.raf);
      state.raf = 0;
    }
  }

  function ensureCanvas() {
    if (state.canvas) return true;
    const c = document.getElementById('seasonCanvas');
    if (!c) return false;
    state.canvas = c;
    state.ctx = c.getContext('2d');
    resize();
    return !!state.ctx;
  }

  function set({ season, theme, enabled } = {}) {
    if (!ensureCanvas()) return;
    const nextSeason = ['winter', 'spring', 'summer', 'autumn'].includes(season) ? season : state.season;
    const nextTheme = theme === 'dark' ? 'dark' : 'light';
    const nextEnabled = enabled !== undefined ? !!enabled : state.enabled;

    const seasonChanged = nextSeason !== state.season;
    const enabledChanged = nextEnabled !== state.enabled;
    state.theme = nextTheme;
    state.enabled = nextEnabled;

    if (!nextEnabled || reduceMotion.matches) {
      state.season = nextSeason;
      state.canvas.style.opacity = '0';
      stop();
      clearTimeout(state.fadeTimer);
      state.fadeTimer = setTimeout(() => {
        if ((!state.enabled || reduceMotion.matches) && state.ctx) {
          state.ctx.clearRect(0, 0, state.w, state.h);
        }
      }, 450);
      return;
    }

    clearTimeout(state.fadeTimer);
    if (seasonChanged) {
      state.canvas.style.opacity = '0';
      state.fadeTimer = setTimeout(() => {
        state.season = nextSeason;
        buildParticles(nextSeason);
        state.canvas.style.opacity = '1';
        start();
      }, 220);
      return;
    }

    if (!state.particles.length) buildParticles(nextSeason);
    state.canvas.style.opacity = '1';
    if (enabledChanged || !state.running) start();
  }

  window.addEventListener('resize', () => {
    clearTimeout(state.resizeTimer);
    state.resizeTimer = setTimeout(() => {
      resize();
      if (state.enabled && state.particles.length) buildParticles(state.season);
    }, 150);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (state.enabled && !reduceMotion.matches) start();
  });

  if (reduceMotion.addEventListener) {
    reduceMotion.addEventListener('change', () => {
      if (reduceMotion.matches) {
        stop();
        if (state.canvas) state.canvas.style.opacity = '0';
        if (state.ctx) state.ctx.clearRect(0, 0, state.w, state.h);
      } else if (state.enabled) {
        buildParticles(state.season);
        if (state.canvas) state.canvas.style.opacity = '1';
        start();
      }
    });
  }

  window.TesseraSeasons = { set };
})();
