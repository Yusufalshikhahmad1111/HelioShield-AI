import type {
  DomainVerdict,
  LocalWeatherSnapshot,
  LocationInfo,
  OperationalDomain,
  ReasonItem,
  SpaceWeatherSnapshot,
  VerdictStatus,
} from '../types';

function hasActiveEarthDirectedCme(space: SpaceWeatherSnapshot): boolean {
  return space.recentCmes.some((cme) => cme.isEarthDirected);
}

/**
 * 1. Drone Flight & Aerial Mapping Risk Engine
 * NO_GO if kp >= 6.0 OR wind_gusts_ms >= 12.0 OR precipitation_mm > 0.5
 * CAUTION if 4.0 <= kp < 6.0 OR 8.0 <= wind_gusts_ms < 12.0 OR southward_bz_alert
 * GO otherwise.
 */
export function evaluateDroneRisk(
  location: LocationInfo,
  space: SpaceWeatherSnapshot,
  weather: LocalWeatherSnapshot
): DomainVerdict {
  const kp = space.observedKp;
  const gusts = weather.windGustsMs;
  const precip = weather.precipitationMm;
  const bzAlert = space.southwardBzAlert;

  const reasons: ReasonItem[] = [];
  let status: VerdictStatus = 'GO';

  if (kp >= 6.0) {
    status = 'NO_GO';
    reasons.push({
      code: 'KP_SEVERE_DRONE',
      en: `Geomagnetic activity is elevated (Kp ${kp.toFixed(1)}, G${space.gScale}), creating high risk of compass drift, RTK lock loss, or sudden attitude-mode fallback.`,
      ar: `النشاط الجيومغناطيسي مرتفع (Kp ${kp.toFixed(1)}، مقياس G${space.gScale})، ما يرفع خطر انحراف البوصلة وفقدان تثبيت GPS أو الهبوط المفاجئ إلى الوضع اليدوي.`,
    });
  }
  if (gusts >= 12.0) {
    status = 'NO_GO';
    reasons.push({
      code: 'WIND_GUSTS_EXCEED_LIMIT',
      en: `Surface wind gusts (${gusts.toFixed(1)} m/s) exceed the 12 m/s safe envelope for standard commercial survey drones.`,
      ar: `هبّات الرياح السطحية (${gusts.toFixed(1)} م/ثا) تتجاوز الحد الآمن البالغ 12 م/ثا لمعظم طائرات الدرون التجارية والمساحية.`,
    });
  }
  if (precip > 0.5) {
    status = 'NO_GO';
    reasons.push({
      code: 'PRECIPITATION_ACTIVE',
      en: `Active precipitation (${precip.toFixed(1)} mm/h) poses ingress and optical sensor risks.`,
      ar: `يوجد هطول مطري نشط (${precip.toFixed(1)} مم/ساعة) يشكّل خطراً على الإلكترونيات والمستشعرات البصرية.`,
    });
  }

  if (status !== 'NO_GO') {
    if (kp >= 4.0) {
      status = 'CAUTION';
      reasons.push({
        code: 'KP_MODERATE_DRONE',
        en: `Unsettled to minor storm geomagnetic field (Kp ${kp.toFixed(1)}); monitor satellite count and HDOP closely.`,
        ar: `حقل جيومغناطيسي مضطرب إلى عاصفة صغرى (Kp ${kp.toFixed(1)})؛ يجب مراقبة عدد الأقمار الصناعية ودقة التموضع باستمرار.`,
      });
    }
    if (gusts >= 8.0) {
      status = 'CAUTION';
      reasons.push({
        code: 'WIND_GUSTS_MODERATE',
        en: `Moderate wind gusts (${gusts.toFixed(1)} m/s) will reduce battery endurance and hover stability.`,
        ar: `هبّات رياح متوسطة (${gusts.toFixed(1)} م/ثا) ستقلل زمن البطارية وتؤثر على ثبات التحويم.`,
      });
    }
    if (bzAlert) {
      status = 'CAUTION';
      reasons.push({
        code: 'L1_SOUTHWARD_BZ_PRECURSOR',
        en: `L1 early warning: southward IMF Bz (${space.bzGsmNt?.toFixed(1) ?? 'N/A'} nT) with fast solar wind (${space.solarWindSpeedKms?.toFixed(0) ?? 'N/A'} km/s) could escalate Kp within 30–90 minutes.`,
        ar: `إنذار مبكر من نقطة L1: انعطاف المجال المغناطيسي جنوباً (Bz = ${space.bzGsmNt?.toFixed(1) ?? 'N/A'} nT) مع رياح شمسية سريعة (${space.solarWindSpeedKms?.toFixed(0) ?? 'N/A'} كم/ثا) قد يرفع Kp خلال 30–90 دقيقة.`,
      });
    }
  }

  if (reasons.length === 0) {
    reasons.push({
      code: 'DRONE_NOMINAL',
      en: `Both geomagnetic conditions (Kp ${kp.toFixed(1)}) and local wind gusts (${gusts.toFixed(1)} m/s) in ${location.name} are within nominal flight margins.`,
      ar: `كلٌّ من الظروف الجيومغناطيسية (Kp ${kp.toFixed(1)}) وهبّات الرياح المحلية (${gusts.toFixed(1)} م/ثا) في ${location.nameAr ?? location.name} ضمن النطاق التشغيلي الآمن.`,
    });
  }

  const actionableSteps =
    status === 'NO_GO'
      ? [
          {
            en: 'Postpone precision photogrammetry, LiDAR, or autonomous BVLOS flights until Kp drops below 5.0 and wind gusts subside.',
            ar: 'أجّل مهام المسح الجوي والـ LiDAR والطيران الآلي حتى ينخفض Kp دون 5.0 وتهدأ هبّات الرياح.',
          },
          {
            en: 'If an urgent flight is unavoidable, keep strict visual line-of-sight (VLOS) and prepare for immediate manual ATTI takeover.',
            ar: 'إذا كان الطيران الطارئ لا مفر منه، التزم بالرؤية البصرية المباشرة واستعد للتحكم اليدوي الفوري (ATTI).',
          },
          {
            en: 'Re-check NOAA 3-day Kp forecast and local Open-Meteo wind window before rescheduling.',
            ar: 'أعد فحص توقعات NOAA لثلاثة أيام ونافذة الرياح المحلية قبل إعادة الجدولة.',
          },
        ]
      : status === 'CAUTION'
      ? [
          {
            en: 'Calibrate compass away from metal structures and verify ≥14 locked GNSS satellites before takeoff.',
            ar: 'عاير البوصلة بعيداً عن الهياكل المعدنية وتأكد من تثبيت 14 قمراً صناعياً على الأقل قبل الإقلاع.',
          },
          {
            en: 'Keep mission legs short and monitor live RTK/GNSS drift and wind gusts every 10 minutes.',
            ar: 'اجعل مسارات المهمة قصيرة وراقب انحراف التموضع وهبّات الرياح كل 10 دقائق.',
          },
          {
            en: 'Set conservative Return-to-Home (RTH) altitude and reserve at least 30% battery margin.',
            ar: 'اضبط ارتفاع العودة للقاعدة بحذر واحتفظ بهامش بطارية لا يقل عن 30%.',
          },
        ]
      : [
          {
            en: 'Proceed with standard pre-flight checklist and verify strong multi-constellation GNSS lock on the aircraft.',
            ar: 'باشر قائمة فحص ما قبل الإقلاع القياسية وتحقق من قوة استقبال أقمار الملاحة على الطائرة.',
          },
          {
            en: 'Confirm local NOTAMs, temporary flight restrictions (TFRs), and airspace authorization.',
            ar: 'تأكد من إشعارات الملاحة الجوية (NOTAMs) وتصاريح المجال الجوي المحلية.',
          },
          {
            en: 'Monitor surface wind gusts if climbing above 60 m AGL where winds shear faster.',
            ar: 'راقب هبّات الرياح عند الارتفاع فوق 60 متراً حيث تزداد سرعة الرياح عادةً.',
          },
        ];

  return {
    domain: 'drone',
    status,
    confidence: space.missingFeeds.length > 2 ? 'MEDIUM' : 'HIGH',
    primaryReasons: reasons,
    actionableSteps,
    scientificCaveats: [
      {
        en: 'Low Kp does NOT replace local airspace rules, NOTAMs, obstacle checks, or aircraft-level GNSS/RTK hardware diagnostics.',
        ar: 'انخفاض مؤشر Kp لا يغني أبداً عن فحص قيود المجال الجوي المحلي أو إشعارات NOTAMs أو حالة مستقبل GNSS/RTK على الطائرة نفسها.',
      },
    ],
    keyMetrics: [
      {
        labelEn: 'Planetary Kp',
        labelAr: 'مؤشر Kp الكوكبي',
        value: kp.toFixed(1),
        unit: `G${space.gScale}`,
        severity: kp >= 6 ? 'critical' : kp >= 4 ? 'warn' : 'normal',
      },
      {
        labelEn: 'Wind Gusts',
        labelAr: 'هبّات الرياح',
        value: gusts.toFixed(1),
        unit: 'm/s',
        severity: gusts >= 12 ? 'critical' : gusts >= 8 ? 'warn' : 'normal',
      },
      {
        labelEn: 'Precipitation',
        labelAr: 'الهطول المطري',
        value: precip.toFixed(1),
        unit: 'mm',
        severity: precip > 0.5 ? 'critical' : 'normal',
      },
      {
        labelEn: 'L1 IMF Bz',
        labelAr: 'المجال المغناطيسي Bz',
        value: space.bzGsmNt != null ? space.bzGsmNt.toFixed(1) : '—',
        unit: 'nT',
        severity: bzAlert ? 'warn' : 'normal',
      },
    ],
  };
}

