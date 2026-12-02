import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  DecisionReport,
  Language,
  LocationInfo,
  OperationalDomain,
  SpaceWeatherSnapshot,
} from './src/lib/types';
import {
  buildLocationInfo,
  buildMay2024G5StormSnapshot,
  buildQuietDayFallbackSnapshot,
  buildReplayLocalWeather,
  REFERENCE_CITIES,
} from './src/lib/physics/fixtures';
import {
  computeGeomagneticLatitude,
  computeMinKpForAurora,
  kpToGScale,
} from './src/lib/physics/geomagnetic';
import { evaluateAllDomains } from './src/lib/physics/riskEngines';
import { fetchNoaaSwpcSnapshot } from './server/clients/noaaSwpc';
import { fetchNasaDonkiEvents } from './server/clients/nasaDonki';
import { fetchLocalWeather, geocodeLocation } from './server/clients/openMeteo';
import {
  parseQueryIntent,
  synthesizeDecisionWithGemini,
} from './server/agent/orchestrator';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const VALID_DOMAINS = new Set<OperationalDomain>([
  'drone',
  'agriculture_rtk',
  'hf_radio',
  'aurora',
]);

async function buildLiveSpaceWeatherSnapshot(
  location: LocationInfo
): Promise<SpaceWeatherSnapshot> {
  const [noaa, donki] = await Promise.all([
    fetchNoaaSwpcSnapshot(location.lat, location.lon),
    fetchNasaDonkiEvents(),
  ]);

  const fallback = buildQuietDayFallbackSnapshot(location);
  const allMissing = [...noaa.missingFeeds, ...donki.missingFeeds];
  const observedKp = noaa.observedKp ?? fallback.observedKp;
  const kpMax24h = noaa.kpMax24h ?? Math.max(observedKp, fallback.kpMax24h);
  const kpMax72hForecast = noaa.kpMax72hForecast ?? Math.max(kpMax24h, fallback.kpMax72hForecast);

  return {
    mode: 'live',
    observedKp,
    kpMax24h,
    kpMax72hForecast,
    gScale: noaa.gScale ?? kpToGScale(observedKp),
    rScale: noaa.rScale ?? 0,
    sScale: noaa.sScale ?? 0,
    xrayFluxWm2: noaa.xrayFluxWm2,
    xrayClass: noaa.xrayClass,
    protonFluxPfu: noaa.protonFluxPfu,
    solarWindSpeedKms: noaa.solarWindSpeedKms,
    solarWindDensityCm3: noaa.solarWindDensityCm3,
    bzGsmNt: noaa.bzGsmNt,
    bzMin3hNt: noaa.bzMin3hNt,
    btNt: noaa.btNt,
    southwardBzAlert: noaa.southwardBzAlert,
    ovationProbLocal: noaa.ovationProbLocal,
    kpSeries: noaa.kpSeries.length > 0 ? noaa.kpSeries : fallback.kpSeries,
    solarWindSeries:
      noaa.solarWindSeries.length > 0 ? noaa.solarWindSeries : fallback.solarWindSeries,
    recentFlares: donki.flares,
    recentCmes: donki.cmes,
    activeAlerts: noaa.activeAlerts,
    feedFreshnessUtc: {
      ...noaa.freshness,
      ...donki.freshness,
    },
    missingFeeds: allMissing,
    generatedAtUtc: new Date().toISOString(),
  };
}

