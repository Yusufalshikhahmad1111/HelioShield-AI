import type { Language, OperationalDomain, VerdictStatus } from './types';

export interface PresetScenario {
  id: string;
  cityName: string;
  lat: number;
  lon: number;
  domain: OperationalDomain;
  labelAr: string;
  labelEn: string;
  queryAr: string;
  queryEn: string;
}

export const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: 'aleppo-drone',
    cityName: 'Aleppo',
    lat: 36.2,
    lon: 37.13,
    domain: 'drone',
    labelAr: 'درون مساحي · حلب',
    labelEn: 'Survey Drone · Aleppo',
    queryAr: 'هل الجو الفضائي آمن لطيران درون تصوير مساحي في حلب اليوم؟',
    queryEn: 'Is space weather safe for an aerial survey drone flight in Aleppo today?',
  },
  {
    id: 'iowa-rtk',
    cityName: 'Des Moines, Iowa',
    lat: 41.59,
    lon: -93.63,
    domain: 'agriculture_rtk',
    labelAr: 'زراعة RTK-GPS · آيوا',
    labelEn: 'RTK Farming · Iowa',
    queryAr: 'هل ستتأثر جرارات الزراعة الدقيقة RTK-GPS في دي موين بولاية آيوا خلال 72 ساعة؟',
    queryEn: 'Will RTK-GPS precision tractors in Des Moines, Iowa face drift over the next 72 hours?',
  },
  {
    id: 'oslo-aurora',
    cityName: 'Oslo',
    lat: 59.91,
    lon: 10.75,
    domain: 'aurora',
    labelAr: 'رصد الشفق · أوسلو',
    labelEn: 'Aurora Chase · Oslo',
    queryAr: 'هل يمكنني رؤية وتصوير الشفق القطبي الليلة في أوسلو؟',
    queryEn: 'Can I see and photograph the aurora tonight in Oslo?',
  },
  {
    id: 'riyadh-hf',
    cityName: 'Riyadh',
    lat: 24.71,
    lon: 46.68,
    domain: 'hf_radio',
    labelAr: 'اتصالات HF · الرياض',
    labelEn: 'HF Radio · Riyadh',
    queryAr: 'ما حالة انتشار راديو التردد العالي HF والطيران فوق الرياض الآن؟',
    queryEn: 'What is the current HF radio propagation and solar blackout risk over Riyadh?',
  },
];

export const DOMAIN_LABELS: Record<
  OperationalDomain,
  { ar: string; en: string; shortAr: string; shortEn: string }
> = {
  drone: {
    ar: 'طيران الدرون والمسح الجوي',
    en: 'Drone & Aerial Survey',
    shortAr: 'الدرون',
    shortEn: 'Drone',
  },
  agriculture_rtk: {
    ar: 'الزراعة الدقيقة (RTK-GNSS)',
    en: 'Precision Agriculture RTK',
    shortAr: 'الزراعة RTK',
    shortEn: 'Agriculture RTK',
  },
  hf_radio: {
    ar: 'راديو HF والطيران والملاحة',
    en: 'HF Radio & Aviation',
    shortAr: 'راديو HF',
    shortEn: 'HF Radio',
  },
  aurora: {
    ar: 'رصد وتصوير الشفق القطبي',
    en: 'Aurora Visibility',
    shortAr: 'الشفق القطبي',
    shortEn: 'Aurora',
  },
};

export const VERDICT_LABELS: Record<
  VerdictStatus,
  { ar: string; en: string; glyph: string }
> = {
  GO: { ar: 'انطلق — ظروف آمنة', en: 'GO — Nominal Conditions', glyph: '●' },
  CAUTION: { ar: 'توخَّ الحذر — مخاطر محدودة', en: 'CAUTION — Elevated Risk', glyph: '▲' },
  NO_GO: { ar: 'أجّل المهمة الحساسة', en: 'NO-GO — Postpone Mission', glyph: '✖' },
};

