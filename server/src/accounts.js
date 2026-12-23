import { Shop } from "./shop.js";

// Аккаунты PUZZI: логин, почта, хеш пароля, хеш кода восстановления, входы и привязка Telegram.
// Пароли, коды и токены в открытом виде не сохраняются нигде.
// Письма и сообщения сам объект не шлёт: возвращает поле send, отправляет api.js.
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
const LATE = err(400, "Ссылка устарела или уже использована. Запроси новую.");
const MAIL_DAY = 250; // у бесплатного Brevo 300 писем в день, оставляем запас

/** ник в игре: указанный или логин (в игре ник не длиннее 16) */
const playNick = (u) => u.nick ?? u.login.slice(0, 16);

export class Accounts extends Shop {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, login TEXT NOT NULL, lc TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL, pass TEXT NOT NULL, code TEXT NOT NULL, created INTEGER NOT NULL)`);
    this.sql.exec("CREATE TABLE IF NOT EXISTS sessions (h TEXT PRIMARY KEY, uid INTEGER NOT NULL, kind TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL) WITHOUT ROWID");
    this.sql.exec("CREATE INDEX IF NOT EXISTS sessions_uid ON sessions (uid)");
    const cols = this.sql.exec("SELECT name FROM pragma_table_info('users')").toArray().map((c) => c.name);
    if (!cols.includes("email")) {
      this.sql.exec("ALTER TABLE users ADD COLUMN email TEXT");
      this.sql.exec("ALTER TABLE users ADD COLUMN verified INTEGER NOT NULL DEFAULT 0");
      this.sql.exec("ALTER TABLE users ADD COLUMN tg INTEGER");
      this.sql.exec("ALTER TABLE users ADD COLUMN agreed INTEGER");
    }
    if (!cols.includes("nick")) {
      this.sql.exec("ALTER TABLE users ADD COLUMN nick TEXT"); // ник в игре, если он не совпадает с логином
      this.sql.exec("ALTER TABLE users ADD COLUMN skin TEXT"); // хеш картинки; сама она лежит в Room
      this.sql.exec("ALTER TABLE users ADD COLUMN slim INTEGER NOT NULL DEFAULT 0");
    }
    this.setupShop(cols);
    this.sql.exec("CREATE INDEX IF NOT EXISTS users_nick ON users (lower(nick))");
    this.sql.exec("CREATE INDEX IF NOT EXISTS users_email ON users (email)");
    // одноразовые ссылки и коды: verify — подтвердить почту, reset — сброс по ссылке, tg — привязка бота, tgcode и mailcode — код от бота и из письма
    this.sql.exec("CREATE TABLE IF NOT EXISTS once (h TEXT PRIMARY KEY, uid INTEGER NOT NULL, kind TEXT NOT NULL, data TEXT, tries INTEGER NOT NULL DEFAULT 0, till INTEGER NOT NULL) WITHOUT ROWID");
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
    this.sql.exec("DELETE FROM once WHERE till <= ?", now);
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

  /** человек по логину или почте; почту могли указать несколько человек, подтвердивший её важнее */
  find(name) {
    const lc = name.trim().toLowerCase();
    return lc.includes("@") ? this.one("SELECT * FROM users WHERE email = ? ORDER BY verified DESC, id LIMIT 1", lc) : this.one("SELECT * FROM users WHERE lc = ?", lc);
  }

  async issue(uid, kind, ms, data = null) {
    const token = hex(rnd(32));
    this.sql.exec("DELETE FROM once WHERE uid = ? AND kind = ?", uid, kind);
    this.sql.exec("INSERT INTO once (h, uid, kind, data, till) VALUES (?, ?, ?, ?, ?)", await sha(kind + ":" + token), uid, kind, data, Date.now() + ms);
    return token;
  }
  /** проверить и сразу погасить */
  async take(kind, token) {
    if (!/^[0-9a-f]{64}$/.test(token ?? "")) return null;
    const r = this.one("DELETE FROM once WHERE h = ? AND kind = ? RETURNING uid, data, till", await sha(kind + ":" + token), kind);
    return r && r.till > Date.now() ? r : null;
  }

  async verifyMail(u) {
    if (this.hit("mail:u:" + u.id, 4, HOUR) || this.hit("mail:to:" + (await sha(u.email)), 4, HOUR) || this.hit("mail:day", MAIL_DAY, DAY)) return null;
    return { type: "verify", to: u.email, login: u.login, token: await this.issue(u.id, "verify", DAY, u.email) };
  }
  confirmed(id, email) {
    this.sql.exec("UPDATE users SET verified = 1 WHERE id = ?", id);
    // адрес доказанно этого человека: у остальных, кто его вписал, убираем
    this.sql.exec("UPDATE users SET email = NULL, verified = 0 WHERE email = ? AND id != ?", email, id);
  }

  async register({ login, email, password, kind, ip, mail }) {
    const lim = this.hit("reg:" + ip, 8, HOUR);
    if (lim) return lim;
    const lc = login.toLowerCase(), em = email.trim().toLowerCase();
    const busy = () => this.one("SELECT 1 AS x FROM users WHERE lc = ?", lc) ? { ...err(409, "Этот логин уже занят"), field: "login" }
      : this.one("SELECT 1 AS x FROM users WHERE email = ? AND verified = 1", em) ? { ...err(409, "На эту почту уже есть аккаунт"), field: "email" } : null;
    let b = busy();
    if (b) return b;
    const salt = rnd(16), code = newCode();
    const [pass, codeH] = [await slow(password, salt), await sha(cleanCode(code))];
    // пока считали хеш, логин могли занять
    b = busy();
    if (b) return b;
    const now = Date.now();
    const u = this.one("INSERT INTO users (login, lc, salt, pass, code, created, email, agreed) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *", login, lc, hex(salt), pass, codeH, now, em, now);
    return { status: 200, login, code, token: await this.open(u.id, kind), send: mail ? await this.verifyMail(u) : null };
  }

  async login({ name, password, kind, ip }) {
    const lc = name.trim().toLowerCase(), key = lc.includes("@") ? await sha(lc) : lc, k = "in:" + ip + ":" + key;
    const lim = this.hit("in:" + ip, 40, 15 * MIN) ?? this.hit(k, 8, 15 * MIN) ?? this.hit("in:*:" + key, 200, HOUR);
    if (lim) return lim;
    const u = this.find(name);
    // хеш считаем и для несуществующего логина: по времени ответа не понять, есть ли он
    const h = await slow(password, u ? unhex(u.salt) : rnd(16));
    if (!u || !same(h, u.pass)) return WRONG;
    this.clear(k);
    return { status: 200, login: u.login, token: await this.open(u.id, kind) };
  }

  async me(token) {
    const u = await this.who(token);
    if (!u) return err(401, "Нужно войти");
    return { status: 200, login: u.login, created: u.created, email: u.email, verified: !!u.verified, telegram: u.tg != null, nick: playNick(u), skin: u.skin, slim: !!u.slim, ...(await this.access(u)), launchers: this.one("SELECT COUNT(*) AS n FROM sessions WHERE uid = ? AND kind = 'launcher'", u.id).n };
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

  /** новый пароль; код восстановления меняем, только если просят (или прежний уже потрачен) */
  async setPass(id, password, rotate) {
    const salt = rnd(16), pass = await slow(password, salt), code = rotate ? newCode() : null, codeH = code && await sha(cleanCode(code));
    this.sql.exec("UPDATE users SET salt = ?, pass = ?, code = COALESCE(?, code) WHERE id = ?", hex(salt), pass, codeH, id);
    this.sql.exec("DELETE FROM sessions WHERE uid = ?", id); // чужие входы больше не работают
    this.sql.exec("DELETE FROM once WHERE uid = ? AND kind IN ('reset', 'tgcode', 'mailcode', 'tg')", id);
    return code;
  }

  async change({ token, password, next, kind }) {
    const c = await this.confirm(token, password);
    if (!c.u) return c;
    await this.setPass(c.u.id, next, false);
    return { status: 200, login: c.u.login, token: await this.open(c.u.id, kind) };
  }

  async recover({ name, code, next, kind, ip }) {
    const lim = this.hit("rec:" + ip, 10, HOUR);
    if (lim) return lim;
    const u = this.find(name);
    if (!same(await sha(cleanCode(code)), u?.code ?? "0".repeat(64)) || !u) return err(401, "Неверный логин или код восстановления");
    this.sql.exec("UPDATE users SET code = '-' WHERE id = ? ", u.id); // код одноразовый
    const fresh = await this.setPass(u.id, next, true);
    return { status: 200, login: u.login, code: fresh, token: await this.open(u.id, kind) };
  }

  async remove({ token, password }) {
    const c = await this.confirm(token, password);
    if (!c.u) return c;
    await this.room().dropSkin(c.u.id);
    this.sql.exec("DELETE FROM sessions WHERE uid = ?", c.u.id);
    this.sql.exec("DELETE FROM once WHERE uid = ?", c.u.id);
    this.sql.exec("DELETE FROM orders WHERE uid = ?", c.u.id);
    this.sql.exec("DELETE FROM users WHERE id = ?", c.u.id);
    return { status: 200 };
  }

  // ---------- скин ----------
  room() { return this.env.ROOM.get(this.env.ROOM.idFromName("all")); }

  /** картинка, модель и ник, на котором скин виден в игре; что не прислали, остаётся прежним */
  async setSkin({ token, png, slim, nick }) {
    const u = await this.who(token);
    if (!u) return err(401, "Нужно войти");
    const lim = this.hit("skin:" + u.id, 40, HOUR);
    if (lim) return lim;
    const hash = png ? hex(await crypto.subtle.digest("SHA-256", png)).slice(0, 40) : u.skin, name = nick ?? playNick(u), thin = slim ?? !!u.slim;
    // чужой логин занять нельзя, чужой ник — тоже, пока им пользуется другой аккаунт
    const lc = name.toLowerCase();
    if (lc !== u.lc && this.one("SELECT 1 AS x FROM users WHERE id != ? AND (lc = ? OR lower(nick) = ?)", u.id, lc, lc)) return { ...err(409, "Этот ник занят другим аккаунтом"), field: "nick" };
    this.sql.exec("UPDATE users SET nick = ?, skin = ?, slim = ? WHERE id = ?", name, hash, thin ? 1 : 0, u.id);
    if (lc === u.lc) for (const o of this.sql.exec("SELECT id FROM users WHERE id != ? AND lower(nick) = ?", u.id, lc).toArray()) {
      this.sql.exec("UPDATE users SET nick = NULL WHERE id = ?", o.id); // логин важнее: ник возвращается хозяину
      await this.room().dropSkin(o.id);
      this.sql.exec("UPDATE users SET skin = NULL WHERE id = ?", o.id);
    }
    if (hash) await this.room().putSkin(u.id, (await sha("puzzi:" + name)).slice(0, 32), hash + (thin ? "s" : "w"), png ?? null);
    return { status: 200, nick: name, skin: hash, slim: thin };
  }
  async skinOff({ token }) {
    const u = await this.who(token);
    if (!u) return err(401, "Нужно войти");
    await this.room().dropSkin(u.id);
    this.sql.exec("UPDATE users SET skin = NULL WHERE id = ?", u.id);
    return { status: 200 };
  }

  // ---------- почта ----------
  async setEmail({ token, password, email, mail }) {
    const c = await this.confirm(token, password);
    if (!c.u) return c;
    const em = email.trim().toLowerCase();
    if (this.one("SELECT 1 AS x FROM users WHERE email = ? AND verified = 1 AND id != ?", em, c.u.id)) return { ...err(409, "На эту почту уже есть аккаунт"), field: "email" };
    if (em !== c.u.email) {
      this.sql.exec("UPDATE users SET email = ?, verified = 0 WHERE id = ?", em, c.u.id);
      this.sql.exec("DELETE FROM once WHERE uid = ? AND kind IN ('verify', 'reset', 'mailcode')", c.u.id); // ссылки, ушедшие на старый адрес, гаснут
    } else if (c.u.verified) return { status: 200 };
    return { status: 200, send: mail ? await this.verifyMail({ ...c.u, email: em }) : null };
  }

  async resend({ token }) {
    const u = await this.who(token);
    if (!u) return err(401, "Нужно войти");
    if (!u.email || u.verified) return { status: 200 };
    const send = await this.verifyMail(u);
    return send ? { status: 200, send } : err(429, "Писем уже много. Попробуй через час.");
  }

  async verify({ key }) {
    const t = await this.take("verify", key), u = t && this.one("SELECT * FROM users WHERE id = ?", t.uid);
    if (!u || u.email !== t.data) return LATE;
    this.confirmed(u.id, u.email);
    return { status: 200 };
  }

  /** забыл пароль: ответ всегда одинаковый, чтобы не выдавать, чья почта у нас есть */
  async forgot({ name, by, ip, mail, tg }) {
    const lim = this.hit("fg:" + ip, 10, HOUR);
    if (lim) return lim;
    const u = this.find(name);
    if (by === "telegram") {
      if (!tg || !u || u.tg == null || this.hit("tgc:" + u.id, 4, HOUR)) return { status: 200 };
      return { status: 200, send: { type: "code", chat: u.tg, login: u.login, code: await this.digits(u.id, "tgcode", 10 * MIN) } };
    }
    if (!mail || !u?.email || this.hit("rst:" + u.id, 4, HOUR) || this.hit("mail:to:" + (await sha(u.email)), 4, HOUR) || this.hit("mail:day", MAIL_DAY, DAY)) return { status: 200 };
    return { status: 200, send: { type: "reset", to: u.email, login: u.login, token: await this.issue(u.id, "reset", HOUR, u.email), code: await this.digits(u.id, "mailcode", HOUR) } };
  }

  /** восемь цифр; у аккаунта живёт один код каждого вида */
  async digits(uid, kind, ms) {
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e8).padStart(8, "0"), h = await sha(uid + ":" + code);
    this.sql.exec("DELETE FROM once WHERE uid = ? AND kind = ?", uid, kind);
    this.sql.exec("INSERT INTO once (h, uid, kind, data, till) VALUES (?, ?, ?, ?, ?)", kind + ":" + uid, uid, kind, h, Date.now() + ms);
    return code;
  }

  async reset({ key, next, kind }) {
    const t = await this.take("reset", key), u = t && this.one("SELECT * FROM users WHERE id = ?", t.uid);
    if (!u || u.email !== t.data) return LATE;
    this.confirmed(u.id, u.email); // письмо дошло, значит почта его
    await this.setPass(u.id, next, false);
    return { status: 200, login: u.login, token: await this.open(u.id, kind) };
  }

  // ---------- Telegram ----------
  async tgLink({ token }) {
    const u = await this.who(token);
    if (!u) return err(401, "Нужно войти");
    const key = await this.issue(u.id, "tg", 10 * MIN);
    return { status: 200, key };
  }
  async tgOff({ token }) {
    const u = await this.who(token);
    if (!u) return err(401, "Нужно войти");
    this.sql.exec("UPDATE users SET tg = NULL WHERE id = ?", u.id);
    return { status: 200 };
  }
  /** человек нажал «Старт» в боте по нашей ссылке; возвращает логин или null */
  async tgStart(key, chat) {
    const t = await this.take("tg", key), u = t && this.one("SELECT * FROM users WHERE id = ?", t.uid);
    if (!u) return null;
    this.sql.exec("UPDATE users SET tg = ? WHERE id = ?", chat, u.id);
    return u.login;
  }
  /** новый пароль по коду из письма или от бота */
  async codeReset({ name, code, next, by, kind, ip }) {
    const lim = this.hit("cr:" + ip, 20, HOUR);
    if (lim) return lim;
    const bad = err(400, "Неверный или устаревший код"), u = this.find(name);
    if (!u) return bad;
    const h = await sha(u.id + ":" + code.replace(/\D/g, ""));
    const id = (by === "telegram" ? "tgcode:" : "mailcode:") + u.id;
    // попытку списываем до сравнения: на один код их всего пять
    const t = this.one("UPDATE once SET tries = tries + 1 WHERE h = ? AND tries < 5 AND till > ? RETURNING data", id, Date.now());
    if (!t || !same(h, t.data)) return bad;
    this.sql.exec("DELETE FROM once WHERE h = ?", id);
    if (by === "mail") this.confirmed(u.id, u.email); // письмо дошло, значит почта его
    await this.setPass(u.id, next, false);
    return { status: 200, login: u.login, token: await this.open(u.id, kind) };
  }

  /** настройки бота: имя и для какого токена уже поставлен webhook */
  async kv(k, v) { return v === undefined ? this.ctx.storage.get(k) : this.ctx.storage.put(k, v); }
}
