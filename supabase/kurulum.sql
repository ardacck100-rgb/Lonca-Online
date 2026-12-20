-- LONCA ONLINE — İLK KURULUM
-- Boş bir Supabase projesinde SQL Editor'e yapıştırıp bir kez çalıştırın.
-- OTOMATİK ÜRETİLDİ: `npm run db:templates`. Sonraki güncellemeler için docs/YAYINLAMA.md'deki
-- "Veritabanını güncelle" iş akışını kullanın; bu dosyayı ikinci kez çalıştırmayın.

-- ===== migrations/20261220000001_schema.sql =====
-- =============================================================================
-- Lonca Online — veri modeli
-- Oyun şablonları oyuna özgü her şeyi taşır; lonca verisi tutan her tabloda guild_id vardır
-- ve çapraz lonca ilişkileri bileşik yabancı anahtarlarla veritabanında engellenir.
-- =============================================================================

create type public.class_archetype as enum ('tank', 'healer', 'melee_dps', 'ranged_dps', 'support');
create type public.guild_role as enum ('leader', 'officer', 'member');
create type public.guild_visibility as enum ('private', 'public');
create type public.event_type as enum ('raid', 'pvp', 'boss', 'dungeon', 'meeting', 'other');
create type public.event_status as enum ('scheduled', 'cancelled');
create type public.attendance_status as enum ('going', 'maybe', 'declined');

