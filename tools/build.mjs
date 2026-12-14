// Сборка автономного файла dist/neon-rift.html: CSS и все ES-модули
// инлайнятся в один документ, который открывается двойным кликом (file://).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

// порядок зависит от графа импортов
const ORDER = ['util', 'level', 'particles', 'audio', 'input', 'entities', 'hud', 'render', 'game', 'main'];

const declared = new Map(); // имя -> файл (чтобы поймать коллизии после склейки)
let bundle = '';

for (const name of ORDER) {
  const file = `src/${name}.js`;
  let src = read(file);

  // убираем import-строки (они всегда однострочные в этом проекте)
  src = src
    .split('\n')
    .filter((line) => !/^\s*import\s.+from\s+['"].+['"];\s*$/.test(line))
    .join('\n');

  // убираем export-префиксы
  src = src.replace(/^export\s+(?=(const|let|var|function|class|async function)\b)/gm, '');

  if (/^\s*(import|export)\b/m.test(src)) {
    throw new Error(`${file}: остались import/export после обработки`);
  }

  // проверяем коллизии имён верхнего уровня
  for (const m of src.matchAll(/^(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm)) {
    const id = m[1];
    if (declared.has(id)) {
      throw new Error(`Коллизия имени «${id}»: ${declared.get(id)} и ${file}`);
    }
    declared.set(id, file);
  }

  bundle += `\n/* ===== ${file} ===== */\n${src.trim()}\n`;
}

const css = read('styles.css');
let html = read('legacy/index.html');

html = html.replace(
  /<link rel="stylesheet" href="\.\.\/styles\.css" \/>/,
  `<style>\n${css}\n</style>`
);
html = html.replace(
  /<script type="module" src="\.\.\/src\/main\.js"><\/script>/,
  `<script>\n(function(){\n'use strict';\n${bundle}\n})();\n</script>`
);

if (html.includes('src="../src/main.js"') || html.includes('href="../styles.css"')) {
  throw new Error('не удалось заинлайнить ресурсы в index.html');
}

mkdirSync(join(root, 'dist'), { recursive: true });
const out = join(root, 'dist/neon-rift-canvas.html');
writeFileSync(out, html);
console.log(`собрано: ${out.replace(root + "/", "")} (${(html.length / 1024).toFixed(0)} КБ)`);
