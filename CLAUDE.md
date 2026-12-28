# De Vuelta — Guía para Claude Code

**Lee `CONTEXT.md` antes de cualquier tarea.** Es la fuente de verdad del proyecto
(fases, decisiones, esquema). Este archivo solo cubre lo operativo.

## Qué es

PWA vecinal para reunir mascotas perdidas con sus dueños en todo México,
con piloto en la Alcaldía Benito Juárez, CDMX. Next.js 15 + Supabase (PostGIS) + Mapbox + Serwist.
Repo: `unicostudios-mx/de-vuelta` (renombrado; antes `vecino-peludo`), rama
base: `main`. Los cambios entran por rama `claude/…` + PR (Vercel crea un
preview por PR); Claude hace el merge de sus propios PRs cuando pasan
build/lint/preview y no hay conflictos (preferencia de Nico, 2026-11-28). Producción: `de-vuelta.mx` (dominio propio desde 2026-11-28; `de-vuelta.vercel.app` redirige ahí salvo `/api`). Alta del dominio y servicios que dependen de él: `docs/domain-setup.md`.

## Estado actual

- **Fase 0**: docs listos; pendientes manuales (entrevistas). Dominio `de-vuelta.mx` comprado 2026-11-28.
- **Fase 1**: ✅ completa y desplegada en Vercel.
- **Fase 2**: ✅ completa. Auth email+contraseña, CRUD de mascotas con fotos
  en Storage, RLS real en `users`/`pets` (migración 0003), verificada
  end-to-end. "Confirm email" ya está encendido (2026-11-28, con SMTP
  propio: ver "Pendientes conocidos").
- **Fase 3**: ✅ completa. Reportes de pérdida con mapa Mapbox
  (`LocationPicker` reutilizable), invariante BJ validado client- y
  server-side, RLS de `lost_reports` (migración 0004), verificada
  end-to-end incluyendo intentos de bypass.
- **Fase 4**: ✅ completa. Lado público (`/perdidos`, view
  `active_reports_public` con ubicación aproximada ~300 m) + flujo de
  vecinos con cuenta (`?next=` en auth), RLS de `sightings`
  (migración 0005), verificada end-to-end incluyendo negativos vía API.
- **Fase 5**: ✅ completa y verificada end-to-end. Push OneSignal:
  broadcast a BJ al crear reporte + aviso dirigido al dueño al llegar un
  avistamiento. Notificación real entregada en producción. Antes de tocar
  service workers o llamar `optOut()`, leer
  `.claude/skills/de-vuelta/references/troubleshooting.md` → "Push: la
  configuración correcta (y cómo NO romperla)".
- **Fase 6**: ✅ completa. Matching con Claude vision: cada avistamiento con
  foto recibe un score de coincidencia contra la mascota, y el dueño lo
  confirma o descarta (`lib/matching.ts`, migración 0006). Verificado en
  producción: 0.97 para la misma perra, 0.02 para un perro distinto. Costo
  real ~$0.01 por avistamiento. El push, la fila de match y el análisis
  corren en `after()` de `next/server` — fuera del camino crítico: si algo
  vuelve a bloquear la respuesta del vecino, la espera se dispara a ~27 s.
  Rate limiting en `lib/rate-limit.ts`: 20 avisos/hora por vecino rechazan
  el envío; 8 análisis/hora por vecino y 25/hora por reporte solo saltan el
  score (el aviso se guarda y el dueño revisa a mano).
- **Supabase se mudó de cuenta (2026-11-28)**: el proyecto original
  (`ypmlsydglregsuzbgric`) quedó pausado y no se pudo reactivar (límite de
  2 proyectos Free). El nuevo es `cfjlnamzhpusmnpkuelf`, creado desde cero
  con las migraciones 0001-0008: el respaldo del viejo no traía ni una
  fila. Usa llaves nuevas (`sb_publishable_…` va en
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `sb_secret_…` en
  `SUPABASE_SERVICE_ROLE_KEY`). El CLI local sigue linkeado al viejo:
  correr `supabase link --project-ref cfjlnamzhpusmnpkuelf`. La config de
  Auth (Site URL, plantilla de correo, Confirm email) NO viajó: hay que
  rehacerla en el proyecto nuevo. OJO: el proyecto nuevo NO da
  privilegios de tabla por default a `anon`/`authenticated`/`service_role`
  (el viejo sí): sin ellos Postgres niega antes de evaluar RLS. La 0009 los
  otorga explícitamente y fija default privileges para tablas futuras. Si
  algo responde "permission denied for table", empezar por ahí.
