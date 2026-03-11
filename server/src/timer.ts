import type { Room } from '../../shared/types.js';

export function startTurnTimer(
  room: Room,
  durationMs: number,
  onTick: (secondsLeft: number) => void,
  onExpire: () => void
): void {
  clearTurnTimer(room);

  const timerEnd = Date.now() + durationMs;
  room.timerHandle = setInterval(() => {
    const remaining = Math.max(0, timerEnd - Date.now());
    const secondsLeft = Math.ceil(remaining / 1000);

    onTick(secondsLeft);

    if (remaining <= 0) {
      clearTurnTimer(room);
      onExpire();
    }
  }, 1000);
}

export function clearTurnTimer(room: Room): void {
  if (room.timerHandle) {
    clearInterval(room.timerHandle);
    room.timerHandle = null;
  }
}
