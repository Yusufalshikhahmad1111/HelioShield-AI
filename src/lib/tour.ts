import type { Language } from './types';

export type TourActionId =
  | 'activate_g5_replay'
  | 'select_iowa_preset'
  | 'switch_domain_tab'
  | 'toggle_causal_drawer'
  | 'inspect_oslo_city'
  | 'copy_mcp_config';

export interface TourStep {
  id: string;
  actionId: TourActionId;
  targetSelector: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  ctaHintAr: string;
  ctaHintEn: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'step-g5-mode',
    actionId: 'activate_g5_replay',
    targetSelector: '[data-tour="mode-g5"]',
    titleAr: 'فعّل محاكاة عاصفة مايو 2024 (G5)',
    titleEn: 'Activate May 2024 G5 Storm Replay',
    descriptionAr:
      'ابدأ بتجربة بيانات عاصفة «غانون» التاريخية (Kp = 9.0) لتشاهد كيف يستجيب المرصد الشمسي والغلاف المغناطيسي فوراً.',
    descriptionEn:
      'Replay authentic telemetry from the historic G5 Gannon superstorm (Kp = 9.0) and watch the solar observatory react live.',
    ctaHintAr: 'اضغط على زر «محاكاة عاصفة مايو 2024» المحدد للانتقال للمرحلة التالية',
    ctaHintEn: 'Click the highlighted G5 Replay button to advance',
  },
  {
    id: 'step-iowa-preset',
    actionId: 'select_iowa_preset',
    targetSelector: '[data-tour="preset-iowa-rtk"]',
    titleAr: 'جرّب سيناريو الزراعة الدقيقة (RTK-GPS)',
    titleEn: 'Run the Precision Agriculture Scenario',
    descriptionAr:
      'اختبر أثر العاصفة على جرارات RTK-GPS في ولاية آيوا — المعضلة التي كبّدت المزارعين أكثر من 500 مليون دولار.',
    descriptionEn:
      'Test how a geomagnetic storm disrupts centimeter-grade RTK-GPS tractors in Iowa—a documented $500M+ risk.',
    ctaHintAr: 'اضغط على زر «زراعة RTK-GPS · آيوا» المحدد للمتابعة',
    ctaHintEn: 'Click the highlighted Iowa RTK preset to advance',
  },
  {
    id: 'step-domain-tabs',
    actionId: 'switch_domain_tab',
    targetSelector: '[data-tour="domain-tabs"]',
    titleAr: 'قارن الحكم عبر القطاعات الأربعة',
    titleEn: 'Compare Verdicts Across All 4 Sectors',
    descriptionAr:
      'نفس الموقع ونفس القياس الفضائي يعطي أحكاماً مختلفة للدرون والزراعة وراديو HF والشفق القطبي عبر المحرك الفيزيائي الحتمي.',
    descriptionEn:
      'Switch between Drone, Agriculture RTK, HF Radio, and Aurora to see how deterministic physics tailors decisions per sector.',
    ctaHintAr: 'اضغط على أي تبويب قطاع آخر (مثل الدرون أو راديو HF) للمتابعة',
    ctaHintEn: 'Click any sector tab inside the highlighted bar to advance',
  },
  {
    id: 'step-causal-drawer',
    actionId: 'toggle_causal_drawer',
    targetSelector: '[data-tour="causal-drawer"]',
    titleAr: 'اكشف السلسلة السببية وحداثة المصادر',
    titleEn: 'Open the Sun-to-Earth Causal Drawer',
    descriptionAr:
      'اعرض الأرقام الخام القادمة من الشمس ونقطة L1 وخط العرض المغناطيسي IGRF-14 والطقس المحلي مع الختم الزمني UTC.',
    descriptionEn:
      'Inspect raw solar, L1 solar wind, IGRF-14 geomagnetic latitude, local Open-Meteo weather, and exact UTC freshness timestamps.',
    ctaHintAr: 'اضغط على شريط «عرض السلسلة السببية» المحدد لفتحه والانتقال للمرحلة التالية',
    ctaHintEn: 'Click the highlighted causal drawer toggle to advance',
  },
  {
    id: 'step-city-matrix',
    actionId: 'inspect_oslo_city',
    targetSelector: '[data-tour="city-inspect-oslo"]',
    titleAr: 'اختبر فارق خط العرض المغناطيسي (IGRF-14)',
    titleEn: 'Compare IGRF-14 Geomagnetic Latitude',
    descriptionAr:
      'قارن لماذا تتطلب أوسلو Kp ≈ 3.3 لرصد الشفق بينما تحتاج حلب والرياض أكثر من 9.5؛ جرّب تحليل أوسلو بنقرة واحدة.',
    descriptionEn:
      'See why Oslo reaches aurora around Kp 3.3 while Aleppo and Riyadh exceed 9.5—click Assess next to Oslo.',
    ctaHintAr: 'اضغط على زر «تحليل» بجانب أوسلو للانتقال للمرحلة الأخيرة',
    ctaHintEn: 'Click the highlighted Assess button for Oslo to advance',
  },
  {
    id: 'step-mcp-config',
    actionId: 'copy_mcp_config',
    targetSelector: '[data-tour="mcp-copy"]',
    titleAr: 'انسخ إعدادات خادم FastMCP للمطورين',
    titleEn: 'Copy FastMCP Config for Claude & Cursor',
    descriptionAr:
      'اربط أدوات HelioShield الفيزيائية الحتمية مباشرة داخل Claude Desktop أو Cursor، وحمّل ملفات التوثيق الهندسي الأربعة.',
    descriptionEn:
      'Plug HelioShield deterministic physics tools directly into Claude Desktop or Cursor, and download the 4 project specs.',
    ctaHintAr: 'اضغط على زر «نسخ الإعدادات» المحدد لإتمام الجولة التفاعلية',
    ctaHintEn: 'Click the highlighted Copy Config button to complete the tour',
  },
];

