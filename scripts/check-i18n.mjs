// Kiểm file dịch src/app/i18n/{vi,en}.json với code. Chạy trong `npm run build`.
// Lỗi (dừng build): thiếu khóa, thừa khóa, khóa ghi hai lần, câu rỗng, lệch tham số, khóa dùng trong code mà
// không có trong file, khóa không ai dùng, chữ tiếng Việt viết thẳng trong code.
// Chữ không dấu ("Project", "Email") thì script không thấy, phải soát bằng mắt.
//
// Ngoại lệ có thật (tên riêng, dữ liệu để so, chuỗi có dấu chấm không phải khóa): ghi trên đúng dòng đó
//   // i18n-ignore: lý do        hoặc trong .html:  <!-- i18n-ignore: lý do -->
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  Binary,
  BindingPipe,
  Conditional,
  LiteralPrimitive,
  ParenthesizedExpression,
  TemplateLiteral,
  TmplAstBoundAttribute,
  TmplAstText,
  TmplAstTextAttribute,
  parseTemplate,
} from '@angular/compiler';
import ts from 'typescript';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'src/app');
const I18N = path.join(APP, 'i18n');

// Nhóm khóa. Thêm nhóm mới trong file dịch thì thêm vào đây
const GROUPS = [
  'common', 'layout', 'titles', 'features', 'validation', 'errors',
  'home', 'publicProjects', 'auth', 'overview', 'users', 'roles', 'projects', 'images', 'skills', 'experiences',
];
const KEY = new RegExp(`^(${GROUPS.join('|')})(\\.\\w+)+$`);
// Khóa bị ghép lúc chạy: 'features.' + name
const PARTIAL_KEY = new RegExp(`^(${GROUPS.join('|')})\\.(\\w+\\.)*$`);
const KEY_START = new RegExp(`^(${GROUPS.join('|')})\\.[\\w.]*$`);
const DOTTED = /^\w+(\.\w+)+$/;
// Tên quyền cùng dạng với khóa (projects.create) nhưng không phải khóa
const PERMISSION = /^\w+\.(read|create|update|delete)$/;
const VIETNAMESE = /[ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝàáâãèéêìíòóôõùúýĂăĐđĨĩŨũƠơƯưẠ-ỹ]/;

const IGNORE = /(?:\/\/|\/\*|<!--)\s*i18n-ignore\b:?\s*(.*?)\s*(?:\*\/|-->|$)/;
// Toán tử trả về một trong hai vế
const PICKS_ONE = ['??', '||', '&&'];

const errors = [];
const used = new Set();

// ---- File dịch
/** JSON.parse lặng lẽ lấy dòng sau khi một khóa ghi hai lần, nên phải tự tìm. */
function checkDuplicates(name, source) {
  const walk = (node, prefix) => {
    if (!node || !ts.isObjectLiteralExpression(node)) return;
    const seen = new Set();
    for (const property of node.properties) {
      const key = prefix + property.name.text;
      if (seen.has(key)) errors.push(`${name}: "${key}" ghi hai lần`);
      seen.add(key);
      walk(property.initializer, `${key}.`);
    }
  };
  walk(ts.parseJsonText(name, source).statements[0]?.expression, '');
}

