// NO importar este archivo directo: arrastra mapbox-gl (~490 kB comprimido)
// al JS inicial de la página. Se carga en diferido desde
// components/lazy-map.tsx; para tipos basta `import type … from "mapbox-gl"`.
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { publicEnv } from "@/lib/env";

mapboxgl.accessToken = publicEnv.mapboxToken;

export default mapboxgl;
