import { useMemo } from 'react';

import { BLOCKS, FIRST_LEVEL_ID, LAST_LEVEL_ID, LEVELS } from '../../domain/catalog';
import type { DailyStatus } from '../../domain/progression';
import type { PlayerProfile } from '../../domain/types';
import { IslandArtwork } from './IslandArtwork';

const ISLANDS_PER_ROW = 3;
/** Where the first, second and third island of a right-to-left row go on a wide screen. */
const RIGHT_TO_LEFT_COLUMN = ['sm:col-start-3', 'sm:col-start-2', 'sm:col-start-1'];
const ROUTE_LINE = 'border-dashed border-amber-200/50 pointer-events-none';
/**
 * Distance from the edge of a row to the centre of a column, `column` places in from that
 * edge. Matches the three-column grid below and its `sm:gap-8` (2rem) gap.
 */
const columnCentre = (column: number) => `calc((100% - 4rem) / 6 + ${column} * ((100% - 4rem) / 3 + 2rem))`;
// Where the route passes behind an island it is drawn faintly, so that it reads as going
// under the island and does not cross its drawing. These build the fade as a mask.
const FAINT = 'rgb(0 0 0 / 0.12)';
const SOLID = 'black';
/** About the radius of an island's halo, and the distance over which the line fades in. */
const ISLAND_RADIUS = '4.25rem';
const FADE = '0.75rem';
const mask = (direction: string, stops: string[]) => {
  const image = `linear-gradient(to ${direction}, ${stops.join(', ')})`;
  return { maskImage: image, WebkitMaskImage: image };
};
/** For the line along a row: islands sit at its two ends and, with three islands, at its middle. */
const rowLineMask = (islands: number) => {
  const stops: string[] = [];
  for (let i = 0; i < islands; i += 1) {
    const centre = `${(i / (islands - 1)) * 100}%`;
    if (i > 0) stops.push(`${SOLID} calc(${centre} - ${ISLAND_RADIUS} - ${FADE})`);
    stops.push(`${FAINT} calc(${centre} - ${ISLAND_RADIUS})`, `${FAINT} calc(${centre} + ${ISLAND_RADIUS})`);
    if (i < islands - 1) stops.push(`${SOLID} calc(${centre} + ${ISLAND_RADIUS} + ${FADE})`);
  }
  return mask('right', stops);
};
/** For a turn: both its ends are behind an island, on the side away from the edge of the map. */
const turnMask = (awayFromEdge: 'left' | 'right') =>
  mask(awayFromEdge === 'left' ? 'right' : 'left', [
    `${FAINT} ${ISLAND_RADIUS}`,
    `${SOLID} calc(${ISLAND_RADIUS} + ${FADE})`,
  ]);
/** From the line of one row down to the line of the next: `sm:space-y-10` plus `top-14`, plus the line itself. */
const TURN_BOTTOM = 'calc(-6rem - 4px)';

interface ArchipelagoMapViewProps {
  selectedBlock: number;
  setSelectedBlock: (blockId: number) => void;
  studentProfile: PlayerProfile | null;
  teacherMode: boolean;
  dailyStatus: DailyStatus;
  onSelectLevel: (levelId: number) => void;
}

