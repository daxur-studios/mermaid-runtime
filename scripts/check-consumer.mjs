import ts from 'typescript';
import { resolve } from 'node:path';

// Compile the built declarations as a host would, even on a developer machine
// with optional peers installed. No workspace path mappings or package changes.
const options = {
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  module: ts.ModuleKind.ESNext,
  target: ts.ScriptTarget.ES2022,
  strict: true,
  types: [],
  noEmit: true,
  skipLibCheck: false,
};
const host = ts.createCompilerHost(options);
const entry = resolve('consumer.ts');
const example = `
  import { GraphCanvasComponent, TaskGraphComponent, type MermaidRuntime, type MermaidRuntimeConfig } from './dist/mermaid-runtime';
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
  host[method] = path => !path.includes('ngx-markdown') && exists(path);
}
const read = host.readFile;
host.readFile = path => resolve(path) === entry ? example : read(path);
const program = ts.createProgram([entry], options, host);
const errors = ts.getPreEmitDiagnostics(program);
if (errors.length) {
  console.error(ts.formatDiagnosticsWithColorAndContext(errors, host));
  process.exitCode = 1;
} else {
  console.log('Both viewers, view bookmarks and MermaidRuntimeConfig compile without ngx-markdown.');
}
