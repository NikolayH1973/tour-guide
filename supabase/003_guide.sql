-- =========================================================
-- 003: СПИСОК ГИДА — семьи, записи на опции, платежи
--
-- Гид не принадлежит агентству: его назначают на конкретный выезд (tour_guides).
-- Доступ к данным выезда — у владельца тура и у назначенных гидов.
-- Долг семьи НЕ хранится: он вычисляется (записи × цены − платежи),
-- поэтому никогда не разойдётся с реальностью.
-- ⚠️ Здесь персональные данные (имена семей). Минимум полей, без телефонов
-- и документов; удалять после поездки (отдельной задачей позже).
-- =========================================================

-- Назначения: какой гид ведёт какой выезд
create table public.tour_guides (
  tour_id    uuid not null references public.tours (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (tour_id, user_id)
);

-- Проверки доступа — функции security definer.
-- Зачем: правило таблицы tours смотрит в tour_guides, а правило tour_guides — в tours.
-- Если писать это прямо в правилах, база уйдёт в бесконечную рекурсию.
-- Функция с security definer читает таблицы в обход правил и разрывает круг.
create or replace function public.is_tour_owner(p_tour uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tours where id = p_tour and owner = (select auth.uid()))
$$;
create or replace function public.is_tour_guide(p_tour uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tour_guides where tour_id = p_tour and user_id = (select auth.uid()))
$$;
create or replace function public.can_access_tour(p_tour uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_tour_owner(p_tour) or public.is_tour_guide(p_tour)
$$;
revoke all on function public.is_tour_owner(uuid), public.is_tour_guide(uuid), public.can_access_tour(uuid) from public;
grant execute on function public.is_tour_owner(uuid), public.is_tour_guide(uuid), public.can_access_tour(uuid) to authenticated;

alter table public.tour_guides enable row level security;
-- Видеть назначения могут владелец тура и сам гид. Менять — только через функции ниже
-- (назначение идёт по e-mail, а таблица пользователей из браузера недоступна).
grant select on public.tour_guides to authenticated;
create policy "Назначения: владелец и гид" on public.tour_guides for select to authenticated
  using (user_id = (select auth.uid()) or public.is_tour_owner(tour_id));

-- Назначенный гид может ЧИТАТЬ тур (программу и опции с ценами), но не менять
create policy "Гид читает тур" on public.tours for select to authenticated
  using (public.is_tour_guide(id));

-- Семьи (группа, которая платит вместе)
create table public.families (
  id         uuid primary key,                     -- создаёт телефон гида: так повторная отправка без сети не задвоит запись
  tour_id    uuid not null references public.tours (id) on delete cascade,
  name       text not null check (length(name) between 1 and 80),
  adults     int  not null default 1 check (adults between 0 and 30),
  children   int  not null default 0 check (children between 0 and 30),
  note       text check (length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tour_id)                             -- нужно для составных ссылок ниже
);

-- Записи на опции: одна строка — одна семья на одну опцию
create table public.signups (
  id         uuid primary key,
  tour_id    uuid not null,
  family_id  uuid not null,
  option_id  text not null,                        -- id опции из trip.json (o1, o2…)
  status     text not null check (status in ('yes', 'maybe', 'no')),   -- едет / думает / отказался
  adults     int  not null default 0 check (adults between 0 and 30),
  children   int  not null default 0 check (children between 0 and 30),
  updated_at timestamptz not null default now(),
  unique (family_id, option_id),
  -- составная ссылка: запись нельзя привязать к семье ДРУГОГО выезда
  foreign key (family_id, tour_id) references public.families (id, tour_id) on delete cascade
);

-- Платежи: сколько получено, в какой валюте и сколько засчитано в валюте опций
create table public.payments (
  id         uuid primary key,
  tour_id    uuid not null,
  family_id  uuid not null,
  amount     numeric(10, 2) not null check (amount <> 0),   -- минус = вернули деньги
  currency   text not null check (length(currency) between 1 and 5),
  credited   numeric(10, 2) not null,                        -- засчитано в валюте цен опций
  note       text check (length(note) <= 200),
  paid_at    timestamptz not null default now(),
  foreign key (family_id, tour_id) references public.families (id, tour_id) on delete cascade
);

create index on public.families (tour_id);
create index on public.signups (tour_id);
create index on public.payments (tour_id);

create trigger families_set_updated_at before update on public.families
  for each row execute function public.set_updated_at();
create trigger signups_set_updated_at before update on public.signups
  for each row execute function public.set_updated_at();

-- Правила: работать с данными выезда может владелец тура или назначенный гид
alter table public.families enable row level security;
alter table public.signups  enable row level security;
alter table public.payments enable row level security;
grant select, insert, update, delete on public.families, public.signups, public.payments to authenticated;

create policy "Семьи: доступ" on public.families for all to authenticated
  using (public.can_access_tour(tour_id)) with check (public.can_access_tour(tour_id));
create policy "Записи: доступ" on public.signups for all to authenticated
  using (public.can_access_tour(tour_id)) with check (public.can_access_tour(tour_id));
create policy "Платежи: доступ" on public.payments for all to authenticated
  using (public.can_access_tour(tour_id)) with check (public.can_access_tour(tour_id));

-- ---------- Назначить / снять гида по e-mail (только владелец тура) ----------
-- Пользователя ищем в auth.users — из браузера эта таблица недоступна, поэтому security definer.
-- Секретный ключ не нужен. Гид должен уже иметь аккаунт (пока заводим вручную: Authentication → Add user).
create or replace function public.assign_guide(p_tour uuid, p_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  if not public.is_tour_owner(p_tour) then raise exception 'Только владелец тура может назначать гида'; end if;
  select id into u from auth.users where lower(email) = lower(trim(p_email));
  if u is null then return 'not_found'; end if;
  insert into public.tour_guides (tour_id, user_id) values (p_tour, u) on conflict do nothing;
  return 'ok';
end $$;
create or replace function public.unassign_guide(p_tour uuid, p_email text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_tour_owner(p_tour) then raise exception 'Только владелец тура может снимать гида'; end if;
  delete from public.tour_guides g using auth.users u
   where g.tour_id = p_tour and g.user_id = u.id and lower(u.email) = lower(trim(p_email));
  return 'ok';
end $$;
create or replace function public.tour_guide_emails(p_tour uuid) returns setof text
language sql stable security definer set search_path = '' as $$
  select u.email::text from public.tour_guides g join auth.users u on u.id = g.user_id
   where g.tour_id = p_tour and public.is_tour_owner(p_tour)
$$;
revoke all on function public.assign_guide(uuid, text), public.unassign_guide(uuid, text), public.tour_guide_emails(uuid) from public;
grant execute on function public.assign_guide(uuid, text), public.unassign_guide(uuid, text), public.tour_guide_emails(uuid) to authenticated;
