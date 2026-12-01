// Erzeugt das Story-Video: gestalteter Rahmen + Ziehungsvideo.
// Aufruf: node story.js <tag> <ziehungsvideo.mp4> <ausgabe.mp4>
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'); const path = require('path'); const os = require('os');
const day = Number(process.argv[2]); const src = process.argv[3]; const out = process.argv[4] || 'story.mp4';
if (!Number.isInteger(day) || day < 1 || day > 24) { console.error('Tag muss 1–24 sein'); process.exit(1); }
if (!src || !fs.existsSync(src)) { console.error('Ziehungsvideo fehlt: ' + src); process.exit(1); }
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'story-'));
  const browser = await chromium.launch();
  for (const layer of ['bg', 'fg']) {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    await page.addInitScript(s => { window.S = s; }, { day, layer });
    await page.goto('file://' + path.join(__dirname, 'template', 'story.html'));
    await page.evaluate(() => window.ready);
    await page.screenshot({ path: path.join(dir, layer + '.png'), omitBackground: layer === 'fg' });
    await page.close();
  }
  await browser.close();
  execFileSync('ffmpeg', ['-v', 'error', '-y',
    '-loop', '1', '-i', path.join(dir, 'bg.png'), '-i', src, '-loop', '1', '-i', path.join(dir, 'fg.png'),
    '-filter_complex', '[1:v]scale=500:888,tpad=stop_mode=clone:stop_duration=4[v];[0:v][v]overlay=290:508:shortest=1[a];[a][2:v]overlay=0:0:shortest=1,format=yuv420p[o];[1:a]apad=pad_dur=4[au]',
    '-map', '[o]', '-map', '[au]', '-t', '14',
    '-c:v', 'libx264', '-profile:v', 'high', '-r', '30', '-crf', '20', '-maxrate', '4M', '-bufsize', '8M', '-g', '60',
    '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', out], { stdio: 'inherit' });
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('Fertig:', out);
})().catch(e => { console.error(e.message || e); process.exit(1); });
