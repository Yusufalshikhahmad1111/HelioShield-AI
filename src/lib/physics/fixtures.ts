import type {
  LocalWeatherSnapshot,
  LocationInfo,
  ReferenceCity,
  SpaceWeatherSnapshot,
} from '../types';
import {
  classifyTwilight,
  computeGeomagneticLatitude,
  computeMinKpForAurora,
  computeSolarElevationDeg,
} from './geomagnetic';

export const REFERENCE_CITIES: ReferenceCity[] = [
  {
    id: 'tromso',
    name: 'Tromsø',
    nameAr: 'ترومسو',
    country: 'Norway',
    countryAr: 'النرويج',
    lat: 69.65,
    lon: 18.96,
    elevationM: 12,
    operationalNoteEn: 'Aurora possible even on quiet geomagnetic days when dark and clear.',
    operationalNoteAr: 'رصد الشفق ممكن حتى في الأيام الهادئة عند توفر الظلام وصفاء السماء.',
    defaultDomain: 'aurora',
  },
  {
    id: 'oslo',
    name: 'Oslo',
    nameAr: 'أوسلو',
    country: 'Norway',
    countryAr: 'النرويج',
    lat: 59.91,
    lon: 10.75,
    elevationM: 23,
    operationalNoteEn: 'Requires moderate activity (Kp ≥ 3.3); clouds and darkness are decisive.',
    operationalNoteAr: 'يتطلب نشاطاً معتدلاً (Kp ≥ 3.3)؛ الغيوم والظلام هما العامل الحاسم.',
    defaultDomain: 'aurora',
  },
  {
    id: 'london',
    name: 'London',
    nameAr: 'لندن',
    country: 'United Kingdom',
    countryAr: 'بريطانيا',
    lat: 51.51,
    lon: -0.13,
    elevationM: 11,
    operationalNoteEn: 'Requires G2+ storm for aurora; survey drone GNSS risks emerge earlier.',
    operationalNoteAr: 'يتطلب عاصفة G2+ للشفق، وتبرز مخاطر الدرون المساحي مبكراً.',
    defaultDomain: 'drone',
  },
  {
    id: 'des-moines',
    name: 'Des Moines, Iowa',
    nameAr: 'دي موين — آيوا',
    country: 'United States',
    countryAr: 'الولايات المتحدة',
    lat: 41.59,
    lon: -93.63,
    elevationM: 291,
    operationalNoteEn: 'High economic exposure for RTK-GPS tractors during strong G3–G5 storms.',
    operationalNoteAr: 'خطر اقتصادي مرتفع على جرارات RTK-GPS أثناء العواصف القوية G3–G5.',
    defaultDomain: 'agriculture_rtk',
  },
  {
    id: 'new-york',
    name: 'New York',
    nameAr: 'نيويورك',
    country: 'United States',
    countryAr: 'الولايات المتحدة',
    lat: 40.71,
    lon: -74.01,
    elevationM: 10,
    operationalNoteEn: 'Higher magnetic latitude than eastern cities at the same geographic latitude.',
    operationalNoteAr: 'خط عرض مغناطيسي أعلى بكثير من نظيراتها الشرقية بنفس خط العرض الجغرافي.',
    defaultDomain: 'drone',
  },
  {
    id: 'aleppo',
    name: 'Aleppo',
    nameAr: 'حلب',
    country: 'Syria',
    countryAr: 'سوريا',
    lat: 36.2,
    lon: 37.13,
    elevationM: 379,
    operationalNoteEn: 'Aurora virtually unreachable; operational priority is drone GNSS and HF radio.',
    operationalNoteAr: 'رؤية الشفق شبه مستحيلة؛ الأولوية التشغيلية هنا لمخاطر الدرون والراديو HF.',
    defaultDomain: 'drone',
  },
  {
    id: 'riyadh',
    name: 'Riyadh',
    nameAr: 'الرياض',
    country: 'Saudi Arabia',
    countryAr: 'السعودية',
    lat: 24.71,
    lon: 46.68,
    elevationM: 612,
    operationalNoteEn: 'Global aurora alerts are misleading here; focus on dayside HF blackouts & GNSS.',
    operationalNoteAr: 'تنبيهات الشفق العالمية مضللة هنا؛ التركيز العملي على تشويش HF وGNSS.',
    defaultDomain: 'hf_radio',
  },
];

