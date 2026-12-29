import type { AvatarConfig } from '../domain/types';
import { AVATAR_OPTIONS, DEFAULT_AVATAR } from './avatar-options';

interface AvatarSVGProps {
  config?: AvatarConfig;
  size?: number;
  showCompanion?: boolean;
}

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
        <path d="M20 96 C20 74, 80 74, 80 96 Z" fill={shirtColor} />
        <rect x="43" y="62" width="14" height="14" rx="4" fill={skinColor} />
        {config.hairStyle === 'long' && (
          <rect x="26" y="28" width="48" height="46" rx="18" fill={hairColor} />
        )}
        <circle cx="50" cy="45" r="21" fill={skinColor} />
        <circle cx="43" cy="44" r="2.5" fill="#0f172a" />
        <circle cx="57" cy="44" r="2.5" fill="#0f172a" />
        <path d="M44 53 Q50 58 56 53" stroke="#0f172a" strokeWidth="2.4" fill="none" strokeLinecap="round" />

        {config.hairStyle === 'short' && (
          <path d="M29 40 C29 22, 71 22, 71 40 C65 31, 35 31, 29 40 Z" fill={hairColor} />
        )}
        {config.hairStyle === 'long' && (
          <path d="M29 40 C29 22, 71 22, 71 40 C62 32, 38 32, 29 40 Z" fill={hairColor} />
        )}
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
          <g>
            <path d="M28 37 C28 21, 72 21, 72 37 Z" fill="#e11d48" />
            <rect x="27" y="34" width="46" height="5" rx="2" fill="#fbbf24" />
          </g>
        )}
        {config.hairStyle === 'cap' && (
          <g>
            <path d="M30 35 C30 21, 70 21, 70 35 Z" fill="#1e293b" />
            <rect x="30" y="33" width="48" height="4.5" rx="2" fill="#f59e0b" />
          </g>
        )}
        {config.hairStyle === 'crown' && (
          <g>
            <path d="M29 40 C29 22, 71 22, 71 40 C65 31, 35 31, 29 40 Z" fill={hairColor} />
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
          <g>
            <circle cx="57" cy="44" r="6.2" stroke="#eab308" strokeWidth="2.2" fill="rgba(255,255,255,0.2)" />
            <path d="M63 44 Q67 54 63 63" stroke="#eab308" strokeWidth="1.5" fill="none" />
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
