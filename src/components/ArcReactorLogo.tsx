import React, { useId } from 'react';

interface ArcReactorLogoProps {
  size?: number;
  className?: string;
  glow?: boolean;
  spinning?: boolean;
}

/**
 * Geometric Arc Reactor emblem crafted for Friday.
 * Balanced sky-cyan to indigo accents that stay crisp in both light and dark themes.
 */
export const ArcReactorLogo: React.FC<ArcReactorLogoProps> = ({
  size = 48,
  className = '',
  glow = false,
  spinning = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const ringGradId = `arc-ring-${uid}`;
  const coreGradId = `arc-core-${uid}`;
  const glowFilterId = `arc-glow-${uid}`;

  // 10 evenly spaced coil segments around the outer turbine ring
  const segments = Array.from({ length: 10 }, (_, idx) => {
    const angleDeg = idx * 36;
    const rad = (angleDeg * Math.PI) / 180;
    const x1 = 50 + Math.cos(rad) * 32.5;
    const y1 = 50 + Math.sin(rad) * 32.5;
    const x2 = 50 + Math.cos(rad) * 41.5;
    const y2 = 50 + Math.sin(rad) * 41.5;
    return { x1, y1, x2, y2, idx };
  });

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${
        glow
          ? 'drop-shadow-[0_0_16px_rgba(56,189,248,0.38)] dark:drop-shadow-[0_0_24px_rgba(56,189,248,0.52)]'
          : ''
      } ${className}`}
    >
      <defs>
        <linearGradient id={ringGradId} x1="12" y1="10" x2="88" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="52%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#818cf8" />
        </linearGradient>
        <radialGradient id={coreGradId} cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor="#f0f9ff" />
          <stop offset="48%" stopColor="#7dd3fc" />
          <stop offset="88%" stopColor="#0284c7" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0.2" />
        </radialGradient>
        {glow && (
          <filter id={glowFilterId} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>

      {/* Outer precision ring & coil segments */}
      <g
        className={spinning ? 'animate-arc-spin origin-center' : ''}
        style={{ transformBox: 'view-box', transformOrigin: '50px 50px' }}
      >
        <circle
          cx="50"
          cy="50"
          r="43"
          stroke={`url(#${ringGradId})`}
          strokeWidth="2.8"
          strokeOpacity="0.88"
        />
        <circle
          cx="50"
          cy="50"
          r="31.5"
          stroke={`url(#${ringGradId})`}
          strokeWidth="1.6"
          strokeOpacity="0.5"
        />
        {segments.map((seg) => (
          <line
            key={seg.idx}
            x1={seg.x1}
            y1={seg.y1}
            x2={seg.x2}
            y2={seg.y2}
            stroke={`url(#${ringGradId})`}
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeOpacity={seg.idx % 2 === 0 ? 0.92 : 0.62}
          />
        ))}
      </g>

      {/* Inner energy ring */}
      <circle
        cx="50"
        cy="50"
        r="24.5"
        stroke="#38bdf8"
        strokeWidth="1.8"
        strokeOpacity="0.72"
      />

      {/* Luminous reactor core */}
      <circle
        cx="50"
        cy="50"
        r="19.5"
        fill={`url(#${coreGradId})`}
        filter={glow ? `url(#${glowFilterId})` : undefined}
      />

      {/* Subtle inverted triangular energy housing */}
      <path
        d="M50 67.5 L34.8 40.5 L65.2 40.5 Z"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeOpacity="0.92"
        fill="none"
      />

      {/* Center focal aperture */}
      <circle cx="50" cy="49.5" r="5.2" fill="#ffffff" fillOpacity="0.96" />
    </svg>
  );
};
