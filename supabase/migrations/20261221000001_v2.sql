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
