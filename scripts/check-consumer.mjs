import ts from 'typescript';
import { NgtscProgram } from '@angular/compiler-cli';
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
const entry = resolve('consumer.ts');
// Compile the documented preview bindings against the packaged Angular declarations.
// Keep the consumer example in sync with the template agents actually receive.
const section = readFileSync('README.md', 'utf8').replaceAll('\r', '').split('### Activity previews\n')[1];
const exampleField = section.match(/```typescript\n([\s\S]*?)\n```/)[1];
const exampleTemplate = section.match(/```html\n([\s\S]*?)\n```/)[1];
const skill = readFileSync('dist/mermaid-runtime/skills/mermaid-runtime/SKILL.md', 'utf8').replaceAll('\r', '');
if (!skill.includes(exampleTemplate)) throw new Error('Packaged activity preview example differs from the README.');
const example = `
  import { Component, signal } from '@angular/core';
  import { ActivityPreviewsComponent, GraphCanvasComponent, TaskGraphComponent, type MermaidRuntime, type MermaidRuntimeConfig } from './dist/mermaid-runtime';
  @Component({
    imports: [GraphCanvasComponent, ActivityPreviewsComponent],
    template: ${JSON.stringify(exampleTemplate)},
  })
  export class PreviewHost {
    readonly nodes = signal<MermaidRuntime.Node[]>([{ id: 'check', title: 'Check', status: 'running' }]);
    ${exampleField}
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
for (const method of ['fileExists', 'directoryExists']) {
  const exists = host[method];
  // Angular imports the virtual host from a generated template type-check file.
  // Unresolved imports silently turn its fields into any.
  host[method] = path => (method === 'fileExists' && resolve(path) === entry) ||
    (!path.includes('ngx-markdown') && exists(path));
}
const read = host.readFile;
host.readFile = path => resolve(path) === entry ? example : read(path);
const program = new NgtscProgram([entry], options, host);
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
  console.log('Both viewers, bookmarks, config and the documented activity preview template compile without ngx-markdown.');
}
