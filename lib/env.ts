// Acceso centralizado y validado a variables de entorno.
// Getters lazy: el error salta en el primer uso, no al importar,
// para no romper `next build` en páginas que no las necesitan.

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Missing environment variable: ${name}. ` +
        `Revisa .env.local (template en .env.example).`
    );
  }
  return value;
}

function serverOnly(name: string, value: string | undefined): string {
  if (typeof window !== "undefined") {
    throw new Error(`${name} is server-only and must never reach the browser.`);
  }
  return required(name, value);
}

// Seguras para cliente y servidor (Next.js las inserta en build —
// deben referenciarse con el nombre literal completo).
export const publicEnv = {
  get supabaseUrl() {
    return required(
      "NEXT_PUBLIC_SUPABASE_URL",
      process.env.NEXT_PUBLIC_SUPABASE_URL
    );
  },
  get supabaseAnonKey() {
    return required(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );
  },
  get mapboxToken() {
    return required(
      "NEXT_PUBLIC_MAPBOX_TOKEN",
      process.env.NEXT_PUBLIC_MAPBOX_TOKEN
    );
  },
  get onesignalAppId() {
    return required(
      "NEXT_PUBLIC_ONESIGNAL_APP_ID",
      process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID
    );
  },
};

// Solo servidor — lanzan si se evalúan en el browser.
export const serverEnv = {
  get supabaseServiceRoleKey() {
    return serverOnly(
      "SUPABASE_SERVICE_ROLE_KEY",
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );
  },
  get onesignalRestApiKey() {
    return serverOnly(
      "ONESIGNAL_REST_API_KEY",
      process.env.ONESIGNAL_REST_API_KEY
    );
  },
  get anthropicApiKey() {
    return serverOnly("ANTHROPIC_API_KEY", process.env.ANTHROPIC_API_KEY);
  },

  // WhatsApp Cloud API (reportes reenviados). Ver docs/whatsapp-setup.md.
  get whatsappVerifyToken() {
    return serverOnly("WHATSAPP_VERIFY_TOKEN", process.env.WHATSAPP_VERIFY_TOKEN);
  },
  get whatsappAppSecret() {
    return serverOnly("WHATSAPP_APP_SECRET", process.env.WHATSAPP_APP_SECRET);
  },
  get whatsappAccessToken() {
    return serverOnly("WHATSAPP_ACCESS_TOKEN", process.env.WHATSAPP_ACCESS_TOKEN);
  },
  get whatsappPhoneNumberId() {
    return serverOnly(
      "WHATSAPP_PHONE_NUMBER_ID",
      process.env.WHATSAPP_PHONE_NUMBER_ID
    );
  },
};
