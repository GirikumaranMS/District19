const fs = require("fs");
const path = require("path");

const patternRegex = /(returns|refund|exchange|7-day|30-day|Custom Drip|Chennai)/i;
const ignoredDirs = new Set(["node_modules", ".next", ".git", ".gemini", "screenshots", "test-results"]);

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    if (ignoredDirs.has(file)) continue;
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(fullPath));
    } else {
      if (/\.(ts|tsx|js|mjs|json|md|html|css|prisma)$/.test(file)) {
        results.push(fullPath);
      }
    }
  }
  return results;
}

const files = walk(process.cwd());
const hits = [];

for (const file of files) {
  const content = fs.readFileSync(file, "utf-8");
  const lines = content.split("\n");
  lines.forEach((line, idx) => {
    if (patternRegex.test(line)) {
      const trimmed = line.trim();
      const rel = path.relative(process.cwd(), file).replace(/\\/g, "/");
      hits.push({ file: rel, line: idx + 1, text: trimmed });
    }
  });
}

console.log(`TOTAL HITS: ${hits.length}\n`);
hits.forEach((h, i) => {
  console.log(`${i + 1}. [${h.file}:${h.line}] ${h.text}`);
});
