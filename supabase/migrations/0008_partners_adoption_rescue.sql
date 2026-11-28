-- ============================================================
-- De Vuelta — Piloto de Fase 7: aliados, adopción curada y rescate
-- Versión: 0008
-- Ejecutar con: supabase db push  (NO ejecutar manualmente)
-- ============================================================
--
-- Alcance (decidido con Nico, 2026-11-28):
--   * Directorio de aliados (veterinarias, refugios, rescatistas).
--     Los aliados se dan de alta A MANO en el dashboard de Supabase:
--     no hay panel de admin ni auto-registro. Dar de alta = verificar.
--   * Adopción curada: solo un aliado activo publica animales.
--   * "Me interesa": solicitud dentro de la app que el aliado ve en su
--     panel (+ push). No hay correo: el SMTP está topado a 2/hora.
--   * Casos de rescate (animal herido o callejero sin dueño conocido).
--   * Filtro "cerca de ti" por radio desde un punto que elige el usuario
--     (PostGIS). No hay colonias: el geojson es un solo polígono.
--
-- Fuera de este piloto: feed por colonia, perfiles públicos, historia
-- continua del animal (animal_stories y notifications siguen deny-all).

-- ============================================================
-- 1. COLUMNAS NUEVAS
-- ============================================================

-- Texto libre del aliado para el directorio (servicios, horario...).
alter table public.partners
  add column description text,
  add column hours       text;

-- La tarjeta de adopción pide historia (description, ya existe),
-- requisitos y un par de datos que la gente pregunta siempre.
alter table public.adoptable_pets
  add column requirements text,
  add column sex          text not null default 'unknown'
                            check (sex in ('male', 'female', 'unknown')),
  add column size         text
                            check (size in ('small', 'medium', 'large')),
  add column sterilized   boolean not null default false,
  add column vaccinated   boolean not null default false,
  -- available=false + adopted_at no nulo = adoptado (métrica del piloto).
  -- available=false + adopted_at nulo   = pausado por el aliado.
  add column adopted_at   timestamptz;

create index on public.adoptable_pets (partner_id);

-- ============================================================
-- 2. TABLAS NUEVAS
-- ============================================================

