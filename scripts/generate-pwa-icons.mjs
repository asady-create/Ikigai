import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", "icons");

const ACCENT = [0x0d, 0x5c, 0x63, 0xff];
const PAPER = [0xf3, 0xf4, 0xf6, 0xff];
const WHITE = [0xff, 0xff, 0xff, 0xff];

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([u32(data.length), t, data, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function blend(dst, i, [r, g, b, a], cover) {
  const ca = (a / 255) * cover;
  if (ca <= 0) return;
  const inv = 1 - ca;
  dst[i] = Math.round(dst[i] * inv + r * ca);
  dst[i + 1] = Math.round(dst[i + 1] * inv + g * ca);
  dst[i + 2] = Math.round(dst[i + 2] * inv + b * ca);
  dst[i + 3] = 255;
}

function circleCover(px, py, cx, cy, radius) {
  const d = Math.hypot(px + 0.5 - cx, py + 0.5 - cy);
  const aa = 0.75;
  if (d <= radius - aa) return 1;
  if (d >= radius + aa) return 0;
  return (radius + aa - d) / (2 * aa);
}

function fill(rgba, size, color) {
  for (let i = 0; i < size * size; i++) {
    rgba[i * 4] = color[0];
    rgba[i * 4 + 1] = color[1];
    rgba[i * 4 + 2] = color[2];
    rgba[i * 4 + 3] = color[3];
  }
}

function paintMark(rgba, size, inset) {
  const cx = size / 2;
  const cy = size / 2;
  const field = size * (1 - inset * 2);
  const offset = field * 0.16;
  const radius = field * 0.28;
  const stroke = Math.max(2, size * 0.018);
  const centers = [
    [cx, cy - offset],
    [cx + offset, cy],
    [cx, cy + offset],
    [cx - offset, cy],
  ];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      let fillAmt = 0;
      let strokeAmt = 0;
      for (const [ox, oy] of centers) {
        fillAmt = Math.max(fillAmt, circleCover(x, y, ox, oy, radius - stroke));
        strokeAmt = Math.max(
          strokeAmt,
          Math.max(
            0,
            circleCover(x, y, ox, oy, radius) -
              circleCover(x, y, ox, oy, radius - stroke)
          )
        );
      }
      const core = circleCover(x, y, cx, cy, field * 0.07);
      blend(rgba, i, WHITE, fillAmt * 0.22);
      blend(rgba, i, PAPER, strokeAmt * 0.95);
      blend(rgba, i, PAPER, core);
    }
  }
}

function makeIcon(size, { maskable = false } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  fill(rgba, size, ACCENT);
  paintMark(rgba, size, maskable ? 0.18 : 0.1);
  return encodePng(size, size, rgba);
}

function makeApple(size) {
  const rgba = Buffer.alloc(size * size * 4);
  fill(rgba, size, ACCENT);
  paintMark(rgba, size, 0.12);
  return encodePng(size, size, rgba);
}

mkdirSync(OUT, { recursive: true });

const files = {
  "icon-192.png": makeIcon(192),
  "icon-512.png": makeIcon(512),
  "icon-192-maskable.png": makeIcon(192, { maskable: true }),
  "icon-512-maskable.png": makeIcon(512, { maskable: true }),
  "apple-touch-icon.png": makeApple(180),
};

for (const [name, buf] of Object.entries(files)) {
  writeFileSync(join(OUT, name), buf);
  console.log(`wrote public/icons/${name} (${buf.length} bytes)`);
}
