// HTTP-обёртка над аккаунтами. Сайт входит через HttpOnly-cookie, лаунчер — через заголовок Authorization.
const COOKIE = "__Host-puzzi", MAX_BODY = 2048;
const reply = (status, data, headers = {}) => Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } });
const cookie = (v, age) => `${COOKIE}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;

const checks = {
  login: (s) => (/^[A-Za-z0-9_]{3,20}$/.test(s) ? null : "Логин: от 3 до 20 символов, только A-Z, 0-9 и _"),
  password: (s) => (s.length >= 1 && s.length <= 100 ? null : "Введи пароль"),
  next: (s) => (s.length < 8 ? "Пароль: минимум 8 символов" : s.length > 100 ? "Пароль: максимум 100 символов" : null),
  code: (s) => (s.length >= 1 && s.length <= 60 ? null : "Введи код восстановления"),
};
const routes = {
  "/api/register": { need: ["login", "next"], run: (a, d) => a.register({ ...d, password: d.next }) },
  "/api/login": { need: ["login", "password"], run: (a, d) => a.login(d) },
  "/api/recover": { need: ["login", "code", "next"], run: (a, d) => a.recover(d) },
  "/api/password": { need: ["password", "next"], run: (a, d) => a.change(d) },
  "/api/delete": { need: ["password"], run: (a, d) => a.remove(d), out: true },
  "/api/logout": { need: [], run: (a, d) => a.logout(d.token), out: true },
};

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

export async function api(req, env, path) {
  const acc = env.ACCOUNTS.get(env.ACCOUNTS.idFromName("all"));
  const bearer = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get("authorization") ?? "")?.[1];
  const jar = new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})`).exec(req.headers.get("cookie") ?? "")?.[1];
  const token = bearer ?? jar;

  if (path === "/api/me" && req.method === "GET") {
    if (!token) return reply(401, { error: "Нужно войти" });
    const { status, ...r } = await acc.me(token);
    return reply(status, r);
  }
  const route = Object.hasOwn(routes, path) ? routes[path] : null;
  if (!route) return reply(404, { error: "Нет такого адреса" });
  if (req.method !== "POST") return reply(405, { error: "Нужен POST" });
  // чужой сайт не должен действовать от имени вошедшего
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return reply(403, { error: "Запрос с чужого сайта" });
  if (!(req.headers.get("content-type") ?? "").startsWith("application/json")) return reply(415, { error: "Нужен JSON" });

  let d;
  try {
    if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return reply(413, { error: "Слишком большой запрос" });
    const s = await req.text();
    if (s.length > MAX_BODY) return reply(413, { error: "Слишком большой запрос" });
    d = JSON.parse(s);
  } catch { return reply(400, { error: "Плохой запрос" }); }
  const kind = d?.client === "launcher" ? "launcher" : "web", arg = { token, kind, ip: await ipKey(req) };
  for (const f of route.need) {
    if (typeof d?.[f] !== "string") return reply(400, { error: checks[f]("") });
    const e = checks[f](d[f]);
    if (e) return reply(400, { error: e, field: f });
    arg[f] = d[f];
  }
  const { status, token: fresh, ...r } = await route.run(acc, arg);
  if (status !== 200) return reply(status, r);
  if (kind === "launcher") return reply(200, fresh ? { ...r, token: fresh } : r);
  // сайту токен в теле не отдаём: он живёт только в cookie, скриптам недоступен
  if (fresh) return reply(200, r, { "set-cookie": cookie(fresh, 90 * 86400) });
  return reply(200, r, route.out ? { "set-cookie": cookie("", 0) } : {});
}
