import { DurableObject } from "cloudflare:workers";

// Кто сейчас играет с PUZZI. Мод раз в 30 секунд шлёт {me, q}: свой хеш и хеши игроков из таба,
// в ответ получает {on}: кто из q тоже с PUZZI. Всё хранится только в памяти и забывается через 90 секунд.
const TTL = 90_000, MAX_Q = 200, MAX_ONLINE = 50_000, MAX_BODY = 16_384;
const ok = (h) => typeof h === "string" && /^[0-9a-f]{32}$/.test(h);
const bad = (status) => Response.json({ on: [] }, { status });

export class Room extends DurableObject {
  seen = new Map();
  swept = 0;

  ask(me, q) {
    const now = Date.now();
    if (now - this.swept > 10_000) {
      this.swept = now;
      for (const [h, t] of this.seen) if (now - t > TTL) this.seen.delete(h);
    }
    if (this.seen.has(me) || this.seen.size < MAX_ONLINE) this.seen.set(me, now);
    return q.filter((h) => now - (this.seen.get(h) ?? 0) <= TTL);
  }
}

export default {
  async fetch(req, env) {
    if (req.method !== "POST") return new Response("PUZZI presence: ok");
    if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return bad(413);
    let d;
    try {
      const s = await req.text();
      if (s.length > MAX_BODY) return bad(413);
      d = JSON.parse(s);
    } catch { return bad(400); }
    if (!ok(d?.me) || !Array.isArray(d.q)) return bad(400);
    const on = await env.ROOM.get(env.ROOM.idFromName("all")).ask(d.me, d.q.slice(0, MAX_Q).filter(ok));
    return Response.json({ on });
  },
};
