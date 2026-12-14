/* ПРЕВЬЮ ССЫЛКИ ПО ТУРУ (14.12).
   WhatsApp, Telegram и другие мессенджеры не запускают приложение — они читают с сервера только HTML
   и берут оттуда заголовок и картинку (теги og:…). Страница одна на все туры, поэтому раньше у любой
   ссылки было «Карманный гид» и лондонская иконка.
   Здесь: если страницу запрашивает робот мессенджера и в ссылке есть ?t=<slug>, берём тур из базы
   (та же публичная функция get_tour, что и у приложения: только опубликованные туры) и вставляем
   в HTML его название и даты. Туристы получают страницу как раньше — без задержки и без запроса в базу. */
const SB_URL = "https://toxuqhsiyvvvewsephbh.supabase.co";
const SB_KEY = "sb_publishable__XJg8OTFzyluHXhVtgCv_w_R5BLzg0O";   // публичный ключ, не секрет
const BOTS = /whatsapp|telegrambot|facebookexternalhit|facebot|twitterbot|slackbot|discordbot|linkedinbot|viber|skypeuripreview|applebot|googlebot|bingbot|vkshare|redditbot|pinterest|embedly|iframely|preview/i;
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function getTour(slug) {
  try {
    const r = await fetch(SB_URL + "/rest/v1/rpc/get_tour", {
      method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_slug: slug }), signal: AbortSignal.timeout(3000) });
    if (!r.ok) return null;
    const txt = await r.text();
    return txt ? JSON.parse(txt) : null;
  } catch { return null; }   // база не ответила — отдаём общее превью, ссылка всё равно работает
}

export default async (req, context) => {
  const res = await context.next();
  const ua = req.headers.get("user-agent") || "";
  if (!BOTS.test(ua) || !(res.headers.get("content-type") || "").includes("text/html")) return res;
  const url = new URL(req.url);
  const slug = (url.searchParams.get("t") || "").replace(/[^a-z0-9-]/g, "");
  const tour = slug ? await getTour(slug) : null;
  const title = tour && tour.title ? tour.title : "Карманный гид";
  const desc = tour ? [tour.eyebrow, "программа, отели, помощь в поездке"].filter(Boolean).join(" · ")
                    : "Программа тура, отели, помощь и полезное — для группы в поездке";
  // Маленькая картинка (180 px): WhatsApp показывает её значком сбоку. Картинку от 300 px он растягивает
  // на всё сообщение — Николаю так не понравилось (14.12)
  const img = url.origin + "/apple-touch-icon.png";
  const meta = `
<meta property="og:type" content="website">
<meta property="og:site_name" content="Карманный гид">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url.href)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="180">
<meta property="og:image:height" content="180">
<meta name="twitter:card" content="summary">
<meta name="description" content="${esc(desc)}">`;
  const html = (await res.text())
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<head>/i, "<head>" + meta);
  const headers = new Headers(res.headers);
  headers.delete("content-length");
  headers.set("cache-control", "public, max-age=300");   // роботы мессенджеров — 5 минут, чтобы правки тура доходили быстро
  return new Response(html, { status: res.status, headers });
};

export const config = { path: ["/", "/index.html"] };