- **Fase 7 (piloto)**: ✅ completa y verificada en producción
  (2026-11-28). Directorio de aliados (`/aliados`), adopción curada
  (`/adopcion` + "Me interesa" → `adoption_requests` + push), casos de
  rescate (`/rescates`) y panel del aliado (`/aliado`, en singular).
  "Cerca de ti" = radio PostGIS desde un punto en la URL. Los aliados se
  dan de alta a mano: `docs/partners-howto.md`. Verificado con un refugio
  de prueba y dos cuentas: publicar con foto, "Me interesa" con push al
  refugio, "Adopción concretada" retira al animal, rescate con push y
  "Lo atiendo yo". Diferido: feed por colonia, perfiles públicos,
  historia continua (7c). Pendiente menor: regenerar `types/database.ts`
  desde la base real (hoy parchado a mano; funciona).
- **Reportes reenviados por WhatsApp (2026-11-28)**: un moderador reenvía
  un reporte de un grupo vecinal al número de De Vuelta (WhatsApp Cloud
  API oficial) → `app/api/whatsapp` → borrador en `community_reports`
  (migración 0010) con extracción de Claude (`lib/community-extract.ts`)
  → **se publica solo si está completo** (2026-12-23; si no, queda en
  borrador y el bot contesta qué falta; reglas en `lib/whatsapp-intake.ts`)
  → público en `/perdidos` y `/perdidos/comunidad/[id]`. `/moderacion` es
  para corregir, quitar o completar. Moderadores = filas en `moderators`
  (`whatsapp_phone` es la lista de remitentes autorizados; alta a mano).
  Puesta en marcha de Meta: `docs/whatsapp-setup.md`. **Fuera de servicio
  desde 2026-12-12**: Meta restringió la app y los mensajes no llegan al
  webhook (no es el código). Mientras tanto, los reportes se suben en
  `/moderacion/nuevo`, que publica sola con las mismas reglas.
- **Cobertura nacional (2026-12-21)**: la app acepta ubicaciones de todo
  México; BJ queda como zona piloto. Detalle en `CONTEXT.md` §21.
- **Sexo y tamaño de mascota (2026-12-21)**: columnas nuevas en `pets`
  (migración 0011), visibles en los reportes de pérdida.
- **Vencimiento de reportes (migración 0012)**: 60 días los de la app, 30
  los de la comunidad, renovables con un botón. El job diario es `pg_cron`
  en Supabase (`expire-old-reports`), no Vercel. Los plazos viven en la
  0012 y en `lib/report-expiry.ts`: cambiarlos juntos. Tres días antes, el
  dueño recibe un push: cron de Vercel (`vercel.json`) →
  `app/api/cron/expiry-reminders`, sin secreto porque es idempotente.
- **Siguiente**: Fase 8 (sostenibilidad). SMTP propio ya listo (2026-11-28).

## Comandos

```bash
npm run dev              # dev server (Turbopack)
npm run build            # build producción (webpack — Serwist lo requiere; NO usar --turbopack)
npm run lint             # ESLint
npm run validate-polygon # prueba los polígonos (BJ y México)
supabase db push         # aplica migraciones pendientes (antes: supabase link --project-ref cfjlnamzhpusmnpkuelf)
supabase gen types typescript --linked > types/database.ts  # regenera tipos DB
```

## Arquitectura (lo no obvio)

- `lib/geo/bj-polygon.json` y `lib/geo/mexico-polygon.json` son
  **generados** por `scripts/prepare-geo.mjs` en `postinstall` desde
  `data/benito-juarez.geojson` y `data/mexico.geojson` (canónicos, no
  tocar). Si un import falla ahí: `npm install`. Toda pregunta geográfica
  pasa por `lib/geo/coverage.ts` (México, zonas piloto, radios).
- `lib/env.ts` es la única puerta a variables de entorno (`publicEnv` /
  `serverEnv`). No usar `process.env.X!` directo en código nuevo.
- Clientes Supabase: `lib/supabase/client.ts` (browser), `server.ts` (SSR +
  `createAdminClient()` con service role), `middleware.ts` (refresh de sesión,
  consumido por `middleware.ts` raíz). No meter lógica entre
  `createServerClient` y `getUser()` en el middleware.
- `types/database.ts` se **genera** con el CLI (`supabase gen types`).
  Regenerarlo tras cada migración. OJO: el CLI escupe avisos a stdout que se
  cuelan en la primera/última línea del archivo — revisarlas.
- RLS: `users`/`pets` (0003), `lost_reports` (0004), `sightings` + view
  pública (0005), `matches` (0006) y `partners`/`adoptable_pets`/
  `adoption_requests`/`rescue_cases` (0008) y `moderators`/
  `community_reports` (0010) ya tienen políticas (`whatsapp_messages` es
  deny-all a propósito: solo service role). Siguen
  **deny-all** y sin usar: `notifications`, `animal_stories`.
