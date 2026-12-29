import { LAST_LEVEL_ID, LEVEL_COUNT } from '../../domain/catalog';
import type { PlayerProfile } from '../../domain/types';
import { AvatarSVG } from '../../ui/AvatarSVG';

interface LeaderboardViewProps {
  /** Already sorted, best first. */
  players: PlayerProfile[];
  currentPlayerId: string | null;
  onRefreshPlayers: () => void;
  isSyncing: boolean;
}

export function LeaderboardView({
  players,
  currentPlayerId,
  onRefreshPlayers,
  isSyncing,
}: LeaderboardViewProps) {
  return (
    <div className="max-w-4xl mx-auto bg-white rounded-3xl shadow-2xl border-2 border-amber-300 overflow-hidden">
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 text-white flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg text-2xl">
            🏆
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-amber-300">Clasificación de Exploradores</h2>
            <p className="text-xs sm:text-sm text-sky-200">
              Conservar las 3 vidas intactas otorga bonificación máxima de puntos.
            </p>
          </div>
        </div>

        <button
          onClick={onRefreshPlayers}
          disabled={isSyncing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-amber-300 font-extrabold text-xs border border-amber-300/30 transition disabled:opacity-50"
        >
          <span>🔄 {isSyncing ? 'Actualizando...' : 'Actualizar lista'}</span>
        </button>
      </div>

      <div className="p-4 sm:p-6 divide-y divide-slate-200">
        {players.length === 0 ? (
          <div className="text-center py-10 px-4 text-slate-500 space-y-1.5">
            <div className="text-4xl mb-2">🏆</div>
            <p className="font-black text-base text-slate-700">
              Aún no hay exploradores registrados en la clasificación
            </p>
            <p className="text-xs text-slate-500">
              ¡Completa tu primera isla para inaugurar el medallero oficial!
            </p>
          </div>
        ) : (
          players.map((player, index) => {
            const isMe = player.id === currentPlayerId;

            return (
              <div
                key={player.id}
                className={`py-3.5 px-3 rounded-2xl flex items-center justify-between gap-3 ${isMe ? 'bg-amber-50 border-2 border-amber-400 my-1' : ''}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl font-black text-sm flex items-center justify-center shrink-0 ${
                      index === 0
                        ? 'bg-amber-400 text-slate-950'
                        : index === 1
                          ? 'bg-slate-300 text-slate-900'
                          : index === 2
                            ? 'bg-amber-700 text-white'
                            : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {index + 1}
                  </div>

                  <AvatarSVG config={player.avatar} size={46} showCompanion={true} />

                  <div className="truncate">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-sm sm:text-base text-slate-900 truncate">
                        {player.name}
                      </span>
                      {isMe && (
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-400 text-slate-950">
                          Tú
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-bold text-slate-500">
                      {player.course} · Isla {Math.min(LAST_LEVEL_ID, player.currentLevel)}/{LEVEL_COUNT} ·{' '}
                      {player.perfectLevels} perfectas
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-black text-base sm:text-lg text-amber-600">
                    {player.score.toLocaleString('es-ES')} pts
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