-- Solicitud de "Me interesa". partner_id está desnormalizado para que
-- la policy del aliado sea una comparación simple; lo fija un trigger
-- a partir del animal, así el cliente no puede mandarla a otro aliado.
create table public.adoption_requests (
  id                uuid        primary key default gen_random_uuid(),
  adoptable_pet_id  uuid        not null references public.adoptable_pets(id) on delete cascade,
  partner_id        uuid        not null references public.partners(id) on delete cascade,
  requester_id      uuid        references public.users(id) on delete set null,
  -- Copia del nombre del animal: una vez adoptado sale de la view
  -- pública y quien pidió ya no podría leerlo. También la fija el trigger.
  pet_name          text        not null,
  -- El aliado no puede leer public.users (RLS), así que el contacto
  -- viaja en la solicitud, escrito por la persona interesada.
  requester_name    text        not null check (length(requester_name) between 1 and 80),
  contact_phone     text        not null check (length(contact_phone) between 8 and 20),
  message           text        not null check (length(message) between 1 and 1000),
  status            text        not null default 'pending'
                      check (status in ('pending', 'in_contact', 'adopted', 'declined')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (adoptable_pet_id, requester_id)
);

create index on public.adoption_requests (partner_id, created_at desc);
create index on public.adoption_requests (requester_id, created_at desc);

alter table public.adoption_requests enable row level security;

create trigger trg_adoption_requests_updated_at
  before update on public.adoption_requests
  for each row execute function public.set_updated_at();

-- Caso de rescate: animal herido, enfermo o callejero. Tabla propia y no
-- sightings con needs_help (flujo B de la 0002): los avistamientos son
-- inmutables y un rescate necesita estado y responsable.
create table public.rescue_cases (
  id                  uuid        primary key default gen_random_uuid(),
  reporter_id         uuid        references public.users(id) on delete set null,
  condition           text        not null
                        check (condition in ('injured', 'sick', 'stray', 'other')),
  species             text        not null default 'dog'
                        check (species in ('dog', 'cat', 'rabbit', 'bird', 'reptile', 'rodent', 'other')),
  description         text        not null check (length(description) between 1 and 1000),
  photo_urls          text[]      not null default '{}',
  lat                 numeric(9,6) not null check (lat between -90 and 90),
  lng                 numeric(9,6) not null check (lng between -180 and 180),
  location            geography(Point, 4326)
                        generated always as (
                          st_point(lng::double precision,
                                   lat::double precision)::geography
                        ) stored,
  status              text        not null default 'open'
                        check (status in ('open', 'in_progress', 'resolved', 'closed')),
  taken_by_partner_id uuid        references public.partners(id) on delete set null,
  resolved_at         timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index on public.rescue_cases using gist (location);
create index on public.rescue_cases (status, created_at desc);
create index on public.rescue_cases (reporter_id, created_at desc);

alter table public.rescue_cases enable row level security;

create trigger trg_rescue_cases_updated_at
  before update on public.rescue_cases
  for each row execute function public.set_updated_at();

-- ============================================================
-- 3. FUNCIONES AUXILIARES (security definer)
--
-- Mismo patrón que is_active_report (0005): las subqueries de una
-- policy corren con el RLS de quien consulta, y nadie puede leer
-- partners directamente.
-- ============================================================

-- El aliado activo vinculado a la sesión actual, o null.
create function public.current_partner_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.partners
  where user_id = auth.uid() and active
  limit 1;
$$;

create function public.is_active_partner(pid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.partners where id = pid and active);
$$;

create function public.is_adoptable(apid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.adoptable_pets ap
    join public.partners p on p.id = ap.partner_id
    where ap.id = apid and ap.available and p.active
  );
$$;

-- Fija partner_id y pet_name de la solicitud desde el animal (ignora lo
-- que mande el cliente).
create function public.set_adoption_request_partner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  select partner_id, name into new.partner_id, new.pet_name
  from public.adoptable_pets where id = new.adoptable_pet_id;
  return new;
end;
$$;

create trigger trg_adoption_requests_partner
  before insert on public.adoption_requests
  for each row execute function public.set_adoption_request_partner();

-- Marcar una solicitud como "adopted" cierra al animal: deja de
-- mostrarse y queda registrada la fecha (métrica del piloto).
create function public.close_adopted_pet()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'adopted' and old.status is distinct from 'adopted' then
    update public.adoptable_pets
      set available = false, adopted_at = now()
      where id = new.adoptable_pet_id;
  end if;
  return new;
end;
$$;

create trigger trg_adoption_requests_adopted
  after update of status on public.adoption_requests
  for each row execute function public.close_adopted_pet();

-- Las funciones security definer no se le exponen a anon por RPC.
revoke execute on function public.current_partner_id()           from public, anon;
revoke execute on function public.is_active_partner(uuid)        from public, anon;
revoke execute on function public.is_adoptable(uuid)             from public, anon;
revoke execute on function public.set_adoption_request_partner() from public, anon, authenticated;
revoke execute on function public.close_adopted_pet()            from public, anon, authenticated;
grant  execute on function public.current_partner_id()    to authenticated;
grant  execute on function public.is_active_partner(uuid) to authenticated;
grant  execute on function public.is_adoptable(uuid)      to authenticated;

-- ============================================================
-- 4. SUPERFICIES PÚBLICAS (views con permisos de owner)
--
-- Igual que active_reports_public: atraviesan el RLS exponiendo solo
-- columnas seguras.
--
-- Privacidad: las veterinarias y refugios tienen dirección pública de
-- negocio. Un rescatista ('rescue') suele ser una persona trabajando
-- desde su casa: su dirección no se publica y su punto se ancla a la
-- misma cuadrícula de ~300 m que los reportes perdidos.
-- ============================================================
create view public.partners_public as
select
  p.id,
  p.name,
  p.type,
  case when p.type = 'rescue' then null else p.address end as address,
  case when p.type = 'rescue' then round(p.lat / 0.003) * 0.003 else p.lat end as lat,
  case when p.type = 'rescue' then round(p.lng / 0.003) * 0.003 else p.lng end as lng,
  (p.type = 'rescue') as location_is_approx,
  p.phone,
  p.website,
  p.description,
  p.hours
from public.partners p
where p.active;

create view public.adoptable_pets_public as
select
  ap.id,
  ap.name,
  ap.species,
  ap.breed,
  ap.age_months,
  ap.sex,
  ap.size,
  ap.sterilized,
  ap.vaccinated,
  ap.description,
  ap.requirements,
  ap.photo_urls,
  ap.created_at,
  pp.id   as partner_id,
  pp.name as partner_name,
  pp.type as partner_type,
  pp.lat  as partner_lat,
  pp.lng  as partner_lng
from public.adoptable_pets ap
join public.partners_public pp on pp.id = ap.partner_id
where ap.available;

grant select on public.partners_public       to anon, authenticated;
grant select on public.adoptable_pets_public to anon, authenticated;

-- ============================================================
-- 5. "CERCA DE TI" (PostGIS)
--
-- Radio desde un punto que elige el usuario (no se guarda: viaja en
-- la URL). Sin punto devuelve todo, con distance_m null. La distancia
-- se calcula sobre el punto PÚBLICO del aliado (aproximado para
-- rescatistas), nunca sobre el exacto.
-- ============================================================
create function public.partners_nearby(
  p_lat double precision default null,
  p_lng double precision default null,
  p_radius_m double precision default null
)
returns table (
  id uuid, name text, type text, address text,
  lat numeric, lng numeric, location_is_approx boolean,
  phone text, website text, description text, hours text,
  distance_m double precision
)
language sql
stable
set search_path = public, extensions
as $$
  select pp.id, pp.name, pp.type, pp.address,
         pp.lat, pp.lng, pp.location_is_approx,
         pp.phone, pp.website, pp.description, pp.hours,
         case when p_lat is null or p_lng is null then null
              else st_distance(
                st_point(pp.lng::double precision, pp.lat::double precision)::geography,
                st_point(p_lng, p_lat)::geography)
         end as distance_m
  from public.partners_public pp
  where p_lat is null or p_lng is null or p_radius_m is null
     or st_dwithin(
          st_point(pp.lng::double precision, pp.lat::double precision)::geography,
          st_point(p_lng, p_lat)::geography,
          p_radius_m)
  order by distance_m nulls last, pp.name;
$$;

create function public.adoptable_pets_nearby(
  p_lat double precision default null,
  p_lng double precision default null,
  p_radius_m double precision default null
)
returns table (
  id uuid, name text, species text, breed text, age_months integer,
  sex text, size text, photo_urls text[], created_at timestamptz,
  partner_id uuid, partner_name text, partner_type text,
  distance_m double precision
)
language sql
stable
set search_path = public, extensions
as $$
  select a.id, a.name, a.species, a.breed, a.age_months,
         a.sex, a.size, a.photo_urls, a.created_at,
         a.partner_id, a.partner_name, a.partner_type,
         case when p_lat is null or p_lng is null then null
              else st_distance(
                st_point(a.partner_lng::double precision, a.partner_lat::double precision)::geography,
                st_point(p_lng, p_lat)::geography)
         end as distance_m
  from public.adoptable_pets_public a
  where p_lat is null or p_lng is null or p_radius_m is null
     or st_dwithin(
          st_point(a.partner_lng::double precision, a.partner_lat::double precision)::geography,
          st_point(p_lng, p_lat)::geography,
          p_radius_m)
  order by distance_m nulls last, a.created_at desc;
$$;

grant execute on function public.partners_nearby(double precision, double precision, double precision)       to anon, authenticated;
grant execute on function public.adoptable_pets_nearby(double precision, double precision, double precision) to anon, authenticated;

-- ============================================================
-- 6. RLS
-- ============================================================

-- partners: el aliado ve su propia fila (para el panel). Sin
-- insert/update/delete: las altas y cambios los hace Nico a mano.
create policy "partners_select_own"
  on public.partners for select
  to authenticated
  using (user_id = auth.uid());

-- adoptable_pets: el aliado administra los suyos (incluye pausados y
-- adoptados). El público lee por adoptable_pets_public.
create policy "adoptable_pets_select_own_partner"
  on public.adoptable_pets for select
  to authenticated
  using (partner_id = public.current_partner_id());

create policy "adoptable_pets_insert_own_partner"
  on public.adoptable_pets for insert
  to authenticated
  with check (partner_id = public.current_partner_id());

create policy "adoptable_pets_update_own_partner"
  on public.adoptable_pets for update
  to authenticated
  using (partner_id = public.current_partner_id())
  with check (partner_id = public.current_partner_id());

create policy "adoptable_pets_delete_own_partner"
  on public.adoptable_pets for delete
  to authenticated
  using (partner_id = public.current_partner_id());

-- adoption_requests: cualquiera con cuenta pide, solo sobre animales
-- disponibles. Lo ven quien pidió y el aliado responsable.
create policy "adoption_requests_insert_own"
  on public.adoption_requests for insert
  to authenticated
  with check (
    requester_id = auth.uid()
    and status = 'pending'
    and public.is_adoptable(adoptable_pet_id)
  );

create policy "adoption_requests_select_requester_or_partner"
  on public.adoption_requests for select
  to authenticated
  using (
    requester_id = auth.uid()
    or partner_id = public.current_partner_id()
  );

-- Solo el aliado cambia el estado, y SOLO la columna status (grant por
-- columna abajo): no puede reescribir el mensaje ni el teléfono.
create policy "adoption_requests_update_partner"
  on public.adoption_requests for update
  to authenticated
  using (partner_id = public.current_partner_id())
  with check (partner_id = public.current_partner_id());

revoke update on public.adoption_requests from authenticated;
grant  update (status) on public.adoption_requests to authenticated;

-- rescue_cases: cualquiera con cuenta reporta. Lo ve quien reportó y
-- cualquier aliado activo (ellos necesitan la ubicación exacta para
-- llegar). No hay superficie pública: nadie más ve dónde está el animal.
create policy "rescue_cases_insert_own"
  on public.rescue_cases for insert
  to authenticated
  with check (
    reporter_id = auth.uid()
    and status = 'open'
    and taken_by_partner_id is null
  );

create policy "rescue_cases_select_reporter_or_partner"
  on public.rescue_cases for select
  to authenticated
  using (
    reporter_id = auth.uid()
    or public.current_partner_id() is not null
  );

-- Un aliado toma o cierra el caso; no puede asignárselo a otro aliado.
create policy "rescue_cases_update_partner"
  on public.rescue_cases for update
  to authenticated
  using (public.current_partner_id() is not null)
  with check (
    taken_by_partner_id is null
    or taken_by_partner_id = public.current_partner_id()
  );

revoke update on public.rescue_cases from authenticated;
grant  update (status, taken_by_partner_id, resolved_at) on public.rescue_cases to authenticated;

-- ============================================================
-- 7. STORAGE
-- ============================================================

-- Fotos de animales en adopción: carpeta = id del aliado.
insert into storage.buckets (id, name, public)
values ('adoption-photos', 'adoption-photos', true);

create policy "adoption_photos_public_read"
  on storage.objects for select
  using (bucket_id = 'adoption-photos');

create policy "adoption_photos_partner_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'adoption-photos'
    and (storage.foldername(name))[1] = public.current_partner_id()::text
  );

-- Fotos de rescate: carpeta = id del usuario. Lectura pública por URL
-- (mismo criterio que sighting-photos: la URL es impredecible y solo se
-- entrega a quien ya puede leer el caso).
insert into storage.buckets (id, name, public)
values ('rescue-photos', 'rescue-photos', true);

create policy "rescue_photos_public_read"
  on storage.objects for select
  using (bucket_id = 'rescue-photos');

create policy "rescue_photos_owner_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'rescue-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
