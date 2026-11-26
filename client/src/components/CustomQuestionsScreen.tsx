import { useState } from 'react';
import { Sparkles, Send, CheckCircle2, Clock, FastForward } from 'lucide-react';
import type { ClientGameState } from '../../../shared/types';
import { sfx } from '../lib/sound';

interface CustomQuestionsScreenProps {
  gameState: ClientGameState;
  myPlayerId: string;
  isHost: boolean;
  onSubmitCustomQuestions: (questions: string[]) => void;
  onForceFinish: () => void;
}

export function CustomQuestionsScreen({
  gameState,
  myPlayerId,
  isHost,
  onSubmitCustomQuestions,
  onForceFinish,
}: CustomQuestionsScreenProps) {
  const count = gameState.settings.customQuestionsPerPlayer;
  const [inputs, setInputs] = useState<string[]>(Array.from({ length: count }, () => ''));

  const me = gameState.players.find((p) => p.id === myPlayerId);
  const submitted = me?.hasSubmittedCustomQuestions ?? false;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sfx.playPop();
    onSubmitCustomQuestions(inputs);
  };

  const handleSkip = () => {
    sfx.playPop();
    onSubmitCustomQuestions([]);
  };

  const readyCount = gameState.players.filter((p) => p.hasSubmittedCustomQuestions).length;

  return (
    <div className="max-w-lg mx-auto px-4 py-5 space-y-5 pb-28 animate-pop-in">
      <section className="card-chunky p-5 bg-[#FFF0F6] space-y-2 text-center">
        <div className="inline-flex items-center gap-1.5 bg-[#FF4D8D] text-white text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full border-2 border-[#1A1A2E]">
          <Sparkles className="w-3.5 h-3.5" />
          Modo Fiesta
        </div>
        <h1 className="font-display text-2xl font-bold">
          Escribe {count === 1 ? 'tu pregunta secreta' : 'tus 2 preguntas secretas'}
        </h1>
        <p className="text-xs sm:text-sm font-medium text-[#1A1A2E]/75">
          Se mezclarán aleatoriamente con el mazo de la partida. ¡Ideal para bromas internas del grupo!
        </p>
      </section>

      {!submitted ? (
        <form onSubmit={handleSubmit} className="card-chunky p-5 space-y-4">
          {inputs.map((val, idx) => (
            <div key={idx} className="space-y-1.5">
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[#1A1A2E]/70">
                Pregunta #{idx + 1}
              </label>
              <textarea
                rows={2}
                value={val}
                onChange={(e) => {
                  const next = [...inputs];
                  next[idx] = e.target.value.slice(0, 140);
                  setInputs(next);
                }}
                placeholder={
                  idx === 0
                    ? 'Ej. ¿Quién del grupo sobreviviría menos en un apocalipsis?'
                    : 'Ej. ¿Qué excusa pone siempre Marta para llegar tarde?'
                }
                className="w-full font-semibold text-base p-3 rounded-2xl border-2.5 border-[#1A1A2E] bg-[#FFFBF2] focus:outline-none focus:ring-4 focus:ring-[#FF4D8D]/30 resize-none"
              />
            </div>
          ))}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSkip}
              className="btn-chunky bg-white hover:bg-gray-50 px-4 py-3.5 rounded-2xl font-bold text-sm"
            >
              Saltar
            </button>
            <button
              type="submit"
              disabled={!inputs.some((q) => q.trim().length >= 4)}
              className="flex-1 btn-chunky bg-[#22C55E] hover:bg-[#16A34A] text-[#1A1A2E] py-3.5 rounded-2xl font-display text-lg font-bold flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              Guardar preguntas
            </button>
          </div>
        </form>
      ) : (
        <section className="card-chunky p-5 bg-[#DCFCE7] text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-[#16A34A] mx-auto" />
          <h2 className="font-display text-xl font-bold">¡Listo! Tus preguntas están en el mazo</h2>
          <p className="text-sm font-medium text-[#1A1A2E]/75">
            Esperando al resto del rebaño ({readyCount}/{gameState.players.length})...
          </p>
        </section>
      )}

      {/* Progress list */}
      <section className="card-chunky p-4 space-y-3">
        <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[#1A1A2E]/65">
          <span>Estado del grupo</span>
          <span>{gameState.customQuestionsTotal} preguntas añadidas</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {gameState.players.map((p) => (
            <div
              key={p.id}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border-2 border-[#1A1A2E] text-xs font-bold ${
                p.hasSubmittedCustomQuestions ? 'bg-[#DCFCE7]' : 'bg-white'
              }`}
            >
              <span>{p.avatar}</span>
              <span>{p.name}</span>
              {p.hasSubmittedCustomQuestions ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
              ) : (
                <Clock className="w-3.5 h-3.5 text-amber-500" />
              )}
            </div>
          ))}
        </div>
      </section>

      {isHost && (
        <div className="fixed bottom-0 inset-x-0 bg-[#FFFBF2]/95 backdrop-blur border-t-2 border-[#1A1A2E] p-3">
          <div className="max-w-lg mx-auto">
            <button
              type="button"
              onClick={() => {
                sfx.playPop();
                onForceFinish();
              }}
              className="w-full btn-chunky bg-[#FACC15] hover:bg-[#EAB308] py-3.5 rounded-2xl font-display text-lg font-bold flex items-center justify-center gap-2"
            >
              <FastForward className="w-5 h-5" />
              Comenzar Ronda 1 ahora ({readyCount}/{gameState.players.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
