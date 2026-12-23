# Update log

Registro cronológico del estado del proyecto entre sesiones. Agrega una
entrada nueva (con fecha) cuando cierres algo importante o dejes algo a
medias — no reescribas entradas viejas, solo agrega. Si una fase completa
se cierra, refleja eso también en `CONTEXT.md` (fuente de verdad oficial).

## 2026-07-26 → 2026-08-09 (sesión larga: deploy + Fase 2)

- **Fase 1 cerrada y desplegada.** Proyecto conectado a Vercel
  (`unicostudios-mxs-projects/de-vuelta`), producción sirviendo en
  `de-vuelta.vercel.app`. `/manifest.json` y `/sw.js` verificados en
  producción, sin errores en logs de runtime.
- **Nota de repo**: el repo de GitHub fue renombrado de
  `unicostudios-mx/vecino-peludo` a `unicostudios-mx/de-vuelta` (mismo
  repo). `CLAUDE.md` todavía menciona el nombre viejo — el remote local
  puede seguir apuntando a `vecino-peludo` por ahora (GitHub redirige).
- **Fase 2 en progreso** (perfil de mascota: auth + CRUD + RLS real):
  - Migración `0003_pet_profile_rls.sql` aplicada: trigger
    `handle_new_user` (crea fila en `public.users` al hacer signup),
    políticas RLS reales en `users`/`pets` (cada quien ve/edita solo lo
    suyo), bucket de Storage `pet-photos` (lectura pública, escritura solo
    del dueño en su carpeta).
  - Auth por email + contraseña (decisión: no magic link, para no depender
    de latencia de correo en el flujo de emergencia). Páginas
    `login`/`signup`, ruta `auth/confirm` para el link de confirmación,
    `logout` como route handler. Middleware protege `/mascotas` y redirige
    sesiones ya autenticadas fuera de `login`/`signup`.
  - CRUD de mascotas completo con subida real de fotos a Storage
    (`app/mascotas/`), usando shadcn/ui (`button input label textarea
    select card avatar` — sin el componente `form`, ver troubleshooting.md).
  - `npm run build` y `npm run lint` pasan limpio.
  - Flujo end-to-end verificado contra el proyecto real de Supabase:
    signup → auto-login → crear/editar/borrar mascota → foto sube a Storage
    y se sirve pública → aislamiento de RLS confirmado entre dos cuentas
    distintas. Commiteado y pusheado a `main` (`49bed38`).

### ⚠️ Pendiente crítico antes de invitar usuarios reales (Fase 9)
- **"Confirm email" está APAGADO** en Supabase (Authentication → Sign
  In/Providers → sección "User Signups"). Se desactivó a propósito para
  poder probar el flujo de signup sin depender de un inbox real mientras
  seguimos construyendo. Mientras esté apagado, cualquiera puede
  registrarse con un correo inventado sin verificarlo — aceptable en
  desarrollo, **no aceptable para el piloto real**. Reactivarlo es un
  toggle de un click (ver troubleshooting.md por dónde vive) — hacerlo como
  parte del checklist de lanzamiento de Fase 9, no antes, porque mientras
  seguimos desarrollando features conviene poder crear cuentas de prueba
  sin fricción.
- ~~**Cuentas y mascotas de prueba**~~ — RESUELTO 2026-08-09: las 3 cuentas
  de prueba se borraron desde el dashboard (cascade limpió `users`/`pets`);
  tabla `pets` verificada en 0 registros.
- **Fase 2 cerrada formalmente el 2026-08-09**: CONTEXT.md y CLAUDE.md
  actualizados (fases, decisiones, archivos clave, repo renombrado).
  Siguiente: Fase 3 (reportar pérdida).

## 2026-08-09 (continuación: Fase 3 completa)

- **Fase 3 construida y verificada end-to-end** en la misma sesión:
  migración 0004 (RLS de `lost_reports`), `LocationPicker` con Mapbox +
  polígono BJ, rutas `/reportes` (lista/nuevo/detalle/resolver), CTA
  "Reportar pérdida" en cards de mascotas, `/reportes` protegido en
  middleware.
