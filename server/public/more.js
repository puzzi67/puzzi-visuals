// Каталог скинов, покупка доступа и админка. Общие помощники приходят из app.js.
import { t, lang, put, translate } from "./i18n.js";
import { skinCanvas, drawSkin } from "./skin.js";

const PLANS = [["m1", "30 дней", 50], ["m3", "90 дней", 100], ["ever", "Навсегда", 200]];
const DAY = 864e5, loc = () => ({ ru: "ru-RU", uk: "uk-UA", en: "en-GB" })[lang()];
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const tx = (tag, cls, ru) => { const e = el(tag, cls); put(e, ru); return e; };
const raw = (tag, cls, s) => { const e = el(tag, cls, s ?? ""); e.dataset.raw = ""; return e; };
const btn = (cls, ru, on) => { const b = tx("button", "btn " + cls, ru); b.type = "button"; b.onclick = () => on(b); return b; };
const day = (ms) => new Date(ms).toLocaleDateString(loc(), { day: "numeric", month: "long", year: "numeric" }).replace(/ [гр]\.$/, "");
const plan = (id) => PLANS.find((p) => p[0] === id)[1];

export function more({ $, $$, call, toast, go, viewer, refresh, bind, me, wear }) {
  const busy = async (b, run) => { if (b.disabled) return; b.disabled = true; try { await run(); } finally { b.disabled = false; } };
  const copy = async (text, ok = "Скопировано") => { try { await navigator.clipboard.writeText(text); toast(ok); } catch { prompt(t("Скопируй вручную:"), text); } };
  const till = (v) => (v === -1 ? t("Навсегда") : v ? `${t("До")} ${day(v)}` : t("Нет доступа"));

  // ---------- каталог ----------
  let list = null, sheet = null, cat = "", cur = null, face = null;
  const dlg = $("#skinDlg"), big = viewer($("#dlgView"), () => dlg.open);
  const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); drawSkin(e.target.firstChild, tile(+e.target.dataset.i), !!list[+e.target.dataset.i].s, -0.5); } }, { rootMargin: "300px" });
  const tile = (i) => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    c.getContext("2d").drawImage(sheet, (i % 20) * 64, Math.floor(i / 20) * 64, 64, 64, 0, 0, 64, 64);
    return skinCanvas(c);
  };
  async function skins() {
    if (list) return;
    const im = new Image(); im.src = "/img/skins.png";
    try {
      const [l] = await Promise.all([fetch("/skins.json").then((r) => { if (!r.ok) throw 0; return r.json(); }), im.decode()]);
      if (list) return;
      sheet = im; list = l;
    } catch { return put($("#catNote"), "Каталог не загрузился. Обнови страницу."); }
    $("#catNote").hidden = true;
    const grid = $("#catGrid");
    grid.append(...list.map((s, i) => {
      const c = el("canvas"); c.width = 220; c.height = 310;
      const b = el("button", "tile", c); b.type = "button"; b.dataset.i = i; b.dataset.c = s.c;
      b.setAttribute("aria-label", `${s.n} ${i + 1}`); b.dataset.raw = "";
      b.onclick = () => open(i);
      return b;
    }));
    // под мышкой скин поворачивается
    let spin = 0;
    grid.addEventListener("pointerover", (e) => {
      const b = e.target.closest(".tile"); if (!b || e.pointerType !== "mouse" || b === face) return;
      cancelAnimationFrame(spin); face = b;
      const tex = tile(+b.dataset.i), slim = !!list[+b.dataset.i].s, t0 = performance.now();
      const step = (ms) => { const on = b.matches(":hover"), y = -0.5 + (on ? (ms - t0) * 0.0018 : 0); drawSkin(b.firstChild, tex, slim, y); if (on && !$("#skins").hidden) spin = requestAnimationFrame(step); else face = null; };
      spin = requestAnimationFrame(step);
    });
    filter();
  }
  function filter() {
    $$("#catTabs button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.c === cat));
    $$("#catGrid .tile").forEach((b) => { b.hidden = !!cat && b.dataset.c !== cat; seen.unobserve(b); if (!b.hidden) seen.observe(b); });
  }
  $$("#catTabs button").forEach((b) => (b.onclick = () => { cat = b.dataset.c; filter(); }));
  function open(i) {
    cur = i; const s = list[i];
    put($("#dlgName"), s.n);
    Object.assign(big, { tex: tile(i), slim: !!s.s, yaw: -0.5 });
    $("#dlgSave").href = `/cat/${i}.png`; $("#dlgSave").download = `puzzi-skin-${i + 1}.png`;
    dlg.showModal(); big.start();
  }
  const cmd = (url, slim) => `/skin url "${url}" ${slim ? "slim" : "classic"}`;
  $("#dlgClose").onclick = () => dlg.close();
  dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
  $("#dlgCmd").onclick = () => copy(cmd(`${location.origin}/cat/${cur}.png`, list[cur].s), "Команда скопирована, вставь её в чат сервера");
  $("#dlgWear").onclick = (e) => busy(e.currentTarget, async () => {
    const f = await fetch(`/cat/${cur}.png`).catch(() => null);
    if (!f?.ok) return toast("Нет связи с сервером. Проверь интернет.");
    const bytes = new Uint8Array(await f.arrayBuffer()), slim = !!list[cur].s;
    if (!me()) { wear({ tex: tile(cur), slim, bytes }); dlg.close(); go("/login"); return toast("Войди в аккаунт, и скин можно будет сохранить"); }
    const r = await call("/api/skin", { png: btoa(String.fromCharCode(...bytes)), slim });
    if (!r.ok) return toast(r.error);
    wear(null); await refresh(); dlg.close(); toast("Скин стоит, в игре появится за минуту");
  });
  $("#skinCmd").onclick = () => copy(cmd(`${location.origin}/skin/${me().skin}.png`, me().slim), "Команда скопирована, вставь её в чат сервера");

  // ---------- покупка ----------
  let shop = null, want = "m3", how = null, poll = 0;
  async function load() { const r = await call("/api/shop"); if (!r.ok) return toast(r.error); shop = r; }
  function drawBuy() {
    const u = me(), box = $("#buyBox"), o = u && shop?.order;
    const have = u && (shop?.till ?? u.till);
    $("#buyNow").hidden = !have;
    if (have) $("#buyNow").textContent = `${t("Твой доступ:")} ${till(shop?.till ?? u.till).toLowerCase()}`;
    const plans = el("div", "plans");
    for (const [id, name, sum] of PLANS) {
      const b = el("button", "plan", tx("b", "", name), raw("span", "", `${sum} ₴`), tx("small", "", id === "m1" ? "Попробовать" : id === "m3" ? "Выгоднее на треть" : "Один раз и насовсем"));
      b.type = "button"; b.setAttribute("aria-pressed", id === want); b.onclick = () => { want = id; drawBuy(); };
      plans.append(b);
    }
    if (o) return box.replaceChildren(drawOrder(o));
    if (u && (shop?.till ?? u.till) === -1) return box.replaceChildren(tx("p", "sub", "Доступ уже навсегда, покупать ничего не нужно."), link("btn out", "/account", "Мой аккаунт"));
    const kids = [plans];
    if (shop?.refused) kids.unshift(tx("p", "error", "Прошлую оплату не нашли. Проверь перевод и создай заявку ещё раз."));
    if (!shop) return box.replaceChildren(...kids);
    const ways = [shop.card && ["card", "Перевод на карту"], shop.ton && ["ton", "Криптовалюта TON"]].filter(Boolean);
    if (!ways.length) { kids.push(tx("p", "find", "Оплату ещё подключаем. Загляни сюда позже.")); return box.replaceChildren(...kids); }
    if (!ways.some((w) => w[0] === how)) how = ways[0][0];
    if (ways.length > 1) {
      const tabs = el("div", "tabs", ...ways.map(([id, name]) => { const b = tx("button", "", name); b.type = "button"; b.setAttribute("aria-pressed", id === how); b.onclick = () => { how = id; drawBuy(); }; return b; }));
      tabs.setAttribute("role", "group"); kids.push(tabs);
    }
    kids.push(u ? btn("", ways.length > 1 ? "Перейти к оплате" : ways[0][0] === "card" ? "Оплатить на карту" : "Оплатить в TON", (b) => busy(b, async () => {
      const r = await call("/api/order", { plan: want, method: how });
      if (!r.ok) return toast(r.error);
      shop.order = r.order; shop.refused = false; drawBuy();
    })) : link("btn", "/register", "Создать аккаунт и купить"));
    if (!u) kids.push(link("quiet", "/login", "Уже есть аккаунт"));
    box.replaceChildren(...kids);
  }
  const link = (cls, href, ru) => { const a = tx("a", cls, ru); a.href = href; return a; };
  function line(name, value, show = value) {
    const b = tx("button", "btn out small", "Скопировать"); b.type = "button"; b.onclick = () => copy(value);
    return el("div", "payRow", el("div", "", tx("small", "", name), raw("b", "", show)), b);
  }
  function drawOrder(o) {
    const wait = o.state === "paid", ton = o.method === "ton", box = el("div", "order");
    box.append(tx("h2", "", wait ? "Проверяем оплату" : ton ? "Переведи TON" : "Переведи на карту"), tx("p", "sub", plan(o.plan)));
    if (wait) {
      box.append(tx("p", "", "Как только увидим перевод, доступ откроется сам. Страницу можно закрыть."), raw("p", "sub", `${t("Код заявки:")} ${o.code}`));
      return box;
    }
    if (!o.to) box.append(tx("p", "error", "Этот способ оплаты сейчас не работает"));
    else {
      box.append(line("Сумма", ton ? o.ton : String(o.sum), ton ? `${o.ton} TON` : `${o.sum} ₴`), line(ton ? "Адрес кошелька" : /^UA/.test(o.to) ? "Номер счёта (IBAN)" : "Номер карты", o.to, ton || /^UA/.test(o.to) ? o.to : o.to.replace(/(.{4})(?=.)/g, "$1 ")));
      if (o.holder) box.append(el("div", "payRow", el("div", "", tx("small", "", "Получатель"), raw("b", "", o.holder))));
      box.append(line("Комментарий к переводу", o.code), tx("p", "sub", "Обязательно впиши этот код в комментарий, по нему мы узнаем твой перевод."));
      box.append(btn("", "Я оплатил", (b) => busy(b, async () => { const r = await call("/api/order/paid", {}); if (!r.ok) { toast(r.error); await load(); } else shop.order = r.order; drawBuy(); watch(); })));
    }
    box.append(btn("out", "Отменить", (b) => busy(b, async () => { const r = await call("/api/order/cancel", {}); if (!r.ok) return toast(r.error); shop.order = null; drawBuy(); })));
    return box;
  }
  /** ждём, пока админ подтвердит */
  function watch() {
    clearInterval(poll);
    if (shop?.order?.state !== "paid") return;
    poll = setInterval(async () => {
      if ($("#buy").hidden) return clearInterval(poll);
      if (document.hidden) return;
      const was = shop.till; await load();
      if (shop.order?.state === "paid") return;
      clearInterval(poll); await refresh(); drawBuy();
      if (shop.till !== was) toast("Доступ открыт, можно играть");
    }, 20000);
  }
  async function buy() { drawBuy(); await load(); if (!$("#buy").hidden) { drawBuy(); watch(); } }

  function access() { // карточка в аккаунте
    const u = me(), none = !u.till;
    $("#accTill").textContent = till(u.till);
    put($("#accSub"), u.till === -1 ? "Все визуалы открыты." : none ? "Без него лаунчер не запустит игру." : "Новый срок прибавится к этому.");
    put($("#accBuy"), none ? "Купить доступ" : "Продлить"); $("#accBuy").className = none ? "btn" : "btn out"; $("#accBuy").hidden = u.till === -1;
    $("#toAdmin").hidden = !u.admin; $("#skinCmdBox").hidden = !u.skin;
  }

  // ---------- админка ----------
  let q = "", people = [], timer = 0, turn = 0;
  const api = async (path, d) => { const r = await call("/api/admin" + path, d); if (!r.ok) toast(r.error); return r.ok ? r : null; };
  async function admin() {
    const p = await api("", {});
    if (!p || $("#admin").hidden) return;
    $("#adStats").textContent = `${t("Аккаунтов:")} ${p.users}. ${t("С доступом:")} ${p.active}. ${t("Продано на")} ${p.earned} ₴.`;
    const row = (o) => el("li", "", el("div", "", raw("b", "", o.login), raw("small", "", `${t(plan(o.plan))}, ${o.ton ? o.ton + " TON" : o.sum + " ₴"}, ${o.code}, ${new Date(o.at).toLocaleString(loc(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`)));
    const wait = p.orders.filter((o) => o.state === "paid"), old = p.orders.filter((o) => o.state !== "paid");
    $("#adWait").replaceChildren(...wait.map((o) => {
      const li = row(o), act = (yes) => (b) => busy(b, async () => { await api("/order", { id: o.id, yes }); await admin(); find(); if (yes) toast("Доступ выдан"); });
      li.append(el("div", "acts", btn("small", "Деньги пришли", act(true)), btn("small out", "Не пришли", act(false))));
      return li;
    }));
    $("#adNone").hidden = !!wait.length;
    put($("#adNotify"), p.notify.telegram ? "О новой оплате напишет бот в Telegram." : p.notify.mail ? "О новой оплате придёт письмо на твою почту." : "Подтверди почту в аккаунте, и о новой оплате придёт письмо.");
    $("#adOldBox").hidden = !old.length;
    $("#adOld").replaceChildren(...old.map((o) => { const li = row(o); li.append(tx("small", o.state === "done" ? "good" : "", o.state === "done" ? "Оплачено" : "Отклонено")); return li; }));
    const f = $("#payForm");
    if (!f.contains(document.activeElement)) for (const k of ["card", "holder", "ton", "rate"]) f.elements[k].value = p.pay[k];
  }
  async function find() {
    const n = ++turn, r = await api("/find", { q });
    if (!r || n !== turn) return;
    people = r.list; drawPeople();
  }
  function drawPeople() {
    $("#adEmpty").hidden = !!people.length;
    $("#adPeople").replaceChildren(...people.map((u) => {
      const sub = [u.nick && u.nick !== u.login && `${t("ник")} ${u.nick}`, u.email].filter(Boolean).join(", ");
      const li = el("li", "", el("div", "", raw("b", "", u.login), raw("small", "", sub), raw("small", u.till ? "good" : "", till(u.till))));
      if (u.boss) { li.append(tx("small", "", "Это ты")); return li; }
      const give = (days) => (b) => busy(b, async () => { const r = await api("/grant", { id: u.id, days }); if (!r) return; people = people.map((x) => (x.id === u.id ? r.person : x)); drawPeople(); toast(days < 0 ? "Доступ забран" : "Доступ выдан"); });
      const acts = el("div", "acts");
      if (u.till !== -1) acts.append(btn("small out", "30 дней", give(30)), btn("small out", "90 дней", give(90)), btn("small out", "Навсегда", give(0)));
      if (u.till) acts.append(btn("small danger", "Забрать", (b) => { if (b.dataset.sure) return give(-1)(b); b.dataset.sure = 1; put(b, "Точно забрать?"); setTimeout(() => { delete b.dataset.sure; put(b, "Забрать"); }, 4000); }));
      li.append(acts);
      return li;
    }));
  }
  $("#adFind").oninput = (e) => { q = e.target.value; clearTimeout(timer); timer = setTimeout(find, 300); };
  $("#adFindForm").onsubmit = (e) => { e.preventDefault(); clearTimeout(timer); find(); };
  bind($("#payForm"), "/api/admin/pay", () => { toast("Реквизиты сохранены"); document.activeElement?.blur(); admin(); });

  return { skins, buy, access, admin: () => { admin(); find(); } };
}
