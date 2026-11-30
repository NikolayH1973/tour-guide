/* =========================================================
   sb.js — общий модуль базы данных (Supabase) для конструктора и страницы гида.
   Один код входа и запросов вместо двух копий: исправил здесь — исправилось везде.

   Почему без секретного ключа: страница видна всем, спрятать в ней ничего нельзя.
   Публичный ключ только «стучится в дверь»; что можно — решают правила в самой базе
   (supabase/*.sql): кто что видит и меняет.

   Чистый fetch, без библиотеки supabase-js: нужно несколько простых запросов,
   а библиотека — лишняя внешняя зависимость.
   ========================================================= */
const SB_URL = "https://toxuqhsiyvvvewsephbh.supabase.co";
const SB_KEY = "sb_publishable__XJg8OTFzyluHXhVtgCv_w_R5BLzg0O";   // публичный — можно в коде
const SESSION_KEY = "sbSession";

// --- Вход: Supabase выдаёт пропуск (access_token) на час и «продлеватель» (refresh_token) ---
let SESSION = null;
try { SESSION = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch {}
function keepSession(s) {
  SESSION = s ? { access_token: s.access_token, refresh_token: s.refresh_token,
                  expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600),
                  email: (s.user && s.user.email) || (SESSION && SESSION.email) || "" } : null;
  try { SESSION ? localStorage.setItem(SESSION_KEY, JSON.stringify(SESSION)) : localStorage.removeItem(SESSION_KEY); } catch {}
}
async function authCall(grant, body) {
  const r = await fetch(`${SB_URL}/auth/v1/token?grant_type=${grant}`, {
    method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.msg || j.message || "HTTP " + r.status);
  return j;
}
function signOut() {
  fetch(`${SB_URL}/auth/v1/logout`, { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + (SESSION && SESSION.access_token) } }).catch(() => {});
  keepSession(null);
}
// Пропуск истекает через час — продлеваем заранее, тихо.
// Если продлить не удалось — страница узнаёт об этом через onSessionLost() (её можно объявить у себя).
async function token() {
  if (!SESSION) throw new Error("Войдите в систему.");
  if (SESSION.expires_at - 60 < Date.now() / 1000) {
    try { keepSession(await authCall("refresh_token", { refresh_token: SESSION.refresh_token })); }
    catch (e) {
      if (e instanceof TypeError) { const n = new Error("Нет связи с сервером."); n.network = true; throw n; }   // нет сети — сессию не теряем
      keepSession(null);
      if (typeof onSessionLost === "function") onSessionLost();
      throw new Error("Сессия закончилась — войдите снова.");
    }
  }
  return SESSION.access_token;
}
// id вошедшего пользователя — внутри пропуска (JWT), поле sub
function myId() { try { return JSON.parse(atob(SESSION.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub; } catch { return null; } }
// Запрос к таблице через REST API базы.
// Ошибка сети помечается err.network = true — страница гида тогда копит изменения и отправит позже.
async function db(path, opts = {}) {
  let r;
  try {
    r = await fetch(`${SB_URL}/rest/v1/${path}`, {
      ...opts,
      headers: { apikey: SB_KEY, Authorization: "Bearer " + await token(), "Content-Type": "application/json",
                 Prefer: "return=representation", ...(opts.headers || {}) } });
  } catch (e) {
    if (e.network) throw e;
    const n = new Error("Нет связи с сервером."); n.network = true; throw n;
  }
  const j = r.status === 204 || r.status === 201 && opts.headers && /minimal/.test(opts.headers.Prefer || "") ? null : await r.json().catch(() => null);
  if (!r.ok) {
    const err = new Error(j && j.code === "23505" ? "Такая запись уже есть." : (j && (j.message || j.hint)) || "HTTP " + r.status);
    err.code = j && j.code; err.status = r.status;
    throw err;
  }
  return j;
}
