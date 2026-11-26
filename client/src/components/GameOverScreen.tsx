import { Trophy, RotateCcw, Settings } from 'lucide-react';
import type { ClientGameState } from '../../../shared/types';
import { Confetti } from './Confetti';
import { sfx } from '../lib/sound';

interface GameOverScreenProps {
  gameState: ClientGameState;
  isHost: boolean;
  onRestart: (backToLobby: boolean) => void;
}

export function GameOverScreen({ gameState, isHost, onRestart }: GameOverScreenProps) {
  const winnerSet = new Set(gameState.winnerIds);

  const standings = [...gameState.players].sort((a, b) => {
    const aWin = winnerSet.has(a.id) ? 1 : 0;
    const bWin = winnerSet.has(b.id) ? 1 : 0;
    if (bWin !== aWin) return bWin - aWin;
    if (b.score !== a.score) return b.score - a.score;
    return a.name.localeCompare(b.name, 'es');
  });

  const winners = standings.filter((p) => winnerSet.has(p.id));
  const top3 = standings.slice(0, 3);

  return (
    <div className="max-w-lg mx-auto px-4 py-6 space-y-6 pb-36 animate-pop-in relative">
      <Confetti />

      {/* Winner Banner */}
      <section className="card-chunky p-6 bg-[#FACC15] text-center space-y-2 relative z-10">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white border-2.5 border-[#1A1A2E] shadow-[3px_3px_0px_#1A1A2E]">
          <Trophy className="w-9 h-9 text-amber-500" />
        </div>
        <p className="text-xs font-extrabold uppercase tracking-widest text-[#1A1A2E]/70">
          {winners.length > 1 ? '¡Empate de campeones!' : '¡Líder del rebaño!'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold">
          {winners.map((w) => `${w.avatar} ${w.name}`).join(' y ')}
        </h1>
        <p className="text-sm font-bold text-[#1A1A2E]/80">
          Victoria en {gameState.roundNumber} rondas sin la Vaca Rosa 🐮✨
        </p>
      </section>

      {/* Podium */}
      {top3.length >= 2 && (
        <section className="grid grid-cols-3 items-end gap-2 pt-2 relative z-10">
          {/* 2nd place */}
          {top3[1] && (
            <div className="text-center space-y-1">
              <div className="text-3xl">{top3[1].avatar}</div>
              <p className="font-bold text-xs truncate px-1">{top3[1].name}</p>
              <div className="bg-slate-200 border-2.5 border-[#1A1A2E] rounded-t-2xl py-5 shadow-[3px_3px_0px_#1A1A2E]">
                <p className="font-display text-xl font-bold">2º</p>
                <p className="text-xs font-extrabold">{top3[1].score} pts</p>
              </div>
            </div>
          )}

          {/* 1st place */}
          {top3[0] && (
            <div className="text-center space-y-1">
              <div className="text-4xl">{top3[0].avatar}</div>
              <p className="font-bold text-sm truncate px-1">{top3[0].name}</p>
              <div className="bg-[#22C55E] border-2.5 border-[#1A1A2E] rounded-t-2xl py-8 shadow-[3px_3px_0px_#1A1A2E]">
                <p className="font-display text-2xl font-bold">1º</p>
                <p className="text-xs font-extrabold">{top3[0].score} pts</p>
              </div>
            </div>
          )}

          {/* 3rd place */}
          {top3[2] ? (
            <div className="text-center space-y-1">
              <div className="text-3xl">{top3[2].avatar}</div>
              <p className="font-bold text-xs truncate px-1">{top3[2].name}</p>
              <div className="bg-amber-200 border-2.5 border-[#1A1A2E] rounded-t-2xl py-3 shadow-[3px_3px_0px_#1A1A2E]">
                <p className="font-display text-lg font-bold">3º</p>
                <p className="text-xs font-extrabold">{top3[2].score} pts</p>
              </div>
            </div>
          ) : (
            <div />
          )}
        </section>
      )}

      {/* Full Final Standings */}
      <section className="card-chunky p-4 space-y-2 relative z-10">
        <h2 className="font-display text-lg font-bold">Clasificación final</h2>
        {standings.map((p, idx) => {
          const hasCow = gameState.pinkCowHolderId === p.id;
          return (
            <div
              key={p.id}
              className={`flex items-center justify-between p-2.5 rounded-xl border-2 border-[#1A1A2E] ${
                winnerSet.has(p.id)
                  ? 'bg-[#DCFCE7]'
                  : hasCow
                  ? 'bg-[#FFE4EF]'
                  : 'bg-[#FFFBF2]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-extrabold text-xs text-[#1A1A2E]/60 w-5">#{idx + 1}</span>
                <span className="text-xl">{p.avatar}</span>
                <span className="font-bold text-sm truncate">{p.name}</span>
                {hasCow && (
                  <span className="text-[11px] font-extrabold bg-[#FF4D8D] text-white px-2 py-0.5 rounded-full">
                    🐮 Vaca Rosa
                  </span>
                )}
              </div>
              <span className="font-display font-bold text-base">{p.score} pts</span>
            </div>
          );
        })}
      </section>

      {/* Play Again Actions */}
      <div className="fixed bottom-0 inset-x-0 bg-[#FFFBF2]/95 backdrop-blur border-t-2 border-[#1A1A2E] p-3 z-20">
        <div className="max-w-lg mx-auto">
          {isHost ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  sfx.playPop();
                  onRestart(true);
                }}
                className="btn-chunky bg-white hover:bg-gray-50 px-4 py-3.5 rounded-2xl font-bold text-sm flex items-center gap-1.5"
              >
                <Settings className="w-4 h-4" />
                Lobby
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.playPop();
                  onRestart(false);
                }}
                className="flex-1 btn-chunky bg-[#22C55E] hover:bg-[#16A34A] text-[#1A1A2E] py-3.5 rounded-2xl font-display text-lg font-bold flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-5 h-5" />
                ¡Jugar otra vez!
              </button>
            </div>
          ) : (
            <div className="text-center py-3 rounded-2xl bg-white border-2 border-[#1A1A2E] font-bold text-sm">
              🎉 Esperando a que el anfitrión empiece una nueva partida...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
