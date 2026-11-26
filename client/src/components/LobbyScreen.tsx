import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, Check, Crown, Play, Sparkles, Sliders, QrCode } from 'lucide-react';
import {
  ALL_CATEGORIES,
  type ClientGameState,
  type RoomSettings,
} from '../../../shared/types';
import { sfx } from '../lib/sound';

interface LobbyScreenProps {
  gameState: ClientGameState;
  myPlayerId: string;
  isHost: boolean;
  onUpdateSettings: (partial: Partial<RoomSettings>) => void;
  onStartGame: () => void;
}

export function LobbyScreen({
  gameState,
  myPlayerId,
  isHost,
  onUpdateSettings,
  onStartGame,
}: LobbyScreenProps) {
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(true);

  const shareUrl = `${window.location.origin}/?room=${gameState.roomCode}`;
  const canStart = gameState.players.length >= 3;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      sfx.playPop();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const toggleCategory = (catId: RoomSettings['categories'][number]) => {
    const current = gameState.settings.categories;
    const exists = current.includes(catId);
    if (exists && current.length <= 1) return; // Keep at least 1 category
    const next = exists ? current.filter((c) => c !== catId) : [...current, catId];
    onUpdateSettings({ categories: next });
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-5 space-y-5 pb-28 animate-pop-in">
      {/* Room Code & QR Card */}
      <section className="card-chunky p-5 text-center space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#1A1A2E]/65">
            Código de sala
          </span>
          <button
            type="button"
            onClick={() => setShowQr((v) => !v)}
            className="text-xs font-bold flex items-center gap-1 text-[#1A1A2E]/75 hover:text-[#1A1A2E]"
          >
            <QrCode className="w-3.5 h-3.5" />
            {showQr ? 'Ocultar QR' : 'Mostrar QR'}
          </button>
        </div>

        <div className="font-display text-5xl font-bold tracking-[0.22em] bg-[#FACC15] border-2.5 border-[#1A1A2E] rounded-2xl py-3 select-all">
          {gameState.roomCode}
        </div>

        {showQr && (
          <div className="flex justify-center pt-1">
            <div className="p-3 bg-white border-2.5 border-[#1A1A2E] rounded-2xl inline-block">
              <QRCodeSVG value={shareUrl} size={152} level="M" />
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleCopyLink}
          className="w-full btn-chunky bg-[#FFFBF2] hover:bg-[#FFF2CC] rounded-xl py-2.5 px-4 font-bold text-sm flex items-center justify-center gap-2"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-[#16A34A]" />
              ¡Enlace copiado! Compártelo en el grupo
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              Copiar enlace de invitación
            </>
          )}
        </button>
      </section>

      {/* Players List */}
      <section className="card-chunky p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">
            Jugadores ({gameState.players.length}/15)
          </h2>
          {!canStart && (
            <span className="text-xs font-bold bg-[#FFE4EF] text-[#D81B60] px-2.5 py-1 rounded-full border border-[#FF4D8D]">
              Faltan {3 - gameState.players.length} para empezar
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {gameState.players.map((p) => (
            <div
              key={p.id}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border-2 border-[#1A1A2E] text-sm font-bold ${
                p.id === myPlayerId ? 'bg-[#DCFCE7]' : 'bg-[#FFFBF2]'
              } ${!p.connected ? 'opacity-50' : ''}`}
            >
              <span className="text-lg leading-none">{p.avatar}</span>
              <span>{p.name}</span>
              {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-500" />}
            </div>
          ))}
        </div>
      </section>

      {/* Game Settings */}
      <section className="card-chunky p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Sliders className="w-4 h-4" />
            Ajustes de la partida
          </h2>
          {!isHost && (
            <span className="text-xs font-semibold text-[#1A1A2E]/60">
              Solo el anfitrión edita
            </span>
          )}
        </div>

        {/* Target Score */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-sm font-bold">
            <span>Puntos para ganar</span>
            <span className="font-display text-lg bg-[#FACC15] border-2 border-[#1A1A2E] rounded-lg px-2.5 py-0.5">
              {gameState.settings.targetScore} pts
            </span>
          </div>
          <input
            type="range"
            min={5}
            max={15}
            value={gameState.settings.targetScore}
            disabled={!isHost}
            onChange={(e) => onUpdateSettings({ targetScore: Number(e.target.value) })}
            className="w-full accent-[#FF4D8D] cursor-pointer disabled:cursor-not-allowed"
          />
          <div className="flex justify-between text-[11px] font-bold text-[#1A1A2E]/50">
            <span>5 (Rápida)</span>
            <span>8 (Clásica)</span>
            <span>15 (Maratón)</span>
          </div>
        </div>

        {/* Modo Fiesta */}
        <div className="p-3 rounded-2xl border-2 border-[#1A1A2E] bg-[#FFF0F6] space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-display font-bold text-base flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#FF4D8D]" />
                Modo Fiesta
              </p>
              <p className="text-xs font-medium text-[#1A1A2E]/75">
                Cada jugador escribe preguntas secretas que se mezclan en el mazo.
              </p>
            </div>
            <button
              type="button"
              disabled={!isHost}
              onClick={() => {
                sfx.playPop();
                onUpdateSettings({ partyMode: !gameState.settings.partyMode });
              }}
              className={`shrink-0 w-14 h-8 rounded-full border-2 border-[#1A1A2E] p-0.5 transition ${
                gameState.settings.partyMode ? 'bg-[#FF4D8D]' : 'bg-white'
              } disabled:opacity-60`}
              aria-pressed={gameState.settings.partyMode}
            >
              <span
                className={`block w-6 h-6 rounded-full bg-white border-2 border-[#1A1A2E] transition-transform ${
                  gameState.settings.partyMode ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {gameState.settings.partyMode && (
            <div className="flex items-center justify-between pt-2 border-t border-[#1A1A2E]/15">
              <span className="text-xs font-bold">Preguntas por jugador:</span>
              <div className="flex gap-1.5">
                {([1, 2] as const).map((count) => (
                  <button
                    key={count}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ customQuestionsPerPlayer: count })}
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold border-2 border-[#1A1A2E] ${
                      gameState.settings.customQuestionsPerPlayer === count
                        ? 'bg-[#FACC15]'
                        : 'bg-white'
                    }`}
                  >
                    {count} {count === 1 ? 'pregunta' : 'preguntas'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Categories */}
        <div className="space-y-2">
          <span className="block text-sm font-bold">Categorías de preguntas</span>
          <div className="flex flex-wrap gap-1.5">
            {ALL_CATEGORIES.map((cat) => {
              const active = gameState.settings.categories.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  disabled={!isHost}
                  onClick={() => toggleCategory(cat.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border-2 border-[#1A1A2E] transition ${
                    active
                      ? 'bg-[#DCFCE7] text-[#1A1A2E]'
                      : 'bg-white text-[#1A1A2E]/45 line-through'
                  }`}
                >
                  {cat.emoji} {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Sticky Start CTA */}
      <div className="fixed bottom-0 inset-x-0 bg-[#FFFBF2]/95 backdrop-blur border-t-2 border-[#1A1A2E] p-3">
        <div className="max-w-lg mx-auto">
          {isHost ? (
            <button
              type="button"
              disabled={!canStart}
              onClick={() => {
                sfx.playPop();
                onStartGame();
              }}
              className="w-full btn-chunky bg-[#22C55E] hover:bg-[#16A34A] text-[#1A1A2E] py-4 rounded-2xl font-display text-xl font-bold flex items-center justify-center gap-2"
            >
              <Play className="w-5 h-5 fill-current" />
              {canStart
                ? gameState.settings.partyMode
                  ? 'Empezar Modo Fiesta 🎉'
                  : '¡Empezar partida! 🐮'
                : 'Esperando al menos 3 jugadores...'}
            </button>
          ) : (
            <div className="text-center py-3 rounded-2xl bg-white border-2 border-[#1A1A2E] font-bold text-sm">
              ⏳ Esperando a que el anfitrión inicie la partida...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
