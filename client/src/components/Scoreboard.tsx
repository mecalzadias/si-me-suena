import type { Player } from 'shared/types';

interface ScoreboardProps {
  players: Player[];
  activePlayerId: string | null;
  myId: string | null;
  winScore: number;
}

export default function Scoreboard({
  players,
  activePlayerId,
  myId,
  winScore,
}: ScoreboardProps) {
  const sorted = [...players].sort((a, b) => b.score - a.score);

  return (
    <div className="scoreboard">
      <h3>Scoreboard</h3>
      <div className="score-list">
        {sorted.map((p) => (
          <div
            key={p.id}
            className={`score-item ${p.id === activePlayerId ? 'active-player' : ''} ${p.id === myId ? 'is-me' : ''}`}
          >
            <span className="score-name">
              {p.nickname}
              {p.id === activePlayerId && ' *'}
            </span>
            <span className="score-bar-container">
              <span
                className="score-bar"
                style={{ width: `${(p.score / winScore) * 100}%` }}
              />
            </span>
            <span className="score-value">
              {p.score}/{winScore}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
