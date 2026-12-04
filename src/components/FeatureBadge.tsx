import React, { useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import type { FeatureBadgeCategory, FeatureBadgeIconKey, MustWatchBadge } from '../types';
import { getAllPreviewFeatureBadges } from '../utils/feeds';

interface FeatureBadgeProps {
  badge: MustWatchBadge;
  compact?: boolean;
}

const CATEGORY_STYLES: Record<FeatureBadgeCategory, string> = {
  tension:
    'border-amber-500/40 bg-amber-500/12 text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/12 dark:text-amber-300',
  offense:
    'border-rose-500/40 bg-rose-500/12 text-rose-800 dark:border-rose-400/35 dark:bg-rose-400/12 dark:text-rose-300',
  defense:
    'border-emerald-500/40 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-400/12 dark:text-emerald-300',
};

function renderBadgeSvg(iconKey: FeatureBadgeIconKey) {
  const common = {
    width: 14,
    height: 14,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.1,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'shrink-0',
    'aria-hidden': true as const,
  };

  switch (iconKey) {
    case 'close-game':
      return (
        <svg {...common}>
          <path d="M8 7l-4 5 4 5" />
          <path d="M16 7l4 5-4 5" />
          <path d="M12 5v14" />
        </svg>
      );
    case 'rivalry':
      return (
        <svg {...common}>
          <path d="M14.5 17.5L3 6V3h3l11.5 11.5" />
          <path d="M13 19l6-6" />
          <path d="M16 16l4 4" />
          <path d="M9.5 17.5L21 6V3h-3L6.5 14.5" />
          <path d="M5 19l6-6" />
        </svg>
      );
    case 'back-to-back':
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 10h18" />
          <path d="M8 3v4" />
          <path d="M16 3v4" />
          <path d="M8 15h3l2-2v4" />
        </svg>
      );
    case 'overtime':
      return (
        <svg {...common}>
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l2.5 2.5" />
          <path d="M10 2h4" />
        </svg>
      );
    case 'double-ot':
      return (
        <svg {...common}>
          <circle cx="10" cy="14" r="6.5" />
          <circle cx="15.5" cy="9.5" r="5" />
          <path d="M10 11.5v2.5l1.8 1.2" />
        </svg>
      );
    case 'comeback':
      return (
        <svg {...common}>
          <path d="M9 14l-4-4 4-4" />
          <path d="M5 10h9a5 5 0 1 1 0 10h-3" />
        </svg>
      );
    case 'clutch':
      return (
        <svg {...common}>
          <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
        </svg>
      );
    case 'high-pace':
      return (
        <svg {...common}>
          <path d="M12 3c2.5 3 5 5.4 5 9a5 5 0 1 1-10 0c0-2 .8-3.8 2.2-5.4.2 1.6 1 2.7 2.2 3.1C11 7.2 11.4 5 12 3z" />
        </svg>
      );
    case 'points-40':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 14.5l5-5" />
          <path d="M10 9h4.5v4.5" />
        </svg>
      );
    case 'points-50':
      return (
        <svg {...common}>
          <path d="M12 3l2.4 4.8 5.3.8-3.8 3.7.9 5.3L12 15l-4.8 2.6.9-5.3L4.3 8.6l5.3-.8L12 3z" />
        </svg>
      );
    case 'points-60':
      return (
        <svg {...common}>
          <path d="M6 19h12" />
          <path d="M4 9l4 6h8l4-6-4 2-4-6-4 6-4-2z" />
        </svg>
      );
    case 'threes':
      return (
        <svg {...common}>
          <path d="M4 18c2-8 10-12 16-8" />
          <circle cx="18" cy="14" r="2.5" />
          <path d="M6 7h4l-2 2.5c1.4.2 2.2 1 2.2 2.2A2.3 2.3 0 0 1 7.8 14H6" />
        </svg>
      );
    case 'triple-double':
      return (
        <svg {...common}>
          <circle cx="12" cy="6" r="2.5" />
          <circle cx="6.5" cy="17" r="2.5" />
          <circle cx="17.5" cy="17" r="2.5" />
          <path d="M10.5 8L7.8 14.5" />
          <path d="M13.5 8l2.7 6.5" />
          <path d="M9 17h6" />
        </svg>
      );
    case 'near-triple-double':
      return (
        <svg {...common}>
          <circle cx="12" cy="6" r="2.5" />
          <circle cx="6.5" cy="17" r="2.5" />
          <circle cx="17.5" cy="17" r="2.5" strokeDasharray="2.5 2.5" />
          <path d="M10.5 8L7.8 14.5" />
          <path d="M9 17h6" />
        </svg>
      );
    case 'twenty-twenty':
      return (
        <svg {...common}>
          <rect x="3" y="6" width="8" height="12" rx="2" />
          <rect x="13" y="6" width="8" height="12" rx="2" />
          <path d="M6 10h2v4H6" />
          <path d="M16 10h2v4h-2" />
        </svg>
      );
    case 'assists':
      return (
        <svg {...common}>
          <circle cx="6" cy="16" r="2.5" />
          <circle cx="18" cy="8" r="2.5" />
          <path d="M8.2 14.5c2.2-2.5 4.2-4 7.3-5" />
          <path d="M13.5 7l2.5 2-1.5 2.8" />
        </svg>
      );
    case 'scoring-duel':
      return (
        <svg {...common}>
          <path d="M5 18L19 4" />
          <path d="M15 4h4v4" />
          <path d="M19 18L5 4" />
          <path d="M5 8V4h4" />
        </svg>
      );
    case 'efficient':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4.5" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'blocks':
      return (
        <svg {...common}>
          <path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3z" />
          <path d="M9 12l6-4" />
          <path d="M9 8l6 4" />
        </svg>
      );
    case 'steals':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M15 8l-6 8" />
          <path d="M9 11l-1 5 5-1" />
        </svg>
      );
    case 'rebounds':
      return (
        <svg {...common}>
          <path d="M5 17h14" />
          <path d="M12 15V5" />
          <path d="M8 9l4-4 4 4" />
          <circle cx="12" cy="19.5" r="1.5" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}