export function ArchipelagoMapView({
  selectedBlock,
  setSelectedBlock,
  studentProfile,
  teacherMode,
  dailyStatus,
  onSelectLevel,
}: ArchipelagoMapViewProps) {
  const activeBlockMeta = BLOCKS.find((b) => b.id === selectedBlock) || BLOCKS[0];
  const blockLevels = useMemo(() => LEVELS.filter((lvl) => lvl.block === selectedBlock), [selectedBlock]);
  const currentLvl = studentProfile?.currentLevel ?? FIRST_LEVEL_ID;
  const completedMap = studentProfile?.completedLevels ?? {};

  // The islands are always listed in order. On screens wide enough for three per row the
  // route winds like a ship's course: one row runs left to right, the next right to left,
  // and a dashed line joins them, turning at the end of each row. That is done with styles
  // only, so a narrow screen simply shows the islands in order, one under another.
  const islandRows = useMemo(() => {
    const rows = [];
    for (let i = 0; i < blockLevels.length; i += ISLANDS_PER_ROW) {
      rows.push({
        rowIndex: i / ISLANDS_PER_ROW,
        items: blockLevels.slice(i, i + ISLANDS_PER_ROW),
        isLast: i + ISLANDS_PER_ROW >= blockLevels.length,
      });
    }
    return rows;
  }, [blockLevels]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {BLOCKS.map((blk) => {
          const isSelected = blk.id === selectedBlock;
          const totalInBlock = blk.range[1] - blk.range[0] + 1;
          const completedInBlock = LEVELS.filter(
            (l) => l.block === blk.id && Boolean(completedMap[l.id]),
          ).length;

          return (
            <button
              key={blk.id}
              onClick={() => setSelectedBlock(blk.id)}
              className={`text-left p-4 rounded-2xl border-2 transition-all ${
                isSelected
                  ? `bg-linear-to-br ${blk.color} text-white border-amber-300 shadow-xl scale-[1.02]`
                  : 'bg-slate-900/90 text-slate-200 border-white/10 hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider opacity-90">
                  {blk.shortName}
                </span>
                <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-black/25">
                  {completedInBlock}/{totalInBlock}
                </span>
              </div>
              <h3 className="font-black text-sm sm:text-base mt-1 leading-snug">{blk.name}</h3>
              <div className="w-full h-1.5 bg-black/30 rounded-full overflow-hidden mt-2.5">
                <div
                  className="h-full bg-amber-300 transition-all duration-500"
                  style={{ width: `${Math.round((completedInBlock / totalInBlock) * 100)}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {!teacherMode && (dailyStatus.completedToday || dailyStatus.failedToday) && (
        <div
          className={`p-4 rounded-2xl border-2 flex items-center gap-3 text-white shadow-lg ${dailyStatus.completedToday ? 'bg-emerald-950/90 border-emerald-400' : 'bg-rose-950/90 border-rose-400'}`}
        >
          <span className="text-2xl">📅</span>
          <div className="text-xs sm:text-sm">
            {dailyStatus.completedToday ? (
              <p className="font-bold">
                🌅 <span className="text-amber-300">¡Misión diaria cumplida!</span> Ya has superado tu isla de
                hoy. Puedes repasar islas anteriores o volver mañana para avanzar a la Isla{' '}
                {Math.min(LAST_LEVEL_ID, currentLvl)}.
              </p>
            ) : (
              <p className="font-bold">
                💔 <span className="text-rose-300">Sin vidas por hoy:</span> Agotaste tus 3 intentos en la
                Isla {currentLvl}. Vuelve mañana para volver a intentarlo.
              </p>
            )}
          </div>
        </div>
      )}

      <div className="relative rounded-3xl overflow-hidden border-2 border-sky-400/40 bg-linear-to-b from-sky-600 via-cyan-700 to-blue-950 p-4 sm:p-8 shadow-2xl">
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 25%, #ffffff 1.5px, transparent 1.5px), radial-gradient(circle at 75% 65%, #ffffff 1.5px, transparent 1.5px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div className="relative z-10 max-w-2xl mb-8">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/50 text-amber-300 text-xs font-extrabold border border-amber-300/30">
            ✨ Islas {activeBlockMeta.range[0]} a {activeBlockMeta.range[1]}
          </span>
          <h2 className="text-xl sm:text-3xl font-black text-white mt-2 drop-shadow-sm">
            {activeBlockMeta.name}
          </h2>
          <p className="text-xs sm:text-sm text-sky-100 mt-1">{activeBlockMeta.description}</p>
        </div>

        <div className="relative z-10 space-y-8 sm:space-y-10 max-w-5xl mx-auto py-2">
          {islandRows.map((row) => {
            const rightToLeft = row.rowIndex % 2 === 1;
            // Columns the row's first and last islands are in, counted from the left.
            const firstColumn = rightToLeft ? ISLANDS_PER_ROW - row.items.length : 0;
            const lastColumn = rightToLeft ? ISLANDS_PER_ROW - 1 : row.items.length - 1;
            return (
              <div key={row.rowIndex} className="relative">
                {/* The route along this row, from its first island to its last. */}
                <div
                  className={`hidden sm:block absolute top-14 ${ROUTE_LINE} border-t-4`}
                  style={{
                    left: columnCentre(firstColumn),
                    right: columnCentre(ISLANDS_PER_ROW - 1 - lastColumn),
                    ...(row.items.length > 1 ? rowLineMask(row.items.length) : {}),
                  }}
                />
                {/* The turn down to the next row, around the outside of the last island. */}
                {!row.isLast && (
                  <div
                    className={`hidden sm:block absolute top-14 ${ROUTE_LINE} border-y-4 ${
                      rightToLeft
                        ? 'left-0 border-l-4 rounded-l-[3rem]'
                        : 'right-0 border-r-4 rounded-r-[3rem]'
                    }`}
                    style={{
                      width: columnCentre(0),
                      bottom: TURN_BOTTOM,
                      ...turnMask(rightToLeft ? 'right' : 'left'),
                    }}
                  />
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8 items-start">
                  {row.items.map((lvl, position) => {
                    const isUnlocked = teacherMode || lvl.id <= currentLvl;
                    const record = completedMap[lvl.id];
                    const isCompleted = Boolean(record);
                    const isCurrent = lvl.id === currentLvl && currentLvl <= LAST_LEVEL_ID;

                    return (
                      <div
                        key={lvl.id}
                        className={`relative flex flex-col items-center text-center group ${
                          rightToLeft ? `sm:row-start-1 ${RIGHT_TO_LEFT_COLUMN[position]}` : ''
                        }`}
                      >
                        {isCurrent && studentProfile && (
                          // On a wide screen the tag floats above the island without taking up room,
                          // so the island stays level with its neighbours and on the route.
                          <div className="mb-1 sm:mb-0 sm:absolute sm:-top-6 sm:z-10 whitespace-nowrap px-3 py-1 rounded-full bg-slate-950/90 border border-amber-300 text-amber-300 text-[11px] font-black shadow-lg flex items-center gap-1.5 animate-bounce">
                            <span>⛵</span>
                            <span>{studentProfile.name}</span>
                          </div>
                        )}

                        <button
                          onClick={() => onSelectLevel(lvl.id)}
                          className={`relative flex flex-col items-center p-2 rounded-3xl transition-transform duration-300 focus:outline-hidden ${
                            isUnlocked ? 'hover:scale-105 cursor-pointer' : 'opacity-75 cursor-not-allowed'
                          }`}
                        >
                          <IslandArtwork
                            levelId={lvl.id}
                            isBoss={lvl.isBoss}
                            isUnlocked={isUnlocked}
                            isCompleted={isCompleted}
                            isCurrent={isCurrent}
                            accentColor={activeBlockMeta.islandAccent}
                          />

                          <div
                            className={`mt-1 px-3.5 py-2 rounded-2xl border-2 shadow-lg max-w-[220px] transition ${
                              lvl.isBoss
                                ? 'bg-linear-to-r from-rose-900 to-purple-950 border-amber-400 text-white'
                                : isCurrent
                                  ? 'bg-amber-300 border-amber-600 text-slate-950'
                                  : isCompleted
                                    ? 'bg-emerald-950/90 border-emerald-400 text-emerald-100'
                                    : isUnlocked
                                      ? 'bg-slate-900/90 border-sky-300/60 text-white'
                                      : 'bg-slate-900/75 border-slate-600 text-slate-400'
                            }`}
                          >
                            <p className="font-black text-xs sm:text-sm leading-tight">{lvl.title}</p>

                            {isCompleted && (
                              <div className="flex items-center justify-center gap-1 mt-1 text-[11px] font-extrabold text-amber-300">
                                <span>
                                  {'❤️'.repeat(record.livesLeft || 0)}
                                  {'🤍'.repeat(Math.max(0, 3 - (record.livesLeft || 0)))}
                                </span>
                                <span className="ml-1">+{record.score} pts</span>
                              </div>
                            )}

                            {!isCompleted && isCurrent && (
                              <span className="inline-block mt-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-sm bg-slate-950 text-amber-300">
                                ¡Zarpar aquí!
                              </span>
                            )}
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
