export type Language = 'ar' | 'en';

export type OperationalDomain =
  | 'drone'
  | 'agriculture_rtk'
  | 'hf_radio'
  | 'aurora';

export type VerdictStatus = 'GO' | 'CAUTION' | 'NO_GO';

export type TwilightState =
  | 'day'
  | 'civil_twilight'
  | 'nautical_twilight'
  | 'dark';

export interface LocationInfo {
  name: string;
  nameAr?: string;
  country: string;
  countryAr?: string;
  lat: number;
  lon: number;
  elevationM: number;
  geomagneticLat: number;
  minKpAurora: number;
  timezone?: string;
}

export interface KpDataPoint {
  timeTag: string; // ISO or YYYY-MM-DD HH:mm UTC
  kp: number;
  observed: 'observed' | 'estimated' | 'predicted';
  noaaScale: string | null;
}

export interface SolarWindSample {
  timeTag: string;
  speedKms: number | null;
  densityCm3: number | null;
  bzGsmNt: number | null;
  btNt: number | null;
}

export interface DonkiFlare {
  flrId: string;
  beginTime: string;
  peakTime: string;
  classType: string; // e.g. "X5.8", "M4.2"
  sourceLocation: string;
  activeRegionNum: number | null;
  linkedEvents: string[];
}

export interface DonkiCme {
  activityId: string;
  startTime: string;
  speedKms: number | null;
  halfAngleDeg: number | null;
  isEarthDirected: boolean;
  estimatedArrivalUtc: string | null;
  note: string;
  linkedEvents: string[];
}

export interface SpaceWeatherAlert {
  productId: string;
  issueDatetime: string;
  message: string;
}

export interface SpaceWeatherSnapshot {
  mode: 'live' | 'g5_replay';
  observedKp: number;
  kpMax24h: number;
  kpMax72hForecast: number;
  gScale: number; // 0..5
  rScale: number; // 0..5
  sScale: number; // 0..5
  xrayFluxWm2: number | null;
  xrayClass: string;
  protonFluxPfu: number | null;
  solarWindSpeedKms: number | null;
  solarWindDensityCm3: number | null;
  bzGsmNt: number | null;
  bzMin3hNt: number | null;
  btNt: number | null;
  southwardBzAlert: boolean;
  ovationProbLocal: number | null; // 0..100 for queried location
  kpSeries: KpDataPoint[];
  solarWindSeries: SolarWindSample[];
  recentFlares: DonkiFlare[];
  recentCmes: DonkiCme[];
  activeAlerts: SpaceWeatherAlert[];
  feedFreshnessUtc: Record<string, string>;
  missingFeeds: string[];
  generatedAtUtc: string;
}

export interface LocalWeatherSnapshot {
  cloudCoverPct: number;
  windSpeedMs: number;
  windGustsMs: number;
  precipitationMm: number;
  visibilityM: number;
  isDay: boolean;
  solarElevationDeg: number;
  twilightState: TwilightState;
  temperatureC: number | null;
  fetchedAtUtc: string;
  source: 'open-meteo' | 'replay-fixture' | 'fallback';
}

export interface ReasonItem {
  code: string;
  en: string;
  ar: string;
}

export interface DomainVerdict {
  domain: OperationalDomain;
  status: VerdictStatus;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  primaryReasons: ReasonItem[];
  actionableSteps: { en: string; ar: string }[];
  scientificCaveats: { en: string; ar: string }[];
  keyMetrics: {
    labelEn: string;
    labelAr: string;
    value: string;
    unit?: string;
    severity?: 'normal' | 'warn' | 'critical';
  }[];
}

export interface AiSynthesis {
  model: string;
  executiveSummary: string;
  causalSolarStory: string;
  actionableSteps: string[];
  earlyWarningNote: string | null;
  freshnessNote: string;
}

export interface DecisionReport {
  language: Language;
  query: string;
  location: LocationInfo;
  primaryDomain: OperationalDomain;
  verdict: DomainVerdict;
  allDomainVerdicts: Record<OperationalDomain, DomainVerdict>;
  spaceWeather: SpaceWeatherSnapshot;
  localWeather: LocalWeatherSnapshot;
  aiSynthesis: AiSynthesis | null;
  aiError: string | null;
}

export interface ReferenceCity {
  id: string;
  name: string;
  nameAr: string;
  country: string;
  countryAr: string;
  lat: number;
  lon: number;
  elevationM: number;
  operationalNoteEn: string;
  operationalNoteAr: string;
  defaultDomain: OperationalDomain;
}