function clampCoord(val: unknown, min: number, max: number): number | null {
  const num = Number(val);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'HelioShield AI', timestampUtc: new Date().toISOString() });
  });

  app.get('/api/geocode', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    const lang: Language = req.query.lang === 'ar' ? 'ar' : 'en';
    if (!q) {
      res.json({ results: REFERENCE_CITIES.map(buildLocationInfo) });
      return;
    }
    const results = await geocodeLocation(q, lang);
    res.json({ results });
  });

  app.post('/api/assess', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const query = typeof body.query === 'string' ? body.query.trim().slice(0, 500) : '';
      const requestedLang: Language = body.language === 'en' ? 'en' : 'ar';
      const replayG5 = Boolean(body.replayG5);
      const useAi = body.useAi !== false;

      const parsedIntent = parseQueryIntent(query, requestedLang);
      const effectiveLang: Language = requestedLang;

      // Determine target domain
      let primaryDomain: OperationalDomain = 'drone';
      if (typeof body.domain === 'string' && VALID_DOMAINS.has(body.domain as OperationalDomain)) {
        primaryDomain = body.domain as OperationalDomain;
      } else if (parsedIntent.detectedDomain) {
        primaryDomain = parsedIntent.detectedDomain;
      }

      // Resolve target location cleanly
      let location: LocationInfo | null = null;
      const explicitLat = clampCoord(body.lat, -90, 90);
      const explicitLon = clampCoord(body.lon, -180, 180);

      if (explicitLat !== null && explicitLon !== null && typeof body.cityName === 'string' && body.cityName.trim()) {
        const refCity = REFERENCE_CITIES.find(
          (c) =>
            c.name.toLowerCase() === body.cityName.trim().toLowerCase() ||
            c.nameAr === body.cityName.trim()
        );
        const magLat = computeGeomagneticLatitude(explicitLat, explicitLon);
        location = {
          name: refCity ? refCity.name : body.cityName.trim().slice(0, 60),
          nameAr: refCity?.nameAr ?? (typeof body.cityNameAr === 'string' ? body.cityNameAr.slice(0, 60) : undefined),
          country: refCity?.country ?? (typeof body.country === 'string' ? body.country.slice(0, 60) : ''),
          countryAr: refCity?.countryAr,
          lat: explicitLat,
          lon: explicitLon,
          elevationM: refCity?.elevationM ?? 0,
          geomagneticLat: magLat,
          minKpAurora: computeMinKpForAurora(magLat),
        };
      } else {
        const searchTerm =
          (typeof body.cityName === 'string' && body.cityName.trim()) ||
          parsedIntent.cityQuery ||
          'Aleppo';
        const matches = await geocodeLocation(searchTerm, effectiveLang);
        if (matches.length > 0) {
          location = matches[0];
        } else {
          location = buildLocationInfo(REFERENCE_CITIES.find((c) => c.id === 'aleppo')!);
        }
      }

      // Fetch live telemetry or deterministic May 2024 G5 storm replay
      const [spaceWeather, localWeather] = replayG5
        ? [
            buildMay2024G5StormSnapshot(location),
            buildReplayLocalWeather(location, true),
          ]
        : await Promise.all([
            buildLiveSpaceWeatherSnapshot(location),
            fetchLocalWeather(location),
          ]);

      // Run 100% deterministic risk engines for all 4 domains
      const allDomainVerdicts = evaluateAllDomains(location, spaceWeather, localWeather);
      const verdict = allDomainVerdicts[primaryDomain];

      // Optional server-side Gemini synthesis (only when requested, never overrides verdict)
      let aiSynthesis = null;
      let aiError: string | null = null;
      if (useAi) {
        const synth = await synthesizeDecisionWithGemini({
          language: effectiveLang,
          query:
            query ||
            (effectiveLang === 'ar'
              ? `تقييم حالة ${primaryDomain} في ${location.nameAr ?? location.name}`
              : `Assess ${primaryDomain} conditions in ${location.name}`),
          location,
          verdict,
          spaceWeather,
          localWeather,
        });
        aiSynthesis = synth.synthesis;
        aiError = synth.error;
      }

      const report: DecisionReport = {
        language: effectiveLang,
        query,
        location,
        primaryDomain,
        verdict,
        allDomainVerdicts,
        spaceWeather,
        localWeather,
        aiSynthesis,
        aiError,
      };

      res.json(report);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Internal assessment error';
      res.status(500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HelioShield AI server listening on http://localhost:${PORT}`);
  });
}

createServer();
