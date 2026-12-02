import { HELIOSHIELD_HEADERS, sharedCache } from '../cache';
import type { DonkiCme, DonkiFlare } from '../../src/lib/types';

/**
 * Post-September 30, 2026 verified NASA CCMC DONKI base URL (NO API key required).
 * Legacy api.nasa.gov/DONKI returns 404.
 */
const DONKI_BASE = 'https://ccmc.gsfc.nasa.gov/DONKI-API/get';
const TTL_MS = 30 * 60 * 1000;

function formatDateYmd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

interface RawDonkiLinked {
  activityID?: string;
}

interface RawDonkiFlare {
  flrID?: string;
  beginTime?: string;
  peakTime?: string;
  classType?: string;
  sourceLocation?: string;
  activeRegionNum?: number | null;
  linkedEvents?: RawDonkiLinked[] | null;
}

interface RawDonkiCmeAnalysis {
  speed?: number | null;
  halfAngle?: number | null;
  isMostAccurate?: boolean;
  enlilList?: Array<{
    isEarthGB?: boolean;
    estimatedShockArrivalTime?: string | null;
    impactList?: Array<{ location?: string; arrivalTime?: string }> | null;
  }> | null;
}

interface RawDonkiCme {
  activityID?: string;
  startTime?: string;
  note?: string;
  cmeAnalyses?: RawDonkiCmeAnalysis[] | null;
  linkedEvents?: RawDonkiLinked[] | null;
}

async function fetchDonkiEndpoint<T>(
  endpoint: 'FLR' | 'CME',
  startDate: string,
  endDate: string
): Promise<{ items: T[]; fetchedAtUtc: string } | null> {
  const key = `donki:${endpoint}:${startDate}:${endDate}`;
  const hit = sharedCache.get<T[]>(key);
  if (hit) {
    return { items: hit.value, fetchedAtUtc: hit.cachedAtUtc };
  }

  const url = `${DONKI_BASE}/${endpoint}?startDate=${startDate}&endDate=${endDate}`;
  try {
    const res = await fetch(url, {
      headers: HELIOSHIELD_HEADERS,
      signal: AbortSignal.timeout(8500),
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (!text.trim()) {
      const fetchedAtUtc = sharedCache.set(key, [], TTL_MS);
      return { items: [], fetchedAtUtc };
    }
    const parsed = JSON.parse(text);
    const items = Array.isArray(parsed) ? (parsed as T[]) : [];
    const fetchedAtUtc = sharedCache.set(key, items, TTL_MS);
    return { items, fetchedAtUtc };
  } catch {
    return null;
  }
}

export interface DonkiResult {
  flares: DonkiFlare[];
  cmes: DonkiCme[];
  freshness: Record<string, string>;
  missingFeeds: string[];
}

export async function fetchNasaDonkiEvents(): Promise<DonkiResult> {
  const end = new Date();
  const start = new Date(end.getTime() - 4 * 24 * 60 * 60 * 1000);
  const startDate = formatDateYmd(start);
  const endDate = formatDateYmd(end);

  const [flrRes, cmeRes] = await Promise.all([
    fetchDonkiEndpoint<RawDonkiFlare>('FLR', startDate, endDate),
    fetchDonkiEndpoint<RawDonkiCme>('CME', startDate, endDate),
  ]);

  const freshness: Record<string, string> = {};
  const missingFeeds: string[] = [];

  const flares: DonkiFlare[] = [];
  if (flrRes) {
    freshness.nasa_donki_flr = flrRes.fetchedAtUtc;
    for (const f of flrRes.items.slice(-8).reverse()) {
      flares.push({
        flrId: String(f.flrID ?? 'FLR'),
        beginTime: String(f.beginTime ?? ''),
        peakTime: String(f.peakTime ?? f.beginTime ?? ''),
        classType: String(f.classType ?? 'Unknown'),
        sourceLocation: String(f.sourceLocation ?? 'Solar Disk'),
        activeRegionNum: typeof f.activeRegionNum === 'number' ? f.activeRegionNum : null,
        linkedEvents: Array.isArray(f.linkedEvents)
          ? f.linkedEvents.map((e) => String(e.activityID ?? '')).filter(Boolean)
          : [],
      });
    }
  } else {
    missingFeeds.push('nasa_donki_flr');
  }

  const cmes: DonkiCme[] = [];
  if (cmeRes) {
    freshness.nasa_donki_cme = cmeRes.fetchedAtUtc;
    for (const c of cmeRes.items.slice(-8).reverse()) {
      const analyses = Array.isArray(c.cmeAnalyses) ? c.cmeAnalyses : [];
      const best = analyses.find((a) => a.isMostAccurate) ?? analyses[0];

      let isEarthDirected = false;
      let estimatedArrivalUtc: string | null = null;
      if (best?.enlilList && Array.isArray(best.enlilList)) {
        for (const enlil of best.enlilList) {
          if (enlil.isEarthGB || enlil.estimatedShockArrivalTime) {
            isEarthDirected = true;
            estimatedArrivalUtc = enlil.estimatedShockArrivalTime ?? estimatedArrivalUtc;
          }
          if (Array.isArray(enlil.impactList)) {
            const earthImpact = enlil.impactList.find(
              (imp) => String(imp.location ?? '').toLowerCase() === 'earth'
            );
            if (earthImpact) {
              isEarthDirected = true;
              estimatedArrivalUtc = earthImpact.arrivalTime ?? estimatedArrivalUtc;
            }
          }
        }
      }

      cmes.push({
        activityId: String(c.activityID ?? 'CME'),
        startTime: String(c.startTime ?? ''),
        speedKms: typeof best?.speed === 'number' ? Math.round(best.speed) : null,
        halfAngleDeg: typeof best?.halfAngle === 'number' ? Math.round(best.halfAngle) : null,
        isEarthDirected,
        estimatedArrivalUtc,
        note: String(c.note ?? '').slice(0, 220),
        linkedEvents: Array.isArray(c.linkedEvents)
          ? c.linkedEvents.map((e) => String(e.activityID ?? '')).filter(Boolean)
          : [],
      });
    }
  } else {
    missingFeeds.push('nasa_donki_cme');
  }

  return { flares, cmes, freshness, missingFeeds };
}
