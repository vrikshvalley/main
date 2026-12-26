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
  retreatSeconds: 1.25,
  cursorFollowSeconds: 0.055,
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

function noise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const u = fract(x);
  const v = fract(y);
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  return mix(mix(hash(ix, iy), hash(ix + 1, iy), a), mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), a), b);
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

  const lush = new Image();
  lush.src = '/hero/moss-lush.webp';

  const W = CONFIG.maskWidth;
  const H = CONFIG.maskHeight;
  const N = W * H;

  const mask = document.createElement('canvas');
  mask.width = W;
  mask.height = H;
  const mctx = mask.getContext('2d');
  const pixels = mctx.createImageData(W, H);
  const values = new Float32Array(N);
  const edge = new Float32Array(N);
  const grain = new Float32Array(N);

  for (let y = 0, p = 0; y < H; y++) {
    for (let x = 0; x < W; x++, p++) {
      edge[p] =
        (noise(x / 15, y / 15) - 0.5) * 0.31 +
        (noise(x / 5.5, y / 5.5) - 0.5) * 0.16 +
        (noise(x / 2.1, y / 2.1) - 0.5) * 0.055;
      grain[p] = 0.6 * noise(x / 5, y / 5) + 0.4 * noise(x / 1.6, y / 1.6);
      pixels.data[p * 4] = 255;
      pixels.data[p * 4 + 1] = 255;
      pixels.data[p * 4 + 2] = 255;
    }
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

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motion.matches;
  const onMotionChange = (e) => {
    reducedMotion = e.matches;
  };
  motion.addEventListener?.('change', onMotionChange);

  function buildMossTexture() {
    const tw = lush.naturalWidth;
    const th = lush.naturalHeight;
    const b = document.createElement('canvas');
    const a = document.createElement('canvas');
    b.width = a.width = tw;
    b.height = a.height = th;
    const bc = b.getContext('2d', { willReadFrequently: true });
    const ac = a.getContext('2d', { willReadFrequently: true });
    bc.drawImage(bare, 0, 0, tw, th);
    ac.drawImage(lush, 0, 0, tw, th);
    const pd = bc.getImageData(0, 0, tw, th);
    const md = ac.getImageData(0, 0, tw, th);
    const bp = pd.data;
    const mp = md.data;

    const sw = Math.ceil(tw / 4);
    const sh = Math.ceil(th / 4);
    const wood = new Float32Array(sw * sh);
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const i = (Math.min(th - 1, y * 4 + 2) * tw + Math.min(tw - 1, x * 4 + 2)) * 4;
        wood[y * sw + x] = smooth(-2, 12, bp[i] - bp[i + 1]);
      }
    }

    const near = new Float32Array(sw * sh);
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        let v = 0;
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -3; dx <= 3; dx++) {
            if (dx * dx + dy * dy > 10) continue;
            const xx = x + dx;
            const yy = y + dy;
            if (xx >= 0 && xx < sw && yy >= 0 && yy < sh) {
              v = Math.max(v, wood[yy * sw + xx] * (1 - 0.1 * Math.hypot(dx, dy)));
            }
          }
        }
        near[y * sw + x] = v;
      }
    }

    for (let y = 0; y < th; y++) {
      for (let x = 0; x < tw; x++) {
        const i = (y * tw + x) * 4;
        const br = bp[i];
        const bg = bp[i + 1];
        const bb = bp[i + 2];
        const mr = mp[i];
        const mg = mp[i + 1];
        const mb = mp[i + 2];
        const woodHere = smooth(-4, 10, br - bg);
        const inVicinity = near[Math.floor(y / 4) * sw + Math.floor(x / 4)];
        const addedGreen = mg - mr - (bg - br);
        const difference = Math.max(Math.abs(mr - br), Math.abs(mg - bg), Math.abs(mb - bb));
        const mossColor = smooth(-6, 9, mg - mr);
        const grew = smooth(3, 20, addedGreen);
        const changed = smooth(8, 27, difference);
        const inside = woodHere * Math.max(mossColor * grew, smooth(0, 17, addedGreen) * changed);
        const tinyTuft = inVicinity * mossColor * changed * smooth(15, 38, difference) * 0.9;
        mp[i + 3] = Math.round(255 * clamp(Math.max(inside, tinyTuft)));
      }
    }
    texture.width = tw;
    texture.height = th;
    texture.getContext('2d').putImageData(md, 0, 0);
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, height);
    if (!ready) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(texture, fit.x, fit.y, fit.w, fit.h);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, fit.x, fit.y, fit.w, fit.h);
    ctx.globalCompositeOperation = 'source-over';
  }

  function resize() {
    width = hero.clientWidth;
    height = hero.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);
    reveal.width = Math.max(1, Math.round(width * dpr));
    reveal.height = Math.max(1, Math.round(height * dpr));
    const iw = bare.naturalWidth || 1920;
    const ih = bare.naturalHeight || 1080;
    const s = Math.max(width / iw, height / ih);
    fit.w = iw * s;
    fit.h = ih * s;
    fit.x = (width - fit.w) * 0.5;
    fit.y = (height - fit.h) * 0.5;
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

    for (let y = 0; y < H; y++) {
      const dy = (y + 0.5 - my) * sy;
      for (let x = 0; x < W; x++, p++) {
        let target = 0;
        if (visible) {
          const dx = (x + 0.5 - mx) * sx;
          if (Math.abs(dx) < radius * 1.3 && Math.abs(dy) < radius * 1.3) {
            const d = Math.sqrt(dx * dx + dy * dy) * invR;
            target = 1 - smooth(1 - CONFIG.feather, 1.06, d + edge[p]);
          }
        }
        let v = mix(values[p], target, target > values[p] ? grow : decay);
        if (v < 0.009) v = 0;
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

    mctx.putImageData(pixels, 0, 0);
    render();
    if (active || nonzero) raf = requestAnimationFrame(tick);
    else last = 0;
  }

  function point(e) {
    if (e.pointerType === 'touch' && e.type === 'pointermove' && !active) return;
    const r = hero.getBoundingClientRect();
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
  ro.observe(hero);

  Promise.all([loadImage(bare), loadImage(lush)])
    .then(() => {
      if (destroyed) return;
      buildMossTexture();
      ready = true;
      bare.setAttribute('data-ready', 'true');
      reveal.setAttribute('data-ready', 'true');
      resize();
      if (active) schedule();
    })
    .catch((err) => console.error('Unable to initialize moss effect:', err));

  return () => {
    destroyed = true;
    if (raf) cancelAnimationFrame(raf);
    ro.disconnect();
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
