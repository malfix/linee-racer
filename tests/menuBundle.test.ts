import { describe, expect, it } from 'vitest';

/**
 * The title screen must not download three.js: nothing the menu imports
 * (statically, through any chain) may import it. Data the menu needs from a
 * render module lives in a module of its own without three
 * (src/render/cameraPresets.ts, src/render/elevationStyles.ts).
 */
const sources = import.meta.glob<string>('../src/**/*.ts', { query: '?raw', import: 'default', eager: true });
const has = (file: string) => `../${file}` in sources;

function staticImports(file: string): string[] {
  const out: string[] = [];
  // `import x from 'y'`, `import 'y'`, `export … from 'y'`; type-only imports are erased by the build
  for (const m of sources[`../${file}`].matchAll(/^\s*(?:import|export)\s+(?!type\b)(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)) out.push(m[1]);
  return out;
}

/** 'src/menu/menu.ts' + '../cars' = 'src/cars.ts'; null for packages, data and styles (they import nothing) */
function resolveModule(from: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;
  const parts = from.split('/').slice(0, -1);
  for (const p of spec.split('/')) {
    if (p === '..') parts.pop();
    else if (p !== '.') parts.push(p);
  }
  const base = parts.join('/');
  return [`${base}.ts`, `${base}/index.ts`].find(has) ?? null;
}

/** every chain of static imports from `entry` to the package `pkg` */
function chainsTo(entry: string, pkg: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const walk = (file: string, path: string[]): void => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const spec of staticImports(file)) {
      if (spec === pkg || spec.startsWith(`${pkg}/`)) { found.push([...path, file, spec].join(' -> ')); continue; }
      const next = resolveModule(file, spec);
      if (next) walk(next, [...path, file]);
    }
  };
  walk(entry, []);
  return found;
}

describe('what the title screen downloads', () => {
  it('the menu reaches three.js through no import chain', () => {
    expect(chainsTo('src/menu/menu.ts', 'three')).toEqual([]);
  });

  it('the entry point reaches it only through its lazy imports', () => {
    expect(chainsTo('src/main.ts', 'three')).toEqual([]);
  });

  it('the check itself works: the race does import three.js', () => {
    expect(chainsTo('src/race.ts', 'three').length).toBeGreaterThan(0);
  });
});
