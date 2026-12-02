import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AiSynthesis,
  DomainVerdict,
  Language,
  LocalWeatherSnapshot,
  LocationInfo,
  OperationalDomain,
  SpaceWeatherSnapshot,
} from '../../src/lib/types';
import { REFERENCE_CITIES } from '../../src/lib/physics/fixtures';

export const SYSTEM_PROMPT = `You are HelioShield AI, an expert Space-Weather Operational Decision Agent.
Your mission is to translate verified live solar, geomagnetic, and terrestrial weather telemetry into crystal-clear, actionable, scientifically grounded operational briefings for everyday users (drone pilots, precision farmers, HF radio operators, aurora chasers, students, and the general public).

STRICT CORE RULES (NEVER VIOLATE):
1. ZERO MENTAL PHYSICS OR ARITHMETIC:
   - You are provided with pre-computed, 100% deterministic telemetry and the official GO / CAUTION / NO_GO verdict.
   - NEVER contradict, soften, or override the provided verdict status.
   - NEVER invent, round inconsistently, or hallucinate any measurement not present in the telemetry JSON.
2. CAUSAL STORYTELLING:
   - Write a crisp 2-sentence executive summary leading immediately with the operational outcome.
   - Write a clear, accessible causal solar chain story (Sun DONKI Flare/CME -> L1 Solar Wind Speed & IMF Bz -> Earth Magnetosphere Kp & R/S/G -> User's Local IGRF-14 MagLat & Weather).
   - Provide exactly 3 concrete, practical actionable steps tailored to the user's specific question and domain.
3. EARLY WARNINGS & TRANSPARENCY:
   - If southwardBzAlert is true or NASA DONKI shows an Earth-directed CME, include a focused earlyWarningNote explaining the 1–72 hour risk window. Otherwise set earlyWarningNote to "".
   - Always mention the UTC freshness timestamp and honestly note any feeds listed in missingFeeds (never fabricate missing metrics).
4. LANGUAGE:
   - Respond strictly in the requested language ("ar" = clean, modern Arabic without jargon clutter; "en" = crisp, accessible plain English).`;

export interface ParsedIntent {
  detectedDomain: OperationalDomain | null;
  cityQuery: string | null;
  detectedLanguage: Language;
}

const ARABIC_REGEX = /[\u0600-\u06FF]/;

