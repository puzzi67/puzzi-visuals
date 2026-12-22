import { DurableObject } from "cloudflare:workers";

// Аккаунты PUZZI: логин, хеш пароля, хеш кода восстановления и входы. Почту не спрашиваем и не храним.
// Пароли, коды и токены в открытом виде не сохраняются нигде.
const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const SESSION = 90 * DAY, MAX_SESSIONS = 10;
const ITER = 100_000, ROUNDS = 3; // за один вызов Cloudflare даёт не больше 100 тысяч итераций
const enc = new TextEncoder();

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (s) => new Uint8Array(s.match(/../g).map((x) => parseInt(x, 16)));
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const sha = async (s) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));

async function slow(secret, salt) {
  let key = enc.encode(secret);
  for (let i = 0; i < ROUNDS; i++) {
    const k = await crypto.subtle.importKey("raw", key, "PBKDF2", false, ["deriveBits"]);
    key = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-512", salt, iterations: ITER }, k, 256));
  }
  return hex(key);
}
function same(a, b) {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % b.length);
  return d === 0;
}
// код восстановления: 20 знаков без похожих букв (100 бит)
const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => [...rnd(20)].map((x) => ABC[x & 31]).join("").replace(/(.{5})(?=.)/g, "$1-");
const cleanCode = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

const err = (status, error) => ({ status, error });
const WRONG = err(401, "Неверный логин или пароль");

