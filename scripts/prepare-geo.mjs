// Copia los polígonos canónicos de data/ a .json importables por Next.js.
// Se ejecuta en postinstall — los .json de lib/geo/ están gitignoreados.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const FILES = [
  {
    src: '../data/benito-juarez.geojson',
    out: '../lib/geo/bj-polygon.json',
    check: (g) => g.features?.[0]?.properties?.CVEGEO === '09014',
    error: 'data/benito-juarez.geojson no contiene el feature 09014',
  },
  {
    src: '../data/mexico.geojson',
    out: '../lib/geo/mexico-polygon.json',
    check: (g) => g.features?.[0]?.geometry?.type === 'MultiPolygon',
    error: 'data/mexico.geojson no contiene un MultiPolygon',
  },
];

for (const f of FILES) {
  const src = path.join(__dirname, f.src);
  const out = path.join(__dirname, f.out);
  const raw = fs.readFileSync(src, 'utf8');
  const geojson = JSON.parse(raw); // valida que sea JSON bien formado
  if (!f.check(geojson)) {
    console.error(`prepare-geo: ${f.error}`);
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, raw, 'utf8');
  console.log(`prepare-geo: ${path.relative(process.cwd(), out)} listo`);
}
