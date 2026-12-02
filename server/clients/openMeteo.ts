import { HELIOSHIELD_HEADERS, sharedCache } from '../cache';
import type { Language, LocalWeatherSnapshot, LocationInfo } from '../../src/lib/types';
import {
  classifyTwilight,
  computeGeomagneticLatitude,
  computeMinKpForAurora,
  computeSolarElevationDeg,
} from '../../src/lib/physics/geomagnetic';
import { buildLocationInfo, buildReplayLocalWeather, REFERENCE_CITIES } from '../../src/lib/physics/fixtures';

const GEOCODE_TTL_MS = 24 * 60 * 60 * 1000;
const WEATHER_TTL_MS = 30 * 60 * 1000;

interface OpenMeteoGeoResult {
  results?: Array<{
    name: string;
    country?: string;
    latitude: number;
    longitude: number;
    elevation?: number;
    timezone?: string;
  }>;
}

interface OpenMeteoWeatherResponse {
  current?: {
    cloud_cover?: number;
    wind_speed_10m?: number;
    wind_gusts_10m?: number;
    precipitation?: number;
    is_day?: number;
    temperature_2m?: number;
  };
  hourly?: {
    visibility?: number[];
  };
}

export async function geocodeLocation(
  query: string,
  language: Language = 'en'
): Promise<LocationInfo[]> {
  const clean = query.trim().slice(0, 80);
  if (!clean) return [];

  // Instant match against reference cities first (handles Arabic and English names reliably)
  const lower = clean.toLowerCase();
  const refMatches = REFERENCE_CITIES.filter(
    (c) =>
      c.name.toLowerCase().includes(lower) ||
      c.nameAr.includes(clean) ||
      c.id === lower
  ).map(buildLocationInfo);

  const cacheKey = `geo:${language}:${lower}`;
  const hit = sharedCache.get<LocationInfo[]>(cacheKey);
  if (hit) {
    return hit.value;
  }

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      clean
    )}&count=5&language=${language}&format=json`;
    const res = await fetch(url, {
      headers: HELIOSHIELD_HEADERS,
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) {
      return refMatches;
    }
    const data = (await res.json()) as OpenMeteoGeoResult;
    const mapped: LocationInfo[] = (data.results ?? []).map((r) => {
      const magLat = computeGeomagneticLatitude(r.latitude, r.longitude);
      return {
        name: r.name,
        country: r.country ?? '',
        lat: Number(r.latitude.toFixed(4)),
        lon: Number(r.longitude.toFixed(4)),
        elevationM: Math.round(r.elevation ?? 0),
        geomagneticLat: magLat,
        minKpAurora: computeMinKpForAurora(magLat),
        timezone: r.timezone,
      };
    });

    const combined = mapped.length > 0 ? mapped : refMatches;
    sharedCache.set(cacheKey, combined, GEOCODE_TTL_MS);
    return combined;
  } catch {
    return refMatches;
  }
}

export async function fetchLocalWeather(
  location: LocationInfo
): Promise<LocalWeatherSnapshot> {
  const latKey = location.lat.toFixed(2);
  const lonKey = location.lon.toFixed(2);
  const cacheKey = `weather:${latKey}:${lonKey}`;

  const hit = sharedCache.get<LocalWeatherSnapshot>(cacheKey);
  if (hit) {
    return hit.value;
  }

  const now = new Date();
  const solarElevationDeg = computeSolarElevationDeg(location.lat, location.lon, now);
  const twilightState = classifyTwilight(solarElevationDeg);

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      String(location.lat)
    )}&longitude=${encodeURIComponent(
      String(location.lon)
    )}&current=cloud_cover,wind_speed_10m,wind_gusts_10m,precipitation,is_day,temperature_2m&hourly=visibility&wind_speed_unit=ms&forecast_days=1&timezone=auto`;

    const res = await fetch(url, {
      headers: HELIOSHIELD_HEADERS,
      signal: AbortSignal.timeout(7500),
    });
    if (!res.ok) {
      return buildReplayLocalWeather(location, false);
    }

    const data = (await res.json()) as OpenMeteoWeatherResponse;
    const cur = data.current ?? {};
    const vis = data.hourly?.visibility?.[0] ?? 20000;

    const snapshot: LocalWeatherSnapshot = {
      cloudCoverPct: Number((cur.cloud_cover ?? 20).toFixed(0)),
      windSpeedMs: Number((cur.wind_speed_10m ?? 3.0).toFixed(1)),
      windGustsMs: Number((cur.wind_gusts_10m ?? cur.wind_speed_10m ?? 4.5).toFixed(1)),
      precipitationMm: Number((cur.precipitation ?? 0).toFixed(1)),
      visibilityM: Math.round(vis),
      isDay: typeof cur.is_day === 'number' ? cur.is_day === 1 : solarElevationDeg > 0,
      solarElevationDeg,
      twilightState,
      temperatureC: typeof cur.temperature_2m === 'number' ? Number(cur.temperature_2m.toFixed(1)) : null,
      fetchedAtUtc: new Date().toISOString(),
      source: 'open-meteo',
    };

    sharedCache.set(cacheKey, snapshot, WEATHER_TTL_MS);
    return snapshot;
  } catch {
    return buildReplayLocalWeather(location, false);
  }
}
