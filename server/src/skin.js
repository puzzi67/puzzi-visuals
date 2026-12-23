// Проверка картинки скина. Наружу отдаём не то, что прислали, а собранный заново PNG: только пиксели, без посторонних данных.
export const MAX_PNG = 32_768;
const SIG = [137, 80, 78, 71, 13, 10, 26, 10], CHAN = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (b) => { let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };

/** длина распакованных данных или -1; больше max не распаковываем */
async function inflated(parts, max) {
  try {
    let n = 0;
    const r = new Blob(parts).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
    for (;;) {
      const { done, value } = await r.read();
      if (done) return n;
      if ((n += value.length) > max) { await r.cancel().catch(() => {}); return -1; }
    }
  } catch { return -1; }
}

const BAD = { error: "Это не картинка PNG" }, SIZE = { error: "Скин должен быть 64×64 или 64×32" };
/** base64 → { png } или { error } */
export async function cleanSkin(s) {
  if (typeof s !== "string" || s.length > MAX_PNG * 1.4) return { error: "Файл слишком большой" };
  let b;
  try { b = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); } catch { return BAD; }
  if (b.length < 57 || SIG.some((x, i) => b[i] !== x)) return BAD;
  const v = new DataView(b.buffer), out = [b.subarray(0, 8)], idat = [];
  let at = 8, head = null, plte = false, end = false;
  while (at + 12 <= b.length && !end) {
    const len = v.getUint32(at), stop = at + 12 + len;
    if (stop > b.length || crc(b.subarray(at + 4, stop - 4)) !== v.getUint32(stop - 4)) return BAD;
    const type = String.fromCharCode(...b.subarray(at + 4, at + 8)), data = b.subarray(at + 8, stop - 4);
    if ((type === "IHDR") !== !head) return BAD;
    if (type === "IHDR") {
      if (len !== 13) return BAD;
      head = { w: v.getUint32(at + 8), h: v.getUint32(at + 12), depth: data[8], color: data[9] };
      if (head.w !== 64 || (head.h !== 64 && head.h !== 32)) return SIZE;
      if (!CHAN[head.color] || ![1, 2, 4, 8, 16].includes(head.depth) || data[10] || data[11]) return BAD;
      if (data[12]) return { error: "Пересохрани картинку без чересстрочной развёртки" };
    } else if (type === "PLTE") { if (plte || idat.length || len > 768 || len % 3) return BAD; plte = true; }
    else if (type === "tRNS") { if (idat.length || len > 256) return BAD; }
    else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") { if (len) return BAD; end = true; }
    else { at = stop; continue; }
    out.push(b.subarray(at, stop));
    at = stop;
  }
  if (!end || !idat.length || (head.color === 3 && !plte)) return BAD;
  const want = (Math.ceil((64 * CHAN[head.color] * head.depth) / 8) + 1) * head.h;
  if ((await inflated(idat, want)) !== want) return BAD;
  return { png: new Uint8Array(await new Blob(out).arrayBuffer()) };
}
