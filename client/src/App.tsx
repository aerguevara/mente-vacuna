import { useEffect, useRef, useState } from 'react';
import type {
  ClientGameState,
  ErrorPayload,
  JoinSessionPayload,
  RoomSettings,
} from '../../shared/types';
import { clearSession, getSocket, loadSession, saveSession } from './lib/socket';
import { sfx } from './lib/sound';
import { trackEvent } from './lib/analytics';
import { HomeScreen } from './components/HomeScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { CustomQuestionsScreen } from './components/CustomQuestionsScreen';
import { AnsweringScreen } from './components/AnsweringScreen';
import { GroupingScreen } from './components/GroupingScreen';
import { RoundResultsScreen } from './components/RoundResultsScreen';
import { GameOverScreen } from './components/GameOverScreen';
import { TopBar } from './components/TopBar';
import { PlayerDrawer } from './components/PlayerDrawer';

function getRoomCodeFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('room') ?? '';
  return code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
}

export default function App() {
  const [session, setSession] = useState<JoinSessionPayload | null>(() => loadSession());
  const [gameState, setGameState] = useState<ClientGameState | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [muted, setMuted] = useState(() => sfx.isMuted());
  const [drawerOpen, setDrawerOpen] = useState(false);

  const initialUrlCode = useRef(getRoomCodeFromUrl());
  const prevPhaseRef = useRef<string | null>(null);
  const sessionRef = useRef<JoinSessionPayload | null>(session);
  const pendingActionRef = useRef<'create' | 'join' | null>(null);

  const showError = (msg: string) => {
    setErrorMsg(msg);
    setTimeout(() => {
      setErrorMsg((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  useEffect(() => {
    const socket = getSocket();

    const attemptRejoin = () => {
      const saved = loadSession();
      if (!saved) return;
      // If user opened a direct invite link for a different room, don't force them back to the old one
      if (initialUrlCode.current && saved.roomCode !== initialUrlCode.current) {
        return;
      }
      socket.emit('room:rejoin', {
        roomCode: saved.roomCode,
        playerToken: saved.playerToken,
      });
    };

    const onConnect = () => {
      attemptRejoin();
    };

    const onSession = (payload: JoinSessionPayload) => {
      saveSession(payload);
      sessionRef.current = payload;
      setSession(payload);
      setConnecting(false);
      if (pendingActionRef.current === 'create') {
        trackEvent('room-created');
      } else if (pendingActionRef.current === 'join') {
        trackEvent('room-joined', { viaLink: Boolean(initialUrlCode.current) });
      }
      pendingActionRef.current = null;
      // Clean URL param once joined
      if (window.location.search.includes('room=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    };

    const onSessionExpired = () => {
      clearSession();
      sessionRef.current = null;
      pendingActionRef.current = null;
      setSession(null);
      setGameState(null);
      setConnecting(false);
    };

    const onState = (nextState: ClientGameState) => {
      setGameState(nextState);
      setConnecting(false);

      // Sound effects & analytics on phase transitions
      const prevPhase = prevPhaseRef.current;
      if (prevPhase !== nextState.phase) {
        if (nextState.phase === 'ROUND_RESULTS' && nextState.lastOutcome) {
          if (nextState.lastOutcome.pinkCowChanged) {
            sfx.playMoo();
          } else if (nextState.lastOutcome.herdReason === 'winner') {
            sfx.playHerdPoint();
          }
        } else if (nextState.phase === 'GAME_OVER') {
          sfx.playFanfare();
          const currentPlayerId = sessionRef.current?.playerId;
          const isCurrentHost = nextState.players.some(
            (p) => p.id === currentPlayerId && p.isHost
          );
          if (isCurrentHost) {
            trackEvent('game-finished', {
              rounds: nextState.roundNumber,
              players: nextState.players.length,
              partyMode: nextState.settings.partyMode,
            });
          }
        }
        prevPhaseRef.current = nextState.phase;
      }
    };

    const onError = (payload: ErrorPayload) => {
      pendingActionRef.current = null;
      setConnecting(false);
      showError(payload.message);
    };

    const onKicked = (payload: ErrorPayload) => {
      clearSession();
      sessionRef.current = null;
      pendingActionRef.current = null;
      setSession(null);
      setGameState(null);
      setDrawerOpen(false);
      prevPhaseRef.current = null;
      showError(payload.message || 'Has sido expulsado de la sala.');
    };

    const onRoomClosed = (payload: ErrorPayload) => {
      clearSession();
      sessionRef.current = null;
      pendingActionRef.current = null;
      setSession(null);
      setGameState(null);
      setDrawerOpen(false);
      prevPhaseRef.current = null;
      showError(payload.message || 'El anfitrión ha cerrado la sala.');
    };

    socket.on('connect', onConnect);
    socket.on('room:session', onSession);
    socket.on('room:session_expired', onSessionExpired);
    socket.on('room:state', onState);
    socket.on('room:error', onError);
    socket.on('room:kicked', onKicked);
    socket.on('room:closed', onRoomClosed);

    if (socket.connected) {
      attemptRejoin();
    }

    // Re-sync when mobile wakes up from screen lock
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (!socket.connected) {
          socket.connect();
        } else {
          attemptRejoin();
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      socket.off('connect', onConnect);
      socket.off('room:session', onSession);
      socket.off('room:session_expired', onSessionExpired);
      socket.off('room:state', onState);
      socket.off('room:error', onError);
      socket.off('room:kicked', onKicked);
      socket.off('room:closed', onRoomClosed);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const socket = getSocket();

  const handleCreateRoom = (name: string, avatar: string) => {
    setConnecting(true);
    pendingActionRef.current = 'create';
    const prev = loadSession();
    socket.emit('room:create', {
      name,
      avatar,
      previousSession: prev
        ? { roomCode: prev.roomCode, playerToken: prev.playerToken }
        : undefined,
    });
  };

  const handleJoinRoom = (roomCode: string, name: string, avatar: string) => {
    setConnecting(true);
    pendingActionRef.current = 'join';
    const prev = loadSession();
    socket.emit('room:join', {
      roomCode,
      name,
      avatar,
      previousSession: prev
        ? { roomCode: prev.roomCode, playerToken: prev.playerToken }
        : undefined,
    });
  };

  const handleLeaveRoom = () => {
    socket.emit('room:leave');
    clearSession();
    sessionRef.current = null;
    pendingActionRef.current = null;
    setSession(null);
    setGameState(null);
    setDrawerOpen(false);
    prevPhaseRef.current = null;
  };

  const handleToggleMute = () => {
    setMuted(sfx.toggleMute());
  };

  const myPlayerId = session?.playerId ?? '';
  const me = gameState?.players.find((p) => p.id === myPlayerId);
  const isHost = me?.isHost ?? false;

  return (
    <div className="min-h-dvh">
      {/* Global Error Toast */}
      {errorMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md bg-[#FF4D8D] text-white border-2.5 border-[#1A1A2E] shadow-[4px_4px_0px_#1A1A2E] rounded-2xl px-4 py-3 text-sm font-bold text-center animate-pop-in">
          {errorMsg}
        </div>
      )}

      {!gameState ? (
        <HomeScreen
          initialRoomCode={initialUrlCode.current}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          connecting={connecting}
        />
      ) : (
        <>
          <TopBar
            gameState={gameState}
            muted={muted}
            onToggleMute={handleToggleMute}
            onOpenPlayers={() => setDrawerOpen(true)}
            onLeave={handleLeaveRoom}
          />

          <PlayerDrawer
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            gameState={gameState}
            myPlayerId={myPlayerId}
            isHost={isHost}
            onKick={(playerId) => socket.emit('room:kick', { playerId })}
          />

          {gameState.phase === 'LOBBY' && (
            <LobbyScreen
              gameState={gameState}
              myPlayerId={myPlayerId}
              isHost={isHost}
              onUpdateSettings={(partial: Partial<RoomSettings>) =>
                socket.emit('room:settings', partial)
              }
              onStartGame={() => {
                trackEvent('game-started', {
                  players: gameState.players.length,
                  partyMode: gameState.settings.partyMode,
                  targetScore: gameState.settings.targetScore,
                });
                socket.emit('game:start');
              }}
            />
          )}

          {gameState.phase === 'CUSTOM_QUESTIONS' && (
            <CustomQuestionsScreen
              gameState={gameState}
              myPlayerId={myPlayerId}
              isHost={isHost}
              onSubmitCustomQuestions={(questions) =>
                socket.emit('game:submit_custom_questions', { questions })
              }
              onForceFinish={() => socket.emit('game:force_custom_questions')}
            />
          )}

          {gameState.phase === 'ANSWERING' && (
            <AnsweringScreen
              gameState={gameState}
              myPlayerId={myPlayerId}
              isHost={isHost}
              onSubmitAnswer={(answer) => socket.emit('game:submit_answer', { answer })}
              onForceClose={() => socket.emit('game:force_close_round')}
            />
          )}

          {gameState.phase === 'GROUPING' && (
            <GroupingScreen
              gameState={gameState}
              isHost={isHost}
              onMergeGroups={(groupIds) =>
                socket.emit('game:merge_groups', { groupIds })
              }
              onSplitEntry={(groupId, playerId) =>
                socket.emit('game:split_entry', { groupId, playerId })
              }
              onResetGroups={() => socket.emit('game:reset_groups')}
              onConfirmRound={() => {
                trackEvent('round-completed', {
                  round: gameState.roundNumber,
                  players: gameState.players.length,
                });
                socket.emit('game:confirm_round');
              }}
            />
          )}

          {gameState.phase === 'ROUND_RESULTS' && (
            <RoundResultsScreen
              gameState={gameState}
              myPlayerId={myPlayerId}
              isHost={isHost}
              onNextRound={() => socket.emit('game:next_round')}
            />
          )}

          {gameState.phase === 'GAME_OVER' && (
            <GameOverScreen
              gameState={gameState}
              isHost={isHost}
              onRestart={(backToLobby) => {
                trackEvent('game-restarted', { backToLobby });
                socket.emit('game:restart', { backToLobby });
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
