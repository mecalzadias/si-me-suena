import type { Player } from 'shared/types';
import Confetti from './Confetti';

interface WinScreenProps {
  winnerNickname: string;
  scores: Record<string, number>;
  players: Player[];
  isHost: boolean;
  onPlayAgain: () => void;
}

export default function WinScreen({
  winnerNickname,
  scores,
  players,
  isHost,
  onPlayAgain,
}: WinScreenProps) {
  const sorted = [...players].sort(
    (a, b) => (scores[b.id] || 0) - (scores[a.id] || 0)
  );

  return (
    <div className="win-overlay">
      <Confetti />
      <div className="win-content">
        <h1 className="win-title">We Have a Winner!</h1>
        <h2 className="win-name">{winnerNickname}</h2>

        <div className="final-scores">
          <h3>Final Scores</h3>
          {sorted.map((p, i) => (
            <div key={p.id} className="final-score-item">
              <span className="final-rank">#{i + 1}</span>
              <span className="final-name">{p.nickname}</span>
              <span className="final-points">{scores[p.id] || 0} pts</span>
            </div>
          ))}
        </div>

        {isHost ? (
          <button className="btn btn-primary btn-large" onClick={onPlayAgain}>
            Play Again
          </button>
        ) : (
          <p className="waiting-text">Waiting for host to start a new game...</p>
        )}
      </div>
    </div>
  );
}
