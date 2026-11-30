-- =========================================================
-- 004: ЗАПИСЬ ТУРИСТОВ на опции из приложения (без входа и пароля)
--
-- Турист не входит в систему, поэтому прямого доступа к таблицам у него нет.
-- Писать и читать он может только через две функции ниже — они проверяют,
-- что тур опубликован, опции существуют, и отдают туристу ТОЛЬКО ЕГО семью.
--
-- Как приложение узнаёт «свою» семью: при первом запуске оно придумывает
-- случайный код устройства (device) и хранит его в браузере. Это не номер
-- телефона и не модель — просто случайная строка.
--
-- Режим: запись автоматическая (сразу «записаны»). Подтверждение гидом —
-- позже, если понадобится.
-- =========================================================

alter table public.families add column if not exists source text not null default 'guide' check (source in ('guide', 'tourist'));
alter table public.families add column if not exists device text check (device ~ '^[a-f0-9-]{20,40}$');
alter table public.families add column if not exists seen boolean not null default true;   -- false = «новое» для гида
alter table public.signups  add column if not exists source text not null default 'guide' check (source in ('guide', 'tourist'));
create unique index if not exists families_tour_device on public.families (tour_id, device) where device is not null;

-- Имя для сравнения: без регистра, лишних пробелов и «семья»
create or replace function public.norm_name(p text) returns text
language sql immutable set search_path = '' as $$
  select trim(regexp_replace(regexp_replace(lower(coalesce(p, '')), '(^|\s)семья(\s|$)', ' ', 'g'), '\s+', ' ', 'g'))
$$;

-- Что видит турист: только свою семью, её записи и сколько уже заплачено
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
    'paid',     coalesce((select sum(credited) from public.payments where family_id = f.id), 0));
end $$;

-- Отправить запись. p_signups = [{"option_id":"o1","status":"yes","adults":2,"children":0}, …]
-- Опции, которых нет в списке, — сняты (запись удаляется).
-- Если семьи с этим устройством ещё нет, а в списке гида есть семья с ТАКИМ ЖЕ именем
-- и без устройства — возвращаем {"match": …} и ничего не пишем: приложение спросит «это вы?».
--   p_claim = id этой семьи → «да, это мы» (устройство привязывается к ней);
--   p_new   = true         → «нет, мы другие» (создаётся новая семья).
create or replace function public.tourist_submit(p_slug text, p_device text, p_name text, p_adults int, p_children int,
                                                 p_signups jsonb, p_claim uuid default null, p_new boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t uuid; d jsonb; fam uuid; m public.families; s jsonb; opt_ids text[];
begin
  select id, data into t, d from public.tours where slug = p_slug and status = 'published';
  if t is null then return jsonb_build_object('error', 'tour_not_found'); end if;
  if p_device !~ '^[a-f0-9-]{20,40}$' then return jsonb_build_object('error', 'bad_device'); end if;
  if length(trim(coalesce(p_name, ''))) not between 1 and 80 then return jsonb_build_object('error', 'bad_name'); end if;
  if p_adults not between 0 and 30 or p_children not between 0 and 30 or p_adults + p_children = 0 then return jsonb_build_object('error', 'bad_people'); end if;
  if jsonb_typeof(p_signups) <> 'array' or jsonb_array_length(p_signups) > 50 then return jsonb_build_object('error', 'bad_signups'); end if;
  select coalesce(array_agg(o->>'id'), '{}') into opt_ids from jsonb_array_elements(coalesce(d->'options', '[]')) o;

  select id into fam from public.families where tour_id = t and device = p_device;
  if fam is null and p_claim is not null then
    -- «это мы»: привязать устройство к семье, которую вписал гид (только если она ещё ничья)
    update public.families set device = p_device, seen = false
     where id = p_claim and tour_id = t and device is null returning id into fam;
    if fam is null then return jsonb_build_object('error', 'claim_failed'); end if;
  end if;
  if fam is null and not p_new then
    select * into m from public.families
     where tour_id = t and device is null and public.norm_name(name) = public.norm_name(p_name) limit 1;
    if m.id is not null then
      return jsonb_build_object('match', jsonb_build_object('id', m.id, 'name', m.name, 'adults', m.adults, 'children', m.children));
    end if;
  end if;
  if fam is null then
    insert into public.families (id, tour_id, name, adults, children, source, device, seen)
    values (gen_random_uuid(), t, trim(p_name), p_adults, p_children, 'tourist', p_device, false) returning id into fam;
  else
    -- имя, которое вписал гид, турист не переписывает (гид так узнаёт семью); состав — обновляем
    update public.families set name = case when source = 'tourist' then trim(p_name) else name end,
           adults = p_adults, children = p_children, seen = false where id = fam;
  end if;

  -- записи: всё, чего нет в новом списке, — снято
  delete from public.signups where family_id = fam
     and option_id not in (select x->>'option_id' from jsonb_array_elements(p_signups) x);
  for s in select * from jsonb_array_elements(p_signups) loop
    if not (s->>'option_id' = any(opt_ids)) or s->>'status' not in ('yes', 'maybe') then continue; end if;
    insert into public.signups (id, tour_id, family_id, option_id, status, adults, children, source)
    values (gen_random_uuid(), t, fam, s->>'option_id', s->>'status',
            least(greatest(coalesce((s->>'adults')::int, p_adults), 0), 30), least(greatest(coalesce((s->>'children')::int, p_children), 0), 30), 'tourist')
    on conflict (family_id, option_id) do update
      set status = excluded.status, adults = excluded.adults, children = excluded.children, source = 'tourist';
  end loop;
  return public.tourist_get(p_slug, p_device);
end $$;

revoke all on function public.tourist_get(text, text), public.tourist_submit(text, text, text, int, int, jsonb, uuid, boolean) from public;
grant execute on function public.tourist_get(text, text), public.tourist_submit(text, text, text, int, int, jsonb, uuid, boolean) to anon, authenticated;