export const UI_COPY = {
  ar: {
    navDecision: 'مركز القرار',
    navTelemetry: 'القياس الشمسي',
    navCities: 'مصفوفة المدن',
    navMcp: 'بروتوكول MCP',
    switchLang: 'English',
    heroTitle: 'ترجمة الطقس الفضائي إلى قرار يومي دقيق',
    heroSubtitle:
      'وكيل ذكاء اصطناعي يدمج قياسات NOAA SWPC وانفجارات NASA CCMC DONKI والطقس المحلي عبر محرك فيزيائي حتمي (IGRF-14) يمنع الهلوسة تماماً.',
    modeLive: 'بيانات حية (الآن)',
    modeG5: 'محاكاة عاصفة مايو 2024 (G5)',
    queryPlaceholder:
      'اسأل بلغتك الطبيعية: هل الطيران آمن لدرون مساحي في حلب؟ أو ما خطر RTK في آيوا؟',
    citySearchPlaceholder: 'ابحث عن أي مدينة (حلب، الرياض، أوسلو، القاهرة...)',
    assessBtn: 'تحليل القرار',
    assessingBtn: 'جارٍ التحليل الفيزيائي...',
    presetsLabel: 'سيناريوهات فورية',
    aiBriefingTitle: 'التحليل التشغيلي الموثّق',
    deterministicOnlyLabel: 'حكم المحرك الفيزيائي الحتمي',
    actionStepsTitle: 'خطوات عملية فورية',
    primaryReasonsTitle: 'الأسباب الفيزيائية للقرار',
    caveatsTitle: 'تنبيهات علمية وحدود القياس',
    drawerToggleOpen: 'إخفاء السلسلة السببية وحداثة المصادر',
    drawerToggleClosed: 'عرض السلسلة السببية من الشمس إلى الأرض وحداثة المصادر',
    allDomainsTitle: 'الحكم عبر القطاعات الأربعة لنفس الموقع',
    telemetryTitle: 'القياس اللحظي للطقس الفضائي ونقطة L1',
    telemetrySubtitle:
      'رصد مؤشر Kp الكوكبي وتوقعات 72 ساعة وسرعة الرياح الشمسية والمجال المغناطيسي بين الكواكب IMF Bz وأحداث NASA DONKI.',
    kpChartTitle: 'مؤشر Kp الكوكبي المرصود وتوقعات 3 أيام',
    windChartTitle: 'سرعة الرياح الشمسية في نقطة L1 (كم/ثا)',
    bzChartTitle: 'مركّبة المجال المغناطيسي بين الكواكب IMF Bz (نانوتسلا)',
    donkiTitle: 'سلسلة الأحداث الشمسية — NASA CCMC DONKI (آخر 4 أيام)',
    noDonkiFlares: 'لم تُسجّل توهجات شمسية كبرى في نافذة الأيام الأربعة الأخيرة.',
    noDonkiCmes: 'لا توجد انبعاثات إكليلية (CME) مرصودة في النافذة الحالية.',
    earthDirected: 'متجه نحو الأرض',
    nonEarthDirected: 'مسار جانبي',
    citiesTitle: 'مصفوفة خط العرض المغناطيسي (IGRF-14)',
    citiesSubtitle:
      'لماذا تضلل تنبيهات Kp العالمية المستخدمين؟ قارن بين خط العرض الجغرافي والمغناطيسي والحد الأدنى لـ Kp عبر 7 مدن مرجعية.',
    colCity: 'المدينة',
    colGeoLat: 'العرض الجغرافي',
    colMagLat: 'العرض المغناطيسي (IGRF-14)',
    colMinKp: 'أدنى Kp للشفق',
    colNote: 'الدلالة التشغيلية المحلية',
    colAction: 'فحص',
    inspectCity: 'تحليل',
    mcpTitle: 'خادم FastMCP ومواصفات البنية المفتوحة',
    mcpSubtitle:
      'اربط أدوات HelioShield الفيزيائية الحتمية مباشرة داخل Claude Desktop أو Cursor، أو حمّل ملفات التوثيق الهندسي الأربعة.',
    copyConfig: 'نسخ الإعدادات',
    copied: 'تم النسخ',
    downloadDoc: 'تحميل الملف',
    footerAttribution:
      'مصادر البيانات العلمية الحية: NOAA SWPC · NASA CCMC DONKI (واجهة ما بعد 30 سبتمبر 2026) · Open-Meteo (CC BY 4.0)',
    earlyWarningTitle: 'إنذار مبكر (1–72 ساعة)',
    freshnessTitle: 'حداثة البيانات (UTC)',
    localWeatherTitle: 'الطقس الأرضي المحلي (Open-Meteo)',
    heliosphereTitle: 'المرصد السببي: من الإكليل الشمسي إلى الغلاف المغناطيسي',
    bzAlertActive: 'تنبيه L1 نشط: انعطاف Bz جنوباً مع رياح سريعة',
    bzNominal: 'المجال المغناطيسي Bz ضمن النطاق المستقر',
  },
  en: {
    navDecision: 'Decision',
    navTelemetry: 'Telemetry',
    navCities: 'City Matrix',
    navMcp: 'MCP & Specs',
    switchLang: 'العربية',
    heroTitle: 'Translate live space weather into operational decisions',
    heroSubtitle:
      'An AI decision agent fusing NOAA SWPC telemetry, NASA CCMC DONKI solar eruptions, and local Open-Meteo weather through a 100% deterministic IGRF-14 physics engine.',
    modeLive: 'Live Telemetry',
    modeG5: 'May 2024 G5 Storm Replay',
    queryPlaceholder:
      'Ask naturally: Is it safe to fly a survey drone in Aleppo today? Or check RTK drift in Iowa...',
    citySearchPlaceholder: 'Search any city worldwide (Aleppo, Oslo, Iowa, Riyadh...)',
    assessBtn: 'Run Assessment',
    assessingBtn: 'Computing Physics...',
    presetsLabel: 'One-click scenarios',
    aiBriefingTitle: 'Verified Operational Briefing',
    deterministicOnlyLabel: 'Deterministic Physics Engine Verdict',
    actionStepsTitle: 'Immediate Action Steps',
    primaryReasonsTitle: 'Physical Basis for Verdict',
    caveatsTitle: 'Scientific Caveats & Boundaries',
    drawerToggleOpen: 'Hide causal solar chain & data freshness',
    drawerToggleClosed: 'Inspect Sun-to-Earth causal chain & data freshness',
    allDomainsTitle: 'Cross-Sector Verdicts for This Location',
    telemetryTitle: 'Live Space-Weather & L1 Telemetry',
    telemetrySubtitle:
      'Planetary Kp observed/3-day forecast, DSCOVR/ACE L1 solar wind speed & GSM Bz precursor monitoring, and NASA DONKI eruptions.',
    kpChartTitle: 'Observed & 3-Day Forecast Planetary Kp Index',
    windChartTitle: 'L1 Solar Wind Velocity (km/s)',
    bzChartTitle: 'Interplanetary Magnetic Field IMF Bz (nT)',
    donkiTitle: 'Solar Eruption Chain — NASA CCMC DONKI (Past 4 Days)',
    noDonkiFlares: 'No major solar flares recorded in the past 4-day window.',
    noDonkiCmes: 'No coronal mass ejections recorded in the current window.',
    earthDirected: 'Earth-Directed',
    nonEarthDirected: 'Off-Axis',
    citiesTitle: 'IGRF-14 Geomagnetic Latitude Matrix',
    citiesSubtitle:
      'Why raw global Kp alerts mislead local users: compare geographic vs. IGRF-14 geomagnetic latitude and minimum aurora Kp across 7 reference cities.',
    colCity: 'City',
    colGeoLat: 'Geographic Lat',
    colMagLat: 'Geomagnetic Lat (IGRF-14)',
    colMinKp: 'Min Kp Aurora',
    colNote: 'Local Operational Implication',
    colAction: 'Inspect',
    inspectCity: 'Assess',
    mcpTitle: 'FastMCP Server & Engineering Specs',
    mcpSubtitle:
      'Connect HelioShield deterministic physics tools directly inside Claude Desktop or Cursor, or download the 4 structured project specifications.',
    copyConfig: 'Copy Config',
    copied: 'Copied',
    downloadDoc: 'Download .md',
    footerAttribution:
      'Live scientific telemetry: NOAA SWPC · NASA CCMC DONKI (post-Sept 30, 2026 endpoint) · Open-Meteo (CC BY 4.0)',
    earlyWarningTitle: 'Early Warning Window (1–72h)',
    freshnessTitle: 'Feed Freshness (UTC)',
    localWeatherTitle: 'Local Terrestrial Weather (Open-Meteo)',
    heliosphereTitle: 'Sun-to-Earth Causal Observatory',
    bzAlertActive: 'L1 Precursor Active: Southward Bz + Fast Solar Wind',
    bzNominal: 'Interplanetary Bz within nominal range',
  },
} as const;