export function parseQueryIntent(
  query: string,
  fallbackLang: Language = 'ar'
): ParsedIntent {
  const trimmed = query.trim();
  const detectedLanguage: Language = ARABIC_REGEX.test(trimmed)
    ? 'ar'
    : trimmed.length > 0
    ? 'en'
    : fallbackLang;

  const lower = trimmed.toLowerCase();

  // Detect domain deterministically from bilingual keywords
  let detectedDomain: OperationalDomain | null = null;
  if (
    /drone|uav|quadcopter|survey|mapping|lidar|درون|طائرة|مسح|تصوير جوي|طيران/.test(lower)
  ) {
    detectedDomain = 'drone';
  } else if (
    /farm|tractor|rtk|agricult|plant|crop|spray|زراع|جرار|بذر|حصاد|مزرع|توجيه/.test(lower)
  ) {
    detectedDomain = 'agriculture_rtk';
  } else if (
    /radio|hf|shortwave|aviation|maritime|blackout|d-rap|راديو|لاسلكي|اتصال|طيران|ملاحة|بث/.test(
      lower
    )
  ) {
    detectedDomain = 'hf_radio';
  } else if (
    /aurora|northern lights|borealis|skywatch|شفق|قطبي|سماء|الليلة/.test(lower)
  ) {
    detectedDomain = 'aurora';
  }

  // Match known reference cities first (including Arabic inflections / regions like آيوا / Iowa)
  const cityAliases: Array<{ pattern: RegExp; city: string }> = [
    { pattern: /troms[oø]|ترومسو/i, city: 'Tromsø' },
    { pattern: /oslo|أوسلو|اوسلو/i, city: 'Oslo' },
    { pattern: /london|لندن/i, city: 'London' },
    { pattern: /des moines|iowa|دي موين|آيوا|ايوا/i, city: 'Des Moines, Iowa' },
    { pattern: /new york|nyc|نيويورك/i, city: 'New York' },
    { pattern: /aleppo|حلب/i, city: 'Aleppo' },
    { pattern: /riyadh|الرياض|رياض/i, city: 'Riyadh' },
  ];

  for (const alias of cityAliases) {
    if (alias.pattern.test(trimmed)) {
      return { detectedDomain, cityQuery: alias.city, detectedLanguage };
    }
  }

  // Extract generic city mention after prepositions ("in Cairo", "فوق دبي", "في دمشق")
  const enMatch = trimmed.match(/\b(?:in|at|near|over|for)\s+([A-Z][a-zA-Z\s-]{2,28})/i);
  if (enMatch?.[1]) {
    const candidate = enMatch[1]
      .replace(/\b(today|tonight|tomorrow|now|next|hours|days)\b.*$/i, '')
      .trim();
    if (candidate.length >= 2) {
      return { detectedDomain, cityQuery: candidate, detectedLanguage };
    }
  }

  const arMatch = trimmed.match(/(?:في|فوق|بمدينة|بـ)\s+([\u0600-\u06FF]{3,20}(?:\s+[\u0600-\u06FF]{3,16})?)/);
  if (arMatch?.[1]) {
    const candidate = arMatch[1]
      .replace(/(?:اليوم|الليلة|غداً|غدا|خلال|الآن|الساعات|الأيام).*$/, '')
      .trim();
    if (candidate.length >= 2) {
      return { detectedDomain, cityQuery: candidate, detectedLanguage };
    }
  }

  // Check if the query itself is just a city name
  if (trimmed.length >= 2 && trimmed.length <= 32 && trimmed.split(/\s+/).length <= 3) {
    const refDirect = REFERENCE_CITIES.find(
      (c) =>
        c.name.toLowerCase() === lower ||
        c.nameAr === trimmed
    );
    if (refDirect) {
      return { detectedDomain: detectedDomain ?? refDirect.defaultDomain, cityQuery: refDirect.name, detectedLanguage };
    }
    if (!detectedDomain) {
      return { detectedDomain: null, cityQuery: trimmed, detectedLanguage };
    }
  }

  return { detectedDomain, cityQuery: null, detectedLanguage };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey === 'YOUR_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function synthesizeDecisionWithGemini(params: {
  language: Language;
  query: string;
  location: LocationInfo;
  verdict: DomainVerdict;
  spaceWeather: SpaceWeatherSnapshot;
  localWeather: LocalWeatherSnapshot;
}): Promise<{ synthesis: AiSynthesis | null; error: string | null }> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      synthesis: null,
      error:
        params.language === 'ar'
          ? 'مفتاح GEMINI_API_KEY غير مفعّل في الخادم حالياً؛ تم عرض الحكم الفيزيائي الحتمي الموثّق مباشرة.'
          : 'GEMINI_API_KEY is not configured on the server; displaying the verified deterministic physics verdict directly.',
    };
  }

  const model = process.env.HELIOSHIELD_MODEL?.trim() || 'gemini-4-hydrogen';

  const payload = {
    requestedLanguage: params.language,
    userQuery: params.query,
    location: {
      name: params.language === 'ar' ? params.location.nameAr ?? params.location.name : params.location.name,
      country: params.language === 'ar' ? params.location.countryAr ?? params.location.country : params.location.country,
      lat: params.location.lat,
      lon: params.location.lon,
      geomagneticLatIGRF14: params.location.geomagneticLat,
      minKpAurora: params.location.minKpAurora,
    },
    deterministicVerdict: {
      domain: params.verdict.domain,
      lockedStatus: params.verdict.status,
      confidence: params.verdict.confidence,
      reasons: params.verdict.primaryReasons.map((r) =>
        params.language === 'ar' ? r.ar : r.en
      ),
      caveats: params.verdict.scientificCaveats.map((c) =>
        params.language === 'ar' ? c.ar : c.en
      ),
    },
    spaceWeatherTelemetry: {
      mode: params.spaceWeather.mode,
      observedKp: params.spaceWeather.observedKp,
      kpMax24h: params.spaceWeather.kpMax24h,
      kpMax72hForecast: params.spaceWeather.kpMax72hForecast,
      scales: `G${params.spaceWeather.gScale} / R${params.spaceWeather.rScale} / S${params.spaceWeather.sScale}`,
      xrayClass: params.spaceWeather.xrayClass,
      solarWindSpeedKms: params.spaceWeather.solarWindSpeedKms,
      bzGsmNt: params.spaceWeather.bzGsmNt,
      southwardBzAlert: params.spaceWeather.southwardBzAlert,
      ovationProbLocal: params.spaceWeather.ovationProbLocal,
      recentFlares: params.spaceWeather.recentFlares.slice(0, 3).map((f) => ({
        classType: f.classType,
        peakTime: f.peakTime,
        linkedEvents: f.linkedEvents,
      })),
      recentCmes: params.spaceWeather.recentCmes.slice(0, 3).map((c) => ({
        startTime: c.startTime,
        speedKms: c.speedKms,
        isEarthDirected: c.isEarthDirected,
        estimatedArrivalUtc: c.estimatedArrivalUtc,
      })),
      generatedAtUtc: params.spaceWeather.generatedAtUtc,
      missingFeeds: params.spaceWeather.missingFeeds,
    },
    localWeatherTelemetry: {
      cloudCoverPct: params.localWeather.cloudCoverPct,
      windSpeedMs: params.localWeather.windSpeedMs,
      windGustsMs: params.localWeather.windGustsMs,
      precipitationMm: params.localWeather.precipitationMm,
      solarElevationDeg: params.localWeather.solarElevationDeg,
      twilightState: params.localWeather.twilightState,
      source: params.localWeather.source,
    },
  };

  let lastError = 'Unknown Gemini API error';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: `Synthesize an operational decision report in ${
          params.language === 'ar' ? 'Arabic' : 'English'
        } strictly grounded in this verified deterministic telemetry JSON:\n${JSON.stringify(
          payload
        )}`,
        config: {
          systemInstruction: SYSTEM_PROMPT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: {
                type: Type.STRING,
                description:
                  '2 crisp sentences explaining the locked GO/CAUTION/NO_GO decision in plain language.',
              },
              causalSolarStory: {
                type: Type.STRING,
                description:
                  'Concise Sun -> L1 Solar Wind -> Magnetosphere -> Local Weather physical causal chain.',
              },
              actionableSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Exactly 3 concrete operational actions for the user.',
              },
              earlyWarningNote: {
                type: Type.STRING,
                description:
                  '1 sentence early warning if southwardBzAlert or Earth-directed CME is active, otherwise empty string.',
              },
              freshnessNote: {
                type: Type.STRING,
                description:
                  'Brief transparency note citing UTC timestamp and any missing feeds.',
              },
            },
            required: [
              'executiveSummary',
              'causalSolarStory',
              'actionableSteps',
              'earlyWarningNote',
              'freshnessNote',
            ],
          },
        },
      });

      const raw = (response.text ?? '').trim();
      if (!raw) {
        throw new Error('Empty response returned from Gemini model.');
      }
      const parsed = JSON.parse(raw) as {
        executiveSummary: string;
        causalSolarStory: string;
        actionableSteps: string[];
        earlyWarningNote: string;
        freshnessNote: string;
      };

      return {
        synthesis: {
          model,
          executiveSummary: parsed.executiveSummary,
          causalSolarStory: parsed.causalSolarStory,
          actionableSteps: Array.isArray(parsed.actionableSteps)
            ? parsed.actionableSteps.slice(0, 4)
            : [],
          earlyWarningNote: parsed.earlyWarningNote?.trim() || null,
          freshnessNote: parsed.freshnessNote,
        },
        error: null,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      lastError = msg;
      const isTransient =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('UNAVAILABLE');
      if (isTransient && attempt < 2) {
        await sleep(750 * (attempt + 1));
        continue;
      }
      break;
    }
  }

  let friendlyError: string;
  if (lastError.includes('503') || lastError.includes('UNAVAILABLE')) {
    friendlyError =
      params.language === 'ar'
        ? 'خدمة التلخيص الذكي (Gemini) تشهد ضغطاً مؤقتاً حالياً؛ تم عرض الحكم الفيزيائي الحتمي الموثّق بالكامل.'
        : 'Gemini AI synthesis is experiencing temporary high demand; showing the full verified deterministic physics verdict.';
  } else if (lastError.includes('429') || lastError.includes('RESOURCE_EXHAUSTED')) {
    friendlyError =
      params.language === 'ar'
        ? 'تم بلوغ حد الطلبات المؤقت لخدمة Gemini؛ تم عرض الحكم الفيزيائي الحتمي الموثّق.'
        : 'Temporary Gemini rate limit reached; showing the verified deterministic physics verdict.';
  } else if (lastError.includes('403') || lastError.includes('API_KEY_INVALID')) {
    friendlyError =
      params.language === 'ar'
        ? 'يرجى التحقق من مفتاح Gemini في Settings > Secrets؛ تم عرض الحكم الفيزيائي الحتمي الموثّق.'
        : 'Please verify your Gemini API key in Settings > Secrets; showing the verified deterministic physics verdict.';
  } else {
    friendlyError =
      params.language === 'ar'
        ? 'تعذّر توليد التلخيص اللغوي مؤقتاً؛ تم عرض الحكم الفيزيائي الحتمي الموثّق.'
        : 'AI narrative synthesis is temporarily unavailable; showing the verified deterministic physics verdict.';
  }

  return {
    synthesis: null,
    error: friendlyError,
  };
}
