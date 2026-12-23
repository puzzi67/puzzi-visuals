import { t, lang, setLang, translate, put } from "./i18n.js";
import { skinCanvas, looksSlim, drawSkin } from "./skin.js";
import { more } from "./more.js";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let user = null, conf = { captcha: null, mail: false, telegram: false };

async function call(path, data) {
  try {
    const signal = AbortSignal.timeout(15000);
    const r = await fetch(path, data ? { signal, method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...data, lang: lang() }) } : { signal });
    const j = await r.json().catch(() => ({}));
    return { ...j, ok: r.ok, status: r.status, error: r.ok ? null : j.error ?? "Сервер не отвечает. Попробуй ещё раз." };
  } catch { return { ok: false, status: 0, error: "Нет связи с сервером. Проверь интернет." }; }
}

// ---------- страницы ----------
const FORMS = {
  "/login": () => ({ api: "/api/login", title: "С возвращением", sub: "Тот же аккаунт, что в лаунчере.", fields: ["name", "password"], btn: "Войти", other: ["/register", "Создать аккаунт"] }),
  "/register": () => ({ api: "/api/register", title: "Новый аккаунт", sub: "С ним ты войдёшь и на сайте, и в лаунчере.", fields: ["login", "email", "next", "repeat", "consent"], captcha: true, next: "Пароль", btn: "Создать аккаунт", other: ["/login", "Уже есть аккаунт"] }),
  "/reset": () => ({ api: "/api/reset", title: "Новый пароль", sub: "Придумай новый пароль. После этого ты сразу войдёшь.", fields: ["next", "repeat"], next: "Новый пароль", btn: "Сохранить пароль", other: ["/login", "Вернуться ко входу"] }),
  "/forgot": () => {
    const f = { title: "Забыл пароль?", next: "Новый пароль", other: ["/login", "Вернуться ко входу"] };
    const again = { api: "/api/codereset", fields: ["name", "code", "next", "repeat"], btn: "Сохранить пароль", other: ["/forgot", "Отправить ещё раз"] };
    if (by() === "mail" && !codeSent) return { ...f, api: "/api/forgot", sub: "Напиши логин или почту, пришлём код для нового пароля.", fields: ["name"], captcha: true, btn: "Получить код" };
    if (by() === "mail") return { ...f, ...again, title: "Проверь почту", sub: "Если такой аккаунт есть, код уже в письме. Он работает 1 час.", code: "Код из письма", find: true };
    if (by() === "telegram" && !codeSent) return { ...f, api: "/api/forgot", sub: "Бот пришлёт код, если Telegram привязан к аккаунту.", fields: ["name"], captcha: true, btn: "Получить код" };
    if (by() === "telegram") return { ...f, ...again, sub: "Если Telegram привязан, бот уже прислал код. Он работает 10 минут.", code: "Код из Telegram" };
    return { ...f, api: "/api/recover", sub: "Нужен код, который был показан при регистрации.", fields: ["name", "code", "next", "repeat"], code: "Код восстановления", btn: "Сохранить пароль" };
  },
};
let way = null, codeSent = false, secret = null; // secret — ключ из ссылки в письме
const by = () => (way === "mail" && !conf.mail) || (way === "telegram" && !conf.telegram) || !way ? (conf.mail ? "mail" : conf.telegram ? "telegram" : "code") : way;
const page = () => location.pathname.replace(/\/+$/, "") || "/";
const show = (id) => { $$(".view").forEach((v) => (v.hidden = v.id !== id)); document.body.classList.toggle("inner", id !== "home"); };

