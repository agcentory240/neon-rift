// Сборка автономного dist/neon-rift.html для Phaser-версии:
// Phaser + вся логика + CSS в одном файле (открывается двойным кликом).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

const ORDER = [
  'src/util.js',
  'src/level.js',
  'src/particles.js',
  'src/audio.js',
  'src/input.js',
  'src/entities.js',
  'src/hud.js',
  'phaser/draw.js',
  'src/game.js',
  'phaser/main.js',
];

const declared = new Map();
let bundle = '';

for (const file of ORDER) {
  let src = read(file);
  // импорты могут быть многострочными
  src = src.replace(/^import\s[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*$/gm, '');
  src = src.replace(/^export\s+(?=(const|let|var|function|class|async function)\b)/gm, '');
  if (/^\s*(import|export)\b/m.test(src)) throw new Error(`${file}: остались import/export`);

  for (const m of src.matchAll(/^(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm)) {
    const id = m[1];
    if (declared.has(id)) throw new Error(`Коллизия «${id}»: ${declared.get(id)} и ${file}`);
    declared.set(id, file);
  }
  bundle += `\n/* ===== ${file} ===== */\n${src.trim()}\n`;
}

const phaser = read('vendor/phaser.min.js');
const css = read('styles.css');
let html = read('index.html');

// спрайты инлайним как data-URI, чтобы файл открывался с диска
const assets = {};
for (const name of ['hero-pistol', 'hero-smg', 'rider', 'bird', 'gunner', 'pigdrone', 'heavy', 'city-a', 'city-b', 'fire', 'smoke', 'tile', 'boss', 'heart', 'crate']) {
  const b64 = readFileSync(join(root, `assets/${name}.png`)).toString('base64');
  assets[name] = `data:image/png;base64,${b64}`;
}
html = html.replace(
  /<script src="vendor\/phaser\.min\.js"><\/script>/,
  () => `<script>window.__ASSETS__=${JSON.stringify(assets)};</script>\n<script>\n${phaser}\n</script>`
);

// замены через функции: в исходниках есть «$&», «$'» и т.п., их нельзя
// подставлять строкой, иначе replace начнёт интерпретировать их как шаблоны
html = html.replace(/<link rel="stylesheet" href="styles\.css" \/>/, () => `<style>\n${css}\n</style>`);
html = html.replace(
  /<script type="module" src="phaser\/main\.js"><\/script>/,
  () => `<script>\n(function(){\n'use strict';\n${bundle}\n})();\n</script>`
);
if (html.includes('src="phaser/main.js"') || html.includes('src="vendor/phaser.min.js"')) {
  throw new Error('не удалось заинлайнить ресурсы');
}

mkdirSync(join(root, 'dist'), { recursive: true });
const out = join(root, 'dist/neon-rift.html');
writeFileSync(out, html);
console.log(`собрано: dist/neon-rift.html (${(html.length / 1024 / 1024).toFixed(2)} МБ)`);
