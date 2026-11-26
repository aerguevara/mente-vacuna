import crypto from 'node:crypto';
import type {
  AnswerEntry,
  AnswerGroup,
  ClientGameState,
  GamePhase,
  PublicPlayer,
  Question,
  RoomSettings,
  RoundOutcome,
} from '../../shared/types.js';
import { ALL_CATEGORIES } from '../../shared/types.js';
import { QUESTION_BANK, shuffleArray } from './questions.js';
import {
  autoGroupAnswers,
  evaluateRound,
  mergeGroups,
  mergeMultipleGroups,
  splitEntryFromGroup,
} from './gameEngine.js';

export interface ServerPlayer {
  id: string;
  token: string;
  socketId: string | null;
  name: string;
  avatar: string;
  score: number;
  isHost: boolean;
  connected: boolean;
  answer: string | null;
  customQuestions: string[];
  hasSubmittedCustomQuestions: boolean;
}

export interface ServerRoom {
  code: string;
  phase: GamePhase;
  settings: RoomSettings;
  players: ServerPlayer[];
  pinkCowHolderId: string | null;
  roundNumber: number;
  questionDeck: Question[];
  usedQuestionIds: Set<string>;
  currentQuestion: Question | null;
  groups: AnswerGroup[];
  lastOutcome: RoundOutcome | null;
  winnerIds: string[];
  createdAt: number;
  lastActivityAt: number;
}

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // Excludes confusing I, O
const MAX_PLAYERS = 15;
const MIN_PLAYERS = 3;
const ROOM_IDLE_TTL_MS = 1000 * 60 * 60 * 3; // 3 hours

export class RoomManager {
  private rooms = new Map<string, ServerRoom>();
  private socketToSession = new Map<string, { roomCode: string; playerId: string }>();

  constructor() {
    setInterval(() => this.cleanupStaleRooms(), 1000 * 60 * 15).unref();
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('No se pudo generar un código de sala único');
  }

  private generateId(prefix: string): string {
    return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
  }

  private defaultSettings(): RoomSettings {
    return {
      targetScore: 8,
      partyMode: false,
      customQuestionsPerPlayer: 1,
      categories: ALL_CATEGORIES.map((c) => c.id),
    };
  }

  private closeRoomInternal(room: ServerRoom, excludeSocketId?: string): string[] {
    const affectedSocketIds: string[] = [];
    for (const p of room.players) {
      if (p.socketId) {
        this.socketToSession.delete(p.socketId);
        if (p.connected && p.socketId !== excludeSocketId) {
          affectedSocketIds.push(p.socketId);
        }
      }
    }
    this.rooms.delete(room.code);
    return affectedSocketIds;
  }

  private detachPreviousSession(
    socketId: string,
    previousRoomCode?: string,
    previousPlayerToken?: string
  ): { updatedRoom: ServerRoom | null; closedSocketIds: string[] } {
    // 1. Check active socket session first
    const activeSession = this.socketToSession.get(socketId);
    if (activeSession) {
      this.socketToSession.delete(socketId);
      const prevRoom = this.rooms.get(activeSession.roomCode);
      if (prevRoom) {
        const prevPlayer = prevRoom.players.find((p) => p.id === activeSession.playerId);
        if (prevPlayer?.isHost) {
          return {
            updatedRoom: null,
            closedSocketIds: this.closeRoomInternal(prevRoom, socketId),
          };
        }
        return {
          updatedRoom: this.removePlayerInternal(prevRoom, activeSession.playerId),
          closedSocketIds: [],
        };
      }
    }

    // 2. Fallback: check previous stored session token (e.g. host reloaded/opened new tab)
    if (previousRoomCode && previousPlayerToken) {
      const prevRoom = this.rooms.get(previousRoomCode.trim().toUpperCase());
      if (prevRoom) {
        const prevPlayer = prevRoom.players.find((p) => p.token === previousPlayerToken);
        if (prevPlayer) {
          if (prevPlayer.isHost) {
            return {
              updatedRoom: null,
              closedSocketIds: this.closeRoomInternal(prevRoom, socketId),
            };
          }
          if (prevPlayer.socketId) {
            this.socketToSession.delete(prevPlayer.socketId);
          }
          return {
            updatedRoom: this.removePlayerInternal(prevRoom, prevPlayer.id),
            closedSocketIds: [],
          };
        }
      }
    }

    return { updatedRoom: null, closedSocketIds: [] };
  }

