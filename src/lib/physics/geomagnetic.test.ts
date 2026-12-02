import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyTwilight,
  computeGeomagneticLatitude,
  computeMinKpForAurora,
  computeSolarElevationDeg,
  computeSouthwardBzAlert,
  kpToGScale,
  lookupOvationProbability,
  protonFluxToSScale,
  xrayFluxToClassLabel,
  xrayFluxToRScale,
} from './geomagnetic';

test('IGRF-14 geomagnetic latitude & MinKp match the 7 reference cities within ±0.2°', () => {
  const cases = [
    { name: 'Tromsø', lat: 69.65, lon: 18.96, expectedMagLat: 67.49, expectedMinKp: 0.0 },
    { name: 'Oslo', lat: 59.91, lon: 10.75, expectedMagLat: 59.67, expectedMinKp: 3.3 },
    { name: 'London', lat: 51.51, lon: -0.13, expectedMagLat: 53.35, expectedMinKp: 6.2 },
    { name: 'Des Moines, IA', lat: 41.59, lon: -93.63, expectedMagLat: 50.08, expectedMinKp: 7.7 },
    { name: 'New York', lat: 40.71, lon: -74.01, expectedMagLat: 49.91, expectedMinKp: 7.8 },
    { name: 'Aleppo', lat: 36.2, lon: 37.13, expectedMagLat: 32.62, expectedMinKp: 9.5 },
    { name: 'Riyadh', lat: 24.71, lon: 46.68, expectedMagLat: 19.95, expectedMinKp: 9.5 },
  ];

  for (const c of cases) {
    const magLat = computeGeomagneticLatitude(c.lat, c.lon);
    const minKp = computeMinKpForAurora(magLat);
    assert.ok(
      Math.abs(magLat - c.expectedMagLat) <= 0.2,
      `${c.name}: expected MagLat ~${c.expectedMagLat}, got ${magLat}`
    );
    assert.ok(
      Math.abs(minKp - c.expectedMinKp) <= 0.15,
      `${c.name}: expected MinKp ~${c.expectedMinKp}, got ${minKp}`
    );
  }
});

test('NOAA SWPC G-Scale respects minus-third band floors', () => {
  assert.equal(kpToGScale(0.0), 0);
  assert.equal(kpToGScale(4.66), 0);
  assert.equal(kpToGScale(4.67), 1);
  assert.equal(kpToGScale(5.66), 1);
  assert.equal(kpToGScale(5.67), 2);
  assert.equal(kpToGScale(6.67), 3);
  assert.equal(kpToGScale(7.67), 4);
  assert.equal(kpToGScale(8.67), 4);
  assert.equal(kpToGScale(9.0), 5);
});

test('NOAA SWPC R-Scale and GOES X-ray class labels', () => {
  assert.equal(xrayFluxToRScale(5e-6), 0);
  assert.equal(xrayFluxToRScale(1e-5), 1);
  assert.equal(xrayFluxToRScale(5e-5), 2);
  assert.equal(xrayFluxToRScale(1e-4), 3);
  assert.equal(xrayFluxToRScale(1e-3), 4);
  assert.equal(xrayFluxToRScale(2e-3), 5);
  assert.equal(xrayFluxToClassLabel(5.8e-4), 'X5.8');
  assert.equal(xrayFluxToClassLabel(2.5e-5), 'M2.5');
});

test('NOAA SWPC S-Scale proton flux mapping', () => {
  assert.equal(protonFluxToSScale(5), 0);
  assert.equal(protonFluxToSScale(10), 1);
  assert.equal(protonFluxToSScale(207), 2);
  assert.equal(protonFluxToSScale(1500), 3);
  assert.equal(protonFluxToSScale(12000), 4);
  assert.equal(protonFluxToSScale(120000), 5);
});

test('L1 southward Bz early-warning precursor triggers only with fast solar wind', () => {
  assert.equal(computeSouthwardBzAlert(-6.0, -6.0, 540), true);
  assert.equal(computeSouthwardBzAlert(-2.0, -8.0, 510), true);
  assert.equal(computeSouthwardBzAlert(-6.0, -6.0, 420), false);
  assert.equal(computeSouthwardBzAlert(3.0, -2.0, 620), false);
});

test('Solar elevation distinguishes daytime vs astronomical darkness accurately', () => {
  // Riyadh solar noon in June (~09:00 UTC is ~12:00 local) -> high positive elevation
  const riyadhNoon = computeSolarElevationDeg(24.71, 46.68, new Date('2026-06-21T09:00:00Z'));
  assert.ok(riyadhNoon > 70, `Expected high sun in Riyadh noon, got ${riyadhNoon}`);
  assert.equal(classifyTwilight(riyadhNoon), 'day');

  // Oslo midnight in December (23:00 UTC) -> deep astronomical darkness
  const osloWinterNight = computeSolarElevationDeg(59.91, 10.75, new Date('2026-12-21T23:00:00Z'));
  assert.ok(osloWinterNight < -20, `Expected deep night in Oslo winter, got ${osloWinterNight}`);
  assert.equal(classifyTwilight(osloWinterNight), 'dark');
});

test('OVATION grid lookup converts negative WGS84 longitude to 0..359 accurately', () => {
  const mockGrid: [number, number, number][] = [
    [266, 42, 73], // Des Moines (-93.63 -> 266)
    [11, 60, 84],  // Oslo (10.75 -> 11)
  ];
  assert.equal(lookupOvationProbability(mockGrid, 41.59, -93.63), 73);
  assert.equal(lookupOvationProbability(mockGrid, 59.91, 10.75), 84);
});
