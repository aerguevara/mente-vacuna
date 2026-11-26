import { Volume2, VolumeX, Users, LogOut } from 'lucide-react';
import type { ClientGameState } from '../../../shared/types';

interface TopBarProps {
  gameState: ClientGameState;
  muted: boolean;
  onToggleMute: () => void;
  onOpenPlayers: () => void;
  onLeave: () => void;
}

export function TopBar({
  gameState,
  muted,
  onToggleMute,
  onOpenPlayers,
  onLeave,
}: TopBarProps) {
  const connectedCount = gameState.players.filter((p) => p.connected).length;

  return (
    <header className="sticky top-0 z-30 bg-[#FFFBF2]/95 backdrop-blur border-b-2 border-[#1A1A2E]">
      <div className="max-w-lg mx-auto px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-2xl leading-none" aria-hidden>
            🐮
          </span>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-display font-bold text-sm tracking-wider bg-[#FACC15] border-2 border-[#1A1A2E] rounded-lg px-2 py-0.5">
              {gameState.roomCode}
            </span>
            {gameState.roundNumber > 0 && gameState.phase !== 'LOBBY' && (
              <span className="text-xs font-bold text-[#1A1A2E]/70 truncate">
                Ronda {gameState.roundNumber}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenPlayers}
            className="btn-chunky bg-white hover:bg-[#FFF5D6] rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 text-xs font-bold"
            aria-label="Ver jugadores y marcador"
          >
            <Users className="w-4 h-4" />
            <span>{connectedCount}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="btn-chunky bg-white hover:bg-[#FFF5D6] rounded-xl p-1.5"
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            title={muted ? 'Activar sonido' : 'Silenciar sonido'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onLeave}
            className="btn-chunky bg-white hover:bg-rose-50 rounded-xl p-1.5 text-rose-600"
            aria-label="Salir de la sala"
            title="Salir de la sala"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
