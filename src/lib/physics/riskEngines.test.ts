import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLocationInfo,
  buildMay2024G5StormSnapshot,
  buildQuietDayFallbackSnapshot,
  REFERENCE_CITIES,
} from './fixtures';
import {
  evaluateAgricultureRtkRisk,
  evaluateAuroraVisibility,
  evaluateDroneRisk,
  evaluateHfRadioRisk,
} from './riskEngines';
import type { LocalWeatherSnapshot } from '../types';

const clearCalmNight: LocalWeatherSnapshot = {
  cloudCoverPct: 5,
  windSpeedMs: 1.5,
  windGustsMs: 2.0,
  precipitationMm: 0,
  visibilityM: 25000,
  isDay: false,
  solarElevationDeg: -22.0,
  twilightState: 'dark',
  temperatureC: 8,
  fetchedAtUtc: '2026-12-02T00:00:00Z',
  source: 'open-meteo',
};

const clearCalmDay: LocalWeatherSnapshot = {
  ...clearCalmNight,
  isDay: true,
  solarElevationDeg: 45.0,
  twilightState: 'day',
};

test('Aurora returns NO_GO in daytime even when Kp = 9.0 and OVATION = 95%', () => {
  const tromso = buildLocationInfo(REFERENCE_CITIES.find((c) => c.id === 'tromso')!);
  const g5 = buildMay2024G5StormSnapshot(tromso);
  g5.ovationProbLocal = 95;

  const verdict = evaluateAuroraVisibility(tromso, g5, clearCalmDay);
  assert.equal(verdict.status, 'NO_GO');
  assert.ok(verdict.primaryReasons.some((r) => r.code === 'AURORA_DAYLIGHT_BLOCK'));
});

test('Aurora returns GO in Tromso on clear dark night during active storm', () => {
  const tromso = buildLocationInfo(REFERENCE_CITIES.find((c) => c.id === 'tromso')!);
  const g5 = buildMay2024G5StormSnapshot(tromso);

  const verdict = evaluateAuroraVisibility(tromso, g5, clearCalmNight);
  assert.equal(verdict.status, 'GO');
});

test('Drone returns NO_GO when Kp = 6.0 even with 0% clouds and 2 m/s wind', () => {
  const aleppo = buildLocationInfo(REFERENCE_CITIES.find((c) => c.id === 'aleppo')!);
  const quiet = buildQuietDayFallbackSnapshot(aleppo);
  quiet.observedKp = 6.0;
  quiet.gScale = 2;

  const verdict = evaluateDroneRisk(aleppo, quiet, clearCalmDay);
  assert.equal(verdict.status, 'NO_GO');
  assert.ok(verdict.primaryReasons.some((r) => r.code === 'KP_SEVERE_DRONE'));
  assert.ok(verdict.scientificCaveats.length > 0);
});

test('Drone returns CAUTION when L1 southward Bz precursor is active at low Kp', () => {
  const london = buildLocationInfo(REFERENCE_CITIES.find((c) => c.id === 'london')!);
  const snap = buildQuietDayFallbackSnapshot(london);
  snap.observedKp = 3.0;
  snap.bzGsmNt = -6.5;
  snap.solarWindSpeedKms = 560;
  snap.southwardBzAlert = true;

  const verdict = evaluateDroneRisk(london, snap, clearCalmDay);
  assert.equal(verdict.status, 'CAUTION');
  assert.ok(verdict.primaryReasons.some((r) => r.code === 'L1_SOUTHWARD_BZ_PRECURSOR'));
});

test('Precision Agriculture RTK returns NO_GO under May 2024 G5 storm fixture', () => {
  const desMoines = buildLocationInfo(REFERENCE_CITIES.find((c) => c.id === 'des-moines')!);
  const g5 = buildMay2024G5StormSnapshot(desMoines);

  const verdict = evaluateAgricultureRtkRisk(desMoines, g5, clearCalmDay);
  assert.equal(verdict.status, 'NO_GO');
  assert.ok(verdict.primaryReasons.some((r) => r.code === 'SEVERE_RTK_IONOSPHERIC_DRIFT'));
});

test('HF Radio distinguishes dayside R3 blackout (NO_GO) vs nightside and includes D-RAP caveat', () => {
  const riyadh = buildLocationInfo(REFERENCE_CITIES.find((c) => c.id === 'riyadh')!);
  const g5 = buildMay2024G5StormSnapshot(riyadh);

  const dayVerdict = evaluateHfRadioRisk(riyadh, g5, clearCalmDay);
  assert.equal(dayVerdict.status, 'NO_GO');
  assert.ok(dayVerdict.primaryReasons.some((r) => r.code === 'R3_PLUS_DAYSIDE_BLACKOUT'));
  assert.ok(
    dayVerdict.scientificCaveats.some((c) => c.en.includes('2.5–4 MHz')),
    'Must include D-RAP 2.5–4 MHz caveat'
  );

  const nightVerdict = evaluateHfRadioRisk(riyadh, g5, clearCalmNight);
  assert.equal(nightVerdict.status, 'CAUTION'); // Kp 9 still degrades F2 layer, but no sunlit D-region R3 blackout
});
