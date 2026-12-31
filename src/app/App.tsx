import { useEffect, useMemo, useRef, useState } from 'react';

import type { NewPlayer, ProfileChanges } from '../data/ports';
import { BLOCKS, getLevelInfo, LAST_LEVEL_ID, LEVEL_COUNT } from '../domain/catalog';
import { getCalendarDateString } from '../domain/dates';
import { getDailyStatus, getLevelAccess, getStartingLives } from '../domain/progression';
import { MAX_LIVES } from '../domain/scoring';
import type { PlayContext, PlayerProfile } from '../domain/types';
import { AvatarCreatorModal } from '../features/auth/AvatarCreatorModal';
import { LeaderboardView } from '../features/leaderboard/LeaderboardView';
import { ArchipelagoMapView } from '../features/map/ArchipelagoMapView';
import { LevelPlayModal } from '../features/play/LevelPlayModal';
import { RulesGuideView } from '../features/rules-guide/RulesGuideView';
import { TeacherAdminPanelModal } from '../features/teacher/TeacherAdminPanelModal';
import { TeacherAuthModal } from '../features/teacher/TeacherAuthModal';
import { AvatarSVG } from '../ui/AvatarSVG';
import { backend } from './backend';

type Tab = 'map' | 'ranking' | 'rules';

const NOTICE_DURATION_MS = 5000;
// How often a player in the middle of a level asks whether a teacher has given them a life.
const PROFILE_REFRESH_MS = 15000;
const SAVE_ERROR_NOTICE = '⚠️ No se ha podido guardar. Comprueba tu conexión e inténtalo de nuevo.';

