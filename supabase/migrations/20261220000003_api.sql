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
