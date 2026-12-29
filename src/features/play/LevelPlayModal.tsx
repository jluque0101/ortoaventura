import { useState } from 'react';

import { getLevelInfo, RULES_BY_LEVEL } from '../../domain/catalog';
import { buildLevelQuestions, isCorrectAnswer, splitSentence } from '../../domain/questions';
import { MAX_LIVES } from '../../domain/scoring';
import type { PlayerProfile } from '../../domain/types';
import { AVATAR_OPTIONS } from '../../ui/avatar-options';
import { playGameTone } from '../../ui/sound';

interface LevelPlayModalProps {
  levelId: number;
  studentProfile: PlayerProfile;
  /** Lives to start with: fewer than the maximum when resuming today's attempt. */
  initialLives: number;
  teacherMode: boolean;
  onClose: () => void;
  onComplete: (levelId: number, livesLeft: number) => void;
  onFail: (levelId: number) => void;
  onLifeLost: (levelId: number, livesLeft: number) => void;
  /** `livesLeft` is the count after adding the extra life. */
  onUseExtraLife: (levelId: number, livesLeft: number) => void;
}

export function LevelPlayModal({
  levelId,
  studentProfile,
  initialLives,
  teacherMode,
  onClose,
  onComplete,
  onFail,
  onLifeLost,
  onUseExtraLife,
}: LevelPlayModalProps) {
  const levelMeta = getLevelInfo(levelId);
  const ruleInfo = RULES_BY_LEVEL[levelId] || RULES_BY_LEVEL[1];
  const companionObj =
    AVATAR_OPTIONS.companion.find((c) => c.id === studentProfile.avatar.companion) ||
    AVATAR_OPTIONS.companion[0];

  const [questions] = useState(() => buildLevelQuestions(levelId));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [lives, setLives] = useState(initialLives);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showRuleSheet, setShowRuleSheet] = useState(false);

  const currentQ = questions[currentIndex];
  const extraLivesAvailable = studentProfile.extraLives;

  const handleCheckAnswer = (userChoice: string) => {
    if (selectedAnswer !== null || !currentQ) return;
    setSelectedAnswer(userChoice);

    const right = isCorrectAnswer(currentQ, userChoice);

    setIsCorrect(right);

    if (right) {
      if (soundEnabled) playGameTone('correct');
    } else {
      if (soundEnabled) playGameTone('wrong');
      if (!teacherMode) {
        const nextLives = lives - 1;
        setLives(nextLives);
        onLifeLost(levelId, nextLives);
      }
    }
  };

  const handleNextStep = () => {
    if (!teacherMode && lives <= 0) {
      onFail(levelId);
      return;
    }

    if (currentIndex + 1 >= questions.length) {
      if (soundEnabled) playGameTone('win');
      onComplete(levelId, teacherMode ? MAX_LIVES : lives);
    } else {
      setCurrentIndex((i) => i + 1);
      setSelectedAnswer(null);
      setIsCorrect(null);
    }
  };

  if (!currentQ) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-3xl bg-white rounded-3xl shadow-2xl border-2 border-amber-400 overflow-hidden my-auto">
        {/* Cabecera del nivel */}
        <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 p-4 sm:p-5 text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full ${levelMeta.isBoss ? 'bg-rose-600 text-white' : 'bg-amber-400 text-slate-950'}`}
              >
                {levelMeta.isBoss
                  ? `👑 JEFE FINAL · ${questions.length} RETOS`
                  : `ISLA ${levelId} · ${questions.length} RETOS`}
              </span>
              <span className="text-xs font-extrabold text-sky-300">
                Pregunta {currentIndex + 1} de {questions.length}
              </span>
            </div>
            <h3 className="font-black text-base sm:text-xl text-white mt-1">{levelMeta.title}</h3>
          </div>

          <div className="flex items-center gap-2">
            {/* Vidas */}
            <div className="flex items-center gap-1 bg-white/10 px-3 py-1.5 rounded-2xl border border-white/15">
              {[1, 2, 3].map((h) => (
                <span key={h} className="text-base sm:text-lg">
                  {teacherMode || h <= lives ? '❤️' : '🖤'}
                </span>
              ))}
            </div>

            {!teacherMode && lives < MAX_LIVES && extraLivesAvailable > 0 && (
              <button
                onClick={() => {
                  const nextLives = Math.min(MAX_LIVES, lives + 1);
                  setLives(nextLives);
                  onUseExtraLife(levelId, nextLives);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-black text-xs shadow animate-pulse"
                title="Usar una vida extra de reserva"
              >
                +1 ❤️ ({extraLivesAvailable})
              </button>
            )}

            <button
              onClick={() => setShowRuleSheet((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 font-extrabold text-xs border border-amber-400/40"
            >
              📖 Regla
            </button>

            <button
              onClick={() => setSoundEnabled((s) => !s)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs"
              title="Silenciar o activar sonido"
            >
              {soundEnabled ? '🔊' : '🔇'}
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-rose-500 text-white font-black text-xs"
              title="Salir al mapa"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Barra de progreso */}
        <div className="w-full h-2 bg-slate-200">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all duration-300"
            style={{
              width: `${Math.round(((currentIndex + (selectedAnswer !== null ? 1 : 0)) / questions.length) * 100)}%`,
            }}
          />
        </div>

        {/* Chuleta pedagógica desplegable */}
        {showRuleSheet && (
          <div className="bg-amber-50 border-b-2 border-amber-300 p-4 text-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-black text-xs uppercase text-amber-800">📘 Chuleta Ortográfica RAE</span>
              <button
                onClick={() => setShowRuleSheet(false)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                Cerrar ✕
              </button>
            </div>
            <p className="text-xs sm:text-sm font-semibold">{ruleInfo.summary}</p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {ruleInfo.examples.map((ex, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-0.5 rounded-lg bg-white border border-amber-300 text-xs font-extrabold text-amber-900"
                >
                  {ex}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Cuerpo de la pregunta */}
        <div className="p-5 sm:p-7 space-y-5">
          {/* Mascota guía animada */}
          <div className="flex items-start gap-3 bg-sky-50 border border-sky-200 p-3.5 rounded-2xl">
            <div className="w-11 h-11 rounded-2xl bg-white border border-sky-200 shadow-sm flex items-center justify-center text-2xl shrink-0 animate-float">
              {companionObj.emoji}
            </div>
            <div className="text-xs sm:text-sm">
              <span className="font-black text-sky-900 block">{companionObj.label} dice:</span>
              <span className="text-slate-700 font-medium">
                {selectedAnswer === null
                  ? currentQ.topicTag && levelMeta.isBoss
                    ? `Reto de ${currentQ.topicTag}. ¡Lee con calma antes de responder!`
                    : 'Observa bien cada letra y cada tilde antes de pulsar tu respuesta.'
                  : isCorrect
                    ? '¡Excelente trabajo, explorador/a! Dominas la norma de la RAE.'
                    : '¡Ánimo! Fíjate bien en la explicación para no caer en la misma trampa.'}
              </span>
            </div>
          </div>

          {/* Enunciado */}
          <div>
            <h4 className="text-base sm:text-xl font-black text-slate-900 leading-snug">{currentQ.prompt}</h4>
          </div>

          {/* Opciones según tipo de reto */}
          {currentQ.type === 'error' ? (
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-100 border-2 border-slate-300 flex flex-wrap gap-2 justify-center">
              {splitSentence(currentQ.sentence).map((word, idx) => {
                const isPicked = selectedAnswer === word;
                const isTargetError = word.trim() === currentQ.errorWord.trim();
                let btnStyle = 'bg-white hover:bg-amber-100 border-slate-300 text-slate-900';

                if (selectedAnswer !== null) {
                  if (isTargetError) {
                    btnStyle = 'bg-emerald-500 border-emerald-700 text-white scale-105';
                  } else if (isPicked) {
                    btnStyle = 'bg-rose-500 border-rose-700 text-white';
                  } else {
                    btnStyle = 'bg-white/60 border-slate-200 text-slate-400';
                  }
                }

                return (
                  <button
                    key={idx}
                    disabled={selectedAnswer !== null}
                    onClick={() => handleCheckAnswer(word)}
                    className={`px-3.5 py-2 rounded-xl border-2 font-black text-base sm:text-lg transition shadow-sm ${btnStyle}`}
                  >
                    {word}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {currentQ.options.map((opt, idx) => {
                const isPicked = selectedAnswer === opt;
                const isRightOpt = opt === currentQ.answer;
                let btnStyle =
                  'bg-slate-50 hover:bg-sky-50 border-slate-300 hover:border-sky-500 text-slate-900';

                if (selectedAnswer !== null) {
                  if (isRightOpt) {
                    btnStyle = 'bg-emerald-500 border-emerald-700 text-white shadow-lg';
                  } else if (isPicked) {
                    btnStyle = 'bg-rose-500 border-rose-700 text-white';
                  } else {
                    btnStyle = 'bg-slate-100 border-slate-200 text-slate-400';
                  }
                }

                return (
                  <button
                    key={idx}
                    disabled={selectedAnswer !== null}
                    onClick={() => handleCheckAnswer(opt)}
                    className={`w-full text-left p-4 rounded-2xl border-2 font-extrabold text-sm sm:text-base transition flex items-center justify-between gap-3 ${btnStyle}`}
                  >
                    <span>{opt}</span>
                    {selectedAnswer !== null && isRightOpt && <span className="text-lg">✓</span>}
                    {selectedAnswer !== null && isPicked && !isRightOpt && <span className="text-lg">✕</span>}
                  </button>
                );
              })}
            </div>
          )}

          {/* Retroalimentación inmediata y botón Siguiente */}
          {selectedAnswer !== null && (
            <div
              className={`p-4 rounded-2xl border-2 space-y-3 ${isCorrect ? 'bg-emerald-50 border-emerald-400 text-emerald-950' : 'bg-rose-50 border-rose-400 text-rose-950'}`}
            >
              <div className="flex items-start gap-2.5">
                <span className="text-xl">{isCorrect ? '🎉' : '💡'}</span>
                <div>
                  <p className="font-black text-sm sm:text-base">
                    {isCorrect ? '¡Respuesta correcta!' : '¡Cuidado con la regla!'}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold mt-0.5">{currentQ.explanation}</p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={handleNextStep}
                  className={`px-6 py-2.5 rounded-xl font-black text-sm text-white shadow-md transition ${
                    !teacherMode && lives <= 0
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-slate-900 hover:bg-slate-800'
                  }`}
                >
                  {!teacherMode && lives <= 0
                    ? 'Ver resultado del día →'
                    : currentIndex + 1 >= questions.length
                      ? '¡Conquistar Isla! 🏆'
                      : 'Siguiente reto →'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