-- Uygulama kullanıcısı (auth.users ile bire bir). Kayıtta tetikleyiciyle oluşur.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 32),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Oyun şablonları (kaynağı: src/features/games/templates/*.ts → supabase/templates.sql)
-- -----------------------------------------------------------------------------
create table public.game_templates (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  min_level integer not null default 1,
  max_level integer not null,
  party_size integer not null default 8,
  currency_name text,
  member_fields jsonb not null default '[]',
  event_presets jsonb not null default '[]',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint game_templates_level_range check (min_level >= 1 and max_level >= min_level),
  constraint game_templates_party_size check (party_size between 2 and 50)
);

create table public.game_classes (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.game_templates (id) on delete cascade,
  key text not null,
  name text not null,
  archetype public.class_archetype not null,
  color text not null default 'slate',
  sort_order integer not null default 0,
  constraint game_classes_template_key_uq unique (template_id, key)
);

-- -----------------------------------------------------------------------------
-- Loncalar (kiracı) ve üyeler
-- -----------------------------------------------------------------------------
create table public.guilds (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null check (char_length(name) between 3 and 40),
  description text check (char_length(description) <= 500),
  game_template_id uuid not null references public.game_templates (id) on delete restrict,
  server_name text check (char_length(server_name) <= 40),
  timezone text not null default 'Europe/Istanbul',
  visibility public.guild_visibility not null default 'private',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- user_id boşsa "hesapsız üye": lider/yardımcı tarafından elle eklenmiştir, adı display_name'dedir.
-- Davetle sahiplenildiğinde user_id dolar ve display_name temizlenir.
create table public.guild_members (
  id uuid primary key default gen_random_uuid(),
  guild_id uuid not null references public.guilds (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  display_name text check (char_length(display_name) between 2 and 32),
  role public.guild_role not null default 'member',
  joined_at timestamptz not null default now(),
  constraint guild_members_guild_user_uq unique (guild_id, user_id),
  constraint guild_members_guild_id_uq unique (guild_id, id),
  constraint guild_members_identity check (user_id is not null or display_name is not null),
  constraint guild_members_placeholder_role check (user_id is not null or role = 'member')
);
create unique index guild_members_one_leader_uq on public.guild_members (guild_id) where role = 'leader';
create index guild_members_user_idx on public.guild_members (user_id);

create table public.characters (
  id uuid primary key default gen_random_uuid(),
  guild_id uuid not null,
  member_id uuid not null,
  name text not null check (char_length(name) between 2 and 24),
  class_id uuid not null references public.game_classes (id) on delete restrict,
  level integer not null check (level >= 1),
  is_main boolean not null default true,
  attributes jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint characters_member_fk foreign key (guild_id, member_id)
    references public.guild_members (guild_id, id) on delete cascade,
  constraint characters_member_id_uq unique (member_id, id)
);
create unique index characters_guild_name_uq on public.characters (guild_id, lower(name));
create unique index characters_one_main_uq on public.characters (member_id) where is_main;

create table public.guild_invites (
  id uuid primary key default gen_random_uuid(),
  guild_id uuid not null references public.guilds (id) on delete cascade,
  code text not null unique,
  role public.guild_role not null default 'member',
  -- Doluysa davet, bu hesapsız üyeyi sahiplenmek içindir (tek kullanımlık).
  member_id uuid,
  max_uses integer,
  use_count integer not null default 0,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint guild_invites_member_fk foreign key (guild_id, member_id)
    references public.guild_members (guild_id, id) on delete cascade,
  constraint guild_invites_role_not_leader check (role <> 'leader'),
  constraint guild_invites_max_uses check (max_uses is null or max_uses >= 1)
);
create index guild_invites_guild_idx on public.guild_invites (guild_id);

-- -----------------------------------------------------------------------------
-- Etkinlik takvimi (zamanlar UTC)
-- -----------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  guild_id uuid not null references public.guilds (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  description text check (char_length(description) <= 1000),
  type public.event_type not null default 'other',
  preset_key text,
  status public.event_status not null default 'scheduled',
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text check (char_length(location) <= 80),
  min_level integer,
  capacity integer,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_guild_id_uq unique (guild_id, id),
  constraint events_time_order check (ends_at is null or ends_at > starts_at),
  constraint events_capacity check (capacity is null or capacity >= 1)
);
create index events_guild_starts_idx on public.events (guild_id, starts_at);

create table public.event_attendances (
  guild_id uuid not null,
  event_id uuid not null,
  member_id uuid not null,
  status public.attendance_status not null,
  character_id uuid,
  note text check (char_length(note) <= 120),
  responded_at timestamptz not null default now(),
  primary key (event_id, member_id),
  constraint event_attendances_event_fk foreign key (guild_id, event_id)
    references public.events (guild_id, id) on delete cascade,
  constraint event_attendances_member_fk foreign key (guild_id, member_id)
    references public.guild_members (guild_id, id) on delete cascade,
  constraint event_attendances_character_fk foreign key (member_id, character_id)
    references public.characters (member_id, id) on delete set null (character_id)
);
create index event_attendances_member_idx on public.event_attendances (member_id);

-- updated_at
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger game_templates_touch before update on public.game_templates for each row execute function public.touch_updated_at();
create trigger guilds_touch before update on public.guilds for each row execute function public.touch_updated_at();
create trigger characters_touch before update on public.characters for each row execute function public.touch_updated_at();
create trigger events_touch before update on public.events for each row execute function public.touch_updated_at();

-- ===== migrations/20261220000002_security.sql =====
-- =============================================================================
-- Güvenlik modeli
-- * İstemci (uygulama) tablolara SADECE okuma yapar; satır görünürlüğü RLS ile loncaya sınırlıdır.
-- * Her yazma işlemi public şemasındaki bir fonksiyondan (RPC) geçer: yetki ve iş kuralları
--   tek yerde, veritabanında. Uygulama hiçbir kurala güvenilmek zorunda değildir.
-- * private şeması API'de görünmez; yardımcı fonksiyonlar orada yaşar.
-- =============================================================================

create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Çağıranın loncadaki rolü (üye değilse null).
create function private.member_role(p_guild uuid) returns public.guild_role
language sql stable security definer set search_path = '' as $$
  select m.role from public.guild_members m
  where m.guild_id = p_guild and m.user_id = (select auth.uid())
$$;

create function private.is_member(p_guild uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.guild_members m
    where m.guild_id = p_guild and m.user_id = (select auth.uid())
  )
$$;

-- Çağıranla aynı loncada olan kullanıcıların profilleri görünür.
create function private.shares_guild(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.guild_members a
    join public.guild_members b on b.guild_id = a.guild_id
    where a.user_id = (select auth.uid()) and b.user_id = p_user
  )
$$;

revoke all on all functions in schema private from public;
grant execute on function private.member_role(uuid), private.is_member(uuid), private.shares_guild(uuid) to authenticated;

-- Kullanıcıya gösterilecek hatalar: mesaj Türkçe, hint = formdaki alan adı.
create function private.fail(p_message text, p_field text default null) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = 'P0001', message = p_message, hint = coalesce(p_field, '');
end $$;

create function private.require_user() returns uuid
language plpgsql stable set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then perform private.fail('Önce giriş yapmalısın.'); end if;
  return uid;
end $$;

create function private.require_role(p_guild uuid, p_roles public.guild_role[] default null)
returns public.guild_role
language plpgsql stable security definer set search_path = '' as $$
declare r public.guild_role;
begin
  perform private.require_user();
  r := private.member_role(p_guild);
  if r is null then perform private.fail('Bu loncaya erişimin yok.'); end if;
  if p_roles is not null and not (r = any (p_roles)) then
    perform private.fail('Bu işlem için yetkin yok.');
  end if;
  return r;
end $$;

-- -----------------------------------------------------------------------------
-- Profil: kayıtta otomatik oluşturulur (e-posta ya da Discord adından)
-- -----------------------------------------------------------------------------
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  name text := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(new.raw_user_meta_data -> 'custom_claims' ->> 'global_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, ''), '@', 1)
  );
begin
  name := left(name, 32);
  if char_length(name) < 2 then name := 'Oyuncu'; end if;
  insert into public.profiles (id, display_name) values (new.id, name);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- RLS: okuma politikaları. Yazma politikası yok → doğrudan yazma reddedilir.
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.game_templates enable row level security;
alter table public.game_classes enable row level security;
alter table public.guilds enable row level security;
alter table public.guild_members enable row level security;
alter table public.characters enable row level security;
alter table public.guild_invites enable row level security;
alter table public.events enable row level security;
alter table public.event_attendances enable row level security;

create policy "şablonlar herkese açık" on public.game_templates for select to anon, authenticated using (true);
create policy "sınıflar herkese açık" on public.game_classes for select to anon, authenticated using (true);

create policy "kendi profilin ve lonca arkadaşların" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_guild(id));

create policy "üyesi olduğun loncalar" on public.guilds for select to authenticated
  using (private.is_member(id));
create policy "lonca üyeleri" on public.guild_members for select to authenticated
  using (private.is_member(guild_id));
create policy "lonca karakterleri" on public.characters for select to authenticated
  using (private.is_member(guild_id));
create policy "davetleri yönetim görür" on public.guild_invites for select to authenticated
  using (private.member_role(guild_id) in ('leader', 'officer'));
create policy "lonca etkinlikleri" on public.events for select to authenticated
  using (private.is_member(guild_id));
create policy "etkinlik katılımları" on public.event_attendances for select to authenticated
  using (private.is_member(guild_id));

-- Yetkiler açıkça verilir (Supabase'in varsayılan yetkilerine güvenilmez): giriş yapan kullanıcı
-- tabloları yalnızca okur, satırları RLS süzer; yazmalar 3. migration'daki RPC'lerden geçer.
revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant select on public.game_templates, public.game_classes to anon;
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
revoke select on public.profiles, public.guilds, public.guild_members, public.characters,
  public.guild_invites, public.events, public.event_attendances from anon;

-- -----------------------------------------------------------------------------
-- Okuma görünümleri (security_invoker: alttaki tabloların RLS'i geçerli)
-- -----------------------------------------------------------------------------
create view public.member_overview with (security_invoker = true) as
select
  m.id,
  m.guild_id,
  m.user_id,
  m.role,
  m.joined_at,
  coalesce(p.display_name, m.display_name) as name,
  (m.user_id is null) as is_placeholder,
  (m.user_id = (select auth.uid())) as is_me,
  mc.id as main_character_id,
  mc.name as main_character_name,
  mc.level as main_character_level,
  mc.class_id as main_character_class_id,
  (select count(*) from public.characters c where c.member_id = m.id)::int as character_count
from public.guild_members m
left join public.profiles p on p.id = m.user_id
left join public.characters mc on mc.member_id = m.id and mc.is_main;

create view public.event_overview with (security_invoker = true) as
select
  e.*,
  (select count(*) from public.event_attendances a where a.event_id = e.id and a.status = 'going')::int as going_count,
  (select count(*) from public.event_attendances a where a.event_id = e.id and a.status = 'maybe')::int as maybe_count,
  (select count(*) from public.event_attendances a where a.event_id = e.id and a.status = 'declined')::int as declined_count,
  (
    select a.status from public.event_attendances a
    join public.guild_members m on m.id = a.member_id
    where a.event_id = e.id and m.user_id = (select auth.uid())
  ) as my_status
from public.events e;

create view public.my_guilds with (security_invoker = true) as
select
  g.id,
  g.name,
  g.server_name,
  g.timezone,
  t.name as game_name,
  t.key as game_key,
  m.role as my_role,
  (select count(*) from public.guild_members x where x.guild_id = g.id)::int as member_count
from public.guilds g
join public.guild_members m on m.guild_id = g.id and m.user_id = (select auth.uid())
join public.game_templates t on t.id = g.game_template_id;

revoke all on public.member_overview, public.event_overview, public.my_guilds from anon;
grant select on public.member_overview, public.event_overview, public.my_guilds to authenticated;

-- ===== migrations/20261220000003_api.sql =====
-- =============================================================================
-- Uygulama API'si: her yazma işlemi bir fonksiyon. Hepsi security definer ve
-- search_path = '' (her ad şema ile yazılır). Kurallar uygulamadaki saf fonksiyonların
-- (src/features/*/rules.ts, permissions.ts) aynısıdır; asıl kontrol burasıdır.
-- Hata: errcode P0001, message = kullanıcıya gösterilecek metin, hint = form alanı.
-- =============================================================================

-- Yardımcılar ------------------------------------------------------------------

