// ── Game Phases ──
export type GamePhase =
  | 'lobby'
  | 'spinning'
  | 'playing'
  | 'answering'
  | 'reveal'
  | 'win';

// ── Decades ──
export type Decade = '60s' | '70s' | '80s' | '90s' | '00s' | '10s';
export const ALL_DECADES: Decade[] = ['60s', '70s', '80s', '90s', '00s', '10s'];

// ── Player ──
export interface Player {
  id: string;
  nickname: string;
  score: number;
  isHost: boolean;
}

// ── Track (what the server knows, never fully sent to clients during play) ──
export interface Track {
  uri: string;
  name: string;
  artist: string;
  album: string;
}

// ── Turn ──
export interface Turn {
  playerId: string;
  decade: Decade;
  track: Track | null;
  answer: string | null;
  correct: boolean | null;
  timerEnd: number; // unix timestamp ms
}

// ── Room (server-side full state) ──
export interface Room {
  code: string;
  phase: GamePhase;
  players: Map<string, Player>;
  hostSocketId: string;
  spotifyAccessToken: string | null;
  currentTurn: Turn | null;
  turnOrder: string[];
  turnIndex: number;
  winScore: number;
  timerHandle: ReturnType<typeof setInterval> | null;
}

// ── Room snapshot sent to clients ──
export interface RoomSnapshot {
  code: string;
  phase: GamePhase;
  players: Player[];
  hostId: string;
  spotifyReady: boolean;
  currentTurn: {
    playerId: string;
    decade: Decade | null;
    timerEnd: number;
    answer: string | null;
    correct: boolean | null;
  } | null;
  turnOrder: string[];
  turnIndex: number;
}

// ══════════════════════════════════════════
//  Socket.io Event Types
// ══════════════════════════════════════════

// ── Client → Server ──
export interface ClientToServerEvents {
  'room:create': (data: { nickname: string }) => void;
  'room:join': (data: { code: string; nickname: string }) => void;
  'room:leave': () => void;
  'spotify:authenticated': (data: { accessToken: string }) => void;
  'game:start': () => void;
  'turn:spin': () => void;
  'turn:answer': (data: { answer: string }) => void;
  'game:playAgain': () => void;
}

// ── Server → Client ──
export interface ServerToClientEvents {
  'room:created': (data: { code: string; snapshot: RoomSnapshot }) => void;
  'room:joined': (data: { snapshot: RoomSnapshot }) => void;
  'room:playerJoined': (data: { player: Player; snapshot: RoomSnapshot }) => void;
  'room:playerLeft': (data: { playerId: string; snapshot: RoomSnapshot }) => void;
  'room:error': (data: { message: string }) => void;
  'spotify:ready': () => void;
  'game:started': (data: { snapshot: RoomSnapshot }) => void;
  'turn:spinning': (data: { activePlayerId: string; targetRotation: number; decade: Decade }) => void;
  'turn:decadeSelected': (data: { decade: Decade }) => void;
  'turn:songPlaying': (data: { timerEnd: number }) => void;
  'turn:timerTick': (data: { secondsLeft: number }) => void;
  'turn:answered': (data: { answer: string }) => void;
  'turn:result': (data: {
    correct: boolean;
    trackName: string;
    trackArtist: string;
    trackAlbum: string;
    scores: Record<string, number>;
  }) => void;
  'game:win': (data: {
    winnerId: string;
    winnerNickname: string;
    finalScores: Record<string, number>;
  }) => void;
  'game:reset': (data: { snapshot: RoomSnapshot }) => void;
}
