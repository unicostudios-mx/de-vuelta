-- ============================================================
-- 0011: sexo y tamaño en mascotas y reportes de la comunidad
--
-- Para mostrarlos en las tarjetas de /perdidos: "Macho · Mediano" ayuda
-- a un vecino a descartar o reconocer de un vistazo. Mismos valores que
-- adoptable_pets (0008). Ambos opcionales: 'unknown' / null.
-- Las views públicas se recrean con las dos columnas AL FINAL (create or
-- replace view solo permite agregar columnas al final; los grants se
-- conservan).
-- ============================================================

alter table public.pets
  add column sex  text not null default 'unknown'
                  check (sex in ('male', 'female', 'unknown')),
  add column size text
                  check (size in ('small', 'medium', 'large'));

alter table public.community_reports
  add column sex  text not null default 'unknown'
                  check (sex in ('male', 'female', 'unknown')),
  add column size text
                  check (size in ('small', 'medium', 'large'));

create or replace view public.active_reports_public as
select
  lr.id,
  p.name        as pet_name,
  p.species,
  p.color,
  p.breed,
  p.photo_urls,
  lr.notes,
  lr.reward_amount,
  lr.last_seen_at,
  round(lr.last_seen_lat / 0.003) * 0.003 as approx_lat,
  round(lr.last_seen_lng / 0.003) * 0.003 as approx_lng,
  lr.created_at,
  p.sex,
  p.size
from public.lost_reports lr
join public.pets p on p.id = lr.pet_id
where lr.status = 'active';

create or replace view public.community_reports_public as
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
  cr.created_at,
  cr.sex,
  cr.size
from public.community_reports cr
where cr.status = 'published';
