import { useMemo, useState, type FormEvent } from 'react';

import { FINISHED_LEVEL_ID, LAST_LEVEL_ID, LEVEL_COUNT } from '../../domain/catalog';
import type { PlayerProfile } from '../../domain/types';
import { PASSWORD_MIN_LENGTH } from '../../domain/username';
import { AvatarSVG } from '../../ui/AvatarSVG';

interface TeacherAdminPanelModalProps {
  students: PlayerProfile[];
  onGiveExtraLife: (student: PlayerProfile) => void;
  onUnlockNextLevel: (student: PlayerProfile) => void;
  onResetDailyBlock: (student: PlayerProfile) => void;
  /** Resolves to whether the password was changed. */
  onSetStudentPassword: (student: PlayerProfile, newPassword: string) => Promise<boolean>;
  onDeleteStudent: (student: PlayerProfile) => void;
  onRefreshPlayers: () => void;
  isSyncing: boolean;
  onClose: () => void;
}

export function TeacherAdminPanelModal({
  students,
  onGiveExtraLife,
  onUnlockNextLevel,
  onResetDailyBlock,
  onSetStudentPassword,
  onDeleteStudent,
  onRefreshPlayers,
  isSyncing,
  onClose,
}: TeacherAdminPanelModalProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<PlayerProfile | null>(null);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return students.filter(
      (s) => s.name.toLowerCase().includes(q) || s.username.includes(q) || s.course.toLowerCase().includes(q),
    );
  }, [students, searchTerm]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl border-2 border-emerald-400 overflow-hidden my-auto">
        <div className="bg-linear-to-r from-slate-900 via-emerald-950 to-slate-900 p-5 text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-black text-lg sm:text-xl text-emerald-300">
                👥 Panel Docente · Participantes ({filteredStudents.length})
              </h3>
            </div>
            <p className="text-xs text-slate-300">
              Concede vidas extra, desbloquea islas, levanta bloqueos, restablece claves o elimina usuarios.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onRefreshPlayers}
              disabled={isSyncing}
              className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 font-extrabold text-xs border border-emerald-400/40"
            >
              🔄 {isSyncing ? 'Actualizando...' : 'Actualizar lista'}
            </button>
            <button onClick={onClose} className="p-2 rounded-xl bg-white/10 hover:bg-white/20">
              ✕
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar participante por nombre, usuario o curso..."
            className="w-full px-4 py-2.5 rounded-xl border-2 border-slate-300 focus:border-emerald-500 outline-hidden font-bold text-sm"
          />

          {filteredStudents.length === 0 ? (
            <div className="text-center py-8 px-4 text-slate-600 text-sm font-semibold bg-slate-50 rounded-2xl border border-slate-200">
              Aún no aparecen participantes registrados.
            </div>
          ) : (
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              {filteredStudents.map((st) => {
                const isConfirmingDelete = confirmDeleteId === st.id;
                return (
                  <div
                    key={st.id}
                    className="p-4 rounded-2xl bg-slate-50 border-2 border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <AvatarSVG config={st.avatar} size={46} showCompanion={true} />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-black text-sm text-slate-900">{st.name}</span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-sm bg-sky-100 text-sky-800">
                            {st.course}
                          </span>
                          <span className="text-[11px] font-mono font-semibold text-slate-500">
                            {st.username}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-600 mt-1">
                          <span>
                            🏝️ Isla:{' '}
                            <strong className="text-slate-950">
                              {Math.min(LAST_LEVEL_ID, st.currentLevel)}/{LEVEL_COUNT}
                            </strong>
                          </span>
                          <span>
                            ⭐ Puntos: <strong className="text-amber-600">{st.score || 0}</strong>
                          </span>
                          <span>
                            ❤️ Vidas extra: <strong className="text-rose-600">{st.extraLives || 0}</strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => onGiveExtraLife(st)}
                        className="px-3 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-extrabold text-xs shadow-xs"
                      >
                        ❤️ +1 Vida
                      </button>
                      <button
                        onClick={() => onUnlockNextLevel(st)}
                        disabled={st.currentLevel >= FINISHED_LEVEL_ID}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-xs disabled:opacity-50"
                      >
                        🔓 Isla {Math.min(LAST_LEVEL_ID, st.currentLevel + 1)}
                      </button>
                      <button
                        onClick={() => onResetDailyBlock(st)}
                        className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-extrabold text-xs shadow-xs"
                      >
                        📅 Jugar Hoy
                      </button>
                      <button
                        onClick={() => setPasswordTarget(st)}
                        className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-xs"
                      >
                        🔑 Nueva clave
                      </button>

                      {isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1 bg-rose-100 border border-rose-300 px-2 py-1 rounded-xl">
                          <button
                            onClick={() => {
                              onDeleteStudent(st);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-black text-xs"
                          >
                            Confirmar
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg bg-white text-slate-700 font-bold text-xs"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(st.id)}
                          className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-700 text-white font-extrabold text-xs shadow-xs"
                        >
                          🗑️ Eliminar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {passwordTarget && (
        <SetPasswordDialog
          student={passwordTarget}
          onSave={(newPassword) => onSetStudentPassword(passwordTarget, newPassword)}
          onClose={() => setPasswordTarget(null)}
        />
      )}
    </div>
  );
}

interface SetPasswordDialogProps {
  student: PlayerProfile;
  onSave: (newPassword: string) => Promise<boolean>;
  onClose: () => void;
}

/** The teacher types the new password; it is shown as typed so it can be read out to the player. */
function SetPasswordDialog({ student, onSave, onClose }: SetPasswordDialogProps) {
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < PASSWORD_MIN_LENGTH) {
      setErrorMsg(`La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`);
      return;
    }
    setIsSaving(true);
    const changed = await onSave(password);
    setIsSaving(false);
    if (changed) {
      onClose();
    } else {
      setErrorMsg('No se ha podido cambiar la contraseña. Comprueba tu conexión e inténtalo de nuevo.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="set-password-title"
      className="fixed inset-0 z-60 bg-slate-950/70 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border-2 border-indigo-400 overflow-hidden">
        <div className="bg-slate-900 p-5 text-white flex items-center justify-between">
          <h3 id="set-password-title" className="font-black text-base sm:text-lg text-indigo-300">
            🔑 Nueva contraseña
          </h3>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20"
          >
            ✕
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs sm:text-sm text-slate-600">
            Escribe la nueva contraseña de <strong className="text-slate-900">{student.name}</strong>{' '}
            <span className="font-mono">({student.username})</span>. La anterior dejará de funcionar y se
            cerrará su sesión en todos los dispositivos.
          </p>
          <input
            type="text"
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrorMsg('');
            }}
            aria-label="Nueva contraseña"
            placeholder={`Mínimo ${PASSWORD_MIN_LENGTH} caracteres`}
            className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-300 focus:border-indigo-500 outline-hidden font-mono font-bold text-sm"
          />
          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 text-xs font-bold">
              {errorMsg}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-sm disabled:opacity-50"
            >
              {isSaving ? 'Guardando...' : 'Guardar contraseña'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
