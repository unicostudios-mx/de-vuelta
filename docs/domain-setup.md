# Dominio propio: de-vuelta.mx

Comprado el 2026-11-28. Esta guía deja el dominio funcionando y actualiza
todo lo que dependía de `de-vuelta.vercel.app`. Hazla en orden: el código
que apunta al dominio nuevo (`SITE_URL` y la redirección del dominio viejo)
solo se fusiona **después** del paso 2, para que ningún link quede roto.

## 1. Vercel: agregar el dominio

1. vercel.com → proyecto **de-vuelta** → **Settings → Domains**.
2. **Add** → `de-vuelta.mx`. Vercel ofrece agregar también
   `www.de-vuelta.mx` redirigiendo al principal: acéptalo.
3. Vercel muestra los registros DNS que necesita. Suelen ser:

   | Tipo  | Nombre | Valor                  |
   |-------|--------|------------------------|
   | A     | `@`    | `76.76.21.21`          |
   | CNAME | `www`  | `cname.vercel-dns.com` |

   Si Vercel te muestra otros valores, **usa los de Vercel**: a veces da
   unos propios del proyecto.

## 2. Registrador: poner los registros DNS

En el panel donde compraste el dominio → DNS → agrega los registros del
paso 1. Borra antes cualquier registro `A` o `CNAME` de "parking" que
el registrador haya puesto en `@` o `www`.

La propagación tarda de minutos a unas horas. Cuando en Vercel ambos
dominios digan **Valid Configuration** y https://de-vuelta.mx abra la app,
avísale a Claude para que fusione el cambio de código.

## 3. Supabase: URLs de Auth

Supabase → proyecto `cfjlnamzhpusmnpkuelf` → **Authentication → URL
Configuration**:

- **Site URL**: `https://de-vuelta.mx`
- **Redirect URLs**: agrega `https://de-vuelta.mx/**`. Deja la de
  vercel.app mientras dure la transición.

## 4. OneSignal: el push vive por dominio

Las suscripciones push están atadas al dominio. Al cambiarlo, los
suscriptores de vercel.app dejan de recibir avisos y tienen que volver a
aceptar en de-vuelta.mx. Antes del piloto solo afecta cuentas de prueba.

OneSignal → app De Vuelta → **Settings → Push & In-App → Web** →
**Site URL**: `https://de-vuelta.mx` → Save. Después, entra a la app en
de-vuelta.mx con sesión iniciada y acepta las notificaciones para probar.

## 5. Mapbox (solo si el token tiene restricción de URL)

account.mapbox.com → Tokens → el token público → si tiene **URL
restrictions**, agrega `https://de-vuelta.mx`. Sin restricciones no hay
que hacer nada.

## 6. Meta / WhatsApp (si ya está configurado)

- Webhook: `https://de-vuelta.mx/api/whatsapp` (WhatsApp → Configuración).
- URL de la política de privacidad de la app: `https://de-vuelta.mx/privacidad`.

`/api` no redirige desde el dominio viejo, así que el webhook viejo sigue
funcionando mientras haces el cambio.

## 7. Correo propio con Resend (desbloquea el piloto)

1. resend.com → crea la cuenta → **Domains → Add Domain** →
   `de-vuelta.mx`, región la que ofrezca más cercana (us-east está bien).
2. Resend muestra 3 o 4 registros (un `MX` y un `TXT` en `send`, un `TXT`
   DKIM en `resend._domainkey` y, opcional, uno DMARC). Cópialos tal cual
   en el DNS del registrador y pulsa **Verify** en Resend.
3. Resend → **API Keys** → crea una con permiso "Sending access".
4. Supabase → **Authentication → Emails → SMTP Settings** → Enable custom SMTP:
   - Sender email: `no-responder@de-vuelta.mx`
   - Sender name: `De Vuelta`
   - Host: `smtp.resend.com` · Port: `465`
   - Username: `resend` · Password: la API key del paso 3
5. Supabase → **Authentication → Rate Limits**: sube el límite de correos
   por hora (con SMTP propio ya se puede editar).
6. Rehacer la plantilla de confirmación en español (ver
   `.claude/skills/de-vuelta/references/troubleshooting.md` y el
   update-log del 2026-08-21) y **encender "Confirm email"**.

## Después

- Regenerar el kit de lanzamiento con el QR a `de-vuelta.mx` (ya hecho
  el 2026-11-28, en la carpeta del proyecto `ux/kit-lanzamiento/`).
- Opcional: un buzón `hola@de-vuelta.mx` para el aviso de privacidad
  (`PRIVACY_EMAIL` en `lib/site.ts`) en lugar del Gmail.
