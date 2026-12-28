import { spawnSync } from 'node:child_process';
import { existsSync, globSync } from 'node:fs';
import { delimiter, join } from 'node:path';

const projects = ['mermaid-runtime', 'demo'];
const [project, ...extra] = process.argv.slice(2);
if (extra.length || (project && !projects.includes(project))) {
  throw new Error('Expected mermaid-runtime or demo. Use pnpm run test:logic <file> for a focused run.');
}

function run(tool, ...args) {
  const result = spawnSync(process.execPath, [tool, ...args], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

/** Use the shared TypeScript 7 check (`ae`) where it is installed. CI and other machines use the repo's TypeScript. */
function typecheck(config) {
  const command = process.platform === 'win32' ? 'ae.cmd' : 'ae';
  const shared = !process.env['CI'] && (process.env['PATH'] ?? '').split(delimiter).some(folder => existsSync(join(folder, command)));
  if (!shared) return run('node_modules/typescript/bin/tsc', '-p', config);
  // Windows needs a shell to start a .cmd file. The arguments are fixed names from this script.
  const result = spawnSync('ae app typecheck -p ' + config, { stdio: 'inherit', shell: true });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// Direct Vitest transpiles without type checking. Check both projects together
// because the demo imports the library source.
typecheck('tsconfig.vitest.json');
const selected = project ? [project] : projects;
run('node_modules/vitest/vitest.mjs', 'run', ...selected.map(name => 'projects/' + name));

for (const name of selected) {
  // The demo currently has no browser specs. Pick them up as soon as one is added.
  if (name === 'demo' && !globSync('projects/demo/src/**/*.spec.ts').length) continue;
  run('node_modules/@angular/cli/bin/ng.js', 'test', name, '--watch=false');
}
