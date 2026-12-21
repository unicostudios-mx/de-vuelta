"use client";

import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { publicEnv } from "@/lib/env";
import { initialMapView, mapViewOptions } from "@/lib/geo/map-view";

export type ReportPin = {
  id: string;
  lat: number;
  lng: number;
  label: string; // nombre de la mascota
  sublabel?: string; // p. ej. "Vista el 9 ago"
  href?: string; // por defecto /perdidos/{id}
  found?: boolean; // animal encontrado (pin verde) en vez de perdido
};

/**
 * Mapa público de reportes activos: un pin por reporte con
 * popup que enlaza al detalle. Solo display — para elegir ubicación está
 * LocationPicker. Los pins llegan ya aproximados desde la view pública;
 * este componente nunca ve coordenadas exactas.
 */
export function ReportsMap({ pins }: { pins: ReportPin[] }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    mapboxgl.accessToken = publicEnv.mapboxToken;
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/streets-v12",
      ...mapViewOptions(initialMapView(pins)),
    });

    map.addControl(new mapboxgl.NavigationControl(), "top-right");

    const markers = pins.map((pin) => {
      const popup = new mapboxgl.Popup({ offset: 24 }).setHTML(
        `<div style="font-family:inherit">
           <strong>${escapeHtml(pin.label)}</strong>
           ${pin.sublabel ? `<br/><span style="color:#6b7280">${escapeHtml(pin.sublabel)}</span>` : ""}
           <br/><a href="${escapeHtml(pin.href ?? `/perdidos/${pin.id}`)}" style="color:#0F766E;text-decoration:underline">Ver reporte</a>
         </div>`
      );
      return new mapboxgl.Marker({ color: pin.found ? "#15803D" : "#DC2626" })
        .setLngLat([pin.lng, pin.lat])
        .setPopup(popup)
        .addTo(map);
    });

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
      className="h-96 w-full rounded-md border border-border"
      aria-label="Mapa de mascotas perdidas"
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
