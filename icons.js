/* Иконки вместо эмодзи (30.11.2026).
   Зачем: эмодзи на iPhone и Android выглядят по-разному, не сочетаются со шрифтом и выдают «сделано ИИ».
   Как: тексты и переводы НЕ переписываем — этот файл сам находит эмодзи в тексте страницы и подменяет их
   линейными SVG-иконками одного стиля (цвет — как у текста). Работает и для того, что дорисуется позже
   (MutationObserver следит за страницей). Атрибуты (aria-label, title), поля ввода и ссылки WhatsApp
   не трогаем — там эмодзи безопасны.
   Флаги стран (🇻🇳 🇮🇱) оставляем: это информация, а не украшение.
   Рисунок многих иконок — по мотивам набора Lucide (лицензия ISC, © Lucide Contributors). */
(function () {
  const P = {   // имя → содержимое <svg viewBox="0 0 24 24">
    plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    check: '<circle cx="12" cy="12" r="10"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    exchange: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
    toilet: '<path d="M7 12h13a1 1 0 0 1 1 1 5 5 0 0 1-5 5h-.6a1 1 0 0 0-.7 1.7l.6.6a1 1 0 0 1-.7 1.7H9a1 1 0 0 1-.7-1.7l.6-.6A1 1 0 0 0 8.2 18 5 5 0 0 1 4 13V4a2 2 0 0 1 2-2h1a1 1 0 0 1 1 1z"/>',
    church: '<path d="M10 9h4M12 7v5"/><path d="M14 22v-4a2 2 0 0 0-4 0v4"/><path d="M18 22V5.6a1 1 0 0 0-.4-.8l-5-3a1 1 0 0 0-1.2 0l-5 3a1 1 0 0 0-.4.8V22"/><path d="M18 12h2a2 2 0 0 1 2 2v8H2v-8a2 2 0 0 1 2-2h2"/>',
    castle: '<path d="M22 20v-9H2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2Z"/><path d="M18 11V4H6v7"/><path d="M15 22v-4a3 3 0 0 0-6 0v4"/><path d="M22 11V9M2 11V9M6 4V2M18 4V2M10 4V2M14 4V2"/>',
    mountain: '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
    beach: '<path d="M22 12a10 10 0 0 0-20 0Z"/><path d="M12 12v8a2 2 0 0 0 4 0"/><path d="M12 2v1"/>',
    anchor: '<path d="M12 22V8"/><path d="M5 12H2a10 10 0 0 0 20 0h-3"/><circle cx="12" cy="5" r="3"/>',
    waves: '<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
    wine: '<path d="M8 22h8M7 10h10M12 15v7"/><path d="M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5Z"/>',
    tree: '<path d="M12 22v-7"/><path d="M12 15a6 6 0 0 0 4.5-10A6 6 0 0 0 7.5 5 6 6 0 0 0 12 15Z"/><path d="M9 22h6"/>',
    hospital: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/>',
    money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
    volume: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    slow: '<path d="M3.3 19a10 10 0 1 1 17.4 0"/><path d="m12 14-3-4"/>',
    speech: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    question: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
    chart: '<path d="M3 3v18h18M18 17V9M13 17V5M8 17v-3"/>',
    dot: '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    flask: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3M7 15h10"/>',
    walk: '<circle cx="13" cy="4" r="2"/><path d="m7 22 3-6 3 2v4M10 16l1-6 4 3h3M11 10l-4 2v3"/>',
    refresh: '<path d="M21 12a9 9 0 0 1-15 6.7L3 16M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M3 21v-5h5"/>',
    clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
    food: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    train: '<rect x="4" y="3" width="16" height="13" rx="3"/><path d="M4 11h16M12 3v8M8 19l-2 3M16 19l2 3M8 15h.01M16 15h.01"/>',
    sparkle: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 18h.01"/>',
    call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    ticket: '<path d="M3 9a3 3 0 0 0 0 6v2a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2ZM13 5v2M13 17v2M13 11v2"/>',
    bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
    home: '<path d="M3 10 12 3l9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10"/>',
    luggage: '<rect x="6" y="6" width="12" height="15" rx="2"/><path d="M9 6V3h6v3M10 10v7M14 10v7"/>',
    car: '<path d="M5 17h14v-5l-2-5H7l-2 5zM5 12h14"/><circle cx="8" cy="17" r="1.6"/><circle cx="16" cy="17" r="1.6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    cloudsun: '<path d="M12 2v2M4.9 4.9l1.4 1.4M20 12h2M19.1 4.9l-1.4 1.4M15.9 13A4 4 0 0 0 8.2 10.8M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"/>',
    cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9Z"/>',
    fog: '<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2M16 17H7M17 21H9"/>',
    rain: '<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2M16 14v6M8 14v6M12 16v6"/>',
    snow: '<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2M8 15h.01M8 19h.01M12 17h.01M12 21h.01M16 15h.01M16 19h.01"/>',
    storm: '<path d="M6 16.3A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 .8 8.9M13 11l-3 5h4l-3 5"/>',
    thermo: '<path d="M14 4v10.5a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    bus: '<rect x="4" y="3" width="16" height="15" rx="2"/><path d="M4 11h16M8 21v-3M16 21v-3M8 15h.01M16 15h.01"/>',
    // значки категорий мест и фраз (приходят из данных тура)
    dice: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/>',
    museum: '<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2l9 5H3z"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    tree: '<path d="M12 2 5 12h4l-4 6h14l-4-6h4zM12 18v4"/>',
    city: '<path d="M3 21h18M5 21V9l5-3v15M14 21V4l5 3v14M8 12h.01M8 16h.01M17 10h.01M17 14h.01"/>',
    beer: '<path d="M17 11h1a3 3 0 0 1 0 6h-1M5 8h12v11a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM6 8a3 3 0 0 1 2-5 3 3 0 0 1 4 0 3 3 0 0 1 4 1 3 3 0 0 1 1 4"/>',
    kids: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
    seat: '<path d="M5 11V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4M3 11a2 2 0 0 1 4 0v3h10v-3a2 2 0 1 1 4 0v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM5 18v3M19 18v3"/>',
    hotel: '<path d="M3 21V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v16M3 21h18M9 21v-4h6v4M8 7h.01M12 7h.01M16 7h.01M8 11h.01M12 11h.01M16 11h.01"/>',
    pill: '<path d="m10.5 20.5 10-10a4.9 4.9 0 1 0-7-7l-10 10a4.9 4.9 0 1 0 7 7ZM8.5 8.5l7 7"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0"/>',
    wheel: '<circle cx="12" cy="10" r="7"/><path d="M12 3v14M5 10h14M7 5l10 10M17 5 7 15M8 22l4-5 4 5"/>',
    bridge: '<path d="M2 18h20M4 18v-6M20 18v-6M2 12c4 0 6-4 10-4s6 4 10 4M8 18v-4M16 18v-4M12 18v-6"/>',
    crown: '<path d="m2 7 5 5 5-8 5 8 5-5-2 12H4zM4 21h16"/>',
    film: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M7 4v5M12 4v5M17 4v5"/>',
    cup: '<path d="M17 8h1a4 4 0 1 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4ZM6 2v2M10 2v2M14 2v2"/>'
  };
  // эмодзи → [иконка, цвет-класс]. Цвет-класс нужен там, где цвет несёт смысл (статус рейса, «за доплату»).
  const MAP = {
    "✈": ["plane"], "🛬": ["plane"], "📍": ["pin"], "✅": ["check", "ok"], "🕓": ["clock"], "🕒": ["clock"], "🕰": ["clock"],
    "📝": ["edit"], "✍": ["edit"], "💵": ["money"], "💱": ["exchange"], "⛪": ["church"], "🏰": ["castle"], "⛰": ["mountain"], "🏖": ["beach"], "⚓": ["anchor"], "🌊": ["waves"], "🍷": ["wine"], "🌳": ["tree"], "🚻": ["toilet"], "💰": ["money"], "📷": ["camera"], "🔊": ["volume"], "🐢": ["slow"],
    "🗣": ["speech"], "🤔": ["question"], "📊": ["chart"], "🟣": ["dot", "opt"], "🔴": ["dot", "bad"], "🟢": ["dot", "ok"],
    "🟠": ["dot", "late"], "⚪": ["dot", "none"], "🌙": ["moon"], "📌": ["bookmark"], "💬": ["chat"], "🧪": ["flask"],
    "🚶": ["walk"], "🔄": ["refresh"], "📋": ["clipboard"], "🍴": ["food"], "🗺": ["map"], "📅": ["calendar"], "🚇": ["train"], "🏥": ["hospital"],
    "🎉": ["sparkle"], "📲": ["phone"], "📱": ["phone"], "🤖": ["phone"], "🚨": ["alert", "bad"], "⚠": ["alert", "warn"],
    "📘": ["book"], "🎟": ["ticket"], "🧠": ["bulb"], "🏠": ["home"], "🧳": ["luggage"], "🚗": ["car"], "☎": ["call"],
    "☀": ["sun", "sun"], "⛅": ["cloudsun"], "☁": ["cloud"], "🌫": ["fog"], "🌦": ["rain"], "🌧": ["rain"], "🌨": ["snow"],
    "⛈": ["storm"], "🌡": ["thermo"], "🔔": ["bell"], "🖨": ["printer"], "👪": ["users"], "🚌": ["bus"],
    "🎲": ["dice"], "🏛": ["museum"], "🖼": ["image"], "🎄": ["tree"], "🌆": ["city"], "🏙": ["city"], "🍽": ["food"], "🍺": ["beer"],
    "🧸": ["kids"], "💺": ["seat"], "🏨": ["hotel"], "🚕": ["car"], "💊": ["pill"], "🛍": ["bag"], "🎡": ["wheel"], "🌉": ["bridge"],
    "👑": ["crown"], "🎬": ["film"], "🍵": ["cup"]
  };
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // эмодзи из списка (с необязательным U+FE0F) или цифра-«кнопка» 1️⃣ (цифра + FE0F + 20E3)
  const RE = new RegExp("([0-9])\\uFE0F?\\u20E3|(" + Object.keys(MAP).map(esc).join("|") + ")\\uFE0F?", "gu");
  const svg = (name, cls) => `<svg class="ic${cls ? " ic-" + cls : ""}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[name]}</svg>`;
  const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "OPTION", "TITLE", "svg", "INPUT", "SELECT"]);

  function fixText(node) {
    const t = node.nodeValue; RE.lastIndex = 0;
    if (!t || !RE.test(t)) return;
    const p = node.parentNode; if (!p || SKIP.has(p.nodeName) || p.closest && p.closest("svg,[data-noicons]")) return;
    RE.lastIndex = 0;
    const html = t.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]))
      .replace(RE, (m, num, emo) => num ? `<span class="ic-num" aria-hidden="true">${num}</span>` : svg(MAP[emo][0], MAP[emo][1]));
    const tpl = document.createElement("template"); tpl.innerHTML = html;
    p.replaceChild(tpl.content, node);
  }
  function scan(root) {
    if (root.nodeType === 3) return fixText(root);
    if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
    while (w.nextNode()) list.push(w.currentNode);
    list.forEach(fixText);
  }
  window.iconize = scan;
  const start = () => {
    scan(document.body);
    new MutationObserver(ms => ms.forEach(m => {
      if (m.type === "characterData") fixText(m.target); else m.addedNodes.forEach(scan);
    })).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
