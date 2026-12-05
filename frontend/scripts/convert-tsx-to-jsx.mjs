import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const excluded = new Set(['node_modules', '.git', 'dist', '.test-dist']);

function walk(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!excluded.has(entry.name)) files.push(...walk(path.join(directory, entry.name)));
    } else {
      files.push(path.join(directory, entry.name));
    }
  }
  return files;
}

const allFiles = walk(frontendRoot);
const tsxFiles = allFiles.filter((file) => file.endsWith('.tsx'));

for (const file of tsxFiles) {
  const source = fs.readFileSync(file, 'utf8');
  const result = ts.transpileModule(source, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
      verbatimModuleSyntax: false,
      removeComments: false,
    },
  });

  const errors = (result.diagnostics ?? []).filter(
    (diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error,
  );
  if (errors.length) {
    const message = ts.formatDiagnosticsWithColorAndContext(errors, {
      getCurrentDirectory: process.cwd,
      getCanonicalFileName: (name) => name,
      getNewLine: () => '\n',
    });
    throw new Error(`Could not convert ${path.relative(frontendRoot, file)}:\n${message}`);
  }

  const jsxFile = file.slice(0, -'.tsx'.length) + '.jsx';
  fs.writeFileSync(jsxFile, result.outputText, 'utf8');
  fs.unlinkSync(file);
  console.log(`Converted ${path.relative(frontendRoot, file)} -> ${path.relative(frontendRoot, jsxFile)}`);
}

// Update explicit TSX references (including the HTML entry point and TS test config).
for (const file of allFiles) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) continue;
  if (file.endsWith('.tsx') || file.endsWith('.ts') || file.endsWith('.jsx') || file.endsWith('.js') ||
      file.endsWith('.html') || file.endsWith('.json') || file.endsWith('.md')) {
    const content = fs.readFileSync(file, 'utf8');
    const updated = content.replace(/\.tsx(?=['"\x22])/g, '.jsx');
    if (updated !== content) fs.writeFileSync(file, updated, 'utf8');
  }
}

console.log(`Finished: converted ${tsxFiles.length} TSX file(s) to JSX.`);
