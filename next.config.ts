import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  // El service worker solo se genera en producción; en dev estorba con HMR.
  disable: process.env.NODE_ENV === "development",
  // No auto-registrar /sw.js: quien se registra es /OneSignalSDKWorker.js
  // (que importa a /sw.js), porque OneSignal exige ese nombre en el root y
  // dos workers no pueden compartir el scope "/". Ver components/sw-register.tsx.
  register: false,
  // Todo lo precacheado se descarga en la primera visita, use o no la
  // página. mapbox-gl (1.8 MB) se queda fuera: se cachea al abrir un mapa.
  maximumFileSizeToCacheInBytes: 1_000_000,
});

// El host de Storage sale de la misma variable que usa el cliente, para que
// cambiar de proyecto de Supabase sea solo cambiar variables en Vercel. (En
// 2026-11 el proyecto se mudó de cuenta y el host fijo aquí habría roto
// todas las fotos.) El respaldo fijo es el proyecto actual.
const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
  : "cfjlnamzhpusmnpkuelf.supabase.co";

const nextConfig: NextConfig = {
  // Las fotos viajan dentro de Server Actions, cuyo límite por defecto es
  // 1 MB: una sola foto de teléfono lo rebasa y la acción truena antes de
  // correr ("Algo salió mal"). PhotoInput las comprime en el navegador;
  // esto es el colchón por si alguna llega sin comprimir. 4 MB queda bajo
  // el tope de 4.5 MB por request de Vercel.
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
  // El dominio viejo manda todo al propio (links compartidos y carteles
  // impresos antes del cambio siguen funcionando). /api queda fuera: los
  // webhooks (Meta) no siguen redirecciones en un POST.
  async redirects() {
    return [
      {
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: "de-vuelta.vercel.app" }],
        destination: "https://de-vuelta.mx/:path",
        permanent: true,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: supabaseHost,
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

export default withSerwist(nextConfig);
