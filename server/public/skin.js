// Объёмный скин на обычном canvas: каждая грань — прямоугольник картинки, положенный наклоном.
const box = (u, v, w, h, d, x, y, grow = 0) => ({ u, v, w, h, d, x, y, grow });
const PARTS = (s) => { const a = s ? 3 : 4; return [ // x, y — центр по ширине и низ
  [box(0, 16, 4, 12, 4, -2, 0), box(0, 32, 4, 12, 4, -2, 0, 0.25)], [box(16, 48, 4, 12, 4, 2, 0), box(0, 48, 4, 12, 4, 2, 0, 0.25)],
  [box(16, 16, 8, 12, 4, 0, 12), box(16, 32, 8, 12, 4, 0, 12, 0.25)],
  [box(40, 16, a, 12, 4, -4 - a / 2, 12), box(40, 32, a, 12, 4, -4 - a / 2, 12, 0.25)], [box(32, 48, a, 12, 4, 4 + a / 2, 12), box(48, 48, a, 12, 4, 4 + a / 2, 12, 0.25)],
  [box(0, 0, 8, 8, 8, 0, 24), box(32, 0, 8, 8, 8, 0, 24, 0.5)],
]; };

/** любой источник 64×64 или 64×32 → canvas 64×64; у старых скинов левые рука и нога повторяют правые */
export function skinCanvas(src) {
  if (src.width !== 64 || (src.height !== 64 && src.height !== 32)) return null;
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  g.drawImage(src, 0, 0);
  if (src.height === 32) {
    const flip = (sx, sy, w, h, dx, dy) => { g.save(); g.translate(dx + w, dy); g.scale(-1, 1); g.drawImage(src, sx, sy, w, h, 0, 0, w, h); g.restore(); };
    for (const [u, tx] of [[0, 16], [40, 32]]) {
      flip(u + 4, 16, 4, 4, tx + 4, 48); flip(u + 8, 16, 4, 4, tx + 8, 48);
      flip(u, 20, 4, 12, tx + 8, 52); flip(u + 4, 20, 4, 12, tx + 4, 52); flip(u + 8, 20, 4, 12, tx, 52); flip(u + 12, 20, 4, 12, tx + 12, 52);
    }
    // шапка без единого прозрачного пикселя — это просто заливка фона
    const hat = g.getImageData(32, 0, 32, 16).data;
    if (!hat.some((v, i) => i % 4 === 3 && v < 128)) g.clearRect(32, 0, 32, 16);
  }
  return c;
}
/** у скина с тонкими руками четвёртый столбец руки пустой */
export const looksSlim = (c) => c.getContext("2d").getImageData(54, 20, 2, 12).data.every((v, i) => i % 4 !== 3 || v === 0);

/** yaw — поворот, 0 — лицом к нам */
export function drawSkin(cv, tex, slim, yaw) {
  const g = cv.getContext("2d"), K = cv.height / 38, P = 0.22, ca = Math.cos(yaw), sa = Math.sin(yaw), cp = Math.cos(P), sp = Math.sin(P);
  const pt = (x, y, z) => { const X = x * ca + z * sa, Z = -x * sa + z * ca; return [cv.width / 2 + X * K, cv.height / 2 - ((y - 16) * cp - Z * sp) * K, (y - 16) * sp + Z * cp]; };
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cv.width, cv.height);
  g.imageSmoothingEnabled = false;
  const parts = PARTS(slim).sort((a, b) => pt(a[0].x, a[0].y + a[0].h / 2, 0)[2] - pt(b[0].x, b[0].y + b[0].h / 2, 0)[2]);
  for (const layers of parts) for (const { u, v, w, h, d, x, y, grow: e } of layers) {
    const x0 = x - w / 2 - e, x1 = x + w / 2 + e, y0 = y - e, y1 = y + h + e, z0 = -d / 2 - e, z1 = d / 2 + e;
    const faces = [ // угол, конец по u, конец по v, картинка, свет
      [[x0, y1, z1], [x1, y1, z1], [x0, y0, z1], u + d, v + d, w, h, 0], [[x1, y1, z0], [x0, y1, z0], [x1, y0, z0], u + 2 * d + w, v + d, w, h, 0],
      [[x0, y1, z0], [x0, y1, z1], [x0, y0, z0], u, v + d, d, h, 0.22], [[x1, y1, z1], [x1, y1, z0], [x1, y0, z1], u + d + w, v + d, d, h, 0.22],
      [[x0, y1, z0], [x1, y1, z0], [x0, y1, z1], u + d, v, w, d, 0],
    ];
    for (const [a, b, c, tu, tv, tw, th, dark] of faces) {
      const A = pt(...a), B = pt(...b), C = pt(...c), ux = B[0] - A[0], uy = B[1] - A[1], vx = C[0] - A[0], vy = C[1] - A[1];
      if (ux * vy - uy * vx <= 0.01) continue; // смотрит от нас
      g.setTransform(ux / tw, uy / tw, vx / th, vy / th, A[0], A[1]);
      if (dark) g.filter = `brightness(${1 - dark})`;
      g.drawImage(tex, tu, tv, tw, th, 0, 0, tw, th);
      if (dark) g.filter = "none";
    }
  }
}
