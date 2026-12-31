interface IslandArtworkProps {
  levelId: number;
  isBoss: boolean;
  isUnlocked: boolean;
  isCompleted: boolean;
  isCurrent: boolean;
  accentColor: string;
  /** Name shown on the boat moored at the front of the island: the player's, on their current island. */
  boatName?: string;
}

export function IslandArtwork({
  levelId,
  isBoss,
  isUnlocked,
  isCompleted,
  isCurrent,
  accentColor,
  boatName,
}: IslandArtworkProps) {
  const variant = levelId % 4;
  return (
    <div className="relative w-32 h-28 sm:w-36 sm:h-32 flex items-center justify-center select-none">
      <div
        className={`absolute inset-1 rounded-full transition-all duration-500 ${
          isCurrent ? 'bg-cyan-300/35 animate-ping' : isUnlocked ? 'bg-cyan-400/20' : 'bg-slate-800/30'
        }`}
      />

      <svg viewBox="0 0 160 130" className="w-full h-full drop-shadow-xl overflow-visible">
        <ellipse
          cx="80"
          cy="86"
          rx="66"
          ry="28"
          fill={isUnlocked ? '#bae6fd' : '#475569'}
          opacity={isUnlocked ? '0.65' : '0.35'}
        />
        <ellipse
          cx="80"
          cy="82"
          rx="56"
          ry="23"
          fill={isUnlocked ? '#fde68a' : '#64748b'}
          stroke={isUnlocked ? '#f59e0b' : '#475569'}
          strokeWidth="2"
        />

        {isBoss ? (
          <g>
            <polygon
              points="38,80 65,30 95,30 122,80"
              fill={isUnlocked ? '#7f1d1d' : '#334155'}
              stroke="#1e293b"
              strokeWidth="2"
            />
            <polygon points="65,30 73,37 80,29 87,37 95,30" fill={isUnlocked ? '#f97316' : '#475569'} />
            <rect x="72" y="14" width="16" height="14" rx="2" fill={isUnlocked ? '#fbbf24' : '#475569'} />
          </g>
        ) : (
          <g>
            <path d="M36 80 C44 48, 116 48, 124 80 Z" fill={isUnlocked ? '#10b981' : '#475569'} />
            {variant === 0 && (
              <g>
                <path
                  d="M76 62 Q72 45 78 33"
                  stroke="#78350f"
                  strokeWidth="4"
                  fill="none"
                  strokeLinecap="round"
                />
                <path
                  d="M78 33 Q62 28 56 38"
                  stroke="#15803d"
                  strokeWidth="4"
                  fill="none"
                  strokeLinecap="round"
                />
                <path
                  d="M78 33 Q94 28 100 38"
                  stroke="#15803d"
                  strokeWidth="4"
                  fill="none"
                  strokeLinecap="round"
                />
                <path
                  d="M78 33 Q68 20 62 24"
                  stroke="#22c55e"
                  strokeWidth="3.5"
                  fill="none"
                  strokeLinecap="round"
                />
                <path
                  d="M78 33 Q88 20 94 24"
                  stroke="#22c55e"
                  strokeWidth="3.5"
                  fill="none"
                  strokeLinecap="round"
                />
              </g>
            )}
            {variant === 1 && (
              <g>
                <polygon points="73,62 76,32 84,32 87,62" fill="#f8fafc" stroke="#334155" strokeWidth="1.5" />
                <rect x="74.5" y="42" width="11" height="5" fill="#ef4444" />
                <circle cx="80" cy="29" r="4.5" fill={isUnlocked ? '#fde047' : '#94a3b8'} />
              </g>
            )}
            {variant === 2 && (
              <g>
                <path d="M68 64 Q64 50 68 40" stroke="#78350f" strokeWidth="3.5" fill="none" />
                <path
                  d="M68 40 Q56 36 52 44 M68 40 Q80 36 84 44"
                  stroke="#16a34a"
                  strokeWidth="3.5"
                  fill="none"
                />
                <path d="M92 65 Q96 52 92 43" stroke="#78350f" strokeWidth="3.5" fill="none" />
                <path
                  d="M92 43 Q82 39 78 46 M92 43 Q102 39 106 46"
                  stroke="#22c55e"
                  strokeWidth="3.5"
                  fill="none"
                />
              </g>
            )}
            {variant === 3 && (
              <g>
                <ellipse cx="64" cy="64" rx="14" ry="10" fill={isUnlocked ? '#059669' : '#334155'} />
                <line x1="84" y1="62" x2="84" y2="34" stroke="#f8fafc" strokeWidth="2.5" />
                <polygon points="84,34 102,40 84,46" fill={isUnlocked ? accentColor : '#64748b'} />
              </g>
            )}
          </g>
        )}
      </svg>

      {/* The number floats just above the island, clear of the tallest drawings (the
          lighthouse, the big palm and the volcano). */}
      <div
        className={`absolute -top-4 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-xs font-black border-2 shadow-md flex items-center gap-1 ${
          isBoss
            ? 'bg-rose-600 text-white border-amber-300'
            : isCompleted
              ? 'bg-emerald-500 text-white border-white'
              : isCurrent
                ? 'bg-amber-400 text-slate-950 border-white'
                : isUnlocked
                  ? 'bg-sky-600 text-white border-white'
                  : 'bg-slate-800 text-slate-300 border-slate-600'
        }`}
      >
        {isBoss && <span>👑</span>}
        <span>{levelId}</span>
        {isCompleted && <span>✓</span>}
        {!isUnlocked && <span>🔒</span>}
      </div>

      {/* The player's boat, bobbing on the water at the front of the island, below every drawing. */}
      {boatName && (
        <div className="absolute top-[72%] left-1/2 -translate-x-1/2 max-w-[11rem] whitespace-nowrap px-3 py-1 rounded-full bg-slate-950/90 border border-amber-300 text-amber-300 text-[11px] font-black shadow-lg flex items-center gap-1.5 animate-bounce">
          <span>⛵</span>
          <span className="truncate">{boatName}</span>
        </div>
      )}
    </div>
  );
}
