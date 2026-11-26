import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import type { RoomSettings } from '../../shared/types.js';
import { RoomManager, type ServerRoom } from './roomManager.js';
import { QUESTION_BANK } from './questions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3001);
const app = express();

app.use(cors());
app.use(express.json());

const roomManager = new RoomManager();

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    questionsAvailable: QUESTION_BANK.length,
    timestamp: Date.now(),
  });
});

app.get('/api/rooms/:code', (req, res) => {
  const room = roomManager.getRoomByCode(req.params.code);
  if (!room) {
    res.status(404).json({ exists: false });
    return;
  }
  res.json({
    exists: true,
    code: room.code,
    phase: room.phase,
    playerCount: room.players.length,
  });
});

// Serve built React SPA in production
const candidateDistPaths = [
  path.resolve(__dirname, '../../../client/dist'),
  path.resolve(__dirname, '../../../../client/dist'),
];
const clientDistPath = candidateDistPaths.find((p) => fs.existsSync(path.join(p, 'index.html')));

if (clientDistPath) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      next();
      return;
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  pingTimeout: 20000,
  pingInterval: 10000,
});

function broadcastRoomState(room: ServerRoom): void {
  for (const player of room.players) {
    if (player.connected && player.socketId) {
      io.to(player.socketId).emit('room:state', roomManager.buildClientState(room, player.id));
    }
  }
}

