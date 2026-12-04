import React, { useState } from 'react';
import type { TeamSideInfo, ThemeMode } from '../types';
import {
  blendHex,
  getContrastTextColor,
  getHexLuminance,
  getTeamBranding,
  hexToRgba,
} from '../utils/branding';

interface TeamCrestProps {
  teamId: string;
  teamMeta?: Partial<TeamSideInfo> | null;
  size?: 'xs' | 'sm' | 'md';
  forceDarkSurface?: boolean;
  showLogos?: boolean;
  theme?: ThemeMode;
}

export const TeamCrest: React.FC<TeamCrestProps> = ({
  teamId,
  teamMeta = null,
  size = 'md',
  forceDarkSurface = false,
  showLogos = true,
  theme = 'dark',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const brand = getTeamBranding(teamId, teamMeta);
  const isDark = forceDarkSurface || theme === 'dark';
  const shouldShowLogo = showLogos && Boolean(brand.logoUrl) && !imgFailed;

  const sizeConfig =
    size === 'xs'
      ? { box: 'w-6 h-6 rounded-md tv-team-crest--xs', img: 'w-5 h-5', px: 20, txt: 'text-[9px]' }
      : size === 'sm'
        ? { box: 'w-9 h-9 rounded-lg', img: 'w-7 h-7', px: 28, txt: 'text-xs' }
        : { box: 'w-11 h-11 sm:w-12 sm:h-12 rounded-xl', img: 'w-9 h-9', px: 36, txt: 'text-xs sm:text-sm' };

  const primary = brand.primary;
  const secondary = brand.secondary;
  const primaryLum = getHexLuminance(primary);
  const secondaryLum = getHexLuminance(secondary);

  const visibleBorder = isDark
    ? primaryLum >= 0.09
      ? primary
      : secondaryLum >= 0.14
        ? secondary
        : blendHex(primary, '#FFFFFF', 0.45)
    : primaryLum <= 0.78
      ? primary
      : secondary;

  const fallbackText = getContrastTextColor(primary);
  const fallbackBorder =
    isDark && primaryLum < 0.08
      ? secondaryLum >= 0.16
        ? secondary
        : 'rgba(255,255,255,0.45)'
      : secondaryLum >= 0.14 || !isDark
        ? secondary
        : 'rgba(255,255,255,0.28)';

  const glowHex =
    primaryLum >= 0.09
      ? primary
      : secondaryLum >= 0.14
        ? secondary
        : blendHex(primary, '#FFFFFF', 0.45);
  const glowRadius = size === 'xs' ? '6px' : size === 'sm' ? '10px' : '14px';
  const glowOpacity = isDark ? 0.22 : 0.15;
  const crestShadow = `0 0 ${glowRadius} ${hexToRgba(glowHex, glowOpacity)}, 0 2px 6px rgba(0,0,0,0.22)`;

  const plateBg = isDark
    ? `radial-gradient(circle at 50% 35%, rgba(255, 255, 255, 0.98) 45%, ${blendHex('#F1F5F9', glowHex, 0.1)} 100%)`
    : `radial-gradient(circle at 50% 35%, #FFFFFF 55%, ${blendHex('#FFFFFF', glowHex, 0.06)} 100%)`;

  return (
    <div
      className={`tv-team-crest ${sizeConfig.box}`}
      title={brand.name}
      data-team-id={brand.id}
      style={{
        background: shouldShowLogo ? plateBg : primary,
        border: `2px solid ${shouldShowLogo ? visibleBorder : fallbackBorder}`,
        color: fallbackText,
        boxShadow: crestShadow,
      }}
    >
      {shouldShowLogo ? (
        <img
          src={brand.logoUrl}
          alt={`${brand.name} logo`}
          width={sizeConfig.px}
          height={sizeConfig.px}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className={`${sizeConfig.img} object-contain relative z-[1] pb-0.5`}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <span className={`${sizeConfig.txt} font-extrabold tracking-tight tabular-nums leading-none relative z-[1]`}>
          {brand.id}
        </span>
      )}
      <span
        className="tv-team-crest-bar"
        style={{ background: `linear-gradient(90deg, ${primary} 56%, ${secondary} 56%)` }}
        aria-hidden="true"
      />
    </div>
  );
};
