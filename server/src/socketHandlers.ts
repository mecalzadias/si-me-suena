import type { Server, Socket } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  Decade,
} from '../../shared/types.js';
import {
  createRoom,
  joinRoom,
  getRoomBySocket,
  removePlayer,
  getRoomSnapshot,
  getScores,
} from './gameState.js';
import {
  searchTracksByDecade,
  pickRandomTrack,
  playTrack,
  pausePlayback,
  getPlaybackState,
} from './spotify.js';
import { checkAnswer } from './fuzzyMatch.js';
import { startTurnTimer, clearTurnTimer } from './timer.js';

const ALL_DECADES_LIST: Decade[] = ['60s', '70s', '80s', '90s', '00s', '10s'];
const TURN_DURATION_MS = 30_000;
const SPIN_DURATION_MS = 3_500;
const REVEAL_DURATION_MS = 4_000;

type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;
type TypedIO = Server<ClientToServerEvents, ServerToClientEvents>;

export function registerSocketHandlers(io: TypedIO): void {
  io.on('connection', (socket: TypedSocket) => {
    console.log(`[connect] ${socket.id}`);

    // ── Room Management ──

    socket.on('room:create', ({ nickname }) => {
      const room = createRoom(socket.id, nickname);
      socket.join(room.code);
      socket.emit('room:created', {
        code: room.code,
        snapshot: getRoomSnapshot(room),
      });
      console.log(`[room:create] ${nickname} created room ${room.code}`);
    });

    socket.on('room:join', ({ code, nickname }) => {
      const result = joinRoom(code, socket.id, nickname);
      if ('error' in result) {
        socket.emit('room:error', { message: result.error });
        return;
      }

      const room = result;
      socket.join(room.code);
      const snapshot = getRoomSnapshot(room);
      socket.emit('room:joined', { snapshot });
      socket.to(room.code).emit('room:playerJoined', {
        player: room.players.get(socket.id)!,
        snapshot,
      });
      console.log(`[room:join] ${nickname} joined room ${room.code}`);
    });

    socket.on('room:leave', () => {
      handleDisconnect(io, socket);
    });

    // ── Spotify ──

    socket.on('spotify:authenticated', ({ accessToken }) => {
      const room = getRoomBySocket(socket.id);
      if (!room || room.hostSocketId !== socket.id) return;
      room.spotifyAccessToken = accessToken;
      io.to(room.code).emit('spotify:ready');
      console.log(`[spotify] Host authenticated for room ${room.code}`);
    });

    // ── Game Flow ──

    socket.on('game:start', async () => {
      const room = getRoomBySocket(socket.id);
      if (!room) return;
      if (room.hostSocketId !== socket.id) return;
      if (room.phase !== 'lobby') return;
      if (!room.spotifyAccessToken) {
        socket.emit('room:error', { message: 'Connect Spotify first' });
        return;
      }
      if (room.players.size < 2) {
        socket.emit('room:error', {
          message: 'Need at least 2 players to start',
        });
        return;
      }

      // Check Spotify device is active before starting
      try {
        const state = await getPlaybackState(room.spotifyAccessToken!);
        if (!state.active) {
          socket.emit('room:error', {
            message:
              'No active Spotify device found. Open Spotify on your device and play/pause a song first.',
          });
          return;
        }
      } catch {
        socket.emit('room:error', {
          message: 'Could not verify Spotify connection. Try reconnecting.',
        });
        return;
      }

      // Set up turn order (shuffle for fairness)
      room.turnOrder = [...room.players.keys()].sort(
        () => Math.random() - 0.5
      );
      room.turnIndex = 0;
      room.phase = 'spinning';

      io.to(room.code).emit('game:started', {
        snapshot: getRoomSnapshot(room),
      });

      // Auto-trigger first spin after a brief pause
      setTimeout(() => {
        doSpin(io, room);
      }, 1000);
    });

    socket.on('turn:spin', () => {
      const room = getRoomBySocket(socket.id);
      if (!room) return;
      if (room.phase !== 'spinning') return;

      const activePlayerId = room.turnOrder[room.turnIndex];
      if (socket.id !== activePlayerId) return;

      doSpin(io, room);
    });

    socket.on('turn:answer', ({ answer }) => {
      const room = getRoomBySocket(socket.id);
      if (!room) return;
      if (room.phase !== 'answering') return;
      if (!room.currentTurn) return;

      const activePlayerId = room.turnOrder[room.turnIndex];
      if (socket.id !== activePlayerId) return;

      handleAnswer(io, room, answer);
    });

    socket.on('game:playAgain', () => {
      const room = getRoomBySocket(socket.id);
      if (!room) return;
      if (room.hostSocketId !== socket.id) return;

      // Reset scores
      for (const player of room.players.values()) {
        player.score = 0;
      }
      room.phase = 'lobby';
      room.currentTurn = null;
      room.turnIndex = 0;
      room.turnOrder = [];
      clearTurnTimer(room);

      io.to(room.code).emit('game:reset', {
        snapshot: getRoomSnapshot(room),
      });
    });

    // ── Disconnect ──

    socket.on('disconnect', () => {
      handleDisconnect(io, socket);
    });
  });
}

// ══════════════════════════════════════════
//  Game Logic Helpers
// ══════════════════════════════════════════

