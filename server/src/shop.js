import { DurableObject } from "cloudflare:workers";

// Доступ к визуалам: сроки, заявки на оплату и админка. Общая база с аккаунтами (accounts.js наследует этот класс).
const DAY = 86_400_000, HOUR = 3_600_000;
export const PLANS = { m1: { days: 30, sum: 50 }, m3: { days: 90, sum: 100 }, ever: { days: 0, sum: 200 } }; // days 0 — навсегда; суммы в гривнах
// логин админа хешем: открытым текстом в публичном репозитории ему делать нечего
const ADMIN = "1e86f87e798155831fb8f0a4e231134c7ca40725749c4c7eb754dafee20705c9";
const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");
const err = (status, error) => ({ status, error });
const LOGIN = err(401, "Нужно войти");
const like = (s) => s.replace(/[\\%_]/g, "\\$&");

export class Shop extends DurableObject {
  setupShop(cols) {
    if (!cols.includes("till")) this.sql.exec("ALTER TABLE users ADD COLUMN till INTEGER NOT NULL DEFAULT 0"); // доступ до; 0 — нет, -1 — навсегда
    // state: new — ждём оплату, paid — человек нажал «Я оплатил», done — подтверждена, no — отклонена
    this.sql.exec(`CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, plan TEXT NOT NULL, sum INTEGER NOT NULL, ton TEXT,
      code TEXT NOT NULL UNIQUE, method TEXT NOT NULL, state TEXT NOT NULL, created INTEGER NOT NULL, closed INTEGER)`);
    this.sql.exec("CREATE INDEX IF NOT EXISTS orders_uid ON orders (uid, state)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID");
  }
  get(k) { return this.one("SELECT v FROM settings WHERE k = ?", k)?.v ?? null; }
  set(k, v) { this.sql.exec("INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v", k, v); }

  /** админ запоминается по номеру аккаунта: если логин когда-нибудь освободится, новый владелец логина админом не станет */
  async isAdmin(u) {
    const id = this.get("admin");
    if (id !== null) return Number(id) === u.id;
    if ((await sha("puzzi-admin:" + u.lc)) !== ADMIN) return false;
    this.set("admin", String(u.id));
    return true;
  }
  /** срок для ответа: 0 — нет доступа, -1 — навсегда, иначе время в мс */
  async access(u) {
    if (await this.isAdmin(u)) return { till: -1, admin: true };
    return { till: u.till > 0 && u.till <= Date.now() ? 0 : u.till, admin: false };
  }
  /** добавить дни к текущему сроку; 0 — навсегда */
  extend(id, days) {
    const u = this.one("SELECT till FROM users WHERE id = ?", id);
    if (!u) return null;
    const till = !days || u.till === -1 ? -1 : Math.max(Date.now(), u.till) + days * DAY;
    this.sql.exec("UPDATE users SET till = ? WHERE id = ?", till, id);
    return till;
  }

  pay() {
    const card = this.get("card"), ton = this.get("ton"), rate = Number(this.get("rate"));
    return { card: card || null, holder: this.get("holder") || null, ton: ton && rate > 0 ? ton : null, rate: rate > 0 ? rate : null };
  }
  view(o) {
    const p = this.pay();
    return o && { code: o.code, plan: o.plan, sum: o.sum, ton: o.ton, method: o.method, state: o.state, created: o.created, to: o.method === "ton" ? p.ton : p.card, holder: o.method === "card" ? p.holder : null };
  }
  openOrder(uid) { return this.one("SELECT * FROM orders WHERE uid = ? AND state IN ('new', 'paid') ORDER BY id DESC LIMIT 1", uid); }

  async shop(token) {
    const p = this.pay(), u = token ? await this.who(token) : null;
    const last = u && !this.openOrder(u.id) ? this.one("SELECT * FROM orders WHERE uid = ? ORDER BY id DESC LIMIT 1", u.id) : null;
    return { status: 200, plans: PLANS, card: !!p.card, ton: !!p.ton, ...(u && { ...(await this.access(u)), order: this.view(this.openOrder(u.id)) ?? null, refused: last?.state === "no" }) };
  }
  async order({ token, plan, method }) {
    const u = await this.who(token);
    if (!u) return LOGIN;
    const lim = this.hit("ord:" + u.id, 15, HOUR);
    if (lim) return lim;
    const p = this.pay();
    if (!p[method]) return err(409, "Этот способ оплаты сейчас не работает");
    const was = this.openOrder(u.id);
    if (was?.state === "paid") return err(409, "Прошлая оплата ещё проверяется");
    this.sql.exec("DELETE FROM orders WHERE uid = ? AND state = 'new'", u.id);
    const { sum } = PLANS[plan], ton = method === "ton" ? (Math.ceil((sum / p.rate) * 100) / 100).toFixed(2) : null;
    const code = "PZ" + [...crypto.getRandomValues(new Uint8Array(6))].map((x) => ABC[x & 31]).join("");
    const o = this.one("INSERT INTO orders (uid, plan, sum, ton, code, method, state, created) VALUES (?, ?, ?, ?, ?, ?, 'new', ?) RETURNING *", u.id, plan, sum, ton, code, method, Date.now());
    return { status: 200, order: this.view(o) };
  }
  /** «Я оплатил»: заявка уходит админу на проверку */
  async orderPaid({ token, mail, tg }) {
    const u = await this.who(token);
    if (!u) return LOGIN;
    const o = this.one("UPDATE orders SET state = 'paid', created = ? WHERE uid = ? AND state = 'new' RETURNING *", Date.now(), u.id);
    if (!o) return err(409, "Заявка уже закрыта. Обнови страницу.");
    const id = this.get("admin"), a = id && this.one("SELECT * FROM users WHERE id = ?", Number(id));
    const m = { type: "sale", login: u.login, plan: o.plan, sum: o.sum, ton: o.ton, code: o.code, method: o.method };
    const send = [];
    if (a && tg && a.tg != null) send.push({ ...m, chat: a.tg });
    if (a && mail && a.email && a.verified && !this.hit("mail:sale", 60, DAY)) send.push({ ...m, to: a.email });
    return { status: 200, order: this.view(o), send };
  }
  async orderCancel({ token }) {
    const u = await this.who(token);
    if (!u) return LOGIN;
    this.sql.exec("DELETE FROM orders WHERE uid = ? AND state = 'new'", u.id);
    return { status: 200 };
  }

