// Kiểm file dịch src/app/i18n/{vi,en}.json với code. Chạy trong `npm run build`.
// Lỗi (dừng build): thiếu khóa, thừa khóa, câu rỗng, lệch tham số, khóa dùng trong code mà không có trong file.
// Cảnh báo: khóa không ai dùng, chữ tiếng Việt viết thẳng trong code.
// `node scripts/check-i18n.mjs --list` in chi tiết phần cảnh báo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BindingPipe,
  Conditional,
  LiteralPrimitive,
  ParenthesizedExpression,
  TmplAstText,
  TmplAstTextAttribute,
  parseTemplate,
} from '@angular/compiler';
import ts from 'typescript';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'src/app');
const I18N = path.join(APP, 'i18n');

// Nhóm khóa. Thêm nhóm mới trong file dịch thì thêm vào đây
const GROUPS = ['common', 'layout', 'titles', 'features', 'auth', 'overview', 'projects', 'validation', 'errors'];
const KEY = new RegExp(`^(${GROUPS.join('|')})(\\.\\w+)+$`);
// Khóa bị ghép lúc chạy: 'features.' + name
const PARTIAL_KEY = new RegExp(`^(${GROUPS.join('|')})\\.(\\w+\\.)*$`);
const DOTTED = /^\w+(\.\w+)+$/;
// Tên quyền cùng dạng với khóa (projects.create) nhưng không phải khóa
const PERMISSION = /^\w+\.(read|create|update|delete)$/;
const VIETNAMESE = /[ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝàáâãèéêìíòóôõùúýĂăĐđĨĩŨũƠơƯưẠ-ỹ]/;

const errors = [];
const used = new Set();
const hardcoded = new Map();

// ---- File dịch
function readDictionary(name) {
  const flat = new Map();
  const walk = (node, prefix) => {
    for (const [key, value] of Object.entries(node)) {
      const full = prefix + key;
      if (value && typeof value === 'object' && !Array.isArray(value)) walk(value, `${full}.`);
      else flat.set(full, value);
    }
  };
  walk(JSON.parse(fs.readFileSync(path.join(I18N, name), 'utf8')), '');
  return flat;
}

const params = (text) => [...new Set([...text.matchAll(/\{\{\s*([^{}]*?)\s*\}\}/g)].map((m) => m[1]))].sort().join(', ');

const vi = readDictionary('vi.json');
const en = readDictionary('en.json');

for (const [name, dictionary] of [['vi.json', vi], ['en.json', en]]) {
  for (const [key, text] of dictionary) {
    if (typeof text !== 'string') errors.push(`${name}: "${key}" phải là chuỗi`);
    else if (!text.trim()) errors.push(`${name}: "${key}" để câu rỗng`);
    if (!GROUPS.includes(key.split('.')[0])) errors.push(`${name}: "${key}" nằm ngoài các nhóm khai báo trong check-i18n.mjs`);
    if (PERMISSION.test(key)) errors.push(`${name}: "${key}" trùng dạng với tên quyền, đặt tên khác`);
  }
}
for (const [key, text] of vi) {
  if (!en.has(key)) errors.push(`en.json: thiếu khóa "${key}"`);
  else if (typeof text === 'string' && typeof en.get(key) === 'string' && params(text) !== params(en.get(key)))
    errors.push(`"${key}": lệch tham số, vi có {${params(text)}}, en có {${params(en.get(key))}}`);
}
for (const key of en.keys()) if (!vi.has(key)) errors.push(`en.json: thừa khóa "${key}", vi.json không có`);

// ---- Khóa dùng trong code
function useKey(key, where) {
  used.add(key);
  if (!vi.has(key)) errors.push(`${where}: khóa "${key}" không có trong vi.json`);
}

/** Một chuỗi trong code. mustBeKey: chỗ này chỉ nhận khóa, nên sai cả tên nhóm cũng bắt được. */
function checkText(text, where, file, mustBeKey = false) {
  if (mustBeKey || (KEY.test(text) && !PERMISSION.test(text))) useKey(text, where);
  else if (PARTIAL_KEY.test(text)) errors.push(`${where}: không ghép khóa lúc chạy ("${text}"), hãy ghi đủ khóa`);
  else noteVietnamese(text, where, file);
}

function noteVietnamese(text, where, file) {
  if (!VIETNAMESE.test(text)) return;
  if (!hardcoded.has(file)) hardcoded.set(file, []);
  hardcoded.get(file).push(`${where}: ${text.replace(/\s+/g, ' ').trim()}`);
}