io.on('connection', (socket) => {
  const sendError = (err: unknown) => {
    const message = err instanceof Error ? err.message : 'Error inesperado';
    socket.emit('room:error', { message });
  };

  const notifyRoomClosed = (socketIds: string[]) => {
    for (const sid of socketIds) {
      io.to(sid).emit('room:closed', {
        message: 'El anfitrión ha cerrado la sala. Ya puedes unirte a otra.',
      });
    }
  };

  socket.on(
    'room:create',
    (payload: {
      name: string;
      avatar: string;
      previousSession?: { roomCode?: string; playerToken?: string };
    }) => {
      try {
        const { room, player, previousUpdatedRoom, closedSocketIds } = roomManager.createRoom(
          socket.id,
          payload?.name ?? '',
          payload?.avatar ?? '🐮',
          payload?.previousSession
        );
        notifyRoomClosed(closedSocketIds);
        if (previousUpdatedRoom) broadcastRoomState(previousUpdatedRoom);

        socket.emit('room:session', {
          roomCode: room.code,
          playerId: player.id,
          playerToken: player.token,
        });
        broadcastRoomState(room);
      } catch (err) {
        sendError(err);
      }
    }
  );

  socket.on(
    'room:join',
    (payload: {
      roomCode: string;
      name: string;
      avatar: string;
      previousSession?: { roomCode?: string; playerToken?: string };
    }) => {
      try {
        const { room, player, previousUpdatedRoom, closedSocketIds } = roomManager.joinRoom(
          socket.id,
          payload?.roomCode ?? '',
          payload?.name ?? '',
          payload?.avatar ?? '🐮',
          payload?.previousSession
        );
        notifyRoomClosed(closedSocketIds);
        if (previousUpdatedRoom) broadcastRoomState(previousUpdatedRoom);

        socket.emit('room:session', {
          roomCode: room.code,
          playerId: player.id,
          playerToken: player.token,
        });
        broadcastRoomState(room);
      } catch (err) {
        sendError(err);
      }
    }
  );

  socket.on('room:rejoin', (payload: { roomCode: string; playerToken: string }) => {
    try {
      const result = roomManager.rejoinRoom(socket.id, payload?.roomCode ?? '', payload?.playerToken ?? '');
      if (!result) {
        socket.emit('room:session_expired');
        return;
      }
      socket.emit('room:session', {
        roomCode: result.room.code,
        playerId: result.player.id,
        playerToken: result.player.token,
      });
      broadcastRoomState(result.room);
    } catch (err) {
      sendError(err);
    }
  });

  socket.on('room:leave', () => {
    const { updatedRoom, closedSocketIds } = roomManager.leaveRoom(socket.id);
    notifyRoomClosed(closedSocketIds);
    if (updatedRoom) broadcastRoomState(updatedRoom);
  });

  socket.on('room:kick', (payload: { playerId: string }) => {
    try {
      const { room, kickedSocketId } = roomManager.kickPlayer(socket.id, payload?.playerId ?? '');
      if (kickedSocketId) {
        io.to(kickedSocketId).emit('room:kicked', {
          message: 'El anfitrión te ha expulsado de la sala.',
        });
      }
      broadcastRoomState(room);
    } catch (err) {
      sendError(err);
    }
  });

  socket.on('room:settings', (payload: Partial<RoomSettings>) => {
    try {
      const room = roomManager.updateSettings(socket.id, payload ?? {});
      broadcastRoomState(room);
    } catch (err) {
      sendError(err);
    }
  });

  socket.on('game:start', () => {
    try {
      const room = roomManager.startGame(socket.id);
      broadcastRoomState(room);
    } catch (err) {
      sendError(err);
    }
  });

  socket.on('game:submit_custom_questions', (payload: { questions: string[] }) => {
    try {
      const room = roomManager.submitCustomQuestions(socket.id, payload?.questions ?? []);
      broadcastRoomState(room);
    } catch (err) {
      sendError(err);
    }
  });

  socket.on('game:force_custom_questions', () => {
    try {
      const room = roomManager.forceFinishCustomQuestions(socket.id);
      broadcastRoomState(room);
    } catch (err) {
      sendError(err);
    }
  });

  socket.on('game:submit_answer', (payload: { answer: string }) => {
    try {
      const room = roomManager.submitAnswer(socket.id, payload?.answer ?? '');
      broadcastRoomState(room);
    } catch (err) {
      sendError(err);
    }
  });

  socket.on('game:force_close_round', () => {
    try {
      const room = roomManager.forceCloseRound(socket.id);
      broadcastRoomState(room);
    } catch (err) {
      sendError(err);
    }
  });

  socket.on(
    'game:merge_groups',
    (payload: { groupIds?: string[]; sourceGroupId?: string; targetGroupId?: string }) => {
      try {
        const ids =
          Array.isArray(payload?.groupIds) && payload.groupIds.length >= 2
            ? payload.groupIds
            : [payload?.targetGroupId ?? '', payload?.sourceGroupId ?? ''].filter(Boolean);
        const room = roomManager.mergeMultipleAnswerGroups(socket.id, ids);
        broadcastRoomState(room);
      } catch (err) {
        sendError(err);
      }
    }
  );

  socket.on('game:split_entry', (payload: { groupId: string; playerId: string }) => {
    try {
      const room = roomManager.splitAnswerEntry(
        socket.id,
        payload?.groupId ?? '',
        payload?.playerId ?? ''
      );
      broadcastRoomState(room);
    } catch (err) {
      sendError(err);
    }
  });

  socket.on('game:reset_groups', () => {
    try {
      const room = roomManager.resetAutoGrouping(socket.id);
      broadcastRoomState(room);
    } catch (err) {
      sendError(err);
    }
  });

  socket.on('game:confirm_round', () => {
    try {
      const room = roomManager.confirmRoundPoints(socket.id);
      broadcastRoomState(room);
    } catch (err) {
      sendError(err);
    }
  });

  socket.on('game:next_round', () => {
    try {
      const room = roomManager.nextRoundOrFinish(socket.id);
      broadcastRoomState(room);
    } catch (err) {
      sendError(err);
    }
  });

  socket.on('game:restart', (payload: { backToLobby?: boolean }) => {
    try {
      const room = roomManager.restartGame(socket.id, Boolean(payload?.backToLobby));
      broadcastRoomState(room);
    } catch (err) {
      sendError(err);
    }
  });

  socket.on('disconnect', () => {
    const room = roomManager.handleDisconnect(socket.id);
    if (room) broadcastRoomState(room);
  });
});

server.listen(PORT, () => {
  console.log(`🐮 Mente Vacuna server running on http://localhost:${PORT}`);
});
