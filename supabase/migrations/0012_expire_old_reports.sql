-- ============================================================
-- 0012: los reportes viejos vencen solos
-- Ejecutar con: supabase db push  (o pegar en el SQL Editor)
-- ============================================================
--
-- lost_reports.status acepta 'expired' desde la 0001, pero nada lo
-- aplicaba: un reporte que su dueño nunca cierra se quedaba en el mapa
-- para siempre. Ahora cada reporte tiene fecha de vencimiento y un job
-- diario retira los que ya pasaron.
--
--   * Reporte de la app:          60 días desde que se crea o se renueva.
--   * Reporte de la comunidad:    30 días desde que se publica o se
--     renueva (menos, porque quien lo publicó no puede cerrarlo).
--
-- Vencer NO borra nada: sale de las views públicas (que ya filtran por
-- status) y el dueño o un moderador lo renueva con un botón.
-- Los mismos plazos viven en lib/report-expiry.ts: cambiarlos juntos.

alter table public.lost_reports
  add column expires_at timestamptz not null default (now() + interval '60 days');

alter table public.community_reports
  add column expires_at timestamptz not null default (now() + interval '30 days');

-- Filas existentes: el plazo cuenta desde su fecha real, con al menos 7
-- días de gracia para que nada desaparezca la primera noche.
update public.lost_reports
set expires_at = greatest(created_at + interval '60 days', now() + interval '7 days');

update public.community_reports
set expires_at = greatest(coalesce(published_at, created_at) + interval '30 days',
                          now() + interval '7 days');

alter table public.community_reports
  drop constraint community_reports_status_check,
  add  constraint community_reports_status_check
    check (status in ('draft', 'published', 'rejected', 'resolved', 'expired'));

-- ============================================================
-- FUNCIÓN: expire_old_reports
-- Solo la llama el job (corre como postgres, dueño de las tablas).
-- ============================================================
create function public.expire_old_reports()
returns void
language sql
set search_path = public
as $$
  update public.lost_reports
  set status = 'expired', updated_at = now()
  where status = 'active' and expires_at <= now();

  update public.community_reports
  set status = 'expired'
  where status = 'published' and expires_at <= now();
$$;

revoke execute on function public.expire_old_reports() from public, anon, authenticated;

-- ============================================================
-- JOB diario: 10:00 UTC = 4:00 en Ciudad de México.
-- Historial de corridas: select * from cron.job_run_details;
-- ============================================================
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule('expire-old-reports', '0 10 * * *',
                     'select public.expire_old_reports()');
