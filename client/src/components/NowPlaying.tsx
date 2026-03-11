interface NowPlayingProps {
  decade: string | null;
}

export default function NowPlaying({ decade }: NowPlayingProps) {
  return (
    <div className="now-playing">
      <div className="now-playing-icon">&#9835;</div>
      <p>A song from the <strong>{decade}</strong> is playing...</p>
      <p className="now-playing-hint">
        Guess the artist, song name, or album!
      </p>
    </div>
  );
}
