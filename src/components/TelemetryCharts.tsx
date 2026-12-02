import { useState } from 'react';
import type { Language, SpaceWeatherSnapshot } from '../lib/types';
import { t } from '../lib/i18n';

interface TelemetryChartsProps {
  language: Language;
  spaceWeather: SpaceWeatherSnapshot;
}

function getKpBarColor(kp: number): string {
  if (kp >= 7.67) return '#DC2626'; // G4-G5 Coronal Crimson
  if (kp >= 5.67) return '#EA580C'; // G2-G3 Molten Orange
  if (kp >= 4.67) return '#F59E0B'; // G1 Solar Amber
  if (kp >= 4.0) return '#D97706';  // Drone Caution Ochre
  return '#78716C';                 // Quiet Warm Stone
}

export function TelemetryCharts({ language, spaceWeather }: TelemetryChartsProps) {
  const copy = t(language);
  const [hoveredKpIdx, setHoveredKpIdx] = useState<number | null>(null);
  const [hoveredWindIdx, setHoveredWindIdx] = useState<number | null>(null);

  const kpData = spaceWeather.kpSeries;
  const windData = spaceWeather.solarWindSeries;
  const activeKp = hoveredKpIdx !== null ? kpData[hoveredKpIdx] : null;
  const activeWind = hoveredWindIdx !== null ? windData[hoveredWindIdx] : null;

  // Build SVG path for L1 Solar Wind Speed (single axis: 250..950 km/s)
  const windMax = Math.max(
    650,
    ...windData.map((d) => d.speedKms ?? 350)
  );
  const windMin = 250;
  const windPoints = windData.map((d, i) => {
    const x = 36 + (i / Math.max(1, windData.length - 1)) * 424;
    const val = d.speedKms ?? 380;
    const norm = (val - windMin) / Math.max(100, windMax - windMin);
    const y = 132 - Math.max(0, Math.min(1, norm)) * 108;
    return { x, y, sample: d };
  });
  const windPolyline = windPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  // Build SVG path for IMF Bz (single axis: -50..+20 or -15..+15 depending on storm)
  const bzVals = windData.map((d) => d.bzGsmNt ?? 0);
  const bzFloor = Math.min(-12, Math.floor(Math.min(...bzVals, 0) / 5) * 5 - 5);
  const bzCeil = Math.max(12, Math.ceil(Math.max(...bzVals, 0) / 5) * 5 + 5);
  const bzToY = (bz: number) => {
    const norm = (bz - bzFloor) / Math.max(10, bzCeil - bzFloor);
    return 132 - Math.max(0, Math.min(1, norm)) * 108;
  };
  const bzZeroY = bzToY(0);
  const bzAlertY = bzToY(-5);
  const bzPoints = windData.map((d, i) => {
    const x = 36 + (i / Math.max(1, windData.length - 1)) * 388;
    const val = d.bzGsmNt ?? 0;
    return { x, y: bzToY(val), sample: d };
  });
  const bzPolyline = bzPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <section id="solar-telemetry" className="scroll-mt-20 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#F5EFE6] headline-balance">
            {copy.telemetryTitle}
          </h2>
          <p className="mt-1 text-sm text-[#A89B8C] max-w-2xl">
            {copy.telemetrySubtitle}
          </p>
        </div>

        {/* NOAA R / S / G Compact Scientific Readout (Zero Pills, always LTR for clean token spacing) */}
        <div
          dir="ltr"
          className="flex items-center gap-4 font-mono-tabular text-xs border border-[#2A231C] bg-[#13110F] rounded-md px-4 py-2.5"
        >
          <div className="flex items-center gap-1.5">
            <span className="text-[#8B7E70]">Geomagnetic</span>
            <span className={spaceWeather.gScale >= 3 ? 'text-[#F87171] font-bold' : spaceWeather.gScale >= 1 ? 'text-[#FBBF24] font-bold' : 'text-[#F5EFE6] font-semibold'}>
              G{spaceWeather.gScale}
            </span>
          </div>
          <span className="text-[#3A3026]" aria-hidden="true">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-[#8B7E70]">Radio</span>
            <span className={spaceWeather.rScale >= 3 ? 'text-[#F87171] font-bold' : spaceWeather.rScale >= 1 ? 'text-[#FBBF24] font-bold' : 'text-[#F5EFE6] font-semibold'}>
              R{spaceWeather.rScale}
            </span>
          </div>
          <span className="text-[#3A3026]" aria-hidden="true">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-[#8B7E70]">Radiation</span>
            <span className={spaceWeather.sScale >= 2 ? 'text-[#F87171] font-bold' : spaceWeather.sScale >= 1 ? 'text-[#FBBF24] font-bold' : 'text-[#F5EFE6] font-semibold'}>
              S{spaceWeather.sScale}
            </span>
          </div>
        </div>
      </div>

      {/* Chart 1: Observed & 3-Day Forecast Kp Index (Full-Width Single-Axis Bar Chart) */}
      <div className="rounded-lg border border-[#2A231C] bg-[#13110F] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F5EFE6]">{copy.kpChartTitle}</h3>
            <p className="text-xs text-[#8B7E70] mt-0.5 font-mono-tabular">
              {activeKp
                ? `${activeKp.timeTag} · Kp ${activeKp.kp.toFixed(2)} (${activeKp.observed}${
                    activeKp.noaaScale ? `, ${activeKp.noaaScale}` : ''
                  })`
                : language === 'ar'
                ? 'مرّر المؤشر فوق الأعمدة لفحص كل نافذة زمنية (3 ساعات) · خط G1 عند 4.67 وخط الخطر للدرون عند 6.0'
                : 'Hover bars to inspect each 3-hour bin · G1 threshold at Kp 4.67 · Drone NO-GO at Kp 6.0'}
            </p>
          </div>
          <div dir="ltr" className="flex items-center gap-3 text-[11px] text-[#9C8E7E] font-mono-tabular">
            <span>G1 (4.67)</span>
            <span aria-hidden="true">·</span>
            <span>Drone Limit (6.0)</span>
            <span aria-hidden="true">·</span>
            <span>G5 (9.0)</span>
          </div>
        </div>

        <div dir="ltr" className="w-full overflow-x-auto">
          <svg
            viewBox="0 0 780 218"
            className="h-auto w-full min-w-[560px]"
            role="img"
            aria-label="Observed and 3-day forecast planetary Kp index bar chart"
          >
            {/* Horizontal Y-Axis grid lines (Kp 0, 3, 6, 9) */}
            {[0, 3, 6, 9].map((tick) => {
              const y = 180 - (tick / 9) * 150;
              return (
                <g key={tick}>
                  <line x1="34" y1={y} x2="664" y2={y} stroke="#241E18" strokeWidth="1" />
                  <text
                    x="26"
                    y={y + 4}
                    textAnchor="end"
                    fill="#8B7E70"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* G1 Minor Storm Reference Line (Kp = 4.67) — label placed cleanly in right margin */}
            <line
              x1="34"
              y1={180 - (4.67 / 9) * 150}
              x2="664"
              y2={180 - (4.67 / 9) * 150}
              stroke="#F59E0B"
              strokeWidth="1"
              strokeDasharray="4 4"
              opacity="0.75"
            />
            <text
              x="672"
              y={180 - (4.67 / 9) * 150 + 3}
              textAnchor="start"
              fill="#FBBF24"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              G1 · Kp 4.67
            </text>

            {/* Drone / Severe Caution Reference Line (Kp = 6.0) — label placed cleanly in right margin */}
            <line
              x1="34"
              y1={180 - (6.0 / 9) * 150}
              x2="664"
              y2={180 - (6.0 / 9) * 150}
              stroke="#EF4444"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.75"
            />
            <text
              x="672"
              y={180 - (6.0 / 9) * 150 + 3}
              textAnchor="start"
              fill="#FCA5A5"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              DRONE · 6.0
            </text>

            {/* Kp Bars confined strictly inside x=38..660 */}
            {kpData.map((point, idx) => {
              const slotW = 620 / Math.max(1, kpData.length);
              const barW = Math.max(12, Math.min(30, slotW - 7));
              const x = 40 + idx * slotW + (slotW - barW) / 2;
              const h = Math.max(4, (Math.min(9, point.kp) / 9) * 150);
              const y = 180 - h;
              const isPredicted = point.observed === 'predicted';
              const isHovered = hoveredKpIdx === idx;
              const shortLabel =
                point.timeTag.length >= 16
                  ? `${point.timeTag.slice(5, 10)} ${point.timeTag.slice(11, 13)}Z`
                  : point.timeTag.slice(0, 10);

              return (
                <g
                  key={`${point.timeTag}-${idx}`}
                  onMouseEnter={() => setHoveredKpIdx(idx)}
                  onMouseLeave={() => setHoveredKpIdx(null)}
                  className="cursor-crosshair"
                >
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    rx="2"
                    fill={getKpBarColor(point.kp)}
                    fillOpacity={isPredicted ? (isHovered ? 0.85 : 0.55) : isHovered ? 1 : 0.9}
                    stroke={isHovered ? '#FEF3C7' : isPredicted ? '#A89B8C' : 'none'}
                    strokeWidth={isHovered ? 1.5 : 0.8}
                    strokeDasharray={isPredicted && !isHovered ? '2 2' : undefined}
                  />
                  {/* Value label above bar */}
                  <text
                    x={x + barW / 2}
                    y={y - 5}
                    textAnchor="middle"
                    fill={isHovered ? '#FEF3C7' : '#C7B9A8'}
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {point.kp.toFixed(1)}
                  </text>
                  {/* X-axis timestamp every 2nd or 3rd bar */}
                  {(idx % (kpData.length > 12 ? 3 : 2) === 0 || kpData.length <= 8) && (
                    <text
                      x={x + barW / 2}
                      y="198"
                      textAnchor="middle"
                      fill="#8B7E70"
                      fontSize="8.8"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {shortLabel}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Chart 2 & 3: Separate Single-Axis L1 Solar Wind Speed & IMF Bz Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Solar Wind Speed */}
        <div className="rounded-lg border border-[#2A231C] bg-[#13110F] p-5">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-[#F5EFE6]">
              {copy.windChartTitle}
            </h3>
            <span dir="ltr" className="font-mono-tabular text-lg font-bold text-[#FBBF24]">
              {activeWind?.speedKms ?? spaceWeather.solarWindSpeedKms ?? '—'}{' '}
              <span className="text-xs font-normal text-[#8B7E70]">km/s</span>
            </span>
          </div>
          <div dir="ltr">
            <svg viewBox="0 0 480 155" className="h-auto w-full" role="img" aria-label="L1 Solar Wind Speed line chart">
              {[300, 500, 700].map((val) => {
                if (val > windMax + 50) return null;
                const y = 132 - ((val - windMin) / Math.max(100, windMax - windMin)) * 108;
                return (
                  <g key={val}>
                    <line
                      x1="36"
                      y1={y}
                      x2="462"
                      y2={y}
                      stroke={val === 500 ? '#D97706' : '#241E18'}
                      strokeWidth="1"
                      strokeDasharray={val === 500 ? '4 4' : undefined}
                    />
                    <text x="30" y={y + 3} textAnchor="end" fill="#8B7E70" fontSize="9" fontFamily="JetBrains Mono, monospace">
                      {val}
                    </text>
                  </g>
                );
              })}
              {windPoints.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="2"
                  points={windPolyline}
                />
              )}
              {windPoints.map((p, idx) => (
                <g
                  key={idx}
                  onMouseEnter={() => setHoveredWindIdx(idx)}
                  onMouseLeave={() => setHoveredWindIdx(null)}
                  className="cursor-crosshair"
                >
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={hoveredWindIdx === idx ? 4.5 : 2.8}
                    fill={hoveredWindIdx === idx ? '#FEF3C7' : '#F59E0B'}
                  />
                  {idx % 2 === 0 && (
                    <text
                      x={p.x}
                      y="148"
                      textAnchor="middle"
                      fill="#8B7E70"
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {p.sample.timeTag}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </div>
        </div>

        {/* IMF Bz GSM */}
        <div className="rounded-lg border border-[#2A231C] bg-[#13110F] p-5">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-[#F5EFE6]">
              {copy.bzChartTitle}
            </h3>
            <span
              dir="ltr"
              className={`font-mono-tabular text-lg font-bold ${
                (activeWind?.bzGsmNt ?? spaceWeather.bzGsmNt ?? 0) <= -5
                  ? 'text-[#F87171]'
                  : 'text-[#F5EFE6]'
              }`}
            >
              {(() => {
                const v = activeWind?.bzGsmNt ?? spaceWeather.bzGsmNt;
                return v != null ? `${v > 0 ? '+' : ''}${v.toFixed(1)}` : '—';
              })()}{' '}
              <span className="text-xs font-normal text-[#8B7E70]">nT</span>
            </span>
          </div>
          <div dir="ltr">
            <svg viewBox="0 0 480 155" className="h-auto w-full" role="img" aria-label="IMF Bz GSM magnetic field line chart">
              {/* Zero line */}
              <line x1="36" y1={bzZeroY} x2="430" y2={bzZeroY} stroke="#3B3128" strokeWidth="1" />
              <text x="30" y={bzZeroY + 3} textAnchor="end" fill="#8B7E70" fontSize="9" fontFamily="JetBrains Mono, monospace">
                0
              </text>

              {/* Floor line so deep storm curves have a clear lower scale */}
              <line x1="36" y1={132} x2="430" y2={132} stroke="#241E18" strokeWidth="1" />
              <text x="30" y={135} textAnchor="end" fill="#8B7E70" fontSize="9" fontFamily="JetBrains Mono, monospace">
                {bzFloor}
              </text>

              {/* Southward alert threshold (-5 nT) — label placed cleanly on right side so it never collides with 0 */}
              <line
                x1="36"
                y1={bzAlertY}
                x2="430"
                y2={bzAlertY}
                stroke="#EF4444"
                strokeWidth="1"
                strokeDasharray="4 4"
                opacity="0.8"
              />
              <text x="436" y={bzAlertY + 3} textAnchor="start" fill="#FCA5A5" fontSize="8.8" fontFamily="JetBrains Mono, monospace">
                -5 nT
              </text>

              {bzPoints.length > 1 && (
                <polyline
                  fill="none"
                  stroke={spaceWeather.southwardBzAlert ? '#EF4444' : '#D4A373'}
                  strokeWidth="2"
                  points={bzPolyline}
                />
              )}
              {bzPoints.map((p, idx) => (
                <g
                  key={idx}
                  onMouseEnter={() => setHoveredWindIdx(idx)}
                  onMouseLeave={() => setHoveredWindIdx(null)}
                  className="cursor-crosshair"
                >
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={hoveredWindIdx === idx ? 4.5 : 2.8}
                    fill={(p.sample.bzGsmNt ?? 0) <= -5 ? '#F87171' : '#FBBF24'}
                  />
                  {idx % 2 === 0 && (
                    <text
                      x={p.x}
                      y="148"
                      textAnchor="middle"
                      fill="#8B7E70"
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {p.sample.timeTag}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </div>
        </div>
      </div>

      {/* NASA CCMC DONKI Causal Solar Events (Flares & CMEs) */}
      <div className="rounded-lg border border-[#2A231C] bg-[#13110F] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#241E18]">
          <h3 className="text-sm font-semibold text-[#F5EFE6]">{copy.donkiTitle}</h3>
          <span className="font-mono-tabular text-xs text-[#8B7E70]">
            ccmc.gsfc.nasa.gov/DONKI-API/get/
          </span>
        </div>

        <div className="mt-4 grid gap-6 md:grid-cols-2">
          {/* Solar Flares */}
          <div>
            <h4 className="text-xs font-semibold text-[#FBBF24] mb-3">
              {language === 'ar' ? 'التوهجات الشمسية (FLR)' : 'Solar Flares (FLR)'}
            </h4>
            {spaceWeather.recentFlares.length === 0 ? (
              <p className="text-xs text-[#8B7E70]">{copy.noDonkiFlares}</p>
            ) : (
              <ul className="divide-y divide-[#241E18]">
                {spaceWeather.recentFlares.slice(0, 4).map((flr) => (
                  <li key={flr.flrId} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular font-bold text-[#F5EFE6]">
                        {flr.classType}
                        {flr.activeRegionNum ? ` · AR${flr.activeRegionNum}` : ''}
                      </span>
                      <span className="font-mono-tabular text-[#8B7E70]">
                        {flr.peakTime.slice(0, 16).replace('T', ' ')} UTC
                      </span>
                    </div>
                    <p className="mt-1 text-[#A89B8C] font-mono-tabular">
                      {flr.sourceLocation}
                      {flr.linkedEvents.length > 0 &&
                        ` · Linked: ${flr.linkedEvents.slice(0, 2).join(', ')}`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Coronal Mass Ejections */}
          <div>
            <h4 className="text-xs font-semibold text-[#FBBF24] mb-3">
              {language === 'ar'
                ? 'الانبعاثات الإكليلية الكتلية (CME)'
                : 'Coronal Mass Ejections (CME)'}
            </h4>
            {spaceWeather.recentCmes.length === 0 ? (
              <p className="text-xs text-[#8B7E70]">{copy.noDonkiCmes}</p>
            ) : (
              <ul className="divide-y divide-[#241E18]">
                {spaceWeather.recentCmes.slice(0, 4).map((cme) => (
                  <li key={cme.activityId} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-semibold ${
                          cme.isEarthDirected ? 'text-[#F87171]' : 'text-[#C7B9A8]'
                        }`}
                      >
                        {cme.isEarthDirected ? copy.earthDirected : copy.nonEarthDirected}
                        {cme.speedKms ? ` · ${cme.speedKms} km/s` : ''}
                      </span>
                      <span className="font-mono-tabular text-[#8B7E70]">
                        {cme.startTime.slice(0, 16).replace('T', ' ')} UTC
                      </span>
                    </div>
                    {cme.estimatedArrivalUtc && (
                      <p className="mt-1 font-mono-tabular text-[#FBBF24]">
                        {language === 'ar' ? 'الوصول التقديري:' : 'Est. Arrival:'}{' '}
                        {cme.estimatedArrivalUtc.slice(0, 16).replace('T', ' ')} UTC
                      </p>
                    )}
                    {cme.note && (
                      <p className="mt-1 text-[#9C8E7E] line-clamp-2">{cme.note}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