export default function App() {
  const [studentProfile, setStudentProfile] = useState<PlayerProfile | null>(null);
  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>('map');
  const [selectedBlock, setSelectedBlock] = useState(BLOCKS[0].id);
  const [activeLevelId, setActiveLevelId] = useState<number | null>(null);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [teacherMode, setTeacherMode] = useState(false);
  const [showTeacherPinModal, setShowTeacherPinModal] = useState(false);
  const [showTeacherPanel, setShowTeacherPanel] = useState(false);
  const [isSyncingPlayers, setIsSyncingPlayers] = useState(false);
  const [dayOffset, setDayOffset] = useState(0);
  const [toastNotice, setToastNotice] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Counts changes to the signed-in player's data, to tell a fresh answer from a stale one. */
  const profileVersion = useRef(0);

  /** `sticky` notices stay until dismissed; use for anything the reader must copy down. */
  const showNotice = (msg: string, { sticky = false } = {}) => {
    setToastNotice(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = sticky ? null : setTimeout(() => setToastNotice(null), NOTICE_DURATION_MS);
  };

  const todayKey = useMemo(() => getCalendarDateString(dayOffset), [dayOffset]);
  const context: PlayContext = useMemo(() => ({ today: todayKey, teacherMode }), [todayKey, teacherMode]);
  const dailyStatus = useMemo(() => getDailyStatus(studentProfile, todayKey), [studentProfile, todayKey]);
  const leaderboard = useMemo(() => [...players].sort((a, b) => b.score - a.score), [players]);

  /** Puts a changed profile into the screen state: the player list, and the session if it is the signed-in player. */
  const applyProfile = (updated: PlayerProfile) => {
    profileVersion.current += 1;
    setStudentProfile((current) => (current?.id === updated.id ? updated : current));
    setPlayers((list) => list.map((p) => (p.id === updated.id ? updated : p)));
  };

  /**
   * Reloads the signed-in player's saved data, so that what a teacher changes from another
   * device (an extra life, the next island, the daily limit) reaches a screen that is
   * already open. Resolves to the fresh profile, or null if there was nothing to apply.
   */
  const refreshMyProfile = async (): Promise<PlayerProfile | null> => {
    const version = profileVersion.current;
    try {
      const fresh = await backend.restoreSession();
      // Something was saved from this screen while we were asking: that answer is newer.
      if (!fresh || version !== profileVersion.current) return null;
      applyProfile(fresh);
      return fresh;
    } catch (error) {
      console.error(error);
      return null;
    }
  };

  /** Runs a save and tells the player if it did not go through. */
  const save = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      console.error(error);
      showNotice(SAVE_ERROR_NOTICE);
    }
  };

  const refreshPlayers = async (silent = true) => {
    setIsSyncingPlayers(true);
    try {
      const list = await backend.listPlayers();
      setPlayers(list);
      if (!silent) showNotice(`🔄 Lista actualizada: ${list.length} participante(s).`);
    } catch (error) {
      console.error(error);
      if (!silent) showNotice('⚠️ No se ha podido actualizar la lista.');
    } finally {
      setIsSyncingPlayers(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([backend.restoreSession(), backend.listPlayers()])
      .then(([saved, list]) => {
        if (cancelled) return;
        setPlayers(list);
        if (saved) {
          setStudentProfile(saved);
          setSelectedBlock(getLevelInfo(saved.currentLevel).block);
        } else {
          setShowAvatarModal(true);
        }
      })
      .catch(() => {
        if (!cancelled) setShowAvatarModal(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const signedInId = studentProfile?.id;
  const isPlayingLevel = activeLevelId !== null;

  // Coming back to the tab is when a player expects to see what the teacher just did.
  useEffect(() => {
    if (!signedInId) return;
    const onReturn = () => {
      if (document.visibilityState === 'visible') refreshMyProfile();
    };
    window.addEventListener('focus', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      window.removeEventListener('focus', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
    };
    // refreshMyProfile only uses refs and state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedInId]);

  // In a level the player does not leave the tab, so ask from time to time.
  useEffect(() => {
    if (!signedInId || !isPlayingLevel || teacherMode) return;
    const timer = setInterval(refreshMyProfile, PROFILE_REFRESH_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedInId, isPlayingLevel, teacherMode]);

  // Session

  const enterGame = (profile: PlayerProfile) => {
    setStudentProfile(profile);
    refreshPlayers();
    setSelectedBlock(getLevelInfo(profile.currentLevel).block);
    setShowAvatarModal(false);
    showNotice(
      `✅ Partida cargada para ${profile.name}. ¡Isla ${Math.min(LAST_LEVEL_ID, profile.currentLevel)} lista!`,
    );
  };

  // Errors from these three reach the form, which shows them next to the fields.
  const handleSignIn = async (username: string, password: string) => {
    enterGame(await backend.signIn(username, password));
  };

  const handleSignUp = async (player: NewPlayer) => {
    enterGame(await backend.signUp(player));
  };

  const handleSaveProfileChanges = async (changes: ProfileChanges, newPassword: string | null) => {
    if (newPassword) await backend.changePassword(newPassword);
    applyProfile(await backend.updateProfile(changes));
    setShowAvatarModal(false);
    showNotice('✅ Cambios guardados.');
  };

  const handleSignOut = () =>
    save(async () => {
      await backend.signOut();
      setStudentProfile(null);
      setActiveLevelId(null);
      // Teacher powers belong to whoever switched them on, not to the next person at this device.
      setTeacherMode(false);
      setShowTeacherPanel(false);
      setShowAvatarModal(true);
      showNotice(
        '👋 Sesión cerrada. Introduce tu nombre de usuario y contraseña para volver a entrar cuando quieras.',
      );
    });

  // Playing

  const handleSelectLevel = async (levelId: number) => {
    if (!studentProfile) {
      setShowAvatarModal(true);
      return;
    }
    let profile = studentProfile;
    // Before telling a player an island is closed, check whether a teacher has opened it.
    if (getLevelAccess(profile, levelId, context) !== 'open') {
      profile = (await refreshMyProfile()) ?? profile;
    }
    switch (getLevelAccess(profile, levelId, context)) {
      case 'locked':
        showNotice(`🔒 Esta isla está bloqueada. Primero debes superar la Isla ${profile.currentLevel}.`);
        return;
      case 'completed-today':
        showNotice('🌅 ¡Ya superaste una isla hoy! Vuelve mañana para desbloquear la siguiente.');
        return;
      case 'failed-today':
        showNotice('💔 Agotaste tus 3 vidas hoy en esta isla. Vuelve mañana para intentarlo de nuevo.');
        return;
      case 'open':
        setActiveLevelId(levelId);
    }
  };

  const handleLevelComplete = (levelId: number, livesLeft: number) =>
    save(async () => {
      const { profile, pointsDelta } = await backend.completeLevel(levelId, livesLeft, context);
      applyProfile(profile);
      setActiveLevelId(null);
      if (profile.currentLevel <= LAST_LEVEL_ID) setSelectedBlock(getLevelInfo(profile.currentLevel).block);
      showNotice(
        pointsDelta > 0
          ? `🎉 ¡Isla ${levelId} completada! +${pointsDelta} puntos añadidos.`
          : `✅ ¡Repaso de la Isla ${levelId} completado!`,
      );
    });

  const handleLevelFail = (levelId: number) =>
    save(async () => {
      applyProfile(await backend.failLevel(levelId, context));
      setActiveLevelId(null);
      showNotice('💔 Sin vidas por hoy. Descansa y vuelve mañana para volver a zarpar.');
    });

  const handleLifeLost = (levelId: number, livesLeft: number) =>
    save(async () => applyProfile(await backend.recordLivesLeft(levelId, livesLeft, context)));

  const handleUseExtraLife = (levelId: number, livesLeft: number) =>
    save(async () => {
      applyProfile(await backend.spendExtraLife(levelId, livesLeft, context));
      showNotice('❤️ ¡Has usado 1 vida extra otorgada por tu docente!');
    });

  // Teacher

  const handleToggleTeacherMode = () => {
    if (teacherMode) {
      setTeacherMode(false);
      setShowTeacherPanel(false);
      showNotice('🔒 Modo Docente desactivado.');
    } else if (backend.teacherAccess === 'none') {
      showNotice('🎓 El Modo Docente no está configurado en esta instalación.');
    } else if (backend.teacherAccess === 'pin') {
      setShowTeacherPinModal(true);
    } else {
      // Teacher powers come from the signed-in account; there is nothing to type.
      save(async () => {
        if (!(await handleVerifyTeacherPin(''))) {
          showNotice('🎓 Tu cuenta no tiene permisos de docente.');
        }
      });
    }
  };

  const handleVerifyTeacherPin = async (pin: string) => {
    const accepted = await backend.unlockTeacherMode(pin);
    if (accepted) {
      setShowTeacherPinModal(false);
      setTeacherMode(true);
      showNotice('🎓 Modo Docente activado.');
    }
    return accepted;
  };

  const handleTeacherGiveExtraLife = (target: PlayerProfile) =>
    save(async () => {
      applyProfile(await backend.grantExtraLife(target.id));
      showNotice(`❤️ +1 vida extra concedida a ${target.name}.`);
    });

  const handleTeacherUnlockNextLevel = (target: PlayerProfile) =>
    save(async () => {
      const updated = await backend.unlockNextLevel(target.id);
      applyProfile(updated);
      showNotice(
        `🔓 Desbloqueada la Isla ${Math.min(LAST_LEVEL_ID, updated.currentLevel)} para ${target.name}.`,
      );
    });

  const handleTeacherResetDailyBlock = (target: PlayerProfile) =>
    save(async () => {
      applyProfile(await backend.clearDailyLock(target.id));
      showNotice(`📅 Bloqueo diario levantado para ${target.name}.`);
    });

  /** Resolves to whether the password was changed, so the dialog knows whether to close. */
  const handleTeacherSetStudentPassword = async (target: PlayerProfile, newPassword: string) => {
    try {
      await backend.setPassword(target.id, newPassword);
      showNotice(`🔑 Contraseña de ${target.name} cambiada.`);
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  };

  const handleTeacherDeleteStudent = (target: PlayerProfile) =>
    save(async () => {
      await backend.removePlayer(target.id);
      setPlayers((list) => list.filter((p) => p.id !== target.id));
      if (studentProfile?.id === target.id) {
        setStudentProfile(null);
        setActiveLevelId(null);
        setShowAvatarModal(true);
      }
      showNotice(`🗑️ Participante ${target.name} eliminado.`);
    });

  return (
    <div className="min-h-screen flex flex-col bg-linear-to-b from-sky-950 via-slate-900 to-indigo-950 text-slate-900">
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-white/10 text-white px-3 sm:px-6 py-2.5 shadow-lg">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-linear-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-md text-xl">
              🧭
            </div>
            <div>
              <h1 className="font-black text-base sm:text-xl tracking-tight text-amber-300 leading-none">
                OrtoAventura
              </h1>
              <span className="text-[11px] text-sky-200 font-semibold">
                El Archipiélago de las Letras · {LEVEL_COUNT} Islas
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-1.5 bg-white/10 p-1 rounded-2xl">
            <button
              onClick={() => setActiveTab('map')}
              className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold transition ${activeTab === 'map' ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-200 hover:bg-white/10'}`}
            >
              🗺️ Mapa
            </button>
            <button
              onClick={() => {
                setActiveTab('ranking');
                refreshPlayers();
              }}
              className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold transition ${activeTab === 'ranking' ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-200 hover:bg-white/10'}`}
            >
              🏆 Ranking
            </button>
            <button
              onClick={() => setActiveTab('rules')}
              className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold transition ${activeTab === 'rules' ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-200 hover:bg-white/10'}`}
            >
              📖 Reglas
            </button>
          </nav>

          {studentProfile && (
            <div className="flex items-center gap-2.5 bg-white/10 border border-white/15 rounded-2xl px-2.5 py-1.5">
              <AvatarSVG config={studentProfile.avatar} size={42} showCompanion={true} />
              <div className="leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-xs sm:text-sm text-white">{studentProfile.name}</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-sky-500/30 text-sky-200">
                    {studentProfile.course}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-bold text-amber-300 mt-0.5">
                  <span>⭐ {studentProfile.score} pts</span>
                  <span>·</span>
                  <span>
                    🏝️ Isla {Math.min(LAST_LEVEL_ID, studentProfile.currentLevel)}/{LEVEL_COUNT}
                  </span>
                  {studentProfile.extraLives > 0 && (
                    <>
                      <span>·</span>
                      <span className="text-rose-300">❤️ +{studentProfile.extraLives}</span>
                    </>
                  )}
                </div>
              </div>
              <button
                onClick={() => setShowAvatarModal(true)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-sky-200 transition ml-1 text-xs"
                title="Editar avatar y contraseña"
              >
                ✏️
              </button>
              <button
                onClick={handleSignOut}
                className="p-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/40 text-rose-200 transition text-xs font-bold"
                title="Cerrar sesión / Cambiar usuario"
              >
                Salir
              </button>
            </div>
          )}
        </div>
      </header>

      {toastNotice && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-70 w-[92%] max-w-lg bg-slate-900 text-white border-2 border-amber-400 px-4 py-3 rounded-2xl shadow-2xl flex items-center justify-between gap-3">
          <span className="text-xs sm:text-sm font-bold">{toastNotice}</span>
          <button onClick={() => setToastNotice(null)} className="text-slate-400 hover:text-white font-bold">
            ✕
          </button>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-20">
        {activeTab === 'map' && (
          <ArchipelagoMapView
            selectedBlock={selectedBlock}
            setSelectedBlock={setSelectedBlock}
            studentProfile={studentProfile}
            teacherMode={teacherMode}
            dailyStatus={dailyStatus}
            onSelectLevel={handleSelectLevel}
          />
        )}

        {activeTab === 'ranking' && (
          <LeaderboardView
            players={leaderboard}
            currentPlayerId={studentProfile?.id ?? null}
            onRefreshPlayers={() => refreshPlayers(false)}
            isSyncing={isSyncingPlayers}
          />
        )}

        {activeTab === 'rules' && <RulesGuideView />}
      </main>

      <div className="fixed bottom-3 left-3 z-40 flex flex-wrap items-center gap-2 bg-slate-900/95 text-white border border-white/20 px-3 py-2 rounded-2xl shadow-xl text-xs">
        <button
          onClick={handleToggleTeacherMode}
          className={`px-2.5 py-1 rounded-xl font-extrabold transition ${teacherMode ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 hover:bg-white/20 text-slate-200'}`}
        >
          🎓 Modo Docente: {teacherMode ? 'ON' : 'OFF'}
        </button>

        {teacherMode && (
          <>
            <button
              onClick={() => {
                setShowTeacherPanel(true);
                refreshPlayers();
              }}
              className="px-2.5 py-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 font-extrabold border border-emerald-400/40"
            >
              👥 Gestionar Alumnos
            </button>
            {backend.canSimulateDays && (
              <button
                onClick={() => {
                  setDayOffset((d) => d + 1);
                  showNotice('📅 Simulado avance al día siguiente.');
                }}
                className="px-2.5 py-1 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 font-bold border border-amber-400/40"
              >
                📅 Día +1 ({todayKey})
              </button>
            )}
          </>
        )}
      </div>

      {activeLevelId !== null && studentProfile && (
        <LevelPlayModal
          levelId={activeLevelId}
          studentProfile={studentProfile}
          initialLives={teacherMode ? MAX_LIVES : getStartingLives(studentProfile, activeLevelId, todayKey)}
          teacherMode={teacherMode}
          onClose={() => setActiveLevelId(null)}
          onComplete={handleLevelComplete}
          onFail={handleLevelFail}
          onLifeLost={handleLifeLost}
          onUseExtraLife={handleUseExtraLife}
        />
      )}

      {showAvatarModal && (
        <AvatarCreatorModal
          requiresClassCode={backend.requiresClassCode}
          initialProfile={studentProfile}
          onSignIn={handleSignIn}
          onSignUp={handleSignUp}
          onSaveChanges={handleSaveProfileChanges}
          onClose={studentProfile ? () => setShowAvatarModal(false) : undefined}
        />
      )}

      {showTeacherPinModal && (
        <TeacherAuthModal onVerify={handleVerifyTeacherPin} onClose={() => setShowTeacherPinModal(false)} />
      )}

      {showTeacherPanel && teacherMode && (
        <TeacherAdminPanelModal
          students={leaderboard}
          onGiveExtraLife={handleTeacherGiveExtraLife}
          onUnlockNextLevel={handleTeacherUnlockNextLevel}
          onResetDailyBlock={handleTeacherResetDailyBlock}
          onSetStudentPassword={handleTeacherSetStudentPassword}
          onDeleteStudent={handleTeacherDeleteStudent}
          onRefreshPlayers={() => refreshPlayers(false)}
          isSyncing={isSyncingPlayers}
          onClose={() => setShowTeacherPanel(false)}
        />
      )}
    </div>
  );
}
