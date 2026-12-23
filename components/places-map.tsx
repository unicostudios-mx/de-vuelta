"use client";

import { LazyMap, type MapboxGL } from "@/components/lazy-map";
import { mapViewOptions, type MapView } from "@/lib/geo/map-view-options";

export type PlacePin = {
  id: string;
  lat: number;
  lng: number;
  label: string;
  sublabel?: string;
  href?: string;
  linkText?: string;
};

/**
 * Mapa de solo lectura con pins teal con popup. Lo usan
 * el directorio de aliados y el panel de rescates. (ReportsMap es el de
 * /perdidos: pins rojos y enlace fijo al reporte.)
 * `origin` es el punto "cerca de ti" que eligió el usuario, si lo hay.
 */
export function PlacesMap({
  pins,
  view,
  origin,
  ariaLabel,
}: {
  pins: PlacePin[];
  /** Encuadre inicial, de initialMapView() en el servidor. */
  view: MapView;
  origin?: { lat: number; lng: number };
  ariaLabel: string;
}) {
  // Los pins vienen de un Server Component; no cambian en vivo.
  const setup = (mapboxgl: MapboxGL, container: HTMLDivElement) => {
    const map = new mapboxgl.Map({
      container,
      style: "mapbox://styles/mapbox/streets-v12",
      ...mapViewOptions(view),
    });

    map.addControl(new mapboxgl.NavigationControl(), "top-right");

    const markers = pins.map((pin) => {
      const popup = new mapboxgl.Popup({ offset: 24 }).setHTML(
        `<div style="font-family:inherit">
           <strong>${escapeHtml(pin.label)}</strong>
           ${pin.sublabel ? `<br/><span style="color:#6b7280">${escapeHtml(pin.sublabel)}</span>` : ""}
           ${pin.href ? `<br/><a href="${escapeHtml(pin.href)}" style="color:#0F766E;text-decoration:underline">${escapeHtml(pin.linkText ?? "Ver")}</a>` : ""}
         </div>`
      );
      return new mapboxgl.Marker({ color: "#0F766E" })
        .setLngLat([pin.lng, pin.lat])
        .setPopup(popup)
        .addTo(map);
    });

    if (origin) {
      markers.push(
        new mapboxgl.Marker({ color: "#6b7280", scale: 0.8 })
          .setLngLat([origin.lng, origin.lat])
          .setPopup(new mapboxgl.Popup({ offset: 20 }).setText("Tu punto"))
          .addTo(map)
      );
    }

    return () => {
      markers.forEach((m) => m.remove());
      map.remove();
    };
  };

  return (
    <LazyMap setup={setup} className="h-80" ariaLabel={ariaLabel} />
  );
}

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
