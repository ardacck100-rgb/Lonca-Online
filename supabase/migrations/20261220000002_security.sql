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