- **Verificaciones que pasaron**: crear reporte (Del Valle) → badge
  Perdido; bypass del cliente con coordenadas de Coyoacán → rechazado
  server-side por `isInBenitoJuarez()`; detalle + resolver → badge
  Resuelto; cuenta B no ve reportes de A (lista vacía + 404 por URL
  directa); insert con `pet_id` ajeno (inyectando option en el select de
  Radix) → rechazado por la policy de propiedad; `validate-polygon`,
  build y lint limpios. Datos de prueba (f3a/f3b) borrados al final.
- **Bug encontrado y corregido durante las pruebas**: el schema zod usaba
  `.max(new Date())` a nivel de módulo — el `new Date()` se congela cuando
  el server carga el módulo y todo envío posterior parecía "fecha futura".
  Fix: `.refine((d) => d.getTime() <= Date.now() + 60_000)`. Documentado
  en CONTEXT.md como decisión/gotcha.
- **Limitación del entorno**: el panel de navegador de esta sesión no
  compone el canvas de Mapbox (viewport 0x0), así que el mapa se verificó
  por evidencia indirecta: canvas inicializado, token válido contra la
  styles API (200), cero errores de consola, y el flujo completo vía
  inputs. **Pendiente al retomar: un vistazo visual humano al mapa** (que
  el polígono y el pin se vean bien) — 2 minutos en `npm run dev`.
- **Deuda menor anotada**: rutas con mapa ~620-650 kB First Load por
  `mapbox-gl`; candidato a `next/dynamic` si duele. Estado `expired` de
  reportes sin implementar (requiere job programado, fase futura).
- Siguiente: Fase 4 (avistamientos + lado público con ubicación
  aproximada — el diseño de privacidad de coordenadas se hace ahí).

## 2026-08-12 — Fase 4 completa

- **Construido**: migración 0005 (view pública `active_reports_public`
  con snap a ~300 m, función `is_active_report` security definer, RLS de
  `sightings`, bucket `sighting-photos`), rutas públicas `/perdidos` +
  detalle + formulario de avistamiento (protegido), sección
  "Avistamientos de vecinos" en el detalle del dueño, flujo `?next=` en
  auth (login/signup como Server Components + client forms), link
  "Perdidos" en header y CTA en home.
- **Verificado end-to-end contra Supabase real**: reporte de A visible
  públicamente sin sesión con coordenada anclada a cuadrícula (19.3899 →
  19.389; -99.1707 → -99.171); view expone SOLO columnas seguras;
  `lost_reports` directo con anon = 0 filas; insert anónimo de sighting
  = 401; vecino nuevo B: "La vi" → signup con next → aterriza en el form
  → avistamiento con foto OK; dueño A ve el avistamiento (lista + pin);
  reporte resuelto desaparece de /perdidos al instante (404) y un insert
  autenticado vía REST sobre él da 403 (RLS/is_active_report).
- **Patrón clave aprendido**: subqueries dentro de policies corren con el
  RLS del usuario consultante — para validar contra tablas que el usuario
  no puede leer, usar función `security definer` (documentado en
  CONTEXT.md).
- **Pendiente visual humano** (igual que Fase 3): el panel de navegador
  de la sesión no compone el canvas de Mapbox — dar un vistazo a
  `/perdidos` (mapa multi-pin con popups) y al detalle del dueño (pin
  rojo + pins verdes) en `npm run dev`.
- Siguiente: **Fase 5 (notificaciones geográficas)** — necesita cuenta
  OneSignal y sus env vars (`NEXT_PUBLIC_ONESIGNAL_APP_ID`,
  `ONESIGNAL_REST_API_KEY`); acción manual de Nicolás antes de arrancar.

## 2026-08-16 — Fase 5 completa (push OneSignal)

- **Credenciales**: Nicolás pegó al inicio el "Key ID" de OneSignal
  creyendo que era la API key (ver troubleshooting.md); se resolvió
  rotando la llave "De Vuelta" desde su Chrome y pegándola directo a
  Vercel vía portapapeles. Validada con 200 contra `POST /notifications`.
  También se configuró la plataforma **Web** en el dashboard de OneSignal
  (venía sin configurar → error "App not configured for web push"): site
  De Vuelta / `https://de-vuelta.vercel.app`.
