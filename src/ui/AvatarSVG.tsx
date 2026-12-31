import type { AvatarConfig } from '../domain/types';
import { AVATAR_OPTIONS, DEFAULT_AVATAR } from './avatar-options';

interface AvatarSVGProps {
  config?: AvatarConfig;
  size?: number;
  showCompanion?: boolean;
}

// The head is a circle of radius 21 centred on (50, 45). Hair and hats follow a slightly
// larger circle (radius 22.5) over the top of it, so no strip of scalp shows above them.
const HAIR_SHORT = 'M27.9 41 A22.5 22.5 0 0 1 72.1 41 C65 31, 35 31, 27.9 41 Z';
const HAIR_FRINGE = 'M27.9 41 A22.5 22.5 0 0 1 72.1 41 C62 32, 38 32, 27.9 41 Z';
const BANDANA = 'M30.2 34 A22.5 22.5 0 0 1 33.6 29.5 L66.4 29.5 A22.5 22.5 0 0 1 69.8 34 Q50 31.5 30.2 34 Z';
const CAP = 'M29.8 35 A22.5 22.5 0 0 1 70.2 35 Z';

export function AvatarSVG({ config = DEFAULT_AVATAR, size = 72, showCompanion = false }: AvatarSVGProps) {
  const skinColor = AVATAR_OPTIONS.skin.find((s) => s.id === config.skin)?.color || '#f1c27d';
  const hairColor = AVATAR_OPTIONS.hairColor.find((h) => h.id === config.hairColor)?.color || '#5c3a21';
  const shirtColor = AVATAR_OPTIONS.shirtColor.find((c) => c.id === config.shirtColor)?.color || '#0284c7';
  const companionObj =
    AVATAR_OPTIONS.companion.find((c) => c.id === config.companion) || AVATAR_OPTIONS.companion[0];

  return (
    <div
      className="relative inline-flex items-center justify-center select-none"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full rounded-2xl bg-linear-to-b from-sky-200 to-sky-400 border-2 border-white shadow-md"
      >
        {/* The back of the long hair goes behind the neck, not over it. */}
        {config.hairStyle === 'long' && (
          <rect x="26" y="28" width="48" height="46" rx="18" fill={hairColor} />
        )}
        {/* The neck reaches down into the shirt, which is drawn over its lower end. The
            shoulders sit high enough to leave only a short neck showing. */}
        <rect x="43" y="62" width="14" height="22" rx="4" fill={skinColor} />
        <path d="M20 92 C20 68, 80 68, 80 92 L80 100 L20 100 Z" fill={shirtColor} />
        <circle cx="50" cy="45" r="21" fill={skinColor} />
        <circle cx="43" cy="44" r="2.5" fill="#0f172a" />
        <circle cx="57" cy="44" r="2.5" fill="#0f172a" />
        <path d="M44 53 Q50 58 56 53" stroke="#0f172a" strokeWidth="2.4" fill="none" strokeLinecap="round" />

        {config.hairStyle === 'short' && <path d={HAIR_SHORT} fill={hairColor} />}
        {config.hairStyle === 'long' && <path d={HAIR_FRINGE} fill={hairColor} />}
        {config.hairStyle === 'curly' && (
          <g fill={hairColor}>
            <circle cx="33" cy="31" r="7" />
            <circle cx="42" cy="25" r="8" />
            <circle cx="52" cy="24" r="8" />
            <circle cx="62" cy="27" r="7" />
            <circle cx="68" cy="34" r="6" />
          </g>
        )}
        {config.hairStyle === 'pirate' && (
          // A band tied round the head, knotted at the side, over short hair in the chosen colour.
          <g>
            <path d={HAIR_SHORT} fill={hairColor} />
            <path d="M71 36 Q80 38 82 47 L77.5 45.5 Q76 41 70 39.5 Z" fill="#881337" />
            <path d="M71 37 Q75 43 73 50 L69.8 47 Q71 43 68.5 39.5 Z" fill="#9f1239" />
            <circle cx="71.5" cy="37" r="3" fill="#881337" />
            <path d={BANDANA} fill="#9f1239" />
          </g>
        )}
        {config.hairStyle === 'cap' && (
          <g>
            <path d={CAP} fill="#1e293b" />
            <rect x="30" y="33" width="48" height="4.5" rx="2" fill="#f59e0b" />
          </g>
        )}
        {config.hairStyle === 'crown' && (
          <g>
            <path d={HAIR_SHORT} fill={hairColor} />
            <polygon
              points="34,27 38,16 45,24 50,14 55,24 62,16 66,27"
              fill="#fbbf24"
              stroke="#b45309"
              strokeWidth="1.2"
            />
          </g>
        )}

        {config.accessory === 'glasses' && (
          <g stroke="#0f172a" strokeWidth="2" fill="rgba(255,255,255,0.25)">
            <circle cx="43" cy="44" r="6" />
            <circle cx="57" cy="44" r="6" />
            <line x1="49" y1="44" x2="51" y2="44" />
          </g>
        )}
        {config.accessory === 'sunglasses' && (
          <g fill="#0f172a">
            <rect x="36" y="40" width="12" height="7" rx="2" />
            <rect x="52" y="40" width="12" height="7" rx="2" />
            <line x1="48" y1="43" x2="52" y2="43" stroke="#0f172a" strokeWidth="2" />
          </g>
        )}
        {config.accessory === 'eyepatch' && (
          <g>
            <line x1="31" y1="35" x2="69" y2="49" stroke="#0f172a" strokeWidth="2.2" />
            <circle cx="57" cy="44" r="6.2" fill="#0f172a" />
            <circle cx="57" cy="44" r="4.5" fill="none" stroke="#475569" strokeWidth="0.8" />
          </g>
        )}
        {config.accessory === 'monocle' && (
          // One gray line, like the glasses. The lens is tinted lighter than the skin so that
          // the rim stands out on dark skin as well as on light.
          <g stroke="#64748b" fill="none" strokeLinecap="round">
            <circle cx="57" cy="44" r="6.2" strokeWidth="2.2" fill="rgba(255,255,255,0.4)" />
            <path d="M63 44 Q67 54 63 63" strokeWidth="1.5" />
          </g>
        )}
        {config.accessory === 'headphones' && (
          <g>
            <path d="M27 44 C27 24, 73 24, 73 44" stroke="#334155" strokeWidth="4" fill="none" />
            <rect
              x="23"
              y="38"
              width="6"
              height="13"
              rx="3"
              fill="#f59e0b"
              stroke="#0f172a"
              strokeWidth="1.2"
            />
            <rect
              x="71"
              y="38"
              width="6"
              height="13"
              rx="3"
              fill="#f59e0b"
              stroke="#0f172a"
              strokeWidth="1.2"
            />
          </g>
        )}
      </svg>

      {showCompanion && (
        <span
          className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-white shadow-sm border border-slate-200 flex items-center justify-center text-base"
          title={companionObj.label}
        >
          {companionObj.emoji}
        </span>
      )}
    </div>
  );
}
