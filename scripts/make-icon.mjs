// Generates assets/icon.png (512px): an amber clock face on a dark rounded tile. No image deps.
import fs from 'node:fs';
import zlib from 'node:zlib';

const N = 512;
const px = Buffer.alloc(N * N * 4);
const smooth = (d) => Math.max(0, Math.min(1, 0.5 - d)); // anti-aliasing from signed distance (px)
const segDist = (x, y, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};
const over = (dst, c, a) => dst.map((v, i) => v * (1 - a) + c[i] * a);
const c = N / 2;
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const fx = x + 0.5, fy = y + 0.5;
  // rounded square tile
  const r = 110, half = N / 2 - 8;
  const qx = Math.max(Math.abs(fx - c) - (half - r), 0), qy = Math.max(Math.abs(fy - c) - (half - r), 0);
  const tile = smooth(Math.hypot(qx, qy) - r);
  let col = [15, 23, 32];
  const dist = Math.hypot(fx - c, fy - c);
  col = over(col, [245, 166, 35], smooth(Math.abs(dist - 150) - 22)); // amber ring
  col = over(col, [245, 166, 35], smooth(segDist(fx, fy, c, c, c, c - 95) - 16)); // minute hand
  col = over(col, [239, 68, 68], smooth(segDist(fx, fy, c, c, c + 70, c + 25) - 16)); // red hour hand
  col = over(col, [245, 245, 245], smooth(dist - 20)); // hub
  const i = (y * N + x) * 4;
  px[i] = col[0]; px[i + 1] = col[1]; px[i + 2] = col[2]; px[i + 3] = Math.round(tile * 255);
}
const raw = Buffer.alloc(N * (N * 4 + 1));
for (let y = 0; y < N; y++) px.copy(raw, y * (N * 4 + 1) + 1, y * N * 4, (y + 1) * N * 4);
const crcTable = Array.from({ length: 256 }, (_, n) => { let k = n; for (let j = 0; j < 8; j++) k = k & 1 ? 0xedb88320 ^ (k >>> 1) : k >>> 1; return k >>> 0; });
const crc = (b) => { let v = ~0; for (const x of b) v = crcTable[(v ^ x) & 255] ^ (v >>> 8); return (~v) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const cr = Buffer.alloc(4); cr.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, cr]);
};
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(N, 0); ihdr.writeUInt32BE(N, 4); ihdr[8] = 8; ihdr[9] = 6;
fs.mkdirSync('assets', { recursive: true });
fs.writeFileSync('assets/icon.png', Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log('wrote assets/icon.png');