- **Construido**: `lib/notifications.ts` (broadcast + dirigido),
  `push-init.tsx` (SDK solo con sesión, SW en scope `/push/onesignal/`,
  `login(userId)` para external_id), `logout-button.tsx`
  (`OneSignal.logout()` best-effort), integración en `createReport` y
  `createSighting` (este último con `createAdminClient` para leer
  `reporter_id` — primera vez que se usa el admin client).
- **Bug encontrado en pruebas**: el doble-mount de React en dev hacía
  correr `OneSignal.login()` antes de que terminara el `init` → se guarda
  la promesa del init en un global y se espera.
- **Verificado**: broadcast dispara con 200 desde `createReport` (cero
  suscriptores aún, esperado). El dirigido al dueño no es verificable en
  local (SUPABASE_SERVICE_ROLE_KEY vacía en `.env.local` — gotcha de
  Sensitive vars, documentado); se verifica en producción.
- **Prueba humana pendiente (Nicolás, ~3 min)**: en su Chrome, entrar a
  producción con una cuenta, aceptar el prompt de notificaciones, crear
  un reporte desde otra cuenta y confirmar que llega el push con
  deep-link. Ídem avistamiento → push al dueño.
- Siguiente: **Fase 6 (matching manual + IA)** — necesita
  `ANTHROPIC_API_KEY`.

## 2026-08-18 — Fase 5 queda ABIERTA (push no llega a nadie)

Se intentó cerrar la prueba real de punta a punta en el Chrome de
Nicolás. Se avanzó bastante pero **quedó sin resolver**: ningún navegador
logra suscribirse, así que las notificaciones no se entregan.

- **Bug real encontrado y corregido en el camino**: el SDK ignora
  `serviceWorkerPath`/`serviceWorkerParam` del `init` y siempre sigue la
  config del dashboard (`customizationEnabled:false`,
  `/OneSignalSDKWorker.js`, scope `/`) — verificable en
  `https://api.onesignal.com/sync/{appId}/web`. Por eso el worker daba
  404 y nunca hubo token. Se agregó `public/OneSignalSDKWorker.js` y se
  desactivó el auto-registro de Serwist (`register:false` +
  `components/sw-register.tsx`).
- **Config manual hecha en OneSignal**: plataforma Web configurada (site
  De Vuelta, `https://de-vuelta.vercel.app`). OJO: el toggle "Customize
  service worker paths" NO persiste al guardar — se revierte solo.
- **Lo que sigue roto**: `PushSubscription.token` siempre null;
  `optIn()`/`requestPermission()` devuelven promesas que nunca resuelven.
  Ver troubleshooting.md → sección "ABIERTO" para todo lo ya descartado
  (API key, envíos, permiso, worker activo, subscribe manual funcionando)
  y las dos salidas posibles.
- **Decisión pendiente de Nicolás**: sacrificar el offline de la PWA para
  que OneSignal registre su worker solo, o seguir investigando el
  conflicto con Serwist.

### CORRECCIÓN al cierre — la configuración sí funcionaba

Revisando **Audience → Subscriptions** en el dashboard apareció un registro
`Subscribed` con token real a las 19:00 del 2026-08-18 (todos los demás
dicen `No Push Token`). O sea: el push **sí quedó funcionando** con la
configuración del worker combinado. Lo que lo rompió después fueron las
"limpiezas" de depuración (`optOut`, `unsubscribe`, borrar IndexedDB), que
dejaron el dispositivo como `Subscriber Opted Out` — y todo lo medido
después reflejaba ese daño autoinfligido, no el bug.

Se restauró esa configuración (commit `cc49559`): worker único
`OneSignalSDKWorker.js` (CDN de OneSignal + `/sw.js`), Serwist con
`register:false`. **Conserva push Y offline** — no hacía falta sacrificar
ninguno de los dos, así que la disyuntiva que se le planteó a Nicolás
estaba mal fundada.

**Fase 5 CERRADA y verificada** (mismo día, tras conceder el permiso):
- `PushSubscription.token = SI`, `optedIn = true`.
- Envío directo a la suscripción: entregado (`successful: 1, failed: 0`).
- **Flujo real**: crear un reporte desde otra cuenta disparó el broadcast
  (`[push] enviado f86be648…` en logs de producción) y se entregó con el
  copy correcto y deep-link al reporte público.