  createRoom(
    socketId: string,
    name: string,
    avatar: string,
    previousSession?: { roomCode?: string; playerToken?: string }
  ): {
    room: ServerRoom;
    player: ServerPlayer;
    previousUpdatedRoom: ServerRoom | null;
    closedSocketIds: string[];
  } {
    const cleanName = name.trim().slice(0, 20);
    if (!cleanName) throw new Error('Escribe tu nombre para crear la sala.');

    const { updatedRoom: previousUpdatedRoom, closedSocketIds } = this.detachPreviousSession(
      socketId,
      previousSession?.roomCode,
      previousSession?.playerToken
    );

    const code = this.generateRoomCode();
    const player: ServerPlayer = {
      id: this.generateId('pl'),
      token: this.generateId('tok'),
      socketId,
      name: cleanName,
      avatar: avatar || '🐮',
      score: 0,
      isHost: true,
      connected: true,
      answer: null,
      customQuestions: [],
      hasSubmittedCustomQuestions: false,
    };

    const now = Date.now();
    const room: ServerRoom = {
      code,
      phase: 'LOBBY',
      settings: this.defaultSettings(),
      players: [player],
      pinkCowHolderId: null,
      roundNumber: 0,
      questionDeck: [],
      usedQuestionIds: new Set(),
      currentQuestion: null,
      groups: [],
      lastOutcome: null,
      winnerIds: [],
      createdAt: now,
      lastActivityAt: now,
    };

    this.rooms.set(code, room);
    this.socketToSession.set(socketId, { roomCode: code, playerId: player.id });
    return { room, player, previousUpdatedRoom, closedSocketIds };
  }

  joinRoom(
    socketId: string,
    rawCode: string,
    name: string,
    avatar: string,
    previousSession?: { roomCode?: string; playerToken?: string }
  ): {
    room: ServerRoom;
    player: ServerPlayer;
    previousUpdatedRoom: ServerRoom | null;
    closedSocketIds: string[];
  } {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) throw new Error(`No existe ninguna sala con el código "${code}".`);

    if (room.players.length >= MAX_PLAYERS) {
      throw new Error(`La sala está llena (máximo ${MAX_PLAYERS} jugadores).`);
    }

    const cleanName = name.trim().slice(0, 20);
    if (!cleanName) throw new Error('Escribe tu nombre para entrar.');