/**
 * 2. Precision Agriculture RTK-GNSS Risk Engine
 * NO_GO if kp_max_24h >= 7.0 (G3+ storm) OR (kp_current >= 6.0 AND active Earth-directed CME)
 * CAUTION if 4.67 <= kp_max_72h < 7.0 (G1-G2) OR active Earth-directed CME within 72h
 * GO otherwise.
 */
export function evaluateAgricultureRtkRisk(
  location: LocationInfo,
  space: SpaceWeatherSnapshot,
  weather: LocalWeatherSnapshot
): DomainVerdict {
  const kpCurrent = space.observedKp;
  const kp24 = Math.max(space.kpMax24h, kpCurrent);
  const kp72 = Math.max(space.kpMax72hForecast, kp24);
  const earthCme = hasActiveEarthDirectedCme(space);

  const reasons: ReasonItem[] = [];
  let status: VerdictStatus = 'GO';

  if (kp24 >= 7.0 || (kpCurrent >= 6.0 && earthCme)) {
    status = 'NO_GO';
    reasons.push({
      code: 'SEVERE_RTK_IONOSPHERIC_DRIFT',
      en: `Severe geomagnetic storm risk (24h Peak Kp ${kp24.toFixed(1)}, G${space.gScale}${earthCme ? ' + Earth-directed CME' : ''}) threatens centimeter-level RTK-GNSS lock and can cause multi-meter row drift.`,
      ar: `خطر عاصفة جيومغناطيسية شديدة (ذروة 24 ساعة Kp ${kp24.toFixed(1)}، مقياس G${space.gScale}${earthCme ? ' مع انبعاث إكليلي متجه للأرض' : ''}) يهدد دقة السنتيمتر في أنظمة RTK-GNSS وقد يسبب انحرافاً بمقدار أمتار في خطوط الزراعة.`,
    });
  } else if (kp72 >= 4.67 || earthCme || space.southwardBzAlert) {
    status = 'CAUTION';
    if (kp72 >= 4.67) {
      reasons.push({
        code: 'MODERATE_RTK_FORECAST_RISK',
        en: `G1–G2 storm conditions forecasted within 72h (Peak Kp ${kp72.toFixed(1)}); intermittent RTK float-state transitions or slower fix times are possible.`,
        ar: `توقعات بنشاط جيومغناطيسي G1–G2 خلال 72 ساعة (ذروة Kp ${kp72.toFixed(1)})؛ يُحتمل تقطع التثبيت الدقيق (RTK Fix) أو بطء استعادة الإشارة.`,
      });
    }
    if (earthCme) {
      reasons.push({
        code: 'EARTH_DIRECTED_CME_WARNING',
        en: `NASA CCMC DONKI reports an active Earth-directed Coronal Mass Ejection (CME) arriving within the next 1–3 days.`,
        ar: `يرصد نظام NASA CCMC DONKI انبعاثاً إكليلياً شمسياً (CME) متجهاً نحو الأرض يُتوقع وصوله خلال 1–3 أيام.`,
      });
    }
    if (space.southwardBzAlert && reasons.length === 0) {
      reasons.push({
        code: 'L1_PRECURSOR_RTK',
        en: `Sustained southward IMF Bz at L1 indicates rising ionospheric scintillation risk over the next 1–2 hours.`,
        ar: `انعطاف المجال المغناطيسي Bz جنوباً في نقطة L1 يشير إلى ارتفاع خطر التشتت الأيونوسفيري خلال الساعة أو الساعتين القادمتين.`,
      });
    }
  } else {
    reasons.push({
      code: 'RTK_NOMINAL',
      en: `Quiet geomagnetic forecast (72h Peak Kp ${kp72.toFixed(1)}) with no Earth-directed CMEs in NASA DONKI; ideal window for centimeter-accurate RTK planting and spraying in ${location.name}.`,
      ar: `التوقعات الجيومغناطيسية هادئة (ذروة 72 ساعة Kp ${kp72.toFixed(1)}) دون انبعاثات إكليلية متجهة للأرض في NASA DONKI؛ نافذة مثالية للبذر والرش الدقيق عبر RTK في ${location.nameAr ?? location.name}.`,
    });
  }

  const actionableSteps =
    status === 'NO_GO'
      ? [
          {
            en: 'Pause centimeter-critical RTK planting, strip-till, or precision side-dressing until Kp subsides below 5.0.',
            ar: 'أوقف عمليات البذر الدقيق أو التسميد الموضعي الحساس للسنتيمتر حتى ينخفض Kp دون 5.0.',
          },
          {
            en: 'Save current A-B guidance line calibrations and inspect physical row markers before resuming.',
            ar: 'احفظ سجلات معايرة خطوط التوجيه (A-B lines) وتحقق ميدانياً من تناسق الصفوف قبل الاستئناف.',
          },
          {
            en: 'Shift crews to non-RTK field work (tillage, hauling, equipment maintenance) during the storm peak.',
            ar: 'وجّه الفرق إلى الأعمال الحقلية غير المعتمدة على RTK (الحراثة العامة، النقل، الصيانة) خلال ذروة العاصفة.',
          },
        ]
      : status === 'CAUTION'
      ? [
          {
            en: 'Prioritize sensitive RTK planting passes during the quietest hours of the 72h Kp forecast window.',
            ar: 'نفّذ المهام الأكثر حساسية للـ RTK في الساعات الأهدأ من نافذة توقعات Kp لـ 72 ساعة.',
          },
          {
            en: 'Verify local RTK base station baseline distance (<15 km) and enable multi-constellation (GPS + Galileo + GLONASS).',
            ar: 'تأكد من قصر المسافة عن محطة الأساس (أقل من 15 كم) وفعّل استقبال المنظومات المتعددة (GPS + Galileo + GLONASS).',
          },
          {
            en: 'Watch cab monitor alerts for RTK-Fix dropping to RTK-Float or DGPS.',
            ar: 'راقب شاشة الجرار لأي تحوّل من حالة RTK-Fix إلى RTK-Float أو DGPS.',
          },
        ]
      : [
          {
            en: 'Proceed normally with RTK-guided planting, spraying, and variable-rate application.',
            ar: 'واصل عمليات البذر والرش والتسميد الموجه بـ RTK بشكل اعتيادي.',
          },
          {
            en: 'Factor in local wind speed (${weather.windSpeedMs.toFixed(1)} m/s) for spray drift compliance.',
            ar: `راعِ سرعة الرياح المحلية (${weather.windSpeedMs.toFixed(1)} م/ثا) لتفادي انجراف الرذاذ الزراعي.`,
          },
          {
            en: 'Check HelioShield again in 12–24 hours for newly issued NASA DONKI solar eruptions.',
            ar: 'أعد الفحص خلال 12–24 ساعة لمتابعة أي انفجارات شمسية مستجدة في NASA DONKI.',
          },
        ];

  // Clean interpolation for GO step 2
  if (status === 'GO') {
    actionableSteps[1].en = `Factor in local surface wind (${weather.windSpeedMs.toFixed(1)} m/s) for spray drift compliance.`;
  }

  return {
    domain: 'agriculture_rtk',
    status,
    confidence: space.missingFeeds.includes('nasa_donki_cme') ? 'MEDIUM' : 'HIGH',
    primaryReasons: reasons,
    actionableSteps,
    scientificCaveats: [
      {
        en: 'During May 2024 G5 storm conditions, RTK-GNSS errors reached up to ~70 m (230 ft) at mid-latitudes, causing $500M–$565M in documented Midwest planting losses.',
        ar: 'خلال عاصفة مايو 2024 (G5)، بلغت أخطاء RTK-GNSS قرابة 70 متراً في خطوط العرض المتوسطة، ما تسبب بخسائر موثّقة بين 500 و565 مليون دولار في قطاع الزراعة.',
      },
    ],
    keyMetrics: [
      {
        labelEn: '24h Peak Kp',
        labelAr: 'ذروة Kp (24 ساعة)',
        value: kp24.toFixed(1),
        unit: `G${space.gScale}`,
        severity: kp24 >= 7 ? 'critical' : kp24 >= 4.67 ? 'warn' : 'normal',
      },
      {
        labelEn: '72h Forecast Max',
        labelAr: 'أقصى توقع (72 ساعة)',
        value: kp72.toFixed(1),
        unit: 'Kp',
        severity: kp72 >= 7 ? 'critical' : kp72 >= 4.67 ? 'warn' : 'normal',
      },
      {
        labelEn: 'Earth-Directed CME',
        labelAr: 'انبعاث إكليلي للأرض',
        value: earthCme ? 'YES' : 'NONE',
        severity: earthCme ? 'critical' : 'normal',
      },
      {
        labelEn: 'Magnetic Latitude',
        labelAr: 'خط العرض المغناطيسي',
        value: `${location.geomagneticLat.toFixed(1)}°`,
        unit: 'IGRF-14',
        severity: 'normal',
      },
    ],
  };
}