export function buildLocationInfo(city: ReferenceCity): LocationInfo {
  const geomagneticLat = computeGeomagneticLatitude(city.lat, city.lon);
  return {
    name: city.name,
    nameAr: city.nameAr,
    country: city.country,
    countryAr: city.countryAr,
    lat: city.lat,
    lon: city.lon,
    elevationM: city.elevationM,
    geomagneticLat,
    minKpAurora: computeMinKpForAurora(geomagneticLat),
  };
}

/**
 * Authentic replay snapshot of the May 10-11, 2024 G5 Gannon Superstorm (AR3664).
 * Includes X-class flares, multiple Earth-directed halo CMEs with linkedEvents,
 * Kp=9.0 (G5), Bz = -38.4 nT, and L1 solar wind speed = 885 km/s.
 */
export function buildMay2024G5StormSnapshot(
  location: LocationInfo
): SpaceWeatherSnapshot {
  // Estimate OVATION local probability during G5 extreme storm by magnetic latitude
  const absMlat = Math.abs(location.geomagneticLat);
  const ovationProbLocal =
    absMlat >= 48
      ? 92
      : absMlat >= 40
      ? 68
      : absMlat >= 34
      ? 24
      : absMlat >= 28
      ? 8
      : 2;

  return {
    mode: 'g5_replay',
    observedKp: 9.0,
    kpMax24h: 9.0,
    kpMax72hForecast: 8.33,
    gScale: 5,
    rScale: 3,
    sScale: 2,
    xrayFluxWm2: 5.8e-4,
    xrayClass: 'X5.8',
    protonFluxPfu: 207,
    solarWindSpeedKms: 885,
    solarWindDensityCm3: 24.6,
    bzGsmNt: -38.4,
    bzMin3hNt: -46.2,
    btNt: 58.1,
    southwardBzAlert: true,
    ovationProbLocal,
    kpSeries: [
      { timeTag: '2024-05-10 09:00 UTC', kp: 3.67, observed: 'observed', noaaScale: null },
      { timeTag: '2024-05-10 12:00 UTC', kp: 4.33, observed: 'observed', noaaScale: null },
      { timeTag: '2024-05-10 15:00 UTC', kp: 5.33, observed: 'observed', noaaScale: 'G1' },
      { timeTag: '2024-05-10 18:00 UTC', kp: 8.0, observed: 'observed', noaaScale: 'G4' },
      { timeTag: '2024-05-10 21:00 UTC', kp: 8.67, observed: 'observed', noaaScale: 'G4' },
      { timeTag: '2024-05-11 00:00 UTC', kp: 9.0, observed: 'observed', noaaScale: 'G5' },
      { timeTag: '2024-05-11 03:00 UTC', kp: 9.0, observed: 'observed', noaaScale: 'G5' },
      { timeTag: '2024-05-11 06:00 UTC', kp: 8.33, observed: 'observed', noaaScale: 'G4' },
      { timeTag: '2024-05-11 09:00 UTC', kp: 9.0, observed: 'estimated', noaaScale: 'G5' },
      { timeTag: '2024-05-11 12:00 UTC', kp: 8.33, observed: 'predicted', noaaScale: 'G4' },
      { timeTag: '2024-05-11 15:00 UTC', kp: 7.67, observed: 'predicted', noaaScale: 'G4' },
      { timeTag: '2024-05-11 18:00 UTC', kp: 7.0, observed: 'predicted', noaaScale: 'G3' },
      { timeTag: '2024-05-11 21:00 UTC', kp: 6.33, observed: 'predicted', noaaScale: 'G2' },
      { timeTag: '2024-05-12 00:00 UTC', kp: 5.67, observed: 'predicted', noaaScale: 'G2' },
      { timeTag: '2024-05-12 06:00 UTC', kp: 4.67, observed: 'predicted', noaaScale: 'G1' },
      { timeTag: '2024-05-12 12:00 UTC', kp: 3.67, observed: 'predicted', noaaScale: null },
    ],
    solarWindSeries: [
      { timeTag: '18:00', speedKms: 465, densityCm3: 6.2, bzGsmNt: -4.2, btNt: 11.0 },
      { timeTag: '19:00', speedKms: 690, densityCm3: 28.4, bzGsmNt: -19.8, btNt: 34.5 },
      { timeTag: '20:00', speedKms: 745, densityCm3: 31.0, bzGsmNt: -31.5, btNt: 46.2 },
      { timeTag: '21:00', speedKms: 810, densityCm3: 26.8, bzGsmNt: -42.1, btNt: 55.0 },
      { timeTag: '22:00', speedKms: 855, densityCm3: 22.1, bzGsmNt: -46.2, btNt: 61.4 },
      { timeTag: '23:00', speedKms: 885, densityCm3: 24.6, bzGsmNt: -38.4, btNt: 58.1 },
    ],
    recentFlares: [
      {
        flrId: '2024-05-11T01:10:00-FLR-001',
        beginTime: '2024-05-11T01:10Z',
        peakTime: '2024-05-11T01:23Z',
        classType: 'X5.8',
        sourceLocation: 'S17W62',
        activeRegionNum: 13664,
        linkedEvents: ['2024-05-11T01:36:00-CME-001'],
      },
      {
        flrId: '2024-05-10T06:27:00-FLR-001',
        beginTime: '2024-05-10T06:27Z',
        peakTime: '2024-05-10T06:54Z',
        classType: 'X3.9',
        sourceLocation: 'S18W50',
        activeRegionNum: 13664,
        linkedEvents: ['2024-05-10T07:12:00-CME-001', '2024-05-10T18:00:00-GST-001'],
      },
      {
        flrId: '2024-05-09T08:45:00-FLR-001',
        beginTime: '2024-05-09T08:45Z',
        peakTime: '2024-05-09T09:13Z',
        classType: 'X2.2',
        sourceLocation: 'S20W36',
        activeRegionNum: 13664,
        linkedEvents: ['2024-05-09T09:24:00-CME-001'],
      },
    ],
    recentCmes: [
      {
        activityId: '2024-05-11T01:36:00-CME-001',
        startTime: '2024-05-11T01:36Z',
        speedKms: 1480,
        halfAngleDeg: 58,
        isEarthDirected: true,
        estimatedArrivalUtc: '2024-05-12T14:00Z',
        note: 'Full-halo fast CME from AR3664 following X5.8 flare; cannibalizing preceding ejecta.',
        linkedEvents: ['2024-05-11T01:10:00-FLR-001'],
      },
      {
        activityId: '2024-05-10T07:12:00-CME-001',
        startTime: '2024-05-10T07:12Z',
        speedKms: 1260,
        halfAngleDeg: 62,
        isEarthDirected: true,
        estimatedArrivalUtc: '2024-05-11T16:00Z',
        note: 'Earth-directed full-halo CME linked to X3.9 flare from AR3664.',
        linkedEvents: ['2024-05-10T06:27:00-FLR-001', '2024-05-10T18:00:00-GST-001'],
      },
    ],
    activeAlerts: [
      {
        productId: 'ALTK09',
        issueDatetime: '2024-05-11 00:54:00 UTC',
        message: 'ALERT: Geomagnetic K-index of 9 (G5 Extreme Storm) reached. Severe GPS/RTK degradation and widespread HF blackout in progress.',
      },
      {
        productId: 'ALTXMF',
        issueDatetime: '2024-05-11 01:23:00 UTC',
        message: 'ALERT: X5.8 Solar Flare (R3 Strong Radio Blackout) from Active Region 3664.',
      },
    ],
    feedFreshnessUtc: {
      noaa_scales: '2024-05-11T01:30:00Z (G5 Replay)',
      noaa_kp: '2024-05-11T01:30:00Z (G5 Replay)',
      noaa_rtsw: '2024-05-11T01:28:00Z (G5 Replay)',
      nasa_donki: '2024-05-11T01:25:00Z (G5 Replay)',
    },
    missingFeeds: [],
    generatedAtUtc: '2024-05-11T01:30:00Z',
  };
}

