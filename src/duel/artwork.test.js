import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';

// Validate shipped bytes, not just the catalog. A previous HTML bundler replaced
// a marker inside a base64 string, leaving all 120 minimal cards blank.
const css = readFileSync('src/duel/game.css', 'utf8');
it.each(['minimal', 'paper', 'meme', 'stickers', 'picnic', 'rivals'])(
  'ships a complete %s WebP referenced by the stylesheet',
  (name) => {
    const path = '/duel/' + name + '.webp';
    expect(css).toContain(path);
    const image = readFileSync('public' + path);
    expect(image.toString('ascii', 0, 4)).toBe('RIFF');
    expect(image.toString('ascii', 8, 12)).toBe('WEBP');
    expect(image.readUInt32LE(4) + 8).toBe(image.length);
  },
);
