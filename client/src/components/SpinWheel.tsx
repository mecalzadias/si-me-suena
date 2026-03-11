import { useEffect, useRef, useState } from 'react';
import type { Decade } from 'shared/types';

const DECADES: Decade[] = ['60s', '70s', '80s', '90s', '00s', '10s'];
const COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD'];
const SEGMENT_ANGLE = 360 / DECADES.length;

interface SpinWheelProps {
  spinning: boolean;
  targetRotation: number;
  selectedDecade: Decade | null;
}

export default function SpinWheel({
  spinning,
  targetRotation,
  selectedDecade,
}: SpinWheelProps) {
  const wheelRef = useRef<HTMLDivElement>(null);
  const [currentRotation, setCurrentRotation] = useState(0);

  useEffect(() => {
    if (spinning && targetRotation > 0) {
      setCurrentRotation(targetRotation);
    }
  }, [spinning, targetRotation]);

  // Build conic gradient segments
  const gradientStops = DECADES.map((_, i) => {
    const start = (i * SEGMENT_ANGLE).toFixed(1);
    const end = ((i + 1) * SEGMENT_ANGLE).toFixed(1);
    return `${COLORS[i]} ${start}deg ${end}deg`;
  }).join(', ');

  return (
    <div className="wheel-container">
      <div className="wheel-pointer">&#9660;</div>
      <div
        ref={wheelRef}
        className="wheel"
        style={{
          background: `conic-gradient(${gradientStops})`,
          transform: `rotate(${currentRotation}deg)`,
          transition: spinning
            ? 'transform 3.5s cubic-bezier(0.15, 0.7, 0.1, 1)'
            : 'none',
        }}
      >
        {DECADES.map((decade, i) => {
          const angle = i * SEGMENT_ANGLE + SEGMENT_ANGLE / 2;
          return (
            <span
              key={decade}
              className="wheel-label"
              style={{
                transform: `rotate(${angle}deg) translateY(-70px) rotate(-${angle}deg)`,
              }}
            >
              {decade}
            </span>
          );
        })}
      </div>
      {selectedDecade && !spinning && (
        <div className="decade-display">{selectedDecade}</div>
      )}
    </div>
  );
}
