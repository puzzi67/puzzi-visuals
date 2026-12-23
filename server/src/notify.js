// Письма (Brevo) и Telegram-бот. Без ключей в настройках Cloudflare эта часть просто выключена.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const TEXT = {
  ru: {
    hi: "Привет", ignore: "Если это не ты, просто не обращай внимания на письмо.", copy: "Если кнопка не работает, скопируй ссылку в браузер:",
    verify: ["Подтверди почту", "Осталось подтвердить почту для аккаунта PUZZI Visuals.", "Подтвердить почту", "Ссылка работает сутки."],
    reset: ["Сброс пароля", "Введи этот код на сайте, чтобы задать новый пароль.", "Задать пароль без кода", "Код и ссылка работают 1 час и только один раз."],
  },
  uk: {
    hi: "Привіт", ignore: "Якщо це не ти, просто не зважай на лист.", copy: "Якщо кнопка не працює, скопіюй посилання в браузер:",
    verify: ["Підтверди пошту", "Залишилося підтвердити пошту для акаунта PUZZI Visuals.", "Підтвердити пошту", "Посилання працює добу."],
    reset: ["Скидання пароля", "Введи цей код на сайті, щоб задати новий пароль.", "Задати пароль без коду", "Код і посилання діють 1 годину і лише один раз."],
  },
  en: {
    hi: "Hi", ignore: "If this wasn't you, just ignore this email.", copy: "If the button doesn't work, copy this link into your browser:",
    verify: ["Confirm your email", "One step left: confirm the email for your PUZZI Visuals account.", "Confirm email", "The link works for 24 hours."],
    reset: ["Password reset", "Enter this code on the site to set a new password.", "Set it without the code", "The code and the link work for 1 hour and only once."],
  },
};

/** null — письмо принято, иначе короткий код причины */
export async function deliver(env, m, origin, lang) {
  try {
    if (m.type === "code") {
      await tg(env, "sendMessage", { chat_id: m.chat, text: `Код для нового пароля PUZZI (${m.login}): ${m.code}\n\nРаботает 10 минут. Никому его не сообщай. Если это не ты, просто не отвечай.` });
      return null;
    }
    if (m.type === "sale") return await sale(env, m, origin);
    const t = TEXT[Object.hasOwn(TEXT, lang) ? lang : "ru"], [title, text, btn, life] = t[m.type];
    // токен после #: он не попадает ни в журналы сервера, ни в Referer
    const url = `${origin}/${m.type}#${m.token}`;
    const html = `<!doctype html><html><body style="margin:0;background:#0a0a0b;padding:32px 12px;font-family:Arial,sans-serif"><table role="presentation" align="center" width="100%" style="max-width:480px;background:#151517;border:1px solid #2a2a2e;border-radius:18px"><tr><td style="padding:32px;color:#f2f3f5;font-size:16px;line-height:1.5">
<div style="font-size:15px;font-weight:bold;letter-spacing:1px;margin-bottom:26px">PUZZI</div>
<h1 style="margin:0 0 18px;font-size:24px;color:#f2f3f5">${title}</h1>
<p style="margin:0 0 10px">${t.hi}, ${esc(m.login)}!</p><p style="margin:0 0 26px">${text}</p>
${m.code ? `<div style="margin:0 0 26px;padding:18px;background:#0a0a0b;border:1px solid #2a2a2e;border-radius:12px;text-align:center;font-size:32px;font-weight:bold;letter-spacing:6px">${m.code}</div>` : ""}
<a href="${url}" style="display:inline-block;background:#f4f4f5;color:#0a0a0b;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:12px">${btn}</a>
<p style="margin:26px 0 6px;font-size:13px;color:#a0a4ad">${t.copy}</p><p style="margin:0 0 20px;font-size:13px;word-break:break-all"><a href="${url}" style="color:#c9ccd4">${url}</a></p>
<p style="margin:0;font-size:13px;color:#a0a4ad">${life} ${t.ignore}</p></td></tr></table></body></html>`;
    return await mail(env, m.to, `${title} · PUZZI Visuals`, html, `${t.hi}, ${m.login}!\n\n${text}\n${m.code ? m.code + "\n\n" : ""}${url}\n\n${life} ${t.ignore}`);
  } catch (e) { console.error("deliver", m.type, e); return e.name; }
}
/** админу: кто-то нажал «Я оплатил» */
async function sale(env, m, origin) {
  const what = { m1: "30 дней", m3: "90 дней", ever: "навсегда" }[m.plan], sum = m.ton ? `${m.ton} TON` : `${m.sum} грн на карту`;
  const text = `${m.login} пишет, что оплатил доступ: ${what}, ${sum}.\nКод в комментарии: ${m.code}\n\nПроверь, пришли ли деньги, и подтверди: ${origin}/admin`;
  if (m.chat) { await tg(env, "sendMessage", { chat_id: m.chat, text }); return null; }
  return mail(env, m.to, `Оплата ${m.code}: ${m.login}, ${what}`, `<p style="font:16px/1.6 Arial,sans-serif;white-space:pre-line">${esc(text)}</p>`, text);
}
async function mail(env, to, subject, htmlContent, textContent) {
  const r = await fetch((env.BREVO_URL ?? "https://api.brevo.com") + "/v3/smtp/email", {
    method: "POST", headers: { "api-key": env.BREVO_KEY.trim(), "content-type": "application/json", accept: "application/json" }, signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ sender: { name: "PUZZI Visuals", email: env.MAIL_FROM.trim() }, to: [{ email: to }], subject, htmlContent, textContent }),
  });
  if (r.ok) return null;
  const j = await r.json().catch(() => ({}));
  console.error("brevo", r.status, j.code, j.message);
  // наружу только короткий код причины, без текста Brevo
  return `${r.status} ${/activated/i.test(j.message) ? "not_activated" : /sender/i.test(j.message) ? "sender" : /IP address/i.test(j.message) ? "ip" : /^\w{1,40}$/.test(j.code) ? j.code : "?"}`;
}

