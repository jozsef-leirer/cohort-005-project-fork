import ts from "typescript";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const UI_ATTRIBUTES = new Set([
  "alt",
  "aria-label",
  "label",
  "placeholder",
  "title",
]);

function parseAvoidTerms(glossary: string) {
  const bare: string[] = [];
  const qualified: string[] = [];
  for (const line of glossary.split("\n")) {
    if (!line.startsWith("_Avoid_:")) continue;
    // Commas separate terms, but a term's parenthetical can hold one too.
    const parts: string[] = [];
    let depth = 0;
    let current = "";
    for (const ch of line.slice("_Avoid_:".length)) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "," && depth === 0) {
        parts.push(current);
        current = "";
        continue;
      }
      current += ch;
    }
    parts.push(current);
    for (const part of parts.map((p) => p.trim()).filter(Boolean)) {
      // A parenthetical means the term is only wrong in some contexts
      // ("Refund (for the ask itself)"). That is a judgement call for the
      // reviewer, so this check leaves it alone.
      (part.includes("(") ? qualified : bare).push(part);
    }
  }
  return { bare: [...new Set(bare)], qualified: [...new Set(qualified)] };
}

// The glossary governs the language Cadence shows its customers. The DevUI
// panel is developer tooling that switches between users of every role, so
// "Student" would be wrong there and "User" is right.
const NOT_PRODUCT_UI = new Set(["app/components/dev-ui.tsx"]);

function tsxFiles(dir: string, out: string[] = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) tsxFiles(path, out);
    else if (path.endsWith(".tsx") && !NOT_PRODUCT_UI.has(path)) out.push(path);
  }
  return out;
}

const { bare, qualified } = parseAvoidTerms(
  readFileSync("GLOSSARY.md", "utf8")
);
const patterns = bare.map(
  (term) => [term, new RegExp(`\\b${term}\\b`, "i")] as const
);

type Finding = { file: string; line: number; term: string; text: string };
const findings: Finding[] = [];

for (const file of tsxFiles("app")) {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );

  const check = (node: ts.Node, text: string) => {
    for (const [term, pattern] of patterns) {
      if (!pattern.test(text)) continue;
      const { line } = source.getLineAndCharacterOfPosition(node.getStart());
      findings.push({
        file,
        line: line + 1,
        term,
        text: text.trim().replace(/\s+/g, " "),
      });
    }
  };

  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) {
      check(node, node.text);
    } else if (
      ts.isJsxAttribute(node) &&
      UI_ATTRIBUTES.has(node.name.getText()) &&
      node.initializer &&
      ts.isStringLiteral(node.initializer)
    ) {
      check(node, node.initializer.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

for (const { file, line, term, text } of findings) {
  console.log(`${file}:${line}  "${term}"  in: ${text.slice(0, 80)}`);
}

console.log(
  `\n${findings.length} banned term(s) in user-facing text. ` +
    `${bare.length} checked, ${qualified.length} left to review as judgement calls.`
);

process.exit(findings.length === 0 ? 0 : 1);
