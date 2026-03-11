import { useGame } from './context/GameContext';
import Home from './pages/Home';
import Lobby from './pages/Lobby';
import Game from './pages/Game';

export default function App() {
  const { state } = useGame();

  if (!state.connected) {
    return (
      <div className="app-container">
        <div className="connecting">Connecting to server...</div>
      </div>
    );
  }

  return (
    <div className="app-container">
      {state.error && <div className="error-toast">{state.error}</div>}
      {state.screen === 'home' && <Home />}
      {state.screen === 'lobby' && <Lobby />}
      {state.screen === 'game' && <Game />}
    </div>
  );
}
