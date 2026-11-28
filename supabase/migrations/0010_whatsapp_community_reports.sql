-- ============================================================
-- De Vuelta — Reportes reenviados por WhatsApp
-- Versión: 0010
-- Ejecutar con: supabase db push  (o pegar en el SQL Editor)
-- ============================================================
--
-- Flujo: un moderador ve un reporte en un grupo de WhatsApp y lo
-- reenvía al número de De Vuelta (WhatsApp Cloud API oficial). El
-- webhook (app/api/whatsapp) crea un BORRADOR con lo que la IA
-- extrae; un moderador lo revisa en /moderacion y lo publica.
--
-- Por qué una tabla aparte y no lost_reports: un reporte reenviado no
-- tiene dueño con cuenta ni mascota registrada (lost_reports exige
-- pet_id y reporter_id), y además puede ser un animal ENCONTRADO. Los
-- avistamientos en la app no aplican: quien lo reconozca contacta
-- directo a quien publicó en el grupo.
--
-- Privacidad:
--   * Público (anon): solo la view community_reports_public, con la
--     misma rejilla de ~300 m que active_reports_public y sin contacto,
--     sin texto original ni referencia de ubicación escrita.
--   * Contacto de quien publicó: solo con sesión iniciada, vía
--     community_report_contact() (security definer).
--   * Texto original, teléfono de quien reenvió y ubicación exacta:
--     solo moderadores.

-- ============================================================
-- TABLA: moderators
-- Cuentas que pueden reenviar por WhatsApp (whatsapp_phone es la
-- lista de remitentes autorizados) y revisar borradores. Se dan de
-- alta a mano, igual que los aliados: docs/whatsapp-setup.md.
-- ============================================================
create table public.moderators (
  user_id         uuid        primary key references public.users(id) on delete cascade,
  -- Solo dígitos con código de país, tal como lo manda Meta en
  -- messages[].from. México móvil: 521 + 10 dígitos (p. ej.
  -- 5215512345678). Null = modera en la app pero no puede reenviar.
  whatsapp_phone  text        unique
                    check (whatsapp_phone ~ '^[0-9]{10,15}$'),
  active          boolean     not null default true,
  created_at      timestamptz not null default now()
);

alter table public.moderators enable row level security;

-- Cada quien ve su propia fila (así la app sabe si mostrar /moderacion).
create policy "moderators_select_self"
  on public.moderators for select
  to authenticated
  using (user_id = auth.uid());

-- security definer: las policies de community_reports necesitan
-- consultar moderators sin depender del RLS de quien pregunta.
create function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.moderators
    where user_id = auth.uid() and active
  );
$$;

-- ============================================================
-- TABLA: community_reports
-- ============================================================
create table public.community_reports (
  id              uuid        primary key default gen_random_uuid(),
  source          text        not null default 'whatsapp'
                    check (source in ('whatsapp')),
  status          text        not null default 'draft'
                    check (status in ('draft', 'published', 'rejected', 'resolved')),
  kind            text        not null default 'lost'
                    check (kind in ('lost', 'found')),
  species         text        not null default 'dog'
                    check (species in ('dog', 'cat', 'rabbit', 'bird',
                                       'reptile', 'rodent', 'other')),
  pet_name        text,
  breed           text,
  color           text,
  description     text,                     -- señas públicas
  colonia         text,                     -- público: solo la colonia
  location_text   text,                     -- privado: calles/referencias tal cual
  lat             numeric(9,6) check (lat between -90 and 90),
  lng             numeric(9,6) check (lng between -180 and 180),
  seen_at         timestamptz,
  contact_name    text,                     -- solo con sesión
  contact_phone   text,                     -- solo con sesión
  reward_amount   numeric(10,2) check (reward_amount >= 0),
  photo_urls      text[]      not null default '{}',
  original_text   text,                     -- privado: lo que llegó por WhatsApp
  ai_notes        text,                     -- dudas de la IA para el moderador
  forwarded_by    uuid        references public.users(id) on delete set null,
  published_by    uuid        references public.users(id) on delete set null,
  published_at    timestamptz,
  resolved_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- Publicar exige ubicación (el mapa público la necesita). El
  -- invariante BJ se valida en la Server Action antes de escribir.
  constraint community_reports_published_has_location
    check (status not in ('published', 'resolved')
           or (lat is not null and lng is not null))
);

create index on public.community_reports (status, created_at desc);

create trigger trg_community_reports_updated_at
  before update on public.community_reports
  for each row execute function public.set_updated_at();
create index on public.community_reports (forwarded_by, created_at desc);

alter table public.community_reports enable row level security;

-- Sin policy de insert: solo el webhook (service role) crea borradores.
create policy "community_reports_moderator_select"
  on public.community_reports for select
  to authenticated
  using (public.is_moderator());

create policy "community_reports_moderator_update"
  on public.community_reports for update
  to authenticated
  using (public.is_moderator())
  with check (public.is_moderator());

-- ============================================================
-- TABLA: whatsapp_messages
-- Idempotencia (Meta reintenta el webhook) y bitácora. Deny-all: solo
-- el service role la toca.
-- ============================================================
create table public.whatsapp_messages (
  id              text        primary key,   -- wamid de Meta
  sender_phone    text        not null,
  message_type    text        not null,
  report_id       uuid        references public.community_reports(id) on delete set null,
  received_at     timestamptz not null default now()
);

