import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const DOCS_DIR = "src/content/docs";

// Google 搜尋結果依像素寬度截斷（桌面約 920px、手機約 680px），
// 以加權寬度（ASCII = 1、非 ASCII = 2）估算視覺長度：
// - 最佳區間：90–150（約 45–75 個全形中文字）→ 區間外印 warning
// - 硬門檻：60–220（約 30–110 個全形中文字）→ 超出直接 fail CI
const MIN_ERROR = 60;
const MAX_ERROR = 220;
const MIN_WARN = 90;
const MAX_WARN = 150;

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (entry.name.endsWith(".mdx") || entry.name.endsWith(".md")) {
      out.push(full.replace(/\\/g, "/"));
    }
  }
  return out;
}

function weightedWidth(str) {
  let width = 0;
  for (const ch of str) {
    width += ch.codePointAt(0) <= 0x7f ? 1 : 2;
  }
  return width;
}

function unquote(val) {
  if (val.startsWith('"') && val.endsWith('"') && val.length >= 2) {
    return val
      .slice(1, -1)
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, "\\");
  }
  if (val.startsWith("'") && val.endsWith("'") && val.length >= 2) {
    return val.slice(1, -1).replace(/''/g, "'");
  }
  return val;
}

function parseFrontmatterFields(raw) {
  const normalized = raw.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) return {};
  const end = normalized.indexOf("\n---", 4);
  if (end === -1) return {};
  const fm = normalized.slice(4, end);
  const lines = fm.split("\n");
  const fields = {};

  for (let i = 0; i < lines.length; i++) {
    const m = /^(title|description):\s*(.*)$/.exec(lines[i]);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();

    if (val === ">" || val === "|" || val === ">-" || val === "|-") {
      const chunks = [];
      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1])) {
        i++;
        chunks.push(lines[i].trim());
      }
      val = chunks.join(" ").trim();
    } else if (val === "") {
      // 多行換行純量（例如 description:\n  ...）
      const chunks = [];
      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1])) {
        i++;
        chunks.push(lines[i].trim());
      }
      val = unquote(chunks.join(" ").trim());
    } else {
      val = unquote(val);
    }

    fields[key] = val;
  }

  return fields;
}

const files = walk(DOCS_DIR).sort();
const seen = new Map();
const errors = [];
const warnings = [];

for (const file of files) {
  const raw = readFileSync(file, "utf8");
  const { title = "", description = "" } = parseFrontmatterFields(raw);
  const desc = description.trim();

  if (!desc) {
    errors.push(`${file}: 缺少 description`);
    continue;
  }

  if (desc === title.trim()) {
    errors.push(`${file}: description 與 title 相同`);
  }

  const prev = seen.get(desc);
  if (prev) {
    errors.push(`${file}: description 與 ${prev} 重複`);
  } else {
    seen.set(desc, file);
  }

  const w = weightedWidth(desc);
  if (w < MIN_ERROR) {
    errors.push(
      `${file}: description 過短（加權寬度 ${w}，下限 ${MIN_ERROR}）`
    );
  } else if (w > MAX_ERROR) {
    errors.push(
      `${file}: description 過長（加權寬度 ${w}，上限 ${MAX_ERROR}）`
    );
  } else if (w < MIN_WARN || w > MAX_WARN) {
    warnings.push(
      `${file}: description 落在建議區間（${MIN_WARN}–${MAX_WARN}）外（目前 ${w}）`
    );
  }
}

if (warnings.length > 0) {
  console.warn(
    `[lint:descriptions] ${warnings.length} 頁的 description 落在建議區間（${MIN_WARN}–${MAX_WARN}）外：`
  );
  for (const w of warnings) console.warn(`  warn  ${w}`);
}

if (errors.length > 0) {
  console.error(`[lint:descriptions] 發現 ${errors.length} 項錯誤：`);
  for (const e of errors) console.error(`  error ${e}`);
  process.exit(1);
}

process.stdout.write(
  `✓ ${files.length} file(s) description check passed (${warnings.length} warning(s)).\n`
);
