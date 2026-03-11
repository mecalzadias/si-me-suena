import { useState } from 'react';
import { useGame } from '../context/GameContext';

export default function Home() {
  const { actions } = useGame();
  const [nickname, setNickname] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [mode, setMode] = useState<'choose' | 'create' | 'join'>('choose');

  const handleCreate = () => {
    if (nickname.trim().length < 2) return;
    actions.createRoom(nickname.trim());
  };

  const handleJoin = () => {
    if (nickname.trim().length < 2 || roomCode.trim().length !== 4) return;
    actions.joinRoom(roomCode.trim().toUpperCase(), nickname.trim());
  };

  return (
    <div className="home">
      <h1 className="title">Si Me Suena</h1>
      <p className="subtitle">Rock Music Trivia</p>

      {mode === 'choose' && (
        <div className="home-buttons">
          <button className="btn btn-primary" onClick={() => setMode('create')}>
            Create Room
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => setMode('join')}
          >
            Join Room
          </button>
        </div>
      )}

      {mode !== 'choose' && (
        <div className="home-form">
          <input
            type="text"
            className="input"
            placeholder="Your nickname"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={16}
            autoFocus
          />

          {mode === 'join' && (
            <input
              type="text"
              className="input"
              placeholder="Room code (4 chars)"
              value={roomCode}
              onChange={(e) =>
                setRoomCode(e.target.value.toUpperCase().slice(0, 4))
              }
              maxLength={4}
            />
          )}

          <button
            className="btn btn-primary"
            onClick={mode === 'create' ? handleCreate : handleJoin}
          >
            {mode === 'create' ? 'Create' : 'Join'}
          </button>
          <button className="btn btn-ghost" onClick={() => setMode('choose')}>
            Back
          </button>
        </div>
      )}
    </div>
  );
}
