import type { TwilightState } from '../types';

/**
 * IGRF-14 centered geomagnetic dipole pole coordinates (epoch ~2025-2026)
 * North geomagnetic pole: 80.8° N, 72.8° W (-72.8° E)
 */
export const IGRF14_POLE_LAT_DEG = 80.8;
export const IGRF14_POLE_LON_DEG = -72.8;

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

/**
 * Compute IGRF-14 centered dipole geomagnetic latitude in degrees [-90, 90].
 * sin(phi_m) = sin(phi)*sin(phi_p) + cos(phi)*cos(phi_p)*cos(lambda - lambda_p)
 */
export function computeGeomagneticLatitude(latDeg: number, lonDeg: number): number {
  const lat = latDeg * DEG_TO_RAD;
  const lon = lonDeg * DEG_TO_RAD;
  const pLat = IGRF14_POLE_LAT_DEG * DEG_TO_RAD;
  const pLon = IGRF14_POLE_LON_DEG * DEG_TO_RAD;

  const sinMlat =
    Math.sin(lat) * Math.sin(pLat) +
    Math.cos(lat) * Math.cos(pLat) * Math.cos(lon - pLon);

  const magLat = Math.asin(clamp(sinMlat, -1, 1)) * RAD_TO_DEG;
  return Number(magLat.toFixed(2));
}

/**
 * Compute empirical NOAA/SWPC minimum Kp required for equatorward horizon aurora visibility.
 * MinKp = max(0.0, min(9.5, (67.0 - |mag_lat|) / 2.2))
 */
export function computeMinKpForAurora(magLatDeg: number): number {
  const absMag = Math.abs(magLatDeg);
  if (absMag >= 67.0) {
    return 0.0;
  }
  const raw = (67.0 - absMag) / 2.2;
  return Number(clamp(raw, 0.0, 9.5).toFixed(1));
}

/**
 * Pure astronomical solar elevation angle (degrees above/below horizon) at a given UTC timestamp.
 * Accurate to within ~0.5° across 1950-2050 without external ephemeris dependencies.
 */
export function computeSolarElevationDeg(
  latDeg: number,
  lonDeg: number,
  utcDate: Date
): number {
  const msPerDay = 86_400_000;
  // Julian date from Unix epoch
  const jd = utcDate.getTime() / msPerDay + 2440587.5;
  const n = jd - 2451545.0; // Days since J2000.0

  // Mean longitude & mean anomaly of the Sun (degrees)
  const meanLon = (280.46 + 0.9856474 * n) % 360;
  const meanAnom = ((357.528 + 0.9856003 * n) % 360) * DEG_TO_RAD;

  // Ecliptic longitude
  const eclipticLon =
    (meanLon + 1.915 * Math.sin(meanAnom) + 0.02 * Math.sin(2 * meanAnom)) *
    DEG_TO_RAD;

  // Obliquity of ecliptic
  const obliquity = (23.439 - 0.0000004 * n) * DEG_TO_RAD;

  // Solar declination
  const sinDec = Math.sin(obliquity) * Math.sin(eclipticLon);
  const dec = Math.asin(clamp(sinDec, -1, 1));

  // Equation of time approximation (minutes)
  const y = Math.tan(obliquity / 2) ** 2;
  const L0 = meanLon * DEG_TO_RAD;
  const eqTimeRad =
    y * Math.sin(2 * L0) -
    2 * 0.016708 * Math.sin(meanAnom) +
    4 * 0.016708 * y * Math.sin(meanAnom) * Math.cos(2 * L0) -
    0.5 * y * y * Math.sin(4 * L0) -
    1.25 * 0.016708 * 0.016708 * Math.sin(2 * meanAnom);
  const eqTimeMin = eqTimeRad * RAD_TO_DEG * 4;

  // True solar time (minutes)
  const utcMinutes =
    utcDate.getUTCHours() * 60 +
    utcDate.getUTCMinutes() +
    utcDate.getUTCSeconds() / 60;
  const trueSolarTimeMin = (utcMinutes + eqTimeMin + 4 * lonDeg + 1440) % 1440;

  // Hour angle (degrees)
  let hourAngleDeg = trueSolarTimeMin / 4 - 180;
  if (hourAngleDeg < -180) hourAngleDeg += 360;
  const hourAngle = hourAngleDeg * DEG_TO_RAD;

  const lat = latDeg * DEG_TO_RAD;
  const sinElev =
    Math.sin(lat) * Math.sin(dec) +
    Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle);

  const elev = Math.asin(clamp(sinElev, -1, 1)) * RAD_TO_DEG;
  return Number(elev.toFixed(1));
}

/**
 * Classify twilight state from solar elevation angle.
 */
export function classifyTwilight(solarElevationDeg: number): TwilightState {
  if (solarElevationDeg > 0) return 'day';
  if (solarElevationDeg > -6) return 'civil_twilight';
  if (solarElevationDeg > -12) return 'nautical_twilight';
  return 'dark';
}

/**
 * NOAA SWPC G-Scale mapping using official minus-third band floors:
 * Kp < 4.67 -> G0
 * 4.67..5.66 (5-) -> G1
 * 5.67..6.66 (6-) -> G2
 * 6.67..7.66 (7-) -> G3
 * 7.67..8.99 (8-..9-) -> G4
 * >= 9.0 -> G5
 */
