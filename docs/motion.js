// Motion for jenkins (Anatomy section): a Jenkins stage view where each new build lights Addition → Division → Final Result in sequence; hover a row to read that build, click to fail the running stage (later stages are skipped).
(() => {
  const sec = document.querySelector('#anatomy'); // the hero already has its own drafting canvas (fx.js) and #sim has the CSS stage view, so this lives in Anatomy
  if (!sec) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'site-motion';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;border-radius:inherit';
  sec.style.position = 'relative';
  sec.style.isolation = 'isolate';
  sec.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0, y: 0, inside: false };
  let w = 0, h = 0, raf = 0, visible = true, cs = null, rtl = false;
  const color = (name, fb) => cs.getPropertyValue(name).trim() || fb;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = sec.clientWidth; h = sec.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    frame();
  }

  // --- subject-specific state and drawing ---
  const STAGES = ['Addition', 'Division', 'Final Result'], PENDING = 0, RUN = 1, OK = 2, FAIL = 3, SKIP = 4;
  const builds = [];
  let num = 20, wait = 0, failNext = false;
  const newBuild = () => { builds.unshift({ n: num++, s: [RUN, PENDING, PENDING], p: 0, done: false }); if (builds.length > 5) builds.pop(); };
  const status = b => b.s.includes(FAIL) ? 'FAILURE at ' + STAGES[b.s.indexOf(FAIL)] : b.done ? 'SUCCESS' : 'running ' + STAGES[b.s.indexOf(RUN)] + '…';
  function fail(b) { const i = b.s.indexOf(RUN); b.s[i] = FAIL; for (let k = i + 1; k < 3; k++) b.s[k] = SKIP; b.done = true; wait = 90; }

  function step() {
    const b = builds[0];
    if (!b || b.done) { if (--wait <= 0) newBuild(); return; }
    b.p += 0.014;
    if (failNext && b.p > 0.5) { failNext = false; return fail(b); }
    if (b.p < 1) return;
    const i = b.s.indexOf(RUN); b.s[i] = OK; b.p = 0;
    if (i < 2) b.s[i + 1] = RUN; else { b.done = true; wait = 90; }
  }

  function draw() {
    const run = color('--cy', '#7fe0ff'), ok = color('--ok', '#5be3a0'), bad = color('--red', '#ff7a7a'), dim = color('--dim', '#7895bf'), fg = color('--fg', '#eaf3ff');
    const cw = 66, rh = 22, lw = 38, W = lw + cw * 3, left = rtl ? w * 0.03 : w * 0.97 - W, top = 26;
    const hotRow = pointer.inside ? Math.floor((pointer.y - top - rh) / rh) : -1, shown = builds[hotRow] || builds[0];
    ctx.font = '9px ui-monospace, Menlo, Consolas, monospace'; ctx.textAlign = 'center'; ctx.direction = 'ltr';
    ctx.globalAlpha = 0.3; ctx.fillStyle = fg;
    STAGES.forEach((s, i) => ctx.fillText(s, left + lw + cw * i + cw / 2, top + 14));
    builds.forEach((b, r) => {
      const y = top + rh * (r + 1), hot = b === shown && hotRow >= 0;
      ctx.globalAlpha = hot ? 0.5 : 0.28; ctx.fillStyle = fg; ctx.fillText('#' + b.n, left + lw / 2, y + 14);
      b.s.forEach((st, i) => {
        const x = left + lw + cw * i + 2;
        ctx.globalAlpha = (hot ? 0.45 : 0.24) * (r ? 0.75 : 1);
        if (st === SKIP || st === PENDING) { ctx.strokeStyle = dim; ctx.setLineDash([3, 3]); ctx.strokeRect(x, y + 2, cw - 4, rh - 4); ctx.setLineDash([]); return; }
        ctx.fillStyle = st === OK ? ok : st === FAIL ? bad : run;
        ctx.fillRect(x, y + 2, st === RUN ? (cw - 4) * b.p : cw - 4, rh - 4);
        if (st === RUN) { ctx.strokeStyle = run; ctx.strokeRect(x, y + 2, cw - 4, rh - 4); }
      });
    });
    if (shown) {
      ctx.globalAlpha = 0.4; ctx.fillStyle = shown.s.includes(FAIL) ? bad : shown.done ? ok : run;
      ctx.textAlign = rtl ? 'left' : 'right';
      ctx.fillText('#' + shown.n + ' ' + status(shown), rtl ? left : left + W, top + rh * 6 + 14);
    }
  }

  function frame() {
    cs = getComputedStyle(document.documentElement); rtl = getComputedStyle(sec).direction === 'rtl';
    ctx.clearRect(0, 0, w, h); draw(); ctx.globalAlpha = 1;
  }
  function loop() {
    raf = 0;
    if (!visible || document.hidden || reduced.matches) return;
    step(); frame();
    raf = requestAnimationFrame(loop);
  }
  const start = () => { if (!raf) raf = requestAnimationFrame(loop); };
  const at = e => { const r = sec.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; };

  sec.addEventListener('pointermove', e => { at(e); pointer.inside = true; });
  sec.addEventListener('pointerleave', () => { pointer.inside = false; });
  sec.addEventListener('pointerdown', () => {
    const b = builds[0];
    if (b && !b.done) fail(b); else failNext = true; // between builds: the next one fails mid-stage
    if (reduced.matches) frame();
  });
  new ResizeObserver(resize).observe(sec);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(sec);
  new MutationObserver(() => { if (reduced.matches) frame(); }).observe(document.documentElement, { attributes: true }); // theme / language (dir) toggles
  document.addEventListener('visibilitychange', start);
  reduced.addEventListener('change', () => { frame(); start(); });
  for (let i = 0; i < 900; i++) { if (i === 300) failNext = true; step(); } // warm up: a short history with one failed build
  resize(); start();
})();