function readDictionary(name) {
  const source = fs.readFileSync(path.join(I18N, name), 'utf8');
  const flat = new Map();
  const walk = (node, prefix) => {
    for (const [key, value] of Object.entries(node)) {
      const full = prefix + key;
      if (value && typeof value === 'object' && !Array.isArray(value)) walk(value, `${full}.`);
      else flat.set(full, value);
    }
  };
  walk(JSON.parse(source), '');
  checkDuplicates(name, source);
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
for (const [key, text] of en) {
  if (!vi.has(key)) errors.push(`en.json: thừa khóa "${key}", vi.json không có`);
  // switchLanguage cố ý viết bằng ngôn ngữ sắp chuyển sang
  if (key !== 'layout.switchLanguage' && VIETNAMESE.test(text)) errors.push(`en.json: "${key}" còn là tiếng Việt`);
}

// ---- Khóa dùng trong code
const ignoredLines = new Set();

/** Ghi lại các dòng có i18n-ignore của một file. */
function readIgnores(source, file) {
  source.split(/\r?\n/).forEach((line, index) => {
    const match = IGNORE.exec(line);
    if (!match) return;
    ignoredLines.add(`${file}:${index + 1}`);
    if (!match[1]) errors.push(`${file}:${index + 1}: i18n-ignore phải kèm lý do`);
  });
}

function useKey(key, where, hint = '') {
  used.add(key);
  if (!vi.has(key)) errors.push(`${where}: khóa "${key}" không có trong vi.json${hint}`);
}

/**
 * Một chuỗi trong code. slot: 'key' là chỗ chỉ nhận khóa, nên sai cả tên nhóm cũng bắt được;
 * 'maybe' là chỗ thường chứa khóa ({ key: 'a.b' }); còn lại thì nhìn dạng chuỗi mà đoán.
 */
function checkText(text, where, slot) {
  if (slot === 'key') return useKey(text, where);
  if (ignoredLines.has(where)) return;
  const looksLikeKey = slot === 'maybe' ? DOTTED.test(text) : KEY.test(text);
  if (looksLikeKey && !PERMISSION.test(text)) useKey(text, where, '. Không phải khóa thì thêm comment i18n-ignore kèm lý do');
  else if (PARTIAL_KEY.test(text)) partialKey(text, where);
  else noteVietnamese(text, where);
}

/** Chuỗi backtick có ${...}. parts: các phần chữ. */
function checkJoinedText(parts, where, slot) {
  const text = parts.join('…');
  if (slot === 'key' || (KEY_START.test(parts[0]) && !ignoredLines.has(where))) partialKey(text, where);
  else noteVietnamese(text, where);
}

function partialKey(text, where) {
  errors.push(`${where}: không ghép khóa lúc chạy ("${text}"), hãy ghi đủ khóa`);
}

function noteVietnamese(text, where) {
  if (!VIETNAMESE.test(text) || ignoredLines.has(where)) return;
  errors.push(`${where}: "${text.replace(/\s+/g, ' ').trim()}" viết thẳng trong code, hãy đưa vào file dịch`);
}

/** Các chuỗi có thể là kết quả của biểu thức: 'a', x ? 'a' : 'b', x ?? 'a'. */
function resultLiterals(ast) {
  if (ast instanceof ParenthesizedExpression) return resultLiterals(ast.expression);
  if (ast instanceof Conditional) return [...resultLiterals(ast.trueExp), ...resultLiterals(ast.falseExp)];
  if (ast instanceof Binary && PICKS_ONE.includes(ast.operation)) return [...resultLiterals(ast.left), ...resultLiterals(ast.right)];
  if (ast instanceof TemplateLiteral) return [ast];
  return ast instanceof LiteralPrimitive && typeof ast.value === 'string' ? [ast] : [];
}

function checkTemplate(source, file, firstLine = 1) {
  const lineAt = (offset) => firstLine + source.slice(0, offset).split('\n').length - 1;
  const at = (offset) => `${file}:${lineAt(offset)}`;
  const seen = new Set();
  const keyLiterals = new Set();
  // Một đoạn chữ có thể dài nhiều dòng: xét từng dòng để báo đúng chỗ
  const noteText = (node) => {
    const start = lineAt(node.sourceSpan.start.offset);
    const raw = source.slice(node.sourceSpan.start.offset, node.sourceSpan.end.offset);
    if (node instanceof TmplAstTextAttribute || !VIETNAMESE.test(raw)) noteVietnamese(node.value, `${file}:${start}`);
    else raw.split('\n').forEach((line, index) => noteVietnamese(line, `${file}:${start + index}`));
  };

  const visit = (node) => {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    if (node instanceof BindingPipe && node.name === 'translate') resultLiterals(node.exp).forEach((l) => keyLiterals.add(l));
    if (node instanceof TmplAstBoundAttribute && node.name === 'translateSlots') resultLiterals(node.value.ast ?? node.value).forEach((l) => keyLiterals.add(l));

    if (node instanceof LiteralPrimitive && typeof node.value === 'string')
      checkText(node.value, at(node.sourceSpan.start), keyLiterals.has(node) ? 'key' : undefined);
    else if (node instanceof TemplateLiteral) {
      const parts = node.elements.map((element) => element.text);
      const slot = keyLiterals.has(node) ? 'key' : undefined;
      if (parts.length === 1) checkText(parts[0], at(node.sourceSpan.start), slot);
      else checkJoinedText(parts, at(node.sourceSpan.start), slot);
    } else if (isTranslateDirective(node))
      errors.push(`${at(node.sourceSpan.start.offset)}: không dùng directive translate, hãy dùng pipe: {{ 'nhóm.tên' | translate }}`);
    else if (node instanceof TmplAstTextAttribute && /Key$|^translateSlots$/.test(node.name)) checkText(node.value, at(node.sourceSpan.start.offset), 'key');
    else if (node instanceof TmplAstText || node instanceof TmplAstTextAttribute) noteText(node);
    // Chữ nằm giữa các {{ }}
    else if (Array.isArray(node.strings)) node.strings.forEach((s) => noteVietnamese(String(s), at(node.sourceSpan.start)));

    for (const [name, child] of Object.entries(node)) if (!/span$/i.test(name) && name !== 'source') visit(child);
  };
  visit(parseTemplate(source, file, { preserveWhitespaces: false }).nodes);
}

/** <p translate>khóa</p>, <p [translate]="...">. Thuộc tính translate="no" của HTML thì không tính. */
function isTranslateDirective(node) {
  if (node instanceof TmplAstTextAttribute) return node.name === 'translate' && !/^(yes|no)$/.test(node.value);
  return node instanceof TmplAstBoundAttribute && node.name === 'translate' && node.keySpan?.toString() !== 'attr.translate';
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
      else checkText(node.text, at(node), keySlot(node, file));
    } else if (ts.isTemplateExpression(node)) {
      const parts = [node.head, ...node.templateSpans.map((s) => s.literal)].map((p) => p.text);
      checkJoinedText(parts, at(node), keySlot(node, file));
    }
    if (property === 'template' && !ts.isStringLiteralLike(node) && node.parent.initializer === node && inComponent(node))
      errors.push(`${at(node)}: template phải là một chuỗi liền, không ghép, để kiểm được khóa bên trong`);
    ts.forEachChild(node, visit);
  };
  visit(tree);
}

