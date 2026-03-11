import { useEffect, useCallback } from 'react';
import { useGame } from '../context/GameContext';

const CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID || '';
const REDIRECT_URI = `${window.location.origin}/callback`;
const SCOPES = 'streaming user-modify-playback-state user-read-playback-state';

function generateRandomString(length: number): string {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, (b) => chars[b % chars.length]).join('');
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function useSpotifyAuth() {
  const { actions } = useGame();

  // Check for callback on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const verifier = sessionStorage.getItem('spotify_code_verifier');

    if (code && verifier) {
      exchangeToken(code, verifier);
      // Clean up URL
      window.history.replaceState({}, '', window.location.pathname);
      sessionStorage.removeItem('spotify_code_verifier');
    }
  }, []);

  const login = useCallback(async () => {
    const verifier = generateRandomString(128);
    const challenge = await generateCodeChallenge(verifier);

    // Store verifier and current room state for after redirect
    sessionStorage.setItem('spotify_code_verifier', verifier);
    sessionStorage.setItem(
      'spotify_return_state',
      JSON.stringify({
        roomCode: window.location.hash,
      })
    );

    const params = new URLSearchParams({
      client_id: CLIENT_ID,
      response_type: 'code',
      redirect_uri: REDIRECT_URI,
      scope: SCOPES,
      code_challenge_method: 'S256',
      code_challenge: challenge,
    });

    window.location.href = `https://accounts.spotify.com/authorize?${params}`;
  }, []);

  async function exchangeToken(code: string, verifier: string) {
    try {
      const res = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: CLIENT_ID,
          grant_type: 'authorization_code',
          code,
          redirect_uri: REDIRECT_URI,
          code_verifier: verifier,
        }),
      });

      const data = await res.json();
      if (data.access_token) {
        actions.sendSpotifyToken(data.access_token);
      } else {
        console.error('Spotify token exchange failed:', data);
      }
    } catch (err) {
      console.error('Spotify auth error:', err);
    }
  }

  return { login };
}
