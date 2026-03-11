import React, {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useCallback,
} from 'react';
import { socket } from '../socket';
import type { RoomSnapshot, Player, Decade } from 'shared/types';

// ── State ──
interface GameState {
  connected: boolean;
  myId: string | null;
  screen: 'home' | 'lobby' | 'game';
  roomCode: string | null;
  snapshot: RoomSnapshot | null;
  spotifyReady: boolean;
  spinning: {
    active: boolean;
    targetRotation: number;
    decade: Decade | null;
  };
  timer: number;
  lastResult: {
    correct: boolean;
    trackName: string;
    trackArtist: string;
    trackAlbum: string;
    answer: string;
  } | null;
  winner: {
    id: string;
    nickname: string;
    scores: Record<string, number>;
  } | null;
  error: string | null;
}

const initialState: GameState = {
  connected: false,
  myId: null,
  screen: 'home',
  roomCode: null,
  snapshot: null,
  spotifyReady: false,
  spinning: { active: false, targetRotation: 0, decade: null },
  timer: 0,
  lastResult: null,
  winner: null,
  error: null,
};

// ── Actions ──
type Action =
  | { type: 'CONNECTED'; myId: string }
  | { type: 'DISCONNECTED' }
  | { type: 'ROOM_CREATED'; code: string; snapshot: RoomSnapshot }
  | { type: 'ROOM_JOINED'; snapshot: RoomSnapshot }
  | { type: 'SNAPSHOT_UPDATE'; snapshot: RoomSnapshot }
  | { type: 'SPOTIFY_READY' }
  | { type: 'GAME_STARTED'; snapshot: RoomSnapshot }
  | {
      type: 'SPINNING';
      targetRotation: number;
      decade: Decade;
    }
  | { type: 'DECADE_SELECTED'; decade: Decade }
  | { type: 'SONG_PLAYING'; timerEnd: number }
  | { type: 'TIMER_TICK'; secondsLeft: number }
  | { type: 'ANSWERED'; answer: string }
  | {
      type: 'TURN_RESULT';
      correct: boolean;
      trackName: string;
      trackArtist: string;
      trackAlbum: string;
    }
  | {
      type: 'GAME_WIN';
      winnerId: string;
      winnerNickname: string;
      scores: Record<string, number>;
    }
  | { type: 'GAME_RESET'; snapshot: RoomSnapshot }
  | { type: 'ERROR'; message: string }
  | { type: 'CLEAR_ERROR' }
  | { type: 'GO_HOME' };

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'CONNECTED':
      return { ...state, connected: true, myId: action.myId };
    case 'DISCONNECTED':
      return { ...initialState };
    case 'ROOM_CREATED':
      return {
        ...state,
        screen: 'lobby',
        roomCode: action.code,
        snapshot: action.snapshot,
      };
    case 'ROOM_JOINED':
      return {
        ...state,
        screen: 'lobby',
        roomCode: action.snapshot.code,
        snapshot: action.snapshot,
      };
    case 'SNAPSHOT_UPDATE':
      return { ...state, snapshot: action.snapshot };
    case 'SPOTIFY_READY':
      return { ...state, spotifyReady: true };
    case 'GAME_STARTED':
      return {
        ...state,
        screen: 'game',
        snapshot: action.snapshot,
        lastResult: null,
        winner: null,
      };
    case 'SPINNING':
      return {
        ...state,
        spinning: {
          active: true,
          targetRotation: action.targetRotation,
          decade: action.decade,
        },
        lastResult: null,
      };
    case 'DECADE_SELECTED':
      return {
        ...state,
        spinning: { ...state.spinning, active: false, decade: action.decade },
      };
    case 'SONG_PLAYING': {
      const secondsLeft = Math.max(
        0,
        Math.ceil((action.timerEnd - Date.now()) / 1000)
      );
      return { ...state, timer: secondsLeft };
    }
    case 'TIMER_TICK':
      return { ...state, timer: action.secondsLeft };
    case 'ANSWERED':
      return { ...state, lastResult: state.lastResult ? { ...state.lastResult, answer: action.answer } : null };
    case 'TURN_RESULT':
      return {
        ...state,
        timer: 0,
        lastResult: {
          correct: action.correct,
          trackName: action.trackName,
          trackArtist: action.trackArtist,
          trackAlbum: action.trackAlbum,
          answer: state.lastResult?.answer || '',
        },
      };
    case 'GAME_WIN':
      return {
        ...state,
        winner: {
          id: action.winnerId,
          nickname: action.winnerNickname,
          scores: action.scores,
        },
      };
    case 'GAME_RESET':
      return {
        ...state,
        screen: 'lobby',
        snapshot: action.snapshot,
        lastResult: null,
        winner: null,
        timer: 0,
        spinning: { active: false, targetRotation: 0, decade: null },
      };
    case 'ERROR':
      return { ...state, error: action.message };
    case 'CLEAR_ERROR':
      return { ...state, error: null };
    case 'GO_HOME':
      return { ...initialState, connected: state.connected, myId: state.myId };
    default:
      return state;
  }
}