/**
 * Deterministic Quiet-Day fallback snapshot (only used if every upstream feed fails).
 */
export function buildQuietDayFallbackSnapshot(
  location: LocationInfo
): SpaceWeatherSnapshot {
  const nowIso = new Date().toISOString();
  const absMlat = Math.abs(location.geomagneticLat);
  return {
    mode: 'live',
    observedKp: 2.33,
    kpMax24h: 2.67,
    kpMax72hForecast: 3.33,
    gScale: 0,
    rScale: 0,
    sScale: 0,
    xrayFluxWm2: 8.2e-7,
    xrayClass: 'B8.2',
    protonFluxPfu: 0.4,
    solarWindSpeedKms: 392,
    solarWindDensityCm3: 4.1,
    bzGsmNt: 1.4,
    bzMin3hNt: -1.8,
    btNt: 5.2,
    southwardBzAlert: false,
    ovationProbLocal: absMlat >= 66 ? 28 : absMlat >= 58 ? 8 : 1,
    kpSeries: [
      { timeTag: '-12h', kp: 1.67, observed: 'observed', noaaScale: null },
      { timeTag: '-9h', kp: 2.0, observed: 'observed', noaaScale: null },
      { timeTag: '-6h', kp: 2.67, observed: 'observed', noaaScale: null },
      { timeTag: '-3h', kp: 2.33, observed: 'observed', noaaScale: null },
      { timeTag: 'Now', kp: 2.33, observed: 'estimated', noaaScale: null },
      { timeTag: '+6h', kp: 2.67, observed: 'predicted', noaaScale: null },
      { timeTag: '+12h', kp: 3.0, observed: 'predicted', noaaScale: null },
      { timeTag: '+24h', kp: 3.33, observed: 'predicted', noaaScale: null },
      { timeTag: '+48h', kp: 2.67, observed: 'predicted', noaaScale: null },
      { timeTag: '+72h', kp: 2.33, observed: 'predicted', noaaScale: null },
    ],
    solarWindSeries: [
      { timeTag: '-2.5h', speedKms: 380, densityCm3: 4.5, bzGsmNt: 0.8, btNt: 4.9 },
      { timeTag: '-2.0h', speedKms: 385, densityCm3: 4.2, bzGsmNt: -0.5, btNt: 5.0 },
      { timeTag: '-1.5h', speedKms: 398, densityCm3: 3.9, bzGsmNt: -1.8, btNt: 5.4 },
      { timeTag: '-1.0h', speedKms: 395, densityCm3: 4.0, bzGsmNt: 0.2, btNt: 5.1 },
      { timeTag: '-0.5h', speedKms: 390, densityCm3: 4.3, bzGsmNt: 1.1, btNt: 5.3 },
      { timeTag: 'Now', speedKms: 392, densityCm3: 4.1, bzGsmNt: 1.4, btNt: 5.2 },
    ],
    recentFlares: [],
    recentCmes: [],
    activeAlerts: [],
    feedFreshnessUtc: {},
    missingFeeds: ['noaa_scales', 'noaa_kp', 'noaa_rtsw', 'nasa_donki'],
    generatedAtUtc: nowIso,
  };
}

export function buildReplayLocalWeather(
  location: LocationInfo,
  replayG5: boolean
): LocalWeatherSnapshot {
  // During G5 replay (2024-05-11 01:30 UTC), compute real astronomical solar elevation for that historic moment
  const refDate = replayG5 ? new Date('2024-05-11T01:30:00Z') : new Date();
  const solarElevationDeg = computeSolarElevationDeg(
    location.lat,
    location.lon,
    refDate
  );
  const twilightState = classifyTwilight(solarElevationDeg);

  return {
    cloudCoverPct: 18,
    windSpeedMs: 3.8,
    windGustsMs: 5.4,
    precipitationMm: 0.0,
    visibilityM: 22000,
    isDay: solarElevationDeg > 0,
    solarElevationDeg,
    twilightState,
    temperatureC: 14.5,
    fetchedAtUtc: refDate.toISOString(),
    source: replayG5 ? 'replay-fixture' : 'fallback',
  };
}