/** Các chuỗi có thể là kết quả của biểu thức: 'a', x ? 'a' : 'b'. */
function resultLiterals(ast) {
  if (ast instanceof ParenthesizedExpression) return resultLiterals(ast.expression);
  if (ast instanceof Conditional) return [...resultLiterals(ast.trueExp), ...resultLiterals(ast.falseExp)];
  return ast instanceof LiteralPrimitive && typeof ast.value === 'string' ? [ast] : [];
}

function checkTemplate(source, file, firstLine = 1) {
  const lineAt = (offset) => firstLine + source.slice(0, offset).split('\n').length - 1;
  const at = (offset) => `${file}:${lineAt(offset)}`;
  const seen = new Set();
  const keyLiterals = new Set();

  const visit = (node) => {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    if (node instanceof BindingPipe && node.name === 'translate') resultLiterals(node.exp).forEach((l) => keyLiterals.add(l));

    if (node instanceof LiteralPrimitive && typeof node.value === 'string')
      checkText(node.value, at(node.sourceSpan.start), file, keyLiterals.has(node));
    else if (node instanceof TmplAstText || node instanceof TmplAstTextAttribute)
      noteVietnamese(node.value, at(node.sourceSpan.start.offset), file);
    // Chữ nằm giữa các {{ }}
    else if (Array.isArray(node.strings)) node.strings.forEach((s) => noteVietnamese(String(s), at(node.sourceSpan.start), file));

    for (const [name, child] of Object.entries(node)) if (!/span$/i.test(name) && name !== 'source') visit(child);
  };
  visit(parseTemplate(source, file, { preserveWhitespaces: false }).nodes);
}

function checkTypeScript(source, file) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const at = (node) => `${file}:${tree.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;

  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    // Người dùng không thấy: chữ trong console.* và new Error(...)
    if (ts.isNewExpression(node) && /Error$/.test(node.expression.getText())) return;
    if (ts.isCallExpression(node) && node.expression.getText().startsWith('console.')) return;

    const property = ts.isPropertyAssignment(node.parent ?? node) ? node.parent.name.getText() : '';
    if (ts.isStringLiteralLike(node)) {
      if (property === 'template') checkTemplate(node.text, file, tree.getLineAndCharacterOfPosition(node.getStart()).line + 1);
      else checkText(node.text, at(node), file, isKeySlot(node, property, file));
    } else if (ts.isTemplateExpression(node)) {
      const text = [node.head, ...node.templateSpans.map((s) => s.literal)].map((p) => p.text).join('…');
      if (PARTIAL_KEY.test(node.head.text) || new RegExp(`^(${GROUPS.join('|')})\\.[\\w.]*$`).test(node.head.text))
        errors.push(`${at(node)}: không ghép khóa lúc chạy ("${text}"), hãy ghi đủ khóa`);
      else noteVietnamese(text, at(node), file);
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
}

/** Chỗ chỉ nhận khóa: title của route, { key: 'a.b' }, nameKey: 'a.b', translate.instant('a.b'). */
function isKeySlot(node, property, file) {
  if (property === 'title') return file.endsWith('.routes.ts');
  if (property === 'key' || property.endsWith('Key')) return DOTTED.test(node.text);
  const call = node.parent;
  return ts.isCallExpression(call) && call.arguments[0] === node && /\.instant$/.test(call.expression.getText());
}

for (const entry of fs.readdirSync(APP, { recursive: true, withFileTypes: true })) {
  const full = path.join(entry.parentPath, entry.name);
  if (!entry.isFile() || full.startsWith(I18N + path.sep) || entry.name.endsWith('.spec.ts')) continue;
  const file = path.relative(ROOT, full).replaceAll('\\', '/');
  if (entry.name.endsWith('.html')) checkTemplate(fs.readFileSync(full, 'utf8'), file);
  else if (entry.name.endsWith('.ts')) checkTypeScript(fs.readFileSync(full, 'utf8'), file);
}

// ---- Kết quả
const unused = [...vi.keys()].filter((key) => !used.has(key));
const sentences = [...hardcoded.values()].reduce((sum, list) => sum + list.length, 0);
console.log(
  `i18n: ${vi.size} khóa. Cảnh báo: ${unused.length} khóa không dùng, ` +
    `${sentences} câu tiếng Việt viết thẳng trong ${hardcoded.size} file (chi tiết: node scripts/check-i18n.mjs --list)`
);
if (process.argv.includes('--list')) {
  unused.forEach((key) => console.log(`  không dùng: ${key}`));
  for (const [file, list] of [...hardcoded].sort()) {
    console.log(`  ${file}: ${list.length} câu`);
    list.forEach((line) => console.log(`    ${line.slice(file.length + 1)}`));
  }
}
if (errors.length) {
  console.error(`i18n: ${errors.length} lỗi`);
  errors.forEach((error) => console.error(`  ${error}`));
  process.exit(1);
}