create function private.rank(r public.guild_role) returns int
language sql immutable set search_path = '' as $$
  select case r when 'leader' then 3 when 'officer' then 2 else 1 end
$$;

create function private.slugify(p text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(trim(both '-' from left(trim(both '-' from regexp_replace(
    lower(translate(p, 'çğıöşüâîûÇĞIİÖŞÜÂÎÛ', 'cgiosuaiucgiiosuaiu')),
    '[^a-z0-9]+', '-', 'g')), 40)), ''), 'lonca')
$$;

create function private.random_code(len int) returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'abcdefghijkmnpqrstuvwxyz23456789';
  bytes bytea := extensions.gen_random_bytes(len);
  out text := '';
begin
  for i in 0 .. len - 1 loop
    out := out || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return out;
end $$;

create function private.clean_text(p text, p_max int, p_label text, p_field text) returns text
language plpgsql immutable set search_path = '' as $$
declare v text := nullif(trim(p), '');
begin
  if v is not null and char_length(v) > p_max then
    perform private.fail(format('%s en fazla %s karakter olabilir.', p_label, p_max), p_field);
  end if;
  return v;
end $$;

create function private.check_timezone(p_tz text) returns void
language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    perform private.fail('Geçersiz saat dilimi.', 'timezone');
  end if;
end $$;

