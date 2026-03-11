import { distance } from 'fastest-levenshtein';
import type { Track } from '../../shared/types.js';

function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '') // strip punctuation
    .replace(/\bthe\b/g, '') // remove "the"
    .replace(/\bremastered\b/g, '') // remove "remastered"
    .replace(/\bdeluxe\b/g, '') // remove "deluxe"
    .replace(/\bedition\b/g, '') // remove "edition"
    .replace(/\s+/g, ' ') // collapse whitespace
    .trim();
}

function isCloseEnough(input: string, target: string): boolean {
  const a = normalize(input);
  const b = normalize(target);

  if (!a || !b) return false;
  if (a === b) return true;

  // Substring match (handles partial answers like "Bohemian" for "Bohemian Rhapsody")
  if (b.includes(a) && a.length >= 4) return true;
  if (a.includes(b) && b.length >= 4) return true;

  // Levenshtein with 30% tolerance
  const maxDist = Math.max(1, Math.floor(b.length * 0.3));
  return distance(a, b) <= maxDist;
}

export function checkAnswer(input: string, track: Track): boolean {
  if (!input.trim()) return false;
  return (
    isCloseEnough(input, track.name) ||
    isCloseEnough(input, track.artist) ||
    isCloseEnough(input, track.album)
  );
}