export class Accounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, login TEXT NOT NULL, lc TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL, pass TEXT NOT NULL, code TEXT NOT NULL, created INTEGER NOT NULL)`);
    this.sql.exec("CREATE TABLE IF NOT EXISTS sessions (h TEXT PRIMARY KEY, uid INTEGER NOT NULL, kind TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL) WITHOUT ROWID");
    this.sql.exec("CREATE INDEX IF NOT EXISTS sessions_uid ON sessions (uid)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS limits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, till INTEGER NOT NULL) WITHOUT ROWID");
  }

  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0]; }

  /** считаем попытку сразу, до проверки пароля: иначе пачка одновременных запросов обойдёт лимит */
  hit(k, max, ms) {
    const now = Date.now(), r = this.one("SELECT n, till FROM limits WHERE k = ?", k);
    if (!r || r.till <= now) {
      this.sql.exec("INSERT INTO limits (k, n, till) VALUES (?, 1, ?) ON CONFLICT (k) DO UPDATE SET n = 1, till = excluded.till", k, now + ms);
      this.ctx.storage.getAlarm().then((t) => t ?? this.ctx.storage.setAlarm(now + DAY));
      return null;
    }
    if (r.n >= max) return err(429, `Слишком много попыток. Подожди ${Math.ceil((r.till - now) / MIN)} мин.`);
    this.sql.exec("UPDATE limits SET n = n + 1 WHERE k = ?", k);
    return null;
  }
  clear(k) { this.sql.exec("DELETE FROM limits WHERE k = ?", k); }

  async alarm() {
    const now = Date.now();
    this.sql.exec("DELETE FROM limits WHERE till <= ?", now);
    this.sql.exec("DELETE FROM sessions WHERE seen < ?", now - SESSION);
    if (this.one("SELECT 1 AS x FROM limits LIMIT 1") || this.one("SELECT 1 AS x FROM sessions LIMIT 1")) await this.ctx.storage.setAlarm(now + DAY);
  }

  async open(uid, kind) {
    const token = hex(rnd(32)), h = await sha(token), now = Date.now();
    this.sql.exec("INSERT INTO sessions (h, uid, kind, created, seen) VALUES (?, ?, ?, ?, ?)", h, uid, kind, now, now);
    this.sql.exec("DELETE FROM sessions WHERE uid = ? AND h NOT IN (SELECT h FROM sessions WHERE uid = ? ORDER BY seen DESC, created DESC LIMIT ?)", uid, uid, MAX_SESSIONS);
    return token;
  }

  async who(token) {
    if (!/^[0-9a-f]{64}$/.test(token ?? "")) return null;
    const h = await sha(token), now = Date.now();
    const r = this.one("SELECT s.h, s.seen, u.* FROM sessions s JOIN users u ON u.id = s.uid WHERE s.h = ?", h);
    if (!r) return null;
    if (now - r.seen > SESSION) { this.sql.exec("DELETE FROM sessions WHERE h = ?", h); return null; }
    if (now - r.seen > HOUR) this.sql.exec("UPDATE sessions SET seen = ? WHERE h = ?", now, h);
    return r;
  }

  async register({ login, password, kind, ip }) {
    const lim = this.hit("reg:" + ip, 8, HOUR);
    if (lim) return lim;
    const lc = login.toLowerCase();
    if (this.one("SELECT 1 AS x FROM users WHERE lc = ?", lc)) return err(409, "Этот логин уже занят");
    const salt = rnd(16), code = newCode();
    const [pass, codeH] = [await slow(password, salt), await sha(cleanCode(code))];
    // пока считали хеш, логин могли занять
    if (this.one("SELECT 1 AS x FROM users WHERE lc = ?", lc)) return err(409, "Этот логин уже занят");
    const { id } = this.one("INSERT INTO users (login, lc, salt, pass, code, created) VALUES (?, ?, ?, ?, ?, ?) RETURNING id", login, lc, hex(salt), pass, codeH, Date.now());
    return { status: 200, login, code, token: await this.open(id, kind) };
  }

  async login({ login, password, kind, ip }) {
    const lc = login.toLowerCase(), k = "in:" + ip + ":" + lc;
    const lim = this.hit("in:" + ip, 40, 15 * MIN) ?? this.hit(k, 8, 15 * MIN) ?? this.hit("in:*:" + lc, 200, HOUR);
    if (lim) return lim;
    const u = this.one("SELECT * FROM users WHERE lc = ?", lc);
    // хеш считаем и для несуществующего логина: по времени ответа не понять, есть ли он
    const h = await slow(password, u ? unhex(u.salt) : rnd(16));
    if (!u || !same(h, u.pass)) return WRONG;
    this.clear(k);
    return { status: 200, login: u.login, token: await this.open(u.id, kind) };
  }

  async me(token) {
    const u = await this.who(token);
    if (!u) return err(401, "Нужно войти");
    return { status: 200, login: u.login, created: u.created, launchers: this.one("SELECT COUNT(*) AS n FROM sessions WHERE uid = ? AND kind = 'launcher'", u.id).n };
  }

  async logout(token) {
    const u = await this.who(token);
    if (u) this.sql.exec("DELETE FROM sessions WHERE h = ?", u.h);
    return { status: 200 };
  }

  /** проверка текущего пароля вошедшего */
  async confirm(token, password) {
    const u = await this.who(token);
    if (!u) return err(401, "Нужно войти");
    const lim = this.hit("pw:" + u.id, 10, 15 * MIN);
    if (lim) return lim;
    if (!same(await slow(password, unhex(u.salt)), u.pass)) return err(403, "Текущий пароль неверный");
    this.clear("pw:" + u.id);
    return { u };
  }

  async setPass(id, password) {
    const salt = rnd(16), pass = await slow(password, salt), code = newCode(), codeH = await sha(cleanCode(code));
    this.sql.exec("UPDATE users SET salt = ?, pass = ?, code = ? WHERE id = ?", hex(salt), pass, codeH, id);
    this.sql.exec("DELETE FROM sessions WHERE uid = ?", id); // чужие входы больше не работают
    return code;
  }

  async change({ token, password, next, kind }) {
    const c = await this.confirm(token, password);
    if (!c.u) return c;
    const code = await this.setPass(c.u.id, next);
    return { status: 200, login: c.u.login, code, token: await this.open(c.u.id, kind) };
  }

  async recover({ login, code, next, kind, ip }) {
    const lc = login.toLowerCase();
    const lim = this.hit("rec:" + ip, 10, HOUR);
    if (lim) return lim;
    const u = this.one("SELECT * FROM users WHERE lc = ?", lc);
    if (!same(await sha(cleanCode(code)), u?.code ?? "0".repeat(64)) || !u) return err(401, "Неверный логин или код восстановления");
    this.sql.exec("UPDATE users SET code = '-' WHERE id = ? ", u.id); // код одноразовый
    const fresh = await this.setPass(u.id, next);
    return { status: 200, login: u.login, code: fresh, token: await this.open(u.id, kind) };
  }

  async remove({ token, password }) {
    const c = await this.confirm(token, password);
    if (!c.u) return c;
    this.sql.exec("DELETE FROM sessions WHERE uid = ?", c.u.id);
    this.sql.exec("DELETE FROM users WHERE id = ?", c.u.id);
    return { status: 200 };
  }
}
