-- ============================================================
-- De Vuelta — Privilegios de tabla para los roles de la API
-- Versión: 0009
-- Ejecutar con: supabase db push  (NO ejecutar manualmente)
-- ============================================================
--
-- Por qué existe: el proyecto original de Supabase daba a anon,
-- authenticated y service_role privilegios sobre toda tabla nueva de
-- `public` (default privileges de la plataforma), y las migraciones
-- 0001-0008 se escribieron dando eso por hecho: solo declaran RLS. El
-- proyecto nuevo (2026-11-28) no los da. Sin privilegio de tabla, RLS
-- ni siquiera se evalúa: Postgres niega antes. Medido en producción:
-- has_table_privilege('authenticated', 'public.partners', 'select') = false.
--
-- La barrera real sigue siendo RLS. Esto solo devuelve el piso que el
-- código asume, y lo deja explícito en el repo para no depender de la
-- configuración de la plataforma.

grant usage on schema public to anon, authenticated, service_role;

-- ── service_role (createAdminClient): todo. Salta RLS pero NO salta los
-- privilegios de tabla.
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- ── authenticated: CRUD sobre las tablas de la app; RLS decide qué filas.
-- Lista explícita a propósito: nada de PostGIS ni tablas internas.
grant select, insert, update, delete on
  public.users,
  public.pets,
  public.lost_reports,
  public.sightings,
  public.matches,
  public.notifications,
  public.partners,
  public.adoptable_pets,
  public.animal_stories,
  public.adoption_requests,
  public.rescue_cases
to authenticated;

-- El grant de arriba deshace los updates por columna de la 0008; se
-- restauran. El aliado solo mueve el estado, nunca el contenido.
revoke update on public.adoption_requests from authenticated;
grant  update (status) on public.adoption_requests to authenticated;

revoke update on public.rescue_cases from authenticated;
grant  update (status, taken_by_partner_id, resolved_at) on public.rescue_cases to authenticated;

-- ── anon: solo las superficies públicas (views con permisos de owner).
-- Re-otorgadas aquí aunque 0005/0008 ya lo hacen, para que el piso
-- completo viva en un solo lugar.
grant select on
  public.active_reports_public,
  public.partners_public,
  public.adoptable_pets_public
to anon, authenticated;

-- ── Tablas futuras: que la próxima migración no vuelva a toparse con esto.
-- anon queda fuera a propósito: lo público se expone con views.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant all on sequences to service_role;
