/**
 * Compara las claves de src/assets/i18n/*.json con los literales usados
 * en plantillas (`| translate`) y en translate.instant/get/stream.
 * Las llamadas con variable o con ${} se cuentan como dinámicas y no se
 * comprueban: una clave armada en runtime puede no aparecer aquí.
 *
 * Uso: npm run i18n:keys
 * Sale con código 1 si algún literal falta en algún idioma.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const i18nDir = path.join(frontendRoot, 'src', 'assets', 'i18n');
const srcDir = path.join(frontendRoot, 'src');

function flatten(value, prefix, out) {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
    return;
  }
  out.add(prefix);
}

function walk(dir, files) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walk(full, files);
      continue;
    }
    if (entry.name.endsWith('.spec.ts')) continue;
    if (entry.name.endsWith('.html') || entry.name.endsWith('.ts')) files.push(full);
  }
}

const pipeRe = /(['"`])((?:\\.|(?!\1).)*?)\1\s*\|\s*translate\b/g;
const callRe = /translate\s*\.\s*(?:instant|get|stream)\s*\(\s*(['"`])((?:\\.|(?!\2).)*?)\2/g;
const dynamicCallRe = /translate\s*\.\s*(?:instant|get|stream)\s*\(\s*(?!['"`])/g;

const locales = new Map();
for (const file of fs.readdirSync(i18nDir).filter((name) => name.endsWith('.json')).sort()) {
  const keys = new Set();
  flatten(JSON.parse(fs.readFileSync(path.join(i18nDir, file), 'utf8')), '', keys);
  locales.set(file.replace(/\.json$/, ''), keys);
}

const used = new Map();
const dynamic = [];
const files = [];
walk(srcDir, files);

for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  const rel = path.relative(frontendRoot, file);
  for (const match of text.matchAll(pipeRe)) {
    record(used, match[2], rel, dynamic);
  }
  for (const match of text.matchAll(callRe)) {
    record(used, match[2], rel, dynamic);
  }
  if (dynamicCallRe.test(text)) {
    dynamic.push(`${rel}: llamada con expresión no literal`);
  }
  dynamicCallRe.lastIndex = 0;
}

function record(target, raw, rel, dynamicList) {
  const key = raw.replace(/\\(['"`])/g, '$1');
  if (key.includes('${')) {
    dynamicList.push(`${rel}: plantilla \`${key}\``);
    return;
  }
  if (!key) return;
  if (!target.has(key)) target.set(key, new Set());
  target.get(key).add(rel);
}

const reference = locales.get('es');
let missing = 0;

console.log('Idiomas:');
for (const [locale, keys] of locales) {
  console.log(`  ${locale}: ${keys.size} claves`);
}
console.log(`Literales estáticos: ${used.size}`);
console.log(`Usos dinámicos no comprobados: ${dynamic.length}`);

if (reference) {
  for (const [locale, keys] of locales) {
    if (locale === 'es') continue;
    const absent = [...reference].filter((key) => !keys.has(key)).sort();
    const extra = [...keys].filter((key) => !reference.has(key)).sort();
    if (absent.length) {
      console.log(`\n${locale} no tiene ${absent.length} claves de es:`);
      for (const key of absent) console.log(`  - ${key}`);
    }
    if (extra.length) {
      console.log(`\n${locale} tiene ${extra.length} claves que no están en es:`);
      for (const key of extra) console.log(`  - ${key}`);
    }
  }
}

const unresolved = [];
for (const [key, places] of [...used.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const gaps = [...locales.keys()].filter((locale) => !locales.get(locale).has(key));
  if (gaps.length) unresolved.push({ key, gaps, places: [...places].sort() });
}

if (unresolved.length) {
  missing = unresolved.length;
  console.log(`\nLiterales sin clave en algún JSON (${unresolved.length}):`);
  for (const item of unresolved) {
    console.log(`  ${item.key}  falta en: ${item.gaps.join(', ')}`);
    for (const place of item.places) console.log(`    ${place}`);
  }
}

if (dynamic.length) {
  console.log('\nDinámicas (revisar a mano):');
  for (const line of dynamic.sort()) console.log(`  ${line}`);
}

if (missing) {
  console.log(`\n${missing} literales no resuelven en todos los idiomas.`);
  process.exit(1);
}
console.log('\nTodos los literales estáticos están en los cinco JSON.');
