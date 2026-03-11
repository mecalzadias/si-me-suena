import type { Room, Player } from '../../shared/types.js';

const rooms = new Map<string, Room>();
const playerToRoom = new Map<string, string>(); // socketId -> roomCode

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no ambiguous chars
  let code: string;
  do {
    code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (rooms.has(code));
  return code;
}

export function createRoom(hostSocketId: string, nickname: string): Room {
  const code = generateRoomCode();
  const host: Player = {
    id: hostSocketId,
    nickname,
    score: 0,
    isHost: true,
  };

  const room: Room = {
    code,
    phase: 'lobby',
    players: new Map([[hostSocketId, host]]),
    hostSocketId,
    spotifyAccessToken: null,
    currentTurn: null,
    turnOrder: [],
    turnIndex: 0,
    winScore: 10,
    timerHandle: null,
  };

  rooms.set(code, room);
  playerToRoom.set(hostSocketId, code);
  return room;
}

export function joinRoom(
  code: string,
  socketId: string,
  nickname: string
): Room | { error: string } {
  const room = rooms.get(code.toUpperCase());
  if (!room) return { error: 'Room not found' };
  if (room.phase !== 'lobby') return { error: 'Game already in progress' };
  if (room.players.size >= 8) return { error: 'Room is full (max 8 players)' };

  const existingNicknames = [...room.players.values()].map((p) =>
    p.nickname.toLowerCase()
  );
  if (existingNicknames.includes(nickname.toLowerCase())) {
    return { error: 'Nickname already taken in this room' };
  }

  const player: Player = {
    id: socketId,
    nickname,
    score: 0,
    isHost: false,
  };

  room.players.set(socketId, player);
  playerToRoom.set(socketId, code);
  return room;
}

export function getRoom(code: string): Room | undefined {
  return rooms.get(code.toUpperCase());
}

export function getRoomBySocket(socketId: string): Room | undefined {
  const code = playerToRoom.get(socketId);
  return code ? rooms.get(code) : undefined;
}

export function removePlayer(socketId: string): {
  room: Room;
  wasHost: boolean;
} | null {
  const code = playerToRoom.get(socketId);
  if (!code) return null;

  const room = rooms.get(code);
  if (!room) return null;

  const wasHost = room.hostSocketId === socketId;
  room.players.delete(socketId);
  playerToRoom.delete(socketId);

  // Remove from turn order
  room.turnOrder = room.turnOrder.filter((id) => id !== socketId);
  if (room.turnIndex >= room.turnOrder.length) {
    room.turnIndex = 0;
  }

  // If room is empty, clean up
  if (room.players.size === 0) {
    if (room.timerHandle) clearInterval(room.timerHandle);
    rooms.delete(code);
    return null;
  }

  // Promote new host if needed
  if (wasHost) {
    const newHost = room.players.values().next().value!;
    newHost.isHost = true;
    room.hostSocketId = newHost.id;
  }

  return { room, wasHost };
}

export function destroyRoom(code: string): void {
  const room = rooms.get(code);
  if (!room) return;
  if (room.timerHandle) clearInterval(room.timerHandle);
  for (const playerId of room.players.keys()) {
    playerToRoom.delete(playerId);
  }
  rooms.delete(code);
}

export function getRoomSnapshot(room: Room) {
  return {
    code: room.code,
    phase: room.phase,
    players: [...room.players.values()],
    hostId: room.hostSocketId,
    spotifyReady: !!room.spotifyAccessToken,
    currentTurn: room.currentTurn
      ? {
          playerId: room.currentTurn.playerId,
          decade: room.currentTurn.decade,
          timerEnd: room.currentTurn.timerEnd,
          answer: room.currentTurn.answer,
          correct: room.currentTurn.correct,
        }
      : null,
    turnOrder: room.turnOrder,
    turnIndex: room.turnIndex,
  };
}

export function getScores(room: Room): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const [id, player] of room.players) {
    scores[id] = player.score;
  }
  return scores;
}
