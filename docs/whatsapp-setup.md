# Reportes reenviados por WhatsApp — puesta en marcha

> **Fuera de servicio desde 2026-12-12**: Meta restringió la app (Platform
> Term 7.e.i.2) y los mensajes no llegan al webhook. No es un problema del
> código. Mientras tanto, los reportes se suben en `/moderacion/nuevo`, que
> publica solo con las mismas reglas.

Cómo funciona: un moderador ve un reporte en un grupo (p. ej. "Mascotas
S.O.S. BJ") y lo **reenvía** al número de WhatsApp de De Vuelta. La IA
saca especie, señas, colonia, fecha y contacto, y **lo publica sola** si
está completo (desde 2026-12-23). El número contesta con el link público y
uno de `/moderacion` para corregirlo o quitarlo. Si falta algo, no publica
y contesta qué falta. Lo publicado aparece en `/perdidos` con
ubicación aproximada (~300 m); el teléfono de contacto solo lo ven
vecinos con cuenta.

Nada lee el grupo directamente: solo llega lo que un moderador reenvía,
y solo de números autorizados. Se usa la API oficial de Meta (WhatsApp
Cloud API), sin bots no oficiales que pongan en riesgo el número.

Tiempo estimado: 45-60 min la primera vez (más la espera de Meta para
aprobar el nombre del número, de minutos a un par de días).

---

## Paso 0 — Lo que necesitas antes

- Una cuenta de Facebook personal (para entrar a Meta).
- **Un chip prepago nuevo, solo para la API.** Debe ser un número que
  nunca haya tenido WhatsApp (ni normal ni Business) y que pueda recibir
  un SMS o una llamada para verificarse. Ese número vive solo en la API:
  no se abre en ningún teléfono con la app de WhatsApp.
- El número actual de De Vuelta en WhatsApp Business (+52 55 3978 8397)
  **se queda como está**, en la app, para hablar con la gente. No se
  borra ni se mueve. (La "coexistencia", app y API en el mismo número,
  no está disponible para un negocio con su propia app de Meta: pide ser
  Tech Provider o pagar un proveedor como 360dialog.)
- Acceso a Vercel (variables de entorno) y al SQL Editor de Supabase.
- Una **página de aviso de privacidad** publicada (Meta la pide para
  poner la app en modo "Live"): `https://de-vuelta.mx/privacidad`.
- **Dominio**: usa `de-vuelta.mx` en todas las URLs de Meta, pero solo
  cuando ya abra en el navegador (conectado en Vercel). Mientras tanto
  usa `de-vuelta.vercel.app`. Importa para el webhook: Meta no sigue
  redirecciones, así que la URL debe ser la que responde directo.

> Tip: puedes probar todo HOY sin chip nuevo usando el **número de
> prueba** que Meta te regala (paso 3). El número real se agrega después.

## Paso 1 — Base de datos (Supabase)

1. SQL Editor del proyecto `cfjlnamzhpusmnpkuelf` → pega y corre
   `supabase/migrations/0010_whatsapp_community_reports.sql`.
2. Date de alta como moderador (cambia el correo y tu celular; el
   celular va con `52` + 10 dígitos, sin `+` ni espacios):

   ```sql
   insert into public.moderators (user_id, whatsapp_phone)
   select id, '525512345678'
   from auth.users where email = 'tu-correo@ejemplo.com';
   ```

   Para otro moderador, la misma consulta con su correo (ya debe tener
   cuenta en De Vuelta) y su celular. Para quitarle el permiso:
   `update public.moderators set active = false where whatsapp_phone = '52…';`

## Paso 2 — Portafolio de negocio y app en Meta

1. Entra a <https://business.facebook.com> y crea un **portafolio
   comercial** (Business portfolio) llamado "De Vuelta" si no tienes uno.
2. Entra a <https://developers.facebook.com/apps> → **Crear app**.
   - Caso de uso: **"Conectar con clientes a través de WhatsApp"**
     (si te pide tipo de app: **Negocios / Business**).
   - Nombre: "De Vuelta". Vincúlala al portafolio del paso anterior.
3. Dentro de la app, en el menú izquierdo aparece **WhatsApp**. Entra a
   **WhatsApp → Configuración de la API (API Setup)**. Meta crea solo una
   cuenta de WhatsApp Business y un **número de prueba**.

## Paso 3 — Probar con el número de prueba (opcional pero recomendado)

1. En **API Setup**, en "Para" (To), agrega tu celular personal y
   confírmalo con el código que te llega. (Caben hasta 5 números.)
2. Copia el **Phone number ID** del número de prueba (es un número
   largo, NO el teléfono). Lo usarás como `WHATSAPP_PHONE_NUMBER_ID`.
3. El token temporal que aparece ahí dura 24 h: sirve para probar, pero
   para producción genera el permanente del paso 5.

## Paso 4 — Agregar el número real

1. **API Setup → Agregar número de teléfono** → el número del chip nuevo.
2. Nombre visible: "De Vuelta" (Meta lo revisa; debe coincidir con la
   marca). Categoría: "Organización sin fines de lucro" u "Otro".
3. Verifica con el SMS o la llamada.
4. Copia el nuevo **Phone number ID** (reemplaza al de prueba).
5. Si Meta pide **método de pago** en la cuenta de WhatsApp, agrégalo.
   Lo que hace De Vuelta no genera cobro: contestar dentro de las 24 h
   después de que alguien te escribe es gratis; solo se cobran
   mensajes que inicia el negocio con plantillas, y aquí no se usan.

## Paso 5 — Token permanente (System User)

1. <https://business.facebook.com/settings> → **Usuarios → Usuarios del
   sistema** → **Agregar**. Nombre "de-vuelta-bot", rol **Administrador**.
2. Con ese usuario seleccionado → **Asignar activos**:
   - **Apps** → De Vuelta → control total.
   - **Cuentas de WhatsApp** → la de De Vuelta → control total.
3. **Generar token** → app De Vuelta → caducidad **Nunca** → permisos
   `whatsapp_business_messaging` y `whatsapp_business_management`.
4. Copia el token **en ese momento** (no se vuelve a mostrar). Es
   `WHATSAPP_ACCESS_TOKEN`.

## Paso 6 — App secret

developers.facebook.com → tu app → **Configuración de la app → Básica**
→ **Clave secreta de la app** → Mostrar. Es `WHATSAPP_APP_SECRET`. Con
ella el servidor comprueba que cada aviso viene de verdad de Meta.

## Paso 7 — Variables en Vercel

Vercel → de-vuelta → Settings → Environment Variables (Production y
Preview):

| Variable | Valor | ¿Sensitive? |
|---|---|---|
| `WHATSAPP_VERIFY_TOKEN` | Una frase larga al azar que tú inventas (p. ej. de un generador de contraseñas) | Sí |
| `WHATSAPP_APP_SECRET` | Paso 6 | Sí |
| `WHATSAPP_ACCESS_TOKEN` | Paso 5 (o el temporal de 24 h para probar) | Sí |
| `WHATSAPP_PHONE_NUMBER_ID` | Paso 3 o 4 | Sí |

Luego **Redeploy** de producción para que las tome. (Recordatorio: las
Sensitive bajan vacías con `vercel env pull`.)

## Paso 8 — Conectar el webhook

1. developers.facebook.com → tu app → **WhatsApp → Configuración**.
2. **URL de devolución de llamada**: `https://de-vuelta.mx/api/whatsapp`
   (o `https://de-vuelta.vercel.app/api/whatsapp` si el dominio aún no
   está conectado; si después cambias al dominio, actualízala aquí y
   vuelve a verificar).
3. **Token de verificación**: el mismo `WHATSAPP_VERIFY_TOKEN`.
4. **Verificar y guardar**. Si falla: revisa que el redeploy terminó y
   que el token es idéntico.
5. En **Campos del webhook**, suscríbete a **`messages`**.

## Paso 9 — Poner la app en "Live"

Mientras la app esté en modo Desarrollo, el número real no entrega
mensajes al webhook. developers.facebook.com → tu app → **Configuración
de la app → Básica**: llena **URL de la política de privacidad**
(`https://de-vuelta.mx/privacidad`), ícono
y categoría. Luego, arriba, cambia el interruptor de **Desarrollo** a
**Live** (Publicar).

## Paso 10 — Prueba de punta a punta

1. Desde tu celular autorizado, reenvía al número del chip nuevo un
   reporte del grupo (foto + texto).
2. En unos 15-30 s te contesta: "Publicado: Perro perdido en
   Narvarte. …" con el link público.
3. Ya aparece en `/perdidos`. El segundo link (con tu sesión de
   moderador) sirve para corregirlo o despublicarlo.
4. Si no contesta: Vercel → Logs, filtra por `/api/whatsapp` y busca
   líneas `[whatsapp]`. "remitente no autorizado" = el celular del paso 1
   no coincide.

---

## Cómo se usa en el día a día

- **Reenvía el reporte completo**: la foto y el texto. Si van en mensajes
  separados, mándalos seguidos (con menos de 5 minutos entre uno y otro se juntan en un
  solo borrador).
- **Un reporte a la vez**: un texto nuevo largo abre otro borrador.
- Puedes mandar también una **ubicación** (clip → Ubicación) para fijar
  el pin exacto, incluso hasta 10 minutos después de publicado.
- **Se publica solo** si trae teléfono, un lugar ubicable en México y
  color o señas. No se publica, y el número te dice por qué, si falta
  alguno, si no es un reporte, si ya está publicado, si la fecha es
  futura o de hace más de 90 días, o si la IA ve un problema grave
  (mezcla dos reportes, el animal ya apareció, acusa a alguien).
- **Si falta el teléfono**, contesta solo con el número en los siguientes
  5 minutos y se publica. Si falta el lugar, manda la ubicación.
- **Notificación a vecinos**: sale sola si el pin cae en la zona piloto y
  fue hace menos de 3 días; con 3 reportes publicados en la última hora,
  los siguientes salen sin aviso.
- Cuando el animal vuelve a casa: `/moderacion` → el reporte → **Ya
  volvió a casa**.

## Privacidad y buena fe

- Reenvía solo reportes que su autor publicó para difundirse (como los
  del grupo, que pide datos de contacto). Si alguien pide que se quite,
  **Despublicar** o **Ya volvió a casa** lo saca de inmediato.
- En público nunca sale el teléfono, el texto original ni la dirección
  escrita; el pin se redondea a ~300 m.
- Lo ideal es avisar a los admins del grupo que De Vuelta replica los
  reportes verificados, y fijar en el grupo el link de `/perdidos`.

## Costos

- WhatsApp: $0 (solo respuestas dentro de 24 h).
- IA: ~$0.01-0.02 USD por reporte (una lectura por lote reenviado).
  Tope de 60 mensajes por hora por moderador.