- Superficies públicas de datos (views con permisos de owner):
  `active_reports_public`, `partners_public`, `adoptable_pets_public`,
  `community_reports_public`. Nada más debe leerse sin sesión. El
  contacto de un reporte de la comunidad sale solo con sesión, por
  `community_report_contact()`. El bucket `community-photos` es público
  pero SIN policy de select en `storage.objects` (así no se puede listar
  y ver fotos de borradores). `partners` NO se lee directo desde el
  cliente salvo la fila propia del aliado (`lib/partner.ts`).
- Cuenta de aliado = fila en `partners` con `user_id` y `active`. La
  función SQL `current_partner_id()` es la base de todas sus policies.
- shadcn/ui: base configurada (`components.json`, `lib/utils.ts`, tokens en
  `app/globals.css`). Agregar componentes con `npx shadcn add <x>` (funciona
  en local; en el entorno remoto de Claude la red lo bloquea).
- Tokens de color: `primary` = teal de marca `#0F766E`, `destructive` =
  urgencia `#DC2626`, extras `urgency`/`success` (`#15803D`; el Green 600
  no pasa AA con blanco) y `community`/`community-soft` (jacaranda
  `#6D4BB8`/`#F1ECFB`: solo adopción, aliados y casos resueltos, nunca en
  botones principales). Fuentes: `font-sans` (Inter) y `font-display`
  (Bricolage Grotesque, títulos y marca) vía `next/font` en `lib/fonts.ts`.
  Marca: `components/logo.tsx` (`Logo`, `LogoMark`: el logo de Canva tal cual, en PNG; `public/icons/logo-*.png`; NO redibujarlo). Identidad completa en
  `docs/brand.md` → "Identidad visual: Jacaranda". Usar clases de token (`text-primary`), no hex
  arbitrarios (excepción: colores de Mapbox, que no leen CSS).
- **Navegación**: en móvil vive en `components/bottom-nav.tsx` (5 pestañas
  fijas abajo: Inicio, Reportar, Adopción, Aliados, Cuenta); en escritorio, en el header de `app/layout.tsx`. Lo personal
  (mascotas, reportes, rescates, solicitudes, panel de aliado, salir) va en
  `/cuenta`, no en el header. Una ruta nueva de cuenta se agrega ahí y en
  `ACCOUNT_PREFIXES` de `bottom-nav.tsx`. El `layout` deja padding inferior
  para la barra: un elemento `sticky bottom-…` en móvil debe sumar
  `3.5rem + env(safe-area-inset-bottom)`.
- **UX/diseño**: auditoría y dirección visual en
  https://claude.ai/artifact/7WDQAaWZir5DuCirRzrjVe. Mínimos: toques de
  44 px en móvil (los `Button`/`Input` ya lo traen), gutter `px-4` en móvil,
  íconos de `lucide-react` (no emojis funcionales). Los PNG de
  `public/icons/` salen del logo de Canva (carpeta del proyecto
  `ux/logo-canva/`, con `make.py`).
- **Fotos en formularios**: siempre con `components/photo-input.tsx`
  (comprime a JPEG de 1600 px en el navegador), nunca un `<Input
  type="file">` suelto. Los Server Actions aceptan 4 MB
  (`bodySizeLimit` en `next.config.ts`; Vercel corta en 4.5 MB): una foto
  de teléfono sin comprimir los rebasa y el usuario ve "Algo salió mal".
  Las llaves de Storage pasan por `storageSafeName()` (`lib/utils.ts`).
- **Inicio = mapa de perdidos (2026-12-21)**: `/` y `/perdidos` renderizan
  el mismo `components/lost-feed.tsx` (mapa + tarjetas `lost-card.tsx`);
  la home agrega los botones de emergencia arriba. Por eso la pestaña
  Inicio cubre `/perdidos` y la segunda pestaña es Reportar. Un cambio al
  listado de perdidos se hace en `lost-feed.tsx`, no en cada página.
- **Mapas en diferido**: todo mapa usa `components/lazy-map.tsx`, que baja
  `mapbox-gl` (~490 kB) aparte y solo cuando el mapa está por entrar en
  pantalla. Nunca importar `mapbox-gl` ni `lib/mapbox.ts` directo en un
  componente (solo `import type`): regresa el peso a la primera carga.
  Tampoco `lib/geo/map-view.ts` desde el cliente (arrastra los polígonos):
  el encuadre se calcula en el servidor y se pasa como `view`. El service
  worker no precachea archivos de más de 1 MB por la misma razón.