- Bug de copy encontrado en esa prueba y corregido: la especie salía en
  crudo de la DB ("dog" en vez de "perro") — `lib/notifications.ts` ahora
  la traduce, igual que el resto de la app.
- Cuentas de prueba borradas; `/perdidos` limpio.

Detalle de la configuración en troubleshooting.md → "Push: la
configuración correcta (y cómo NO romperla)".

### Historial de la depuración (contexto, ya superado)

- Nicolás eligió sacrificar el offline. **Se ejecutó y NO funcionó**: con
  Serwist desactivado y OneSignal como único worker, la suscripción siguió
  sin crearse. Queda descartado que Serwist fuera la causa. **Se revirtió**
  para no perder el offline a cambio de nada (commit `d006a8a`).
- Nueva hipótesis y escenario ya preparado: el permiso se había concedido
  mientras el worker daba 404. Nicolás reseteó el permiso del sitio; se
  limpió el estado del SDK y se volvió a iniciar sesión. **Faltó solo
  aceptar el prompt nativo de Chrome** — no es automatizable. Ver
  troubleshooting.md → "Cómo retomar".
- Estado del código: todo commiteado y en producción. El envío funciona;
  falta que un navegador quede suscrito.

## 2026-08-19 — Fase 6 completa (matching con IA)

Trabajo hecho de forma autónoma mientras Nicolás dormía, con permisos
elevados y la migración 0006 ya mostrada y autorizada ("ok, continua").

- **Construido**: migración 0006 (RLS de `matches`), `lib/matching.ts`
  (Claude vision con structured output de zod), disparo automático en
  `createSighting`, `confirmMatch`/`rejectMatch`, badges y botones de
  revisión, orden de avistamientos por score.
