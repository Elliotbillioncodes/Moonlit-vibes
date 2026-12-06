import { useState } from 'react';
import { motion } from 'framer-motion';
import type { ArtworkSpec } from '@/src/types/music';

interface AlbumArtworkProps {
  artwork: ArtworkSpec;
  title: string;
  coverImageUrl?: string;
  layoutId?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  roundedClass?: string;
}

const SIZE_CLASSES: Record<NonNullable<AlbumArtworkProps['size']>, string> = {
  xs: 'w-10 h-10',
  sm: 'w-12 h-12',
  md: 'w-full aspect-square',
  lg: 'w-44 h-44 sm:w-52 sm:h-52',
  xl: 'w-60 h-60 sm:w-72 sm:h-72',
};

export const ALBUM_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 30,
  mass: 0.9,
};

export function AlbumArtwork({
  artwork,
  title,
  coverImageUrl,
  layoutId,
  size = 'md',
  className = '',
  roundedClass = 'rounded-xl',
}: AlbumArtworkProps) {
  const { primaryHex, secondaryHex, accentHex, motif } = artwork;
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <motion.div
      layoutId={layoutId}
      transition={ALBUM_SPRING}
      aria-label={title}
      className={`relative overflow-hidden select-none shrink-0 border border-white/10 ${SIZE_CLASSES[size]} ${roundedClass} ${className}`}
      style={{
        background: `radial-gradient(circle at 25% 20%, ${primaryHex} 0%, ${secondaryHex} 85%)`,
      }}
    >
      {coverImageUrl && !imgFailed ? (
        <img
          src={coverImageUrl}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover block"
        />
      ) : (
        <svg
          viewBox="0 0 200 200"
          className="w-full h-full block"
          aria-hidden="true"
        >
        <defs>
          <radialGradient id={`glow-${artwork.seed}`} cx="72%" cy="28%" r="55%">
            <stop offset="0%" stopColor={accentHex} stopOpacity="0.48" />
            <stop offset="100%" stopColor={accentHex} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="200" height="200" fill={`url(#glow-${artwork.seed})`} />

        {motif === 'lunar' && (
          <>
            <circle cx="132" cy="64" r="34" fill={accentHex} fillOpacity="0.82" />
            <circle cx="144" cy="56" r="30" fill={secondaryHex} />
            <path
              d="M0 148 Q 55 124 105 148 T 200 142 L 200 200 L 0 200 Z"
              fill={secondaryHex}
              fillOpacity="0.72"
            />
          </>
        )}

        {motif === 'waves' && (
          <>
            <circle cx="54" cy="58" r="24" fill={accentHex} fillOpacity="0.55" />
            <path
              d="M0 120 Q 50 96 100 120 T 200 118"
              fill="none"
              stroke={accentHex}
              strokeWidth="2.5"
              strokeOpacity="0.6"
            />
            <path
              d="M0 144 Q 55 120 110 144 T 200 140"
              fill="none"
              stroke={accentHex}
              strokeWidth="2"
              strokeOpacity="0.4"
            />
            <path
              d="M0 168 Q 60 146 120 168 T 200 164"
              fill="none"
              stroke="#F4F1FA"
              strokeWidth="1.5"
              strokeOpacity="0.25"
            />
          </>
        )}

        {motif === 'prism' && (
          <>
            <polygon
              points="100,32 162,150 38,150"
              fill="none"
              stroke={accentHex}
              strokeWidth="2"
              strokeOpacity="0.65"
            />
            <polygon
              points="100,56 140,136 60,136"
              fill={accentHex}
              fillOpacity="0.16"
            />
            <line
              x1="12"
              y1="112"
              x2="188"
              y2="82"
              stroke="#F4F1FA"
              strokeWidth="1.5"
              strokeOpacity="0.35"
            />
          </>
        )}

        {motif === 'eclipse' && (
          <>
            <circle
              cx="100"
              cy="96"
              r="46"
              fill="none"
              stroke={accentHex}
              strokeWidth="2"
              strokeOpacity="0.7"
            />
            <circle cx="100" cy="96" r="34" fill={secondaryHex} stroke="#F4F1FA" strokeOpacity="0.2" />
            <circle cx="130" cy="68" r="7" fill={accentHex} fillOpacity="0.85" />
          </>
        )}

        {motif === 'orb' && (
          <>
            <circle cx="100" cy="94" r="44" fill={accentHex} fillOpacity="0.24" />
            <circle cx="100" cy="94" r="26" fill={accentHex} fillOpacity="0.62" />
            <ellipse
              cx="100"
              cy="104"
              rx="68"
              ry="16"
              fill="none"
              stroke="#F4F1FA"
              strokeOpacity="0.25"
              strokeWidth="1.5"
            />
          </>
        )}

        {motif === 'horizon' && (
          <>
            <circle cx="100" cy="112" r="38" fill={accentHex} fillOpacity="0.52" />
            <rect x="0" y="118" width="200" height="82" fill={secondaryHex} fillOpacity="0.85" />
            <line
              x1="18"
              y1="118"
              x2="182"
              y2="118"
              stroke={accentHex}
              strokeWidth="2"
              strokeOpacity="0.7"
            />
          </>
        )}
        </svg>
      )}
    </motion.div>
  );
}
