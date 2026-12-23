import { deliver, tgOn, tgName, tgUpdate } from "./notify.js";
import { cleanSkin } from "./skin.js";
import { PLANS } from "./shop.js";

// HTTP-обёртка над аккаунтами. Сайт входит через HttpOnly-cookie, лаунчер — через заголовок Authorization.
const COOKIE = "__Host-puzzi", MAX_BODY = 6144;
const reply = (status, data, headers = {}) => Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } });
const cookie = (v, age) => `${COOKIE}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;

const KINDS = [/\p{Lu}/u, /\p{Ll}/u, /\p{Nd}/u, /[^\p{L}\p{Nd}]/u];
const checks = {
  login: (s) => (/^[A-Za-z0-9_]{3,20}$/.test(s) ? null : "Логин: от 3 до 20 символов, только A-Z, 0-9 и _"),
  name: (s) => (s.trim().length >= 3 && s.length <= 254 ? null : "Введи логин или почту"),
  email: (s) => (s.length <= 254 && /^[^\s@<>"(),:;\\[\]]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z][a-z0-9-]+$/i.test(s.trim()) ? null : "Проверь адрес почты"),
  password: (s) => (s.length >= 1 && s.length <= 100 ? null : "Введи пароль"),
  next: (s) => (s.length > 100 ? "Пароль: максимум 100 символов" : s.length < 8 || KINDS.filter((k) => k.test(s)).length < 3 ? "Пароль: минимум 8 символов и 3 типа из 4: заглавные, строчные, цифры, знаки" : null),
  code: (s) => (s.length >= 1 && s.length <= 60 ? null : "Введи код"),
  key: (s) => (/^[0-9a-f]{64}$/.test(s) ? null : "Ссылка повреждена. Открой её из письма ещё раз."),
};
// human — нужна капча; лаунчер эти адреса не вызывает
const routes = {
  "/api/register": { need: ["login", "email", "next"], human: true, consent: true, run: (a, d) => a.register({ ...d, password: d.next }) },
  "/api/login": { need: ["name", "password"], run: (a, d) => a.login(d) },
  "/api/recover": { need: ["name", "code", "next"], run: (a, d) => a.recover(d) },
  "/api/forgot": { need: ["name"], human: true, run: (a, d) => a.forgot(d) },
  "/api/reset": { need: ["key", "next"], run: (a, d) => a.reset(d) },
  "/api/codereset": { need: ["name", "code", "next"], run: (a, d) => a.codeReset(d) },
  "/api/verify": { need: ["key"], run: (a, d) => a.verify(d) },
  "/api/resend": { need: [], run: (a, d) => a.resend(d) },
  "/api/email": { need: ["password", "email"], run: (a, d) => a.setEmail(d) },
  "/api/telegram": { need: [], tg: true, run: (a, d) => a.tgLink(d) },
  "/api/telegram/off": { need: [], run: (a, d) => a.tgOff(d) },
  "/api/password": { need: ["password", "next"], run: (a, d) => a.change(d) },
  "/api/delete": { need: ["password"], run: (a, d) => a.remove(d), out: true },
  "/api/skin": { need: [], max: 48_000, skin: true, run: (a, d) => a.setSkin(d) },
  "/api/skin/off": { need: [], run: (a, d) => a.skinOff(d) },
  "/api/order": { need: [], read: (d) => Object.hasOwn(PLANS, d.plan) && ["card", "ton"].includes(d.method) && { plan: d.plan, method: d.method }, run: (a, d) => a.order(d) },
  "/api/order/paid": { need: [], run: (a, d) => a.orderPaid(d) },
  "/api/order/cancel": { need: [], run: (a, d) => a.orderCancel(d) },
  "/api/admin": { need: [], run: (a, d) => a.panel(d) },
  "/api/admin/find": { need: [], read: (d) => typeof d.q === "string" && d.q.length <= 100 && { q: d.q }, run: (a, d) => a.findUsers(d) },
  "/api/admin/grant": { need: [], read: (d) => Number.isSafeInteger(d.id) && Number.isInteger(d.days) && d.days >= -1 && d.days <= 3650 && { id: d.id, days: d.days }, run: (a, d) => a.grant(d) },
  "/api/admin/order": { need: [], read: (d) => Number.isSafeInteger(d.id) && typeof d.yes === "boolean" && { id: d.id, yes: d.yes }, run: (a, d) => a.decide(d) },
  "/api/admin/pay": { need: [], read: payData, run: (a, d) => a.setPay(d) },
  "/api/logout": { need: [], run: (a, d) => a.logout(d.token), out: true },
};
/** реквизиты из админки; пустое поле выключает способ оплаты */
function payData(d) {
  const [card, holder, ton, rate] = ["card", "holder", "ton", "rate"].map((k) => (typeof d[k] === "string" ? d[k].trim() : ""));
  const n = card.replace(/[\s-]/g, ""), r = rate.replace(",", ".");
  if (n && !/^\d{16}$/.test(n) && !/^UA\d{27}$/i.test(n)) return { error: "Карта: 16 цифр или IBAN, который начинается с UA", field: "card" };
  if (holder.length > 80) return { error: "Имя слишком длинное", field: "holder" };
  if (ton && !/^[UE]Q[A-Za-z0-9_-]{46}$/.test(ton)) return { error: "Адрес TON начинается с UQ или EQ, в нём 48 символов", field: "ton" };
  if ((r || ton) && !(/^\d{1,6}(\.\d{1,4})?$/.test(r) && Number(r) > 0)) return { error: "Укажи, сколько гривен стоит 1 TON", field: "rate" };
  return { card: n.toUpperCase(), holder, ton, rate: r };
}
const captchaOn = (env) => !!(env.TURNSTILE_SITEKEY && env.TURNSTILE_SECRET);
const mailOn = (env) => !!(env.BREVO_KEY && env.MAIL_FROM);

async function human(env, answer, req) {
  if (!captchaOn(env)) return true;
  if (typeof answer !== "string" || !answer) return false;
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: answer, remoteip: req.headers.get("cf-connecting-ip") ?? undefined }),
    });
    return (await r.json()).success === true;
  } catch (e) { console.error("turnstile", e); return false; }
}

/** адрес для лимитов: у IPv6 берём /64, иначе один человек получает бесконечно адресов; в базе лежит только хеш */
async function ipKey(req) {
  let ip = req.headers.get("cf-connecting-ip") ?? "local";
  if (ip.includes(":")) {
    const [a, b] = ip.split("::"), l = a ? a.split(":") : [], r = b ? b.split(":") : [];
    ip = (b === undefined ? l : [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill("0"), ...r]).slice(0, 4).map((x) => parseInt(x || "0", 16).toString(16)).join(":");
  }
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("puzzi:" + ip));
  return [...new Uint8Array(h)].slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
}

export async function api(req, env, path, ctx) {
  const acc = env.ACCOUNTS.get(env.ACCOUNTS.idFromName("all"));
  const bearer = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get("authorization") ?? "")?.[1];
  const jar = new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})`).exec(req.headers.get("cookie") ?? "")?.[1];
  const token = bearer ?? jar;

  if (path === "/api/config" && req.method === "GET") return reply(200, { captcha: captchaOn(env) ? env.TURNSTILE_SITEKEY : null, mail: mailOn(env), telegram: tgOn(env) });
  if (path === "/api/tg" && req.method === "POST") return tgUpdate(req, env, acc);
  if (path === "/api/me" && req.method === "GET") {
    if (!token) return reply(401, { error: "Нужно войти" });
    const { status, ...r } = await acc.me(token);
    return reply(status, r);
  }
  if (path === "/api/shop" && req.method === "GET") { const { status, ...r } = await acc.shop(token); return reply(status, r); }
  const route = Object.hasOwn(routes, path) ? routes[path] : null;
  if (!route) return reply(404, { error: "Нет такого адреса" });
  if (req.method !== "POST") return reply(405, { error: "Нужен POST" });
  // чужой сайт не должен действовать от имени вошедшего
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return reply(403, { error: "Запрос с чужого сайта" });
  if (!(req.headers.get("content-type") ?? "").startsWith("application/json")) return reply(415, { error: "Нужен JSON" });

  let d;
  const max = route.max ?? MAX_BODY;
  try {
    if (Number(req.headers.get("content-length") ?? 0) > max) return reply(413, { error: "Слишком большой запрос" });
    const s = await req.text();
    if (s.length > max) return reply(413, { error: "Слишком большой запрос" });
    d = JSON.parse(s);
  } catch { return reply(400, { error: "Плохой запрос" }); }
  const kind = d?.client === "launcher" ? "launcher" : "web", arg = { token, kind, ip: await ipKey(req) };
  Object.assign(arg, { mail: mailOn(env), tg: tgOn(env), by: d?.by === "telegram" ? "telegram" : "mail" });
  if (d && typeof d === "object" && d.name === undefined) d.name = d.login; // лаунчер 1.3.0 шлёт login
  for (const f of route.need) {
    if (typeof d?.[f] !== "string") return reply(400, { error: checks[f]("") });
    const e = checks[f](d[f]);
    if (e) return reply(400, { error: e, field: f });
    arg[f] = d[f];
  }
  if (route.read) {
    const v = d && typeof d === "object" && route.read(d);
    if (!v) return reply(400, { error: "Плохой запрос" });
    if (v.error) return reply(400, v);
    Object.assign(arg, v);
  }
  if (route.skin) {
    if (!token) return reply(401, { error: "Нужно войти" });
    if (d?.nick !== undefined && !(typeof d.nick === "string" && /^[A-Za-z0-9_]{3,16}$/.test(d.nick))) return reply(400, { error: "Ник: от 3 до 16 символов, только A-Z, 0-9 и _", field: "nick" });
    if (d?.slim !== undefined && typeof d.slim !== "boolean") return reply(400, { error: "Плохой запрос" });
    Object.assign(arg, { nick: d?.nick, slim: d?.slim });
    if (d?.png !== undefined) {
      const c = await cleanSkin(d.png);
      if (c.error) return reply(400, { error: c.error, field: "png" });
      arg.png = c.png;
    }
  }
  if (route.consent && d.consent !== true) return reply(400, { error: "Нужно согласие на обработку данных", field: "consent" });
  if (route.human && !(await human(env, d.captcha, req))) return reply(400, { error: "Подтверди, что ты не робот", field: "captcha" });
  const bot = route.tg ? await tgName(env, acc, new URL(req.url).origin) : null;
  if (route.tg && !bot) return reply(503, { error: "Telegram сейчас недоступен" });
  const { status, token: fresh, send, ...r } = await route.run(acc, arg);
  // отвечаем, не дожидаясь отправки: иначе по времени видно, есть ли такая почта
  // человек вошёл и сам просит письмо: тут говорим правду, ушло оно или нет
  if (send && path === "/api/resend") {
    const why = await deliver(env, send, new URL(req.url).origin, d.lang);
    if (why) return reply(502, { error: "Письмо не отправилось. Попробуй позже.", why });
  }
  else if (send) for (const m of [send].flat()) ctx.waitUntil(deliver(env, m, new URL(req.url).origin, d.lang));
  if (bot && r.key) { r.url = `https://t.me/${bot}?start=${r.key}`; delete r.key; }
  if (status !== 200) return reply(status, r);
  if (kind === "launcher") return reply(200, fresh ? { ...r, token: fresh } : r);
  // сайту токен в теле не отдаём: он живёт только в cookie, скриптам недоступен
  if (fresh) return reply(200, r, { "set-cookie": cookie(fresh, 90 * 86400) });
  return reply(200, r, route.out ? { "set-cookie": cookie("", 0) } : {});
}