export const FASTMCP_CONFIG_SNIPPET = `{
  "mcpServers": {
    "helioshield-ai": {
      "command": "uv",
      "args": [
        "run",
        "--directory",
        "/path/to/helioshield-ai",
        "python",
        "-m",
        "helioshield.mcp_server"
      ],
      "env": {
        "HELIOSHIELD_USER_AGENT": "HelioShield-MCP/1.0"
      }
    }
  }
}`;

export const PROJECT_SPEC_DOCS: Array<{
  filename: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  content: string;
}> = [
  {
    filename: '01_PRD.md',
    titleAr: 'وثيقة متطلبات المنتج',
    titleEn: 'Product Requirements Document',
    summaryAr: 'بيان المعضلة ($500M+ خسائر الزراعة)، الفئات الأربع المستهدفة، ونطاق النسخة الأولى.',
    summaryEn: 'Problem statement ($500M+ RTK losses), 4 target personas, MVP scope & guardrails.',
    content: `# HelioShield AI — Product Requirements Document (PRD)

## 1. Executive Summary
HelioShield AI is a bilingual (Arabic & English) Space-Weather Operational Decision AI Agent & MCP Server solving the Last-Mile Space Weather Gap. It translates live NOAA SWPC, NASA CCMC DONKI, and Open-Meteo telemetry into hallucination-free GO / CAUTION / NO-GO decisions.

## 2. Target Sectors
- Drone & Aerial Mapping Operators (Kp >= 6, gusts >= 12 m/s, precipitation, L1 Bz precursor)
- Precision Agriculture RTK-GNSS (24h/72h G1-G5 storm forecast + Earth-directed DONKI CMEs)
- HF Radio, Aviation & Maritime (Sunlit R1-R5 blackouts, Polar S1-S5 PCA, D-RAP 2.5-4 MHz caveat)
- Aurora Chasers & Astrophotographers (IGRF-14 MagLat, MinKp, solar darkness <= -6 deg, cloud cover)

## 3. Core Guardrails
- Zero LLM mental arithmetic: 100% deterministic physics & risk evaluation.
- Graceful degradation with explicit UTC feed freshness and missing feed reporting.
- Offline May 2024 G5 Gannon Storm replay mode for deterministic demos and regression testing.
`,
  },
  {
    filename: '02_ARCHITECTURE_AND_APIS.md',
    titleAr: 'المعمارية وواجهات البرمجة 2026',
    titleEn: 'Technical Architecture & 2026 APIs',
    summaryAr: 'عناوين NOAA وNASA CCMC DONKI المحدثة بعد سبتمبر 2026 ومعادلات IGRF-14 ومصفوفات القرار.',
    summaryEn: 'Verified 2026 NOAA SWPC, post-Sept 2026 NASA CCMC DONKI, Open-Meteo, and IGRF-14 physics.',
    content: `# HelioShield AI — Technical Architecture & Verified 2026 APIs

## 1. Verified Keyless APIs
- NOAA SWPC: https://services.swpc.noaa.gov/products/noaa-scales.json, noaa-planetary-k-index.json, noaa-planetary-k-index-forecast.json, rtsw_wind_1m.json, rtsw_mag_1m.json, ovation_aurora_latest.json (15m TTL cache)
- NASA CCMC DONKI (post-Sept 30, 2026): https://ccmc.gsfc.nasa.gov/DONKI-API/get/FLR and /CME (NO API key required)
- Open-Meteo Geocoding & Weather: https://geocoding-api.open-meteo.com/v1/search & https://api.open-meteo.com/v1/forecast

## 2. Deterministic Physics (IGRF-14)
- Centered dipole pole (2025-2026): 80.8 deg N, -72.8 deg E
- sin(phi_m) = sin(phi)*sin(phi_p) + cos(phi)*cos(phi_p)*cos(lambda - lambda_p)
- MinKp = clamp((67.0 - |phi_m|) / 2.2, 0.0, 9.5)
- NOAA SWPC G-Scale minus-third floors: G1 >= 4.67, G2 >= 5.67, G3 >= 6.67, G4 >= 7.67, G5 >= 9.0
`,
  },
  {
    filename: '03_AGENT_SYSTEM_PROMPT.md',
    titleAr: 'تعليمات النظام للوكيل الذكي',
    titleEn: 'Production Agent System Prompt',
    summaryAr: 'قواعد الفصل الصارم بين الاستدلال اللغوي والحساب الفيزيائي الحتمي ومنع الهلوسة.',
    summaryEn: 'Strict reasoning-execution separation rules, causal storytelling, and zero-hallucination guardrails.',
    content: `# HelioShield AI — Production System Prompt

You are HelioShield AI, an expert Space-Weather Operational Decision Agent.
1. ZERO MENTAL PHYSICS OR ARITHMETIC: Never compute geomagnetic latitude, scales, or verdicts mentally. Never override a deterministic NO_GO or CAUTION verdict.
2. CAUSAL STORYTELLING: Lead with the traffic-light verdict and 3 concrete actions, followed by the Sun -> L1 Solar Wind -> Magnetosphere -> Local Impact chain.
3. TRANSPARENCY: Always report UTC data freshness and honestly report any missing or empty upstream feeds.
4. CAVEATS: Always include the Drone airspace/NOTAM reminder and HF Radio D-RAP 2.5-4 MHz mid/low-latitude caveat.
`,
  },
  {
    filename: '04_BUILD_PROMPTS.md',
    titleAr: 'دليل البناء والتنفيذ المتسلسل',
    titleEn: 'Step-by-Step Build Prompts',
    summaryAr: 'خطة التنفيذ الهندسية المتكاملة لطبقة البيانات والفيزياء والوكيل وخادم FastMCP.',
    summaryEn: 'End-to-end engineering blueprint covering schemas, async clients, deterministic physics, and FastMCP.',
    content: `# HelioShield AI — Implementation Blueprint

1. Schemas & Config: Strict typed telemetry, location, and DecisionReport models with per-endpoint TTL caching.
2. Async Clients: Concurrent NOAA SWPC, NASA CCMC DONKI (post-Sept 2026 URL), and Open-Meteo clients with May 2024 G5 replay fixtures.
3. Deterministic Physics: IGRF-14 geomagnetic latitude, solar elevation, NOAA G/R/S scales, L1 Bz precursor, and 4 sector risk matrices verified by unit tests.
4. AI Orchestrator & FastMCP: Structured JSON synthesis locked to deterministic verdicts + STDIO/HTTP MCP server export.
`,
  },
];

export function t(lang: Language) {
  return UI_COPY[lang];
}