function go(path, replace) {
  history[replace ? "replaceState" : "pushState"]({}, "", path);
  codeSent = false;
  route();
  if (!location.hash) scrollTo(0, 0);
}
function note(title, sub, href, btn) {
  const n = $("#note"), a = $(".btn", n);
  put($("h1", n), title); put($(".sub", n), sub); put(a, btn); a.href = href;
  show("note");
}
function drawForm(f) {
  const form = $("#authForm");
  put($("h1", form), f.title);
  put($(".sub", form), f.sub);
  $("#find").hidden = !f.find;
  $$("[data-f]", form).forEach((l) => { l.hidden = !f.fields.includes(l.dataset.f); $("input", l).disabled = l.hidden; });
  put($("[data-f=next]>span", form), f.next ?? "Пароль");
  put($("[data-f=code]>span", form), f.code ?? "Код");
  $("[data-f=code] input", form).placeholder = f.code === "Код восстановления" ? "XXXXX-XXXXX-XXXXX-XXXXX" : "";
  put($("button[type=submit]", form), f.btn);
  form.elements.name.autocomplete = page() === "/forgot" ? "email" : "username";
  $(".error", form).hidden = true;
  $$("[aria-invalid]", form).forEach((e) => e.removeAttribute("aria-invalid"));
  put($("#other"), f.other[1]); $("#other").href = f.other[0];
  $("#forgotLink").hidden = page() !== "/login";
  const tabs = $(".tabs", form), on = { mail: conf.mail, telegram: conf.telegram, code: true };
  tabs.hidden = page() !== "/forgot" || (!conf.mail && !conf.telegram);
  $$("button", tabs).forEach((b) => { b.hidden = !on[b.dataset.by]; b.setAttribute("aria-pressed", b.dataset.by === by()); });
  captcha(f.captcha);
}
let focused = null;
function route() {
  const p = page() === "/recover" ? "/forgot" : page(), f = FORMS[p]?.();
  if (p === "/verify") return confirmMail();
  if (p === "/reset" && location.hash) { secret = location.hash.slice(1); history.replaceState({}, "", "/reset"); }
  if (f && user && p !== "/reset") return go("/account", true);
  if ((p === "/account" || p === "/admin") && !user) return go("/login", true);
  if (p === "/admin" && !user.admin) return go("/account", true);
  $$("[data-guest]").forEach((e) => (e.hidden = !!user));
  $$("[data-user]").forEach((e) => (e.hidden = !user));
  $(".pill [data-user]").textContent = $(".who b").textContent = user?.login ?? "";
  let title = null;
  if (p === "/reset" && !secret) note("Ссылка не сработала", "Открой её из письма ещё раз или запроси новую.", "/forgot", "Запросить новую ссылку");
  else if (f) {
    title = f.title;
    drawForm(f);
    show("auth");
    const key = p + by() + codeSent;
    if (focused !== key) { focused = key; $("label:not([hidden]) input:not([value]):not(:disabled)", $("#authForm"))?.focus({ preventScroll: true }); }
  } else if (p === "/account") { title = "Аккаунт"; drawAccount(); show("account"); }
  else if (p === "/skins") { title = "Каталог скинов"; show("skins"); M.skins(); }
  else if (p === "/buy") { title = "Купить доступ"; show("buy"); M.buy(); }
  else if (p === "/admin") { title = "Админка"; show("admin"); M.admin(); }
  else if (p === "/privacy") { title = "Какие данные мы храним"; show("privacy"); }
  else {
    if (p !== "/") history.replaceState({}, "", "/");
    show("home");
    puzzle();
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
  if (!f) focused = null;
  document.title = (title ? t(title) + " · " : "") + "PUZZI Visuals";
}
function drawAccount() {
  $("#accLogin").textContent = user.login;
  const n = user.launchers ?? 0, d = new Date(user.created).toLocaleDateString({ ru: "ru-RU", uk: "uk-UA", en: "en-GB" }[lang()], { day: "numeric", month: "long", year: "numeric" }).replace(/ [гр]\.$/, "");
  $("#accInfo").textContent = `${t("Аккаунт создан:")} ${d}. ${n ? t("Устройств с лаунчером:") + " " + n : t("В лаунчер ещё не входил")}.`;
  drawSkinCard();
  M.access();
  $("#mailNow").textContent = user.email ?? "";
  put($("#mailState"), !user.email ? "Почта не указана" : !conf.mail ? "" : user.verified ? "Подтверждена" : "Не подтверждена, проверь письма");
  $("#resend").hidden = !conf.mail || !user.email || user.verified;
  put($("#mailEdit"), user.email ? "Изменить почту" : "Добавить почту");
  $("#tgCard").hidden = !conf.telegram;
  put($("#tgState"), user.telegram ? "Привязан. Если забудешь пароль, бот пришлёт код." : "Привяжи, и бот пришлёт код, если забудешь пароль.");
  $("#tgLink").hidden = user.telegram; $("#tgOff").hidden = !user.telegram;
}
// ---------- скин ----------
/** крутящийся скин на canvas: сам вращается, мышью или пальцем поворачивается; seen — нужно ли сейчас рисовать */
function viewer(cv, seen) {
  const v = { tex: null, slim: false, yaw: -0.5 }, calm = matchMedia("(prefers-reduced-motion: reduce)");
  let on = false, held = false, last = 0;
  const frame = (ms) => {
    if (!v.tex || !seen()) { on = false; return; }
    if (!held && last && !calm.matches) v.yaw += Math.min(50, ms - last) * 0.0007;
    last = ms;
    drawSkin(cv, v.tex, v.slim, v.yaw);
    requestAnimationFrame(frame);
  };
  v.start = () => { if (!on && v.tex) { on = true; last = 0; requestAnimationFrame(frame); } };
  cv.onpointerdown = (e) => { held = true; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => { if (held) v.yaw += e.movementX * 0.012; };
  cv.onpointerup = cv.onpointercancel = () => { held = false; };
  return v;
}
/** файл → { tex, slim, bytes }; об ошибке говорим сами и возвращаем null */
async function readSkin(f) {
  if (!f) return null;
  if (f.size > 32768) return toast("Файл слишком большой"), null;
  const bytes = new Uint8Array(await f.arrayBuffer());
  let im;
  try { if (bytes[0] !== 137 || bytes[1] !== 80) throw 0; im = await createImageBitmap(new Blob([bytes], { type: "image/png" })); } catch { return toast("Это не картинка PNG"), null; }
  const tex = skinCanvas(im);
  if (!tex) return toast("Скин должен быть 64×64 или 64×32"), null;
  return { tex, slim: im.height === 64 && looksSlim(tex), bytes };
}
const skin = Object.assign(viewer($("#skinView"), () => !$("#account").hidden), { file: null, shown: null });
const takeSkin = (r) => Object.assign(skin, { file: btoa(String.fromCharCode(...r.bytes)), tex: r.tex, slim: r.slim, yaw: -0.5 });
async function drawSkinCard() {
  const nick = $("#skinForm").elements.nick;
  // пока человек выбирает новый скин, его правки не трогаем
  if (!skin.file && document.activeElement !== nick) { nick.value = user.nick ?? ""; skin.slim = !!user.slim; }
  if (!nick.value && document.activeElement !== nick) nick.value = user.nick ?? ""; // скин выбран ещё до входа
  skinUi();
  if (skin.file || skin.shown === user.skin) return;
  const want = skin.shown = user.skin;
  skin.tex = null; skinUi();
  if (!want) return;
  const im = new Image();
  im.src = `/skin/${want}.png`;
  try { await im.decode(); } catch { if (skin.shown === want) skin.shown = null; return; }
  if (skin.shown === want && !skin.file) { skin.tex = skinCanvas(im); skinUi(); }
}
function skinUi() {
  const has = !!(skin.file || user?.skin);
  put($("#skinPick"), has ? "Выбрать другой файл" : "Выбрать файл");
  $("#skinPick").className = has ? "btn out" : "btn";
  $("#skinForm").hidden = !has;
  $("#skinOff").hidden = !user?.skin;
  $("#skinNone").hidden = has;
  $("#skinView").hidden = !skin.tex;
  $$("#skinModel button").forEach((b) => b.setAttribute("aria-pressed", (b.dataset.slim === "1") === skin.slim));
  skin.start();
}
async function pickSkin(f) {
  const r = await readSkin(f);
  if (!r) return;
  $("#skinForm .error").hidden = true;
  takeSkin(r);
  skinUi();
}
{
  const drop = $("#skinDrop"), file = $("#skinFile");
  $("#skinPick").onclick = () => file.click();
  file.onchange = () => { pickSkin(file.files[0]); file.value = ""; };
  addEventListener("dragover", (e) => { if (!$("#account").hidden) { e.preventDefault(); drop.classList.toggle("over", !!e.target.closest?.("#skinCard")); } });
  addEventListener("drop", (e) => { if ($("#account").hidden) return; e.preventDefault(); drop.classList.remove("over"); if (e.target.closest?.("#skinCard")) pickSkin(e.dataTransfer.files[0]); });
  document.addEventListener("dragleave", (e) => { if (!e.relatedTarget) drop.classList.remove("over"); });
  $$("#skinModel button").forEach((b) => (b.onclick = () => { skin.slim = b.dataset.slim === "1"; skinUi(); }));
}
// примерка на главной: файл остаётся в браузере, пока человек сам не сохранит его в аккаунте
{
  const card = $("#tryCard"), file = $("#tryFile");
  let near = false;
  const v = viewer($("#tryView"), () => near && !$("#home").hidden);
  const wear = async (f) => { const r = await readSkin(f); if (!r) return; Object.assign(v, { tex: r.tex, slim: r.slim, yaw: -0.5 }); v.start(); takeSkin(r); };
  new IntersectionObserver(async ([e]) => {
    near = e.isIntersecting;
    if (!near) return;
    if (!v.tex) { const im = new Image(); im.src = "/img/skin.png"; try { await im.decode(); } catch { return; } v.tex ??= skinCanvas(im); }
    v.start();
  }, { rootMargin: "200px" }).observe(card);
  $("#tryPick").onclick = () => file.click();
  file.onchange = () => { wear(file.files[0]); file.value = ""; };
  card.addEventListener("dragover", (e) => { e.preventDefault(); card.classList.add("over"); });
  card.addEventListener("dragleave", (e) => { if (!card.contains(e.relatedTarget)) card.classList.remove("over"); });
  card.addEventListener("drop", (e) => { e.preventDefault(); card.classList.remove("over"); wear(e.dataTransfer.files[0]); });
}
const skinClean = () => { skin.file = null; $("#skinForm").elements.nick.blur(); };
async function refresh() { const r = await call("/api/me"); if (r.ok || r.status === 401) user = r.ok ? r : null; }
async function confirmMail() {
  const key = location.hash.slice(1);
  history.replaceState({}, "", "/verify");
  if (!key) return $("#note").hidden ? go("/", true) : translate();
  note("Подтверждаю почту…", "", "/", "На главную");
  const r = await call("/api/verify", { key });
  await refresh();
  if (r.ok) note("Почта подтверждена", "Теперь по ней можно вернуть аккаунт, если забудешь пароль.", user ? "/account" : "/login", user ? "Мой аккаунт" : "Войти");
  else note("Ссылка не сработала", r.error, user ? "/account" : "/login", user ? "Мой аккаунт" : "Войти");
}

let toastT;
function toast(text) {
  const el = $("#toast");
  put(el, text); el.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), 4000);
}

