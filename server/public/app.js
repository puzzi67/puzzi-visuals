const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let user = null;

async function call(path, data) {
  try {
    const signal = AbortSignal.timeout(15000);
    const r = await fetch(path, data ? { signal, method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) } : { signal });
    const j = await r.json().catch(() => ({}));
    return { ...j, ok: r.ok, status: r.status, error: r.ok ? null : j.error ?? "Сервер не отвечает. Попробуй ещё раз." };
  } catch { return { ok: false, status: 0, error: "Нет связи с сервером. Проверь интернет." }; }
}

// ---------- страницы ----------
const FORMS = {
  "/login": { api: "/api/login", title: "Вход", sub: "Тот же логин и пароль, что в лаунчере.", fields: ["login", "password"], btn: "Войти", links: [["/register", "Создать аккаунт"], ["/recover", "Забыл пароль"]] },
  "/register": { api: "/api/register", title: "Новый аккаунт", sub: "С ним ты войдёшь и на сайте, и в лаунчере.", fields: ["login", "next"], btn: "Создать аккаунт", links: [["/login", "Уже есть аккаунт"]] },
  "/recover": { api: "/api/recover", title: "Новый пароль", sub: "Нужен код, который был показан при регистрации.", fields: ["login", "code", "next"], btn: "Сохранить пароль", links: [["/login", "Вернуться ко входу"]] },
};
const show = (id) => { $$(".view").forEach((v) => (v.hidden = v.id !== id)); };

function go(path, replace) {
  history[replace ? "replaceState" : "pushState"]({}, "", path);
  route();
  if (!location.hash) scrollTo(0, 0);
}
function route() {
  const p = location.pathname.replace(/\/+$/, "") || "/", f = FORMS[p];
  if (f && user) return go("/account", true);
  if (p === "/account" && !user) return go("/login", true);
  $$("[data-guest]").forEach((e) => (e.hidden = !!user));
  $$("[data-user]").forEach((e) => (e.hidden = !user));
  $(".bar [data-user]").textContent = user?.login ?? "";
  if (f) {
    const form = $("#authForm");
    $("h1", form).textContent = f.title;
    $(".sub", form).textContent = f.sub;
    $$("[data-f]", form).forEach((l) => { l.hidden = !f.fields.includes(l.dataset.f); $("input", l).disabled = l.hidden; });
    $("[data-f=next] span", form).textContent = p === "/recover" ? "Новый пароль" : "Пароль";
    $("button", form).textContent = f.btn;
    $(".error", form).hidden = true;
    $(".links", form).replaceChildren(...f.links.map(([h, t]) => Object.assign(document.createElement("a"), { href: h, textContent: t })));
    show("auth");
    form.elements.login.focus({ preventScroll: true });
  } else if (p === "/account") {
    $("#accLogin").textContent = user.login;
    const n = user.launchers ?? 0;
    $("#accInfo").textContent = `Аккаунт создан ${new Date(user.created).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }).replace(" г.", " года")}. Вход в лаунчере: ${n ? "устройств " + n : "пока не было"}.`;
    show("account");
  } else {
    if (p !== "/") history.replaceState({}, "", "/");
    show("home");
    puzzle();
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
  document.title = f ? f.title + " · PUZZI Visuals" : p === "/account" ? "Аккаунт · PUZZI Visuals" : "PUZZI Visuals";
}
async function refresh() { const r = await call("/api/me"); user = r.ok ? r : null; }

addEventListener("popstate", route);
document.addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (!a || a.origin !== location.origin || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  if (!$("#saved").hidden) return; // код показываем один раз: случайный клик по шапке не должен его убрать
  go(a.pathname + a.hash);
});

