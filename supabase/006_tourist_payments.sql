-- 006: турист видит, какие его опции оплачены (30.11.2026)
--
-- tourist_get теперь, кроме общей суммы 'paid', отдаёт список платежей своей семьи:
-- только за что (option_id) и сколько засчитано (credited). Без заметок гида, валют и времени —
-- туристу это не нужно.
-- По этому списку приложение туриста считает оплату по опциям ТАК ЖЕ, как страница гида:
-- платёж за опцию идёт в неё, общий — закрывает опции по дате (famAlloc в guide.html = suAlloc в app.js).
-- tourist_submit возвращает результат tourist_get, поэтому его менять не нужно.
-- Права на функцию сохраняются (create or replace не сбрасывает grant).

create or replace function public.tourist_get(p_slug text, p_device text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t uuid; f public.families;
begin
  select id into t from public.tours where slug = p_slug and status = 'published';
  if t is null then return jsonb_build_object('error', 'tour_not_found'); end if;
  select * into f from public.families where tour_id = t and device = p_device;
  if f.id is null then return jsonb_build_object('family', null); end if;
  return jsonb_build_object(
    'family',   jsonb_build_object('id', f.id, 'name', f.name, 'adults', f.adults, 'children', f.children),
    'signups',  coalesce((select jsonb_agg(jsonb_build_object('option_id', option_id, 'status', status, 'adults', adults, 'children', children))
                            from public.signups where family_id = f.id and status <> 'no'), '[]'::jsonb),
    'paid',     coalesce((select sum(credited) from public.payments where family_id = f.id), 0),
    'payments', coalesce((select jsonb_agg(jsonb_build_object('option_id', option_id, 'credited', credited) order by paid_at)
                            from public.payments where family_id = f.id), '[]'::jsonb));
end $$;
