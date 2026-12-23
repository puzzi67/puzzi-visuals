import { DurableObject } from "cloudflare:workers";
import { api } from "./api.js";
export { Accounts } from "./accounts.js";

// Кто сейчас играет с PUZZI. Мод раз в 30 секунд шлёт {me, q}: свой хеш и хеши игроков из таба,
// в ответ получает {on}: кто из q тоже с PUZZI. Без отметки игрок забывается через 90 секунд.
// Ещё в ответе {skins}: хеш ника → картинка и модель, для всех из q, у кого на сайте есть скин.
// me: null — просто спросить скины, не отмечаясь (так мод делает в одиночной игре).
// Список лежит и в хранилище: через ~10 секунд тишины Cloudflare выгружает объект из памяти.
const TTL = 90_000, SAVE = 45_000, MAX_Q = 200, MAX_ONLINE = 50_000, MAX_BODY = 16_384;
const ok = (h) => typeof h === "string" && /^[0-9a-f]{32}$/.test(h);
const bad = (status) => Response.json({ on: [] }, { status });

export class Room extends DurableObject {
  seen = new Map(); // хеш → последняя отметка
  saved = new Map(); // хеш → отметка, записанная в хранилище
  skins = new Map(); // хеш ника → «хеш картинки» + s (тонкие руки) или w
  swept = Date.now();

  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS seen (h TEXT PRIMARY KEY, t INTEGER NOT NULL) WITHOUT ROWID");
    for (const { h, t } of this.sql.exec("SELECT h, t FROM seen")) { this.seen.set(h, t); this.saved.set(h, t); }
    this.sql.exec("CREATE TABLE IF NOT EXISTS skins (uid INTEGER PRIMARY KEY, nick TEXT NOT NULL UNIQUE, tag TEXT NOT NULL, png BLOB NOT NULL)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS skins_tag ON skins (tag)");
    for (const { nick, tag } of this.sql.exec("SELECT nick, tag FROM skins")) this.skins.set(nick, tag);
  }

  /** скин аккаунта; png = null — картинка прежняя, поменялись ник или модель */
  async putSkin(uid, nick, tag, png) {
    const old = this.sql.exec("SELECT nick, png FROM skins WHERE uid = ?", uid).toArray()[0];
    if (!png && !old) return;
    if (old) this.skins.delete(old.nick);
    // ник достаётся тому, кому его отдали аккаунты: у прежнего хозяина строка уходит
    this.sql.exec("DELETE FROM skins WHERE uid = ? OR nick = ?", uid, nick);
    this.sql.exec("INSERT INTO skins (uid, nick, tag, png) VALUES (?, ?, ?, ?)", uid, nick, tag, png ?? old.png);
    this.skins.set(nick, tag);
  }
  async dropSkin(uid) {
    const old = this.sql.exec("DELETE FROM skins WHERE uid = ? RETURNING nick", uid).toArray()[0];
    if (old) this.skins.delete(old.nick);
  }
  async skin(hash) { return this.sql.exec("SELECT png FROM skins WHERE tag IN (?, ?) LIMIT 1", hash + "s", hash + "w").toArray()[0]?.png ?? null; }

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
    const skins = {};
    for (const h of q) { const s = this.skins.get(h); if (s) skins[h] = s; }
    if (me === null) return { on: [], skins };
    if (this.seen.has(me) || this.seen.size < MAX_ONLINE) {
      this.seen.set(me, now);
      // пишем через раз: на бесплатном тарифе записи считаются
      if (now - (this.saved.get(me) ?? 0) > SAVE) {
        this.saved.set(me, now);
        this.sql.exec("INSERT INTO seen (h, t) VALUES (?, ?) ON CONFLICT (h) DO UPDATE SET t = excluded.t", me, now);
      }
    }
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(now + TTL + 30_000);
    return { on: q.filter((h) => now - (this.seen.get(h) ?? 0) <= TTL), skins };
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
    const room = env.ROOM.get(env.ROOM.idFromName("all"));
    if (pathname.startsWith("/skin/")) {
      const hash = /^\/skin\/([0-9a-f]{40})\.png$/.exec(pathname)?.[1], png = hash && req.method === "GET" ? await room.skin(hash) : null;
      if (!png) return new Response("Нет такого скина", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
      return new Response(png, { headers: { "content-type": "image/png", "cache-control": "public, max-age=604800, immutable", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'" } });
    }
    if (req.method !== "POST" || pathname !== "/") return env.ASSETS.fetch(req);
    if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return bad(413);
    let d;
    try {
      const s = await req.text();
      if (s.length > MAX_BODY) return bad(413);
      d = JSON.parse(s);
    } catch { return bad(400); }
    if ((d?.me !== null && !ok(d?.me)) || !Array.isArray(d.q)) return bad(400);
    return Response.json(await room.ask(d.me, d.q.slice(0, MAX_Q).filter(ok)));
  },
};