/**
 * 3. HF Radio, Aviation & Maritime Communications Risk Engine
 * NO_GO if (is_day AND r_scale >= 3) OR (|mag_lat| >= 60 AND s_scale >= 2)
 * CAUTION if (is_day AND r_scale in [1,2]) OR kp >= 6.0 OR (|mag_lat| >= 55 AND s_scale >= 1)
 * GO otherwise.
 */
export function evaluateHfRadioRisk(
  location: LocationInfo,
  space: SpaceWeatherSnapshot,
  weather: LocalWeatherSnapshot
): DomainVerdict {
  const isDay = weather.isDay || weather.solarElevationDeg > 0;
  const absMag = Math.abs(location.geomagneticLat);
  const rScale = space.rScale;
  const sScale = space.sScale;
  const kp = space.observedKp;

  const reasons: ReasonItem[] = [];
  let status: VerdictStatus = 'GO';

  if (isDay && rScale >= 3) {
    status = 'NO_GO';
    reasons.push({
      code: 'R3_PLUS_DAYSIDE_BLACKOUT',
      en: `Strong to extreme solar flare radio blackout (R${rScale}, ${space.xrayClass}) is actively absorbing sunlit-side HF signals over ${location.name}.`,
      ar: `انقطاع راديوي قوي إلى شديد بسبب توهج شمسي (مقياس R${rScale}، فئة ${space.xrayClass}) يمتص إشارات الراديو عالي التردد HF في الجانب المضيء فوق ${location.nameAr ?? location.name}.`,
    });
  }
  if (absMag >= 60 && sScale >= 2) {
    status = 'NO_GO';
    reasons.push({
      code: 'POLAR_CAP_ABSORPTION',
      en: `Solar radiation storm (S${sScale}) is causing Polar Cap Absorption (PCA) across high magnetic latitudes (${location.geomagneticLat.toFixed(1)}°).`,
      ar: `عاصفة إشعاعية شمسية (مقياس S${sScale}) تسبب امتصاصاً قطبياً للاتصالات (PCA) في خطوط العرض المغناطيسية العليا (${location.geomagneticLat.toFixed(1)}°).`,
    });
  }

  if (status !== 'NO_GO') {
    if (isDay && rScale >= 1) {
      status = 'CAUTION';
      reasons.push({
        code: 'R1_R2_DAYSIDE_DEGRADATION',
        en: `Minor to moderate sunlit-side D-region absorption (R${rScale}, ${space.xrayClass}) degrading lower HF bands (3–10 MHz).`,
        ar: `امتصاص طبقة D بدرجة طفيفة إلى متوسطة في الجانب النهاري (R${rScale}، فئة ${space.xrayClass}) يضعف نطاقات HF المنخفضة (3–10 MHz).`,
      });
    }
    if (kp >= 6.0) {
      status = 'CAUTION';
      reasons.push({
        code: 'IONOSPHERIC_STORM_F2',
        en: `Strong geomagnetic storm (Kp ${kp.toFixed(1)}, G${space.gScale}) is depressing F2-layer Maximum Usable Frequency (MUF) and increasing fading.`,
        ar: `عاصفة جيومغناطيسية قوية (Kp ${kp.toFixed(1)}، مقياس G${space.gScale}) تخفض أقصى تردد قابل للاستخدام في طبقة F2 وتزيد تلاشي الإشارة.`,
      });
    }
    if (absMag >= 55 && sScale >= 1) {
      status = 'CAUTION';
      reasons.push({
        code: 'HIGH_LAT_PROTON_ATTENUATION',
        en: `Elevated solar proton flux (S${sScale}) causing polar-path HF attenuation near ${location.geomagneticLat.toFixed(1)}° MagLat.`,
        ar: `ارتفاع تدفق البروتونات الشمسية (S${sScale}) يسبب توهيناً على المسارات القطبية قرب خط العرض المغناطيسي ${location.geomagneticLat.toFixed(1)}°.`,
      });
    }
  }

  if (reasons.length === 0) {
    reasons.push({
      code: 'HF_PROPAGATION_NOMINAL',
      en: `Clear HF radio propagation environment (R${rScale} / S${sScale} / G${space.gScale}) for ${location.name} (${isDay ? 'sunlit side' : 'night side'}).`,
      ar: `بيئة انتشار راديوي HF مستقرة (R${rScale} / S${sScale} / G${space.gScale}) فوق ${location.nameAr ?? location.name} (${isDay ? 'الجانب المضيء نهاراً' : 'الجانب الليلي'}).`,
    });
  }

  const actionableSteps =
    status === 'NO_GO'
      ? [
          {
            en: 'Switch critical aviation, maritime, or emergency links from HF to SATCOM / VHF-UHF relay until X-ray flux drops below M5.',
            ar: 'حوّل الاتصالات الحرجة للطيران أو الملاحة البحرية من HF إلى الاتصالات الفضائية (SATCOM) أو VHF/UHF حتى ينخفض تدفق الأشعة السينية دون M5.',
          },
          {
            en: 'Avoid lower HF bands (2–10 MHz) on sunlit paths; monitor GOES 0.1–0.8 nm flux for flare decay.',
            ar: 'تجنب نطاقات HF المنخفضة (2–10 MHz) على المسارات المضيئة وراقب هبوط تدفق الأشعة السينية GOES.',
          },
          {
            en: 'For polar flight routes above 60° MagLat, re-verify polar HF backup procedures during S2+ proton events.',
            ar: 'للمسارات القطبية فوق 60° مغناطيسياً، فعّل إجراءات الاتصال البديلة طوال أحداث البروتونات S2+.',
          },
        ]
      : status === 'CAUTION'
      ? [
          {
            en: 'Step up to higher HF frequencies if experiencing daytime D-region fade, or step down slightly if Kp ≥ 6 depresses F2 MUF.',
            ar: 'انتقل لترددات HF أعلى عند الامتصاص النهاري في طبقة D، أو اخفض التردد قليلاً عند تراجع طبقة F2 بسبب Kp ≥ 6.',
          },
          {
            en: 'Keep digital modes (JS8Call / FT8 / Winlink ALE) ready for low-SNR resilience.',
            ar: 'جهّز أنماط الاتصال الرقمية منخفضة الضجيج (ALE / Winlink) لتحمّل تلاشي الإشارة.',
          },
          {
            en: 'Cross-check live ionosonde or beacon reception rather than relying solely on modeled D-RAP contours.',
            ar: 'تحقق من إشارات البث الفعلية (Beacons) ولا تعتمد حصراً على خرائط D-RAP التقديرية.',
          },
        ]
      : [
          {
            en: 'Operate on standard diurnal HF frequency plans with normal link margin.',
            ar: 'استخدم خطط الترددات اليومية المعتادة لراديو HF بهامش إشارة طبيعي.',
          },
          {
            en: 'Watch GOES X-ray trend if active sunspot regions have produced M-class flares in NASA DONKI.',
            ar: 'راقب منحنى الأشعة السينية GOES في حال رصد توهجات فئة M حديثة في NASA DONKI.',
          },
          {
            en: 'Log baseline SNR now for comparison if an incoming CME arrives later.',
            ar: 'سجّل مستوى نسبة الإشارة إلى الضجيج الآن للمقارنة في حال وصول انبعاث إكليلي لاحقاً.',
          },
        ];

  return {
    domain: 'hf_radio',
    status,
    confidence: 'HIGH',
    primaryReasons: reasons,
    actionableSteps,
    scientificCaveats: [
      {
        en: 'Peer-reviewed validation shows NOAA D-RAP can underestimate flare absorption on 2.5–4 MHz at mid and low latitudes while overestimating during proton events.',
        ar: 'تشير دراسات التحقق المحكّمة إلى أن نموذج NOAA D-RAP قد يقلل من تقدير الامتصاص أثناء التوهجات في نطاق 2.5–4 MHz عند خطوط العرض المتوسطة والمنخفضة، بينما يبالغ فيه خلال أحداث البروتونات.',
      },
    ],
    keyMetrics: [
      {
        labelEn: 'Radio Blackout',
        labelAr: 'انقطاع الراديو',
        value: `R${rScale}`,
        unit: space.xrayClass,
        severity: rScale >= 3 ? 'critical' : rScale >= 1 ? 'warn' : 'normal',
      },
      {
        labelEn: 'Radiation Storm',
        labelAr: 'العاصفة الإشعاعية',
        value: `S${sScale}`,
        unit: space.protonFluxPfu != null ? `${space.protonFluxPfu.toFixed(1)} pfu` : 'pfu',
        severity: sScale >= 2 ? 'critical' : sScale >= 1 ? 'warn' : 'normal',
      },
      {
        labelEn: 'Solar Illumination',
        labelAr: 'حالة الإضاءة الشمسية',
        value: isDay ? 'DAY' : 'NIGHT',
        unit: `${weather.solarElevationDeg.toFixed(0)}°`,
        severity: 'normal',
      },
      {
        labelEn: 'Magnetic Latitude',
        labelAr: 'خط العرض المغناطيسي',
        value: `${location.geomagneticLat.toFixed(1)}°`,
        unit: 'IGRF-14',
        severity: 'normal',
      },
    ],
  };
}