// ---------- Telegram ----------
export const tgOn = (env) => !!env.TG_TOKEN;
async function tg(env, method, body) {
  const r = await fetch(`${env.TG_URL ?? "https://api.telegram.org"}/bot${env.TG_TOKEN.trim()}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  const j = await r.json();
  if (!j.ok) throw new Error(`telegram ${method}: ${j.description}`);
  return j.result;
}
const mark = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");

/** имя бота; при первом обращении (или смене токена) сам прописывает адрес для сообщений */
export async function tgName(env, acc, origin) {
  if (!tgOn(env)) return null;
  try {
    const id = await mark("id:" + env.TG_TOKEN.trim() + origin), was = await acc.kv("bot");
    if (was?.id === id) return was.name;
    const { username } = await tg(env, "getMe", {});
    await tg(env, "setWebhook", { url: origin + "/api/tg", secret_token: await mark("hook:" + env.TG_TOKEN.trim()), allowed_updates: ["message"] });
    await acc.kv("bot", { id, name: username });
    return username;
  } catch (e) { console.error("bot", e); return null; }
}

export async function tgUpdate(req, env, acc) {
  if (!tgOn(env) || req.headers.get("x-telegram-bot-api-secret-token") !== (await mark("hook:" + env.TG_TOKEN.trim()))) return new Response(null, { status: 403 });
  try {
    const m = (await req.json()).message;
    if (m?.chat?.type === "private" && typeof m.text === "string") {
      const key = /^\/start ([0-9a-f]{64})$/.exec(m.text)?.[1], login = key ? await acc.tgStart(key, m.chat.id) : null;
      await tg(env, "sendMessage", { chat_id: m.chat.id, text: login ? `Готово, аккаунт ${login} привязан. Если забудешь пароль, пришлю сюда код.` : key ? "Ссылка устарела. Нажми «Привязать Telegram» на сайте ещё раз." : "Я присылаю коды для нового пароля PUZZI. Привязать меня можно в аккаунте на сайте." });
    }
  } catch (e) { console.error("tg", e); }
  return new Response("ok"); // иначе Telegram будет слать то же самое снова
}
