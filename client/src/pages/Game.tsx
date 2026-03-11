import { useGame } from '../context/GameContext';
import SpinWheel from '../components/SpinWheel';
import Timer from '../components/Timer';
import AnswerInput from '../components/AnswerInput';
import Scoreboard from '../components/Scoreboard';
import NowPlaying from '../components/NowPlaying';
import WinScreen from '../components/WinScreen';

export default function Game() {
  const { state, actions } = useGame();
  const snapshot = state.snapshot;
  if (!snapshot) return null;

  const activePlayerId = snapshot.turnOrder[snapshot.turnIndex] || null;
  const isMyTurn = state.myId === activePlayerId;
  const activePlayer = snapshot.players.find((p) => p.id === activePlayerId);
  const phase = snapshot.phase;

  const isAnswering = phase === 'answering' || state.timer > 0;
  const showWheel = phase === 'spinning' || state.spinning.active;
  const showResult = !!state.lastResult;

  return (
    <div className="game">
      {/* Winner overlay */}
      {state.winner && (
        <WinScreen
          winnerNickname={state.winner.nickname}
          scores={state.winner.scores}
          players={snapshot.players}
          isHost={state.myId === snapshot.hostId}
          onPlayAgain={actions.playAgain}
        />
      )}

      <div className="game-layout">
        {/* Left panel: Scoreboard */}
        <div className="game-sidebar">
          <Scoreboard
            players={snapshot.players}
            activePlayerId={activePlayerId}
            myId={state.myId}
            winScore={10}
          />
        </div>

        {/* Center: Game area */}
        <div className="game-main">
          {/* Turn indicator */}
          <div className="turn-indicator">
            {activePlayer && (
              <p>
                {isMyTurn ? (
                  <strong>Your turn!</strong>
                ) : (
                  <>
                    <strong>{activePlayer.nickname}</strong>&apos;s turn
                  </>
                )}
              </p>
            )}
          </div>

          {/* Spin Wheel */}
          <SpinWheel
            spinning={state.spinning.active}
            targetRotation={state.spinning.targetRotation}
            selectedDecade={state.spinning.decade}
          />

          {/* Now Playing + Timer */}
          {isAnswering && (
            <div className="playing-section">
              <NowPlaying decade={state.spinning.decade} />
              <Timer secondsLeft={state.timer} />
            </div>
          )}

          {/* Answer Input (only active player) */}
          {isAnswering && (
            <AnswerInput
              disabled={!isMyTurn}
              onSubmit={actions.submitAnswer}
            />
          )}

          {/* Result reveal */}
          {showResult && state.lastResult && (
            <div
              className={`result-card ${state.lastResult.correct ? 'result-correct' : 'result-wrong'}`}
            >
              <p className="result-verdict">
                {state.lastResult.correct ? 'Correct!' : 'Wrong!'}
              </p>
              <p className="result-track">
                <strong>{state.lastResult.trackName}</strong>
              </p>
              <p className="result-artist">by {state.lastResult.trackArtist}</p>
              <p className="result-album">
                from <em>{state.lastResult.trackAlbum}</em>
              </p>
              {state.lastResult.answer && (
                <p className="result-answer">
                  Answer: &quot;{state.lastResult.answer}&quot;
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
