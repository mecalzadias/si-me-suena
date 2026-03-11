import { useGame } from '../context/GameContext';
import { useSpotifyAuth } from '../hooks/useSpotifyAuth';
import LanInfo from '../components/LanInfo';

export default function Lobby() {
  const { state, actions } = useGame();
  const { login: spotifyLogin } = useSpotifyAuth();
  const snapshot = state.snapshot;
  if (!snapshot) return null;

  const isHost = state.myId === snapshot.hostId;
  const canStart =
    isHost && state.spotifyReady && snapshot.players.length >= 2;

  return (
    <div className="lobby">
      <div className="lobby-header">
        <h2>Room: {snapshot.code}</h2>
        <p className="room-code-hint">Share this code with your friends!</p>
      </div>

      <div className="player-list">
        <h3>Players ({snapshot.players.length}/8)</h3>
        {snapshot.players.map((p) => (
          <div key={p.id} className="player-item">
            <span className="player-name">
              {p.nickname}
              {p.isHost && ' (Host)'}
              {p.id === state.myId && ' (You)'}
            </span>
          </div>
        ))}
      </div>

      {isHost && !state.spotifyReady && (
        <button
          className="btn btn-spotify"
          onClick={() => {
            const me = snapshot.players.find((p) => p.id === state.myId);
            spotifyLogin(me?.nickname || 'Host', snapshot.code);
          }}
        >
          Connect Spotify
        </button>
      )}

      {isHost && state.spotifyReady && (
        <div className="spotify-status">Spotify Connected</div>
      )}

      {!isHost && !state.spotifyReady && (
        <p className="waiting-text">Waiting for host to connect Spotify...</p>
      )}

      {isHost && (
        <button
          className="btn btn-primary btn-large"
          disabled={!canStart}
          onClick={actions.startGame}
        >
          {!state.spotifyReady
            ? 'Connect Spotify First'
            : snapshot.players.length < 2
              ? 'Need 2+ Players'
              : 'Start Game'}
        </button>
      )}

      {!isHost && state.spotifyReady && (
        <p className="waiting-text">Waiting for host to start the game...</p>
      )}

      {isHost && <LanInfo />}

      <button className="btn btn-ghost" onClick={actions.leaveRoom}>
        Leave Room
      </button>
    </div>
  );
}