  // ---------- админка ----------
  /** чужим отвечаем так же, как на несуществующий адрес */
  async boss(token) {
    const u = await this.who(token);
    return !u ? LOGIN : (await this.isAdmin(u)) ? { u } : err(404, "Нет такого адреса");
  }
  person(u) { return { id: u.id, login: u.login, nick: u.nick, email: u.email, created: u.created, till: Number(this.get("admin")) === u.id || u.till === -1 ? -1 : u.till > Date.now() ? u.till : 0, boss: Number(this.get("admin")) === u.id }; }
  async panel({ token }) {
    const b = await this.boss(token);
    if (!b.u) return b;
    const orders = this.sql.exec("SELECT o.*, u.login FROM orders o JOIN users u ON u.id = o.uid WHERE o.state != 'new' ORDER BY (o.state = 'paid') DESC, COALESCE(o.closed, o.created) DESC LIMIT 60").toArray();
    const s = this.one("SELECT COUNT(*) AS users, SUM(till = -1 OR till > ?) AS active FROM users", Date.now()), m = this.one("SELECT COALESCE(SUM(sum), 0) AS n FROM orders WHERE state = 'done'");
    return {
      status: 200, users: s.users, active: s.active ?? 0, earned: m.n, notify: { mail: !!(b.u.email && b.u.verified), telegram: b.u.tg != null },
      pay: { card: this.get("card") ?? "", holder: this.get("holder") ?? "", ton: this.get("ton") ?? "", rate: this.get("rate") ?? "" },
      orders: orders.map((o) => ({ id: o.id, login: o.login, plan: o.plan, sum: o.sum, ton: o.ton, code: o.code, method: o.method, state: o.state, at: o.closed ?? o.created })),
    };
  }
  async findUsers({ token, q }) {
    const b = await this.boss(token);
    if (!b.u) return b;
    const s = like(q.trim().toLowerCase());
    const l = s ? this.sql.exec("SELECT * FROM users WHERE lc LIKE ?1 ESCAPE '\\' OR lower(nick) LIKE ?1 ESCAPE '\\' OR email LIKE ?1 ESCAPE '\\' ORDER BY (lc = ?2 OR lower(nick) = ?2) DESC, id DESC LIMIT 30", `%${s}%`, q.trim().toLowerCase()) : this.sql.exec("SELECT * FROM users ORDER BY id DESC LIMIT 30");
    return { status: 200, list: l.toArray().map((u) => this.person(u)) };
  }
  /** days: число дней, 0 — навсегда, -1 — забрать доступ */
  async grant({ token, id, days }) {
    const b = await this.boss(token);
    if (!b.u) return b;
    if (days === -1) this.sql.exec("UPDATE users SET till = 0 WHERE id = ?", id); else this.extend(id, days);
    const u = this.one("SELECT * FROM users WHERE id = ?", id);
    return u ? { status: 200, person: this.person(u) } : err(404, "Такого аккаунта нет");
  }
  async decide({ token, id, yes }) {
    const b = await this.boss(token);
    if (!b.u) return b;
    // сначала закрываем заявку, потом выдаём: двойное нажатие не выдаст срок дважды
    const o = this.one("UPDATE orders SET state = ?, closed = ? WHERE id = ? AND state = 'paid' RETURNING *", yes ? "done" : "no", Date.now(), id);
    if (!o) return err(409, "Эта заявка уже закрыта");
    if (yes) this.extend(o.uid, PLANS[o.plan].days);
    return { status: 200 };
  }
  async setPay({ token, card, holder, ton, rate }) {
    const b = await this.boss(token);
    if (!b.u) return b;
    for (const [k, v] of Object.entries({ card, holder, ton, rate })) this.set(k, v);
    return { status: 200 };
  }
}
