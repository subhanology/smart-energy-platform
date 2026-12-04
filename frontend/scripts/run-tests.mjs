// Compiles src + test to CommonJS in .test-dist, then runs them with Node's built-in test runner.
import { spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';

const run = (cmd, args) => spawnSync(cmd, args, { stdio: 'inherit', shell: true }).status ?? 1;

rmSync('.test-dist', { recursive: true, force: true });
if (run('npx', ['tsc', '-p', 'tsconfig.test.json']) !== 0) process.exit(1);
// The app is an ES module; the compiled tests are CommonJS, so mark that folder accordingly.
writeFileSync('.test-dist/package.json', '{"type":"commonjs"}');
process.exit(run('node', ['--test', '".test-dist/test/*.spec.js"']));