addEventListener("popstate", () => { codeSent = false; route(); });
addEventListener("hashchange", () => { if (/^\/(verify|reset)/.test(location.pathname) && location.hash) route(); });
document.addEventListener("click", (e) => {
  const eye = e.target.closest(".eye");
  if (eye) {
    const i = eye.previousElementSibling, on = i.type === "password";
    i.type = on ? "text" : "password";
    eye.setAttribute("aria-pressed", on);
    return;
  }
  const a = e.target.closest("a");
  if (!a || a.origin !== location.origin || a.target || a.pathname.startsWith("/download/") || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  if (!$("#saved").hidden) return; // код показываем один раз: случайный клик по шапке не должен его убрать
  go(a.pathname + a.hash);
});
$$(".tabs [data-by]").forEach((b) => (b.onclick = () => { way = b.dataset.by; codeSent = false; route(); }));
const drawLang = () => $$("#lang button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === lang()));
$$("#lang button").forEach((b) => (b.onclick = () => { setLang(b.dataset.lang); translate(); drawLang(); if ($("#saved").hidden && $("#note").hidden) route(); }));
drawLang();
const menu = (on) => { $("#menu").hidden = !on; $("#burger").setAttribute("aria-expanded", on); };
$("#burger").onclick = () => menu($("#menu").hidden);
document.addEventListener("click", (e) => { if (!$("#menu").hidden && (!e.target.closest(".bar") || e.target.closest("#menu a, .brand, .btn"))) menu(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#menu").hidden) { menu(false); $("#burger").focus(); } });

// ---------- главная: меню мода и «до/после» ----------
const count = () => { const l = $$(".mod ul:not([hidden]) input"); $(".cnt").textContent = `${l.filter((x) => x.checked).length} / ${l.length}`; };
$$("[data-tab]").forEach((b) => (b.onclick = () => {
  $$("[data-tab]").forEach((x) => x.setAttribute("aria-pressed", x === b));
  $$("[data-list]").forEach((l) => (l.hidden = l.dataset.list !== b.dataset.tab));
  count();
}));
$(".mod").addEventListener("change", count);
count();
// ползунок «до/после»: тянем за любое место картинки (в Safari родной range слушается только своей кнопки)
{
  const ba = $("#ba"), range = $("#ba input");
  const show = (v) => ba.style.setProperty("--x", v + "%");
  const at = (e) => { const r = ba.getBoundingClientRect(); range.value = Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)); show(range.value); };
  let from = null;
  range.oninput = () => show(range.value);
  ba.onpointerdown = (e) => { if (e.button) return; from = e.clientX; ba.setPointerCapture(e.pointerId); };
  // вертикальный жест остаётся прокруткой страницы, поэтому ждём сдвига вбок
  ba.onpointermove = (e) => { if (from === null) return; if (from === true || Math.abs(e.clientX - from) > 3) { from = true; at(e); } };
  ba.onpointerup = ba.onpointercancel = () => { from = null; };
  ba.onclick = at;
}

// ---------- проверка «не робот» (Cloudflare Turnstile), только если включена ----------
let human = "", widget = null, loading = null;
async function captcha(need) {
  const box = $("#captcha");
  box.hidden = !need || !conf.captcha;
  if (box.hidden) return;
  if (widget !== null) return;
  loading ??= new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.onload = ok; s.onerror = no;
    document.head.append(s);
  });
  try { await loading; } catch { loading = null; put(box, "Проверка не загрузилась. Отключи блокировщик рекламы и обнови страницу."); return; }
  if (widget !== null) return;
  const set = (v) => { human = v; };
  widget = window.turnstile.render(box, { sitekey: conf.captcha, theme: "dark", size: "flexible", language: lang(), callback: set, "expired-callback": () => set(""), "error-callback": () => set("") });
}
function captchaAgain() { human = ""; if (widget !== null) window.turnstile.reset(widget); }

// ---------- формы ----------
function fail(form, text, field) {
  const er = $(".error", form), el = field && form.elements[field];
  put(er, text); er.hidden = false;
  if (el && !el.disabled) { el.setAttribute("aria-invalid", "true"); el.focus(); }
}
function bind(form, api, done, extra = () => ({})) {
  form.addEventListener("input", (e) => e.target.removeAttribute("aria-invalid"));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const b = $("button[type=submit]", form);
    if (b.disabled) return;
    $(".error", form).hidden = true;
    const d = { ...Object.fromEntries(new FormData(form)), ...extra() };
    if ("repeat" in d && d.next !== d.repeat) return fail(form, "Пароли не совпадают", "repeat");
    delete d.repeat;
    if (!$("#captcha").hidden && form.id === "authForm" && !human) return fail(form, "Подтверди, что ты не робот");
    b.disabled = true;
    const r = await call(typeof api === "function" ? api() : api, d);
    b.disabled = false;
    if (form.id === "authForm" && d.captcha) captchaAgain(); // ответ капчи одноразовый
    if (!r.ok) {
      if (r.status === 401 && form.id !== "authForm") { user = null; return go("/login", true); }
      return fail(form, r.error, r.field);
    }
    await done(r, d);
  });
}
function saveCode(code) {
  $("#code").textContent = code;
  put($("#copy"), "Скопировать код");
  show("saved");
  scrollTo(0, 0);
}
const F = $("#authForm");
bind(F, () => FORMS[page() === "/recover" ? "/forgot" : page()]().api, async (r, d) => {
  const p = page();
  if (p === "/forgot" && r.login === undefined) {
    codeSent = true; route(); return;
  }
  F.reset();
  secret = null; codeSent = false;
  await refresh();
  if (r.code) return saveCode(r.code);
  go("/account", true);
  if (p !== "/login") toast("Пароль сохранён");
}, () => ({ by: by(), captcha: human || undefined, key: page() === "/reset" ? secret : undefined, consent: page() === "/register" ? F.elements.consent.checked : undefined }));