function doSpin(io: TypedIO, room: any): void {
  const activePlayerId = room.turnOrder[room.turnIndex];

  // Pick a random decade
  const decade =
    ALL_DECADES_LIST[Math.floor(Math.random() * ALL_DECADES_LIST.length)];

  // Calculate wheel rotation: 4-5 full spins + final position
  const decadeIndex = ALL_DECADES_LIST.indexOf(decade);
  const segmentAngle = 360 / ALL_DECADES_LIST.length;
  const baseRotation = (4 + Math.random()) * 360; // 4-5 full spins
  const targetRotation = baseRotation + decadeIndex * segmentAngle;

  room.phase = 'spinning';
  room.currentTurn = {
    playerId: activePlayerId,
    decade,
    track: null,
    answer: null,
    correct: null,
    timerEnd: 0,
  };

  io.to(room.code).emit('turn:spinning', {
    activePlayerId,
    targetRotation,
    decade,
  });

  // After spin animation completes, search and play track
  setTimeout(async () => {
    io.to(room.code).emit('turn:decadeSelected', { decade });

    try {
      const tracks = await searchTracksByDecade(
        room.spotifyAccessToken!,
        decade
      );
      if (tracks.length === 0) {
        io.to(room.code).emit('room:error', {
          message: `No tracks found for ${decade}. Spinning again...`,
        });
        // Retry with a new spin
        setTimeout(() => doSpin(io, room), 2000);
        return;
      }

      const track = pickRandomTrack(tracks);
      room.currentTurn!.track = track;

      room.phase = 'playing';
      await playTrack(room.spotifyAccessToken!, track.uri);

      // Start the answering phase
      const timerEnd = Date.now() + TURN_DURATION_MS;
      room.currentTurn!.timerEnd = timerEnd;
      room.phase = 'answering';

      io.to(room.code).emit('turn:songPlaying', { timerEnd });

      // Server-authoritative timer
      startTurnTimer(
        room,
        TURN_DURATION_MS,
        (secondsLeft) => {
          io.to(room.code).emit('turn:timerTick', { secondsLeft });
        },
        () => {
          // Time expired with no answer
          handleAnswer(io, room, '');
        }
      );
    } catch (err: any) {
      console.error(`[spotify error]`, err.message);
      io.to(room.code).emit('room:error', {
        message: `Spotify error: ${err.message}. Make sure Spotify is open on the host device.`,
      });
      room.phase = 'spinning'; // Allow retry
    }
  }, SPIN_DURATION_MS);
}

function handleAnswer(io: TypedIO, room: any, answer: string): void {
  if (room.phase !== 'answering' || !room.currentTurn?.track) return;

  clearTurnTimer(room);
  room.phase = 'reveal';

  const track = room.currentTurn.track;
  const correct = answer ? checkAnswer(answer, track) : false;
  room.currentTurn.answer = answer;
  room.currentTurn.correct = correct;

  // Update score
  const activePlayerId = room.turnOrder[room.turnIndex];
  const player = room.players.get(activePlayerId);
  if (correct && player) {
    player.score += 1;
  }

  // Pause music
  pausePlayback(room.spotifyAccessToken!).catch(() => {});

  // Broadcast what was typed
  if (answer) {
    io.to(room.code).emit('turn:answered', { answer });
  }

  // Broadcast result
  const scores = getScores(room);
  io.to(room.code).emit('turn:result', {
    correct,
    trackName: track.name,
    trackArtist: track.artist,
    trackAlbum: track.album,
    scores,
  });

  // Check for winner
  if (player && player.score >= room.winScore) {
    setTimeout(() => {
      room.phase = 'win';
      io.to(room.code).emit('game:win', {
        winnerId: activePlayerId,
        winnerNickname: player.nickname,
        finalScores: scores,
      });
    }, REVEAL_DURATION_MS);
    return;
  }

  // Next turn
  setTimeout(() => {
    room.turnIndex = (room.turnIndex + 1) % room.turnOrder.length;
    room.phase = 'spinning';
    room.currentTurn = null;

    // Auto-spin for next player
    doSpin(io, room);
  }, REVEAL_DURATION_MS);
}

function handleDisconnect(io: TypedIO, socket: TypedSocket): void {
  const result = removePlayer(socket.id);
  if (!result) return;

  const { room } = result;

  // If we were mid-turn for the disconnected player, advance
  if (
    room.currentTurn?.playerId === socket.id &&
    room.phase !== 'lobby' &&
    room.phase !== 'win'
  ) {
    clearTurnTimer(room);
    pausePlayback(room.spotifyAccessToken!).catch(() => {});
    room.currentTurn = null;

    if (room.turnOrder.length >= 2) {
      room.turnIndex = room.turnIndex % room.turnOrder.length;
      room.phase = 'spinning';
      setTimeout(() => doSpin(io, room), 2000);
    } else {
      // Not enough players, back to lobby
      room.phase = 'lobby';
    }
  }

  const snapshot = getRoomSnapshot(room);
  io.to(room.code).emit('room:playerLeft', {
    playerId: socket.id,
    snapshot,
  });
  socket.leave(room.code);
  console.log(`[disconnect] ${socket.id} left room ${room.code}`);
}
