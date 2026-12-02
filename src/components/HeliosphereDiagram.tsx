import type { Language, LocationInfo, SpaceWeatherSnapshot } from '../lib/types';
import { t } from '../lib/i18n';

interface HeliosphereDiagramProps {
  language: Language;
  location: LocationInfo;
  spaceWeather: SpaceWeatherSnapshot;
}

/**
 * Custom non-blue Space-Observatory SVG Diagram:
 * Visualizes the live physical causal chain from the Solar Corona (SDO 171A/304A gold/amber/crimson)
 * -> L1 Lagrange point solar wind & IMF Bz vector + Earth-directed CME shockfront
 * -> Earth magnetosphere bow-shock & dipole field lines (warm bronze/gold/crimson)
 * -> Queried city's IGRF-14 geomagnetic latitude marker.
 */
export function HeliosphereDiagram({
  language,
  location,
  spaceWeather,
}: HeliosphereDiagramProps) {
  const copy = t(language);
  const kp = spaceWeather.observedKp;
  const gScale = spaceWeather.gScale;
  const rScale = spaceWeather.rScale;
  const bz = spaceWeather.bzGsmNt;
  const speed = spaceWeather.solarWindSpeedKms;
  const hasEarthCme = spaceWeather.recentCmes.some((c) => c.isEarthDirected);
  const stormSeverity = kp >= 7 ? 'extreme' : kp >= 4.67 ? 'storm' : 'quiet';

  const magnetColor =
    stormSeverity === 'extreme'
      ? '#EF4444'
      : stormSeverity === 'storm'
      ? '#F59E0B'
      : '#D4A373';

  const sunCoronaIntensity = rScale >= 3 || kp >= 7 ? 1 : rScale >= 1 || kp >= 4 ? 0.72 : 0.45;
  const bzColor = bz != null && bz <= -5 ? '#EF4444' : '#FBBF24';

  // Position city marker on Earth globe (center 640, 128, radius 36) using geomagnetic latitude
  const mlatRad = (Math.max(-85, Math.min(85, location.geomagneticLat)) * Math.PI) / 180;
  const markerX = 640 - Math.cos(mlatRad) * 14;
  const markerY = 128 - Math.sin(mlatRad) * 32;

  // Aurora oval band thickness expands equatorward as Kp grows
  const ovalRadiusY = Math.min(26, 6 + kp * 2.1);

  return (
    <section
      aria-label={copy.heliosphereTitle}
      className="relative overflow-hidden rounded-lg border border-[#2A231C] bg-[#110F0D] solar-starfield"
    >
      {/* Top quiet header row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#241E18] px-5 py-3">
        <h2 className="text-sm font-semibold text-[#F5EFE6]">
          {copy.heliosphereTitle}
        </h2>
        <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-xs text-[#A89B8C]">
          <span>Kp {kp.toFixed(1)}</span>
          <span aria-hidden="true">·</span>
          <span>
            G{spaceWeather.gScale} / R{spaceWeather.rScale} / S{spaceWeather.sScale}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {speed != null ? `${speed} km/s` : '— km/s'}
          </span>
          <span aria-hidden="true">·</span>
          <span className={bz != null && bz <= -5 ? 'text-[#F87171]' : 'text-[#FBBF24]'}>
            Bz {bz != null ? `${bz > 0 ? '+' : ''}${bz.toFixed(1)} nT` : '—'}
          </span>
        </div>
      </div>

      {/* Main SVG Heliocentric Observatory Stage (always LTR coordinate space for physical accuracy) */}
      <div dir="ltr" className="px-3 py-2 sm:px-5">
        <svg
          viewBox="0 0 760 245"
          className="h-auto w-full"
          role="img"
          aria-label={`Sun to Earth space weather telemetry diagram showing Kp ${kp.toFixed(
            1
          )}, solar wind ${speed ?? 'unknown'} km/s, IMF Bz ${bz ?? 'unknown'} nT, and ${
            location.name
          } at ${location.geomagneticLat} degrees geomagnetic latitude.`}
        >
          <defs>
            <radialGradient id="sunCore" cx="42%" cy="48%" r="55%">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="35%" stopColor="#F59E0B" />
              <stop offset="75%" stopColor="#C2410C" />
              <stop offset="100%" stopColor="#7C2D12" />
            </radialGradient>
            <radialGradient id="sunCoronaGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.55 * sunCoronaIntensity} />
              <stop offset="55%" stopColor="#EA580C" stopOpacity={0.2 * sunCoronaIntensity} />
              <stop offset="100%" stopColor="#090807" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="windStream" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.65" />
              <stop offset="60%" stopColor={hasEarthCme ? '#EF4444' : '#D97706'} stopOpacity="0.45" />
              <stop offset="100%" stopColor={magnetColor} stopOpacity="0.15" />
            </linearGradient>
            <radialGradient id="earthBronze" cx="32%" cy="42%" r="68%">
              <stop offset="0%" stopColor="#926C44" />
              <stop offset="52%" stopColor="#3B2E22" />
              <stop offset="100%" stopColor="#14100D" />
            </radialGradient>
          </defs>

          {/* Subtle equatorial orbital grid lines */}
          <line x1="120" y1="128" x2="600" y2="128" stroke="#2B241D" strokeWidth="1" strokeDasharray="3 5" />
          <circle cx="90" cy="128" r="195" fill="none" stroke="#1E1915" strokeWidth="1" />
          <circle cx="90" cy="128" r="345" fill="none" stroke="#1E1915" strokeWidth="1" />

          {/* Solar Corona Halo */}
          <circle cx="72" cy="128" r="108" fill="url(#sunCoronaGlow)" />

          {/* Coronal magnetic prominence loops */}
          <path
            d="M 118 88 C 148 76, 152 114, 128 118"
            fill="none"
            stroke={rScale >= 2 ? '#F87171' : '#FBBF24'}
            strokeWidth={rScale >= 2 ? 2 : 1.3}
            opacity="0.75"
          />
          <path
            d="M 122 146 C 156 154, 146 184, 112 170"
            fill="none"
            stroke="#EA580C"
            strokeWidth="1.4"
            opacity="0.65"
          />

          {/* Sun Disk (SDO Solar Gold/Amber) */}
          <circle cx="72" cy="128" r="56" fill="url(#sunCore)" stroke="#FBBF24" strokeWidth="1.2" strokeOpacity="0.6" />
          {/* Active sunspot region indicator */}
          <circle cx="102" cy="136" r={rScale >= 3 ? 6 : 3.5} fill="#FEF3C7" opacity="0.9" />
          <circle cx="102" cy="136" r={rScale >= 3 ? 12 : 7} fill="none" stroke="#F87171" strokeWidth="1" opacity={rScale >= 1 ? 0.8 : 0.3} />

          {/* Solar Wind Streamlines */}
          {[96, 112, 128, 144, 160].map((y, idx) => (
            <path
              key={y}
              d={`M 134 ${y} Q 340 ${y + (idx - 2) * 3.5} 562 ${128 + (idx - 2) * 20}`}
              fill="none"
              stroke="url(#windStream)"
              strokeWidth={idx === 2 ? 1.8 : 1.1}
              strokeDasharray={stormSeverity === 'extreme' ? '10 4' : '6 6'}
            />
          ))}

          {/* Earth-Directed CME Shockfront Arc (rendered prominently when DONKI reports Earth-directed CME) */}
          {hasEarthCme && (
            <g>
              <path
                d="M 278 60 Q 340 128 278 196"
                fill="none"
                stroke="#EF4444"
                strokeWidth="2.4"
                opacity="0.9"
              />
              <path
                d="M 262 72 Q 318 128 262 184"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.2"
                strokeDasharray="4 4"
                opacity="0.7"
              />
              <text
                x="298"
                y="48"
                textAnchor="middle"
                fill="#FCA5A5"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="600"
              >
                CME SHOCKFRONT
              </text>
            </g>
          )}

          {/* L1 Lagrange Telemetry Node (DSCOVR / ACE) */}
          <g transform="translate(432, 128)">
            <circle r="22" fill="#171411" stroke={bzColor} strokeWidth="1.2" strokeOpacity="0.75" />
            <circle r="4" fill={bzColor} />
            {/* IMF Bz orientation vector arrow */}
            <line
              x1="0"
              y1={bz != null && bz < 0 ? -9 : 9}
              x2="0"
              y2={bz != null && bz < 0 ? 11 : -11}
              stroke={bzColor}
              strokeWidth="1.8"
            />
            <polygon
              points={bz != null && bz < 0 ? '-4,7 4,7 0,14' : '-4,-7 4,-7 0,-14'}
              fill={bzColor}
            />
            <text
              x="0"
              y="-34"
              textAnchor="middle"
              fill="#F5EFE6"
              fontSize="10.5"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="600"
            >
              L1 · 1.5M km
            </text>
            <text
              x="0"
              y="40"
              textAnchor="middle"
              fill={bzColor}
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {bz != null ? `Bz ${bz > 0 ? '+' : ''}${bz.toFixed(1)} nT` : 'Bz —'}
            </text>
            <text
              x="0"
              y="54"
              textAnchor="middle"
              fill="#A89B8C"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {speed != null ? `${speed} km/s` : 'Wind —'}
            </text>
          </g>

          {/* Earth Magnetosphere Bow-Shock & Dipole Field Lines */}
          <g>
            {/* Outer bow shock compressed inward during storms */}
            <path
              d={`M ${stormSeverity === 'extreme' ? 584 : 572} 42 Q ${
                stormSeverity === 'extreme' ? 548 : 530
              } 128 ${stormSeverity === 'extreme' ? 584 : 572} 214`}
              fill="none"
              stroke={magnetColor}
              strokeWidth="2"
              opacity="0.85"
            />
            {/* Closed dipole magnetosphere shells */}
            <ellipse
              cx="648"
              cy="128"
              rx="64"
              ry="72"
              fill="none"
              stroke={magnetColor}
              strokeWidth="1"
              strokeDasharray="3 4"
              opacity="0.55"
            />
            <ellipse
              cx="644"
              cy="128"
              rx="48"
              ry="52"
              fill="none"
              stroke={magnetColor}
              strokeWidth="1.2"
              opacity="0.65"
            />

            {/* Earth Globe (Warm Obsidian/Bronze Terminator — Zero Blue) */}
            <circle
              cx="640"
              cy="128"
              r="36"
              fill="url(#earthBronze)"
              stroke="#7A654F"
              strokeWidth="1.2"
            />
            {/* Northern Auroral Oval Ring */}
            <ellipse
              cx="640"
              cy="97"
              rx={Math.min(28, 12 + kp * 1.6)}
              ry={ovalRadiusY * 0.28}
              fill="none"
              stroke={kp >= 5 ? '#4ADE80' : '#FBBF24'}
              strokeWidth="2"
              opacity={kp >= 3 ? 0.9 : 0.45}
            />
            {/* Magnetic Dipole Axis */}
            <line
              x1="634"
              y1="86"
              x2="646"
              y2="170"
              stroke="#B8ADA0"
              strokeWidth="0.9"
              strokeDasharray="2 3"
              opacity="0.6"
            />

            {/* Queried City IGRF-14 Marker */}
            <circle cx={markerX} cy={markerY} r="4.5" fill="#FBBF24" stroke="#090807" strokeWidth="1.5" />
            <line
              x1={markerX}
              y1={markerY}
              x2="692"
              y2={Math.max(58, Math.min(198, markerY - 10))}
              stroke="#FBBF24"
              strokeWidth="1"
              opacity="0.7"
            />
            <text
              x="696"
              y={Math.max(58, Math.min(198, markerY - 12))}
              fill="#F5EFE6"
              fontSize="10.5"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="600"
            >
              {location.name.slice(0, 14)}
            </text>
            <text
              x="696"
              y={Math.max(71, Math.min(211, markerY + 1))}
              fill="#FBBF24"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              MLat {location.geomagneticLat.toFixed(1)}°
            </text>
          </g>

          {/* Axis Labels */}
          <text
            x="72"
            y="214"
            textAnchor="middle"
            fill="#C7B9A8"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            SUN · {spaceWeather.xrayClass} (R{spaceWeather.rScale})
          </text>
          <text
            x="640"
            y="224"
            textAnchor="middle"
            fill="#C7B9A8"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            EARTH · G{gScale} (Kp {kp.toFixed(1)})
          </text>
        </svg>
      </div>

      {/* Bottom quiet legend line */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#241E18] px-5 py-2.5 text-xs text-[#9C8E7E]">
        <span>
          {spaceWeather.southwardBzAlert ? copy.bzAlertActive : copy.bzNominal}
        </span>
        <span className="font-mono-tabular">
          IGRF-14 · MinKp {location.minKpAurora.toFixed(1)} · OVATION{' '}
          {spaceWeather.ovationProbLocal != null ? `${spaceWeather.ovationProbLocal}%` : '—'}
        </span>
      </div>
    </section>
  );
}
