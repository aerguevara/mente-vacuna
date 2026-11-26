export type GamePhase =
  | 'LOBBY'
  | 'CUSTOM_QUESTIONS'
  | 'ANSWERING'
  | 'GROUPING'
  | 'ROUND_RESULTS'
  | 'GAME_OVER';

export type QuestionCategory =
  | 'comida'
  | 'cultura'
  | 'vida'
  | 'debates'
  | 'viajes'
  | 'sociedad'
  | 'personalizada';

export interface Question {
  id: string;
  text: string;
  category: QuestionCategory;
  authorName?: string;
}

export interface RoomSettings {
  targetScore: number; // 5..15, default 8
  partyMode: boolean; // Modo Fiesta (custom questions)
  customQuestionsPerPlayer: 1 | 2;
  categories: Exclude<QuestionCategory, 'personalizada'>[];
}

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: string;
  score: number;
  isHost: boolean;
  connected: boolean;
  hasAnswered: boolean;
  hasSubmittedCustomQuestions: boolean;
  customQuestionsCount: number;
}

export interface AnswerEntry {
  playerId: string;
  playerName: string;
  playerAvatar: string;
  rawAnswer: string;
}

export interface AnswerGroup {
  id: string;
  label: string;
  entries: AnswerEntry[];
}

export interface RoundOutcome {
  winningGroupId: string | null;
  winningGroupLabel: string | null;
  herdWinnerIds: string[];
  herdReason: 'winner' | 'tie' | 'all_unique' | 'no_answers';
  pinkCowRecipientId: string | null;
  pinkCowPreviousHolderId: string | null;
  pinkCowReason: 'assigned' | 'kept_multiple_unique' | 'kept_no_unique';
  pinkCowChanged: boolean;
  winnerIds: string[]; // Players who won the entire game this round
}

export interface ClientGameState {
  roomCode: string;
  phase: GamePhase;
  settings: RoomSettings;
  players: PublicPlayer[];
  pinkCowHolderId: string | null;
  roundNumber: number;
  currentQuestion: Question | null;
  myAnswer: string | null;
  groups: AnswerGroup[];
  previewOutcome: RoundOutcome | null;
  lastOutcome: RoundOutcome | null;
  winnerIds: string[];
  customQuestionsTotal: number;
  createdAt: number;
}

export interface JoinSessionPayload {
  roomCode: string;
  playerId: string;
  playerToken: string;
}

export interface ErrorPayload {
  message: string;
  code?: string;
}

export const ALL_CATEGORIES: { id: Exclude<QuestionCategory, 'personalizada'>; label: string; emoji: string }[] = [
  { id: 'comida', label: 'Comida y Bebida', emoji: '🍕' },
  { id: 'cultura', label: 'Cultura Pop', emoji: '🎬' },
  { id: 'vida', label: 'Vida Diaria', emoji: '⏰' },
  { id: 'debates', label: 'Debates Absurdos', emoji: '🤯' },
  { id: 'viajes', label: 'Viajes y Ocio', emoji: '✈️' },
  { id: 'sociedad', label: 'Sociedad y Curro', emoji: '💼' },
];

export const AVATAR_OPTIONS = [
  '🐮', '🐷', '🐸', '🦊', '🐱', '🐶', '🐼', '🐨',
  '🦁', '🐯', '🐵', '🐔', '🐧', '🦄', '🐙', '🦖',
  '🐝', '🦋', '👽', '🤖', '👻', '🤠', '🧙', '🥷',
];
