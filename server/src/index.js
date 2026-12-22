import { DurableObject } from "cloudflare:workers";
import { api } from "./api.js";
export { Accounts } from "./accounts.js";

// Кто сейчас играет с PUZZI. Мод раз в 30 секунд шлёт {me, q}: свой хеш и хеши игроков из таба,
// в ответ получает {on}: кто из q тоже с PUZZI. Без отметки игрок забывается через 90 секунд.
// Список лежит и в хранилище: через ~10 секунд тишины Cloudflare выгружает объект из памяти.
const TTL = 90_000, SAVE = 45_000, MAX_Q = 200, MAX_ONLINE = 50_000, MAX_BODY = 16_384;
const ok = (h) => typeof h === "string" && /^[0-9a-f]{32}$/.test(h);
const bad = (status) => Response.json({ on: [] }, { status });

export class Room extends DurableObject {
  seen = new Map(); // хеш → последняя отметка
  saved = new Map(); // хеш → отметка, записанная в хранилище
  swept = Date.now();

  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS seen (h TEXT PRIMARY KEY, t INTEGER NOT NULL) WITHOUT ROWID");
    for (const { h, t } of this.sql.exec("SELECT h, t FROM seen")) { this.seen.set(h, t); this.saved.set(h, t); }
  }

  sweep(now) {
    this.swept = now;
    for (const [h, t] of this.seen) if (now - t > TTL) {
      this.seen.delete(h);
      if (this.saved.delete(h)) this.sql.exec("DELETE FROM seen WHERE h = ?", h);
    }
  }

  async ask(me, q) {
    const now = Date.now();
    if (now - this.swept > 10_000) this.sweep(now);
    if (this.seen.has(me) || this.seen.size < MAX_ONLINE) {
      this.seen.set(me, now);
      // пишем через раз: на бесплатном тарифе записи считаются
      if (now - (this.saved.get(me) ?? 0) > SAVE) {
        this.saved.set(me, now);
        this.sql.exec("INSERT INTO seen (h, t) VALUES (?, ?) ON CONFLICT (h) DO UPDATE SET t = excluded.t", me, now);
      }
    }
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(now + TTL + 30_000);
    return q.filter((h) => now - (this.seen.get(h) ?? 0) <= TTL);
  }

  // уборка, когда все вышли и запросов больше нет
  async alarm() {
    this.sweep(Date.now());
    if (this.seen.size) await this.ctx.storage.setAlarm(Date.now() + TTL + 30_000);
  }
}

export default {
  async fetch(req, env, ctx) {
    const { pathname } = new URL(req.url);
    if (pathname.startsWith("/api/")) return api(req, env, pathname, ctx);
    if (req.method !== "POST" || pathname !== "/") return env.ASSETS.fetch(req);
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
