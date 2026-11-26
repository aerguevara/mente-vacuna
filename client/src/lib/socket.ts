import { io, type Socket } from 'socket.io-client';
import type { JoinSessionPayload } from '../../../shared/types';

const SESSION_KEY = 'mente_vacuna_session';
const PROFILE_KEY = 'mente_vacuna_profile';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io({
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 3000,
    });
  }
  return socketInstance;
}

export function saveSession(session: JoinSessionPayload): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSession(): JoinSessionPayload | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<JoinSessionPayload>;
    if (parsed.roomCode && parsed.playerId && parsed.playerToken) {
      return parsed as JoinSessionPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function saveProfile(name: string, avatar: string): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ name, avatar }));
  } catch {
    // Ignore
  }
}

export function loadProfile(): { name: string; avatar: string } {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { name: '', avatar: '🐮' };
    const parsed = JSON.parse(raw) as { name?: string; avatar?: string };
    return {
      name: parsed.name ?? '',
      avatar: parsed.avatar ?? '🐮',
    };
  } catch {
    return { name: '', avatar: '🐮' };
  }
}
