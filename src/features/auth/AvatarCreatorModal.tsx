import { useState, type FormEvent } from 'react';

import { AuthError, type NewPlayer, type ProfileChanges } from '../../data/ports';
import { COURSES, DEFAULT_COURSE } from '../../domain/catalog';
import type { AvatarConfig, PlayerProfile } from '../../domain/types';
import { isValidUsername, normalizeUsername, PASSWORD_MIN_LENGTH } from '../../domain/username';
import { AVATAR_OPTIONS, DEFAULT_AVATAR } from '../../ui/avatar-options';
import { AvatarSVG } from '../../ui/AvatarSVG';

interface AvatarCreatorModalProps {
  /** Whether registering asks for the code the teacher gives the class. */
  requiresClassCode: boolean;
  /** Set to edit the signed-in player; null to sign in or register. */
  initialProfile: PlayerProfile | null;
  onSignIn: (username: string, password: string) => Promise<void>;
  onSignUp: (player: NewPlayer) => Promise<void>;
  /** `newPassword` is null when the player left the password unchanged. */
  onSaveChanges: (changes: ProfileChanges, newPassword: string | null) => Promise<void>;
  onClose?: () => void;
}

const AUTH_ERROR_MESSAGES: Record<AuthError['code'], string> = {
  'unknown-user':
    'No encontramos ninguna partida guardada con ese nombre de usuario. Pulsa en «Soy nuevo/a» para crear tu avatar.',
  'invalid-credentials':
    'Nombre de usuario o contraseña incorrectos. Si has olvidado la contraseña, pide a tu docente que la restablezca.',
  'invalid-class-code':
    'No se ha podido crear la cuenta. Comprueba el código de clase que te dio tu docente.',
  'wrong-password': 'Contraseña incorrecta. Si la has olvidado, pide a tu docente que la restablezca.',
  'username-taken':
    'Ese nombre de usuario ya está registrado. Entra desde la pestaña «Ya tengo cuenta» con tu contraseña, o elige otro.',
  'not-signed-in': 'Tu sesión ha caducado. Vuelve a iniciar sesión.',
};

function describeError(error: unknown): string {
  if (error instanceof AuthError) return AUTH_ERROR_MESSAGES[error.code];
  return 'No se ha podido guardar. Comprueba tu conexión e inténtalo de nuevo.';
}

