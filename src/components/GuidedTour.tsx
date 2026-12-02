import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, MousePointerClick, X } from 'lucide-react';
import type { Language } from '../lib/types';
import {
  computePopoverPosition,
  getTourCopy,
  TOUR_STEPS,
  type RectLike,
  type TourState,
} from '../lib/tour';

interface GuidedTourProps {
  language: Language;
  tourState: TourState;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
  onReturnLive: () => void;
}

const PAD = 7;

export function GuidedTour({
  language,
  tourState,
  onNext,
  onPrev,
  onClose,
  onReturnLive,
}: GuidedTourProps) {
  const [targetRect, setTargetRect] = useState<RectLike | null>(null);
  const [cardHeight, setCardHeight] = useState(305);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  const copy = getTourCopy(language);
  const currentStep =
    tourState.status === 'active' ? TOUR_STEPS[tourState.stepIndex] : null;

  // Measure actual rendered card height so top/bottom placement never overlaps the target button
  useLayoutEffect(() => {
    if (tourState.status !== 'active' || !cardRef.current) return;
    const measured = Math.ceil(cardRef.current.getBoundingClientRect().height);
    if (measured > 0 && Math.abs(measured - cardHeight) > 2) {
      setCardHeight(measured);
    }
  }, [tourState.status, tourState.stepIndex, language, viewport.w, cardHeight]);

  // Escape key closes tour cleanly
  useEffect(() => {
    if (tourState.status === 'idle') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tourState.status, onClose]);

  // Center target cleanly in viewport and keep spotlight tightly synced without transition lag
  useEffect(() => {
    if (tourState.status !== 'active' || !currentStep) {
      setTargetRect(null);
      return;
    }

    const measure = () => {
      const el = document.querySelector(currentStep.targetSelector);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport((prev) => (prev.w === vw && prev.h === vh ? prev : { w: vw, h: vh }));
      if (!el) {
        setTargetRect((prev) => (prev === null ? prev : null));
        return;
      }
      const r = el.getBoundingClientRect();
      setTargetRect((prev) => {
        if (
          prev &&
          Math.abs(prev.top - r.top) < 0.5 &&
          Math.abs(prev.left - r.left) < 0.5 &&
          Math.abs(prev.width - r.width) < 0.5 &&
          Math.abs(prev.height - r.height) < 0.5
        ) {
          return prev;
        }
        return {
          top: r.top,
          left: r.left,
          width: r.width,
          height: r.height,
          bottom: r.bottom,
          right: r.right,
        };
      });
    };

    const scrollToTarget = () => {
      const el = document.querySelector(currentStep.targetSelector);
      if (!el) return;
      el.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'center' });
      // Ensure target never sits underneath the 56px sticky header
      const after = el.getBoundingClientRect();
      if (after.top < 76) {
        window.scrollBy({ top: after.top - 96, behavior: 'instant' });
      }
      measure();
    };

    // Wait 1 animation frame so any layout change from the previous step (e.g. drawer open) settles, then center target
    let active = true;
    let loopRafId = 0;

    const tick = () => {
      if (!active) return;
      measure();
      loopRafId = window.requestAnimationFrame(tick);
    };

    const startRafId = window.requestAnimationFrame(() => {
      scrollToTarget();
      loopRafId = window.requestAnimationFrame(tick);
    });

    window.addEventListener('scroll', measure, true);
    window.addEventListener('resize', measure);

    return () => {
      active = false;
      window.cancelAnimationFrame(startRafId);
      window.cancelAnimationFrame(loopRafId);
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', measure);
    };
  }, [tourState.status, tourState.stepIndex, currentStep]);

  if (tourState.status === 'idle') {
    return null;
  }

  // Tour completion dialog (clean obsidian & solar amber card)
  if (tourState.status === 'completed') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={copy.completedTitle}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#050403]/84 p-4"
      >
        <div className="w-full max-w-md rounded-lg border border-[#543711] bg-[#14110E] p-6 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-6 w-6 text-[#4ADE80] shrink-0" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#F5EFE6]">{copy.completedTitle}</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={copy.finishTour}
              className="rounded-md p-1.5 text-[#9C8E7E] hover:bg-[#241E18] hover:text-[#F5EFE6] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-[#C7B9A8]">
            {copy.completedBody}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-md border border-[#3B3025] bg-[#1A1612] px-4 py-2 text-xs font-medium text-[#E5DACD] transition-colors hover:border-[#F59E0B] cursor-pointer"
            >
              {copy.stayHereBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                onReturnLive();
                onClose();
              }}
              className="min-h-[40px] rounded-md bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#090807] transition-colors hover:bg-[#FBBF24] cursor-pointer"
            >
              {copy.returnLiveBtn}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentStep) return null;

  // Cutout box bounds with padding around the live interactive element
  const cutout = targetRect
    ? {
        top: Math.max(0, targetRect.top - PAD),
        left: Math.max(0, targetRect.left - PAD),
        width: targetRect.width + PAD * 2,
        height: targetRect.height + PAD * 2,
        bottom: Math.min(viewport.h, targetRect.bottom + PAD),
        right: Math.min(viewport.w, targetRect.right + PAD),
      }
    : null;

  const popoverPos = cutout
    ? computePopoverPosition(cutout, viewport.w, viewport.h, cardHeight)
    : {
        top: Math.max(72, Math.round(viewport.h / 2 - cardHeight / 2)),
        left: Math.max(14, Math.round(viewport.w / 2 - 180)),
        width: Math.min(360, viewport.w - 28),
        placement: 'bottom' as const,
      };

  const stepNum = tourState.stepIndex + 1;
  const totalSteps = TOUR_STEPS.length;
  const isRtl = language === 'ar';

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-none"
      aria-live="polite"
    >
      {/* Viewport-sized SVG cutout mask + solar amber ring: 0 paint bloat and 0 pointer interception */}
      {cutout ? (
        <>
          <svg
            aria-hidden="true"
            className="fixed inset-0 h-full w-full pointer-events-none"
            width={viewport.w}
            height={viewport.h}
          >
            <defs>
              <mask id="helioshield-tour-mask">
                <rect x="0" y="0" width={viewport.w} height={viewport.h} fill="white" />
                <rect
                  x={cutout.left}
                  y={cutout.top}
                  width={cutout.width}
                  height={cutout.height}
                  rx="8"
                  ry="8"
                  fill="black"
                />
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width={viewport.w}
              height={viewport.h}
              fill="rgba(5, 4, 3, 0.74)"
              mask="url(#helioshield-tour-mask)"
            />
          </svg>
          <div
            aria-hidden="true"
            className="fixed rounded-lg border-2 border-[#F59E0B] pointer-events-none"
            style={{
              top: `${cutout.top}px`,
              left: `${cutout.left}px`,
              width: `${cutout.width}px`,
              height: `${cutout.height}px`,
              boxShadow: '0 0 0 3px rgba(245, 158, 11, 0.25), 0 0 22px rgba(245, 158, 11, 0.32)',
            }}
          />
        </>
      ) : (
        <div
          className="fixed inset-0 bg-[#050403]/70 pointer-events-none"
          aria-hidden="true"
        />
      )}

      {/* Floating Anchored Guide Card */}
      <div
        ref={cardRef}
        role="dialog"
        aria-label={isRtl ? currentStep.titleAr : currentStep.titleEn}
        className="fixed z-50 pointer-events-auto rounded-lg border border-[#5C3B10] bg-[#14110E] p-5 shadow-2xl"
        style={{
          top: `${popoverPos.top}px`,
          left: `${popoverPos.left}px`,
          width: `${popoverPos.width}px`,
        }}
      >
        {/* Header: Stage Counter + Close */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[#FBBF24]">
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-mono-tabular">{copy.stepOf(stepNum, totalSteps)}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.finishTour}
            className="rounded-md p-1 text-[#9C8E7E] transition-colors hover:bg-[#241E18] hover:text-[#F5EFE6] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Segmented Solar Progress Bar */}
        <div className="mt-2.5 grid grid-cols-6 gap-1" aria-hidden="true">
          {TOUR_STEPS.map((s, idx) => (
            <div
              key={s.id}
              className={`h-1 rounded-full transition-colors ${
                idx < stepNum ? 'bg-[#F59E0B]' : 'bg-[#2B231B]'
              }`}
            />
          ))}
        </div>

        {/* Stage Title & Plain Explanation */}
        <h3 className="mt-3.5 text-base font-bold text-[#F5EFE6] leading-snug">
          {isRtl ? currentStep.titleAr : currentStep.titleEn}
        </h3>
        <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#C7B9A8]">
          {isRtl ? currentStep.descriptionAr : currentStep.descriptionEn}
        </p>

        {/* Action Cue */}
        <div className="mt-3 flex items-start gap-2 rounded-md border border-[#3B2A14] bg-[#1C140A] px-3 py-2 text-xs text-[#FDE68A]">
          <MousePointerClick className="h-4 w-4 text-[#F59E0B] mt-0.5 shrink-0" aria-hidden="true" />
          <span>{isRtl ? currentStep.ctaHintAr : currentStep.ctaHintEn}</span>
        </div>

        {/* Navigation Footer */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#241E18] pt-3">
          <button
            type="button"
            onClick={onPrev}
            disabled={tourState.stepIndex === 0}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#322920] bg-[#181410] px-3 py-1.5 text-xs font-medium text-[#D8CEC2] transition-colors hover:border-[#F59E0B] disabled:opacity-40 cursor-pointer"
          >
            {isRtl ? (
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copy.back}
          </button>

          <button
            type="button"
            onClick={onNext}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-[#2A221A] px-3.5 py-1.5 text-xs font-semibold text-[#FBBF24] transition-colors hover:bg-[#3A2E21] cursor-pointer"
          >
            {copy.skipStep}
            {isRtl ? (
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
