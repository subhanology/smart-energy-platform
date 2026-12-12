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

const sourceFiles = walk(frontendRoot);
const tsxFiles = sourceFiles.filter((file) => file.endsWith('.tsx'));

if (tsxFiles.length === 0) {
  console.log('No TSX files found. Nothing to convert.');
  process.exit(0);
}

// Refuse to overwrite existing JSX files; review those files manually first.
const collisions = tsxFiles
  .map((file) => file.slice(0, -'.tsx'.length) + '.jsx')
  .filter((file) => fs.existsSync(file));

if (collisions.length) {
  throw new Error(
    'Conversion stopped because matching JSX files already exist:\n' +
    collisions.map((file) => path.relative(frontendRoot, file)).join('\n'),
  );
}

// Transpile every file before changing anything, so a diagnostic cannot leave a partial conversion.
const converted = tsxFiles.map((file) => {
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

  return {
    source: file,
    destination: file.slice(0, -'.tsx'.length) + '.jsx',
    output: result.outputText,
  };
});

// Write all converted files first, then remove the TSX originals.
for (const item of converted) {
  fs.writeFileSync(item.destination, item.output, 'utf8');
}
for (const item of converted) {
  fs.unlinkSync(item.source);
  console.log(`Converted ${path.relative(frontendRoot, item.source)} -> ${path.relative(frontendRoot, item.destination)}`);
}

// Rescan after renaming so references inside newly-created JSX files are updated too.
for (const file of walk(frontendRoot)) {
  if (!/\.(tsx|ts|jsx|js|html|json|md)$/.test(file)) continue;
  const content = fs.readFileSync(file, 'utf8');
  const updated = content.replace(/\.tsx(?=['"])/g, '.jsx');
  if (updated !== content) fs.writeFileSync(file, updated, 'utf8');
}

console.log(`Finished: converted ${converted.length} TSX file(s) to JSX.`);
