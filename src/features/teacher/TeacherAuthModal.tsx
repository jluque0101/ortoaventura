import { useState, type FormEvent } from 'react';

interface TeacherAuthModalProps {
  /** Resolves to whether the PIN was accepted. */
  onVerify: (pin: string) => Promise<boolean>;
  onClose: () => void;
}

export function TeacherAuthModal({ onVerify, onClose }: TeacherAuthModalProps) {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (!(await onVerify(pinInput))) {
      setPinError('Clave docente incorrecta. Acceso restringido al profesorado.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border-2 border-amber-400 overflow-hidden">
        <div className="bg-slate-900 p-5 text-white flex items-center justify-between">
          <h3 className="font-black text-base sm:text-lg text-amber-300">🛡️ Acceso Exclusivo Docente</h3>
          <button onClick={onClose} className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20">
            ✕
          </button>
        </div>
        <form onSubmit={handleVerify} className="p-5 space-y-4">
          <p className="text-xs sm:text-sm text-slate-600">
            Introduce tu clave de docente para activar la exploración libre de las 53 islas, conceder vidas
            extra, desbloquear niveles o eliminar participantes.
          </p>
          <input
            type="password"
            autoFocus
            value={pinInput}
            onChange={(e) => {
              setPinInput(e.target.value);
              setPinError('');
            }}
            placeholder="Clave docente..."
            className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-300 focus:border-amber-500 outline-hidden font-bold text-sm"
          />
          {pinError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 text-xs font-bold">
              {pinError}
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
              className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs shadow-sm"
            >
              Desbloquear Modo Docente
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