export interface TourState {
  status: 'idle' | 'active' | 'completed';
  stepIndex: number;
}

export type TourEvent =
  | { type: 'START' }
  | { type: 'NEXT' }
  | { type: 'PREV' }
  | { type: 'CLOSE' }
  | { type: 'ACTION_PERFORMED'; actionId: TourActionId };

export const INITIAL_TOUR_STATE: TourState = {
  status: 'idle',
  stepIndex: 0,
};

export function tourReducer(state: TourState, event: TourEvent): TourState {
  switch (event.type) {
    case 'START':
      return { status: 'active', stepIndex: 0 };
    case 'CLOSE':
      return { status: 'idle', stepIndex: 0 };
    case 'PREV':
      if (state.status !== 'active') return state;
      return {
        status: 'active',
        stepIndex: Math.max(0, state.stepIndex - 1),
      };
    case 'NEXT':
      if (state.status !== 'active') return state;
      if (state.stepIndex + 1 >= TOUR_STEPS.length) {
        return { status: 'completed', stepIndex: TOUR_STEPS.length - 1 };
      }
      return { status: 'active', stepIndex: state.stepIndex + 1 };
    case 'ACTION_PERFORMED': {
      if (state.status !== 'active') return state;
      const current = TOUR_STEPS[state.stepIndex];
      if (!current || current.actionId !== event.actionId) {
        return state;
      }
      if (state.stepIndex + 1 >= TOUR_STEPS.length) {
        return { status: 'completed', stepIndex: TOUR_STEPS.length - 1 };
      }
      return { status: 'active', stepIndex: state.stepIndex + 1 };
    }
    default:
      return state;
  }
}

export interface RectLike {
  top: number;
  left: number;
  width: number;
  height: number;
  bottom: number;
  right: number;
}

export interface PopoverPlacement {
  top: number;
  left: number;
  width: number;
  placement: 'bottom' | 'top';
}

/**
 * Computes a viewport-clamped popover coordinate below or above the spotlighted element
 * so the tour card never overlaps the target or clips off-screen on desktop or mobile.
 */
export function computePopoverPosition(
  targetRect: RectLike,
  viewportWidth: number,
  viewportHeight: number,
  cardEstimatedHeight = 235
): PopoverPlacement {
  const margin = 14;
  const gap = 16;
  const width = Math.min(370, Math.max(260, viewportWidth - margin * 2));

  const spaceBelow = viewportHeight - targetRect.bottom - gap;
  const spaceAbove = targetRect.top - gap;

  let placement: 'bottom' | 'top' = 'bottom';
  let top: number;

  if (spaceBelow >= cardEstimatedHeight || spaceBelow >= spaceAbove) {
    placement = 'bottom';
    top = Math.min(
      viewportHeight - cardEstimatedHeight - margin,
      Math.max(margin, targetRect.bottom + gap)
    );
  } else {
    placement = 'top';
    top = Math.max(margin, targetRect.top - cardEstimatedHeight - gap);
  }

  const centerLeft = targetRect.left + targetRect.width / 2 - width / 2;
  const left = Math.min(
    viewportWidth - width - margin,
    Math.max(margin, centerLeft)
  );

  return {
    top: Math.round(top),
    left: Math.round(left),
    width: Math.round(width),
    placement,
  };
}

export function getTourCopy(language: Language) {
  return language === 'ar'
    ? {
        launchBtn: 'جولة تفاعلية (6 خطوات)',
        stepOf: (cur: number, total: number) => `المرحلة ${cur} من ${total}`,
        back: 'السابق',
        skipStep: 'تخطي للمرحلة التالية',
        finishTour: 'إنهاء الجولة',
        completedTitle: 'أتممت جولة HelioShield AI بنجاح',
        completedBody:
          'تعرّفت الآن على محاكاة عاصفة مايو 2024 G5، وتحليل القطاعات الأربعة، والسلسلة السببية من الشمس للأرض، ومصفوفة IGRF-14، وبروتوكول FastMCP.',
        returnLiveBtn: 'العودة للبيانات الحية الآن',
        stayHereBtn: 'متابعة الاستكشاف',
      }
    : {
        launchBtn: 'Interactive Tour (6 Steps)',
        stepOf: (cur: number, total: number) => `Step ${cur} of ${total}`,
        back: 'Back',
        skipStep: 'Next Step',
        finishTour: 'Exit Tour',
        completedTitle: 'HelioShield AI Tour Complete',
        completedBody:
          'You explored the May 2024 G5 storm replay, all 4 operational sectors, the Sun-to-Earth causal drawer, IGRF-14 city matrix, and FastMCP setup.',
        returnLiveBtn: 'Switch Back to Live Telemetry',
        stayHereBtn: 'Keep Exploring',
      };
}
