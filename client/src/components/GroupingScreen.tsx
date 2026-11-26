import { useState } from 'react';
import { Scissors, RotateCcw, Check, Merge, Info } from 'lucide-react';
import type { ClientGameState } from '../../../shared/types';
import { sfx } from '../lib/sound';

interface GroupingScreenProps {
  gameState: ClientGameState;
  isHost: boolean;
  onMergeGroups: (sourceGroupId: string, targetGroupId: string) => void;
  onSplitEntry: (groupId: string, playerId: string) => void;
  onResetGroups: () => void;
  onConfirmRound: () => void;
}

export function GroupingScreen({
  gameState,
  isHost,
  onMergeGroups,
  onSplitEntry,
  onResetGroups,
  onConfirmRound,
}: GroupingScreenProps) {
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  const preview = gameState.previewOutcome;

  const handleGroupTap = (groupId: string) => {
    if (!isHost) return;
    sfx.playPop();

    if (!selectedGroupId) {
      setSelectedGroupId(groupId);
      return;
    }

    if (selectedGroupId === groupId) {
      setSelectedGroupId(null);
      return;
    }

    onMergeGroups(selectedGroupId, groupId);
    setSelectedGroupId(null);
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-5 space-y-4 pb-32 animate-pop-in">
      {/* Question Header */}
      <section className="card-chunky p-4 bg-white text-center space-y-1">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#1A1A2E]/60">
          Ronda {gameState.roundNumber} • Revisión de respuestas
        </p>
        <h1 className="font-display text-xl font-bold leading-snug">
          {gameState.currentQuestion?.text}
        </h1>
      </section>

      {/* Host Instructions */}
      {isHost ? (
        <div
          className={`p-3 rounded-2xl border-2 border-[#1A1A2E] text-xs font-bold flex items-center justify-between gap-2 transition ${
            selectedGroupId ? 'bg-[#FACC15]' : 'bg-[#EFF6FF]'
          }`}
        >
          <div className="flex items-center gap-2">
            <Merge className="w-4 h-4 shrink-0" />
            <span>
              {selectedGroupId
                ? 'Toca otro grupo para fusionarlos (o toca el mismo para cancelar).'
                : 'Toca un grupo y luego otro para fusionar respuestas parecidas. Usa ✂️ para separar.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              sfx.playPop();
              setSelectedGroupId(null);
              onResetGroups();
            }}
            className="shrink-0 bg-white border-2 border-[#1A1A2E] rounded-xl px-2.5 py-1.5 flex items-center gap-1 hover:bg-gray-50"
            title="Restablecer agrupación automática"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Auto
          </button>
        </div>
      ) : (
        <div className="p-3 rounded-2xl border-2 border-[#1A1A2E] bg-[#FFF5D6] text-xs font-bold flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0" />
          <span>El anfitrión está revisando si hay respuestas iguales para agrupar antes de puntuar.</span>
        </div>
      )}

      {/* Live Preview Summary */}
      {preview && (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3 rounded-2xl border-2 border-[#1A1A2E] bg-[#DCFCE7] text-xs">
            <p className="font-extrabold uppercase tracking-wider text-[#16A34A]">
              Rebaño (+1 pt)
            </p>
            <p className="font-bold text-sm mt-0.5 truncate">
              {preview.herdReason === 'winner'
                ? `${preview.winningGroupLabel} (${preview.herdWinnerIds.length})`
                : preview.herdReason === 'tie'
                ? 'Empate (nadie suma)'
                : 'Sin mayoría (nadie suma)'}
            </p>
          </div>
          <div className="p-3 rounded-2xl border-2 border-[#1A1A2E] bg-[#FFE4EF] text-xs">
            <p className="font-extrabold uppercase tracking-wider text-[#D81B60]">
              Vaca Rosa 🐮
            </p>
            <p className="font-bold text-sm mt-0.5 truncate">
              {preview.pinkCowReason === 'assigned'
                ? `Para ${
                    gameState.players.find((p) => p.id === preview.pinkCowRecipientId)?.name ?? '—'
                  }`
                : preview.pinkCowReason === 'kept_multiple_unique'
                ? 'Empate único (no cambia)'
                : 'Sin únicos (no cambia)'}
            </p>
          </div>
        </div>
      )}

      {/* Answer Groups List */}
      <div className="space-y-3">
        {gameState.groups.length === 0 ? (
          <div className="card-chunky p-6 text-center text-sm font-bold text-[#1A1A2E]/65">
            No se enviaron respuestas en esta ronda.
          </div>
        ) : (
          gameState.groups.map((group) => {
            const isSelected = selectedGroupId === group.id;
            const isHerdWinner = preview?.winningGroupId === group.id;
            const isPinkCowGroup =
              preview?.pinkCowReason === 'assigned' &&
              group.entries.length === 1 &&
              group.entries[0].playerId === preview.pinkCowRecipientId;

            let cardBg = 'bg-white';
            if (isSelected) cardBg = 'bg-[#FEF08A] ring-4 ring-[#FACC15]';
            else if (isHerdWinner) cardBg = 'bg-[#DCFCE7]';
            else if (isPinkCowGroup) cardBg = 'bg-[#FFE4EF]';

            return (
              <div
                key={group.id}
                onClick={() => handleGroupTap(group.id)}
                className={`card-chunky p-4 space-y-3 transition ${cardBg} ${
                  isHost ? 'cursor-pointer active:scale-[0.99]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display text-xl font-bold break-words">
                        {group.label}
                      </h3>
                      {isHerdWinner && (
                        <span className="text-[11px] font-extrabold uppercase bg-[#22C55E] text-[#1A1A2E] border border-[#1A1A2E] rounded-full px-2 py-0.5">
                          +1 Rebaño
                        </span>
                      )}
                      {isPinkCowGroup && (
                        <span className="text-[11px] font-extrabold uppercase bg-[#FF4D8D] text-white border border-[#1A1A2E] rounded-full px-2 py-0.5">
                          🐮 Vaca Rosa
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 font-display font-bold text-base bg-white border-2 border-[#1A1A2E] rounded-xl px-2.5 py-0.5">
                    ×{group.entries.length}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {group.entries.map((entry) => (
                    <div
                      key={entry.playerId}
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1.5 bg-white border-2 border-[#1A1A2E] rounded-xl px-2.5 py-1.5 text-xs font-bold"
                    >
                      <span className="text-base leading-none">{entry.playerAvatar}</span>
                      <span>{entry.playerName}</span>
                      <span className="text-[#1A1A2E]/55 font-semibold">
                        “{entry.rawAnswer}”
                      </span>
                      {isHost && group.entries.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            sfx.playPop();
                            setSelectedGroupId(null);
                            onSplitEntry(group.id, entry.playerId);
                          }}
                          className="ml-1 p-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700"
                          title="Separar en otro grupo"
                          aria-label={`Separar respuesta de ${entry.playerName}`}
                        >
                          <Scissors className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Host Confirm CTA */}
      {isHost && (
        <div className="fixed bottom-0 inset-x-0 bg-[#FFFBF2]/95 backdrop-blur border-t-2 border-[#1A1A2E] p-3">
          <div className="max-w-lg mx-auto">
            <button
              type="button"
              onClick={() => {
                sfx.playPop();
                onConfirmRound();
              }}
              className="w-full btn-chunky bg-[#22C55E] hover:bg-[#16A34A] text-[#1A1A2E] py-4 rounded-2xl font-display text-xl font-bold flex items-center justify-center gap-2"
            >
              <Check className="w-5 h-5 stroke-[3]" />
              Confirmar y repartir puntos
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