/** Nằm trong @Component({ ... }). */
function inComponent(node) {
  const call = node.parent.parent.parent;
  return ts.isCallExpression(call) && ts.isDecorator(call.parent) && call.expression.getText() === 'Component';
}

/**
 * Chỗ chỉ nhận khóa: title của route, translate.instant('a.b'). Chỗ thường là khóa: { key: 'a.b' }, nameKey: 'a.b'.
 * Chuỗi nằm trong x ? 'a' : 'b' hay x ?? 'a' thì xét chỗ đặt cả biểu thức.
 */
function keySlot(node, file) {
  let value = node;
  for (;;) {
    const up = value.parent;
    const passes =
      ts.isParenthesizedExpression(up) ||
      ts.isAsExpression(up) ||
      ts.isSatisfiesExpression(up) ||
      (ts.isConditionalExpression(up) && up.condition !== value) ||
      (ts.isBinaryExpression(up) && PICKS_ONE.includes(up.operatorToken.getText()));
    if (!passes) break;
    value = up;
  }
  const { parent } = value;
  if (ts.isPropertyAssignment(parent) && parent.initializer === value) {
    const name = parent.name.getText();
    if (name === 'title' && file.endsWith('.routes.ts')) return 'key';
    if (name === 'key' || name.endsWith('Key')) return 'maybe';
  }
  if (ts.isCallExpression(parent) && parent.arguments[0] === value && /\.instant$/.test(parent.expression.getText())) return 'key';
  return undefined;
}

for (const entry of fs.readdirSync(APP, { recursive: true, withFileTypes: true })) {
  const full = path.join(entry.parentPath, entry.name);
  if (!entry.isFile() || full.startsWith(I18N + path.sep) || entry.name.endsWith('.spec.ts')) continue;
  const file = path.relative(ROOT, full).replaceAll('\\', '/');
  if (!/\.(html|ts)$/.test(entry.name)) continue;
  const source = fs.readFileSync(full, 'utf8');
  readIgnores(source, file);
  if (entry.name.endsWith('.html')) checkTemplate(source, file);
  else checkTypeScript(source, file);
}

// ---- Kết quả
for (const key of vi.keys()) if (!used.has(key)) errors.push(`vi.json: khóa "${key}" không ai dùng`);
console.log(`i18n: ${vi.size} khóa.`);
if (errors.length) {
  console.error(`i18n: ${errors.length} lỗi`);
  errors.forEach((error) => console.error(`  ${error}`));
  process.exit(1);
}
