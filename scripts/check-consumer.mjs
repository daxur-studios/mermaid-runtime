import ts from 'typescript';
import { NgtscProgram } from '@angular/compiler-cli';
import { deepStrictEqual, strictEqual } from 'node:assert';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Compile the built declarations as a host would, even on a developer machine
// with optional peers installed. No workspace path mappings or package changes.
const options = {
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  module: ts.ModuleKind.ESNext,
  target: ts.ScriptTarget.ES2022,
  strict: true,
  strictTemplates: true,
  experimentalDecorators: true,
  types: [],
  noEmit: true,
  skipLibCheck: false,
};
const host = ts.createCompilerHost(options);
const readme = readFileSync('README.md', 'utf8').replaceAll('\r', '');
const skill = readFileSync('dist/mermaid-runtime/skills/mermaid-runtime/SKILL.md', 'utf8').replaceAll('\r', '');
const pkg = JSON.parse(readFileSync('dist/mermaid-runtime/package.json', 'utf8'));
const packageReadme = readFileSync('dist/mermaid-runtime/README.md', 'utf8').replaceAll('\r', '');
const installCommand = `npm install ${pkg.name}@${pkg.version}`;
strictEqual(skill.includes(installCommand), true, 'Skill must install the built version');
strictEqual(readme.includes(installCommand), true, 'Upgrade instructions must include the built version');
const requiredPeers = Object.fromEntries(Object.entries(pkg.peerDependencies)
  .filter(([name]) => !pkg.peerDependenciesMeta?.[name]?.optional));

// Read the first fenced block after each heading. A missing example must fail the gate.
function snippet(doc, heading, language) {
  const section = doc.split(heading + '\n')[1]?.split(/^#{1,6} /m)[0];
  const block = section?.split('```' + language + '\n')[1]?.split('\n```')[0];
  if (!block) throw new Error(`Missing ${language} example under ${heading}`);
  return block;
}
deepStrictEqual(JSON.parse(snippet(readme, '## Installation', 'json')), requiredPeers, 'README required peers');
deepStrictEqual(JSON.parse(snippet(skill, '## 2. Install and peers', 'json')), requiredPeers, 'Skill required peers');
const viewer = snippet(readme, '### `TaskGraphComponent` — drop-in viewer', 'typescript');
const quickStart = snippet(packageReadme, '## Quick start', 'typescript');
strictEqual(snippet(skill, 'Minimal drop-in:', 'ts'), viewer, 'Skill and README viewer examples differ');
const adapter = snippet(skill, '## 5. Examples', 'ts');
const exampleField = snippet(readme, '### Activity previews', 'typescript');
const exampleTemplate = snippet(readme, '### Activity previews', 'html');
strictEqual(snippet(skill, '#### Live evidence', 'html'), exampleTemplate, 'Skill and README preview examples differ');
const mediaField = snippet(readme, '#### Media previews', 'typescript');
const mediaTemplate = snippet(readme, '#### Media previews', 'html');
strictEqual(snippet(skill, '#### Media previews', 'typescript'), mediaField, 'Skill and README media examples differ');
strictEqual(snippet(skill, '#### Media previews', 'html'), mediaTemplate, 'Skill and README media templates differ');
const example = `
  import { Component, signal } from '@angular/core';
  import { ActivityPreviewsComponent, GraphCanvasComponent, MediaPreviewComponent, TaskGraphComponent, type MermaidRuntime, type MermaidRuntimeConfig } from './dist/mermaid-runtime';
  @Component({
    imports: [GraphCanvasComponent, ActivityPreviewsComponent],
    template: ${JSON.stringify(exampleTemplate)},
  })
  export class PreviewHost {
    readonly nodes = signal<MermaidRuntime.Node[]>([{ id: 'check', title: 'Check', status: 'running' }]);
    ${exampleField}
  }
  @Component({
    imports: [GraphCanvasComponent, ActivityPreviewsComponent, MediaPreviewComponent],
    template: ${JSON.stringify(mediaTemplate + exampleTemplate.slice(exampleTemplate.indexOf('<mr-graph-canvas')))},
  })
  export class MediaHost {
    readonly nodes = signal<MermaidRuntime.Node[]>([{ id: 'check', title: 'Check', status: 'running' }]);
    readonly dismissed = signal<readonly string[]>([]);
    ${mediaField}
  }
  const config: MermaidRuntimeConfig = { theme: 'dark', flowchart: { curve: 'basis' } };
  declare const viewer: TaskGraphComponent;
  declare const canvas: GraphCanvasComponent;
  const keys: Array<string | null> = [viewer.viewKey(), canvas.viewKey()];
  const parallel: boolean[] = [viewer.followParallel(), canvas.followParallel()];
  const saved: MermaidRuntime.GraphView | null = canvas.readView();
  if (saved) {
    const restored: boolean | undefined = viewer.canvas()?.restoreView(saved);
  }
`;
// Give complete examples separate modules so missing imports cannot leak in from the test harness.
const sources = new Map([
  [resolve('consumer.ts'), example],
  [resolve('viewer.ts'), viewer],
  [resolve('process.ts'), snippet(readme, '### Custom flowchart scenes', 'typescript')],
  [resolve('quick-start.ts'), quickStart],
  [resolve('adapter.ts'), adapter],
].map(([file, source]) => [file, source.replaceAll(`'${pkg.name}'`, "'./dist/mermaid-runtime'")]));
for (const method of ['fileExists', 'directoryExists']) {
  const exists = host[method];
  // Angular imports the virtual host from a generated template type-check file.
  // Unresolved imports silently turn its fields into any.
  host[method] = path => (method === 'fileExists' && sources.has(resolve(path))) ||
    (!path.includes('ngx-markdown') && exists(path));
}
const read = host.readFile;
host.readFile = path => sources.get(resolve(path)) ?? read(path);
const program = new NgtscProgram([...sources.keys()], options, host);
const errors = [
  ...ts.getPreEmitDiagnostics(program.getTsProgram()),
  ...program.getNgOptionDiagnostics(),
  ...program.getNgStructuralDiagnostics(),
  ...program.getNgSemanticDiagnostics(),
].filter(d => d.category === ts.DiagnosticCategory.Error);
if (errors.length) {
  console.error(ts.formatDiagnosticsWithColorAndContext(errors, host));
  process.exitCode = 1;
} else {
  console.log('Required peers match. Viewer, custom scenes, adapter, bookmarks, config and activity previews compile without ngx-markdown.');
}
