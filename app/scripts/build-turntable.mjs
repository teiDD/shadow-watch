// Bundles src/turntable.js into a standalone nano-banana-kit/model-turntable.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, '..');
const kitDir = path.resolve(appDir, '..', 'nano-banana-kit');
fs.mkdirSync(kitDir, { recursive: true });

const res = await esbuild.build({
  entryPoints: [path.join(appDir, 'src', 'turntable.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  write: false,
});

const safeJs = res.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');

const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8" />
<title>Nano Banana 3Dモデル調整用 リファレンス撮影シート (Shadow Watch)</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #0d1220; color: #eef3ff; font-family: system-ui, sans-serif; padding: 20px; }
  header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 20px; padding: 14px 18px; background: #161d30; border: 1px solid rgba(160,188,255,0.28); border-radius: 12px; }
  h1 { font-size: 18px; }
  p { font-size: 12px; color: #a7b8dc; margin-top: 4px; }
  button { background: #4a5ef5; color: #fff; border: 1px solid #9db4ff; border-radius: 8px; padding: 7px 13px; font-size: 12px; font-weight: 700; cursor: pointer; }
  button:hover { background: #6274ff; }
  #app { display: flex; flex-direction: column; gap: 20px; }
  .card { background: #141a2b; border: 1px solid rgba(160,188,255,0.22); border-radius: 12px; padding: 12px; }
  .bar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; gap: 8px; }
  canvas { width: 100%; height: auto; border-radius: 8px; display: block; }
</style>
</head>
<body>
  <header>
    <div>
      <h1>🍌 Nano Banana 3Dモデル調整用・現状モデル4面リファレンス</h1>
      <p>各モデルの 3/4・正面・側面・背面（グレー背景・ニュートラル照明）をそのまま PNG 保存して Nano Banana へ入力できます。</p>
    </div>
    <button id="btnDownloadAll" type="button">📦 全13枚まとめてPNG保存</button>
  </header>
  <main id="app"></main>
  <script>${safeJs}</script>
</body>
</html>`;

const outPath = path.join(kitDir, 'model-turntable.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log('Built turntable exporter:', outPath);
