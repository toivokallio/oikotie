// Render every still in src/Root.tsx into ../dist/store/<lang>/.
//   node render.mjs            # everything
//   node render.mjs 01-flow    # ids starting with this
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';

const SHOTS = ['00-listing', '01-flow', '02-school', '03-signed-in', '04-popup', 'promo-tile', 'marquee'];
const SIZES = { 'promo-tile': '440x280', marquee: '1400x560' };
const filter = process.argv[2] || '';

function run(...args) {
  const result = spawnSync('npx', ['remotion', ...args], { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

for (const lang of ['fi', 'en']) {
  mkdirSync(`../dist/store/${lang}`, { recursive: true });
  for (const shot of SHOTS.filter((s) => s.startsWith(filter))) {
    // Drawn at three times the size and scaled down: small text and curves in
    // the tilted tablet come out rough otherwise. AMO takes screenshots up to
    // 2400x1800, so those get a second, larger copy, still 16:10.
    const big = `../dist/store/${lang}/${shot}-3x.png`;
    run('still', `${shot}-${lang}`, big, '--scale=3', '--log=error');
    for (const size of [SIZES[shot] || '1280x800', ...(/^\d/.test(shot) ? ['2400x1500'] : [])]) {
      const out = `../dist/store/${lang}/${shot}-${size}.png`;
      run('ffmpeg', '-y', '-loglevel', 'error', '-i', big, '-vf', `scale=${size.replace('x', ':')}:flags=lanczos`, '-pix_fmt', 'rgb24', out);
      console.log(out);
    }
    rmSync(big);
  }
}