export function kpToGScale(kp: number): number {
  if (kp >= 9.0) return 5;
  if (kp >= 7.67) return 4;
  if (kp >= 6.67) return 3;
  if (kp >= 5.67) return 2;
  if (kp >= 4.67) return 1;
  return 0;
}

/**
 * NOAA SWPC R-Scale mapping from GOES 0.1-0.8 nm X-ray flux in W/m^2.
 * >= 1e-5 (M1) -> R1; >= 5e-5 (M5) -> R2; >= 1e-4 (X1) -> R3;
 * >= 1e-3 (X10) -> R4; >= 2e-3 (X20) -> R5.
 */
export function xrayFluxToRScale(fluxWm2: number | null | undefined): number {
  if (fluxWm2 == null || !Number.isFinite(fluxWm2) || fluxWm2 < 1e-5) {
    return 0;
  }
  if (fluxWm2 >= 2e-3) return 5;
  if (fluxWm2 >= 1e-3) return 4;
  if (fluxWm2 >= 1e-4) return 3;
  if (fluxWm2 >= 5e-5) return 2;
  return 1;
}

/**
 * Convert GOES 0.1-0.8 nm X-ray flux (W/m^2) into standard solar flare class string (A/B/C/M/X).
 */
export function xrayFluxToClassLabel(fluxWm2: number | null | undefined): string {
  if (fluxWm2 == null || !Number.isFinite(fluxWm2) || fluxWm2 <= 0) {
    return 'N/A';
  }
  if (fluxWm2 >= 1e-4) return `X${(fluxWm2 / 1e-4).toFixed(1)}`;
  if (fluxWm2 >= 1e-5) return `M${(fluxWm2 / 1e-5).toFixed(1)}`;
  if (fluxWm2 >= 1e-6) return `C${(fluxWm2 / 1e-6).toFixed(1)}`;
  if (fluxWm2 >= 1e-7) return `B${(fluxWm2 / 1e-7).toFixed(1)}`;
  return `A${(fluxWm2 / 1e-8).toFixed(1)}`;
}

/**
 * NOAA SWPC S-Scale mapping from GOES >=10 MeV integral proton flux (pfu = p / cm^2 s sr).
 * >= 10 -> S1; >= 100 -> S2; >= 1000 -> S3; >= 10000 -> S4; >= 100000 -> S5.
 */
export function protonFluxToSScale(fluxPfu: number | null | undefined): number {
  if (fluxPfu == null || !Number.isFinite(fluxPfu) || fluxPfu < 10) {
    return 0;
  }
  if (fluxPfu >= 100_000) return 5;
  if (fluxPfu >= 10_000) return 4;
  if (fluxPfu >= 1_000) return 3;
  if (fluxPfu >= 100) return 2;
  return 1;
}

/**
 * L1 Early-Warning Precursor Flag:
 * Triggers when IMF Bz turns sustained southward (<= -5.0 nT or 3h min <= -7.0 nT)
 * coupled with fast solar wind (>= 500 km/s), warning of potential geomagnetic escalation in 30-90 min.
 */
export function computeSouthwardBzAlert(
  bzGsmNt: number | null | undefined,
  bzMin3hNt: number | null | undefined,
  solarWindSpeedKms: number | null | undefined
): boolean {
  if (solarWindSpeedKms == null || solarWindSpeedKms < 500) {
    return false;
  }
  const currentSouthward = bzGsmNt != null && bzGsmNt <= -5.0;
  const recentDeepSouthward = bzMin3hNt != null && bzMin3hNt <= -7.0;
  return currentSouthward || recentDeepSouthward;
}

/**
 * Lookup local aurora probability (0-100) from NOAA OVATION 1°x1° JSON grid.
 * OVATION coordinates are [lon_0_to_359, lat_-90_to_90, probability].
 * Maps WGS84 longitude (-180..180) cleanly to [0..359].
 */
export function lookupOvationProbability(
  coordinates: [number, number, number][] | null | undefined,
  latDeg: number,
  lonDeg: number
): number | null {
  if (!Array.isArray(coordinates) || coordinates.length === 0) {
    return null;
  }
  const targetLat = clamp(Math.round(latDeg), -90, 90);
  const normalizedLon = ((Math.round(lonDeg) % 360) + 360) % 360;

  // Direct match scan (grid is typically 360 * 181 = 65160 points)
  let bestProb: number | null = null;
  let bestDist = Infinity;

  for (let i = 0; i < coordinates.length; i++) {
    const entry = coordinates[i];
    if (!Array.isArray(entry) || entry.length < 3) continue;
    const [gLon, gLat, prob] = entry;
    if (gLon === normalizedLon && gLat === targetLat) {
      return clamp(Math.round(prob), 0, 100);
    }
    const dLat = Math.abs(gLat - targetLat);
    if (dLat > 2) continue;
    const rawDLon = Math.abs(gLon - normalizedLon);
    const dLon = Math.min(rawDLon, 360 - rawDLon);
    const dist = dLat + dLon;
    if (dist < bestDist) {
      bestDist = dist;
      bestProb = prob;
    }
  }

  return bestProb !== null && bestDist <= 3
    ? clamp(Math.round(bestProb), 0, 100)
    : null;
}
