import type { Track, Decade } from '../../shared/types.js';

const SPOTIFY_API = 'https://api.spotify.com/v1';

const DECADE_RANGES: Record<Decade, string> = {
  '60s': '1960-1969',
  '70s': '1970-1979',
  '80s': '1980-1989',
  '90s': '1990-1999',
  '00s': '2000-2009',
  '10s': '2010-2019',
};

// Cache searched tracks per decade to avoid repeated API calls
const trackCache = new Map<string, Track[]>();

async function spotifyFetch(
  url: string,
  token: string,
  options: RequestInit = {}
): Promise<Response> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Spotify API ${res.status}: ${body}`);
  }

  return res;
}

export async function searchTracksByDecade(
  token: string,
  decade: Decade
): Promise<Track[]> {
  const cacheKey = decade;
  const cached = trackCache.get(cacheKey);
  if (cached && cached.length > 0) return cached;

  const yearRange = DECADE_RANGES[decade];
  const randomOffset = Math.floor(Math.random() * 200);
  const query = encodeURIComponent(`genre:rock year:${yearRange}`);
  const url = `${SPOTIFY_API}/search?q=${query}&type=track&limit=50&offset=${randomOffset}`;

  const res = await spotifyFetch(url, token);
  const data = await res.json();

  const tracks: Track[] = (data.tracks?.items || [])
    .filter((item: any) => item.preview_url || item.uri)
    .map((item: any) => ({
      uri: item.uri,
      name: item.name,
      artist: item.artists?.[0]?.name || 'Unknown Artist',
      album: item.album?.name || 'Unknown Album',
    }));

  if (tracks.length > 0) {
    trackCache.set(cacheKey, tracks);
  }

  return tracks;
}

export function pickRandomTrack(tracks: Track[]): Track {
  return tracks[Math.floor(Math.random() * tracks.length)];
}

export async function playTrack(
  token: string,
  trackUri: string
): Promise<void> {
  await spotifyFetch(`${SPOTIFY_API}/me/player/play`, token, {
    method: 'PUT',
    body: JSON.stringify({ uris: [trackUri] }),
  });
}

export async function pausePlayback(token: string): Promise<void> {
  try {
    await spotifyFetch(`${SPOTIFY_API}/me/player/pause`, token, {
      method: 'PUT',
    });
  } catch {
    // Playback might already be paused — ignore
  }
}

export async function getPlaybackState(
  token: string
): Promise<{ active: boolean; deviceName?: string }> {
  try {
    const res = await spotifyFetch(`${SPOTIFY_API}/me/player`, token);
    const data = await res.json();
    return {
      active: !!data.device?.is_active,
      deviceName: data.device?.name,
    };
  } catch {
    return { active: false };
  }
}

export function clearTrackCache(): void {
  trackCache.clear();
}
