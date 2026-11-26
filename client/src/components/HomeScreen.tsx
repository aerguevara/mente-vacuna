import { useState } from 'react';
import { Sparkles, Users, HelpCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { AVATAR_OPTIONS } from '../../../shared/types';
import { loadProfile, saveProfile } from '../lib/socket';
import { sfx } from '../lib/sound';

interface HomeScreenProps {
  initialRoomCode: string;
  onCreateRoom: (name: string, avatar: string) => void;
  onJoinRoom: (roomCode: string, name: string, avatar: string) => void;
  connecting: boolean;
}

export function HomeScreen({
  initialRoomCode,
  onCreateRoom,
  onJoinRoom,
  connecting,
}: HomeScreenProps) {
  const saved = loadProfile();
  const [mode, setMode] = useState<'join' | 'create'>(initialRoomCode ? 'join' : 'create');
  const [name, setName] = useState(saved.name);
  const [avatar, setAvatar] = useState(saved.avatar || '🐮');
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [showRules, setShowRules] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    saveProfile(cleanName, avatar);
    sfx.playPop();

    if (mode === 'create') {
      onCreateRoom(cleanName, avatar);
    } else {
      const cleanCode = roomCode.trim().toUpperCase();
      if (cleanCode.length !== 4) return;
      onJoinRoom(cleanCode, cleanName, avatar);
    }
  };

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-5 animate-pop-in">
        {/* Logo Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-[#FF4D8D] border-3 border-[#1A1A2E] shadow-[4px_4px_0px_#1A1A2E] text-5xl mb-1">
            🐮
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight">
            Mente Vacuna
          </h1>
          <p className="text-sm font-semibold text-[#1A1A2E]/70">
            Piensa como el rebaño… ¡y esquiva la Vaca Rosa!
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-2.5 p-1.5 bg-white border-2.5 border-[#1A1A2E] rounded-2xl shadow-[3px_3px_0px_#1A1A2E]">
          <button
            type="button"
            onClick={() => {
              sfx.playPop();
              setMode('create');
            }}
            className={`py-2.5 rounded-xl font-display font-bold text-base flex items-center justify-center gap-2 transition ${
              mode === 'create'
                ? 'bg-[#22C55E] text-[#1A1A2E] border-2 border-[#1A1A2E]'
                : 'text-[#1A1A2E]/65 hover:bg-black/5'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            Crear sala
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.playPop();
              setMode('join');
            }}
            className={`py-2.5 rounded-xl font-display font-bold text-base flex items-center justify-center gap-2 transition ${
              mode === 'join'
                ? 'bg-[#FACC15] text-[#1A1A2E] border-2 border-[#1A1A2E]'
                : 'text-[#1A1A2E]/65 hover:bg-black/5'
            }`}
          >
            <Users className="w-4 h-4" />
            Unirse
          </button>
        </div>

        {/* Form Card */}
        <form onSubmit={handleSubmit} className="card-chunky p-5 space-y-4">
          {mode === 'join' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[#1A1A2E]/70">
                Código de sala (4 letras)
              </label>
              <input
                type="text"
                value={roomCode}
                onChange={(e) =>
                  setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))
                }
                placeholder="ABCD"
                maxLength={4}
                required
                autoCapitalize="characters"
                className="w-full text-center font-display text-3xl font-bold tracking-[0.35em] py-3 px-4 rounded-2xl border-2.5 border-[#1A1A2E] bg-[#FFFBF2] focus:outline-none focus:ring-4 focus:ring-[#FACC15]"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold uppercase tracking-wider text-[#1A1A2E]/70">
              Tu nombre
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 20))}
              placeholder="Ej. Laura, Carlos..."
              maxLength={20}
              required
              className="w-full text-lg font-bold py-3 px-4 rounded-2xl border-2.5 border-[#1A1A2E] bg-[#FFFBF2] focus:outline-none focus:ring-4 focus:ring-[#22C55E]/40"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-extrabold uppercase tracking-wider text-[#1A1A2E]/70">
              Elige tu avatar
            </label>
            <div className="grid grid-cols-8 gap-1.5">
              {AVATAR_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    sfx.playPop();
                    setAvatar(emoji);
                  }}
                  className={`aspect-square rounded-xl text-2xl flex items-center justify-center transition ${
                    avatar === emoji
                      ? 'bg-[#FF4D8D] border-2 border-[#1A1A2E] scale-110 shadow-[2px_2px_0px_#1A1A2E]'
                      : 'bg-[#FFFBF2] hover:bg-[#FFF0D4] border border-transparent'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={
              connecting ||
              !name.trim() ||
              (mode === 'join' && roomCode.trim().length !== 4)
            }
            className={`w-full btn-chunky py-4 rounded-2xl font-display text-xl font-bold ${
              mode === 'create'
                ? 'bg-[#22C55E] hover:bg-[#16A34A] text-[#1A1A2E]'
                : 'bg-[#FACC15] hover:bg-[#EAB308] text-[#1A1A2E]'
            }`}
          >
            {connecting
              ? 'Conectando...'
              : mode === 'create'
              ? 'Crear sala y jugar 🐮'
              : 'Entrar al rebaño 🚀'}
          </button>
        </form>

        {/* Quick Rules Accordion */}
        <div className="card-chunky overflow-hidden">
          <button
            type="button"
            onClick={() => setShowRules((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between text-sm font-bold"
          >
            <span className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#FF4D8D]" />
              ¿Cómo se juega? (Reglas rápidas)
            </span>
            {showRules ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showRules && (
            <div className="px-4 pb-4 text-xs sm:text-sm space-y-2 text-[#1A1A2E]/80 border-t-2 border-[#1A1A2E]/10 pt-3">
              <p>
                <strong>1. Piensa en grupo:</strong> Todos responden en secreto la misma pregunta abierta.
              </p>
              <p>
                <strong>2. El Rebaño (+1):</strong> Quienes coincidan en la respuesta más popular ganan <strong>+1 punto</strong>. Si hay empate en el grupo más grande, nadie suma.
              </p>
              <p>
                <strong>3. La Vaca Rosa 🐮💖:</strong> Si <strong>exactamente una persona</strong> da una respuesta única, se lleva la Vaca Rosa. ¡Mientras la tengas, no puedes ganar!
              </p>
              <p>
                <strong>4. Victoria:</strong> Gana quien alcance los puntos objetivo (por defecto 8) sin tener la Vaca Rosa.
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
