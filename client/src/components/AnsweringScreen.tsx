import { useState, useEffect } from 'react';
import { Send, CheckCircle2, Clock, FastForward, Sparkles } from 'lucide-react';
import { ALL_CATEGORIES, type ClientGameState } from '../../../shared/types';
import { sfx } from '../lib/sound';

interface AnsweringScreenProps {
  gameState: ClientGameState;
  myPlayerId: string;
  isHost: boolean;
  onSubmitAnswer: (answer: string) => void;
  onForceClose: () => void;
}

export function AnsweringScreen({
  gameState,
  myPlayerId,
  isHost,
  onSubmitAnswer,
  onForceClose,
}: AnsweringScreenProps) {
  const [answer, setAnswer] = useState(gameState.myAnswer ?? '');
  const [confirmClose, setConfirmClose] = useState(false);

  useEffect(() => {
    setAnswer(gameState.myAnswer ?? '');
    setConfirmClose(false);
  }, [gameState.roundNumber, gameState.myAnswer]);

  const me = gameState.players.find((p) => p.id === myPlayerId);
  const hasAnswered = me?.hasAnswered ?? false;
  const iHavePinkCow = gameState.pinkCowHolderId === myPlayerId;

  const answeredCount = gameState.players.filter((p) => p.hasAnswered).length;
  const totalCount = gameState.players.length;

  const question = gameState.currentQuestion;
  const catInfo = ALL_CATEGORIES.find((c) => c.id === question?.category);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!answer.trim()) return;
    sfx.playPop();
    onSubmitAnswer(answer.trim());
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-5 space-y-5 pb-28 animate-pop-in">
      {/* Pink Cow Warning Banner */}
      {iHavePinkCow && (
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FFE4EF] border-2.5 border-[#FF4D8D] text-xs sm:text-sm font-bold text-[#9D174D]">
          <span className="text-2xl leading-none animate-cow-wiggle">🐮</span>
          <span>
            ¡Tienes la <strong>Vaca Rosa</strong>! No podrás ganar hasta que alguien más dé una respuesta única.
          </span>
        </div>
      )}

      {/* Question Card */}
      <section className="card-chunky p-5 sm:p-6 bg-white space-y-3 text-center">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <span className="text-xs font-extrabold uppercase tracking-wider bg-[#FACC15] border-2 border-[#1A1A2E] rounded-full px-3 py-0.5">
            Ronda {gameState.roundNumber}
          </span>
          {question?.category === 'personalizada' ? (
            <span className="text-xs font-extrabold uppercase tracking-wider bg-[#FF4D8D] text-white border-2 border-[#1A1A2E] rounded-full px-3 py-0.5 flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Modo Fiesta
            </span>
          ) : catInfo ? (
            <span className="text-xs font-extrabold uppercase tracking-wider bg-[#DCFCE7] border-2 border-[#1A1A2E] rounded-full px-3 py-0.5">
              {catInfo.emoji} {catInfo.label}
            </span>
          ) : null}
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-bold leading-snug pt-1">
          {question?.text}
        </h1>
      </section>

      {/* Secret Answer Input or Submitted Confirmation */}
      {!hasAnswered ? (
        <form onSubmit={handleSubmit} className="card-chunky p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold uppercase tracking-wider text-[#1A1A2E]/70">
              Tu respuesta secreta
            </label>
            <input
              type="text"
              value={answer}
              onChange={(e) => setAnswer(e.target.value.slice(0, 80))}
              placeholder="Escribe lo primero que piense la mayoría..."
              maxLength={80}
              autoFocus
              required
              className="w-full text-lg font-bold py-3.5 px-4 rounded-2xl border-2.5 border-[#1A1A2E] bg-[#FFFBF2] focus:outline-none focus:ring-4 focus:ring-[#22C55E]/40"
            />
          </div>

          <button
            type="submit"
            disabled={!answer.trim()}
            className="w-full btn-chunky bg-[#22C55E] hover:bg-[#16A34A] text-[#1A1A2E] py-4 rounded-2xl font-display text-xl font-bold flex items-center justify-center gap-2"
          >
            <Send className="w-5 h-5" />
            Enviar respuesta
          </button>
        </form>
      ) : (
        <section className="card-chunky p-5 bg-[#DCFCE7] text-center space-y-2 animate-pop-in">
          <CheckCircle2 className="w-10 h-10 text-[#16A34A] mx-auto" />
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#16A34A]">
            Respuesta enviada en secreto
          </p>
          <p className="font-display text-2xl font-bold">“{gameState.myAnswer}”</p>
          <p className="text-xs font-semibold text-[#1A1A2E]/70">
            Esperando a que el resto termine ({answeredCount}/{totalCount})...
          </p>
        </section>
      )}

      {/* Live Answering Status Grid */}
      <section className="card-chunky p-4 space-y-3">
        <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[#1A1A2E]/65">
          <span>Progreso de la ronda</span>
          <span>
            {answeredCount}/{totalCount} listos
          </span>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-3 rounded-full bg-[#FFFBF2] border-2 border-[#1A1A2E] overflow-hidden">
          <div
            className="h-full bg-[#22C55E] transition-all duration-300"
            style={{ width: `${totalCount > 0 ? (answeredCount / totalCount) * 100 : 0}%` }}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {gameState.players.map((p) => (
            <div
              key={p.id}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border-2 border-[#1A1A2E] text-xs font-bold transition ${
                p.hasAnswered
                  ? 'bg-[#DCFCE7] text-[#1A1A2E]'
                  : 'bg-white text-[#1A1A2E]/70'
              } ${!p.connected ? 'opacity-50' : ''}`}
            >
              <span>{p.avatar}</span>
              <span>{p.name}</span>
              {p.hasAnswered ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
              ) : (
                <Clock className="w-3.5 h-3.5 text-amber-500" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Host Force Close */}
      {isHost && (
        <div className="fixed bottom-0 inset-x-0 bg-[#FFFBF2]/95 backdrop-blur border-t-2 border-[#1A1A2E] p-3">
          <div className="max-w-lg mx-auto">
            {!confirmClose ? (
              <button
                type="button"
                disabled={answeredCount === 0}
                onClick={() => setConfirmClose(true)}
                className="w-full btn-chunky bg-[#FACC15] hover:bg-[#EAB308] py-3.5 rounded-2xl font-display text-base font-bold flex items-center justify-center gap-2"
              >
                <FastForward className="w-4 h-4" />
                Cerrar ronda y revelar ({answeredCount}/{totalCount})
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClose(false)}
                  className="btn-chunky bg-white px-4 py-3.5 rounded-2xl font-bold text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playPop();
                    onForceClose();
                  }}
                  className="flex-1 btn-chunky bg-[#FF4D8D] text-white py-3.5 rounded-2xl font-display text-base font-bold"
                >
                  Sí, revelar respuestas ahora
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
