/* МЕСТА ДНЯ АВТОМАТИЧЕСКИ — общий код для приложения туриста (app.js) и конструктора (builder.html).
   Один разбор в одном файле: конструктор показывает агентству ровно то, что увидел бы турист.

   Откуда берём места (решение 14.12):
   1) НАЗВАНИЕ ДНЯ — агентство само пишет там места коротко: «ДЕНЬ 3. Сегеста, Эриче» → два места.
      День вылета: «Тель-Авив, Чефалу» → только куда прилетели. День возвращения: «Катания, Тель-Авив» → откуда улетаем.
   2) Из текста дня — только перечисления после двоеточия: «Обзорная экскурсия: собор, дворец, рынок».
      Обрывки рассказа («Сегодня нас ждёт…») не берём: это давало мусор вроде «Но Палермо».
   3) Опции — короткое название до тире. Совпало с названием дня → показываем как опцию. */
const PlacesAuto = (() => {
  // Служебные пункты — не места
  const NOT_PLACE = /(вылет|прил[её]т|перел[её]т|трансфер|размещени|заселени|завтрак|ужин в отел|свободн|отдых в отел|возвращени|ночь в |ночлег|встреча с гид|^сбор|переезд|выезд|регистраци|^обед|^ужин|^желающ|^по желанию|^кто захочет)/i;
  // Общие слова перед двоеточием: после них идёт список мест
  const GENERIC = /^(обзорная экскурсия|пешеходная экскурсия|экскурсия|прогулка|поездка|посещение|осмотр|знакомство)(?=[\s:]|$)/i;
  // Так начинается рассказ, а не название места
  const NOT_NAME = /^(сегодня|знакомство|нас ждёт|нас ждет|вас ждёт|вас ждет|мы |вы |день |утро|вечер|после|в этот день|этот день)/i;
  const upFirst = s => s.charAt(0).toUpperCase() + s.slice(1);
  const okName = s => s.length > 2 && s.length <= 50 && !NOT_NAME.test(s) && !NOT_PLACE.test(s);
  const shortTitle = s => String(s || "").split(/\s[—–-]\s/)[0].trim();   // «Секреты древности Сегеста — …» → до тире

  const noWhen = s => String(s || "").replace(/^(утром|днём|днем|вечером|после обеда|затем|далее)[,:]?\s+/i, "").trim();   // «Вечером шоу…» → «Шоу…»
  function listNames(t) {
    const s = noWhen(String(t || "").split(/\.\s|\.$/)[0]);
    const head = s.split(":")[0].trim(), tail = s.split(":").slice(1).join(":").trim();
    if (!tail || !GENERIC.test(head)) return [];
    return tail.split(/,|\sи\s/).map(x => x.trim()).filter(okName).slice(0, 4).map(upFirst);
  }
  // i — номер дня с нуля, n — сколько дней в туре
  function titlePlaces(title, i, n) {
    let parts = String(title || "").replace(/^\s*(день|дни)\s*[\d–-]+\s*[.:\-–—]?\s*/i, "")
      .split(/,|\s[–—-]\s|\s\/\s/).map(x => x.trim().replace(/\.$/, "")).filter(Boolean);
    if (i === 0) parts = parts.length > 1 ? parts.slice(-1) : [];
    else if (i === n - 1) parts = parts.length > 1 ? parts.slice(0, 1) : [];
    return parts.filter(x => x.length >= 2 && x.length <= 40 && !NOT_PLACE.test(x) && !NOT_NAME.test(x));
  }
  /* Город, где группа живёт в этот день («Париж»), — не место: карта всего города ничего не даёт.
     Город + другие слова («Музеи Парижа», «Париж трёх мушкетёров») — тема дня, а не место (14.12).
     Сравниваем по началу слова (первые 5 букв), чтобы ловить падежи: Париж / Парижа / Парижем. */
  function isCityOrTheme(name, cities) {
    const low = name.toLowerCase();
    return cities.some(c => {
      const cl = String(c || "").toLowerCase().trim(); if (cl.length < 3) return false;
      if (low === cl) return true;
      const root = cl.slice(0, Math.min(5, cl.length)).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp("(^|[\\s«\"(])" + root, "i").test(low);
    });
  }
  /* day = { title, items: [{ t }] }; cities — город тура и город отеля этого дня.
     Ответ: [{ name }] — только места, без повторов. Опции сюда НЕ попадают (14.12): экскурсия — это занятие,
     а не точка на карте; у опций свои экраны («Программа», «Опции»). */
  function suggest(day, i, n, cities) {
    cities = (cities || []).filter(Boolean);
    const list = [];
    const add = name => { name = upFirst(name); if (!isCityOrTheme(name, cities) && !list.some(p => p.name.toLowerCase() === name.toLowerCase())) list.push({ name }); };
    titlePlaces(day.title, i, n).forEach(add);
    (day.items || []).forEach(it => { if (it.optKey == null) listNames(it.t).forEach(add); });
    return list;
  }
  /* Город, куда прилетели в день 1 («ДЕНЬ 1. Тель-Авив, Париж» → «Париж») — обычно это город, где живёт группа.
     Запасной вариант, если в конструкторе не вписан город отеля (14.12: в туре «Париж» города у отеля не было). */
  function baseCity(days) {
    const t = days && days[0] && days[0].title;
    const parts = String(t || "").replace(/^\s*(день|дни)\s*[\d–-]+\s*[.:\-–—]?\s*/i, "").split(/,|\s[–—-]\s|\s\/\s/).map(x => x.trim()).filter(Boolean);
    return parts.length > 1 ? parts[parts.length - 1] : "";
  }
  return { suggest, upFirst, shortTitle, isCityOrTheme, baseCity };
})();
