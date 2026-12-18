// Regenerates src/eibi/languages.ts from the EiBi Readme (data/Readme.txt).
// Usage: node scripts/gen-languages.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const text = readFileSync(join(root, "data/Readme.txt"), "utf8");
const m = text.match(/I\) Language codes\.([\s\S]*?)II\) Country codes\./);
if (!m) {
  console.error("Language codes section not found in data/Readme.txt");
  process.exit(1);
}
const re = /^   (-?[A-Za-z][A-Za-z0-9-]{0,4})\s{2,}(.+)$/;
const map = new Map();
for (const raw of m[1].split(/\r?\n/)) {
  const row = raw.trimEnd().match(re);
  if (!row) continue;
  const [, code, restRaw] = row;
  if (["Numbers", "On", "For"].includes(code)) continue;
  const rest = restRaw.replace(/\[[^\]]*\]\s*$/, "").trim();
  let name = rest;
  const colon = name.indexOf(":");
  const paren = name.indexOf("(");
  if (colon !== -1 && (paren === -1 || colon < paren))
    name = name.slice(0, colon);
  else if (paren !== -1) name = name.slice(0, paren);
  name =
    name.replace(/[;,.\s]+$/, "").trim() || rest.replace(/[()]/g, "").trim();
  map.set(code.toLowerCase(), name);
}
const entries = [...map.entries()].sort();
const body = entries
  .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
  .join("\n");
const out = `// Generated from data/Readme.txt (EiBi language code list) by scripts/gen-languages.mjs.
// Do not edit by hand; rerun the script instead.
export const LANGUAGE_NAMES: Record<string, string> = {\n${body}\n};

export const languageName = (code: string): string | undefined =>
  LANGUAGE_NAMES[code.trim().toLowerCase()];
`;
writeFileSync(join(root, "src/eibi/languages.ts"), out);
console.log("codes:", entries.length);
