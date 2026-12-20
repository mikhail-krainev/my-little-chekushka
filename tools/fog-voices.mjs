// Run once after changing Fog's lines or pitch. No DSP or FFmpeg dependency at runtime.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FOG_LINES, FOG_SEMITONES } from '../app/src/chase.mjs';

const cwd = fileURLToPath(new URL('../app/assets/', import.meta.url));
mkdirSync(cwd + 'fog', { recursive: true });
const ratio = 2 ** (FOG_SEMITONES / 12);
for (const key of new Set(FOG_LINES.filter(([, who]) => who === 'fog').flatMap(([, , keys]) => keys))) {
  const input = ['-v', 'error', '-i', 'phrases/' + key + '.ogg'];
  const samples = execFileSync('ffmpeg', [...input, '-ar', '48000', '-ac', '1', '-f', 's16le', '-'], { cwd }).length / 2;
  const filter = ['aresample=48000', 'asetrate=' + Math.round(48000 * ratio), 'aresample=48000',
    'atempo=' + 1 / ratio, 'apad', 'atrim=end_sample=' + samples].join(',');
  execFileSync('ffmpeg', [...input, '-af', filter, '-c:a', 'libopus', '-b:a', '56k', '-y', 'fog/' + key + '.ogg'], { cwd });
}
