import type { Metadata } from "next";
import Link from "next/link";
import { PRIVACY_EMAIL, PRIVACY_OWNER } from "@/lib/site";

export const metadata: Metadata = {
  title: "Aviso de privacidad — De Vuelta",
  description:
    "Qué datos usa De Vuelta, para qué, con quién se comparten y cómo ejercer tus derechos.",
};

const UPDATED = "28 de noviembre de 2026";

// Aviso integral en lenguaje claro (LFPDPPP). Si cambia qué datos se
// recaban o con quién se comparten, actualizar aquí y la fecha.
export default function PrivacidadPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 md:px-6 md:py-10">
      <h1 className="mb-2 text-2xl font-bold text-foreground">Aviso de privacidad</h1>
      <p className="mb-8 text-sm text-muted-foreground">Última actualización: {UPDATED}</p>

      <div className="space-y-8 text-sm leading-relaxed text-foreground [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:text-muted-foreground [&_ul]:space-y-1 [&_ul]:text-muted-foreground">
        <section>
          <h2>Quién es responsable</h2>
          <p>
            De Vuelta es un servicio comunitario para reunir mascotas perdidas con sus familias
            en México, con un piloto en la Alcaldía Benito Juárez, Ciudad de México. El responsable del tratamiento de
            tus datos personales es {PRIVACY_OWNER}. Para cualquier tema de privacidad
            escríbenos a{" "}
            <a href={`mailto:${PRIVACY_EMAIL}`} className="text-primary underline">
              {PRIVACY_EMAIL}
            </a>
            .
          </p>
        </section>

        <section>
          <h2>Qué datos usamos</h2>
          <ul>
            <li>
              <strong className="text-foreground">Tu cuenta:</strong> correo, contraseña
              (guardada cifrada), nombre visible y, si lo das, teléfono.
            </li>
            <li>
              <strong className="text-foreground">Tus mascotas y reportes:</strong> nombre,
              especie, señas, fotos, recompensa y el punto donde se perdió.
            </li>
            <li>
              <strong className="text-foreground">Avisos de vecinos:</strong> el punto, la hora,
              la foto y la nota de cuando alguien ve a una mascota.
            </li>
            <li>
              <strong className="text-foreground">Adopción y rescate:</strong> los mensajes que
              mandas a un refugio y los casos de animales que reportas.
            </li>
            <li>
              <strong className="text-foreground">Reportes compartidos por WhatsApp:</strong>{" "}
              cuando un moderador de De Vuelta reenvía al número de De Vuelta un reporte publicado
              en un grupo vecinal, guardamos su texto, sus fotos y el nombre y teléfono de contacto
              que trae, además del teléfono del moderador. No leemos ningún grupo: solo lo que un
              moderador reenvía.
            </li>
            <li>
              <strong className="text-foreground">Notificaciones:</strong> un identificador de tu
              navegador para mandarte avisos, si los activas.
            </li>
          </ul>
          <p className="mt-2">
            No pedimos datos sensibles. Te pedimos no escribirlos en notas ni descripciones.
          </p>
        </section>

        <section>
          <h2>Para qué los usamos</h2>
          <ul>
            <li>Publicar reportes de mascotas perdidas o encontradas y difundirlos en tu zona.</li>
            <li>Avisarle al dueño cuando un vecino ve a su mascota.</li>
            <li>
              Comparar con inteligencia artificial la foto de un avistamiento con la de la mascota,
              y leer los reportes reenviados por WhatsApp para llenar el reporte, que puede publicarse
              automáticamente si trae los datos necesarios.
            </li>
            <li>Conectar a quien quiere adoptar con el refugio que publicó al animal.</li>
            <li>Mantener el servicio seguro y evitar abusos (por ejemplo, límites de envíos).</li>
          </ul>
          <p className="mt-2">No vendemos tus datos ni los usamos para publicidad.</p>
        </section>

        <section>
          <h2>Qué se ve en público</h2>
          <ul>
            <li>
              Las fichas de mascotas perdidas o encontradas: foto, señas, colonia y un punto
              aproximado (redondeado a unos 300 metros). Nunca la ubicación exacta.
            </li>
            <li>
              El teléfono de contacto de un reporte compartido por WhatsApp solo lo ven personas
              con cuenta iniciada.
            </li>
            <li>
              La dirección de veterinarias y refugios aliados, porque son negocios. La de
              rescatistas independientes y casos de rescate no se publica.
            </li>
          </ul>
        </section>

        <section>
          <h2>Con quién se comparten</h2>
          <p className="mb-2">
            Solo con proveedores que nos ayudan a operar el servicio y que procesan los datos por
            nuestra cuenta:
          </p>
          <ul>
            <li>Supabase (base de datos, cuentas y fotos).</li>
            <li>Vercel (servidores de la aplicación).</li>
            <li>Mapbox (mapas y ubicación de direcciones).</li>
            <li>OneSignal (notificaciones).</li>
            <li>Anthropic (análisis de fotos y lectura de reportes con inteligencia artificial).</li>
            <li>Meta, a través de la API de WhatsApp Business (recepción de reportes reenviados).</li>
          </ul>
          <p className="mt-2">
            Algunos de estos proveedores guardan datos fuera de México. También compartimos datos
            cuando una autoridad competente lo exige conforme a la ley.
          </p>
        </section>

        <section>
          <h2>Cuánto tiempo los guardamos</h2>
          <p>
            Mientras tengas tu cuenta o mientras el reporte siga activo. Un reporte cerrado deja
            de mostrarse en público. Si borras tu cuenta, eliminamos tus datos salvo lo que la ley
            nos obligue a conservar.
          </p>
        </section>

        <section>
          <h2>Tus derechos (ARCO)</h2>
          <p>
            Puedes pedir acceso a tus datos, corregirlos, que los borremos u oponerte a que los
            usemos, y retirar tu consentimiento. También si apareces como contacto en un reporte
            compartido por WhatsApp y quieres que lo quitemos. Escribe a{" "}
            <a href={`mailto:${PRIVACY_EMAIL}`} className="text-primary underline">
              {PRIVACY_EMAIL}
            </a>{" "}
            con tu nombre, qué quieres y, si aplica, el link del reporte. Te respondemos en un
            máximo de 20 días hábiles. Si no quedas conforme, puedes acudir a la autoridad de
            protección de datos personales.
          </p>
        </section>

        <section>
          <h2>Cookies</h2>
          <p>
            Usamos solo las cookies necesarias para mantener tu sesión iniciada. No usamos cookies
            de publicidad ni de rastreo.
          </p>
        </section>

        <section>
          <h2>Cambios a este aviso</h2>
          <p>
            Si cambiamos este aviso, publicaremos la nueva versión en esta página con su fecha.
          </p>
        </section>
      </div>

      <p className="mt-10 text-sm">
        <Link href="/" className="text-primary underline">
          Volver al inicio
        </Link>
      </p>
    </main>
  );
}
