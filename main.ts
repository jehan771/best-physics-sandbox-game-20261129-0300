// Tumbleworks — Build, Drop, Break. Entry program for
// best-physics-sandbox-game-20261129-0300.
// Copies game/ and screenshots/ into the output directory and writes
// /output/dossier.json via buildDossier. Runs twice, writes the same bytes.
import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(process.env.MAKEFUN_OUTPUT_DIR || join(ROOT, 'out'));

function fail(msg: string): never {
  throw new Error(`Tumbleworks main.ts: ${msg}`);
}

function copyTree(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  for (const name of readdirSync(src)) {
    const s = join(src, name);
    const d = join(dst, name);
    const st = statSync(s);
    if (st.isDirectory()) copyTree(s, d);
    else cpSync(s, d);
  }
}

// Read a JPEG's pixel dimensions from its SOF marker (no dependencies).
function jpegSize(buf: Buffer): { width: number; height: number } {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) fail('screenshot is not a JPEG');
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = buf.readUInt16BE(i + 5);
      const width = buf.readUInt16BE(i + 7);
      return { width, height };
    }
    const len = buf.readUInt16BE(i + 2);
    i += 2 + len;
  }
  fail('could not read JPEG dimensions');
  throw new Error('unreachable');
}

function main(): void {
  const gameDir = join(ROOT, 'game');
  const shotsDir = join(ROOT, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) fail('game/index.html is missing');
  if (!existsSync(shotsDir)) fail('screenshots/ is missing');

  // Gate: 3 or 4 screenshots, each a 1280x480 JPEG of at most 256 KiB.
  const shots = readdirSync(shotsDir)
    .filter((n) => /\.(jpe?g|png)$/i.test(n))
    .sort();
  if (shots.length < 3 || shots.length > 4) {
    fail(`expected 3 or 4 screenshots, found ${shots.length}`);
  }
  for (const name of shots) {
    const p = join(shotsDir, name);
    const buf = readFileSync(p);
    if (buf.length > 262144) fail(`screenshots/${name} is ${buf.length} bytes, over the 256 KiB cap`);
    if (/\.jpe?g$/i.test(name)) {
      const size = jpegSize(buf);
      if (size.width !== 1280 || size.height !== 480) {
        fail(`screenshots/${name} is ${size.width}x${size.height}, expected 1280x480`);
      }
    }
  }

  mkdirSync(OUT, { recursive: true });
  copyTree(gameDir, join(OUT, 'game'));
  copyTree(shotsDir, join(OUT, 'screenshots'));

  const dossier = buildDossier(OUT, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648
  });
  if (dossier.length > 1572864) fail(`dossier.json is ${dossier.length} bytes, over the 1.5 MiB cap`);
  writeFileSync(join(OUT, 'dossier.json'), dossier);
  console.log(`Tumbleworks: wrote ${shots.length} screenshots + dossier.json (${dossier.length} bytes) to ${OUT}`);
}

main();