create index on public.whatsapp_messages (sender_phone, received_at desc);

alter table public.whatsapp_messages enable row level security;

-- ============================================================
-- FUNCIONES del webhook (solo service role)
--
-- Al reenviar un reporte con 3 fotos y un texto, Meta manda 4 webhooks
-- casi al mismo tiempo. Sin un candado, cada uno vería "no hay borrador
-- abierto" y crearía el suyo. El advisory lock por moderador serializa
-- la decisión "¿me pego al borrador abierto o abro uno nuevo?".
--
-- Regla: un mensaje se suma al borrador abierto (actividad en los
-- últimos 5 min) salvo que traiga texto sustancial (>= 15 caracteres)
-- y ese borrador ya tenga texto: eso es otro reporte.
-- ============================================================
create function public.whatsapp_attach_message(
  p_user uuid,
  p_message_id text,
  p_sender text,
  p_type text,
  p_text text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id   uuid;
  v_text text;
  v_has_text boolean := coalesce(length(trim(p_text)), 0) >= 15;
begin
  perform pg_advisory_xact_lock(hashtext('wa:' || p_user::text));

  select id, original_text into v_id, v_text
  from public.community_reports
  where forwarded_by = p_user
    and source = 'whatsapp'
    and status = 'draft'
    and updated_at > now() - interval '5 minutes'
  order by created_at desc
  limit 1;

  if v_id is not null and (not v_has_text or v_text is null) then
    update public.community_reports
    set original_text = case
          when coalesce(trim(p_text), '') = '' then original_text
          else coalesce(original_text || e'\n\n', '') || p_text
        end,
        updated_at = now()
    where id = v_id;
  else
    insert into public.community_reports (forwarded_by, original_text)
    values (p_user, nullif(trim(p_text), ''))
    returning id into v_id;
  end if;

  insert into public.whatsapp_messages (id, sender_phone, message_type, report_id)
  values (p_message_id, p_sender, p_type, v_id);

  return v_id;
end;
$$;

-- Agrega una foto sin leer-modificar-escribir (dos fotos simultáneas no
-- se pisan). Tope de 6 por reporte.
create function public.community_report_add_photo(rid uuid, url text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.community_reports
  set photo_urls = array_append(photo_urls, url)
  where id = rid and cardinality(photo_urls) < 6;
$$;

revoke execute on function public.whatsapp_attach_message(uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.community_report_add_photo(uuid, text) from public, anon, authenticated;
grant  execute on function public.whatsapp_attach_message(uuid, text, text, text, text) to service_role;
grant  execute on function public.community_report_add_photo(uuid, text) to service_role;

-- ============================================================
-- VISTA PÚBLICA: community_reports_public
-- Misma rejilla determinística de 0.003° que active_reports_public.
-- ============================================================
create view public.community_reports_public as
select
  cr.id,
  cr.kind,
  cr.species,
  cr.pet_name,
  cr.breed,
  cr.color,
  cr.description,
  cr.colonia,
  cr.photo_urls,
  cr.reward_amount,
  cr.seen_at,
  round(cr.lat / 0.003) * 0.003 as approx_lat,
  round(cr.lng / 0.003) * 0.003 as approx_lng,
  cr.published_at,
  cr.created_at
from public.community_reports cr
where cr.status = 'published';

grant select on public.community_reports_public to anon, authenticated;

-- ============================================================
-- FUNCIÓN: community_report_contact
-- El contacto de quien publicó en el grupo, solo con sesión y solo de
-- reportes publicados. Pedir cuenta frena el raspado masivo de
-- teléfonos sin estorbar a un vecino real.
-- ============================================================
create function public.community_report_contact(rid uuid)
returns table (contact_name text, contact_phone text)
language sql
stable
security definer
set search_path = public
as $$
  select cr.contact_name, cr.contact_phone
  from public.community_reports cr
  where cr.id = rid
    and cr.status = 'published'
    and auth.uid() is not null;
$$;

revoke execute on function public.community_report_contact(uuid) from public, anon;
grant  execute on function public.community_report_contact(uuid) to authenticated;
revoke execute on function public.is_moderator() from public, anon;
grant  execute on function public.is_moderator() to authenticated;

-- Las default privileges de la 0009 ya cubren las tablas nuevas; se
-- repiten aquí para que la migración no dependa de ese orden.
grant select, insert, update, delete on
  public.moderators, public.community_reports, public.whatsapp_messages
to authenticated;
grant all on
  public.moderators, public.community_reports, public.whatsapp_messages
to service_role;

-- ============================================================
-- STORAGE: bucket community-photos
-- Bucket público: las fotos publicadas se sirven por URL sin sesión
-- (las rutas llevan UUID). A propósito SIN policy de select sobre
-- storage.objects: con ella cualquiera podría LISTAR el bucket y ver
-- fotos de borradores. Tampoco hay policy de escritura: solo el
-- service role (el webhook) sube.
-- ============================================================
insert into storage.buckets (id, name, public)
values ('community-photos', 'community-photos', true);