    const duplicate = room.players.some(
      (p) => p.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`Ya hay alguien llamado "${cleanName}" en la sala. Elige otro nombre.`);
    }

    const { updatedRoom: previousUpdatedRoom, closedSocketIds } = this.detachPreviousSession(
      socketId,
      previousSession?.roomCode,
      previousSession?.playerToken
    );

    const player: ServerPlayer = {
      id: this.generateId('pl'),
      token: this.generateId('tok'),
      socketId,
      name: cleanName,
      avatar: avatar || '🐮',
      score: 0,
      isHost: false,
      connected: true,
      answer: null,
      customQuestions: [],
      hasSubmittedCustomQuestions: false,
    };

    room.players.push(player);
    room.lastActivityAt = Date.now();
    this.socketToSession.set(socketId, { roomCode: code, playerId: player.id });
    return { room, player, previousUpdatedRoom, closedSocketIds };
  }

  rejoinRoom(
    socketId: string,
    rawCode: string,
    playerToken: string
  ): { room: ServerRoom; player: ServerPlayer } | null {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return null;

    const player = room.players.find((p) => p.token === playerToken);
    if (!player) return null;

    if (player.socketId && player.socketId !== socketId) {
      this.socketToSession.delete(player.socketId);
    }

    player.socketId = socketId;
    player.connected = true;
    room.lastActivityAt = Date.now();
    this.socketToSession.set(socketId, { roomCode: code, playerId: player.id });
    return { room, player };
  }

  handleDisconnect(socketId: string): ServerRoom | null {
    const session = this.socketToSession.get(socketId);
    if (!session) return null;

    this.socketToSession.delete(socketId);
    const room = this.rooms.get(session.roomCode);
    if (!room) return null;

    const player = room.players.find((p) => p.id === session.playerId);
    if (!player) return null;

    // Only mark disconnected if this socket is still the active socket for the player
    if (player.socketId === socketId) {
      player.connected = false;
      player.socketId = null;
      room.lastActivityAt = Date.now();
    }

    return room;
  }

  leaveRoom(socketId: string): { updatedRoom: ServerRoom | null; closedSocketIds: string[] } {
    const session = this.socketToSession.get(socketId);
    if (!session) return { updatedRoom: null, closedSocketIds: [] };
    this.socketToSession.delete(socketId);

    const room = this.rooms.get(session.roomCode);
    if (!room) return { updatedRoom: null, closedSocketIds: [] };

    const player = room.players.find((p) => p.id === session.playerId);
    if (player?.isHost) {
      return {
        updatedRoom: null,
        closedSocketIds: this.closeRoomInternal(room, socketId),
      };
    }

    return {
      updatedRoom: this.removePlayerInternal(room, session.playerId),
      closedSocketIds: [],
    };
  }

  kickPlayer(hostSocketId: string, targetPlayerId: string): { room: ServerRoom; kickedSocketId: string | null } {
    const { room, player: host } = this.requirePlayer(hostSocketId);
    if (!host.isHost) throw new Error('Solo el anfitrión puede expulsar jugadores.');
    if (host.id === targetPlayerId) throw new Error('No puedes expulsarte a ti mismo.');

    const target = room.players.find((p) => p.id === targetPlayerId);
    if (!target) throw new Error('Jugador no encontrado.');

    const kickedSocketId = target.socketId;
    if (kickedSocketId) {
      this.socketToSession.delete(kickedSocketId);
    }

    this.removePlayerInternal(room, targetPlayerId);
    return { room, kickedSocketId };
  }

  private removePlayerInternal(room: ServerRoom, playerId: string): ServerRoom | null {
    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return room;

    const [removed] = room.players.splice(idx, 1);

    if (room.pinkCowHolderId === playerId) {
      room.pinkCowHolderId = null;
    }

    if (room.players.length === 0) {
      this.rooms.delete(room.code);
      return null;
    }

    if (removed.isHost) {
      const nextHost = room.players.find((p) => p.connected) ?? room.players[0];
      nextHost.isHost = true;
    }

    // If in GROUPING, remove any entry belonging to the removed player
    if (room.phase === 'GROUPING') {
      room.groups = room.groups
        .map((g) => ({
          ...g,
          entries: g.entries.filter((e) => e.playerId !== playerId),
        }))
        .filter((g) => g.entries.length > 0);
    }

    // Re-check auto-advance if everyone remaining has answered
    if (room.phase === 'ANSWERING') {
      this.checkAllAnswered(room);
    } else if (room.phase === 'CUSTOM_QUESTIONS') {
      this.checkAllCustomQuestionsSubmitted(room);
    }

    room.lastActivityAt = Date.now();
    return room;
  }

  updateSettings(hostSocketId: string, partial: Partial<RoomSettings>): ServerRoom {
    const { room, player } = this.requirePlayer(hostSocketId);
    if (!player.isHost) throw new Error('Solo el anfitrión puede cambiar la configuración.');
    if (room.phase !== 'LOBBY') throw new Error('Solo puedes cambiar ajustes en el lobby.');

    if (typeof partial.targetScore === 'number') {
      room.settings.targetScore = Math.min(15, Math.max(5, Math.round(partial.targetScore)));
    }
    if (typeof partial.partyMode === 'boolean') {
      room.settings.partyMode = partial.partyMode;
    }
    if (partial.customQuestionsPerPlayer === 1 || partial.customQuestionsPerPlayer === 2) {
      room.settings.customQuestionsPerPlayer = partial.customQuestionsPerPlayer;
    }
    if (Array.isArray(partial.categories) && partial.categories.length > 0) {
      const validSet = new Set(ALL_CATEGORIES.map((c) => c.id));
      const filtered = partial.categories.filter((c) => validSet.has(c));
      if (filtered.length > 0) {
        room.settings.categories = filtered;
      }
    }

    room.lastActivityAt = Date.now();
    return room;
  }

  startGame(hostSocketId: string): ServerRoom {
    const { room, player } = this.requirePlayer(hostSocketId);
    if (!player.isHost) throw new Error('Solo el anfitrión puede iniciar la partida.');
    if (room.players.length < MIN_PLAYERS) {
      throw new Error(`Necesitas al menos ${MIN_PLAYERS} jugadores para empezar.`);
    }

    // Reset game progress
    for (const p of room.players) {
      p.score = 0;
      p.answer = null;
      p.customQuestions = [];
      p.hasSubmittedCustomQuestions = false;
    }
    room.pinkCowHolderId = null;
    room.roundNumber = 0;
    room.groups = [];
    room.lastOutcome = null;
    room.winnerIds = [];
    room.usedQuestionIds = new Set();

    if (room.settings.partyMode) {
      room.phase = 'CUSTOM_QUESTIONS';
      room.currentQuestion = null;
    } else {
      this.buildDeck(room, []);
      this.startNextRoundInternal(room);
    }

    room.lastActivityAt = Date.now();
    return room;
  }

  submitCustomQuestions(socketId: string, questions: string[]): ServerRoom {
    const { room, player } = this.requirePlayer(socketId);
    if (room.phase !== 'CUSTOM_QUESTIONS') {
      throw new Error('No estamos en la fase de preguntas personalizadas.');
    }

    const cleaned = questions
      .map((q) => q.trim().slice(0, 140))
      .filter((q) => q.length >= 4)
      .slice(0, room.settings.customQuestionsPerPlayer);

    player.customQuestions = cleaned;
    player.hasSubmittedCustomQuestions = true;
    room.lastActivityAt = Date.now();

    this.checkAllCustomQuestionsSubmitted(room);
    return room;
  }

  forceFinishCustomQuestions(hostSocketId: string): ServerRoom {
    const { room, player } = this.requirePlayer(hostSocketId);
    if (!player.isHost) throw new Error('Solo el anfitrión puede avanzar.');
    if (room.phase !== 'CUSTOM_QUESTIONS') return room;

    this.finalizeCustomQuestionsAndStart(room);
    room.lastActivityAt = Date.now();
    return room;
  }

  private checkAllCustomQuestionsSubmitted(room: ServerRoom): void {
    const activePlayers = room.players.filter((p) => p.connected);
    if (activePlayers.length === 0) return;
    const allDone = activePlayers.every((p) => p.hasSubmittedCustomQuestions);
    if (allDone) {
      this.finalizeCustomQuestionsAndStart(room);
    }
  }

  private finalizeCustomQuestionsAndStart(room: ServerRoom): void {
    const customQuestions: Question[] = [];
    let idx = 1;
    for (const p of room.players) {
      for (const text of p.customQuestions) {
        customQuestions.push({
          id: `custom_${Date.now()}_${idx++}`,
          text,
          category: 'personalizada',
          authorName: p.name,
        });
      }
    }
    this.buildDeck(room, customQuestions);
    this.startNextRoundInternal(room);
  }

  private buildDeck(room: ServerRoom, customQuestions: Question[]): void {
    const allowedCategories = new Set(room.settings.categories);
    const baseQuestions = QUESTION_BANK.filter((q) => allowedCategories.has(q.category as never));
    const shuffledBase = shuffleArray(baseQuestions);

    if (customQuestions.length === 0) {
      room.questionDeck = shuffledBase;
      return;
    }

    // Weave custom questions throughout the first 25 rounds so players see them during the game!
    const shuffledCustom = shuffleArray(customQuestions);
    const deck: Question[] = [];
    const totalEarlyWindow = Math.max(shuffledCustom.length * 2, 16);
    const earlyBase = shuffledBase.slice(0, totalEarlyWindow);
    const restBase = shuffledBase.slice(totalEarlyWindow);

    deck.push(...shuffleArray([...earlyBase, ...shuffledCustom]), ...restBase);
    room.questionDeck = deck;
  }

  private drawNextQuestion(room: ServerRoom): Question {
    while (room.questionDeck.length > 0) {
      const q = room.questionDeck.shift()!;
      if (!room.usedQuestionIds.has(q.id)) {
        room.usedQuestionIds.add(q.id);
        return q;
      }
    }

    // Fallback if all questions were exhausted in a marathon game
    room.usedQuestionIds.clear();
    this.buildDeck(room, []);
    const q = room.questionDeck.shift()!;
    room.usedQuestionIds.add(q.id);
    return q;
  }

  private startNextRoundInternal(room: ServerRoom): void {
    room.roundNumber += 1;
    room.currentQuestion = this.drawNextQuestion(room);
    room.groups = [];
    room.lastOutcome = null;
    room.phase = 'ANSWERING';
    for (const p of room.players) {
      p.answer = null;
    }
  }

  submitAnswer(socketId: string, rawAnswer: string): ServerRoom {
    const { room, player } = this.requirePlayer(socketId);
    if (room.phase !== 'ANSWERING') {
      throw new Error('Ya no se pueden enviar respuestas en esta fase.');
    }

    const clean = rawAnswer.trim().slice(0, 80);
    if (!clean) throw new Error('Escribe una respuesta antes de enviar.');

    player.answer = clean;
    room.lastActivityAt = Date.now();

    this.checkAllAnswered(room);
    return room;
  }

  forceCloseRound(hostSocketId: string): ServerRoom {
    const { room, player } = this.requirePlayer(hostSocketId);
    if (!player.isHost) throw new Error('Solo el anfitrión puede cerrar la ronda.');
    if (room.phase !== 'ANSWERING') return room;

    this.enterGroupingPhase(room);
    room.lastActivityAt = Date.now();
    return room;
  }

  private checkAllAnswered(room: ServerRoom): void {
    const activePlayers = room.players.filter((p) => p.connected);
    if (activePlayers.length === 0) return;
    const allAnswered = activePlayers.every((p) => p.answer !== null && p.answer.trim().length > 0);
    if (allAnswered) {
      this.enterGroupingPhase(room);
    }
  }

  private enterGroupingPhase(room: ServerRoom): void {
    const entries: AnswerEntry[] = room.players
      .filter((p) => p.answer !== null && p.answer.trim().length > 0)
      .map((p) => ({
        playerId: p.id,
        playerName: p.name,
        playerAvatar: p.avatar,
        rawAnswer: p.answer!.trim(),
      }));

    room.groups = autoGroupAnswers(entries);
    room.phase = 'GROUPING';
  }

  mergeAnswerGroups(hostSocketId: string, sourceGroupId: string, targetGroupId: string): ServerRoom {
    return this.mergeMultipleAnswerGroups(hostSocketId, [targetGroupId, sourceGroupId]);
  }

  mergeMultipleAnswerGroups(hostSocketId: string, groupIds: string[]): ServerRoom {
    const { room, player } = this.requirePlayer(hostSocketId);
    if (!player.isHost) throw new Error('Solo el anfitrión puede unir grupos.');
    if (room.phase !== 'GROUPING') throw new Error('No estás en la fase de agrupación.');

    room.groups = mergeMultipleGroups(room.groups, groupIds);
    room.lastActivityAt = Date.now();
    return room;
  }

  splitAnswerEntry(hostSocketId: string, groupId: string, targetPlayerId: string): ServerRoom {
    const { room, player } = this.requirePlayer(hostSocketId);
    if (!player.isHost) throw new Error('Solo el anfitrión puede separar respuestas.');
    if (room.phase !== 'GROUPING') throw new Error('No estás en la fase de agrupación.');

    room.groups = splitEntryFromGroup(room.groups, groupId, targetPlayerId);
    room.lastActivityAt = Date.now();
    return room;
  }

  resetAutoGrouping(hostSocketId: string): ServerRoom {
    const { room, player } = this.requirePlayer(hostSocketId);
    if (!player.isHost) throw new Error('Solo el anfitrión puede restablecer los grupos.');
    if (room.phase !== 'GROUPING') throw new Error('No estás en la fase de agrupación.');

    this.enterGroupingPhase(room);
    room.lastActivityAt = Date.now();
    return room;
  }

  confirmRoundPoints(hostSocketId: string): ServerRoom {
    const { room, player } = this.requirePlayer(hostSocketId);
    if (!player.isHost) throw new Error('Solo el anfitrión puede confirmar los puntos.');
    if (room.phase !== 'GROUPING') throw new Error('No estás en la fase de agrupación.');

    const outcome = evaluateRound(
      room.groups,
      room.players.map((p) => ({ id: p.id, score: p.score })),
      room.pinkCowHolderId,
      room.settings.targetScore
    );

    const herdWinners = new Set(outcome.herdWinnerIds);
    for (const p of room.players) {
      if (herdWinners.has(p.id)) {
        p.score += 1;
      }
    }
    room.pinkCowHolderId = outcome.pinkCowRecipientId;
    room.lastOutcome = outcome;
    room.winnerIds = outcome.winnerIds;
    room.phase = 'ROUND_RESULTS';
    room.lastActivityAt = Date.now();
    return room;
  }

  nextRoundOrFinish(hostSocketId: string): ServerRoom {
    const { room, player } = this.requirePlayer(hostSocketId);
    if (!player.isHost) throw new Error('Solo el anfitrión puede continuar.');
    if (room.phase !== 'ROUND_RESULTS') return room;

    if (room.winnerIds.length > 0) {
      room.phase = 'GAME_OVER';
    } else {
      this.startNextRoundInternal(room);
    }

    room.lastActivityAt = Date.now();
    return room;
  }

  restartGame(hostSocketId: string, backToLobby: boolean): ServerRoom {
    const { room, player } = this.requirePlayer(hostSocketId);
    if (!player.isHost) throw new Error('Solo el anfitrión puede reiniciar la partida.');

    for (const p of room.players) {
      p.score = 0;
      p.answer = null;
      p.customQuestions = [];
      p.hasSubmittedCustomQuestions = false;
    }
    room.pinkCowHolderId = null;
    room.roundNumber = 0;
    room.groups = [];
    room.lastOutcome = null;
    room.winnerIds = [];
    room.currentQuestion = null;

    if (backToLobby) {
      room.phase = 'LOBBY';
    } else {
      if (room.players.length < MIN_PLAYERS) {
        room.phase = 'LOBBY';
      } else if (room.settings.partyMode) {
        room.phase = 'CUSTOM_QUESTIONS';
      } else {
        room.usedQuestionIds = new Set();
        this.buildDeck(room, []);
        this.startNextRoundInternal(room);
      }
    }

    room.lastActivityAt = Date.now();
    return room;
  }

  getRoomByCode(code: string): ServerRoom | undefined {
    return this.rooms.get(code.trim().toUpperCase());
  }

  buildClientState(room: ServerRoom, forPlayerId: string): ClientGameState {
    const me = room.players.find((p) => p.id === forPlayerId);

    const publicPlayers: PublicPlayer[] = room.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      score: p.score,
      isHost: p.isHost,
      connected: p.connected,
      hasAnswered: p.answer !== null && p.answer.trim().length > 0,
      hasSubmittedCustomQuestions: p.hasSubmittedCustomQuestions,
      customQuestionsCount: p.customQuestions.length,
    }));

    const previewOutcome =
      room.phase === 'GROUPING'
        ? evaluateRound(
            room.groups,
            room.players.map((p) => ({ id: p.id, score: p.score })),
            room.pinkCowHolderId,
            room.settings.targetScore
          )
        : null;

    const customQuestionsTotal = room.players.reduce(
      (sum, p) => sum + p.customQuestions.length,
      0
    );

    return {
      roomCode: room.code,
      phase: room.phase,
      settings: room.settings,
      players: publicPlayers,
      pinkCowHolderId: room.pinkCowHolderId,
      roundNumber: room.roundNumber,
      currentQuestion: room.currentQuestion,
      myAnswer: me?.answer ?? null,
      groups: room.phase === 'GROUPING' || room.phase === 'ROUND_RESULTS' ? room.groups : [],
      previewOutcome,
      lastOutcome: room.lastOutcome,
      winnerIds: room.winnerIds,
      customQuestionsTotal,
      createdAt: room.createdAt,
    };
  }

  private requirePlayer(socketId: string): { room: ServerRoom; player: ServerPlayer } {
    const session = this.socketToSession.get(socketId);
    if (!session) throw new Error('Sesión no encontrada. Vuelve a unirte a la sala.');
    const room = this.rooms.get(session.roomCode);
    if (!room) throw new Error('La sala ya no existe.');
    const player = room.players.find((p) => p.id === session.playerId);
    if (!player) throw new Error('No perteneces a esta sala.');
    return { room, player };
  }

  private cleanupStaleRooms(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = room.players.some((p) => p.connected);
      if (!anyConnected && now - room.lastActivityAt > ROOM_IDLE_TTL_MS) {
        this.rooms.delete(code);
      }
    }
  }
}