bind($("#skinForm"), "/api/skin", async (r) => { skinClean(); skin.shown = r.skin; await refresh(); route(); toast("Скин сохранён, в игре появится за минуту"); }, () => ({ png: skin.file ?? undefined, slim: skin.slim }));
$("#skinOff").onclick = async () => {
  const r = await call("/api/skin/off", {});
  if (!r.ok) return toast(r.error);
  skinClean(); await refresh(); route(); toast("Скин убран");
};
const M = more({ $, $$, call, toast, go, viewer, refresh, bind, me: () => user, wear: (r) => (r ? takeSkin(r) : skinClean()) });
bind($("#passForm"), "/api/password", async () => { $("#passForm").reset(); $("#passForm").parentElement.open = false; await refresh(); route(); toast("Пароль сохранён"); });
bind($("#mailForm"), "/api/email", async () => { $("#mailForm").reset(); $("#mailForm").parentElement.open = false; await refresh(); route(); toast(conf.mail && !user?.verified ? "Письмо отправлено" : "Почта сохранена"); });
bind($("#delForm"), "/api/delete", () => { $("#delForm").reset(); user = null; skin.file = null; go("/", true); toast("Аккаунт удалён"); });
$("#logout").onclick = $("#menuOut").onclick = async () => {
  menu(false);
  const r = await call("/api/logout", {});
  if (!r.ok) return toast(r.error);
  user = null; skin.file = null; go("/", true);
};
$("#resend").onclick = async (e) => {
  e.target.disabled = true;
  const r = await call("/api/resend", {});
  toast(r.ok ? "Письмо отправлено" : r.error);
  setTimeout(() => (e.target.disabled = false), 30000);
};
$("#tgLink").onclick = async () => {
  const r = await call("/api/telegram", {});
  if (!r.ok) return toast(r.error);
  location.href = r.url; // window.open после ожидания ответа телефоны блокируют
};
$("#tgOff").onclick = async () => { const r = await call("/api/telegram/off", {}); await refresh(); route(); toast(r.ok ? "Telegram отвязан" : r.error); };
// вернулся из Telegram или из письма — обновляем кабинет
document.addEventListener("visibilitychange", async () => { if (!document.hidden && user && page() === "/account" && $("#saved").hidden) { await refresh(); route(); } });
$("#copy").onclick = async (e) => {
  try { await navigator.clipboard.writeText($("#code").textContent); put(e.target, "Скопировано"); }
  catch { getSelection().selectAllChildren($("#code")); put(e.target, "Код выделен, скопируй его"); }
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
    if (ms - last < 33 || document.hidden || (last && scrollY > innerHeight * 0.9)) return;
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

// главную показываем сразу; остальным страницам нужен ответ: кто вошёл и что включено
const first = async () => { const [, c] = await Promise.all([refresh(), call("/api/config")]); if (c.ok) conf = c; };
translate();
if (["/", "/privacy", "/skins"].includes(page())) { route(); await first(); if (user) route(); }
else { await first(); route(); }
