"use client";

import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { publicEnv } from "@/lib/env";
import { initialMapView, mapViewOptions } from "@/lib/geo/map-view";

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
  origin,
  ariaLabel,
}: {
  pins: PlacePin[];
  origin?: { lat: number; lng: number };
  ariaLabel: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    mapboxgl.accessToken = publicEnv.mapboxToken;
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/streets-v12",
      ...mapViewOptions(initialMapView(pins, origin)),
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
    // Los pins vienen de un Server Component; no cambian en vivo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={containerRef}
      className="h-80 w-full rounded-md border border-border"
      aria-label={ariaLabel}
    />
  );
}

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