// ---------- формы ----------
function bind(form, api, done) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const b = $("button[type=submit]", form), er = $(".error", form);
    if (b.disabled) return;
    b.disabled = true; er.hidden = true;
    const r = await call(typeof api === "function" ? api() : api, Object.fromEntries(new FormData(form)));
    b.disabled = false;
    if (!r.ok) { er.textContent = r.error; er.hidden = false; if (r.status === 401 && form.id !== "authForm") { user = null; go("/login", true); } return; }
    form.reset();
    await done(r);
  });
}
function saveCode(code) {
  $("#code").textContent = code;
  $("#copy").textContent = "Скопировать код";
  show("saved");
  scrollTo(0, 0);
}
bind($("#authForm"), () => FORMS[location.pathname.replace(/\/+$/, "")].api, async (r) => { await refresh(); r.code ? saveCode(r.code) : go("/account", true); });
bind($("#passForm"), "/api/password", async (r) => { await refresh(); saveCode(r.code); });
bind($("#delForm"), "/api/delete", () => { user = null; go("/", true); });
$("#logout").onclick = async () => {
  const r = await call("/api/logout", {});
  if (!r.ok) return alert(r.error);
  user = null; go("/", true);
};
$("#copy").onclick = async (e) => {
  try { await navigator.clipboard.writeText($("#code").textContent); e.target.textContent = "Скопировано"; }
  catch { getSelection().selectAllChildren($("#code")); e.target.textContent = "Выделено, нажми Ctrl+C"; }
};
$("#codeDone").onclick = () => { $("#code").textContent = ""; $("#saved").hidden = true; go("/account", true); };

// ---------- пазл из символов: тот же, что в лаунчере ----------
let drawing = false;
function puzzle() {
  if (drawing) return;
  drawing = true;
  const cv = $("#puzzle"), g = cv.getContext("2d"), N = cv.width, RAMP = " .:-=+*x#%@", CW = 11, CH = 16, C = Math.floor(N / CW), R = Math.floor(N / CH);
  const h = Math.hypot, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const flat = (x, y) => {
    const qx = Math.abs(x) - 0.56, qy = Math.abs(y) - 0.56;
    const box = h(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 0.06;
    return Math.max(Math.min(box, h(x - 0.78, y) - 0.21, h(x, y - 0.78) - 0.21), -Math.min(h(x + 0.5, y) - 0.19, h(x, y + 0.5) - 0.19));
  };
  const L = [-0.35, 0.8, 0.5].map((v) => v / h(0.35, 0.8, 0.5));
  g.font = "bold 16px ui-monospace, Consolas, monospace";
  g.textAlign = "center"; g.textBaseline = "middle";
  let last = 0;
  const frame = (ms) => {
    if ($("#home").hidden) { drawing = false; return; }
    if (!still) requestAnimationFrame(frame);
    if (ms - last < 33 || document.hidden || (last && scrollY > innerHeight)) return;
    last = ms;
    const t = still ? 1.4 : ms / 1000, ay = t * 0.38, ax = 0.32 + 0.08 * Math.sin(t * 0.25);
    const cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
    const d3 = (x, y, z) => {
      const y1 = y * cx - z * sx, z1 = y * sx + z * cx, d = flat(x * cy + z1 * sy, y1), dz = Math.abs(-x * sy + z1 * cy) - 0.21;
      return h(Math.max(d, 0), Math.max(dz, 0)) + Math.min(Math.max(d, dz), 0) - 0.03;
    };
    g.clearRect(0, 0, N, N);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const x = ((c + 0.5) / C) * 2.5 - 1.25, y = 1.25 - ((r + 0.5) / R) * 2.5;
      let z = -1.4, on = false;
      for (let i = 0; i < 26 && z < 1.4; i++) { const d = d3(x, y, z); if (d < 0.005) { on = true; break; } z += d; }
      if (!on) continue;
      const e = 0.01;
      let nx = d3(x + e, y, z) - d3(x - e, y, z), ny = d3(x, y + e, z) - d3(x, y - e, z), nz = d3(x, y, z + e) - d3(x, y, z - e);
      const l = h(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const b = Math.min(1, 0.18 + 0.42 * Math.max(0, -nz) + 0.55 * Math.max(0, nx * L[0] + ny * L[1] - nz * L[2])), v = Math.round(74 + 181 * b);
      g.fillStyle = `rgba(${v},${v},${v + 2},${0.35 + 0.65 * b})`;
      g.fillText(RAMP[Math.min(RAMP.length - 1, 1 + Math.floor(b * (RAMP.length - 1)))], (c + 0.5) * CW, (r + 0.5) * CH);
    }
  };
  requestAnimationFrame(frame);
}

// страницу показываем сразу, не дожидаясь сервера; кабинету нужен ответ, кто вошёл
if (location.pathname.startsWith("/account")) { await refresh(); route(); }
else { route(); await refresh(); if (user) route(); }