- **Verificado en producción con fotos reales** (fixtures de placedog.net
  subidas a Storage; el navegador las descarga por fetch, así que los bytes
  nunca pasaron por el chat):
  - misma perra, distinto encuadre → **0.97** ("parece la misma foto con
    distinto encuadre" — el razonamiento fue correcto, no solo el número)
  - perro claramente distinto → **0.02** (identificó edad, tamaño y color
    como discrepancias)
  - sin foto → sin score, con revisión manual disponible
  - confirmar / descartar persisten y **el reporte sigue activo**
  - negativos RLS: el vecino no lee (0 filas), no altera (0 filas
    afectadas) ni inserta (403)
- **Costo real medido**: 2 análisis = 2,827 tokens in / 204 out; crédito
  bajó de $13.05 a $13.03 → **~$0.01 por avistamiento con foto**, la mitad
  de lo estimado. Con el crédito actual alcanzan ~1,300 análisis.
- **Limitación honesta de la prueba**: el caso positivo usó la misma foto
  reencuadrada, no dos fotografías distintas del mismo animal. Es un test
  más fácil que la realidad — la precisión con fotos genuinamente
  diferentes (otra luz, otro ángulo, animal en movimiento) solo se sabrá
  en campo durante el piloto.
- Datos de prueba eliminados, incluidos los objetos de Storage.
- De paso: `CONTEXT.md` todavía decía "Vecino Peludo" y el repo viejo en el
  encabezado; corregido.

### Revisión propia y endurecimiento de la Fase 6

Corrí `/code-review high` contra mi propio trabajo antes de darlo por
cerrado. Encontró cinco defectos reales, todos corregidos y redesplegados:

1. La llamada de visión corría dentro de la Server Action del vecino, con
   los defaults del SDK (10 min de timeout, 2 reintentos).
2. El badge decía "No se pudo comparar" tanto cuando la IA fallaba como
   cuando el vecino no había subido foto — dos situaciones distintas para
   el dueño.
3. Revisar un avistamiento era irreversible: un dueño angustiado que le
   atina al botón equivocado se quedaba sin salida.
4. El `update()` de la revisión no pedía `.select()`, así que un update
   bloqueado por RLS respondía "ok" con cero filas y el dueño creía que se
   había guardado.
5. `new Anthropic()` leía `process.env` directo, saltándose `lib/env.ts`.

**Latencia — medida, no estimada.** Con las correcciones puestas, cronometré
el flujo real en producción: **27 segundos** entre que el vecino da enviar y
ve la confirmación. En una urgencia eso se lee como "falló", y la reacción
natural es reenviar — avistamiento duplicado y segundo push al dueño. El
avistamiento ya está guardado antes de todo eso, así que nada de eso
necesita bloquear la respuesta: el push, la fila de match y el análisis se
movieron a `after()` de `next/server`.

**Reverificado en producción**: respuesta al vecino en **4.7 s** (lo que
queda es la subida de la foto, que sí tiene que ser síncrona porque la fila
del avistamiento necesita la URL). El score siguió llegando después — un
avistamiento con foto de otro perro quedó en 0.02 cuando el vecino ya tenía
su confirmación en pantalla.

Datos de prueba de esta segunda ronda eliminados también (cuentas, filas y
objetos de Storage; producción quedó en 0 en las 5 tablas).

### Riesgo abierto que vale la pena nombrar

No hay rate limiting sobre las llamadas a la API de Anthropic. Hoy cada
avistamiento con foto dispara un análisis (~$0.01) y cualquiera con cuenta
puede mandar avistamientos. A escala de piloto no es un problema, pero
antes de abrir al público conviene un límite por usuario o por reporte —
si no, un usuario malicioso puede drenar el crédito subiendo fotos en
serie. Lo dejo señalado, no resuelto: es una decisión de producto (¿cuántos
avistamientos por hora son legítimos?) más que técnica.

## 2026-08-20 — Endurecimiento para el piloto: rate limiting

Cerrado el riesgo que había quedado señalado sin resolver. `lib/rate-limit.ts`
+ migración 0007 (solo dos índices).

La decisión de diseño que importa: **los dos límites no se parecen**.

- **20 avisos por vecino por hora** → rechaza el envío, con mensaje en
  español. Corre *antes* de subir la foto, así que quien abusa tampoco nos
  llena el Storage. El número está alto a propósito: negarle un
  avistamiento real a alguien en plena urgencia es peor falla que pagar
  unos pesos de más.
- **8 análisis por vecino y 25 por reporte, por hora** → solo se salta el
  score. El aviso se guarda igual, la fila de `matches` se crea igual y el
  dueño conserva la revisión manual. El techo por reporte cubre lo que el
  de usuario no puede: varias cuentas apuntándole al mismo caso.

Los dos fallan en direcciones opuestas si la consulta de conteo revienta:
el primero deja pasar, el segundo bloquea. No es descuido — lo que está en
juego en cada uno es distinto.

**Verificado en producción**, no razonado:
- caso feliz con los límites activos → 0.97 en 4.9 s (nada se rompió)
- aviso número 9 → guardado, fila de match creada, `confidence` en null
- aviso número 21 → rechazado con el mensaje correcto, y **cero escrituras**:
  20 avisos en la tabla y solo 2 fotos en Storage, lo que prueba que el
  chequeo corre antes de la subida
- la consulta con join (`sightings ⋈ matches`) se validó con datos reales:
  contra tablas vacías devolvía 0 y no probaba nada

Datos de prueba eliminados; producción de vuelta en 0 en las 5 tablas.

## 2026-08-20 — Vistazo visual a los mapas (y lo que apareció debajo)

Los mapas llevaban semanas como "pendiente de revisión humana" porque el
panel de navegador de Claude Code no compone el canvas de Mapbox. **Claude
in Chrome sí lo compone** — ese es el camino para cualquier verificación
visual futura de este proyecto.

Ambos mapas correctos: `/perdidos` con pines rojos y popup "Ver reporte";
detalle del dueño con pin rojo + verdes y zoom ajustado a los pines.
**Los tiles tardan ~4 s en pintar** — mi primera captura salió con el mapa
en blanco y los pines flotando, y parecía un bug que no existía.

### Lo que sí estaba roto no era el mapa

La foto del avistamiento se declaraba `320×180` y renderizaba **320×427**:
el preflight de Tailwind pone `height: auto` sobre las imágenes y la altura
declarada se ignora. Cada tarjeta medía **557 px**, así que en un teléfono
el dueño veía un avistamiento a la vez y tenía que pasar de largo una foto
enorme para llegar a los botones de confirmar/descartar.

La decisión de diseño: recortar la miniatura resuelve el escaneo pero
rompe el juicio — el recorte puede cortar justo la seña que decide si es su
perro. Así que la miniatura **no es la única versión**: enlaza a la foto
original. Compacto para comparar, completo para decidir.

Medido después: tarjetas de **285 px** (antes 557). Caben tres
avistamientos donde cabía uno.

De paso, en `/perdidos` la tarjeta de una mascota sin foto no renderizaba
caja de imagen y la rejilla la estiraba para igualar a su vecina — el hueco
blanco se leía como imagen rota. Ahora la caja va siempre y dice "Sin foto",
que además es información útil sobre un reporte.

Nota: el recorte se dejó centrado (`object-cover` a secas). Con fotos
arbitrarias de vecinos, centrar es la apuesta segura; sesgarlo hacia arriba
ayudaría a los retratos verticales y perjudicaría a los horizontales, y el
enlace a la foto completa ya cubre el caso.

## 2026-08-21 — Encender "Confirm email" destapó tres bloqueadores

Encendí "Confirm email" y lo di por terminado. No lo estaba: verificar
correos no sirve de nada si no se pueden enviar. Al revisar el camino que
acababa de volver obligatorio aparecieron tres cosas rotas, ninguna
visible desde el código.

1. **SMTP integrado, topado a 2 correos/hora.** El campo ni siquiera es
   editable en plan Free. Con "Confirm email" encendido, eso significa
   **dos registros nuevos por hora** — contra una métrica de piloto de 100
   mascotas. El propio dashboard lo advierte: "not meant to be used for
   production apps". Requiere Resend + dominio. **Sigue pendiente.**
2. **Site URL era `http://localhost:3000`.** Cada link de confirmación
   habría llevado al vecino a su propio localhost. Corregido a
   `https://de-vuelta.vercel.app` (cambiar al dominio propio cuando exista).
3. **La plantilla del correo era la de fábrica**: en inglés, y usando
   `{{ .ConfirmationURL }}`, que **no pasa por `/auth/confirm`** — el route
   que la Fase 2 dejó construido justo para esto. Ese formato manda al
   endpoint de verificación de Supabase, que devuelve los tokens en el
   fragmento de la URL: ilegible desde el servidor en una app SSR.
   Reescrita en español y apuntando a
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`.

Lección para la próxima: un ajuste de infraestructura no está "hecho"
cuando el toggle queda verde, sino cuando el camino que habilita se probó
de punta a punta. Los tres se encontraron mirando, no razonando —
y verificando contra la API (`/auth/v1/settings`) en vez de confiar en el
toast de la UI, que la primera vez dijo éxito sin guardar nada.

**Sin probar todavía**: el registro real por formulario. No se puede cerrar
hasta que haya SMTP propio.

## 2026-11-28 — Fase 7 (piloto) construida; 0008 sin aplicar

Alcance acordado con Nico: aliados + adopción curada + rescate. Detalle y
decisiones en `CONTEXT.md` (sección 11, entradas del 2026-11-28).

**Estado al cerrar la sesión**: código en PR; la migración
`0008_partners_adoption_rescue.sql` NO está aplicada. El proyecto de
Supabase `devuelta-mvp` estaba **pausado** (Free pausa por inactividad) y
no se pudo reactivar: la organización ya tenía 2 proyectos Free activos
(`yemz-redes`, `letra-chica`). Mientras siga pausado, producción no lee ni
escribe nada.

**Cómo se probó sin la base real**: Postgres 16 + PostGIS local con stubs
de Supabase (roles `anon`/`authenticated`, `auth.uid()` leyendo
`request.jwt.claim.sub`, `storage.objects`/`foldername`). Las 8
migraciones aplican en limpio y 32 casos de RLS pasan, incluidos los
negativos (vecino publicando animales, aliado leyendo solicitudes ajenas,
aliado reescribiendo el teléfono de una solicitud, asignar un rescate a
otro aliado, pedir un animal ya adoptado). Sirve para SQL y RLS; no prueba
Storage real ni push.

**Pendiente**: aplicar 0008 → regenerar `types/database.ts` (parchado a
mano; comparar contra lo que genere el CLI) → dar de alta un aliado de
prueba → recorrer los tres flujos en producción, push incluido.

Gotchas:
- `/aliado` (panel, singular) vs `/aliados` (directorio, plural): el
  middleware protege `pathname === "/aliado" || startsWith("/aliado/")`.
  Un `startsWith("/aliado")` a secas volvería privado el directorio.
- Una cuenta de aliado ve por RLS TODOS los casos de rescate y todas las
  solicitudes de su refugio. Las páginas personales (`/rescates`,
  `/solicitudes`) filtran explícitamente por `reporter_id`/`requester_id`
  — no quitar ese filtro "porque RLS ya lo hace".
- La carpeta en `adoption-photos` es el id del ALIADO, no del usuario.

## 2026-11-28 (cierre) — Fase 7 verificada en producción

Lo que pasó después de la entrada anterior:

1. Nico abrió una cuenta nueva de Supabase. El respaldo del proyecto viejo
   (fechado 2026-08-28) tenía **cero filas** y el zip de Storage estaba
   vacío: no hubo nada que migrar. La base se recreó pegando las
   migraciones 0001-0008 en el SQL Editor.
2. Con sesión iniciada nada funcionaba: el proyecto nuevo no otorga
   privilegios de tabla por default. Migración 0009. Ver
   troubleshooting → "permission denied for table X".
3. Verificado end-to-end con un refugio de prueba y dos cuentas, push
   incluido.

Estado de la config del proyecto nuevo: Site URL apuntado a producción,
"Confirm email" APAGADO, plantilla de correo en español SIN rehacer.
El conector de Supabase de Claude sigue atado a la organización vieja:
no ve el proyecto nuevo aunque la cuenta vieja sea Developer ahí.

## 2026-11-28 — UX paquete A (fundamentos móviles)

Auditoría de UX/diseño: https://claude.ai/artifact/7WDQAaWZir5DuCirRzrjVe.
Nico eligió empezar por el paquete A. Hecho: barra de pestañas inferior en
móvil + `/cuenta` (todo lo personal salió del header, que en 390 px se
partía en 3 renglones), toques de 44 px en móvil, `success` → `#15803D`
(el Green 600 daba 3.3:1), `loading`/`error`/`not-found` en español, PNG
de íconos para iOS/Android, tiempo relativo en `/perdidos` y botón "La vi"
fijo en móvil. Siguiente recomendado: paquete B (emergencia y difusión).

Gotcha: el layout ya no consulta `partners` en cada request; el panel de
aliado se enlaza desde `/cuenta`.

## 2026-11-28 — UX paquete B (emergencia y difusión)

Nico pidió que Claude haga todos los merges. Paquete B: home con "Perdí a
mi mascota" / "Vi una mascota perdida" arriba; si no hay mascota
registrada, `/mascotas/nueva?para=reporte` guarda y sigue a
`/reportes/nuevo?pet=…`; tras publicar, `createReport` redirige a
`/reportes/[id]?nuevo=1` con panel para difundir; compartir (Web Share o
WhatsApp), imagen OG por reporte, cartel con QR (dependencia `qrcode`) y
"Usar mi ubicación actual" en `LocationPicker`. `SITE_URL` vive en
`lib/site.ts` (antes duplicado en `lib/notifications.ts`).

Gotcha: para probar local sin Supabase sirve un mock de PostgREST en
`localhost` (responde `active_reports_public`), pero `next/image` rechaza
hosts locales: las fotos salen rotas solo en esa prueba.
Pendiente (decisión de Nico): reporte exprés en una sola pantalla.

## 2026-11-28 — UX paquete C (identidad Jacaranda)

Nico eligió "Jacaranda" entre 3 propuestas. Aplicado: `next/font` (Inter +
Bricolage Grotesque) en `lib/fonts.ts`, tokens `community`/`community-soft`,
símbolo de flecha (`components/logo.tsx`) en header, home, cartel, imagen
OG e íconos PNG/SVG. Detalle en `docs/brand.md`.
Gotcha: `next/font/google` baja las fuentes en el build; si un build local
falla por red, es eso (en Vercel no pasa).

## 2026-11-28 — UX: reporte exprés, adopción y bordes

- Reporte exprés: `/reportes/nuevo` sin mascotas (o con `?express=1`) usa
  `ExpressReportForm` → `createExpressReport`, que valida el reporte
  ANTES de crear la mascota (no deja huérfanas por un punto fuera de BJ).
  Alta de mascotas compartida en `lib/pets.ts` (`insertPet`, `petSchema`,
  `uploadPhotos`). Sin cambios de esquema. Coordinado con el hilo de
  reportes reenviados por WhatsApp (tabla nueva `community_reports`, 0010).
- Adopción: fotos 4:5, rejilla de 2 columnas en móvil, "Me interesa" fijo.
- Gotcha: Tailwind v4 pinta `border` con currentColor; faltaba la regla
  base `border-color: var(--border)` y las Card/botones outline salían con
  borde casi negro. Ya está en `app/globals.css`.
- "Refugio de prueba" duplicado en `/aliados`: no es bug de código
  (`partners_nearby` lee la view sin joins); hay dos filas en `partners`.

## 2026-11-28 — Reportes reenviados por WhatsApp

Nico quiere pasar a De Vuelta los reportes del grupo "Mascotas S.O.S. BJ"
(532 miembros). Hecho: webhook de la WhatsApp Cloud API → borrador con
extracción de Claude → `/moderacion` → `/perdidos`. Migración 0010.
Puesta en marcha (Meta, número, token, webhook, modo Live):
`docs/whatsapp-setup.md`.

Gotchas:
- Un reenvío con 3 fotos llega como 4 webhooks casi simultáneos. El
  agrupado vive en SQL (`whatsapp_attach_message`, con advisory lock);
  hacerlo en TypeScript crea borradores duplicados.
- Cada mensaje espera 8 s y solo el último del lote corre la IA y
  contesta. Por eso `maxDuration = 60` en el route.
- México: Meta manda el remitente como `521` + 10 dígitos, pero se le
  envía como `52` + 10. `phoneVariants()` acepta ambos en la allowlist.
- En modo Desarrollo de la app de Meta, el número real no llama al
  webhook: hay que publicarla (requiere URL de aviso de privacidad).
- El middleware excluye `/api/whatsapp` (Meta llama sin cookies).


## 2026-11-28 — Dominio propio de-vuelta.mx

- Nico compró `de-vuelta.mx`. `SITE_URL` (lib/site.ts) pasa a
  `https://de-vuelta.mx`; `next.config.ts` redirige 308 todo
  `de-vuelta.vercel.app` al dominio propio salvo `/api` (los webhooks de
  Meta no siguen redirecciones en POST).
- Guía de alta (Vercel, DNS, Supabase Auth URLs, OneSignal Site URL,
  Mapbox, Meta, Resend + SMTP en Supabase): `docs/domain-setup.md`.
- OJO: el push de OneSignal está atado al dominio; al cambiar la Site URL
  los suscriptores de vercel.app tienen que volver a aceptar.

## 2026-11-28 — SMTP propio con Resend: bloqueador del piloto cerrado

- Resend con `de-vuelta.mx` verificado (DKIM TXT `resend._domainkey` +
  CNAME `send`/`rsend`, en el Zone Editor de HostGator; el MX y `mail`
  de HostGator quedan intactos).
- Supabase: SMTP propio (`smtp.resend.com:465`, usuario `resend`,
  remitente `no-responder@de-vuelta.mx`), Rate Limits de correo a 100/h,
  plantilla "Confirm signup" en español apuntando a
  `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`,
  y "Confirm email" encendido. Site URL ya es `https://de-vuelta.mx`.
- Registro real probado por Nico: correo recibido y confirmación OK.
- OneSignal: Site URL a `de-vuelta.mx` y texto del slide prompt en
  español, ambos en el dashboard (el SDK ignora el texto del `init`).

## 2026-12-22 — Los reportes viejos vencen solos

- Migración 0012 + `lib/report-expiry.ts` (detalle en `CONTEXT.md` §22).
  El código escribe `expires_at`: la 0012 va ANTES del deploy.
- Para probar `pg_cron` en un Postgres local: `shared_preload_libraries =
  'pg_cron'`, `cron.database_name` y `cron.use_background_workers = on`
  (sin lo último falla con "connection failed").
