// Prepares the home hero's pictures. Run after changing either photo:
//   node tools/moss-layer.mjs
// In:  the two bark-hero-*-4k.webp photos in public/hero, the same shot bare and mossy
// Out: public/hero/moss-bare*, the photo, and public/hero/moss-layer*, the mossy
//      branch alone on a transparent ground, which lib/moss.js draws over it.
import sharp from "sharp";

const BARE = "public/hero/bark-hero-moss-free-4k.webp";
const LUSH = "public/hero/bark-hero-dense-moss-4k.webp";

// Width of the copies visitors get. The 4K photos are enlargements, so wider copies
// weigh more without showing more.
const WIDTH = 2560;
const SCALE = WIDTH / 1920; // the blurs below were chosen at 1920

// Portrait phones only ever show this part of the photo (styles/pondHero.scss).
// Their copies are blurred outside it, which weighs almost nothing.
const PHONE = { left: 0.27, right: 0.71, bottom: 0.94, fade: 0.02 };

const smooth = (lo, hi, v) => {
  const f = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  return f * f * (3 - 2 * f);
};

const pixels = (file, blur) => {
  const image = sharp(file).removeAlpha().resize(WIDTH);
  return (blur ? image.blur(blur * SCALE) : image).raw().toBuffer({ resolveWithObject: true });
};
const [{ data: bare, info }, { data: lush }, { data: calmBare }, { data: calmLush }, { data: softBare }, { data: softLush }] =
  await Promise.all([pixels(BARE), pixels(LUSH), pixels(BARE, 3), pixels(LUSH, 3), pixels(BARE, 40), pixels(LUSH, 10)]);
const { width, height } = info;

// The branch is where the two photos differ. Their backgrounds match to within a few
// shades (under 12 of 255), so the cut can run a few pixels outside it without showing.
const differs = Buffer.alloc(width * height);
for (let p = 0; p < differs.length; p++) {
  const i = p * 3;
  const by = Math.max(...[i, i + 1, i + 2].map((c) => Math.abs(calmLush[c] - calmBare[c])));
  differs[p] = Math.min(255, Math.max(0, by - 12) * 8);
}
const around = await sharp(differs, { raw: { width, height, channels: 1 } })
  .blur(4 * SCALE)
  .extractChannel(0)
  .raw()
  .toBuffer();

const phoneView = (x, y) =>
  smooth(PHONE.left - PHONE.fade, PHONE.left, x / width) *
  (1 - smooth(PHONE.right, PHONE.right + PHONE.fade, x / width)) *
  (1 - smooth(PHONE.bottom, PHONE.bottom + PHONE.fade, y / height));

const photoPhone = Buffer.alloc(width * height * 3);
const moss = Buffer.alloc(width * height * 4);
const mossPhone = Buffer.alloc(width * height * 4);
for (let y = 0, p = 0; y < height; y++) {
  for (let x = 0; x < width; x++, p++) {
    const seen = phoneView(x, y);
    const alpha = smooth(8, 90, around[p]);
    for (let c = 0; c < 3; c++) {
      photoPhone[p * 3 + c] = Math.round(softBare[p * 3 + c] + (bare[p * 3 + c] - softBare[p * 3 + c]) * seen);
      // under fully clear pixels: a blur, so nothing dark bleeds into the edges
      moss[p * 4 + c] = alpha ? lush[p * 3 + c] : softLush[p * 3 + c];
      mossPhone[p * 4 + c] = alpha * seen ? lush[p * 3 + c] : softLush[p * 3 + c];
    }
    moss[p * 4 + 3] = Math.round(255 * alpha);
    mossPhone[p * 4 + 3] = Math.round(255 * alpha * seen);
  }
}

const from = (data, channels) => sharp(data, { raw: { width, height, channels } });
// The phone copies are packed harder: phones draw these pixels too small to tell.
const files = await Promise.all([
  from(bare, 3).avif({ quality: 70, effort: 6 }).toFile("public/hero/moss-bare.avif"),
  from(photoPhone, 3).avif({ quality: 58, effort: 6 }).toFile("public/hero/moss-bare-phone.avif"),
  from(moss, 4).avif({ quality: 62, effort: 6 }).toFile("public/hero/moss-layer.avif"),
  from(mossPhone, 4).avif({ quality: 52, effort: 6 }).toFile("public/hero/moss-layer-phone.avif"),
  // browsers without AVIF
  from(bare, 3).webp({ quality: 78, effort: 6 }).toFile("public/hero/moss-bare.webp"),
  from(moss, 4).webp({ quality: 80, effort: 6 }).toFile("public/hero/moss-layer.webp"),
]);
console.log(files.map((f) => `${f.format} ${Math.round(f.size / 1024)} KB`).join(", "));
