import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import * as turf from '@turf/turf';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';

const __dirname = dirname(fileURLToPath(import.meta.url));
function load<G extends Polygon | MultiPolygon>(file: string) {
  const fc = JSON.parse(
    readFileSync(join(__dirname, '../data', file), 'utf8')
  ) as FeatureCollection<G>;
  return fc.features[0];
}

const bj = load<Polygon>('benito-juarez.geojson');
const mexico = load<MultiPolygon>('mexico.geojson');

const inside = (poly: typeof bj | typeof mexico, lat: number, lng: number) =>
  turf.booleanPointInPolygon(turf.point([lng, lat]), poly);

const suites = [
  {
    title: 'Zona piloto: Benito Juárez',
    poly: bj,
    tests: [
      { name: 'Del Valle', lat: 19.3899, lng: -99.1707, expected: true },
      { name: 'Narvarte', lat: 19.3935, lng: -99.1567, expected: true },
      { name: 'Coyoacán', lat: 19.3467, lng: -99.1618, expected: false },
    ],
  },
  {
    title: 'Cobertura: México',
    poly: mexico,
    tests: [
      { name: 'CDMX', lat: 19.39, lng: -99.17, expected: true },
      { name: 'Monterrey', lat: 25.67, lng: -100.31, expected: true },
      { name: 'Cancún ZH', lat: 21.137, lng: -86.746, expected: true },
      { name: 'Tijuana', lat: 32.53, lng: -117.03, expected: true },
      { name: 'Cd. Juárez', lat: 31.69, lng: -106.42, expected: true },
      { name: 'Tapachula', lat: 14.9, lng: -92.26, expected: true },
      { name: 'San Diego', lat: 32.72, lng: -117.16, expected: false },
      { name: 'El Paso', lat: 31.77, lng: -106.44, expected: false },
      { name: 'Guatemala', lat: 14.63, lng: -90.51, expected: false },
    ],
  },
];

let allPassed = true;

for (const suite of suites) {
  console.log(suite.title);
  for (const t of suite.tests) {
    const result = inside(suite.poly, t.lat, t.lng);
    const pass = result === t.expected;
    const icon = pass ? '✅' : '❌';
    console.log(`${icon} ${t.name.padEnd(12)} lat=${t.lat}, lng=${t.lng} → ${result} (expected ${t.expected})`);
    if (!pass) allPassed = false;
  }
  console.log('');
}

console.log(allPassed ? '✅ All tests passed.' : '❌ Some tests failed.');
process.exit(allPassed ? 0 : 1);
