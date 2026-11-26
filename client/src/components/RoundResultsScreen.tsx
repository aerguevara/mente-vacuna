import { ArrowRight, Trophy, AlertTriangle } from 'lucide-react';
import type { ClientGameState } from '../../../shared/types';
import { sfx } from '../lib/sound';

interface RoundResultsScreenProps {
  gameState: ClientGameState;
  myPlayerId: string;
  isHost: boolean;
  onNextRound: () => void;
}

export function RoundResultsScreen({
  gameState,
  myPlayerId,
  isHost,
  onNextRound,
}: RoundResultsScreenProps) {
  const outcome = gameState.lastOutcome;
  const hasWinner = gameState.winnerIds.length > 0;

  const sortedPlayers = [...gameState.players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.name.localeCompare(b.name, 'es');
  });

  const herdWinnerSet = new Set(outcome?.herdWinnerIds ?? []);
  const pinkCowHolder = gameState.players.find((p) => p.id === gameState.pinkCowHolderId);

  return (
    <div className="max-w-lg mx-auto px-4 py-5 space-y-5 pb-28 animate-pop-in">
      {/* Outcome Highlights */}
      <section className="space-y-3">
        {/* Herd Outcome */}
        <div className="card-chunky p-4 bg-[#DCFCE7] space-y-1">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#16A34A]">
            Resultado del Rebaño • Ronda {gameState.roundNumber}
          </p>
          {outcome?.herdReason === 'winner' ? (
            <>
              <h2 className="font-display text-2xl font-bold">
                “{outcome.winningGroupLabel}” gana +1 punto 🎉
              </h2>
              <p className="text-xs font-bold text-[#1A1A2E]/75">
                {outcome.herdWinnerIds
                  .map((id) => gameState.players.find((p) => p.id === id)?.name)
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </>
          ) : outcome?.herdReason === 'tie' ? (
            <>
              <h2 className="font-display text-xl font-bold">¡Empate en la cima!</h2>
              <p className="text-xs font-semibold text-[#1A1A2E]/75">
                Dos o más grupos empataron como los más grandes. Nadie suma puntos esta ronda.
              </p>
            </>
          ) : (
            <>
              <h2 className="font-display text-xl font-bold">¡Caos total!</h2>
              <p className="text-xs font-semibold text-[#1A1A2E]/75">
                Todas las respuestas fueron distintas. Nadie suma puntos esta ronda.
              </p>
            </>
          )}
        </div>

        {/* Pink Cow Outcome */}
        <div
          className={`card-chunky p-4 ${
            outcome?.pinkCowChanged ? 'bg-[#FF4D8D] text-white' : 'bg-[#FFE4EF] text-[#1A1A2E]'
          } flex items-center gap-3`}
        >
          <span
            className={`text-4xl leading-none shrink-0 ${
              outcome?.pinkCowChanged ? 'animate-cow-wiggle' : ''
            }`}
          >
            🐮
          </span>
          <div className="min-w-0">
            <p
              className={`text-xs font-extrabold uppercase tracking-wider ${
                outcome?.pinkCowChanged ? 'text-white/85' : 'text-[#D81B60]'
              }`}
            >
              La Vaca Rosa
            </p>
            {outcome?.pinkCowReason === 'assigned' && pinkCowHolder ? (
              <p className="font-display text-lg font-bold leading-snug">
                {outcome.pinkCowChanged
                  ? `¡MUUU! ${pinkCowHolder.name} se lleva la Vaca Rosa`
                  : `${pinkCowHolder.name} se queda con la Vaca Rosa`}
              </p>
            ) : outcome?.pinkCowReason === 'kept_multiple_unique' ? (
              <p className="text-sm font-bold leading-snug">
                Hubo varias respuestas únicas.{' '}
                {pinkCowHolder
                  ? `${pinkCowHolder.name} mantiene la Vaca Rosa.`
                  : 'Nadie recibe la Vaca Rosa.'}
              </p>
            ) : (
              <p className="text-sm font-bold leading-snug">
                Nadie dio una respuesta única.{' '}
                {pinkCowHolder
                  ? `${pinkCowHolder.name} sigue con la Vaca Rosa.`
                  : 'La Vaca Rosa sigue libre.'}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Scoreboard */}
      <section className="card-chunky p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Marcador</h2>
          <span className="text-xs font-bold text-[#1A1A2E]/65">
            Objetivo: {gameState.settings.targetScore} pts
          </span>
        </div>

        <div className="space-y-2">
          {sortedPlayers.map((p, idx) => {
            const hasCow = gameState.pinkCowHolderId === p.id;
            const gainedPoint = herdWinnerSet.has(p.id);
            const blockedByCow = hasCow && p.score >= gameState.settings.targetScore;
            const pct = Math.min(100, Math.round((p.score / gameState.settings.targetScore) * 100));

            return (
              <div
                key={p.id}
                className={`p-3 rounded-2xl border-2 border-[#1A1A2E] space-y-1.5 ${
                  hasCow
                    ? 'bg-[#FFE4EF]'
                    : p.id === myPlayerId
                    ? 'bg-[#FFF9DB]'
                    : 'bg-[#FFFBF2]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-extrabold text-[#1A1A2E]/50 w-4">
                      #{idx + 1}
                    </span>
                    <span className="text-xl leading-none">{p.avatar}</span>
                    <span className="font-bold text-sm truncate">{p.name}</span>
                    {hasCow && (
                      <span className="text-xs font-extrabold bg-[#FF4D8D] text-white px-2 py-0.5 rounded-full border border-[#1A1A2E]">
                        🐮 Vaca
                      </span>
                    )}
                    {gainedPoint && (
                      <span className="text-xs font-extrabold bg-[#22C55E] text-[#1A1A2E] px-2 py-0.5 rounded-full border border-[#1A1A2E]">
                        +1
                      </span>
                    )}
                  </div>
                  <span className="font-display text-lg font-bold shrink-0">
                    {p.score}/{gameState.settings.targetScore}
                  </span>
                </div>

                <div className="w-full h-2 rounded-full bg-white border border-[#1A1A2E] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      hasCow ? 'bg-[#FF4D8D]' : 'bg-[#22C55E]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {blockedByCow && (
                  <p className="text-[11px] font-extrabold text-[#D81B60] flex items-center gap-1 pt-0.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    ¡Tiene los puntos pero está bloqueado por la Vaca Rosa!
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Host Next CTA */}
      <div className="fixed bottom-0 inset-x-0 bg-[#FFFBF2]/95 backdrop-blur border-t-2 border-[#1A1A2E] p-3">
        <div className="max-w-lg mx-auto">
          {isHost ? (
            <button
              type="button"
              onClick={() => {
                sfx.playPop();
                onNextRound();
              }}
              className={`w-full btn-chunky py-4 rounded-2xl font-display text-xl font-bold flex items-center justify-center gap-2 ${
                hasWinner
                  ? 'bg-[#FACC15] hover:bg-[#EAB308] text-[#1A1A2E]'
                  : 'bg-[#22C55E] hover:bg-[#16A34A] text-[#1A1A2E]'
              }`}
            >
              {hasWinner ? (
                <>
                  <Trophy className="w-5 h-5" />
                  ¡Tenemos ganador! Ver podio
                </>
              ) : (
                <>
                  Siguiente pregunta
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          ) : (
            <div className="text-center py-3 rounded-2xl bg-white border-2 border-[#1A1A2E] font-bold text-sm">
              {hasWinner
                ? '🏆 ¡Tenemos ganador! Esperando al anfitrión para ver el podio...'
                : '⏳ Esperando a que el anfitrión pase a la siguiente pregunta...'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
