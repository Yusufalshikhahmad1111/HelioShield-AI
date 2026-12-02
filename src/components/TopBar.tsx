import type { Language } from '../lib/types';
import { t } from '../lib/i18n';

interface TopBarProps {
  language: Language;
  onToggleLanguage: () => void;
  activeSection: string;
  onNavigate: (sectionId: string) => void;
}

export function TopBar({
  language,
  onToggleLanguage,
  activeSection,
  onNavigate,
}: TopBarProps) {
  const copy = t(language);

  const navItems = [
    { id: 'decision-console', label: copy.navDecision },
    { id: 'solar-telemetry', label: copy.navTelemetry },
    { id: 'city-matrix', label: copy.navCities },
    { id: 'mcp-specs', label: copy.navMcp },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#26201B] bg-[#090807]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#decision-console"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('decision-console');
          }}
          className="font-display text-lg font-bold tracking-tight text-[#F5EFE6] transition-colors hover:text-[#FBBF24] whitespace-nowrap shrink-0"
        >
          HelioShield AI
        </a>

        {/* Zone 2: 4 Concise Single-Line Navigation Links */}
        <nav
          aria-label={language === 'ar' ? 'التنقل الرئيسي' : 'Primary navigation'}
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.id);
                }}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-[#FBBF24]'
                    : 'text-[#B8ADA0] hover:text-[#F5EFE6]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#F59E0B]"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Header Action (Language Switch) */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleLanguage}
            className="min-h-[38px] rounded-md border border-[#3B3025] bg-[#161310] px-4 py-1.5 text-xs font-semibold text-[#F5EFE6] transition-colors hover:border-[#F59E0B] hover:text-[#FBBF24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copy.switchLang}
          </button>
        </div>
      </div>
    </header>
  );
}
