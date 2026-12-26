/**
 * Interactive moss-growth hero background.
 * Reveals moss over a bare-bark image as the pointer moves or drags across the hero.
 */

const CONFIG = {
  radius: 185,
  radiusMin: 100,
  radiusMax: 265,
  radiusScale: 0.21,
  feather: 0.34,
  growthSeconds: 0.4,
  holdSeconds: 2, // grown moss stays this long after the pointer has passed, then retreats
  retreatSeconds: 1.25,
  cursorFollowSeconds: 0.055,
  restSeconds: 5.5, // drawing stops this long after the pointer does: the hold and the slowest fade are over by then
  maskWidth: 640,
  maskHeight: 360,
  maxDpr: 2,
};

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (lo, hi, v) => {
  const f = clamp((v - lo) / (hi - lo));
  return f * f * (3 - 2 * f);
};
const fract = (n) => n - Math.floor(n);
const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7 + 91.7) * 43758.5453);

/**
 * Smooth random values for a w x h grid, changing every `step` cells. Each random
 * corner is worked out once; asking for it from every cell froze the page for 0.1 s.
 */
function noiseField(w, h, step) {
  const cols = Math.floor((w - 1) / step) + 2;
  const rows = Math.floor((h - 1) / step) + 2;
  const corner = new Float64Array(cols * rows);
  for (let i = 0; i < corner.length; i++) corner[i] = hash(i % cols, Math.floor(i / cols));

  const field = new Float64Array(w * h);
  for (let y = 0, p = 0; y < h; y++) {
    const v = fract(y / step);
    const b = v * v * (3 - 2 * v);
    for (let x = 0; x < w; x++, p++) {
      const u = fract(x / step);
      const a = u * u * (3 - 2 * u);
      const i = Math.floor(y / step) * cols + Math.floor(x / step);
      field[p] = mix(mix(corner[i], corner[i + 1], a), mix(corner[i + cols], corner[i + cols + 1], a), b);
    }
  }
  return field;
}

const loadImage = (image) =>
  image.decode
    ? image.decode()
    : new Promise((ok, no) => {
        if (image.complete) ok();
        else {
          image.onload = ok;
          image.onerror = no;
        }
      });

