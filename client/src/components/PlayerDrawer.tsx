import { X, Crown, UserX, WifiOff } from 'lucide-react';
import type { ClientGameState } from '../../../shared/types';

interface PlayerDrawerProps {
  open: boolean;
  onClose: () => void;
  gameState: ClientGameState;
  myPlayerId: string;
  isHost: boolean;
  onKick: (playerId: string) => void;
}

export function PlayerDrawer({
  open,
  onClose,
  gameState,
  myPlayerId,
  isHost,
  onKick,
}: PlayerDrawerProps) {
  if (!open) return null;

  const sortedPlayers = [...gameState.players].sort((a, b) => b.score - a.score);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#FFFBF2] border-t-3 sm:border-3 border-[#1A1A2E] rounded-t-3xl sm:rounded-3xl p-5 max-h-[82vh] flex flex-col animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-display text-xl font-bold">
              Rebaño ({gameState.players.length}/15)
            </h2>
            <p className="text-xs font-semibold text-[#1A1A2E]/65">
              Meta: {gameState.settings.targetScore} puntos sin la Vaca Rosa
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-chunky bg-white rounded-xl p-2"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-2 pr-1">
          {sortedPlayers.map((p) => {
            const hasCow = gameState.pinkCowHolderId === p.id;
            const isMe = p.id === myPlayerId;
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-2 p-3 rounded-2xl border-2 border-[#1A1A2E] ${
                  hasCow ? 'bg-[#FFE4EF]' : 'bg-white'
                } ${!p.connected ? 'opacity-65' : ''}`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-2xl leading-none">{p.avatar}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm truncate">
                        {p.name} {isMe && <span className="text-xs text-[#16A34A]">(Tú)</span>}
                      </span>
                      {p.isHost && (
                        <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      )}
                      {!p.connected && (
                        <WifiOff className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#1A1A2E]/65">
                      <span>{p.connected ? 'Conectado' : 'Desconectado'}</span>
                      {hasCow && (
                        <span className="text-[#FF4D8D] font-bold">• 🐮 Vaca Rosa</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-display font-bold text-base bg-[#FACC15] border-2 border-[#1A1A2E] rounded-xl px-2.5 py-0.5">
                    {p.score}
                  </span>
                  {isHost && !isMe && (
                    <button
                      type="button"
                      onClick={() => onKick(p.id)}
                      className="p-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 border-2 border-[#1A1A2E]"
                      title={`Expulsar a ${p.name}`}
                      aria-label={`Expulsar a ${p.name}`}
                    >
                      <UserX className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
