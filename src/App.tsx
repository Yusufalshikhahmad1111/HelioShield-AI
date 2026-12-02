import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Compass, Loader2, MapPin, RotateCcw, Search, Send, Zap } from 'lucide-react';
import type {
  DecisionReport,
  Language,
  LocationInfo,
  OperationalDomain,
} from './lib/types';
import {
  buildLocationInfo,
  buildQuietDayFallbackSnapshot,
  buildReplayLocalWeather,
  REFERENCE_CITIES,
} from './lib/physics/fixtures';
import { evaluateAllDomains } from './lib/physics/riskEngines';
import { PRESET_SCENARIOS, t } from './lib/i18n';
import {
  getTourCopy,
  INITIAL_TOUR_STATE,
  tourReducer,
  type TourActionId,
} from './lib/tour';
import { TopBar } from './components/TopBar';
import { HeliosphereDiagram } from './components/HeliosphereDiagram';
import { DecisionCard } from './components/DecisionCard';
import { TelemetryCharts } from './components/TelemetryCharts';
import { CityMatrix } from './components/CityMatrix';
import { McpSpecsSection } from './components/McpSpecsSection';
import { GuidedTour } from './components/GuidedTour';

function createInitialBootstrapReport(language: Language): DecisionReport {
  const aleppo = buildLocationInfo(REFERENCE_CITIES.find((c) => c.id === 'aleppo')!);
  const spaceWeather = buildQuietDayFallbackSnapshot(aleppo);
  spaceWeather.missingFeeds = [];
  const localWeather = buildReplayLocalWeather(aleppo, false);
  const allDomainVerdicts = evaluateAllDomains(aleppo, spaceWeather, localWeather);
  return {
    language,
    query: PRESET_SCENARIOS[0].queryAr,
    location: aleppo,
    primaryDomain: 'drone',
    verdict: allDomainVerdicts.drone,
    allDomainVerdicts,
    spaceWeather,
    localWeather,
    aiSynthesis: null,
    aiError: null,
  };
}

