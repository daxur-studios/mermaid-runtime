import { spawnSync } from 'node:child_process';
import { existsSync, globSync } from 'node:fs';
import { join } from 'node:path';

const projects = ['mermaid-runtime', 'demo'];
const [project, ...extra] = process.argv.slice(2);
if (extra.length || (project && !projects.includes(project))) {
  throw new Error('Expected mermaid-runtime or demo. Use npm run test:logic -- <file> for a focused run.');
}

function run(tool, ...args) {
  const result = spawnSync(process.execPath, [tool, ...args], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// Direct Vitest transpiles without type checking. Check both projects together
// because the demo imports the library source.
run('node_modules/typescript/bin/tsc', '-p', 'tsconfig.vitest.json');
const selected = project ? [project] : projects;
run('node_modules/vitest/vitest.mjs', 'run', ...selected.map(name => 'projects/' + name));

// Some Windows agents omit ProgramFiles, so Karma only tries a per-user install.
if (process.platform === 'win32' && !process.env.CHROME_BIN && !process.env.ProgramFiles && process.env.SystemDrive) {
  const chrome = join(process.env.SystemDrive, '/', 'Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe');
  if (existsSync(chrome)) process.env.CHROME_BIN = chrome;
}

for (const name of selected) {
  // The demo currently has no browser specs. Pick them up as soon as one is added.
  if (name === 'demo' && !globSync('projects/demo/src/**/*.spec.ts').length) continue;
  run('node_modules/@angular/cli/bin/ng.js', 'test', name, '--watch=false', '--browsers=ChromeHeadless');
}
