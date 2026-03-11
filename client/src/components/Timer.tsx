interface TimerProps {
  secondsLeft: number;
  total?: number;
}

export default function Timer({ secondsLeft, total = 30 }: TimerProps) {
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const progress = secondsLeft / total;
  const offset = circumference * (1 - progress);

  const isUrgent = secondsLeft <= 10;
  const isCritical = secondsLeft <= 5;

  return (
    <div className={`timer ${isUrgent ? 'timer-urgent' : ''} ${isCritical ? 'timer-critical' : ''}`}>
      <svg viewBox="0 0 100 100" className="timer-svg">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="6"
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={isCritical ? '#FF4444' : isUrgent ? '#FFA500' : '#4ECDC4'}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 50 50)"
          style={{ transition: 'stroke-dashoffset 1s linear' }}
        />
      </svg>
      <span className="timer-text">{secondsLeft}</span>
    </div>
  );
}