export default function App() {
  const [language, setLanguage] = useState<Language>('ar');
  const [replayG5, setReplayG5] = useState(false);
  const [query, setQuery] = useState<string>(PRESET_SCENARIOS[0].queryAr);
  const [citySearch, setCitySearch] = useState('');
  const [citySuggestions, setCitySuggestions] = useState<LocationInfo[]>([]);
  const [showCityDropdown, setShowCityDropdown] = useState(false);
  const [report, setReport] = useState<DecisionReport>(() =>
    createInitialBootstrapReport('ar')
  );
  const [isLoading, setIsLoading] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState('decision-console');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [tourState, dispatchTour] = useReducer(tourReducer, INITIAL_TOUR_STATE);

  const requestSeqRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const copy = t(language);
  const tourCopy = getTourCopy(language);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3200);
  }, []);

  const notifyTourAction = useCallback((actionId: TourActionId) => {
    dispatchTour({ type: 'ACTION_PERFORMED', actionId });
  }, []);

  // Optional ?tour=1 query param launcher (respects ?autostart=1 by skipping)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('tour') === '1' && params.get('autostart') !== '1') {
      dispatchTour({ type: 'START' });
    }
  }, []);

  // Scroll-spy keeps TopBar navigation indicator synced with active viewport section
  useEffect(() => {
    const ids = ['decision-console', 'solar-telemetry', 'city-matrix', 'mcp-specs'];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: '-25% 0px -60% 0px', threshold: 0.05 }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  // Keep <html dir and lang> synchronized with language toggle
  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  const runAssessment = useCallback(
    async (opts: {
      queryText?: string;
      cityName?: string;
      cityNameAr?: string;
      country?: string;
      lat?: number;
      lon?: number;
      domain?: OperationalDomain;
      lang?: Language;
      g5Mode?: boolean;
      useAi?: boolean;
    }) => {
      const seq = ++requestSeqRef.current;
      setIsLoading(true);
      setNetworkError(null);

      try {
        const res = await fetch('/api/assess', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: opts.queryText ?? '',
            cityName: opts.cityName,
            cityNameAr: opts.cityNameAr,
            country: opts.country,
            lat: opts.lat,
            lon: opts.lon,
            domain: opts.domain,
            language: opts.lang ?? language,
            replayG5: opts.g5Mode ?? replayG5,
            useAi: opts.useAi !== false,
          }),
        });

        if (!res.ok) {
          const errPayload = await res.json().catch(() => ({}));
          throw new Error(errPayload.error || `HTTP ${res.status}`);
        }

        const data = (await res.json()) as DecisionReport;
        if (seq === requestSeqRef.current) {
          setReport(data);
        }
      } catch (err) {
        if (seq === requestSeqRef.current) {
          const msg = err instanceof Error ? err.message : 'Request failed';
          setNetworkError(
            (opts.lang ?? language) === 'ar'
              ? `تعذّر الاتصال بخادم التحليل: ${msg}`
              : `Assessment request failed: ${msg}`
          );
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
        }
      }
    },
    [language, replayG5]
  );

  // Initial live telemetry fetch on mount (deterministic fast path without blocking initial paint)
  useEffect(() => {
    void runAssessment({
      queryText: PRESET_SCENARIOS[0].queryAr,
      cityName: 'Aleppo',
      lat: 36.2,
      lon: 37.13,
      domain: 'drone',
      lang: 'ar',
      g5Mode: false,
      useAi: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced Open-Meteo city autocomplete search
  useEffect(() => {
    const trimmed = citySearch.trim();
    if (trimmed.length < 2) {
      setCitySuggestions([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/geocode?q=${encodeURIComponent(trimmed)}&lang=${language}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { results?: LocationInfo[] };
        setCitySuggestions(data.results ?? []);
      } catch {
        // Non-fatal autocomplete error
      }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [citySearch, language]);

  const handleToggleLanguage = () => {
    const nextLang: Language = language === 'ar' ? 'en' : 'ar';
    setLanguage(nextLang);
    // Sync query placeholder text if it matches one of the presets
    const matchingPreset = PRESET_SCENARIOS.find(
      (p) => p.queryAr === query || p.queryEn === query
    );
    const nextQuery = matchingPreset
      ? nextLang === 'ar'
        ? matchingPreset.queryAr
        : matchingPreset.queryEn
      : query;
    setQuery(nextQuery);
    void runAssessment({
      queryText: nextQuery,
      cityName: report.location.name,
      lat: report.location.lat,
      lon: report.location.lon,
      domain: report.primaryDomain,
      lang: nextLang,
      g5Mode: replayG5,
      useAi: true,
    });
  };

  const handleModeChange = (nextG5: boolean) => {
    if (nextG5) {
      notifyTourAction('activate_g5_replay');
    }
    if (nextG5 === replayG5) return;
    setReplayG5(nextG5);
    showToast(
      nextG5
        ? language === 'ar'
          ? 'تم تفعيل محاكاة عاصفة مايو 2024 (G5) — Kp = 9.0'
          : 'May 2024 G5 Storm Replay activated — Kp = 9.0'
        : language === 'ar'
        ? 'تمت العودة إلى بيانات الطقس الفضائي الحية'
        : 'Switched back to live space weather telemetry'
    );
    void runAssessment({
      queryText: query,
      cityName: report.location.name,
      lat: report.location.lat,
      lon: report.location.lon,
      domain: report.primaryDomain,
      lang: language,
      g5Mode: nextG5,
      useAi: true,
    });
  };

  const handleSubmitQuery = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    void runAssessment({
      queryText: query.trim(),
      lang: language,
      g5Mode: replayG5,
      useAi: true,
    });
  };

  const handleSelectPreset = (preset: (typeof PRESET_SCENARIOS)[number]) => {
    const q = language === 'ar' ? preset.queryAr : preset.queryEn;
    setQuery(q);
    if (preset.id === 'iowa-rtk') {
      notifyTourAction('select_iowa_preset');
    }
    void runAssessment({
      queryText: q,
      cityName: preset.cityName,
      lat: preset.lat,
      lon: preset.lon,
      domain: preset.domain,
      lang: language,
      g5Mode: replayG5,
      useAi: true,
    });
  };

  const handleSelectDomain = (domain: OperationalDomain) => {
    notifyTourAction('switch_domain_tab');
    setReport((prev) => ({
      ...prev,
      primaryDomain: domain,
      verdict: prev.allDomainVerdicts[domain],
      aiSynthesis: null,
    }));
    void runAssessment({
      queryText:
        language === 'ar'
          ? `تقييم ${domain} في ${report.location.nameAr ?? report.location.name}`
          : `Assess ${domain} operations in ${report.location.name}`,
      cityName: report.location.name,
      lat: report.location.lat,
      lon: report.location.lon,
      domain,
      lang: language,
      g5Mode: replayG5,
      useAi: true,
    });
  };

  const handleSelectCitySuggestion = (loc: LocationInfo) => {
    setCitySearch(loc.name);
    setShowCityDropdown(false);
    const nextQ =
      language === 'ar'
        ? `ما حالة الطقس الفضائي للعمليات في ${loc.nameAr ?? loc.name} الآن؟`
        : `What is the current space weather operational verdict for ${loc.name}?`;
    setQuery(nextQ);
    showToast(
      language === 'ar'
        ? `جارٍ تحليل الطقس الفضائي لمدينة ${loc.nameAr ?? loc.name}...`
        : `Loading space weather assessment for ${loc.name}...`
    );
    void runAssessment({
      queryText: nextQ,
      cityName: loc.name,
      cityNameAr: loc.nameAr,
      country: loc.country,
      lat: loc.lat,
      lon: loc.lon,
      domain: report.primaryDomain,
      lang: language,
      g5Mode: replayG5,
      useAi: true,
    });
  };

  const handleInspectMatrixCity = (city: {
    cityName: string;
    lat: number;
    lon: number;
    domain: OperationalDomain;
  }) => {
    const nextQ =
      language === 'ar'
        ? `فحص حالة ${city.cityName} وفق خط العرض المغناطيسي IGRF-14`
        : `Inspect space weather operations in ${city.cityName} using IGRF-14 geomagnetic latitude`;
    setQuery(nextQ);
    if (city.cityName.toLowerCase().includes('oslo')) {
      notifyTourAction('inspect_oslo_city');
    }
    showToast(
      language === 'ar'
        ? `تم تحميل قياسات ${city.cityName} (IGRF-14)`
        : `Loaded ${city.cityName} IGRF-14 telemetry`
    );
    // Only auto-scroll back to top if the tour isn't advancing straight to Step 6 (MCP below)
    if (tourState.status !== 'active') {
      setActiveSection('decision-console');
      document
        .getElementById('decision-console')
        ?.scrollIntoView({ behavior: 'smooth' });
    }
    void runAssessment({
      queryText: nextQ,
      cityName: city.cityName,
      lat: city.lat,
      lon: city.lon,
      domain: city.domain,
      lang: language,
      g5Mode: replayG5,
      useAi: true,
    });
  };

  const handleNavigate = (sectionId: string) => {
    setActiveSection(sectionId);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar
        language={language}
        onToggleLanguage={handleToggleLanguage}
        activeSection={activeSection}
        onNavigate={handleNavigate}
      />

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-12">
        {/* Section 1: Hero Command & Operational Decision Console */}
        <section id="decision-console" className="scroll-mt-20 space-y-6">
          {/* Workspace Toolbar: Telemetry Mode Switch + Guided Tour Launcher + Quiet Provenance Line */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#241E18] pb-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                role="group"
                aria-label={language === 'ar' ? 'وضع البيانات' : 'Telemetry mode'}
                className="inline-flex items-center rounded-md border border-[#2C241C] bg-[#12100E] p-1"
              >
                <button
                  type="button"
                  aria-pressed={!replayG5}
                  onClick={() => handleModeChange(false)}
                  className={`min-h-[36px] rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    !replayG5
                      ? 'bg-[#2A221A] text-[#FBBF24]'
                      : 'text-[#A89B8C] hover:text-[#F5EFE6]'
                  }`}
                >
                  {copy.modeLive}
                </button>
                <button
                  type="button"
                  data-tour="mode-g5"
                  aria-pressed={replayG5}
                  onClick={() => handleModeChange(true)}
                  className={`min-h-[36px] inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    replayG5
                      ? 'bg-[#451412] text-[#FCA5A5]'
                      : 'text-[#A89B8C] hover:text-[#F5EFE6]'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                  {copy.modeG5}
                </button>
              </div>

              <button
                type="button"
                onClick={() => dispatchTour({ type: 'START' })}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-md border border-[#543711] bg-[#1A130A] px-3.5 py-1.5 text-xs font-semibold text-[#FBBF24] transition-colors hover:border-[#F59E0B] hover:bg-[#241A0D] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
              >
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                {tourCopy.launchBtn}
              </button>
            </div>

            {/* Clean Unboxed Telemetry Metadata */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#9C8E7E] font-mono-tabular">
              <span>NOAA SWPC</span>
              <span aria-hidden="true">·</span>
              <span>NASA CCMC DONKI</span>
              <span aria-hidden="true">·</span>
              <span>Open-Meteo</span>
              <span aria-hidden="true">·</span>
              <span dir="ltr" className="text-[#C7B9A8]">
                {report.spaceWeather.generatedAtUtc.slice(0, 19).replace('T', ' ')} UTC
              </span>
            </div>
          </div>

          {/* Contextual G5 Storm Replay Banner with 1-Click Return to Live Data */}
          {replayG5 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#5C1F1B] bg-[#1E0D0C] px-4 py-2.5 text-xs text-[#FECACA]">
              <span>
                {language === 'ar'
                  ? 'وضع المحاكاة نشط: تستعرض حالياً بيانات عاصفة مايو 2024 التاريخية (G5 Extreme · Kp 9.0 · Bz -38.4 nT).'
                  : 'Replay Mode Active: Viewing historical May 2024 G5 Gannon Superstorm telemetry (Kp 9.0 · Bz -38.4 nT).'}
              </span>
              <button
                type="button"
                onClick={() => handleModeChange(false)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-[#7F2924] bg-[#2D1210] px-3 py-1 text-xs font-semibold text-[#FEE2E2] transition-colors hover:border-[#F59E0B] hover:text-[#FBBF24] whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {language === 'ar' ? 'العودة للبيانات الحية' : 'Return to Live Data'}
              </button>
            </div>
          )}

          {/* Hero Split: Natural Language Command Console + Solar-to-Earth Observatory Diagram */}
          <div className="grid gap-6 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between gap-5 rounded-lg border border-[#2A231C] bg-[#13110F] p-5 sm:p-6">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F5EFE6] leading-tight headline-balance">
                  {copy.heroTitle}
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-[#B8ADA0]">
                  {copy.heroSubtitle}
                </p>
              </div>

              {/* Natural-Language Query Form */}
              <form onSubmit={handleSubmitQuery} className="space-y-3">
                <div>
                  <label htmlFor="helioshield-query" className="sr-only">
                    {copy.queryPlaceholder}
                  </label>
                  <div className="relative">
                    <textarea
                      id="helioshield-query"
                      rows={3}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          if (query.trim() && !isLoading) {
                            void runAssessment({
                              queryText: query.trim(),
                              lang: language,
                              g5Mode: replayG5,
                              useAi: true,
                            });
                          }
                        }
                      }}
                      placeholder={copy.queryPlaceholder}
                      className="w-full resize-none rounded-md border border-[#362C22] bg-[#0C0A09] px-3.5 py-2.5 text-sm leading-relaxed text-[#F5EFE6] placeholder:text-[#786C5F] focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>
                </div>

                {/* City Quick-Search + Primary Submit CTA */}
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <label htmlFor="city-search-input" className="sr-only">
                      {copy.citySearchPlaceholder}
                    </label>
                    <Search
                      className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-[#8B7E70]"
                      aria-hidden="true"
                    />
                    <input
                      id="city-search-input"
                      type="text"
                      value={citySearch}
                      onFocus={() => setShowCityDropdown(true)}
                      onBlur={() => setTimeout(() => setShowCityDropdown(false), 180)}
                      onChange={(e) => {
                        setCitySearch(e.target.value);
                        setShowCityDropdown(true);
                      }}
                      placeholder={copy.citySearchPlaceholder}
                      className="min-h-[42px] w-full rounded-md border border-[#362C22] bg-[#0C0A09] ps-9 pe-3 py-2 text-xs text-[#F5EFE6] placeholder:text-[#786C5F] focus:border-[#F59E0B] focus:outline-none"
                    />

                    {showCityDropdown && citySuggestions.length > 0 && (
                      <ul
                        role="listbox"
                        className="absolute z-30 mt-1 w-full rounded-md border border-[#3B3025] bg-[#161310] py-1 shadow-xl"
                      >
                        {citySuggestions.map((loc, idx) => (
                          <li key={`${loc.name}-${loc.lat}-${idx}`}>
                            <button
                              type="button"
                              onMouseDown={() => handleSelectCitySuggestion(loc)}
                              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-xs text-[#F5EFE6] hover:bg-[#241E18] cursor-pointer"
                            >
                              <span className="inline-flex items-center gap-1.5 truncate">
                                <MapPin className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" aria-hidden="true" />
                                <span className="truncate">
                                  {loc.name}
                                  {loc.country ? `, ${loc.country}` : ''}
                                </span>
                              </span>
                              <span dir="ltr" className="font-mono-tabular text-[11px] text-[#A89B8C] shrink-0">
                                MLat {loc.geomagneticLat.toFixed(1)}°
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || !query.trim()}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-md bg-[#F59E0B] px-5 py-2 text-xs font-bold text-[#090807] transition-colors hover:bg-[#FBBF24] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FEF3C7]"
                  >
                    {isLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {isLoading ? copy.assessingBtn : copy.assessBtn}
                  </button>
                </div>
              </form>

              {/* 4 One-Click Demo Scenario Buttons */}
              <div className="pt-1 border-t border-[#241E18]">
                <p className="text-[11px] font-medium text-[#8B7E70] mb-2">
                  {copy.presetsLabel}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {PRESET_SCENARIOS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      data-tour={`preset-${preset.id}`}
                      onClick={() => handleSelectPreset(preset)}
                      className="min-h-[38px] rounded-md border border-[#2F271F] bg-[#171411] px-3 py-1.5 text-start text-xs font-medium text-[#D8CEC2] transition-colors hover:border-[#F59E0B] hover:text-[#FBBF24] truncate cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
                    >
                      {language === 'ar' ? preset.labelAr : preset.labelEn}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right 7 Columns: Live Non-Blue Heliosphere Observatory SVG */}
            <div className="lg:col-span-7 flex flex-col justify-center">
              <HeliosphereDiagram
                language={language}
                location={report.location}
                spaceWeather={report.spaceWeather}
              />
            </div>
          </div>

          {networkError && (
            <div
              role="alert"
              className="rounded-md border border-[#5C1F1B] bg-[#210E0D] px-4 py-3 text-xs text-[#FCA5A5]"
            >
              {networkError}
            </div>
          )}

          {/* Dominant Focal Anchor: Traffic-Light Decision Card */}
          <DecisionCard
            report={report}
            language={language}
            onSelectDomain={handleSelectDomain}
            onToggleDrawer={(isOpen) => {
              if (isOpen) {
                notifyTourAction('toggle_causal_drawer');
              }
            }}
          />
        </section>

        {/* Section 2: Interactive Single-Axis Space Weather Charts & DONKI Chain */}
        <TelemetryCharts
          language={language}
          spaceWeather={report.spaceWeather}
        />

        {/* Section 3: IGRF-14 Reference City Comparison Matrix */}
        <CityMatrix
          language={language}
          activeLocation={report.location}
          currentKp={report.spaceWeather.observedKp}
          onInspectCity={handleInspectMatrixCity}
        />

        {/* Section 4: FastMCP Configuration & Engineering Spec Docs */}
        <McpSpecsSection
          language={language}
          onCopyMcp={() => {
            notifyTourAction('copy_mcp_config');
            showToast(
              language === 'ar'
                ? 'تم نسخ إعدادات FastMCP بنجاح'
                : 'FastMCP JSON config copied to clipboard'
            );
          }}
          onDownloadSpec={(filename) => {
            showToast(
              language === 'ar'
                ? `تم تحميل ملف المواصفات ${filename}`
                : `Downloaded specification ${filename}`
            );
          }}
        />
      </main>

      {/* Quiet Attribution Footer */}
      <footer className="mt-14 border-t border-[#241E18] bg-[#0B0A08] py-6">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 text-xs text-[#8B7E70]">
          <span>HelioShield AI · {copy.footerAttribution}</span>
          <span className="font-mono-tabular">
            IGRF-14 Dipole · Zero-Hallucination Deterministic Physics
          </span>
        </div>
      </footer>

      {/* Interactive Click-to-Advance Guided Tour Overlay */}
      <GuidedTour
        language={language}
        tourState={tourState}
        onNext={() => dispatchTour({ type: 'NEXT' })}
        onPrev={() => dispatchTour({ type: 'PREV' })}
        onClose={() => dispatchTour({ type: 'CLOSE' })}
        onReturnLive={() => handleModeChange(false)}
      />

      {/* Non-intrusive Operational Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 end-5 z-40 max-w-sm rounded-md border border-[#543711] bg-[#16120E]/95 px-4 py-2.5 text-xs font-medium text-[#FEF3C7] shadow-xl backdrop-blur-sm"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