-- Şablonun member_fields tanımına göre ek karakter alanlarını doğrular ve temizler.
-- Tanımda olmayan anahtarlar atılır; böylece istemci rastgele veri yazamaz.
create function private.clean_attributes(p_fields jsonb, p_attrs jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  f jsonb;
  k text;
  label text;
  v jsonb;
  s text;
  n numeric;
  out jsonb := '{}';
begin
  p_attrs := coalesce(p_attrs, '{}');
  for f in select * from jsonb_array_elements(p_fields) loop
    k := f ->> 'key';
    label := f ->> 'label';
    v := p_attrs -> k;
    s := case when v is null or jsonb_typeof(v) = 'null' then null else trim(v #>> '{}') end;
    if s is null or s = '' then
      if coalesce((f ->> 'required')::boolean, false) then
        perform private.fail(label || ' zorunlu.', 'attr.' || k);
      end if;
      continue;
    end if;
    case f ->> 'type'
      when 'select' then
        if not exists (select 1 from jsonb_array_elements(f -> 'options') o where o ->> 'value' = s) then
          perform private.fail(label || ' için geçerli bir seçim yapın.', 'attr.' || k);
        end if;
        out := out || jsonb_build_object(k, s);
      when 'text' then
        if char_length(s) > coalesce((f ->> 'maxLength')::int, 64) then
          perform private.fail(format('%s en fazla %s karakter olabilir.', label, coalesce((f ->> 'maxLength')::int, 64)), 'attr.' || k);
        end if;
        out := out || jsonb_build_object(k, s);
      when 'number' then
        if s !~ '^-?\d+$' then perform private.fail(label || ' tam sayı olmalı.', 'attr.' || k); end if;
        n := s::numeric;
        if f ? 'min' and n < (f ->> 'min')::numeric then
          perform private.fail(format('%s en az %s olmalı.', label, f ->> 'min'), 'attr.' || k);
        end if;
        if f ? 'max' and n > (f ->> 'max')::numeric then
          perform private.fail(format('%s en fazla %s olmalı.', label, f ->> 'max'), 'attr.' || k);
        end if;
        out := out || jsonb_build_object(k, n::int);
      else
        null;
    end case;
  end loop;
  return out;
end $$;

-- Şablon yükleme (supabase/templates.sql çağırır; istemciye açık değil).
create function private.upsert_template(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  tid uuid;
  c jsonb;
  i int := 0;
  keys text[];
begin
  insert into public.game_templates as t
    (key, name, min_level, max_level, party_size, currency_name, member_fields, event_presets, sort_order)
  values (
    p ->> 'key', p ->> 'name', (p ->> 'minLevel')::int, (p ->> 'maxLevel')::int, (p ->> 'partySize')::int,
    p ->> 'currencyName', coalesce(p -> 'memberFields', '[]'), coalesce(p -> 'eventPresets', '[]'),
    coalesce((p ->> 'sortOrder')::int, 0)
  )
  on conflict (key) do update set
    name = excluded.name, min_level = excluded.min_level, max_level = excluded.max_level,
    party_size = excluded.party_size, currency_name = excluded.currency_name,
    member_fields = excluded.member_fields, event_presets = excluded.event_presets,
    sort_order = excluded.sort_order
  returning t.id into tid;

  for c in select * from jsonb_array_elements(p -> 'classes') loop
    insert into public.game_classes (template_id, key, name, archetype, color, sort_order)
    values (tid, c ->> 'key', c ->> 'name', (c ->> 'archetype')::public.class_archetype,
            coalesce(c ->> 'color', 'slate'), i)
    on conflict (template_id, key) do update set
      name = excluded.name, archetype = excluded.archetype, color = excluded.color, sort_order = excluded.sort_order;
    i := i + 1;
  end loop;

  -- Şablondan çıkarılan ve hiç kullanılmayan sınıfları temizle.
  select array_agg(x ->> 'key') into keys from jsonb_array_elements(p -> 'classes') x;
  delete from public.game_classes gc
  where gc.template_id = tid and not (gc.key = any (keys))
    and not exists (select 1 from public.characters ch where ch.class_id = gc.id);
end $$;

-- Profil ------------------------------------------------------------------------

create function public.update_profile(p_display_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v text := trim(p_display_name);
begin
  if char_length(coalesce(v, '')) < 2 or char_length(v) > 32 then
    perform private.fail('Kullanıcı adı 2-32 karakter olmalı.', 'displayName');
  end if;
  update public.profiles set display_name = v where id = uid;
end $$;

-- Loncalar ----------------------------------------------------------------------

create function public.create_guild(
  p_name text,
  p_game_key text,
  p_server_name text default null,
  p_timezone text default 'Europe/Istanbul',
  p_description text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_name text := trim(coalesce(p_name, ''));
  tid uuid;
  gid uuid;
  base text;
  v_slug text;
begin
  if char_length(v_name) < 3 or char_length(v_name) > 40 then
    perform private.fail('Lonca adı 3-40 karakter olmalı.', 'name');
  end if;
  select id into tid from public.game_templates where key = p_game_key;
  if tid is null then perform private.fail('Bir oyun seçin.', 'gameKey'); end if;
  perform private.check_timezone(p_timezone);
  if (select count(*) from public.guild_members where user_id = uid) >= 20 then
    perform private.fail('En fazla 20 loncada bulunabilirsin.');
  end if;

  base := private.slugify(v_name);
  v_slug := base;
  while exists (select 1 from public.guilds where slug = v_slug) loop
    v_slug := left(base, 34) || '-' || private.random_code(5);
  end loop;

  insert into public.guilds (slug, name, description, game_template_id, server_name, timezone, created_by)
  values (v_slug, v_name, private.clean_text(p_description, 500, 'Açıklama', 'description'), tid,
          private.clean_text(p_server_name, 40, 'Sunucu adı', 'serverName'), p_timezone, uid)
  returning id into gid;

  insert into public.guild_members (guild_id, user_id, role) values (gid, uid, 'leader');
  return gid;
end $$;

create function public.update_guild(
  p_guild_id uuid,
  p_name text,
  p_server_name text default null,
  p_timezone text default 'Europe/Istanbul',
  p_description text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare v_name text := trim(coalesce(p_name, ''));
begin
  perform private.require_role(p_guild_id, array['leader']::public.guild_role[]);
  if char_length(v_name) < 3 or char_length(v_name) > 40 then
    perform private.fail('Lonca adı 3-40 karakter olmalı.', 'name');
  end if;
  perform private.check_timezone(p_timezone);
  update public.guilds set
    name = v_name,
    server_name = private.clean_text(p_server_name, 40, 'Sunucu adı', 'serverName'),
    timezone = p_timezone,
    description = private.clean_text(p_description, 500, 'Açıklama', 'description')
  where id = p_guild_id;
end $$;

create function public.delete_guild(p_guild_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_guild_id, array['leader']::public.guild_role[]);
  delete from public.guilds where id = p_guild_id;
end $$;

-- Üyeler ------------------------------------------------------------------------

-- Hesabı olmayan oyuncuyu listeye ekler (sonradan kişiye özel davetle sahiplenilebilir).
create function public.add_placeholder_member(p_guild_id uuid, p_display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v text := trim(coalesce(p_display_name, ''));
  mid uuid;
begin
  perform private.require_role(p_guild_id, array['leader', 'officer']::public.guild_role[]);
  if char_length(v) < 2 or char_length(v) > 32 then
    perform private.fail('İsim 2-32 karakter olmalı.', 'displayName');
  end if;
  if (select count(*) from public.guild_members where guild_id = p_guild_id) >= 500 then
    perform private.fail('Lonca üye sınırına ulaştı.');
  end if;
  insert into public.guild_members (guild_id, display_name, role) values (p_guild_id, v, 'member')
  returning id into mid;
  return mid;
end $$;

create function public.change_member_role(p_member_id uuid, p_role public.guild_role) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.guild_members;
begin
  select * into t from public.guild_members where id = p_member_id;
  if t.id is null then perform private.fail('Üye bulunamadı.'); end if;
  perform private.require_role(t.guild_id, array['leader']::public.guild_role[]);
  if t.user_id = auth.uid() or t.role = 'leader' or p_role = 'leader' then
    perform private.fail('Bu rol değişikliği yapılamaz. Liderlik için "Liderliği devret"i kullan.');
  end if;
  if t.user_id is null and p_role <> 'member' then
    perform private.fail('Hesabı olmayan üyeye yetki verilemez.');
  end if;
  update public.guild_members set role = p_role where id = p_member_id;
end $$;

create function public.transfer_leadership(p_member_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.guild_members;
begin
  select * into t from public.guild_members where id = p_member_id;
  if t.id is null then perform private.fail('Üye bulunamadı.'); end if;
  perform private.require_role(t.guild_id, array['leader']::public.guild_role[]);
  if t.user_id is null then perform private.fail('Liderlik hesabı olan bir üyeye devredilebilir.'); end if;
  if t.user_id = auth.uid() then perform private.fail('Zaten lidersin.'); end if;
  update public.guild_members set role = 'officer' where guild_id = t.guild_id and role = 'leader';
  update public.guild_members set role = 'leader' where id = p_member_id;
end $$;

-- Üyeyi çıkarır; kendi kaydını verirsen loncadan ayrılırsın (lider önce devretmeli).
create function public.remove_member(p_member_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t public.guild_members;
  actor public.guild_role;
begin
  select * into t from public.guild_members where id = p_member_id;
  if t.id is null then perform private.fail('Üye bulunamadı.'); end if;
  actor := private.require_role(t.guild_id);
  if t.user_id = auth.uid() then
    if actor = 'leader' then perform private.fail('Ayrılmadan önce liderliği devretmelisin.'); end if;
  elsif actor = 'member' or private.rank(actor) <= private.rank(t.role) then
    perform private.fail('Bu üyeyi çıkarma yetkin yok.');
  end if;
  delete from public.guild_members where id = p_member_id;
end $$;

-- Karakterler -------------------------------------------------------------------

-- Karakter düzenleme yetkisi: kendi karakterin, ya da kendinden düşük rütbedeki üyeninki
-- (hesapsız üyeler "üye" sayılır).
create function private.require_character_editor(p_member public.guild_members) returns void
language plpgsql stable security definer set search_path = '' as $$
declare actor public.guild_role := private.require_role(p_member.guild_id);
begin
  if p_member.user_id is distinct from auth.uid() and private.rank(actor) <= private.rank(p_member.role) then
    perform private.fail('Bu üyenin karakterlerini düzenleme yetkin yok.');
  end if;
end $$;

create function public.save_character(
  p_member_id uuid,
  p_character_id uuid,
  p_name text,
  p_class_id uuid,
  p_level int,
  p_attributes jsonb default '{}'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  m public.guild_members;
  tpl public.game_templates;
  v_name text := trim(coalesce(p_name, ''));
  attrs jsonb;
  cid uuid;
begin
  select * into m from public.guild_members where id = p_member_id;
  if m.id is null then perform private.fail('Üye bulunamadı.'); end if;
  perform private.require_character_editor(m);

  select t.* into tpl from public.game_templates t join public.guilds g on g.game_template_id = t.id
  where g.id = m.guild_id;

  if char_length(v_name) < 2 then perform private.fail('Oyun içi isim en az 2 karakter olmalı.', 'name'); end if;
  if char_length(v_name) > 24 then perform private.fail('Oyun içi isim en fazla 24 karakter olabilir.', 'name'); end if;
  if not exists (select 1 from public.game_classes where id = p_class_id and template_id = tpl.id) then
    perform private.fail('Bir sınıf seçin.', 'classId');
  end if;
  if p_level is null or p_level < tpl.min_level or p_level > tpl.max_level then
    perform private.fail(format('Level %s-%s arası olmalı.', tpl.min_level, tpl.max_level), 'level');
  end if;
  attrs := private.clean_attributes(tpl.member_fields, p_attributes);

  begin
    if p_character_id is null then
      if (select count(*) from public.characters where member_id = m.id) >= 10 then
        perform private.fail('Bir üye en fazla 10 karakter ekleyebilir.');
      end if;
      insert into public.characters (guild_id, member_id, name, class_id, level, is_main, attributes)
      values (m.guild_id, m.id, v_name, p_class_id, p_level,
              not exists (select 1 from public.characters where member_id = m.id), attrs)
      returning id into cid;
    else
      update public.characters set name = v_name, class_id = p_class_id, level = p_level, attributes = attrs
      where id = p_character_id and member_id = m.id
      returning id into cid;
      if cid is null then perform private.fail('Karakter bulunamadı.'); end if;
    end if;
  exception when unique_violation then
    perform private.fail('Bu loncada bu isimde bir karakter zaten var.', 'name');
  end;
  return cid;
end $$;

create function public.set_main_character(p_character_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.characters;
  m public.guild_members;
begin
  select * into c from public.characters where id = p_character_id;
  if c.id is null then perform private.fail('Karakter bulunamadı.'); end if;
  select * into m from public.guild_members where id = c.member_id;
  perform private.require_character_editor(m);
  update public.characters set is_main = false where member_id = c.member_id and is_main and id <> c.id;
  update public.characters set is_main = true where id = c.id;
end $$;

create function public.delete_character(p_character_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.characters;
  m public.guild_members;
begin
  select * into c from public.characters where id = p_character_id;
  if c.id is null then perform private.fail('Karakter bulunamadı.'); end if;
  select * into m from public.guild_members where id = c.member_id;
  perform private.require_character_editor(m);
  delete from public.characters where id = c.id;
  if c.is_main then
    update public.characters set is_main = true
    where id = (select id from public.characters where member_id = c.member_id order by created_at limit 1);
  end if;
end $$;

-- Davetler ----------------------------------------------------------------------

create function private.invite_problem(i public.guild_invites) returns text
language sql stable set search_path = '' as $$
  select case
    when i.revoked_at is not null then 'revoked'
    when i.expires_at is not null and i.expires_at <= now() then 'expired'
    when i.max_uses is not null and i.use_count >= i.max_uses then 'exhausted'
  end
$$;

-- p_member_id: hesapsız üyeyi sahiplendirmek için kişiye özel, tek kullanımlık davet.
create function public.create_invite(
  p_guild_id uuid,
  p_role public.guild_role default 'member',
  p_max_uses int default null,
  p_expires_in_hours int default 168,
  p_member_id uuid default null
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  actor public.guild_role := private.require_role(p_guild_id, array['leader', 'officer']::public.guild_role[]);
  v_code text;
  v_role public.guild_role := coalesce(p_role, 'member');
  v_max int := p_max_uses;
begin
  if v_role = 'leader' or (actor = 'officer' and v_role <> 'member') then
    perform private.fail('Bu rolle davet oluşturamazsın.', 'role');
  end if;
  if v_max is not null and (v_max < 1 or v_max > 500) then
    perform private.fail('Kullanım sınırı 1-500 arası olmalı.', 'maxUses');
  end if;
  if p_expires_in_hours is not null and (p_expires_in_hours < 1 or p_expires_in_hours > 24 * 90) then
    perform private.fail('Süre en fazla 90 gün olabilir.', 'expiresInHours');
  end if;
  if p_member_id is not null then
    if not exists (select 1 from public.guild_members
                   where id = p_member_id and guild_id = p_guild_id and user_id is null) then
      perform private.fail('Bu üye zaten bir hesaba bağlı.');
    end if;
    v_role := 'member';
    v_max := 1;
  end if;

  loop
    v_code := private.random_code(8);
    exit when not exists (select 1 from public.guild_invites where code = v_code);
  end loop;

  insert into public.guild_invites (guild_id, code, role, member_id, max_uses, expires_at, created_by)
  values (p_guild_id, v_code, v_role, p_member_id, v_max,
          case when p_expires_in_hours is null then null else now() + make_interval(hours => p_expires_in_hours) end,
          auth.uid());
  return v_code;
end $$;

create function public.revoke_invite(p_invite_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  select guild_id into gid from public.guild_invites where id = p_invite_id;
  if gid is null then perform private.fail('Davet bulunamadı.'); end if;
  perform private.require_role(gid, array['leader', 'officer']::public.guild_role[]);
  update public.guild_invites set revoked_at = now() where id = p_invite_id and revoked_at is null;
end $$;

-- Davet önizlemesi: koda sahip olan, üye olmadan loncanın adını görebilir.
create function public.get_invite(p_code text)
returns table (
  guild_id uuid,
  guild_name text,
  game_name text,
  server_name text,
  member_count int,
  role public.guild_role,
  placeholder_name text,
  problem text,
  already_member boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_user();
begin
  return query
  select g.id, g.name, t.name, g.server_name,
    (select count(*) from public.guild_members x where x.guild_id = g.id)::int,
    i.role,
    (select pm.display_name from public.guild_members pm where pm.id = i.member_id),
    private.invite_problem(i),
    exists (select 1 from public.guild_members y where y.guild_id = g.id and y.user_id = uid)
  from public.guild_invites i
  join public.guilds g on g.id = i.guild_id
  join public.game_templates t on t.id = g.game_template_id
  where i.code = lower(trim(p_code));
end $$;

create function public.accept_invite(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  i public.guild_invites;
  problem text;
begin
  select * into i from public.guild_invites where code = lower(trim(p_code)) for update;
  if i.id is null then perform private.fail('Davet kodu bulunamadı.', 'code'); end if;
  if exists (select 1 from public.guild_members where guild_id = i.guild_id and user_id = uid) then
    return i.guild_id;
  end if;
  problem := private.invite_problem(i);
  if problem = 'revoked' then perform private.fail('Bu davet iptal edilmiş.', 'code'); end if;
  if problem = 'expired' then perform private.fail('Bu davetin süresi dolmuş.', 'code'); end if;
  if problem = 'exhausted' then perform private.fail('Bu davetin kullanım hakkı dolmuş.', 'code'); end if;
  if (select count(*) from public.guild_members where user_id = uid) >= 20 then
    perform private.fail('En fazla 20 loncada bulunabilirsin.');
  end if;

  if i.member_id is not null then
    update public.guild_members set user_id = uid, display_name = null
    where id = i.member_id and user_id is null;
    if not found then perform private.fail('Bu davet artık geçerli değil.', 'code'); end if;
  else
    insert into public.guild_members (guild_id, user_id, role) values (i.guild_id, uid, i.role);
  end if;
  update public.guild_invites set use_count = use_count + 1 where id = i.id;
  return i.guild_id;
end $$;

-- Etkinlikler -------------------------------------------------------------------

create function public.save_event(
  p_guild_id uuid,
  p_event_id uuid,
  p_title text,
  p_type public.event_type,
  p_starts_at timestamptz,
  p_duration_minutes int default null,
  p_preset_key text default null,
  p_location text default null,
  p_description text default null,
  p_min_level int default null,
  p_capacity int default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  tpl public.game_templates;
  v_title text := trim(coalesce(p_title, ''));
  v_preset text := nullif(trim(coalesce(p_preset_key, '')), '');
  eid uuid;
begin
  perform private.require_role(p_guild_id, array['leader', 'officer']::public.guild_role[]);
  select t.* into tpl from public.game_templates t join public.guilds g on g.game_template_id = t.id
  where g.id = p_guild_id;

  if char_length(v_title) < 3 then perform private.fail('Başlık en az 3 karakter olmalı.', 'title'); end if;
  if char_length(v_title) > 80 then perform private.fail('Başlık en fazla 80 karakter olabilir.', 'title'); end if;
  if p_type is null then perform private.fail('Etkinlik türü seçin.', 'type'); end if;
  if p_starts_at is null then perform private.fail('Başlangıç zamanı seçin.', 'startsAt'); end if;
  if p_duration_minutes is not null and (p_duration_minutes < 15 or p_duration_minutes > 1440) then
    perform private.fail('Süre 15 dakika ile 24 saat arası olmalı.', 'durationMinutes');
  end if;
  if v_preset is not null and not exists (
    select 1 from jsonb_array_elements(tpl.event_presets) p where p ->> 'key' = v_preset
  ) then
    perform private.fail('Geçersiz etkinlik seçimi.', 'presetKey');
  end if;
  if p_min_level is not null and (p_min_level < 1 or p_min_level > tpl.max_level) then
    perform private.fail(format('Minimum level 1-%s arası olmalı.', tpl.max_level), 'minLevel');
  end if;
  if p_capacity is not null and (p_capacity < 1 or p_capacity > 500) then
    perform private.fail('Kontenjan 1-500 arası olmalı.', 'capacity');
  end if;

  if p_event_id is null then
    insert into public.events (guild_id, title, type, preset_key, starts_at, ends_at, location, description,
                               min_level, capacity, created_by)
    values (p_guild_id, v_title, p_type, v_preset, p_starts_at,
            p_starts_at + make_interval(mins => p_duration_minutes),
            private.clean_text(p_location, 80, 'Yer', 'location'),
            private.clean_text(p_description, 1000, 'Açıklama', 'description'),
            p_min_level, p_capacity, auth.uid())
    returning id into eid;
  else
    update public.events set
      title = v_title, type = p_type, preset_key = v_preset, starts_at = p_starts_at,
      ends_at = p_starts_at + make_interval(mins => p_duration_minutes),
      location = private.clean_text(p_location, 80, 'Yer', 'location'),
      description = private.clean_text(p_description, 1000, 'Açıklama', 'description'),
      min_level = p_min_level, capacity = p_capacity
    where id = p_event_id and guild_id = p_guild_id
    returning id into eid;
    if eid is null then perform private.fail('Etkinlik bulunamadı.'); end if;
  end if;
  return eid;
end $$;

create function public.set_event_status(p_event_id uuid, p_status public.event_status) returns void
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  select guild_id into gid from public.events where id = p_event_id;
  if gid is null then perform private.fail('Etkinlik bulunamadı.'); end if;
  perform private.require_role(gid, array['leader', 'officer']::public.guild_role[]);
  update public.events set status = p_status where id = p_event_id;
end $$;

create function public.delete_event(p_event_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  select guild_id into gid from public.events where id = p_event_id;
  if gid is null then perform private.fail('Etkinlik bulunamadı.'); end if;
  perform private.require_role(gid, array['leader', 'officer']::public.guild_role[]);
  delete from public.events where id = p_event_id;
end $$;

-- Katılım. p_member_id boşsa kendin; lider/yardımcı hesapsız üyeler adına da işaretleyebilir.
-- "Katılıyorum" için kontenjan ve minimum level kuralı uygulanır (Belki/Yokum serbest).
create function public.set_attendance(
  p_event_id uuid,
  p_status public.attendance_status,
  p_character_id uuid default null,
  p_note text default null,
  p_member_id uuid default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  e public.events;
  actor public.guild_role;
  m public.guild_members;
  current_status public.attendance_status;
  going int;
  char_id uuid;
  char_level int;
begin
  select * into e from public.events where id = p_event_id for update;
  if e.id is null then perform private.fail('Etkinlik bulunamadı.'); end if;
  actor := private.require_role(e.guild_id);
  if e.status = 'cancelled' then perform private.fail('Bu etkinlik iptal edildi.'); end if;

  if p_member_id is null then
    select * into m from public.guild_members where guild_id = e.guild_id and user_id = uid;
  else
    select * into m from public.guild_members where guild_id = e.guild_id and id = p_member_id;
    if m.id is null then perform private.fail('Üye bulunamadı.'); end if;
    if m.user_id is distinct from uid then
      if actor = 'member' or m.user_id is not null then
        perform private.fail('Sadece hesabı olmayan üyeler adına katılım işaretlenebilir.');
      end if;
    end if;
  end if;

  if p_character_id is not null then
    select id, level into char_id, char_level from public.characters
    where id = p_character_id and member_id = m.id;
    if char_id is null then perform private.fail('Bu karakter sana ait değil.', 'characterId'); end if;
  else
    select id, level into char_id, char_level from public.characters where member_id = m.id and is_main;
  end if;

  select status into current_status from public.event_attendances where event_id = e.id and member_id = m.id;
  if p_status = 'going' and current_status is distinct from 'going' then
    select count(*) into going from public.event_attendances where event_id = e.id and status = 'going';
    if e.capacity is not null and going >= e.capacity then
      perform private.fail('Kontenjan dolu. "Belki" olarak işaretleyebilirsin.');
    end if;
  end if;
  if p_status = 'going' and e.min_level is not null then
    if char_level is null then
      perform private.fail('Önce karakterini eklemelisin (bu etkinlikte level şartı var).');
    elsif char_level < e.min_level then
      perform private.fail(format('Bu etkinlik için en az %s level gerekli.', e.min_level));
    end if;
  end if;

  insert into public.event_attendances (guild_id, event_id, member_id, status, character_id, note, responded_at)
  values (e.guild_id, e.id, m.id, p_status, char_id, private.clean_text(p_note, 120, 'Not', 'note'), now())
  on conflict (event_id, member_id) do update set
    status = excluded.status, character_id = excluded.character_id, note = excluded.note,
    responded_at = excluded.responded_at;
end $$;

-- Yetkiler ------------------------------------------------------------------------
-- Supabase varsayılan olarak yeni fonksiyonları anon'a da açar; API yalnız girişli kullanıcıya.
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.touch_updated_at() from authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.member_role(uuid), private.is_member(uuid), private.shares_guild(uuid) to authenticated;

-- ===== migrations/20261221000001_v2.sql =====
-- =============================================================================
-- Lonca Online v0.2: tekrarlayan etkinlikler, hesap silme
-- =============================================================================

-- Tekrarlayan etkinlikler ------------------------------------------------------------
-- Haftalık tekrar, ayrı etkinlik satırları olarak üretilir (her tekrarın kendi katılımı olur).
-- Aynı seriden gelenler series_id ile bağlıdır; "bu ve sonrakileri sil" bunu kullanır.
alter table public.events add column series_id uuid;
create index events_series_idx on public.events (series_id, starts_at) where series_id is not null;

-- e.* görünümde oluşturulurken açıldığı için yeni sütun görünüme ancak yeniden kurarak girer.
drop view public.event_overview;
create view public.event_overview with (security_invoker = true) as
select
  e.*,
  (select count(*) from public.event_attendances a where a.event_id = e.id and a.status = 'going')::int as going_count,
  (select count(*) from public.event_attendances a where a.event_id = e.id and a.status = 'maybe')::int as maybe_count,
  (select count(*) from public.event_attendances a where a.event_id = e.id and a.status = 'declined')::int as declined_count,
  (
    select a.status from public.event_attendances a
    join public.guild_members m on m.id = a.member_id
    where a.event_id = e.id and m.user_id = (select auth.uid())
  ) as my_status
from public.events e;
revoke all on public.event_overview from anon;
grant select on public.event_overview to authenticated;

drop function public.save_event(uuid, uuid, text, public.event_type, timestamptz, int, text, text, text, int, int);

-- p_repeat_weeks: yalnız yeni etkinlikte; ilk etkinliğe ek olarak kaç hafta daha (0-11).
-- Tekrarlar loncanın saat diliminde aynı gün ve saate düşer (yaz saati değişse de 21:00 hep 21:00).
create function public.save_event(
  p_guild_id uuid,
  p_event_id uuid,
  p_title text,
  p_type public.event_type,
  p_starts_at timestamptz,
  p_duration_minutes int default null,
  p_preset_key text default null,
  p_location text default null,
  p_description text default null,
  p_min_level int default null,
  p_capacity int default null,
  p_repeat_weeks int default 0
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  tpl public.game_templates;
  tz text;
  v_title text := trim(coalesce(p_title, ''));
  v_preset text := nullif(trim(coalesce(p_preset_key, '')), '');
  v_location text;
  v_description text;
  v_repeat int := coalesce(p_repeat_weeks, 0);
  v_series uuid;
  v_start timestamptz;
  eid uuid;
  first_id uuid;
begin
  perform private.require_role(p_guild_id, array['leader', 'officer']::public.guild_role[]);
  select t.* into tpl from public.game_templates t join public.guilds g on g.game_template_id = t.id
  where g.id = p_guild_id;
  select g.timezone into tz from public.guilds g where g.id = p_guild_id;

  if char_length(v_title) < 3 then perform private.fail('Başlık en az 3 karakter olmalı.', 'title'); end if;
  if char_length(v_title) > 80 then perform private.fail('Başlık en fazla 80 karakter olabilir.', 'title'); end if;
  if p_type is null then perform private.fail('Etkinlik türü seçin.', 'type'); end if;
  if p_starts_at is null then perform private.fail('Başlangıç zamanı seçin.', 'startsAt'); end if;
  if p_duration_minutes is not null and (p_duration_minutes < 15 or p_duration_minutes > 1440) then
    perform private.fail('Süre 15 dakika ile 24 saat arası olmalı.', 'durationMinutes');
  end if;
  if v_preset is not null and not exists (
    select 1 from jsonb_array_elements(tpl.event_presets) p where p ->> 'key' = v_preset
  ) then
    perform private.fail('Geçersiz etkinlik seçimi.', 'presetKey');
  end if;
  if p_min_level is not null and (p_min_level < 1 or p_min_level > tpl.max_level) then
    perform private.fail(format('Minimum level 1-%s arası olmalı.', tpl.max_level), 'minLevel');
  end if;
  if p_capacity is not null and (p_capacity < 1 or p_capacity > 500) then
    perform private.fail('Kontenjan 1-500 arası olmalı.', 'capacity');
  end if;
  if v_repeat < 0 or v_repeat > 11 then
    perform private.fail('Tekrar en fazla 12 hafta olabilir.', 'repeatWeeks');
  end if;
  v_location := private.clean_text(p_location, 80, 'Yer', 'location');
  v_description := private.clean_text(p_description, 1000, 'Açıklama', 'description');

  if p_event_id is not null then
    update public.events set
      title = v_title, type = p_type, preset_key = v_preset, starts_at = p_starts_at,
      ends_at = p_starts_at + make_interval(mins => p_duration_minutes),
      location = v_location, description = v_description,
      min_level = p_min_level, capacity = p_capacity
    where id = p_event_id and guild_id = p_guild_id
    returning id into eid;
    if eid is null then perform private.fail('Etkinlik bulunamadı.'); end if;
    return eid;
  end if;

  if v_repeat > 0 then v_series := gen_random_uuid(); end if;
  for i in 0..v_repeat loop
    v_start := ((p_starts_at at time zone tz) + make_interval(weeks => i)) at time zone tz;
    insert into public.events (guild_id, title, type, preset_key, starts_at, ends_at, location, description,
                               min_level, capacity, created_by, series_id)
    values (p_guild_id, v_title, p_type, v_preset, v_start,
            v_start + make_interval(mins => p_duration_minutes),
            v_location, v_description, p_min_level, p_capacity, auth.uid(), v_series)
    returning id into eid;
    if i = 0 then first_id := eid; end if;
  end loop;
  return first_id;
end $$;

drop function public.delete_event(uuid);

-- p_scope: 'one' (yalnız bu) ya da 'following' (aynı seride bu ve sonraki tekrarlar).
create function public.delete_event(p_event_id uuid, p_scope text default 'one') returns int
language plpgsql security definer set search_path = '' as $$
declare
  e public.events;
  n int;
begin
  select * into e from public.events where id = p_event_id;
  if e.id is null then perform private.fail('Etkinlik bulunamadı.'); end if;
  perform private.require_role(e.guild_id, array['leader', 'officer']::public.guild_role[]);
  if p_scope = 'following' and e.series_id is not null then
    delete from public.events
    where guild_id = e.guild_id and series_id = e.series_id and starts_at >= e.starts_at;
  else
    delete from public.events where id = e.id;
  end if;
  get diagnostics n = row_count;
  return n;
end $$;

-- Hesap silme ------------------------------------------------------------------------
-- Kullanıcı başka üyeleri olan bir loncanın lideriyse önce liderliği devretmelidir.
-- Tek başına liderlik ettiği (ya da sadece hesapsız üyeleri olan) loncalar silinir.
-- Diğer loncalarda üyeliği hesapsız üyeye dönüşür: karakterleri ve geçmiş katılımları
-- lonca kaydında kalır, lider isterse siler. Sonra giriş hesabı (auth.users) silinir.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_name text;
  g record;
begin
  select display_name into v_name from public.profiles where id = uid;

  for g in
    select gu.id, gu.name from public.guilds gu
    join public.guild_members m on m.guild_id = gu.id and m.user_id = uid and m.role = 'leader'
  loop
    if exists (
      select 1 from public.guild_members o where o.guild_id = g.id and o.user_id is not null and o.user_id <> uid
    ) then
      perform private.fail(format('Önce "%s" loncasının liderliğini başka bir üyeye devret.', g.name));
    end if;
    delete from public.guilds where id = g.id;
  end loop;

  update public.guild_members
  set display_name = coalesce(display_name, v_name, 'Eski üye'), user_id = null, role = 'member'
  where user_id = uid;

  delete from auth.users where id = uid;
end $$;

revoke execute on function public.save_event(uuid, uuid, text, public.event_type, timestamptz, int, text, text, text, int, int, int) from public, anon;
revoke execute on function public.delete_event(uuid, text) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.save_event(uuid, uuid, text, public.event_type, timestamptz, int, text, text, text, int, int, int) to authenticated;
grant execute on function public.delete_event(uuid, text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;

-- ===== migration geçmişi =====
-- Supabase CLI (`supabase db push`) bu migration'ları uygulanmış saysın diye.
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name) values ('20261220000001', 'schema') on conflict do nothing;
insert into supabase_migrations.schema_migrations (version, name) values ('20261220000002', 'security') on conflict do nothing;
insert into supabase_migrations.schema_migrations (version, name) values ('20261220000003', 'api') on conflict do nothing;
insert into supabase_migrations.schema_migrations (version, name) values ('20261221000001', 'v2') on conflict do nothing;

-- ===== templates.sql =====
-- OTOMATİK ÜRETİLDİ: `npm run db:templates`. Elle düzenlemeyin; kaynak src/features/games/templates/.
select private.upsert_template($tpl${"key":"knight-online","name":"Knight Online","minLevel":1,"maxLevel":83,"partySize":8,"currencyName":"Noah","classes":[{"key":"warrior","name":"Warrior","archetype":"tank","color":"red"},{"key":"rogue-archer","name":"Rogue (Okçu)","archetype":"ranged_dps","color":"green"},{"key":"rogue-assassin","name":"Rogue (Suikastçı)","archetype":"melee_dps","color":"emerald"},{"key":"mage","name":"Mage","archetype":"ranged_dps","color":"violet"},{"key":"priest","name":"Priest","archetype":"healer","color":"amber"},{"key":"kurian","name":"Kurian / Porutu","archetype":"support","color":"sky"}],"memberFields":[{"key":"nation","label":"Irk","type":"select","options":[{"value":"el-morad","label":"El Morad"},{"value":"karus","label":"Karus"}]}],"eventPresets":[{"key":"csw","name":"Castle Siege War (CSW)","type":"pvp","durationMinutes":60,"note":"Haftalık kale kuşatması"},{"key":"bdw","name":"Border Defence War","type":"pvp","durationMinutes":30},{"key":"juraid","name":"Juraid Mountain","type":"pvp","durationMinutes":60},{"key":"chaos","name":"Chaos Dungeon","type":"pvp","durationMinutes":20},{"key":"lunar-war","name":"Lunar War","type":"pvp","durationMinutes":60},{"key":"forgotten-temple","name":"Forgotten Temple","type":"dungeon","durationMinutes":30},{"key":"under-the-castle","name":"Under the Castle","type":"dungeon","durationMinutes":60},{"key":"bifrost","name":"Bifrost","type":"boss","durationMinutes":60},{"key":"krowaz","name":"Krowaz Dominion","type":"boss","durationMinutes":60},{"key":"clan-war","name":"Klan savaşı","type":"pvp","durationMinutes":60}],"sortOrder":0}$tpl$::jsonb);
select private.upsert_template($tpl${"key":"rise-online","name":"Rise Online","minLevel":1,"maxLevel":85,"partySize":8,"currencyName":"Altın","classes":[{"key":"warrior","name":"Warrior","archetype":"tank","color":"red"},{"key":"archer","name":"Rogue (Okçu)","archetype":"ranged_dps","color":"green"},{"key":"assassin","name":"Rogue (Suikastçı)","archetype":"melee_dps","color":"emerald"},{"key":"mage","name":"Mage","archetype":"ranged_dps","color":"violet"},{"key":"priest","name":"Priest","archetype":"healer","color":"amber"}],"memberFields":[{"key":"race","label":"Irk","type":"select","options":[{"value":"lunaskar","label":"Lunaskar"},{"value":"protean","label":"Protean"}]}],"eventPresets":[{"key":"cdw","name":"Castle Defence War","type":"pvp","durationMinutes":70,"note":"2 haftada bir Cumartesi, 10 dk hazırlık + 60 dk"},{"key":"titans-arena","name":"Titan's Arena","type":"pvp","durationMinutes":60},{"key":"crystal-fortress","name":"Crystal Fortress War","type":"pvp","durationMinutes":30},{"key":"blood-valley","name":"Blood Valley","type":"pvp","durationMinutes":30},{"key":"deathmatch","name":"Deathmatch","type":"pvp","durationMinutes":30,"minLevel":70},{"key":"inferno-temple","name":"Inferno Temple","type":"dungeon","durationMinutes":30},{"key":"mount-race","name":"Mount Race","type":"other","durationMinutes":30},{"key":"clan-war","name":"Klan savaşı","type":"pvp","durationMinutes":60}],"sortOrder":1}$tpl$::jsonb);
select private.upsert_template($tpl${"key":"metin2","name":"Metin2","minLevel":1,"maxLevel":120,"partySize":8,"currencyName":"Yang","classes":[{"key":"warrior","name":"Savaşçı","archetype":"tank","color":"red"},{"key":"ninja","name":"Ninja (Suikastçı)","archetype":"melee_dps","color":"emerald"},{"key":"ninja-archer","name":"Ninja (Okçu)","archetype":"ranged_dps","color":"green"},{"key":"sura","name":"Sura","archetype":"melee_dps","color":"violet"},{"key":"shaman","name":"Şaman","archetype":"healer","color":"amber"},{"key":"lycan","name":"Lycan","archetype":"melee_dps","color":"orange"}],"memberFields":[{"key":"kingdom","label":"Krallık","type":"select","options":[{"value":"shinsoo","label":"Shinsoo"},{"value":"chunjo","label":"Chunjo"},{"value":"jinno","label":"Jinno"}]},{"key":"champion","label":"Şampiyon seviyesi","type":"number","min":0,"max":999}],"eventPresets":[{"key":"guild-war","name":"Lonca Savaşı","type":"pvp","durationMinutes":60},{"key":"kingdom-war","name":"Krallık Savaşı","type":"pvp","durationMinutes":60},{"key":"meley","name":"Meley'in İni (Lonca)","type":"boss","durationMinutes":60,"note":"Sadece loncalar girebilir"},{"key":"dragon-room","name":"Ejderha Odası","type":"boss","durationMinutes":30},{"key":"demon-tower","name":"Şeytan Kulesi","type":"dungeon","durationMinutes":60},{"key":"nemere","name":"Nemere'nin Gözetleme Kulesi","type":"dungeon","durationMinutes":60},{"key":"ox","name":"OX Yarışması","type":"other","durationMinutes":30}],"sortOrder":2}$tpl$::jsonb);
select private.upsert_template($tpl${"key":"generic","name":"Diğer / Genel","minLevel":1,"maxLevel":999,"partySize":5,"currencyName":"Altın","classes":[{"key":"tank","name":"Tank","archetype":"tank","color":"red"},{"key":"healer","name":"Şifacı","archetype":"healer","color":"amber"},{"key":"melee","name":"Yakın Hasar","archetype":"melee_dps","color":"emerald"},{"key":"ranged","name":"Uzak Hasar","archetype":"ranged_dps","color":"violet"},{"key":"support","name":"Destek","archetype":"support","color":"sky"}],"sortOrder":3}$tpl$::jsonb);