// ── Context ──
interface GameContextValue {
  state: GameState;
  dispatch: React.Dispatch<Action>;
  actions: {
    createRoom: (nickname: string) => void;
    joinRoom: (code: string, nickname: string) => void;
    leaveRoom: () => void;
    sendSpotifyToken: (token: string) => void;
    startGame: () => void;
    spin: () => void;
    submitAnswer: (answer: string) => void;
    playAgain: () => void;
  };
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    socket.connect();

    socket.on('connect', () => {
      dispatch({ type: 'CONNECTED', myId: socket.id! });
    });

    socket.on('disconnect', () => {
      dispatch({ type: 'DISCONNECTED' });
    });

    socket.on('room:created', ({ code, snapshot }) => {
      dispatch({ type: 'ROOM_CREATED', code, snapshot });
    });

    socket.on('room:joined', ({ snapshot }) => {
      dispatch({ type: 'ROOM_JOINED', snapshot });
    });

    socket.on('room:playerJoined', ({ snapshot }) => {
      dispatch({ type: 'SNAPSHOT_UPDATE', snapshot });
    });

    socket.on('room:playerLeft', ({ snapshot }) => {
      dispatch({ type: 'SNAPSHOT_UPDATE', snapshot });
    });

    socket.on('room:error', ({ message }) => {
      dispatch({ type: 'ERROR', message });
      setTimeout(() => dispatch({ type: 'CLEAR_ERROR' }), 5000);
    });

    socket.on('spotify:ready', () => {
      dispatch({ type: 'SPOTIFY_READY' });
    });

    socket.on('game:started', ({ snapshot }) => {
      dispatch({ type: 'GAME_STARTED', snapshot });
    });

    socket.on('turn:spinning', ({ targetRotation, decade }) => {
      dispatch({ type: 'SPINNING', targetRotation, decade });
    });

    socket.on('turn:decadeSelected', ({ decade }) => {
      dispatch({ type: 'DECADE_SELECTED', decade });
    });

    socket.on('turn:songPlaying', ({ timerEnd }) => {
      dispatch({ type: 'SONG_PLAYING', timerEnd });
    });

    socket.on('turn:timerTick', ({ secondsLeft }) => {
      dispatch({ type: 'TIMER_TICK', secondsLeft });
    });

    socket.on('turn:answered', ({ answer }) => {
      dispatch({ type: 'ANSWERED', answer });
    });

    socket.on('turn:result', (data) => {
      dispatch({ type: 'TURN_RESULT', ...data });
    });

    socket.on('game:win', ({ winnerId, winnerNickname, finalScores }) => {
      dispatch({
        type: 'GAME_WIN',
        winnerId,
        winnerNickname,
        scores: finalScores,
      });
    });

    socket.on('game:reset', ({ snapshot }) => {
      dispatch({ type: 'GAME_RESET', snapshot });
    });

    return () => {
      socket.off();
      socket.disconnect();
    };
  }, []);

  const actions = {
    createRoom: useCallback((nickname: string) => {
      socket.emit('room:create', { nickname });
    }, []),
    joinRoom: useCallback((code: string, nickname: string) => {
      socket.emit('room:join', { code, nickname });
    }, []),
    leaveRoom: useCallback(() => {
      socket.emit('room:leave');
      dispatch({ type: 'GO_HOME' });
    }, []),
    sendSpotifyToken: useCallback((token: string) => {
      socket.emit('spotify:authenticated', { accessToken: token });
    }, []),
    startGame: useCallback(() => {
      socket.emit('game:start');
    }, []),
    spin: useCallback(() => {
      socket.emit('turn:spin');
    }, []),
    submitAnswer: useCallback((answer: string) => {
      socket.emit('turn:answer', { answer });
    }, []),
    playAgain: useCallback(() => {
      socket.emit('game:playAgain');
    }, []),
  };

  return (
    <GameContext.Provider value={{ state, dispatch, actions }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
}
