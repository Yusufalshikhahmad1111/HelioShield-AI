import { HELIOSHIELD_HEADERS, sharedCache } from '../cache';
import type { KpDataPoint, SolarWindSample, SpaceWeatherAlert } from '../../src/lib/types';
import {
  computeSouthwardBzAlert,
  kpToGScale,
  lookupOvationProbability,
  protonFluxToSScale,
  xrayFluxToClassLabel,
  xrayFluxToRScale,
} from '../../src/lib/physics/geomagnetic';

const BASE = 'https://services.swpc.noaa.gov';

const TTL = {
  SCALES: 15 * 60 * 1000,
  KP_OBS: 15 * 60 * 1000,
  KP_FORECAST: 30 * 60 * 1000,
  RTSW: 3 * 60 * 1000,
  GOES_XRAY: 3 * 60 * 1000,
  GOES_PROTON: 5 * 60 * 1000,
  OVATION: 15 * 60 * 1000,
  ALERTS: 10 * 60 * 1000,
};

async function fetchJsonCached<T>(
  cacheKey: string,
  url: string,
  ttlMs: number,
  timeoutMs = 8000
): Promise<{ data: T; fetchedAtUtc: string } | null> {
  const hit = sharedCache.get<T>(cacheKey);
  if (hit) {
    return { data: hit.value, fetchedAtUtc: hit.cachedAtUtc };
  }
  try {
    const res = await fetch(url, {
      headers: HELIOSHIELD_HEADERS,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as T;
    const fetchedAtUtc = sharedCache.set(cacheKey, data, ttlMs);
    return { data, fetchedAtUtc };
  } catch {
    return null;
  }
}

function parseNumeric(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export interface NoaaTelemetryResult {
  observedKp: number | null;
  kpMax24h: number | null;
  kpMax72hForecast: number | null;
  gScale: number | null;
  rScale: number | null;
  sScale: number | null;
  xrayFluxWm2: number | null;
  xrayClass: string;
  protonFluxPfu: number | null;
  solarWindSpeedKms: number | null;
  solarWindDensityCm3: number | null;
  bzGsmNt: number | null;
  bzMin3hNt: number | null;
  btNt: number | null;
  southwardBzAlert: boolean;
  ovationProbLocal: number | null;
  kpSeries: KpDataPoint[];
  solarWindSeries: SolarWindSample[];
  activeAlerts: SpaceWeatherAlert[];
  freshness: Record<string, string>;
  missingFeeds: string[];
}

export async function fetchNoaaSwpcSnapshot(
  lat: number,
  lon: number
): Promise<NoaaTelemetryResult> {
  const [
    scalesRes,
    kpObsRes,
    kpFcstRes,
    windRes,
    magRes,
    xrayRes,
    protonRes,
    ovationRes,
    alertsRes,
  ] = await Promise.all([
    fetchJsonCached<Record<string, Record<string, { Scale?: string | number }>>>(
      'noaa:scales',
      `${BASE}/products/noaa-scales.json`,
      TTL.SCALES
    ),
    fetchJsonCached<unknown[]>(
      'noaa:kp_obs',
      `${BASE}/products/noaa-planetary-k-index.json`,
      TTL.KP_OBS
    ),
    fetchJsonCached<unknown[]>(
      'noaa:kp_forecast',
      `${BASE}/products/noaa-planetary-k-index-forecast.json`,
      TTL.KP_FORECAST
    ),
    fetchJsonCached<Record<string, unknown>[]>(
      'noaa:rtsw_wind',
      `${BASE}/json/rtsw/rtsw_wind_1m.json`,
      TTL.RTSW
    ).then((r) =>
      r ??
      fetchJsonCached<unknown[]>(
        'noaa:plasma_fallback',
        `${BASE}/products/solar-wind/plasma-1-day.json`,
        TTL.RTSW
      )
    ),
    fetchJsonCached<Record<string, unknown>[]>(
      'noaa:rtsw_mag',
      `${BASE}/json/rtsw/rtsw_mag_1m.json`,
      TTL.RTSW
    ).then((r) =>
      r ??
      fetchJsonCached<unknown[]>(
        'noaa:mag_fallback',
        `${BASE}/products/solar-wind/mag-1-day.json`,
        TTL.RTSW
      )
    ),
    fetchJsonCached<Array<{ energy?: string; flux?: number; time_tag?: string }>>(
      'noaa:goes_xray',
      `${BASE}/json/goes/primary/xrays-1-day.json`,
      TTL.GOES_XRAY
    ),
    fetchJsonCached<Array<{ energy?: string; flux?: number; time_tag?: string }>>(
      'noaa:goes_proton',
      `${BASE}/json/goes/primary/integral-protons-1-day.json`,
      TTL.GOES_PROTON
    ),
    fetchJsonCached<{ coordinates?: [number, number, number][] }>(
      'noaa:ovation',
      `${BASE}/json/ovation_aurora_latest.json`,
      TTL.OVATION,
      10000
    ),
    fetchJsonCached<Array<{ product_id?: string; issue_datetime?: string; message?: string }>>(
      'noaa:alerts',
      `${BASE}/products/alerts.json`,
      TTL.ALERTS
    ),
  ]);

  const freshness: Record<string, string> = {};
  const missingFeeds: string[] = [];

  // 1. Parse Observed Kp + Forecast Kp
  const kpSeries: KpDataPoint[] = [];
  let observedKp: number | null = null;
  let kpMax24h: number | null = null;
  let kpMax72hForecast: number | null = null;

  if (kpObsRes?.data && Array.isArray(kpObsRes.data)) {
    freshness.noaa_kp = kpObsRes.fetchedAtUtc;
    // Handle both array-of-arrays (legacy) and array-of-objects (modern NOAA JSON)
    const rows = kpObsRes.data.slice(-16);
    const recentObsKps: number[] = [];
    for (const row of rows) {
      let timeTag = '';
      let kpVal: number | null = null;
      if (Array.isArray(row)) {
        if (row[0] === 'time_tag') continue;
        timeTag = String(row[0] ?? '');
        kpVal = parseNumeric(row[1]);
      } else if (row && typeof row === 'object') {
        const obj = row as Record<string, unknown>;
        timeTag = String(obj.time_tag ?? '');
        kpVal = parseNumeric(obj.Kp ?? obj.kp_index ?? obj.kp);
      }
      if (kpVal !== null) {
        recentObsKps.push(kpVal);
        if (kpSeries.length < 8) {
          kpSeries.push({
            timeTag: timeTag.slice(5, 16),
            kp: Number(kpVal.toFixed(2)),
            observed: 'observed',
            noaaScale: kpToGScale(kpVal) > 0 ? `G${kpToGScale(kpVal)}` : null,
          });
        }
      }
    }
    if (recentObsKps.length > 0) {
      observedKp = recentObsKps[recentObsKps.length - 1];
      kpMax24h = Math.max(...recentObsKps.slice(-8));
    }
  } else {
    missingFeeds.push('noaa_kp');
  }

  if (kpFcstRes?.data && Array.isArray(kpFcstRes.data)) {
    freshness.noaa_kp_forecast = kpFcstRes.fetchedAtUtc;
    const predictedKps: number[] = [];
    for (const row of kpFcstRes.data) {
      let timeTag = '';
      let kpVal: number | null = null;
      let statusStr = '';
      let scale: string | null = null;
      if (Array.isArray(row)) {
        if (row[0] === 'time_tag') continue;
        timeTag = String(row[0] ?? '');
        kpVal = parseNumeric(row[1]);
        statusStr = String(row[2] ?? 'predicted').toLowerCase();
        scale = row[3] ? String(row[3]) : null;
      } else if (row && typeof row === 'object') {
        const obj = row as Record<string, unknown>;
        timeTag = String(obj.time_tag ?? '');
        kpVal = parseNumeric(obj.kp ?? obj.Kp);
        statusStr = String(obj.observed ?? 'predicted').toLowerCase();
        scale = obj.noaa_scale ? String(obj.noaa_scale) : null;
      }
      if (kpVal !== null && statusStr !== 'observed') {
        predictedKps.push(kpVal);
        if (kpSeries.length < 18) {
          kpSeries.push({
            timeTag: timeTag.slice(5, 16),
            kp: Number(kpVal.toFixed(2)),
            observed: statusStr === 'estimated' ? 'estimated' : 'predicted',
            noaaScale: scale,
          });
        }
      }
    }
    if (predictedKps.length > 0) {
      kpMax72hForecast = Math.max(...predictedKps);
    }
  } else {
    missingFeeds.push('noaa_kp_forecast');
  }

  // 2. Parse Solar Wind (L1 RTSW plasma + mag)
  let solarWindSpeedKms: number | null = null;
  let solarWindDensityCm3: number | null = null;
  let bzGsmNt: number | null = null;
  let bzMin3hNt: number | null = null;
  let btNt: number | null = null;

  const windSamples: { timeTag: string; speed: number | null; density: number | null }[] = [];
  if (windRes?.data && Array.isArray(windRes.data)) {
    freshness.noaa_rtsw_wind = windRes.fetchedAtUtc;
    const raw = windRes.data as unknown[];
    const tail = raw.slice(-180);
    for (const item of tail) {
      if (Array.isArray(item)) {
        if (item[0] === 'time_tag') continue;
        const density = parseNumeric(item[1]);
        const speed = parseNumeric(item[2]);
        if (speed !== null) {
          windSamples.push({ timeTag: String(item[0]).slice(11, 16), speed, density });
        }
      } else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const speed = parseNumeric(obj.proton_speed ?? obj.speed);
        const density = parseNumeric(obj.proton_density ?? obj.density);
        if (speed !== null) {
          windSamples.push({
            timeTag: String(obj.time_tag ?? '').slice(11, 16),
            speed,
            density,
          });
        }
      }
    }
    if (windSamples.length > 0) {
      const latest = windSamples[windSamples.length - 1];
      solarWindSpeedKms = Number(latest.speed!.toFixed(0));
      solarWindDensityCm3 = latest.density != null ? Number(latest.density.toFixed(1)) : null;
    }
  } else {
    missingFeeds.push('noaa_rtsw_wind');
  }

  const magSamples: { timeTag: string; bz: number | null; bt: number | null }[] = [];
  if (magRes?.data && Array.isArray(magRes.data)) {
    freshness.noaa_rtsw_mag = magRes.fetchedAtUtc;
    const raw = magRes.data as unknown[];
    const tail = raw.slice(-180);
    for (const item of tail) {
      if (Array.isArray(item)) {
        if (item[0] === 'time_tag') continue;
        const bz = parseNumeric(item[3]);
        const bt = parseNumeric(item[6]);
        if (bz !== null) {
          magSamples.push({ timeTag: String(item[0]).slice(11, 16), bz, bt });
        }
      } else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const bz = parseNumeric(obj.bz_gsm ?? obj.bz);
        const bt = parseNumeric(obj.bt);
        if (bz !== null) {
          magSamples.push({
            timeTag: String(obj.time_tag ?? '').slice(11, 16),
            bz,
            bt,
          });
        }
      }
    }
    if (magSamples.length > 0) {
      const latest = magSamples[magSamples.length - 1];
      bzGsmNt = Number(latest.bz!.toFixed(1));
      btNt = latest.bt != null ? Number(latest.bt.toFixed(1)) : null;
      bzMin3hNt = Number(
        Math.min(...magSamples.map((s) => s.bz!).filter(Number.isFinite)).toFixed(1)
      );
    }
  } else {
    missingFeeds.push('noaa_rtsw_mag');
  }

  // Downsample solar wind series to ~12 crisp points across last 3 hours
  const solarWindSeries: SolarWindSample[] = [];
  const sampleCount = 12;
  const maxLen = Math.max(windSamples.length, magSamples.length);
  if (maxLen > 0) {
    for (let i = 0; i < sampleCount; i++) {
      const wIdx = Math.min(
        windSamples.length - 1,
        Math.floor((i / Math.max(1, sampleCount - 1)) * (windSamples.length - 1))
      );
      const mIdx = Math.min(
        magSamples.length - 1,
        Math.floor((i / Math.max(1, sampleCount - 1)) * (magSamples.length - 1))
      );
      const w = windSamples[wIdx];
      const m = magSamples[mIdx];
      if (w || m) {
        solarWindSeries.push({
          timeTag: w?.timeTag || m?.timeTag || '',
          speedKms: w?.speed != null ? Number(w.speed.toFixed(0)) : null,
          densityCm3: w?.density != null ? Number(w.density.toFixed(1)) : null,
          bzGsmNt: m?.bz != null ? Number(m.bz.toFixed(1)) : null,
          btNt: m?.bt != null ? Number(m.bt.toFixed(1)) : null,
        });
      }
    }
  }

  // 3. GOES X-Ray Flux (0.1-0.8 nm long channel)
  let xrayFluxWm2: number | null = null;
  if (xrayRes?.data && Array.isArray(xrayRes.data)) {
    freshness.noaa_goes_xray = xrayRes.fetchedAtUtc;
    const longChannel = xrayRes.data.filter(
      (d) => d.energy === '0.1-0.8nm' && typeof d.flux === 'number'
    );
    if (longChannel.length > 0) {
      xrayFluxWm2 = longChannel[longChannel.length - 1].flux ?? null;
    }
  } else {
    missingFeeds.push('noaa_goes_xray');
  }

  // 4. GOES Integral Protons (>=10 MeV)
  let protonFluxPfu: number | null = null;
  if (protonRes?.data && Array.isArray(protonRes.data)) {
    freshness.noaa_goes_proton = protonRes.fetchedAtUtc;
    const ch10 = protonRes.data.filter(
      (d) => d.energy === '>=10 MeV' && typeof d.flux === 'number'
    );
    if (ch10.length > 0) {
      protonFluxPfu = Number((ch10[ch10.length - 1].flux ?? 0).toFixed(2));
    }
  } else {
    missingFeeds.push('noaa_goes_proton');
  }

  // 5. NOAA Official Scales (fallback to deterministic math if unavailable)
  let gScale = observedKp != null ? kpToGScale(observedKp) : null;
  let rScale = xrayFluxToRScale(xrayFluxWm2);
  let sScale = protonFluxToSScale(protonFluxPfu);

  if (scalesRes?.data && scalesRes.data['0']) {
    freshness.noaa_scales = scalesRes.fetchedAtUtc;
    const current = scalesRes.data['0'];
    const gFromApi = parseNumeric(current.G?.Scale);
    const rFromApi = parseNumeric(current.R?.Scale);
    const sFromApi = parseNumeric(current.S?.Scale);
    if (gFromApi !== null) gScale = Math.max(gScale ?? 0, gFromApi);
    if (rFromApi !== null) rScale = Math.max(rScale, rFromApi);
    if (sFromApi !== null) sScale = Math.max(sScale, sFromApi);
  } else {
    missingFeeds.push('noaa_scales');
  }

  // 6. OVATION Local Aurora Grid Lookup
  let ovationProbLocal: number | null = null;
  if (ovationRes?.data?.coordinates) {
    freshness.noaa_ovation = ovationRes.fetchedAtUtc;
    ovationProbLocal = lookupOvationProbability(ovationRes.data.coordinates, lat, lon);
  } else {
    missingFeeds.push('noaa_ovation');
  }

  // 7. Active Alerts (latest 4)
  const activeAlerts: SpaceWeatherAlert[] = [];
  if (alertsRes?.data && Array.isArray(alertsRes.data)) {
    freshness.noaa_alerts = alertsRes.fetchedAtUtc;
    for (const a of alertsRes.data.slice(0, 4)) {
      if (a.message) {
        activeAlerts.push({
          productId: String(a.product_id ?? 'ALERT'),
          issueDatetime: String(a.issue_datetime ?? ''),
          message: String(a.message).slice(0, 320),
        });
      }
    }
  }

  const southwardBzAlert = computeSouthwardBzAlert(bzGsmNt, bzMin3hNt, solarWindSpeedKms);

  return {
    observedKp,
    kpMax24h,
    kpMax72hForecast,
    gScale,
    rScale,
    sScale,
    xrayFluxWm2,
    xrayClass: xrayFluxToClassLabel(xrayFluxWm2),
    protonFluxPfu,
    solarWindSpeedKms,
    solarWindDensityCm3,
    bzGsmNt,
    bzMin3hNt,
    btNt,
    southwardBzAlert,
    ovationProbLocal,
    kpSeries,
    solarWindSeries,
    activeAlerts,
    freshness,
    missingFeeds,
  };
}
