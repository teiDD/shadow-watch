// Builds a self-contained single-file shadow-watch.html that opens directly in any browser (even file://)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, '..');
const outHtmlPath = path.resolve(appDir, '..', 'shadow-watch.html');

const htmlSrc = fs.readFileSync(path.join(appDir, 'index.html'), 'utf8');
const cssSrc = fs.readFileSync(path.join(appDir, 'src', 'style.css'), 'utf8');

const result = await esbuild.build({
  entryPoints: [path.join(appDir, 'src', 'main.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  write: false,
  logLevel: 'info',
});

const jsBundle = result.outputFiles[0].text;
// Avoid premature closing </script> inside inline script
const safeJs = jsBundle.replace(/<\/script>/gi, '<\\/script>');

let singleHtml = htmlSrc
  .replace(
    /<link\s+rel="stylesheet"\s+href="\.\/src\/style\.css"\s*\/?>/i,
    () => `<style>\n${cssSrc}\n</style>`
  )
  .replace(
    /<script\s+type="module"\s+src="\.\/src\/main\.js"><\/script>/i,
    () => `<script>\n${safeJs}\n</script>`
  );

fs.writeFileSync(outHtmlPath, singleHtml, 'utf8');
const kb = (Buffer.byteLength(singleHtml, 'utf8') / 1024).toFixed(1);
console.log(`Built single-file HTML: ${outHtmlPath} (${kb} KB)`);
