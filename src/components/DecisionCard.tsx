import { useState } from 'react';
import { ChevronDown, ChevronUp, AlertTriangle, CheckCircle2, XOctagon, ShieldCheck } from 'lucide-react';
import type {
  DecisionReport,
  Language,
  OperationalDomain,
  VerdictStatus,
} from '../lib/types';
import { DOMAIN_LABELS, t, VERDICT_LABELS } from '../lib/i18n';

interface DecisionCardProps {
  report: DecisionReport;
  language: Language;
  onSelectDomain: (domain: OperationalDomain) => void;
  onToggleDrawer?: (isOpen: boolean) => void;
}

const VERDICT_STYLES: Record<
  VerdictStatus,
  {
    surface: string;
    border: string;
    accentText: string;
    headingText: string;
    Icon: typeof CheckCircle2;
  }
> = {
  GO: {
    surface: 'bg-[#0E1B12]',
    border: 'border-[#1E4029]',
    accentText: 'text-[#4ADE80]',
    headingText: 'text-[#DCFCE7]',
    Icon: CheckCircle2,
  },
  CAUTION: {
    surface: 'bg-[#1D150A]',
    border: 'border-[#543711]',
    accentText: 'text-[#FBBF24]',
    headingText: 'text-[#FEF3C7]',
    Icon: AlertTriangle,
  },
  NO_GO: {
    surface: 'bg-[#210E0D]',
    border: 'border-[#5C1F1B]',
    accentText: 'text-[#F87171]',
    headingText: 'text-[#FEE2E2]',
    Icon: XOctagon,
  },
};

const DOMAINS_ORDER: OperationalDomain[] = [
  'drone',
  'agriculture_rtk',
  'hf_radio',
  'aurora',
];