- **Difusión de reportes**: `components/share-report.tsx` (Web Share o
  WhatsApp + copiar link) en `/perdidos/[id]` y `/reportes/[id]`; imagen
  OG por reporte en `app/perdidos/[id]/opengraph-image.tsx` (Satori solo
  decodifica JPEG/PNG: otras fotos salen sin imagen, a propósito); cartel
  imprimible con QR en `/perdidos/[id]/cartel`. Todo usa la view pública y
  apunta a `SITE_URL` (`lib/site.ts`), nunca al dominio de una preview.
- **Verificación de Meta**: el footer de `app/layout.tsx` muestra
  `LEGAL_NAME` (`lib/site.ts`) y el `<head>` lleva la meta
  `facebook-domain-verification`. Meta los exige para verificar el negocio
  (WhatsApp): no quitarlos ni cambiarlos sin revisar esa verificación.
- **Aviso de privacidad**: `/privacidad` (`app/privacidad/page.tsx`),
  enlazado desde el registro y `/cuenta`. Meta lo exige para poner la app
  de WhatsApp en modo Live: si cambia qué datos se recogen, actualizarlo.

## Reglas del proyecto

1. **Invariante geográfico**: toda coordenada se valida con
   `isInMexico()` (`lib/geo/coverage.ts`) antes de escribir en DB. La app
   cubre todo México; Benito Juárez es la zona piloto (`PILOT_ZONES`), no
   un límite. No escribir textos de UI que la acoten a BJ.
2. **Migraciones inmutables**: nunca editar una migración ya aplicada; crear
   la siguiente numerada. Mostrar el SQL al usuario antes de aplicarlo.
3. **Privacidad**: ubicaciones exactas nunca se exponen públicamente.
   Excepción deliberada: dirección de veterinarias y refugios (negocios).
   Rescatistas (`type='rescue'`) y casos de rescate NO son excepción.
4. UI en español mexicano; código y commits en inglés (conventional commits).
5. Nunca commitear `.env.local` ni llaves; `SUPABASE_SERVICE_ROLE_KEY` es
   solo servidor.
6. Antes de commitear: `npm run build && npm run lint` + scan de secrets.
7. Al cerrar cada fase: actualizar `CONTEXT.md` (estado, decisiones, archivos).

## Variables de entorno (.env.local — pedir al usuario, nunca inventar)

Configuradas en Vercel y en uso: `NEXT_PUBLIC_SUPABASE_URL` ·
`NEXT_PUBLIC_SUPABASE_ANON_KEY` · `SUPABASE_SERVICE_ROLE_KEY` ·
`NEXT_PUBLIC_MAPBOX_TOKEN` · `NEXT_PUBLIC_ONESIGNAL_APP_ID` ·
`ONESIGNAL_REST_API_KEY` · `ANTHROPIC_API_KEY`. Para WhatsApp:
`WHATSAPP_VERIFY_TOKEN` · `WHATSAPP_APP_SECRET` · `WHATSAPP_ACCESS_TOKEN` ·
`WHATSAPP_PHONE_NUMBER_ID` (ver `docs/whatsapp-setup.md`). Futura:
MercadoPago (F8).

OJO: las marcadas **Sensitive** en Vercel (`SUPABASE_SERVICE_ROLE_KEY`,
`ONESIGNAL_REST_API_KEY`, `ANTHROPIC_API_KEY`) bajan **vacías** con
`vercel env pull` — hay que reponerlas a mano en `.env.local`. Y las
`NEXT_PUBLIC_*` NO deben marcarse Sensitive (no se inyectan en el build).

## Pendientes conocidos

- ~~BLOQUEADOR del piloto — SMTP propio~~: RESUELTO (2026-11-28). Resend
  con dominio `de-vuelta.mx` verificado, SMTP propio en Supabase
  (`no-responder@de-vuelta.mx`), límite de correos subido a 100/hora
  (Resend gratis: 100/día), plantilla "Confirm signup" en español
  (fuente: carpeta del proyecto `ux/correos/confirmar-registro.html`;
  el link pasa por `/auth/confirm` con `token_hash`) y "Confirm email"
  encendido. Registro real por formulario probado por Nico. Si se agrega
  recuperación de contraseña o magic link, hacerles plantilla también.
- ~~Vistazo visual humano a los mapas~~: HECHO (2026-08-20) vía Claude in
  Chrome, que sí compone el canvas (el panel de navegador de Claude Code
  no). Ambos mapas correctos: `/perdidos` con pines rojos y popup
  "Ver reporte"; detalle del dueño con pin rojo + verdes y zoom ajustado a
  los pines. OJO: los tiles tardan ~4 s en pintar — una captura inmediata
  muestra el mapa en blanco y parece roto.