export function createMoss(hero, bare, reveal) {
  if (!hero || !bare || !reveal) return () => {};
  const ctx = reveal.getContext('2d', { alpha: true });
  if (!ctx) return () => {};

  const W = CONFIG.maskWidth;
  const H = CONFIG.maskHeight;
  const N = W * H;

  const mask = document.createElement('canvas');
  mask.width = W;
  mask.height = H;
  const mctx = mask.getContext('2d');
  const pixels = mctx.createImageData(W, H);
  const values = new Float32Array(N);
  const hold = new Float32Array(N); // seconds each cell still waits before it retreats
  const edge = new Float32Array(N);
  const grain = new Float32Array(N);

  const [coarse, medium, fine, blotch, speck] = [15, 5.5, 2.1, 5, 1.6].map((step) => noiseField(W, H, step));
  for (let p = 0; p < N; p++) {
    edge[p] = (coarse[p] - 0.5) * 0.31 + (medium[p] - 0.5) * 0.16 + (fine[p] - 0.5) * 0.055;
    grain[p] = 0.6 * blotch[p] + 0.4 * speck[p];
  }

  const texture = document.createElement('canvas');
  let width = 0;
  let height = 0;
  let dpr = 1;
  const fit = { x: 0, y: 0, w: 0, h: 0 };
  let ready = false;
  let destroyed = false;
  let active = false;
  let pointerX = 0;
  let pointerY = 0;
  let cx = 0;
  let cy = 0;
  let radius = 0;
  let raf = 0;
  let last = 0;
  let wokenAt = 0;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motion.matches;
  const onMotionChange = (e) => {
    reducedMotion = e.matches;
  };
  motion.addEventListener?.('change', onMotionChange);

  /** Redraws the canvas, or only the part of it under these mask cells. */
  function render(left = 0, top = 0, right = W, bottom = H) {
    // three cells more on each side (the mask is enlarged smoothly), on whole pixels
    const x = Math.floor((fit.x + ((left - 3) * fit.w) / W) * dpr);
    const y = Math.floor((fit.y + ((top - 3) * fit.h) / H) * dpr);
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      x,
      y,
      Math.ceil((fit.x + ((right + 3) * fit.w) / W) * dpr) - x,
      Math.ceil((fit.y + ((bottom + 3) * fit.h) / H) * dpr) - y,
    );
    ctx.clip();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);
    if (ready) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(texture, fit.x, fit.y, fit.w, fit.h);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(mask, fit.x, fit.y, fit.w, fit.h);
    }
    ctx.restore();
  }

  function resize() {
    width = reveal.clientWidth;
    height = reveal.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);
    reveal.width = Math.max(1, Math.round(width * dpr));
    reveal.height = Math.max(1, Math.round(height * dpr));
    const iw = bare.naturalWidth || 1920;
    const ih = bare.naturalHeight || 1080;
    // the stylesheet decides where the photo sits; the moss is drawn exactly over it
    const canvasBox = reveal.getBoundingClientRect();
    const photo = bare.getBoundingClientRect();
    const s = Math.max(photo.width / iw, photo.height / ih);
    fit.w = iw * s;
    fit.h = ih * s;
    fit.x = photo.left - canvasBox.left + (photo.width - fit.w) * 0.5;
    fit.y = photo.top - canvasBox.top + (photo.height - fit.h) * 0.5;
    render();
  }

  function getRadius() {
    return clamp(
      Math.min(CONFIG.radius, Math.min(width, height) * CONFIG.radiusScale),
      CONFIG.radiusMin,
      CONFIG.radiusMax,
    );
  }

  function schedule() {
    wokenAt = performance.now();
    if (ready && !raf && !destroyed) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    raf = 0;
    if (destroyed) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    const follow = reducedMotion ? 1 : 1 - Math.exp(-dt / CONFIG.cursorFollowSeconds);
    cx = mix(cx, pointerX, follow);
    cy = mix(cy, pointerY, follow);
    const desired = active ? getRadius() : 0;
    radius = reducedMotion ? desired : mix(radius, desired, 1 - Math.exp(-dt / (active ? 0.23 : 0.18)));
    const grow = reducedMotion ? 1 : 1 - Math.exp(-dt / CONFIG.growthSeconds);
    const decay = reducedMotion ? 1 : 1 - Math.exp(-dt / CONFIG.retreatSeconds);
    const sx = fit.w / W;
    const sy = fit.h / H;
    const mx = (cx - fit.x) / sx;
    const my = (cy - fit.y) / sy;
    const invR = radius > 1 ? 1 / radius : 0;
    let nonzero = false;
    let p = 0;
    const visible = active && radius > 1;
    // the cells that change in this frame
    let left = W;
    let right = 0;
    let top = H;
    let bottom = 0;

    for (let y = 0; y < H; y++) {
      const dy = (y + 0.5 - my) * sy;
      const inReach = visible && Math.abs(dy) < radius * 1.3;
      for (let x = 0; x < W; x++, p++) {
        let target = 0;
        if (inReach) {
          const dx = (x + 0.5 - mx) * sx;
          if (Math.abs(dx) < radius * 1.3) {
            const d = Math.sqrt(dx * dx + dy * dy) * invR;
            target = 1 - smooth(1 - CONFIG.feather, 1.06, d + edge[p]);
          }
        }
        if (!target && !values[p]) continue; // bare bark, already clear
        const change = target - values[p];
        if (change > -0.002) hold[p] = reducedMotion ? 0 : CONFIG.holdSeconds;
        else if (hold[p] > 0) {
          hold[p] -= dt;
          nonzero = true;
          continue;
        }
        if (Math.abs(change) < 0.002) continue; // settled, nothing new to draw
        if (x < left) left = x;
        if (x >= right) right = x + 1;
        if (y < top) top = y;
        bottom = y + 1;
        let v = mix(values[p], target, change > 0 ? grow : decay);
        if (change < 0 && v < 0.06) v = 0; // already invisible, see alpha below
        values[p] = v;
        if (v > 0) nonzero = true;
        const alpha = smooth(0.06 + grain[p] * 0.17, 0.7 + grain[p] * 0.19, v);
        const i = p * 4;
        pixels.data[i] = 255;
        pixels.data[i + 1] = 255;
        pixels.data[i + 2] = 255;
        pixels.data[i + 3] = Math.round(alpha * 255);
      }
    }

    if (right) {
      mctx.putImageData(pixels, 0, 0, left, top, right - left, bottom - top);
      render(left, top, right, bottom);
    }
    if (active ? now - wokenAt < CONFIG.restSeconds * 1000 : nonzero) raf = requestAnimationFrame(tick);
    else last = 0;
  }

  function point(e) {
    if (e.pointerType === 'touch' && e.type === 'pointermove' && !active) return;
    const r = reveal.getBoundingClientRect();
    if (e.clientY > r.bottom) return leave(); // over the paper below the photo
    pointerX = e.clientX - r.left;
    pointerY = e.clientY - r.top;
    if (!active) {
      cx = pointerX;
      cy = pointerY;
      radius = 0;
    }
    active = true;
    schedule();
  }

  function leave() {
    active = false;
    schedule();
  }

  const onEnter = (e) => {
    if (e.pointerType !== 'touch') point(e);
  };
  const onDown = (e) => {
    if (e.pointerType === 'touch') {
      hero.setPointerCapture?.(e.pointerId);
      point(e);
    }
  };
  const onUp = (e) => {
    if (e.pointerType === 'touch') leave();
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      active = false;
      values.fill(0);
      pixels.data.fill(0);
      mctx.clearRect(0, 0, W, H);
      render();
    }
  };

  hero.addEventListener('pointerenter', onEnter);
  hero.addEventListener('pointermove', point, { passive: true });
  hero.addEventListener('pointerdown', onDown, { passive: true });
  hero.addEventListener('pointerup', onUp);
  hero.addEventListener('pointercancel', leave);
  hero.addEventListener('pointerleave', leave);
  window.addEventListener('blur', leave);
  window.addEventListener('keydown', onKeyDown);

  const ro = new ResizeObserver(resize);
  ro.observe(reveal);

  // The moss alone, cut out in advance by tools/moss-layer.mjs, in the same crop
  // and format as the photo the browser picked.
  async function loadMoss() {
    try {
      await loadImage(bare);
      const moss = new Image();
      moss.src = bare.currentSrc.replace('moss-bare', 'moss-layer');
      await loadImage(moss);
      if (destroyed) return;
      texture.width = moss.naturalWidth;
      texture.height = moss.naturalHeight;
      texture.getContext('2d').drawImage(moss, 0, 0);
      ready = true;
      reveal.setAttribute('data-ready', 'true');
      resize();
      if (active) schedule();
    } catch (err) {
      console.error('Unable to initialize moss effect:', err);
    }
  }
  loadMoss();
  bare.addEventListener('load', loadMoss); // turning a phone picks the other crop

  return () => {
    destroyed = true;
    if (raf) cancelAnimationFrame(raf);
    ro.disconnect();
    bare.removeEventListener('load', loadMoss);
    motion.removeEventListener?.('change', onMotionChange);
    hero.removeEventListener('pointerenter', onEnter);
    hero.removeEventListener('pointermove', point);
    hero.removeEventListener('pointerdown', onDown);
    hero.removeEventListener('pointerup', onUp);
    hero.removeEventListener('pointercancel', leave);
    hero.removeEventListener('pointerleave', leave);
    window.removeEventListener('blur', leave);
    window.removeEventListener('keydown', onKeyDown);
  };
}
