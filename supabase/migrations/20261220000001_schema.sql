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