export const FeatureBadge: React.FC<FeatureBadgeProps> = ({ badge, compact = false }) => {
  const category: FeatureBadgeCategory = badge.category || 'tension';
  const styleClasses = CATEGORY_STYLES[category] || CATEGORY_STYLES.tension;
  const iconKey: FeatureBadgeIconKey = badge.iconKey || 'close-game';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold leading-none whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${styleClasses}`}
    >
      {renderBadgeSvg(iconKey)}
      <span>{badge.label}</span>
    </span>
  );
};

interface FeatureBadgePreviewPanelProps {
  onClose: () => void;
}

export const FeatureBadgePreviewPanel: React.FC<FeatureBadgePreviewPanelProps> = ({ onClose }) => {
  const [showRevealedExample, setShowRevealedExample] = useState(false);
  const groups = getAllPreviewFeatureBadges();

  return (
    <section
      className="hub-card rounded-2xl p-4 sm:p-6 mb-6 space-y-4"
      aria-label="Preview alle kenmerk-badges"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <p className="text-xs font-semibold tracking-tight" style={{ color: 'var(--team-accent)' }}>
            Voorbeeldmodus actief
          </p>
          <h2 className="text-base sm:text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            Alle Kenmerk-Badges &amp; SVG-Icoontjes
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Controleer hoe elke categorie en badge eruitziet met of zonder onthulde speler-/teamnamen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-dpad="preview"
            onClick={() => setShowRevealedExample((v) => !v)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer"
            style={{ color: showRevealedExample ? 'var(--team-accent)' : 'var(--text-primary)' }}
          >
            {showRevealedExample ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{showRevealedExample ? 'Voorbeeld: Spoilers onthuld' : 'Voorbeeld: Spoiler-vrij'}</span>
          </button>

          <button
            type="button"
            data-dpad="preview"
            onClick={onClose}
            aria-label="Sluit badge preview"
            className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="w-3.5 h-3.5" />
            <span>Verberg preview</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {groups.map((grp) => (
          <div key={grp.category} className="space-y-2.5">
            <h3 className="text-xs font-bold tracking-wide" style={{ color: 'var(--text-muted)' }}>
              {grp.categoryTitle}
            </h3>
            <div className="flex flex-wrap gap-2">
              {grp.badges.map((b) => (
                <FeatureBadge
                  key={b.id}
                  badge={{
                    ...b,
                    label: showRevealedExample && b.revealedLabel ? b.revealedLabel : b.label,
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