/**
 * 4. Aurora Visibility & Astrophotography Risk Engine
 * NO_GO if solar_elevation_deg > -6.0 (daylight/civil twilight) OR cloud_cover_pct >= 75
 *       OR (ovation_prob < 10 AND kp_forecast_max < min_kp - 1.0)
 * GO if solar_elevation_deg <= -6.0 AND cloud_cover_pct <= 40 AND (ovation_prob >= 40 OR kp_current >= min_kp)
 * CAUTION otherwise (dark, clouds < 75, and borderline probability/Kp).
 */
export function evaluateAuroraVisibility(
  location: LocationInfo,
  space: SpaceWeatherSnapshot,
  weather: LocalWeatherSnapshot
): DomainVerdict {
  const isDark = weather.solarElevationDeg <= -6.0;
  const clouds = weather.cloudCoverPct;
  const ovation = space.ovationProbLocal ?? 0;
  const kpCurrent = space.observedKp;
  const kpMax = Math.max(space.kpMax72hForecast, space.kpMax24h, kpCurrent);
  const minKp = location.minKpAurora;

  const reasons: ReasonItem[] = [];
  let status: VerdictStatus = 'CAUTION';

  if (!isDark) {
    status = 'NO_GO';
    reasons.push({
      code: 'AURORA_DAYLIGHT_BLOCK',
      en: `Sun is too high (${weather.solarElevationDeg.toFixed(1)}° elevation, ${weather.twilightState.replace('_', ' ')}). Aurora is physically invisible until solar elevation drops below -6°.`,
      ar: `الشمس مرتفعة جداً (زاوية ${weather.solarElevationDeg.toFixed(1)}°). يستحيل رصد الشفق القطبي فيزيائياً قبل هبوط الشمس تحت الأفق بأكثر من 6 درجات (الظلام الفعلي).`,
    });
  }

  if (clouds >= 75) {
    status = 'NO_GO';
    reasons.push({
      code: 'AURORA_CLOUD_OBSCURED',
      en: `Heavy local cloud cover (${clouds.toFixed(0)}%) blocks the sky over ${location.name}.`,
      ar: `غطاء سحابي كثيف (${clouds.toFixed(0)}%) يحجب السماء فوق ${location.nameAr ?? location.name}.`,
    });
  }

  if (ovation < 10 && kpMax < minKp - 1.0) {
    status = 'NO_GO';
    reasons.push({
      code: 'AURORA_BELOW_MAGLAT_THRESHOLD',
      en: `At ${location.geomagneticLat.toFixed(2)}° IGRF-14 magnetic latitude, horizon aurora typically requires Kp ≥ ${minKp.toFixed(1)} (current Kp ${kpCurrent.toFixed(1)}, local OVATION ${ovation}%).`,
      ar: `عند خط العرض المغناطيسي ${location.geomagneticLat.toFixed(2)}° (وفق IGRF-14)، يتطلب الشفق عادةً Kp ≥ ${minKp.toFixed(1)} بينما Kp الحالي ${kpCurrent.toFixed(1)} واحتمال OVATION المحلي ${ovation}%.`,
    });
  }

  if (status !== 'NO_GO') {
    if (isDark && clouds <= 40 && (ovation >= 40 || kpCurrent >= minKp)) {
      status = 'GO';
      reasons.push({
        code: 'AURORA_PRIME_WINDOW',
        en: `Dark skies (${weather.solarElevationDeg.toFixed(1)}°), clear cloud cover (${clouds.toFixed(0)}%), and strong geomagnetic reach (Kp ${kpCurrent.toFixed(1)} vs MinKp ${minKp.toFixed(1)}, OVATION ${ovation}%) support aurora viewing in ${location.name}.`,
        ar: `ظلام كافٍ (${weather.solarElevationDeg.toFixed(1)}°)، سماء صافية نسبياً (غيوم ${clouds.toFixed(0)}%)، ووصول مغناطيسي قوي (Kp ${kpCurrent.toFixed(1)} مقابل الحد ${minKp.toFixed(1)} وOVATION بنسبة ${ovation}%) تهيئ فرصة ممتازة لرصد الشفق في ${location.nameAr ?? location.name}.`,
      });
    } else {
      status = 'CAUTION';
      reasons.push({
        code: 'AURORA_BORDERLINE_WINDOW',
        en: `Borderline aurora opportunity: dark sky with ${clouds.toFixed(0)}% clouds and Kp ${kpCurrent.toFixed(1)} (forecast max ${kpMax.toFixed(1)}) near the ${minKp.toFixed(1)} threshold for ${location.name}.`,
        ar: `فرصة حدّية لرصد الشفق: السماء مظلمة مع غيوم ${clouds.toFixed(0)}% ومؤشر Kp ${kpCurrent.toFixed(1)} (أقصى توقع ${kpMax.toFixed(1)}) قريب من عتبة ${minKp.toFixed(1)} لمدينة ${location.nameAr ?? location.name}.`,
      });
    }
  }

  const actionableSteps =
    status === 'GO'
      ? [
          {
            en: 'Head to a dark-sky site with an unobstructed northern (or poleward) horizon away from city light pollution.',
            ar: 'توجّه إلى موقع مظلم بأفق شمالي مفتوح بعيداً عن التلوث الضوئي للمدينة.',
          },
          {
            en: 'Use a tripod with 4–10 s exposure, f/1.8–f/2.8, ISO 1600–3200; cameras detect faint auroral arcs before the naked eye.',
            ar: 'استخدم حاملاً ثلاثياً بتعريض 4–10 ثوانٍ وفتحة f/1.8–f/2.8 وISO 1600–3200؛ فالكاميرا تلتقط الشفق قبل العين المجردة.',
          },
          {
            en: 'Watch L1 IMF Bz: a sudden dip below -7 nT triggers substorm brightening ~30–60 minutes later.',
            ar: 'راقب قيمة Bz في نقطة L1؛ أي هبوط حاد دون -7 nT يطلق توهجاً شفقياً قوياً بعد 30–60 دقيقة.',
          },
        ]
      : status === 'CAUTION'
      ? [
          {
            en: 'Track cloud-break pockets via satellite radar and aim low toward the poleward horizon with long-exposure photography.',
            ar: 'تابع فجوات الصفاء بين الغيوم ووجّه الكاميرا نحو الأفق الشمالي المنخفض بالتعريض الطويل.',
          },
          {
            en: 'Wait for IMF Bz to hold southward (≤ -5 nT) before driving far out of town.',
            ar: 'انتظر ثبات Bz في الاتجاه الجنوبي (≤ -5 nT) قبل قطع مسافات طويلة خارج المدينة.',
          },
          {
            en: 'Recheck NOAA OVATION 30-minute forecast once astronomical darkness deepens.',
            ar: 'أعد فحص توقع NOAA OVATION لـ 30 دقيقة مع اشتداد الظلام الفلكي.',
          },
        ]
      : [
          {
            en: !isDark
              ? 'Wait until after civil twilight (solar elevation ≤ -6°) before attempting any aurora observation.'
              : minKp >= 9.0
              ? `At ${location.geomagneticLat.toFixed(1)}° MagLat, aurora is extraordinarily rare even in extreme storms; focus HelioShield on drone, RTK, or HF radio impacts instead.`
              : 'Wait for a stronger geomagnetic forecast (G2+ storm) or clearer local skies.',
            ar: !isDark
              ? 'انتظر حتى ما بعد الشفق المدني (هبوط الشمس دون -6°) قبل محاولة أي رصد للشفق القطبي.'
              : minKp >= 9.0
              ? `عند خط العرض المغناطيسي ${location.geomagneticLat.toFixed(1)}° تبقى رؤية الشفق شبه مستحيلة حتى في العواصف القصوى؛ ركّز هنا على متابعة أثر الطقس الفضائي على الدرون والزراعة والراديو.`
              : 'انتظر عاصفة جيومغناطيسية أقوى (G2+) أو صفاءً أفضل للغيوم المحلية.',
          },
          {
            en: 'Ignore viral global Kp alerts unless local MagLat threshold, darkness, and cloud cover align.',
            ar: 'تجاهل تنبيهات Kp العالمية العامة ما لم تتطابق مع خط العرض المغناطيسي والظلام وصفاء السماء محلياً.',
          },
        ];

  return {
    domain: 'aurora',
    status,
    confidence: space.ovationProbLocal == null ? 'MEDIUM' : 'HIGH',
    primaryReasons: reasons,
    actionableSteps,
    scientificCaveats: [
      {
        en: `IGRF-14 geomagnetic latitude (${location.geomagneticLat.toFixed(2)}°) governs auroral reach—not geographic latitude (${location.lat.toFixed(2)}°).`,
        ar: `خط العرض المغناطيسي وفق IGRF-14 (${location.geomagneticLat.toFixed(2)}°) هو الذي يحدد وصول الشفق القطبي وليس خط العرض الجغرافي (${location.lat.toFixed(2)}°).`,
      },
    ],
    keyMetrics: [
      {
        labelEn: 'Min Kp Needed',
        labelAr: 'أدنى Kp للرصد',
        value: minKp.toFixed(1),
        unit: `${location.geomagneticLat.toFixed(1)}° MLat`,
        severity: kpCurrent >= minKp ? 'normal' : 'warn',
      },
      {
        labelEn: 'OVATION Local',
        labelAr: 'احتمال OVATION',
        value: `${ovation}%`,
        severity: ovation >= 40 ? 'normal' : ovation >= 10 ? 'warn' : 'critical',
      },
      {
        labelEn: 'Cloud Cover',
        labelAr: 'الغطاء السحابي',
        value: `${clouds.toFixed(0)}%`,
        severity: clouds >= 75 ? 'critical' : clouds > 40 ? 'warn' : 'normal',
      },
      {
        labelEn: 'Solar Elevation',
        labelAr: 'زاوية الشمس',
        value: `${weather.solarElevationDeg.toFixed(1)}°`,
        unit: isDark ? 'DARK' : 'LIGHT',
        severity: isDark ? 'normal' : 'critical',
      },
    ],
  };
}

export function evaluateAllDomains(
  location: LocationInfo,
  space: SpaceWeatherSnapshot,
  weather: LocalWeatherSnapshot
): Record<OperationalDomain, DomainVerdict> {
  return {
    drone: evaluateDroneRisk(location, space, weather),
    agriculture_rtk: evaluateAgricultureRtkRisk(location, space, weather),
    hf_radio: evaluateHfRadioRisk(location, space, weather),
    aurora: evaluateAuroraVisibility(location, space, weather),
  };
}