export function AvatarCreatorModal({
  requiresClassCode,
  initialProfile,
  onSignIn,
  onSignUp,
  onSaveChanges,
  onClose,
}: AvatarCreatorModalProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState(initialProfile?.username ?? '');
  const [password, setPassword] = useState('');
  const [classCode, setClassCode] = useState('');
  const [name, setName] = useState(initialProfile?.name ?? '');
  const [course, setCourse] = useState(initialProfile?.course ?? DEFAULT_COURSE);
  const [avatar, setAvatar] = useState<AvatarConfig>(initialProfile?.avatar ?? DEFAULT_AVATAR);
  const [errorMsg, setErrorMsg] = useState('');
  const [isCheckingAccount, setIsCheckingAccount] = useState(false);

  const submit = async (action: () => Promise<void>) => {
    setIsCheckingAccount(true);
    try {
      await action();
    } catch (error) {
      setErrorMsg(describeError(error));
    } finally {
      setIsCheckingAccount(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!normalizeUsername(username)) {
      setErrorMsg('Introduce el nombre de usuario con el que te registraste.');
      return;
    }
    if (!password) {
      setErrorMsg('Introduce tu contraseña personal para acceder a tu cuenta.');
      return;
    }
    await submit(() => onSignIn(normalizeUsername(username), password));
  };

  const handleRegisterOrEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    // When editing, an empty password means "keep the current one".
    const passwordRequired = !initialProfile || password !== '';

    if (!initialProfile && !isValidUsername(username)) {
      setErrorMsg(
        'Elige un nombre de usuario de 3 a 20 caracteres, solo con letras sin tilde, números, punto, guion o guion bajo (ej: valeria_7).',
      );
      return;
    }
    if (passwordRequired && password.length < PASSWORD_MIN_LENGTH) {
      setErrorMsg(`Por seguridad, crea una contraseña de al menos ${PASSWORD_MIN_LENGTH} caracteres.`);
      return;
    }
    if (!initialProfile && requiresClassCode && !classCode.trim()) {
      setErrorMsg('Escribe el código de clase que te dio tu docente.');
      return;
    }
    if (!trimmedName) {
      setErrorMsg('Por favor, escribe tu nombre o apodo de explorador/a.');
      return;
    }

    if (initialProfile) {
      await submit(() => onSaveChanges({ name: trimmedName, course, avatar }, password || null));
    } else {
      await submit(() =>
        onSignUp({
          username: normalizeUsername(username),
          password,
          name: trimmedName,
          course,
          avatar,
          classCode,
        }),
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border-2 border-amber-300 overflow-hidden my-auto">
        <div className="bg-linear-to-r from-sky-700 via-indigo-800 to-slate-900 p-5 text-white flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-2xl font-black text-amber-300">
              {initialProfile
                ? 'Personaliza tu Explorador/a'
                : authMode === 'login'
                  ? 'Iniciar Sesión · Continuar Aventura'
                  : 'Crear Nuevo Explorador/a'}
            </h2>
            <p className="text-xs sm:text-sm text-sky-200 mt-0.5">
              {initialProfile
                ? 'Modifica tu aspecto, contraseña, curso o mascota guía.'
                : authMode === 'login'
                  ? 'Escribe tu nombre de usuario y contraseña para retomar exactamente en la isla donde lo dejaste.'
                  : 'Elige un nombre de usuario y una contraseña personal para proteger tu partida.'}
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
            >
              ✕
            </button>
          )}
        </div>

        {!initialProfile && (
          <div className="grid grid-cols-2 bg-slate-100 p-1.5 border-b border-slate-200 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setErrorMsg('');
              }}
              className={`py-2.5 px-3 rounded-xl font-black text-xs sm:text-sm transition ${
                authMode === 'login' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-white/60'
              }`}
            >
              👤 Ya tengo cuenta (Continuar)
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setErrorMsg('');
              }}
              className={`py-2.5 px-3 rounded-xl font-black text-xs sm:text-sm transition ${
                authMode === 'register'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white/60'
              }`}
            >
              ✨ Soy nuevo/a (Crear Avatar)
            </button>
          </div>
        )}

        {!initialProfile && authMode === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="p-5 sm:p-7 space-y-4">
            <div>
              <label className="block text-xs font-extrabold uppercase text-slate-600 mb-1.5">
                Tu Nombre de Usuario
              </label>
              <input
                type="text"
                required
                autoFocus
                autoCapitalize="none"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="tu_usuario"
                className="w-full px-4 py-3 rounded-2xl border-2 border-slate-300 focus:border-sky-500 outline-hidden font-bold text-base"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase text-slate-600 mb-1.5">
                Tu Contraseña Personal
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="Introduce tu contraseña..."
                className="w-full px-4 py-3 rounded-2xl border-2 border-slate-300 focus:border-sky-500 outline-hidden font-bold text-base"
              />
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-700 text-xs sm:text-sm font-bold">
                {errorMsg}
              </div>
            )}

            <div className="pt-1 flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setErrorMsg('');
                }}
                className="text-xs font-extrabold text-sky-700 hover:underline"
              >
                ¿Primera vez jugando? Crea aquí tu personaje
              </button>

              <button
                type="submit"
                disabled={isCheckingAccount}
                className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-linear-to-r from-sky-600 to-indigo-700 hover:from-sky-700 hover:to-indigo-800 text-white font-black text-base shadow-lg transition disabled:opacity-60"
              >
                {isCheckingAccount ? 'Verificando...' : 'Continuar por donde iba →'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRegisterOrEditSubmit} className="p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row items-center gap-5 bg-sky-50 p-4 rounded-2xl border border-sky-200">
              <AvatarSVG config={avatar} size={96} showCompanion={true} />
              <div className="flex-1 w-full space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-extrabold uppercase text-slate-600 mb-1">
                      Nombre de Usuario
                    </label>
                    <input
                      type="text"
                      required
                      autoCapitalize="none"
                      autoComplete="username"
                      maxLength={20}
                      disabled={Boolean(initialProfile)}
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="ej: valeria_7"
                      className="w-full px-3.5 py-2 rounded-xl border-2 border-slate-300 focus:border-sky-500 outline-hidden font-bold text-sm disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold uppercase text-slate-600 mb-1">
                      Contraseña Personal
                    </label>
                    <input
                      type="password"
                      required={!initialProfile}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder={
                        initialProfile
                          ? 'Déjala vacía para no cambiarla'
                          : `Mínimo ${PASSWORD_MIN_LENGTH} caracteres`
                      }
                      className="w-full px-3.5 py-2 rounded-xl border-2 border-slate-300 focus:border-sky-500 outline-hidden font-bold text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-extrabold uppercase text-slate-600 mb-1">
                      Nombre o Alias
                    </label>
                    <input
                      type="text"
                      maxLength={22}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="Ej. Valeria, Alex..."
                      className="w-full px-3.5 py-2 rounded-xl border-2 border-slate-300 focus:border-sky-500 outline-hidden font-bold text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold uppercase text-slate-600 mb-1">
                      Curso
                    </label>
                    <select
                      value={course}
                      onChange={(e) => setCourse(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border-2 border-slate-300 focus:border-sky-500 outline-hidden font-bold text-sm bg-white"
                    >
                      {COURSES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {!initialProfile && requiresClassCode && (
                  <div>
                    <label className="block text-xs font-extrabold uppercase text-slate-600 mb-1">
                      Código de Clase
                    </label>
                    <input
                      type="text"
                      required
                      autoCapitalize="none"
                      autoComplete="off"
                      value={classCode}
                      onChange={(e) => {
                        setClassCode(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="El código que te dio tu docente"
                      className="w-full px-3.5 py-2 rounded-xl border-2 border-slate-300 focus:border-sky-500 outline-hidden font-bold text-sm"
                    />
                  </div>
                )}
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 text-xs font-bold">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-extrabold uppercase text-slate-600 mb-1.5">
                  Tono de piel
                </span>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_OPTIONS.skin.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setAvatar({ ...avatar, skin: s.id })}
                      className={`w-8 h-8 rounded-full border-2 transition ${avatar.skin === s.id ? 'border-slate-950 scale-110 shadow-sm' : 'border-white'}`}
                      style={{ backgroundColor: s.color }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-extrabold uppercase text-slate-600 mb-1.5">
                  Color de pelo
                </span>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_OPTIONS.hairColor.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setAvatar({ ...avatar, hairColor: h.id })}
                      className={`w-8 h-8 rounded-full border-2 transition ${avatar.hairColor === h.id ? 'border-amber-400 scale-110 shadow-sm' : 'border-white'}`}
                      style={{ backgroundColor: h.color }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-extrabold uppercase text-slate-600 mb-1.5">
                  Peinado o Gorro
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {AVATAR_OPTIONS.hairStyle.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setAvatar({ ...avatar, hairStyle: st.id })}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold border transition ${avatar.hairStyle === st.id ? 'bg-sky-600 text-white border-sky-700' : 'bg-slate-100 text-slate-700 border-slate-200'}`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-extrabold uppercase text-slate-600 mb-1.5">
                  Color de ropa
                </span>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_OPTIONS.shirtColor.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setAvatar({ ...avatar, shirtColor: c.id })}
                      className={`w-8 h-8 rounded-full border-2 transition ${avatar.shirtColor === c.id ? 'border-slate-950 scale-110 shadow-sm' : 'border-white'}`}
                      style={{ backgroundColor: c.color }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-extrabold uppercase text-slate-600 mb-1.5">
                  Accesorio
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {AVATAR_OPTIONS.accessory.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setAvatar({ ...avatar, accessory: acc.id })}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold border transition ${avatar.accessory === acc.id ? 'bg-indigo-600 text-white border-indigo-700' : 'bg-slate-100 text-slate-700 border-slate-200'}`}
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-extrabold uppercase text-slate-600 mb-1.5">
                  Mascota Guía RAE
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {AVATAR_OPTIONS.companion.map((comp) => (
                    <button
                      key={comp.id}
                      type="button"
                      onClick={() => setAvatar({ ...avatar, companion: comp.id })}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold border transition flex items-center gap-1 ${avatar.companion === comp.id ? 'bg-amber-400 text-slate-950 border-amber-500' : 'bg-slate-100 text-slate-700 border-slate-200'}`}
                    >
                      <span>{comp.emoji}</span>
                      <span>{comp.label.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={isCheckingAccount}
                className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-linear-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-black text-base shadow-lg transition disabled:opacity-60"
              >
                {isCheckingAccount
                  ? 'Creando cuenta...'
                  : initialProfile
                    ? 'Guardar Cambios'
                    : '¡Empezar Aventura!'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