export function DecisionCard({
  report,
  language,
  onSelectDomain,
  onToggleDrawer,
}: DecisionCardProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const copy = t(language);
  const { verdict, location, spaceWeather, localWeather, aiSynthesis, aiError } = report;
  const style = VERDICT_STYLES[verdict.status];
  const StatusIcon = style.Icon;
  const verdictLabel = VERDICT_LABELS[verdict.status][language];

  const displayCity =
    language === 'ar'
      ? location.nameAr ?? location.name
      : location.name;
  const displayCountry =
    language === 'ar'
      ? location.countryAr ?? location.country
      : location.country;

  const stepsToRender =
    aiSynthesis && aiSynthesis.actionableSteps.length > 0
      ? aiSynthesis.actionableSteps
      : verdict.actionableSteps.map((s) => s[language]);

  const executiveText =
    aiSynthesis?.executiveSummary ||
    verdict.primaryReasons.map((r) => r[language]).join(' ');

  return (
    <article
      aria-label={verdictLabel}
      className="rounded-lg border border-[#2C251E] bg-[#13110F] overflow-hidden"
    >
      {/* Cross-Sector Segmented Domain Tabs (Interactive Buttons) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#241E18] px-5 py-3">
        <div
          role="tablist"
          data-tour="domain-tabs"
          aria-label={copy.allDomainsTitle}
          className="flex flex-wrap items-center gap-1.5"
        >
          {DOMAINS_ORDER.map((dom) => {
            const isSelected = report.primaryDomain === dom;
            const domVerdict = report.allDomainVerdicts[dom];
            const domColor =
              domVerdict.status === 'GO'
                ? 'text-[#4ADE80]'
                : domVerdict.status === 'CAUTION'
                ? 'text-[#FBBF24]'
                : 'text-[#F87171]';
            const domGlyph = VERDICT_LABELS[domVerdict.status].glyph;

            return (
              <button
                key={dom}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectDomain(dom)}
                className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] ${
                  isSelected
                    ? 'bg-[#262019] text-[#F5EFE6] border border-[#493B2C]'
                    : 'bg-transparent text-[#A89B8C] border border-transparent hover:bg-[#1B1713] hover:text-[#F5EFE6]'
                }`}
              >
                <span className={`${domColor} inline-block me-1.5`} aria-hidden="true">
                  {domGlyph}
                </span>
                {language === 'ar' ? DOMAIN_LABELS[dom].shortAr : DOMAIN_LABELS[dom].shortEn}
              </button>
            );
          })}
        </div>

        {/* Clean Unboxed Location & Coordinate Metadata */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#9C8E7E]">
          <span className="font-medium text-[#E5DACD]">
            {displayCity}
            {displayCountry ? `, ${displayCountry}` : ''}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            {location.lat.toFixed(2)}°, {location.lon.toFixed(2)}°
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular text-[#FBBF24]">
            MLat {location.geomagneticLat.toFixed(2)}°
          </span>
        </div>
      </div>

      {/* Primary Traffic-Light Verdict Banner */}
      <div className={`border-b ${style.border} ${style.surface} px-6 py-5`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 max-w-3xl">
            <StatusIcon
              className={`mt-0.5 h-7 w-7 shrink-0 ${style.accentText}`}
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-medium text-[#B8ADA0]">
                {DOMAIN_LABELS[report.primaryDomain][language]}
                <span className="mx-2" aria-hidden="true">·</span>
                <span>
                  {aiSynthesis
                    ? `${copy.aiBriefingTitle} (${aiSynthesis.model})`
                    : copy.deterministicOnlyLabel}
                </span>
              </p>
              <h2
                className={`mt-1 text-2xl sm:text-3xl font-bold tracking-tight ${style.headingText}`}
              >
                {verdictLabel}
              </h2>
              <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-[#E9E0D5]">
                {executiveText}
              </p>
            </div>
          </div>

          {/* Deterministic Lock Verification Text (Unboxed) */}
          <div className="flex items-center gap-1.5 text-xs text-[#B8ADA0] shrink-0">
            <ShieldCheck className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
            <span>
              {language === 'ar'
                ? `حكم فيزيائي حتمي · ثقة ${verdict.confidence}`
                : `Deterministic Lock · ${verdict.confidence} Confidence`}
            </span>
          </div>
        </div>

        {/* Early Warning Note (when L1 Southward Bz or Earth-directed CME is active) */}
        {(aiSynthesis?.earlyWarningNote || spaceWeather.southwardBzAlert) && (
          <div className="mt-4 rounded-md border border-[#5C3B10] bg-[#161008]/80 px-4 py-2.5 text-xs sm:text-sm text-[#FDE68A]">
            <span className="font-semibold text-[#FBBF24]">
              {copy.earlyWarningTitle}:{' '}
            </span>
            {aiSynthesis?.earlyWarningNote ||
              (language === 'ar'
                ? `رُصد انعطاف جنوبي للمجال المغناطيسي (Bz = ${spaceWeather.bzGsmNt} nT) مع رياح شمسية سريعة (${spaceWeather.solarWindSpeedKms} كم/ثا) — يُحتمل تصاعد العاصفة خلال 30–90 دقيقة.`
                : `L1 telemetry shows southward Bz (${spaceWeather.bzGsmNt} nT) and fast solar wind (${spaceWeather.solarWindSpeedKms} km/s) — geomagnetic escalation possible within 30–90 min.`)}
          </div>
        )}

        {/* Transparent Gemini API error note if AI synthesis wasn't available */}
        {aiError && !aiSynthesis && (
          <p className="mt-3 text-xs text-[#B8ADA0]">
            {aiError}
          </p>
        )}
      </div>

      {/* 4 Key Tabular-Nums Domain Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 divide-[#241E18] border-b border-[#241E18] bg-[#100E0C]">
        {verdict.keyMetrics.map((metric, idx) => {
          const valColor =
            metric.severity === 'critical'
              ? 'text-[#F87171]'
              : metric.severity === 'warn'
              ? 'text-[#FBBF24]'
              : 'text-[#F5EFE6]';
          return (
            <div
              key={metric.labelEn}
              className={`px-5 py-4 ${
                idx > 0 ? 'lg:border-s lg:border-[#241E18]' : ''
              }`}
            >
              <p className="text-xs text-[#9C8E7E]">
                {language === 'ar' ? metric.labelAr : metric.labelEn}
              </p>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className={`font-mono-tabular text-2xl font-bold ${valColor}`}>
                  {metric.value}
                </span>
                {metric.unit && (
                  <span className="font-mono-tabular text-xs text-[#8B7E70]">
                    {metric.unit}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Actionable Checklist + Physical Basis */}
      <div className="grid gap-6 p-6 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold text-[#F5EFE6]">
            {copy.actionStepsTitle}
          </h3>
          <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#D8CEC2]">
            {stepsToRender.map((step, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="font-mono-tabular text-xs font-semibold text-[#F59E0B] mt-1 shrink-0">
                  0{i + 1}.
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F5EFE6]">
              {copy.primaryReasonsTitle}
            </h3>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#C7B9A8]">
              {verdict.primaryReasons.map((r) => (
                <li key={r.code} className="leading-relaxed">
                  {r[language]}
                </li>
              ))}
            </ul>
          </div>

          {verdict.scientificCaveats.length > 0 && (
            <div className="border-t border-[#241E18] pt-3.5">
              <h4 className="text-xs font-semibold text-[#A89B8C]">
                {copy.caveatsTitle}
              </h4>
              {verdict.scientificCaveats.map((c, idx) => (
                <p key={idx} className="mt-1.5 text-xs leading-relaxed text-[#8E8173]">
                  {c[language]}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Expandable "Behind the Science & Telemetry" Causal Drawer */}
      <div className="border-t border-[#241E18] bg-[#0E0C0A]">
        <button
          type="button"
          data-tour="causal-drawer"
          aria-expanded={drawerOpen}
          onClick={() => {
            const next = !drawerOpen;
            setDrawerOpen(next);
            onToggleDrawer?.(next);
          }}
          className="flex w-full min-h-[44px] items-center justify-between px-6 py-3 text-xs font-medium text-[#D4C5B4] transition-colors hover:bg-[#161310] hover:text-[#FBBF24] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#F59E0B]"
        >
          <span>
            {drawerOpen ? copy.drawerToggleOpen : copy.drawerToggleClosed}
          </span>
          {drawerOpen ? (
            <ChevronUp className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
          )}
        </button>

        {drawerOpen && (
          <div className="border-t border-[#241E18] px-6 py-5 space-y-5">
            {/* Causal Solar Story */}
            {aiSynthesis?.causalSolarStory && (
              <div>
                <h4 className="text-xs font-semibold text-[#FBBF24]">
                  {language === 'ar'
                    ? 'القصة السببية: من الشمس إلى موقعك'
                    : 'Causal Chain: Sun → L1 → Magnetosphere → Local Weather'}
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-[#D8CEC2]">
                  {aiSynthesis.causalSolarStory}
                </p>
              </div>
            )}

            {/* 3-Column Raw Telemetry Provenance */}
            <div className="grid gap-5 md:grid-cols-3 text-xs">
              <div>
                <h4 className="font-semibold text-[#F5EFE6]">
                  {copy.localWeatherTitle}
                </h4>
                <dl className="mt-2 space-y-1.5 text-[#A89B8C] font-mono-tabular">
                  <div className="flex justify-between gap-2">
                    <dt>{language === 'ar' ? 'الغطاء السحابي' : 'Cloud Cover'}</dt>
                    <dd dir="ltr" className="text-[#F5EFE6]">{localWeather.cloudCoverPct}%</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>{language === 'ar' ? 'الرياح / الهبّات' : 'Wind / Gusts'}</dt>
                    <dd dir="ltr" className="text-[#F5EFE6]">
                      {localWeather.windSpeedMs} / {localWeather.windGustsMs} m/s
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>{language === 'ar' ? 'الهطول' : 'Precipitation'}</dt>
                    <dd dir="ltr" className="text-[#F5EFE6]">{localWeather.precipitationMm} mm</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>{language === 'ar' ? 'زاوية الشمس' : 'Solar Elevation'}</dt>
                    <dd dir="ltr" className="text-[#F5EFE6]">
                      {localWeather.solarElevationDeg}° ({localWeather.twilightState})
                    </dd>
                  </div>
                </dl>
              </div>

              <div>
                <h4 className="font-semibold text-[#F5EFE6]">
                  {language === 'ar'
                    ? 'إحداثيات IGRF-14 والمجال المغناطيسي'
                    : 'IGRF-14 & L1 Interplanetary State'}
                </h4>
                <dl className="mt-2 space-y-1.5 text-[#A89B8C] font-mono-tabular">
                  <div className="flex justify-between gap-2">
                    <dt>{language === 'ar' ? 'العرض المغناطيسي' : 'MagLat (IGRF-14)'}</dt>
                    <dd dir="ltr" className="text-[#FBBF24]">{location.geomagneticLat.toFixed(2)}°</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>{language === 'ar' ? 'أدنى Kp للشفق' : 'MinKp Aurora'}</dt>
                    <dd dir="ltr" className="text-[#F5EFE6]">{location.minKpAurora.toFixed(1)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt dir="ltr">L1 IMF Bz / Bt</dt>
                    <dd dir="ltr" className="text-[#F5EFE6]">
                      {spaceWeather.bzGsmNt ?? '—'} / {spaceWeather.btNt ?? '—'} nT
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt dir="ltr">GOES X-Ray / Protons</dt>
                    <dd dir="ltr" className="text-[#F5EFE6]">
                      {spaceWeather.xrayClass} · {spaceWeather.protonFluxPfu ?? '—'} pfu
                    </dd>
                  </div>
                </dl>
              </div>

              <div>
                <h4 className="font-semibold text-[#F5EFE6]">{copy.freshnessTitle}</h4>
                <dl className="mt-2 space-y-1.5 text-[#A89B8C] font-mono-tabular">
                  <div className="flex justify-between gap-2">
                    <dt>Snapshot</dt>
                    <dd dir="ltr" className="text-[#F5EFE6] truncate">
                      {spaceWeather.generatedAtUtc.slice(0, 19).replace('T', ' ')}Z
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>Weather</dt>
                    <dd dir="ltr" className="text-[#F5EFE6] truncate">
                      {localWeather.source}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>{language === 'ar' ? 'المصادر المفقودة' : 'Missing Feeds'}</dt>
                    <dd className={spaceWeather.missingFeeds.length > 0 ? 'text-[#FBBF24]' : 'text-[#4ADE80]'}>
                      {spaceWeather.missingFeeds.length > 0
                        ? spaceWeather.missingFeeds.join(', ')
                        : language === 'ar'
                        ? 'لا يوجد (كاملة)'
                        : 'None (All live)'}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
